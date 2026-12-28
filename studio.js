import { uid, clone } from './engine.js';

function escRegex(s) {
  return String(s || '').replace(/[.*+?^$()|[\]{}\\/]/g, '\\$&').replace(/\r?\n/g, '\\r?\\n');
}

function escHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('$', '&#36;');
}

function scanTags(w, pNow, textOf) {
  const tags = new Map();
  for (const p of [pNow(), ...(w.data?.prompts || [])]) {
    if (!p) continue;
    const txt = textOf(p);
    for (const m of txt.matchAll(/<([a-zA-Z_\u3400-\u9fff][\w\u3400-\u9fff:.-]*)(?:\s[^<>]*?)?>/g)) {
      const name = m[1];
      if (tags.has(name)) continue;
      const end = txt.indexOf('</' + name + '>', m.index + m[0].length);
      tags.set(
        name,
        end < 0
          ? ''
          : txt
              .slice(m.index + m[0].length, end)
              .trim()
              .slice(0, 600),
      );
    }
  }
  return tags;
}

function getEditorSelection($) {
  const el = $('#editor');
  if (!el) return '';
  return el.value.slice(el.selectionStart, el.selectionEnd);
}

function ensureRegexArray(data) {
  data.extensions ??= {};
  if (!Array.isArray(data.extensions.regex_scripts)) data.extensions.regex_scripts = [];
  return data.extensions.regex_scripts;
}

function confirmTwoStep(btn, key, ackText, origText, hintText, toast) {
  if (btn.dataset.ack !== key) {
    btn.dataset.ack = key;
    btn.classList.add('jm-btn-danger-ack');
    btn.textContent = ackText;
    toast(hintText, 4500);
    setTimeout(() => {
      if (btn.dataset.ack === key) {
        btn.dataset.ack = '';
        btn.classList.remove('jm-btn-danger-ack');
        btn.textContent = origText;
      }
    }, 4500);
    return false;
  }
  btn.dataset.ack = '';
  btn.classList.remove('jm-btn-danger-ack');
  btn.textContent = origText;
  return true;
}

// ============================================================================
// 1. 正则工坊 (Regex Studio) — 独立可视化正则处理、测试、管理与导出
// ============================================================================
export function regexStudio(w, deps) {
  const { pop, esc, $, textOf, pNow, runRules, safePreview, transact, download, copy, toast, warn, schemes = null } = deps;
  const tags = scanTags(w, pNow, textOf);
  const firstTag = tags.keys().next().value || 'think';
  const picked = getEditorSelection($).trim();

  const state = {
    editId: '', // '' = 新建，非空 = 编辑已有规则 id
    name: '',
    disabled: false,
    targetMode: picked && !/^<[\w\u3400-\u9fff:.-]+>/.test(picked) ? 'literal' : 'tag',
    tagName: firstTag,
    delimStart: '【',
    delimEnd: '】',
    literal: picked || '',
    ignoreCase: false,
    rawFind: '',
    rawFlags: 'g',
    action: 'fold',
    caption: '展开查看',
    replaceText: '',
    prefix: '【',
    suffix: '】',
    customReplace: '$1',
    placement: [2],
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    minDepth: '',
    maxDepth: '',
    trimStrings: '',
  };

  const quickPresets = [
    {
      label: '隐藏 <think> 思维链',
      apply: () => {
        state.name = '隐藏思维链';
        state.targetMode = 'tag';
        state.tagName = 'think';
        state.action = 'hide';
      },
    },
    {
      label: '折叠 <thinking> 思考过程',
      apply: () => {
        state.name = '折叠思考过程';
        state.targetMode = 'tag';
        state.tagName = 'thinking';
        state.action = 'fold';
        state.caption = '查看思考过程';
      },
    },
    {
      label: '去掉外层标签只留文字',
      apply: () => {
        state.name = '去掉外层标签';
        state.targetMode = 'tag';
        state.tagName = firstTag;
        state.action = 'unwrap';
      },
    },
    {
      label: '清理多余空行',
      apply: () => {
        state.name = '清理多余空行';
        state.targetMode = 'custom';
        state.rawFind = '\\n{3,}';
        state.rawFlags = 'g';
        state.action = 'squeeze';
      },
    },
    {
      label: '隐藏 HTML 注释',
      apply: () => {
        state.name = '隐藏注释';
        state.targetMode = 'delim';
        state.delimStart = '<!--';
        state.delimEnd = '-->';
        state.action = 'hide';
      },
    },
  ];

  const actionMeta = {
    hide: ['隐藏整段', '匹配到的整段内容直接移除/隐藏'],
    fold: ['折叠（默认收起）', '折叠成可点击展开的收纳条'],
    opened: ['折叠（默认展开）', '默认展开显示，可点标题收起'],
    unwrap: ['去除外层标签', '只保留标签或定界符里面的正文'],
    replace: ['替换为指定文字', '把匹配到的整段换成你指定的提示语'],
    wrap: ['加前后缀包裹', '在匹配内容前后加上前缀和后缀'],
    separate: ['独立成段', '在匹配内容前后补空行独立分段'],
    squeeze: ['合并多余空行', '把连续多行空行压缩为两行换行'],
    custom: ['自定义替换模板', '进阶：自由填写替换内容，用 $1 引用捕获内容'],
  };

  function getSavedRules() {
    const arr = w.data?.extensions?.regex_scripts;
    return Array.isArray(arr) ? arr : [];
  }

  function buildRule(forceNewId = false) {
    let findRegex = '';
    let flags = state.ignoreCase ? 'gi' : 'g';
    if (state.targetMode === 'tag') {
      const tn = (state.tagName || '').trim().replace(/^<|>$/g, '');
      if (!tn) throw Error('请填写或选择一个标签名（如 think / status）');
      const s = escRegex(tn);
      findRegex = `/<${s}(?:\\s[^<>]*?)?>([\\s\\S]*?)<\\/${s}\\s*>/${flags}`;
    } else if (state.targetMode === 'delim') {
      if (!state.delimStart || !state.delimEnd) throw Error('请填写开始标记与结束标记');
      findRegex = `/${escRegex(state.delimStart)}([\\s\\S]*?)${escRegex(state.delimEnd)}/${flags}`;
    } else if (state.targetMode === 'literal') {
      if (!state.literal) throw Error('请填写要匹配的文字');
      findRegex = `/(${escRegex(state.literal)})/${flags}`;
    } else {
      const raw = (state.rawFind || '').trim();
      if (!raw) throw Error('请填写查找正则表达式');
      if (/^\/[\s\S]+\/[gimsuyd]*$/.test(raw)) {
        findRegex = raw;
      } else {
        const fl = (state.rawFlags || 'g').replace(/[^gimsuyd]/g, '') || 'g';
        findRegex = `/${raw}/${fl}`;
      }
    }

    let replaceString = '$1';
    const cap = escHtml(state.caption || '展开查看');
    if (state.action === 'hide') replaceString = '';
    else if (state.action === 'fold') replaceString = `<details><summary>${cap}</summary><div style="white-space:pre-wrap;padding:6px 0;">$1</div></details>`;
    else if (state.action === 'opened') replaceString = `<details open><summary>${cap}</summary><div style="white-space:pre-wrap;padding:6px 0;">$1</div></details>`;
    else if (state.action === 'unwrap') replaceString = '$1';
    else if (state.action === 'replace') replaceString = state.replaceText ?? '';
    else if (state.action === 'wrap') replaceString = (state.prefix || '') + '$1' + (state.suffix || '');
    else if (state.action === 'separate') replaceString = '\n\n$1\n\n';
    else if (state.action === 'squeeze') replaceString = '\n\n';
    else if (state.action === 'custom') replaceString = state.customReplace ?? '';

    const defaultName =
      (actionMeta[state.action]?.[0] || '正则') +
      ' · ' +
      (state.targetMode === 'tag'
        ? '<' + state.tagName.trim() + '>'
        : state.targetMode === 'delim'
          ? state.delimStart + '…' + state.delimEnd
          : state.targetMode === 'literal'
            ? state.literal.slice(0, 16)
            : '自定义正则');

    const minD = state.minDepth === '' ? null : Number(state.minDepth);
    const maxD = state.maxDepth === '' ? null : Number(state.maxDepth);
    const trims = (state.trimStrings || '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);

    return {
      id: !forceNewId && state.editId ? state.editId : uid(),
      scriptName: (state.name || '').trim() || defaultName,
      findRegex,
      replaceString,
      trimStrings: trims,
      placement: state.placement.length ? [...state.placement] : [2],
      disabled: !!state.disabled,
      markdownOnly: !!state.markdownOnly,
      promptOnly: !!state.promptOnly,
      runOnEdit: !!state.runOnEdit,
      substituteRegex: 0,
      minDepth: Number.isFinite(minD) ? minD : null,
      maxDepth: Number.isFinite(maxD) ? maxD : null,
    };
  }

  function loadExistingRule(ruleId) {
    const r = getSavedRules().find((x) => x.id === ruleId);
    if (!r) {
      state.editId = '';
      return;
    }
    state.editId = r.id;
    state.name = r.scriptName || '';
    state.disabled = !!r.disabled;
    state.targetMode = 'custom';
    state.rawFind = r.findRegex || '';
    state.rawFlags = 'g';
    state.action = 'custom';
    state.customReplace = r.replaceString ?? '';
    state.placement = Array.isArray(r.placement) && r.placement.length ? [...r.placement] : [2];
    state.markdownOnly = r.markdownOnly !== false;
    state.promptOnly = !!r.promptOnly;
    state.runOnEdit = r.runOnEdit !== false;
    state.minDepth = r.minDepth == null ? '' : String(r.minDepth);
    state.maxDepth = r.maxDepth == null ? '' : String(r.maxDepth);
    state.trimStrings = Array.isArray(r.trimStrings) ? r.trimStrings.join('\n') : '';
  }

  function makeDemoText() {
    if (state.targetMode === 'tag') {
      const tn = (state.tagName || 'think').trim();
      const body = tags.get(tn) || '这是一段位于标签内的测试内容。\n第二行示例文字。';
      return `正文前的一句话。\n<${tn}>\n${body}\n</${tn}>\n正文后的一句话。`;
    }
    if (state.targetMode === 'delim') {
      return `普通正文开始。\n${state.delimStart}这里是定界符包裹的内容示例${state.delimEnd}\n普通正文结束。`;
    }
    if (state.targetMode === 'literal') {
      return `前面文字 ${state.literal || '示例文字'} 后面文字。`;
    }
    return `第一段正文。\n\n\n\n<think>这里是思考过程示例</think>\n第二段正文。`;
  }

  pop(
    '正则工坊',
    `<div class="jm-studio" id="jm-rx-studio">
      <div class="jm-st-left">
        <div class="lk-box">
          <div class="lk-box-head">
            <b>规则管理与导出</b>
            <div class="jm-st-mini-acts">
              <button type="button" data-rx="exportOne" title="将当前编辑的规则导出为标准酒馆正则 .json 文件">导出本条 .json</button>
              <button type="button" data-rx="exportAll" title="将本预设已保存的全部正则打包导出为 .json">导出全部正则</button>
            </div>
          </div>
          <div class="lk-gbuilder-row">
            <select id="rx-existing" aria-label="新建或选择已有正则规则"></select>
            <button type="button" data-rx="delRule" id="rx-del-btn" title="删除当前选中的已有规则">删除</button>
          </div>
          <div class="lk-pair">
            <input id="rx-name" placeholder="规则名称（留空则自动命名）" maxlength="60">
            <label class="lk-check"><input type="checkbox" id="rx-disabled"><span>暂不启用（停用）</span></label>
          </div>
        </div>

        <div class="lk-box jm-scheme-box">
          <div class="lk-box-head"><b>我的正则方案</b><small id="rx-scheme-count">跨预设复用</small></div>
          <div class="jm-scheme-row">
            <input id="rx-scheme-name" placeholder="给当前正则配置起个名（如：隐藏思维链）" maxlength="48">
            <button type="button" data-rx="saveScheme" class="soft">存为方案</button>
          </div>
          <div class="jm-scheme-row">
            <select id="rx-scheme-pick" aria-label="选择已保存的正则方案"></select>
            <button type="button" data-rx="applyScheme">套用</button>
            <button type="button" data-rx="delScheme" class="jm-btn-danger">删除</button>
          </div>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>1. 匹配目标</b><small>选要处理什么内容</small></div>
          <div class="lk-scope-bar" id="rx-quick-bar"></div>
          <div class="lk-styles" id="rx-tmodes"></div>
          <div id="rx-target-fields"></div>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>2. 处理方式与作用范围</b><small>怎么处理 + 用在哪里</small></div>
          <div class="lk-styles" id="rx-actions"></div>
          <small id="rx-action-help" class="lk-help"></small>
          <div id="rx-action-fields"></div>
          <div class="lk-sublabel">作用位置（酒馆正则）</div>
          <div class="lk-checks" id="rx-placements"></div>
          <div class="lk-checks" id="rx-flags"></div>
          <details class="lk-fold lk-subfold">
            <summary><span>高级限制（深度与剔除文字）</span><small>可选 ▾</small></summary>
            <div class="lk-fold-body">
              <div class="lk-pair">
                <input id="rx-minD" type="number" placeholder="最小深度 minDepth（留空不限）">
                <input id="rx-maxD" type="number" placeholder="最大深度 maxDepth（留空不限）">
              </div>
              <textarea id="rx-trims" rows="2" placeholder="剔除字符串（每行一条，匹配后会先去掉这些字）"></textarea>
            </div>
          </details>
        </div>
      </div>

      <div class="jm-st-right">
        <div class="lk-box">
          <div class="lk-box-head">
            <b>3. 实时测试与预览</b>
            <div class="jm-st-mini-acts">
              <button type="button" data-rx="fillDemo">填入示例</button>
              <button type="button" data-rx="useSel">读取正文选区</button>
            </div>
          </div>
          <textarea id="rx-sample" rows="5" placeholder="输入或粘贴测试文本，实时查看正则匹配与处理结果…"></textarea>
          <div class="jm-st-hitbar"><span id="rx-hits">等待测试…</span></div>
          <div class="jm-st-preview" id="rx-preview"></div>
          <details class="lk-fold lk-subfold">
            <summary><span>查看 / 复制生成的正则代码</span><small>JSON / Regex ▾</small></summary>
            <div class="lk-fold-body">
              <small>查找正则 (findRegex)</small>
              <pre class="jm-st-code" id="rx-code-find"></pre>
              <small>替换内容 (replaceString)</small>
              <pre class="jm-st-code" id="rx-code-rep"></pre>
              <div class="jm-st-mini-acts">
                <button type="button" data-rx="copyFind">复制查找正则</button>
                <button type="button" data-rx="copyRep">复制替换内容</button>
                <button type="button" data-rx="copyJson">复制规则 JSON</button>
              </div>
            </div>
          </details>
          <div class="jm-st-savebar">
            <button type="button" data-rx="save" id="rx-save-btn" class="primary">新建保存到预设</button>
            <button type="button" data-rx="saveAsNew" id="rx-save-new-btn" hidden>另存为新规则</button>
            <button type="button" data-rx="exportOne">导出 .json</button>
          </div>
        </div>
      </div>
    </div>`,
    null,
    '完成',
    true,
  );
  $('.modal').classList.add('look-dialog');

  const root = $('#jm-rx-studio');
  let seq = 0;

  function renderControls() {
    const saved = getSavedRules();
    const selEl = $('#rx-existing');
    selEl.innerHTML =
      `<option value="">＋ 新建正则规则（当前已有 ${saved.length} 条）</option>` +
      saved
        .map(
          (r, i) =>
            `<option value="${esc(r.id)}" ${state.editId === r.id ? 'selected' : ''}>编辑已有：${esc(r.scriptName || '规则 ' + (i + 1))}${r.disabled ? '（已停用）' : ''}</option>`,
        )
        .join('');
    $('#rx-del-btn').disabled = !state.editId;
    $('#rx-name').value = state.name;
    $('#rx-disabled').checked = !!state.disabled;

    $('#rx-quick-bar').innerHTML = quickPresets
      .map((q, i) => `<button type="button" data-rx-qp="${i}">${esc(q.label)}</button>`)
      .join('');

    $('#rx-tmodes').innerHTML = [
      ['tag', '语义标签 <tag>'],
      ['delim', '首尾定界符'],
      ['literal', '指定文字'],
      ['custom', '自定义正则'],
    ]
      .map(([k, t]) => `<button type="button" data-rx-tm="${k}" class="${state.targetMode === k ? 'on' : ''}">${esc(t)}</button>`)
      .join('');

    const tf = $('#rx-target-fields');
    if (state.targetMode === 'tag') {
      const tagOpts = [...tags.keys()]
        .map((t) => `<option value="${esc(t)}" ${state.tagName === t ? 'selected' : ''}>&lt;${esc(t)}&gt; … &lt;/${esc(t)}&gt;</option>`)
        .join('');
      tf.innerHTML =
        (tagOpts
          ? `<select id="rx-tag-pick" aria-label="从预设已有标签中选择"><option value="">从预设扫描到的标签选择（${tags.size} 个）</option>${tagOpts}</select>`
          : '') +
        `<div class="lk-pair"><input id="rx-tag-name" value="${esc(state.tagName)}" placeholder="输入标签名，如 think / status / summary"><label class="lk-check"><input type="checkbox" id="rx-icase" ${state.ignoreCase ? 'checked' : ''}><span>忽略大小写</span></label></div>`;
    } else if (state.targetMode === 'delim') {
      tf.innerHTML = `<div class="lk-pair"><input id="rx-dstart" value="${esc(state.delimStart)}" placeholder="开始标记（如 【 或 <!--）"><input id="rx-dend" value="${esc(state.delimEnd)}" placeholder="结束标记（如 】 或 -->）"></div>`;
    } else if (state.targetMode === 'literal') {
      tf.innerHTML = `<textarea id="rx-lit" rows="2" placeholder="输入要匹配的原样文字，或点右侧「读取正文选区」">${esc(state.literal)}</textarea><label class="lk-check"><input type="checkbox" id="rx-icase" ${state.ignoreCase ? 'checked' : ''}><span>忽略大小写</span></label>`;
    } else {
      tf.innerHTML = `<div class="lk-pair"><input id="rx-raw-find" value="${esc(state.rawFind)}" placeholder="正则主体（如 <think>([\\s\\S]*?)</think>）"><input id="rx-raw-flags" value="${esc(state.rawFlags)}" placeholder="标志位，如 g / gi" style="max-width:96px"></div>`;
    }

    $('#rx-actions').innerHTML = Object.entries(actionMeta)
      .map(([k, [t]]) => `<button type="button" data-rx-act="${k}" class="${state.action === k ? 'on' : ''}">${esc(t)}</button>`)
      .join('');
    $('#rx-action-help').textContent = actionMeta[state.action]?.[1] || '';

    const af = $('#rx-action-fields');
    if (state.action === 'fold' || state.action === 'opened') {
      af.innerHTML = `<input id="rx-caption" value="${esc(state.caption)}" placeholder="折叠栏标题（如：点击查看思考过程）">`;
    } else if (state.action === 'replace') {
      af.innerHTML = `<input id="rx-rep-text" value="${esc(state.replaceText)}" placeholder="替换为的文字（如：［已折叠］）">`;
    } else if (state.action === 'wrap') {
      af.innerHTML = `<div class="lk-pair"><input id="rx-prefix" value="${esc(state.prefix)}" placeholder="前缀（如 「）"><input id="rx-suffix" value="${esc(state.suffix)}" placeholder="后缀（如 」）"></div>`;
    } else if (state.action === 'custom') {
      af.innerHTML = `<textarea id="rx-custom-rep" rows="3" placeholder="自定义替换内容，可用 $1 引用括号捕获内容">${esc(state.customReplace)}</textarea>`;
    } else {
      af.innerHTML = '';
    }

    $('#rx-placements').innerHTML = [
      [2, 'AI 回复'],
      [1, '用户消息'],
      [5, '世界书'],
      [3, '斜杠命令'],
    ]
      .map(([n, t]) => `<label><input type="checkbox" data-rx-pl="${n}" ${state.placement.includes(n) ? 'checked' : ''}>${t}</label>`)
      .join('');

    $('#rx-flags').innerHTML =
      `<label><input type="checkbox" id="rx-mdOnly" ${state.markdownOnly ? 'checked' : ''}>仅影响聊天显示</label>` +
      `<label><input type="checkbox" id="rx-prOnly" ${state.promptOnly ? 'checked' : ''}>仅影响发给 AI</label>` +
      `<label><input type="checkbox" id="rx-onEdit" ${state.runOnEdit ? 'checked' : ''}>编辑消息时生效</label>`;

    $('#rx-minD').value = state.minDepth;
    $('#rx-maxD').value = state.maxDepth;
    $('#rx-trims').value = state.trimStrings;

    $('#rx-save-btn').textContent = state.editId ? '覆盖更新此规则' : '新建保存到预设';
    $('#rx-save-new-btn').hidden = !state.editId;
  }

  async function updatePreview() {
    const ticket = ++seq;
    try {
      const rule = buildRule();
      $('#rx-code-find').textContent = rule.findRegex;
      $('#rx-code-rep').textContent = rule.replaceString || '（留空：删除/隐藏匹配内容）';
      const sample = $('#rx-sample').value;
      const res = await runRules(sample, [rule]);
      if (!root.isConnected || ticket !== seq) return;
      const count = res.trace?.[0]?.匹配?.length || 0;
      $('#rx-hits').textContent = count ? `✓ 命中 ${count}${count >= 100 ? '+' : ''} 处` : '未命中（可点「填入示例」或检查标签/规则）';
      $('#rx-hits').className = count ? 'jm-hit-ok' : 'jm-hit-none';
      safePreview($('#rx-preview'), res.source);
      if (!res.source.trim()) $('#rx-preview').textContent = '（处理后无可见文字）';
    } catch (err) {
      $('#rx-hits').textContent = '⚠ ' + err.message;
      $('#rx-hits').className = 'jm-hit-err';
      $('#rx-preview').textContent = '';
    }
  }

  root.onclick = (e) => {
    const qp = e.target.closest('[data-rx-qp]');
    if (qp) {
      quickPresets[+qp.dataset.rxQp].apply();
      renderControls();
      $('#rx-sample').value = makeDemoText();
      updatePreview();
      return;
    }
    const tm = e.target.closest('[data-rx-tm]');
    if (tm) {
      state.targetMode = tm.dataset.rxTm;
      renderControls();
      $('#rx-sample').value = makeDemoText();
      updatePreview();
      return;
    }
    const actBtn = e.target.closest('[data-rx-act]');
    if (actBtn) {
      state.action = actBtn.dataset.rxAct;
      renderControls();
      updatePreview();
      return;
    }
    const cmd = e.target.closest('[data-rx]')?.dataset.rx;
    if (!cmd) return;
    try {
      if (cmd === 'fillDemo') {
        $('#rx-sample').value = makeDemoText();
        updatePreview();
      } else if (cmd === 'useSel') {
        const s = getEditorSelection($);
        if (!s) return toast('请先在正文区选中一段文字');
        $('#rx-sample').value = s;
        if (state.targetMode === 'literal') {
          state.literal = s;
          renderControls();
        }
        updatePreview();
      } else if (cmd === 'copyFind') {
        copy(buildRule().findRegex);
      } else if (cmd === 'copyRep') {
        copy(buildRule().replaceString);
      } else if (cmd === 'copyJson') {
        copy(JSON.stringify(buildRule(), null, 2));
      } else if (cmd === 'exportOne') {
        const r = buildRule();
        download((r.scriptName || 'regex-rule') + '.json', JSON.stringify(r, null, 2));
        toast('已导出标准酒馆正则 .json');
      } else if (cmd === 'exportAll') {
        const all = getSavedRules();
        if (!all.length) return toast('当前预设还没有保存的正则规则');
        download((w.name || 'preset') + '-regex.json', JSON.stringify(all, null, 2));
        toast(`已导出全部 ${all.length} 条正则规则`);
      } else if (cmd === 'saveScheme') {
        if (!schemes) return;
        const inp = $('#rx-scheme-name');
        const nm = (inp?.value || '').trim() || (state.name || '').trim() || '正则方案 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const snap = { ...state, editId: '', placement: [...state.placement] };
        const saved = schemes.save(nm, snap);
        if (inp) inp.value = '';
        renderRxSchemes(saved.id);
        toast(`已保存正则方案「${saved.name}」`);
      } else if (cmd === 'applyScheme') {
        const id = $('#rx-scheme-pick')?.value;
        const item = (schemes?.list?.() || []).find((x) => x.id === id);
        if (!item) return toast('请先选择一个已保存的正则方案');
        Object.assign(state, clone(item.data), { editId: state.editId });
        renderControls();
        $('#rx-sample').value = makeDemoText();
        updatePreview();
        toast(`已套用正则方案「${item.name}」`);
      } else if (cmd === 'delScheme') {
        const id = $('#rx-scheme-pick')?.value;
        const item = (schemes?.list?.() || []).find((x) => x.id === id);
        if (!item) return toast('暂无可删除的方案');
        const btn = e.target.closest('[data-rx]');
        if (!confirmTwoStep(btn, id, '确认删除？', '删除', `再次点击删除方案「${item.name}」`, toast)) return;
        schemes.remove(id);
        renderRxSchemes();
        toast(`已删除方案「${item.name}」`);
      } else if (cmd === 'delRule') {
        if (!state.editId) return;
        const btn = e.target.closest('[data-rx]');
        if (!confirmTwoStep(btn, state.editId, '确认删除？', '删除规则', '再次点击从当前预设草稿删除此正则规则', toast)) return;
        const delId = state.editId;
        transact('删除正则规则', (data) => {
          const arr = ensureRegexArray(data);
          const idx = arr.findIndex((x) => x.id === delId);
          if (idx >= 0) arr.splice(idx, 1);
        }, w, true);
        state.editId = '';
        state.name = '';
        renderControls();
        updatePreview();
        toast('已从预设草稿删除该正则');
      } else if (cmd === 'save' || cmd === 'saveAsNew') {
        const forceNew = cmd === 'saveAsNew';
        const rule = buildRule(forceNew);
        transact(forceNew || !state.editId ? '新建正则规则' : '更新正则规则', (data) => {
          const arr = ensureRegexArray(data);
          const idx = arr.findIndex((x) => x.id === rule.id);
          if (idx < 0) arr.push(rule);
          else arr[idx] = rule;
        }, w, true);
        state.editId = rule.id;
        state.name = rule.scriptName;
        renderControls();
        toast(forceNew ? '已另存为新正则规则' : '已保存到预设草稿（点右上角「保存与导出」写入酒馆）');
      }
    } catch (err) {
      warn(err);
    }
  };

  root.onchange = (e) => {
    const el = e.target;
    if (el.id === 'rx-existing') {
      if (!el.value) {
        state.editId = '';
        state.name = '';
        state.targetMode = 'tag';
        state.action = 'fold';
      } else {
        loadExistingRule(el.value);
      }
      renderControls();
      $('#rx-sample').value = makeDemoText();
      updatePreview();
      return;
    }
    if (el.id === 'rx-tag-pick' && el.value) {
      state.tagName = el.value;
      const inp = $('#rx-tag-name');
      if (inp) inp.value = el.value;
      $('#rx-sample').value = makeDemoText();
      updatePreview();
      return;
    }
    if (el.id === 'rx-disabled') state.disabled = el.checked;
    if (el.id === 'rx-icase') state.ignoreCase = el.checked;
    if (el.id === 'rx-mdOnly') state.markdownOnly = el.checked;
    if (el.id === 'rx-prOnly') state.promptOnly = el.checked;
    if (el.id === 'rx-onEdit') state.runOnEdit = el.checked;
    if (el.dataset.rxPl) {
      const n = +el.dataset.rxPl;
      if (el.checked) state.placement = [...new Set([...state.placement, n])];
      else state.placement = state.placement.filter((x) => x !== n);
    }
    updatePreview();
  };

  root.oninput = (e) => {
    const el = e.target;
    if (el.id === 'rx-name') state.name = el.value;
    else if (el.id === 'rx-tag-name') state.tagName = el.value;
    else if (el.id === 'rx-dstart') state.delimStart = el.value;
    else if (el.id === 'rx-dend') state.delimEnd = el.value;
    else if (el.id === 'rx-lit') state.literal = el.value;
    else if (el.id === 'rx-raw-find') state.rawFind = el.value;
    else if (el.id === 'rx-raw-flags') state.rawFlags = el.value;
    else if (el.id === 'rx-caption') state.caption = el.value;
    else if (el.id === 'rx-rep-text') state.replaceText = el.value;
    else if (el.id === 'rx-prefix') state.prefix = el.value;
    else if (el.id === 'rx-suffix') state.suffix = el.value;
    else if (el.id === 'rx-custom-rep') state.customReplace = el.value;
    else if (el.id === 'rx-minD') state.minDepth = el.value;
    else if (el.id === 'rx-maxD') state.maxDepth = el.value;
    else if (el.id === 'rx-trims') state.trimStrings = el.value;
    updatePreview();
  };

  function renderRxSchemes(selectId = '') {
    const sel = $('#rx-scheme-pick');
    const cnt = $('#rx-scheme-count');
    if (!sel) return;
    const list = schemes?.list?.() || [];
    if (cnt) cnt.textContent = list.length ? `已存 ${list.length} 套` : '跨预设复用';
    sel.innerHTML = list.length
      ? list.map((x) => `<option value="${esc(x.id)}" ${selectId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')
      : '<option value="">暂无已存方案</option>';
  }
  renderRxSchemes();
  renderControls();
  $('#rx-sample').value = makeDemoText();
  updatePreview();
}

// ============================================================================
// 2. 状态栏与回复美化 (Status Bar & Reply Studio) — 零代码可视化款式与效果工坊
// ============================================================================
const STATUS_PRESETS = [
  // 古风雅韵
  { id: 'bamboo', group: '古风雅韵', name: '竹青信息栏', bg: '#e6f2ea', fg: '#204231', accent: '#488a68', border: 'left', radius: 10, pad: 14, shadow: 'soft', font: 'serif', size: 14, align: 'left', lh: '1.7', header: false, headerIcon: '🎋', headerText: '当前状态' },
  { id: 'ink', group: '古风雅韵', name: '水墨题签', bg: '#f5f4ee', fg: '#2f352e', accent: '#566951', border: 'left', radius: 4, pad: 12, shadow: 'none', font: 'serif', size: 14, align: 'left', lh: '1.8', header: false, headerIcon: '🪶', headerText: '浮生记事' },
  { id: 'xuan', group: '古风雅韵', name: '宣纸信笺', bg: '#faf4e8', fg: '#4a3d2d', accent: '#b89462', border: 'double', radius: 6, pad: 16, shadow: 'soft', font: 'kai', size: 15, align: 'left', lh: '1.9', header: true, headerIcon: '📜', headerText: '见字如晤' },
  { id: 'gilt', group: '古风雅韵', name: '鎏金玉牌', bg: '#1e1b18', fg: '#efe2c6', accent: '#c9a252', border: 'solid', radius: 8, pad: 14, shadow: 'glow', font: 'serif', size: 14, align: 'center', lh: '1.7', header: true, headerIcon: '✦', headerText: '时空状态' },
  { id: 'rouge', group: '古风雅韵', name: '胭脂折扇', bg: '#fbf0f2', fg: '#5e2c36', accent: '#c7687c', border: 'top', radius: 10, pad: 14, shadow: 'soft', font: 'serif', size: 14, align: 'left', lh: '1.7', header: true, headerIcon: '🌸', headerText: '心绪档案' },
  // 现代卡片
  { id: 'paper', group: '现代卡片', name: '暖色便笺', bg: '#fff3dd', fg: '#6b3e1e', accent: '#d49a45', border: 'dashed', radius: 8, pad: 14, shadow: 'soft', font: 'sans', size: 14, align: 'left', lh: '1.6', header: false, headerIcon: '📌', headerText: '便笺' },
  { id: 'glass', group: '现代卡片', name: '磨砂玻璃', bg: '#eef4fa', fg: '#233447', accent: '#688ec4', border: 'solid', radius: 14, pad: 14, shadow: 'card', font: 'sans', size: 14, align: 'left', lh: '1.6', header: true, headerIcon: '🫧', headerText: '状态栏' },
  { id: 'mint', group: '现代卡片', name: '清风薄荷', bg: '#e9f7f4', fg: '#1b4d46', accent: '#4aa896', border: 'top', radius: 12, pad: 14, shadow: 'soft', font: 'sans', size: 14, align: 'left', lh: '1.6', header: true, headerIcon: '🌿', headerText: '场景记录' },
  { id: 'lilac', group: '现代卡片', name: '柔雾紫笺', bg: '#f3effb', fg: '#43305e', accent: '#9a78c9', border: 'left', radius: 12, pad: 14, shadow: 'soft', font: 'sans', size: 14, align: 'left', lh: '1.6', header: false, headerIcon: '🌙', headerText: '记忆碎片' },
  { id: 'clean', group: '现代卡片', name: '极简留白', bg: '#ffffff', fg: '#2b3036', accent: '#9aa3ad', border: 'solid', radius: 8, pad: 12, shadow: 'none', font: 'sans', size: 14, align: 'left', lh: '1.6', header: false, headerIcon: '◈', headerText: '信息' },
  // 深色 / 赛博
  { id: 'night', group: '深色赛博', name: '夜间深蓝', bg: '#1b2633', fg: '#e4effa', accent: '#6898d4', border: 'solid', radius: 12, pad: 14, shadow: 'card', font: 'sans', size: 14, align: 'left', lh: '1.7', header: true, headerIcon: '🌙', headerText: '状态面板' },
  { id: 'obsidian', group: '深色赛博', name: '暗金玄黑', bg: '#17171a', fg: '#e8e2d5', accent: '#d8b467', border: 'left', radius: 8, pad: 14, shadow: 'card', font: 'serif', size: 14, align: 'left', lh: '1.7', header: true, headerIcon: '❖', headerText: '人物档案' },
  { id: 'cyber', group: '深色赛博', name: '霓虹终端', bg: '#121824', fg: '#d6f5ff', accent: '#38d9e8', border: 'glow', radius: 8, pad: 14, shadow: 'glow', font: 'mono', size: 13, align: 'left', lh: '1.6', header: true, headerIcon: '⚡', headerText: 'SYSTEM STATUS' },
  { id: 'star', group: '深色赛博', name: '星夜微光', bg: '#1e1b2e', fg: '#ebe6ff', accent: '#a785d6', border: 'glow', radius: 12, pad: 14, shadow: 'glow', font: 'sans', size: 14, align: 'center', lh: '1.7', header: true, headerIcon: '✨', headerText: '星海纪事' },
  // 状态 / 特殊
  { id: 'topbar', group: '状态专用', name: '顶部状态栏', bg: '#1f2b27', fg: '#e6f2ec', accent: '#5fb896', border: 'top', radius: 10, pad: 12, shadow: 'card', font: 'sans', size: 13, align: 'left', lh: '1.6', header: true, headerIcon: '📍', headerText: '时间 · 地点 · 状态' },
  { id: 'scroll', group: '状态专用', name: '双线卷轴', bg: '#f6f0e2', fg: '#3e3325', accent: '#9e7e4f', border: 'double', radius: 4, pad: 14, shadow: 'none', font: 'serif', size: 14, align: 'center', lh: '1.8', header: true, headerIcon: '✦', headerText: '卷首提要' },
];

const COLOR_CHIPS = [
  ['竹青', '#e6f2ea', '#204231', '#488a68'],
  ['宣纸', '#faf4e8', '#4a3d2d', '#b89462'],
  ['胭脂', '#fbf0f2', '#5e2c36', '#c7687c'],
  ['柔紫', '#f3effb', '#43305e', '#9a78c9'],
  ['暗金', '#17171a', '#e8e2d5', '#d8b467'],
  ['深蓝', '#1b2633', '#e4effa', '#6898d4'],
  ['墨玉', '#1c2623', '#e5f2ec', '#5fb896'],
  ['赛博', '#121824', '#d6f5ff', '#38d9e8'],
];

const DEMO_SAMPLES = {
  timebar: '时间：玄昭十五年七月十七日 · 子时\n地点：听泉轩 · 廊下薄雾\n人物状态：衣衫微湿｜警觉度 65%｜好感度 42',
  affection: '【角色状态】沈清晏\n当前情绪：表面冷静，眼底藏着探究\n好感度：68 / 100（暗生情愫）\n随身物品：青玉佩、折扇、半封未拆的密信',
  story: '檐角雨滴顺着青瓦滑落，灯影在窗纸上微微摇曳。他垂眸看着案上摊开的旧笺，指尖轻轻摩挲过泛黄的边角。',
};

export function statusStudio(w, deps) {
  const { pop, esc, $, textOf, pNow, runRules, safePreview, transact, download, copy, toast, warn, schemes = null } = deps;
  const tags = scanTags(w, pNow, textOf);
  const preferredTag = ['status', 'timebar', 'state', 'statusbar', 'info', 'summary'].find((t) => tags.has(t)) || tags.keys().next().value || 'status';

  const st = {
    editId: '', // '' = 新建，非空 = 替换已有规则
    name: '',
    tagName: preferredTag,
    presetId: 'topbar',
    ...clone(STATUS_PRESETS.find((x) => x.id === 'topbar')),
    foldMode: 'none', // none | closed | open
    foldTitle: '点击展开状态栏',
    previewBg: 'dark', // dark | light
  };

  function getSavedRules() {
    const arr = w.data?.extensions?.regex_scripts;
    return Array.isArray(arr) ? arr : [];
  }

  function buildCardHtml(innerVal) {
    const fontMap = {
      sans: 'system-ui,-apple-system,sans-serif',
      serif: 'Georgia,serif',
      kai: 'KaiTi,STKaiti,serif',
      mono: 'monospace',
    };
    const shadowMap = {
      none: '',
      soft: 'box-shadow:0 2px 10px rgba(0,0,0,0.12);',
      card: 'box-shadow:0 6px 20px rgba(0,0,0,0.28);',
      glow: `box-shadow:0 0 14px ${st.accent}55;`,
    };
    let borderCss = '';
    if (st.border === 'solid') borderCss = `border:1px solid ${st.accent};`;
    else if (st.border === 'left') borderCss = `border-left:4px solid ${st.accent};`;
    else if (st.border === 'top') borderCss = `border-top:3px solid ${st.accent};`;
    else if (st.border === 'dashed') borderCss = `border:1px dashed ${st.accent};`;
    else if (st.border === 'double') borderCss = `border:3px double ${st.accent};`;
    else if (st.border === 'glow') borderCss = `border:1px solid ${st.accent};`;

    const wrapStyle =
      `background:${st.bg};color:${st.fg};padding:${st.pad}px;border-radius:${st.radius}px;` +
      `font-size:${st.size}px;line-height:${st.lh};text-align:${st.align};` +
      `font-family:${fontMap[st.font] || fontMap.sans};${borderCss}${shadowMap[st.shadow] || ''}white-space:pre-wrap;`;

    const headHtml = st.header
      ? `<div style="font-weight:bold;color:${st.accent};border-bottom:1px solid ${st.accent};padding-bottom:6px;margin-bottom:8px;letter-spacing:1px;">${escHtml((st.headerIcon ? st.headerIcon + ' ' : '') + (st.headerText || '当前状态'))}</div>`
      : '';

    const card = `<div style="${wrapStyle}">${headHtml}${innerVal}</div>`;
    if (st.foldMode === 'closed' || st.foldMode === 'open') {
      const ft = escHtml(st.foldTitle || '展开状态栏');
      return `<details${st.foldMode === 'open' ? ' open' : ''}><summary style="cursor:pointer;font-weight:bold;color:${st.accent};padding:4px 0;">${ft}</summary>${card}</details>`;
    }
    return card;
  }

  function buildRule(forceNewId = false) {
    const tn = (st.tagName || '').trim().replace(/^<|>$/g, '');
    if (!tn) throw Error('请填写要美化的语义标签名（如 status / timebar）');
    const s = escRegex(tn);
    const findRegex = `/<${s}(?:\\s[^<>]*?)?>([\\s\\S]*?)<\\/${s}\\s*>/g`;
    const replaceString = buildCardHtml('$1');
    return {
      id: !forceNewId && st.editId ? st.editId : uid(),
      scriptName: (st.name || '').trim() || `状态栏美化 · <${tn}>（${st.name || STATUS_PRESETS.find((x) => x.id === st.presetId)?.name || '自定义'}）`,
      findRegex,
      replaceString,
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
    };
  }

  function currentSampleText(kind = 'auto') {
    const tn = (st.tagName || 'status').trim();
    const inner =
      kind === 'auto'
        ? tags.get(tn) || DEMO_SAMPLES.timebar
        : DEMO_SAMPLES[kind] || DEMO_SAMPLES.timebar;
    return `<${tn}>\n${inner}\n</${tn}>`;
  }

  pop(
    '状态栏与回复美化',
    `<div class="jm-studio" id="jm-st-studio">
      <div class="jm-st-left">
        <div class="lk-box">
          <div class="lk-box-head">
            <b>新建或替换已有美化</b>
            <div class="jm-st-mini-acts">
              <button type="button" data-st="delRule" id="st-del-btn" class="jm-btn-danger" hidden>删除此规则</button>
              <button type="button" data-st="exportOne" title="导出当前美化的标准酒馆正则 .json">导出 .json</button>
            </div>
          </div>
          <select id="st-existing" aria-label="选择新建或替换已有规则"></select>
          <div class="lk-pair">
            <select id="st-tag-pick" aria-label="选择预设中的语义标签"></select>
            <input id="st-tag-name" placeholder="标签名，如 status / timebar">
          </div>
          <input id="st-rule-name" placeholder="规则名称（留空则自动命名）" maxlength="60">
        </div>

        <div class="lk-box jm-scheme-box">
          <div class="lk-box-head"><b>我的状态栏方案</b><small id="st-scheme-count">跨预设复用</small></div>
          <div class="jm-scheme-row">
            <input id="st-scheme-name" placeholder="给当前状态栏美化起个名（如：暗金古风栏）" maxlength="48">
            <button type="button" data-st="saveScheme" class="soft">存为方案</button>
          </div>
          <div class="jm-scheme-row">
            <select id="st-scheme-pick" aria-label="选择已保存的状态栏方案"></select>
            <button type="button" data-st="applyScheme">套用</button>
            <button type="button" data-st="delScheme" class="jm-btn-danger">删除</button>
          </div>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>1. 挑选款式</b><small>16 款零代码模板，点击即套用</small></div>
          <div id="st-presets"></div>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>2. 配色与效果微调</b><small>实时联动右侧预览</small></div>
          <div class="lk-palette" id="st-cchips"></div>
          <div class="jm-st-colors3">
            <label class="lk-color"><input type="color" id="st-bg"><span>底色</span></label>
            <label class="lk-color"><input type="color" id="st-fg"><span>文字</span></label>
            <label class="lk-color"><input type="color" id="st-accent"><span>强调/边</span></label>
          </div>
          <div class="lk-pair">
            <select id="st-border" aria-label="边框样式">
              <option value="none">边框：无边框</option>
              <option value="solid">细实线框</option>
              <option value="left">左侧粗色带</option>
              <option value="top">顶部状态色条</option>
              <option value="dashed">虚线手账框</option>
              <option value="double">双线古风卷轴</option>
              <option value="glow">柔光描边</option>
            </select>
            <select id="st-shadow" aria-label="阴影与光效">
              <option value="none">光影：无阴影</option>
              <option value="soft">柔和浮影</option>
              <option value="card">立体卡片影</option>
              <option value="glow">霓虹微光</option>
            </select>
          </div>
          <div class="lk-pair">
            <label class="lk-range"><span>圆角</span><input type="range" id="st-radius" min="0" max="24"><small id="st-radius-v"></small></label>
            <label class="lk-range"><span>边距</span><input type="range" id="st-pad" min="6" max="24"><small id="st-pad-v"></small></label>
          </div>
          <div class="lk-pair">
            <select id="st-font" aria-label="字体">
              <option value="sans">字体：黑体现代</option>
              <option value="serif">宋体书卷</option>
              <option value="kai">楷体古风</option>
              <option value="mono">等宽终端</option>
            </select>
            <select id="st-align" aria-label="对齐方式">
              <option value="left">对齐：靠左</option>
              <option value="center">居中</option>
              <option value="right">靠右</option>
            </select>
          </div>
          <div class="lk-pair">
            <label class="lk-range"><span>字号</span><input type="range" id="st-size" min="12" max="18"><small id="st-size-v"></small></label>
            <select id="st-lh" aria-label="行距">
              <option value="1.5">行距：紧凑</option>
              <option value="1.7">行距：适中</option>
              <option value="1.9">行距：舒展</option>
            </select>
          </div>
          <div class="lk-checks">
            <label><input type="checkbox" id="st-header">添加顶部状态栏眉标</label>
          </div>
          <div class="lk-pair" id="st-header-row">
            <input id="st-hicon" placeholder="图标，如 ✦ / 📍" style="max-width:96px">
            <input id="st-htext" placeholder="眉标标题，如 当前状态">
          </div>
          <div class="lk-pair">
            <select id="st-fold" aria-label="折叠设置">
              <option value="none">折叠：直接展示</option>
              <option value="closed">默认收起（点击展开）</option>
              <option value="open">默认展开（点击收起）</option>
            </select>
            <input id="st-ftitle" placeholder="折叠按钮标题">
          </div>
        </div>
      </div>

      <div class="jm-st-right">
        <div class="lk-box">
          <div class="lk-box-head">
            <b>3. 实时所见即所得预览</b>
            <div class="jm-st-mini-acts">
              <button type="button" data-st-bg="dark" id="st-bg-dark">深色酒馆</button>
              <button type="button" data-st-bg="light" id="st-bg-light">浅色酒馆</button>
            </div>
          </div>
          <div class="jm-st-preview-stage" id="st-stage">
            <div class="jm-st-chat-mock">AI 角色回复正文片段……</div>
            <div id="st-preview"></div>
          </div>
          <div class="lk-scope-bar">
            <button type="button" data-st-demo="auto">预设原内容</button>
            <button type="button" data-st-demo="timebar">时空状态栏示例</button>
            <button type="button" data-st-demo="affection">角色好感示例</button>
            <button type="button" data-st-demo="story">正文段落示例</button>
          </div>
          <textarea id="st-sample" rows="4" placeholder="可自由编辑测试内容，实时看状态栏效果…"></textarea>
          <details class="lk-fold lk-subfold">
            <summary><span>查看 / 复制生成的 HTML 与正则 JSON</span><small>代码 ▾</small></summary>
            <div class="lk-fold-body">
              <pre class="jm-st-code" id="st-code-html"></pre>
              <div class="jm-st-mini-acts">
                <button type="button" data-st="copyHtml">复制美化 HTML</button>
                <button type="button" data-st="copyJson">复制正则 JSON</button>
              </div>
            </div>
          </details>
          <div class="jm-st-savebar">
            <button type="button" data-st="save" id="st-save-btn" class="primary">新建保存到预设</button>
            <button type="button" data-st="saveAsNew" id="st-save-new-btn" hidden>另存为新规则</button>
            <button type="button" data-st="exportOne">导出 .json</button>
          </div>
        </div>
      </div>
    </div>`,
    null,
    '完成',
    true,
  );
  $('.modal').classList.add('look-dialog');

  const root = $('#jm-st-studio');
  let seq = 0;

  function renderUI() {
    const saved = getSavedRules();
    $('#st-existing').innerHTML =
      `<option value="">＋ 新建状态栏美化（当前预设已有 ${saved.length} 条正则）</option>` +
      saved
        .map(
          (r, i) =>
            `<option value="${esc(r.id)}" ${st.editId === r.id ? 'selected' : ''}>替换已有：${esc(r.scriptName || '规则 ' + (i + 1))}</option>`,
        )
        .join('');

    $('#st-tag-pick').innerHTML =
      `<option value="">从预设标签选择（${tags.size} 个）</option>` +
      [...tags.keys()]
        .map((t) => `<option value="${esc(t)}" ${st.tagName === t ? 'selected' : ''}>&lt;${esc(t)}&gt;</option>`)
        .join('');
    $('#st-tag-name').value = st.tagName;
    $('#st-rule-name').value = st.name;

    const groups = [...new Set(STATUS_PRESETS.map((x) => x.group))];
    $('#st-presets').innerHTML = groups
      .map(
        (gn) =>
          `<div class="jm-st-pgroup"><small>${esc(gn)}</small><div class="lk-styles">${STATUS_PRESETS.filter((x) => x.group === gn)
            .map((p) => `<button type="button" data-st-preset="${p.id}" class="${st.presetId === p.id ? 'on' : ''}">${esc(p.name)}</button>`)
            .join('')}</div></div>`,
      )
      .join('');

    $('#st-cchips').innerHTML = COLOR_CHIPS.map(
      ([nm, bg, fg, ac], i) =>
        `<button type="button" data-st-cchip="${i}" style="background:${bg};color:${fg};border-color:${ac}"><span style="background:${ac}"></span>${nm}</button>`,
    ).join('');

    $('#st-bg').value = st.bg;
    $('#st-fg').value = st.fg;
    $('#st-accent').value = st.accent;
    $('#st-border').value = st.border;
    $('#st-shadow').value = st.shadow;
    $('#st-radius').value = st.radius;
    $('#st-radius-v').textContent = st.radius + 'px';
    $('#st-pad').value = st.pad;
    $('#st-pad-v').textContent = st.pad + 'px';
    $('#st-font').value = st.font;
    $('#st-align').value = st.align;
    $('#st-size').value = st.size;
    $('#st-size-v').textContent = st.size + 'px';
    $('#st-lh').value = String(st.lh);
    $('#st-header').checked = !!st.header;
    $('#st-header-row').hidden = !st.header;
    $('#st-hicon').value = st.headerIcon || '';
    $('#st-htext').value = st.headerText || '';
    $('#st-fold').value = st.foldMode;
    $('#st-ftitle').hidden = st.foldMode === 'none';
    $('#st-ftitle').value = st.foldTitle || '';

    $('#st-stage').className = 'jm-st-preview-stage ' + (st.previewBg === 'dark' ? 'is-dark' : 'is-light');
    $('#st-bg-dark').classList.toggle('soft', st.previewBg === 'dark');
    $('#st-bg-light').classList.toggle('soft', st.previewBg === 'light');

    $('#st-save-btn').textContent = st.editId ? '替换所选规则' : '新建保存到预设';
    $('#st-save-new-btn').hidden = !st.editId;
    if ($('#st-del-btn')) $('#st-del-btn').hidden = !st.editId;
  }

  async function updatePreview() {
    const ticket = ++seq;
    try {
      const rule = buildRule();
      $('#st-code-html').textContent = rule.replaceString;
      const sample = $('#st-sample').value;
      const res = await runRules(sample, [rule]);
      if (!root.isConnected || ticket !== seq) return;
      safePreview($('#st-preview'), res.source);
    } catch (err) {
      $('#st-preview').textContent = '⚠ ' + err.message;
    }
  }

  root.onclick = (e) => {
    const pre = e.target.closest('[data-st-preset]');
    if (pre) {
      const found = STATUS_PRESETS.find((x) => x.id === pre.dataset.stPreset);
      if (found) {
        st.presetId = found.id;
        Object.assign(st, {
          bg: found.bg,
          fg: found.fg,
          accent: found.accent,
          border: found.border,
          radius: found.radius,
          pad: found.pad,
          shadow: found.shadow,
          font: found.font,
          size: found.size,
          align: found.align,
          lh: found.lh,
          header: found.header,
          headerIcon: found.headerIcon,
          headerText: found.headerText,
        });
        renderUI();
        updatePreview();
      }
      return;
    }
    const cc = e.target.closest('[data-st-cchip]');
    if (cc) {
      const [, bg, fg, ac] = COLOR_CHIPS[+cc.dataset.stCchip];
      st.bg = bg;
      st.fg = fg;
      st.accent = ac;
      renderUI();
      updatePreview();
      return;
    }
    const bgBtn = e.target.closest('[data-st-bg]');
    if (bgBtn) {
      st.previewBg = bgBtn.dataset.stBg;
      renderUI();
      return;
    }
    const dm = e.target.closest('[data-st-demo]');
    if (dm) {
      $('#st-sample').value = currentSampleText(dm.dataset.stDemo);
      updatePreview();
      return;
    }
    const cmd = e.target.closest('[data-st]')?.dataset.st;
    if (!cmd) return;
    try {
      if (cmd === 'saveScheme') {
        if (!schemes) return;
        const inp = $('#st-scheme-name');
        const nm = (inp?.value || '').trim() || (st.name || '').trim() || '状态栏方案 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const snap = { ...st, editId: '' };
        const saved = schemes.save(nm, snap);
        if (inp) inp.value = '';
        renderStSchemes(saved.id);
        toast(`已保存状态栏方案「${saved.name}」`);
      } else if (cmd === 'applyScheme') {
        const id = $('#st-scheme-pick')?.value;
        const item = (schemes?.list?.() || []).find((x) => x.id === id);
        if (!item) return toast('请先选择一个已保存的状态栏方案');
        Object.assign(st, clone(item.data), { editId: st.editId });
        renderUI();
        $('#st-sample').value = currentSampleText('auto');
        updatePreview();
        toast(`已套用状态栏方案「${item.name}」`);
      } else if (cmd === 'delScheme') {
        const id = $('#st-scheme-pick')?.value;
        const item = (schemes?.list?.() || []).find((x) => x.id === id);
        if (!item) return toast('暂无可删除的方案');
        const btn = e.target.closest('[data-st]');
        if (!confirmTwoStep(btn, id, '确认删除？', '删除', `再次点击删除方案「${item.name}」`, toast)) return;
        schemes.remove(id);
        renderStSchemes();
        toast(`已删除方案「${item.name}」`);
      } else if (cmd === 'delRule') {
        if (!st.editId) return;
        const btn = e.target.closest('[data-st]');
        if (!confirmTwoStep(btn, st.editId, '确认删除？', '删除此规则', '再次点击从当前预设草稿删除此状态栏规则', toast)) return;
        const delId = st.editId;
        transact('删除状态栏美化', (data) => {
          const arr = ensureRegexArray(data);
          const idx = arr.findIndex((x) => x.id === delId);
          if (idx >= 0) arr.splice(idx, 1);
        }, w, true);
        st.editId = '';
        st.name = '';
        renderUI();
        updatePreview();
        toast('已从预设草稿删除该状态栏规则');
      } else if (cmd === 'copyHtml') {
        copy(buildRule().replaceString);
      } else if (cmd === 'copyJson') {
        copy(JSON.stringify(buildRule(), null, 2));
      } else if (cmd === 'exportOne') {
        const r = buildRule();
        download((r.scriptName || 'status-beauty') + '.json', JSON.stringify(r, null, 2));
        toast('已导出状态栏美化正则 .json');
      } else if (cmd === 'save' || cmd === 'saveAsNew') {
        const forceNew = cmd === 'saveAsNew';
        const rule = buildRule(forceNew);
        transact(forceNew || !st.editId ? '新建状态栏美化' : '替换状态栏美化', (data) => {
          const arr = ensureRegexArray(data);
          const idx = arr.findIndex((x) => x.id === rule.id);
          if (idx < 0) arr.push(rule);
          else arr[idx] = rule;
        }, w, true);
        st.editId = rule.id;
        st.name = rule.scriptName;
        renderUI();
        toast(forceNew ? '已另存为新的美化规则' : st.editId ? '已替换预设草稿中的对应规则' : '已保存到预设草稿');
      }
    } catch (err) {
      warn(err);
    }
  };

  root.onchange = (e) => {
    const el = e.target;
    if (el.id === 'st-existing') {
      st.editId = el.value;
      const found = getSavedRules().find((x) => x.id === st.editId);
      if (found) {
        st.name = found.scriptName || '';
        const tm = String(found.findRegex || '').match(/<([a-zA-Z_\u3400-\u9fff][\w\u3400-\u9fff:.-]*)/);
        if (tm) st.tagName = tm[1];
      } else {
        st.name = '';
      }
      renderUI();
      $('#st-sample').value = currentSampleText('auto');
      updatePreview();
      return;
    }
    if (el.id === 'st-tag-pick' && el.value) {
      st.tagName = el.value;
      $('#st-tag-name').value = el.value;
      $('#st-sample').value = currentSampleText('auto');
      updatePreview();
      return;
    }
    if (el.id === 'st-border') st.border = el.value;
    else if (el.id === 'st-shadow') st.shadow = el.value;
    else if (el.id === 'st-font') st.font = el.value;
    else if (el.id === 'st-align') st.align = el.value;
    else if (el.id === 'st-lh') st.lh = el.value;
    else if (el.id === 'st-header') {
      st.header = el.checked;
      $('#st-header-row').hidden = !st.header;
    } else if (el.id === 'st-fold') {
      st.foldMode = el.value;
      $('#st-ftitle').hidden = st.foldMode === 'none';
    }
    updatePreview();
  };

  root.oninput = (e) => {
    const el = e.target;
    if (el.id === 'st-tag-name') {
      st.tagName = el.value;
      $('#st-sample').value = currentSampleText('auto');
    } else if (el.id === 'st-rule-name') st.name = el.value;
    else if (el.id === 'st-bg') st.bg = el.value;
    else if (el.id === 'st-fg') st.fg = el.value;
    else if (el.id === 'st-accent') st.accent = el.value;
    else if (el.id === 'st-radius') {
      st.radius = +el.value;
      $('#st-radius-v').textContent = st.radius + 'px';
    } else if (el.id === 'st-pad') {
      st.pad = +el.value;
      $('#st-pad-v').textContent = st.pad + 'px';
    } else if (el.id === 'st-size') {
      st.size = +el.value;
      $('#st-size-v').textContent = st.size + 'px';
    } else if (el.id === 'st-hicon') st.headerIcon = el.value;
    else if (el.id === 'st-htext') st.headerText = el.value;
    else if (el.id === 'st-ftitle') st.foldTitle = el.value;
    updatePreview();
  };

  function renderStSchemes(selectId = '') {
    const sel = $('#st-scheme-pick');
    const cnt = $('#st-scheme-count');
    if (!sel) return;
    const list = schemes?.list?.() || [];
    if (cnt) cnt.textContent = list.length ? `已存 ${list.length} 套` : '跨预设复用';
    sel.innerHTML = list.length
      ? list.map((x) => `<option value="${esc(x.id)}" ${selectId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')
      : '<option value="">暂无已存方案</option>';
  }
  renderStSchemes();
  renderUI();
  $('#st-sample').value = currentSampleText('auto');
  updatePreview();
}
