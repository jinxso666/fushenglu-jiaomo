import { uid, clone, sorted } from './engine.js';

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

function hexToRgba(hex, alpha = 1) {
  const a = Math.max(0, Math.min(1, Number.isFinite(+alpha) ? +alpha : 1));
  const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return hex || 'transparent';
  if (a >= 0.995) return '#' + m[1];
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a.toFixed(2)})`;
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

const MVU_SYS_TAG_RE = /^(updatevariable|statusplaceholderimpl|statusplaceholder)$/i;
function isMvuSysTag(tagOrRegex) {
  const str = String(tagOrRegex || '');
  return /(?:updatevariable|statusplaceholderimpl|statusplaceholder)/i.test(str);
}

function ensureRegexArray(data) {
  data.extensions ??= {};
  if (data.extensions.regex_scripts===undefined) data.extensions.regex_scripts=[];
  const arr=data.extensions.regex_scripts;
  if(!Array.isArray(arr)||arr.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('预设内嵌正则格式异常，已停止修改。');
  const ids=arr.map(r=>r.id).filter(Boolean);
  if(new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||id.startsWith('__idx:')))throw Error('编号重复或格式不兼容，请核对正则编号。');
  return data.extensions.regex_scripts;
}

// Keep the original object and write only controls that changed after loading.
function putRule(arr,rule,selected,initial,beauty=false){
  if(!selected){
    if(!rule.id||arr.some(r=>r.id===rule.id))throw Error('正则编号冲突，未添加。');
    arr.push(rule);return false;
  }
  const old=arr.find(r=>r.id===selected);
  if(!old||!initial||initial.id!==selected)throw Error('无法确认原正则编号。请重新选择，或另存为新规则。');
  const keys=beauty?['scriptName','findRegex','replaceString','group']:
    ['scriptName','findRegex','replaceString','trimStrings','placement','disabled','markdownOnly','promptOnly','runOnEdit','minDepth','maxDepth','group'];
  for(const key of keys){
    if(JSON.stringify(rule[key])===JSON.stringify(initial[key]))continue;
    if(rule[key]!==undefined)old[key]=rule[key];
    else if(key==='group')delete old.group;
  }
  return true;
}

function confirmTwoStep(btn, key, ackText, origText, hintText, toast) {
  if (!btn) return false;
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

function peelOuterDetails(str) {
  const s = String(str || '').trim();
  const openM = s.match(/^<details(\b[^>]*)>/i);
  if (!openM) return null;
  const re = /<\/?details\b[^>]*>/gi;
  let depth = 0, endIdx = -1, m;
  while ((m = re.exec(s))) {
    if (m[0][1] === '/') {
      depth--;
      if (depth === 0) {
        endIdx = m.index;
        if (re.lastIndex !== s.length) return null;
        break;
      }
    } else {
      depth++;
    }
  }
  if (depth !== 0 || endIdx < 0) return null;
  const body = s.slice(openM[0].length, endIdx);
  const sumM = body.match(/^\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*)$/i);
  if (!sumM) return null;
  return {
    attrs: openM[1] || '',
    title: unescHtml(String(sumM[1] || '').replace(/<[^>]+>/g, '').trim()),
    inner: String(sumM[2] || '').trim(),
  };
}

function unwrapDetailsWrapper(html) {
  let cur = String(html || '').trim();
  let foldMode = 'none';
  let foldTitle = '';
  let guard = 0;
  while (guard++ < 6) {
    const peeled = peelOuterDetails(cur);
    if (!peeled) break;
    if (foldMode === 'none') {
      foldMode = /\bopen(?:\s*=|\b)/i.test(peeled.attrs) ? 'open' : 'closed';
      foldTitle = peeled.title;
    } else if (!foldTitle && peeled.title) {
      foldTitle = peeled.title;
    }
    cur = peeled.inner;
  }
  return { inner: cur, foldMode, foldTitle };
}

function unescHtml(s) {
  return String(s ?? '')
    .replaceAll('&#36;', '$')
    .replaceAll('&quot;', '"')
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}

function unescRegexLiteral(s) {
  return String(s || '')
    .replace(/\\r\?\\n/g, '\n')
    .replace(/\\([.*+?^$()|[\]{}\/\\])/g, '$1');
}

function isBeautyRule(r) {
  const rep = String(r?.replaceString || '');
  if (!rep) return false;
  if (/^<details(?:\s+open)?><summary>[^<]*<\/summary><div style="white-space:pre-wrap;padding:6px 0;">\$1<\/div><\/details>$/i.test(rep.trim())) {
    return false;
  }
  return /<(div|section|table|style)\b/i.test(rep) && /style\s*=|border|background|padding/i.test(rep);
}

function scanStRegexGroupStores() {
  const stores = [];
  try {
    const es = globalThis.SillyTavern?.getContext?.()?.extensionSettings;
    if (!es || typeof es !== 'object') return stores;
    for (const [k, v] of Object.entries(es)) {
      if (!v || typeof v !== 'object') continue;
      if (!/(regex.*group|group.*regex|regex.*folder|regex_scripts)/i.test(k)) continue;
      stores.push({ key: k, val: v });
    }
  } catch {}
  return stores;
}

function getStGroupForRuleId(ruleId) {
  if (!ruleId) return '';
  try {
    for (const { val } of scanStRegexGroupStores()) {
      const lists = [val.groups, val.presetGroups, val.folders, Array.isArray(val) ? val : null].filter(Array.isArray);
      for (const arr of lists) {
        for (const g of arr) {
          if (!g || typeof g !== 'object') continue;
          const gname = String(g.name || g.title || g.label || '').trim();
          if (!gname) continue;
          const ids = g.scripts || g.scriptIds || g.items || g.members || g.ids || g.regexIds;
          if (Array.isArray(ids) && ids.includes(ruleId)) return gname;
        }
      }
      for (const mapKey of ['scriptGroups', 'ruleGroups', 'assignments', 'mapping', 'map']) {
        const mp = val[mapKey];
        if (mp && typeof mp === 'object' && typeof mp[ruleId] === 'string' && mp[ruleId].trim()) {
          return mp[ruleId].trim();
        }
      }
    }
  } catch {}
  return '';
}

function getRuleGroup(r) {
  if (!r || typeof r !== 'object') return '';
  const direct = String(r.group || r.groupName || r.folder || '').trim();
  if (direct) return direct;
  return getStGroupForRuleId(r.id);
}

function listAllRuleGroups(saved) {
  const set = new Set();
  for (const r of saved || []) {
    const g = getRuleGroup(r);
    if (g) set.add(g);
  }
  try {
    for (const { val } of scanStRegexGroupStores()) {
      const lists = [val.groups, val.presetGroups, val.folders, Array.isArray(val) ? val : null].filter(Array.isArray);
      for (const arr of lists) {
        for (const g of arr) {
          const gname = String(g?.name || g?.title || g?.label || '').trim();
          if (gname) set.add(gname);
        }
      }
    }
  } catch {}
  return [...set];
}

function renderSharedRuleListHtml(saved, activeId, prefix, esc) {
  if (!saved.length) {
    return '<div class="lk-help">当前预设暂无内嵌正则（保存后会存入本预设草稿的 <code>extensions.regex_scripts</code>，状态栏美化与正则工坊共用此列表）。</div>';
  }
  return saved
    .map((r, i) => {
      const beauty = isBeautyRule(r);
      const rid = r.id || ('__idx:' + i);
      const grp = getRuleGroup(r);
      const on = Boolean(activeId && (r.id === activeId || ('__idx:' + i) === activeId));
      return `<div class="jm-rule-item ${on ? 'on' : ''} ${r.disabled ? 'is-off' : ''}" data-${prefix}-pick="${esc(rid)}" data-${prefix}-idx="${i}">
        <span class="jm-rule-idx" title="按从上到下顺序依次执行">${String(i + 1).padStart(2, '0')}</span>
        <span class="jm-rule-tag ${beauty ? 'is-beauty' : ''}">${beauty ? '状态栏美化' : '正则'}</span>
        <span class="jm-rule-name" title="${esc(r.scriptName || '规则 ' + (i + 1))}">${esc(r.scriptName || '规则 ' + (i + 1))}</span>
        <span class="jm-rule-grp ${grp ? '' : 'is-empty'}" title="${grp ? '所属分组：' + esc(grp) : '当前未分组'}">${grp ? '📁 ' + esc(grp) : '未分组'}</span>
        <button type="button" data-${prefix}-pick="${esc(rid)}" data-${prefix}-idx="${i}" class="plain" title="打开查看或修改这条规则">${on ? '查看中' : '查看'}</button>
        <button type="button" data-${prefix}-move="${i}:-1" class="plain" ${i === 0 ? 'disabled' : ''} title="上移（更早执行）">↑</button>
        <button type="button" data-${prefix}-move="${i}:1" class="plain" ${i === saved.length - 1 ? 'disabled' : ''} title="下移（更晚执行）">↓</button>
        <button type="button" data-${prefix}-tog="${esc(rid)}" data-${prefix}-idx="${i}" class="plain" title="切换启用或停用">${r.disabled ? '已停用' : '已启用'}</button>
      </div>`;
    })
    .join('');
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
    editId: '',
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
    group: '',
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
    {
      label: '安全隐藏 MVU 变量块',
      apply: () => {
        state.name = '隐藏 MVU 变量更新块（安全）';
        state.targetMode = 'tag';
        state.tagName = 'UpdateVariable';
        state.action = 'hide';
        state.placement = [2];
        state.markdownOnly = true;
        state.promptOnly = false;
        state.runOnEdit = true;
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

  function syncRxFromDom() {
    if ($('#rx-name-save')) state.name = $('#rx-name-save').value;
    else if ($('#rx-name')) state.name = $('#rx-name').value;
    if ($('#rx-group')) state.group = $('#rx-group').value;
    else if ($('#rx-group-top')) state.group = $('#rx-group-top').value;
    if ($('#rx-disabled')) state.disabled = $('#rx-disabled').checked;
    if ($('#rx-tag-name')) state.tagName = $('#rx-tag-name').value;
    if ($('#rx-dstart')) state.delimStart = $('#rx-dstart').value;
    if ($('#rx-dend')) state.delimEnd = $('#rx-dend').value;
    if ($('#rx-lit')) state.literal = $('#rx-lit').value;
    if ($('#rx-icase')) state.ignoreCase = $('#rx-icase').checked;
    if ($('#rx-raw-find')) state.rawFind = $('#rx-raw-find').value;
    if ($('#rx-raw-flags')) state.rawFlags = $('#rx-raw-flags').value;
    if ($('#rx-caption')) state.caption = $('#rx-caption').value;
    if ($('#rx-rep-text')) state.replaceText = $('#rx-rep-text').value;
    if ($('#rx-prefix')) state.prefix = $('#rx-prefix').value;
    if ($('#rx-suffix')) state.suffix = $('#rx-suffix').value;
    if ($('#rx-custom-rep')) state.customReplace = $('#rx-custom-rep').value;
    if ($('#rx-mdOnly')) state.markdownOnly = $('#rx-mdOnly').checked;
    if ($('#rx-prOnly')) state.promptOnly = $('#rx-prOnly').checked;
    if ($('#rx-onEdit')) state.runOnEdit = $('#rx-onEdit').checked;
    if ($('#rx-minD')) state.minDepth = $('#rx-minD').value;
    if ($('#rx-maxD')) state.maxDepth = $('#rx-maxD').value;
    if ($('#rx-trims')) state.trimStrings = $('#rx-trims').value;
  }

  function buildRule(forceNewId = false) {
    let findRegex = '';
    const flags = state.ignoreCase ? 'gi' : 'g';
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
      id: !forceNewId && state.editId && !String(state.editId).startsWith('__idx:') ? state.editId : uid(),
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
      ...((state.group || '').trim() ? { group: (state.group || '').trim() } : {}),
    };
  }

  function findSavedRule(ruleId, idxHint = -1) {
    const saved = getSavedRules();
    if (typeof ruleId === 'string' && ruleId.startsWith('__idx:')) {
      const n = Number(ruleId.slice(6));
      if (Number.isInteger(n) && saved[n]) return { rule: saved[n], idx: n };
    }
    if (ruleId) {
      const i = saved.findIndex((x) => x.id === ruleId);
      if (i >= 0) return { rule: saved[i], idx: i };
    }
    if (idxHint >= 0 && saved[idxHint]) return { rule: saved[idxHint], idx: idxHint };
    return null;
  }

  let rxInitial=null;
  function loadExistingRule(ruleId, idxHint = -1) {
    const hit = findSavedRule(ruleId, idxHint);
    if (!hit) {
      state.editId = '';
      return null;
    }
    const { rule: r, idx } = hit;
    state.editId = r.id || ('__idx:' + idx);
    state.name = r.scriptName || '';
    state.disabled = !!r.disabled;
    state.ignoreCase = false;

    const raw = String(r.findRegex || '').trim();
    const slashM = raw.match(/^\/([\s\S]+)\/([gimsuyd]*)$/);
    const body = slashM ? slashM[1] : raw;
    const fl = slashM ? (slashM[2] || 'g') : 'g';

    // Reverse-parse findRegex back into beginner-friendly targetMode whenever possible
    const tagM =
      body.match(/^<([^<>\s\\]+)(?:\(\?:\\s\[\^<>\]\*\?\)\?|\\b\[\^>\]\*|\[\^>\]\*)>\(\[\\s\\S\]\*\?\)<\\\/\1(?:\\s\*)?>$/) ||
      body.match(/^<([^<>\s\\]+)(?:\(\?:\\s\[\^<>\]\*\?\)\?|\\b\[\^>\]\*|\[\^>\]\*)>\\s\*\(\[\\s\\S\]\*\?\)\\s\*<\\\/\1(?:\\s\*)?>$/);
    if (tagM) {
      state.targetMode = 'tag';
      state.tagName = unescRegexLiteral(tagM[1]);
      state.ignoreCase = /i/.test(fl);
      state.rawFind = raw;
      state.rawFlags = fl;
    } else {
      const delimM = body.match(/^(.+?)\(\[\\s\\S\]\*\?\)(.+?)$/);
      if (delimM && !/[()\[\]{}*+?|^$]/.test(delimM[1].replace(/\\./g, '')) && !/[()\[\]{}*+?|^$]/.test(delimM[2].replace(/\\./g, ''))) {
        state.targetMode = 'delim';
        state.delimStart = unescRegexLiteral(delimM[1]);
        state.delimEnd = unescRegexLiteral(delimM[2]);
        state.ignoreCase = /i/.test(fl);
        state.rawFind = raw;
        state.rawFlags = fl;
      } else {
        state.targetMode = 'custom';
        state.rawFind = raw;
        state.rawFlags = fl;
        state.ignoreCase = /i/.test(fl);
      }
    }

    // Reverse-parse replaceString back into beginner-friendly action whenever possible
    const rep = r.replaceString ?? '';
    const foldM = String(rep).match(/^<details(\s+open)?><summary>([\s\S]*?)<\/summary><div style="white-space:pre-wrap;padding:6px 0;">\$1<\/div><\/details>$/);
    if (rep === '') {
      state.action = 'hide';
    } else if (foldM) {
      state.action = foldM[1] ? 'opened' : 'fold';
      state.caption = unescHtml(foldM[2]) || '展开查看';
    } else if (rep === '$1') {
      state.action = 'unwrap';
    } else if (rep === '\n\n$1\n\n') {
      state.action = 'separate';
    } else if (rep === '\n\n' && /\\n\{3,\}/.test(body)) {
      state.action = 'squeeze';
    } else {
      state.action = 'custom';
      state.customReplace = rep;
    }

    state.placement = Array.isArray(r.placement) && r.placement.length ? [...r.placement] : [2];
    state.markdownOnly = r.markdownOnly !== false;
    state.promptOnly = !!r.promptOnly;
    state.runOnEdit = r.runOnEdit !== false;
    state.minDepth = r.minDepth == null ? '' : String(r.minDepth);
    state.maxDepth = r.maxDepth == null ? '' : String(r.maxDepth);
    state.trimStrings = Array.isArray(r.trimStrings) ? r.trimStrings.join('\n') : '';
    state.group = getRuleGroup(r);
    try{rxInitial=buildRule()}catch{rxInitial=null}
    return r;
  }

  function summarizeCurrentRule() {
    if (!state.editId) return '';
    const plNames = { 2: 'AI 回复', 1: '用户消息', 5: '世界书', 3: '斜杠命令' };
    const plText = (state.placement.length ? state.placement : [2]).map((n) => plNames[n] || String(n)).join('、');
    let effText = '修改原文';
    if (state.markdownOnly && state.promptOnly) effText = '屏幕和发给 AI 都生效';
    else if (state.markdownOnly) effText = '仅影响聊天显示（AI 下一轮仍可见）';
    else if (state.promptOnly) effText = '仅影响发给 AI（屏幕可见，下一轮不发给 AI）';
    const actText = actionMeta[state.action]?.[0] || '自定义替换';
    const grpText = (state.group || '').trim() ? ` ｜ 分组：${state.group.trim()}` : '';
    const offText = state.disabled ? '（当前已停用）' : '';
    return `正在查看：${state.name || '未命名正则'}${offText} ｜ 处理：${actText} ｜ 位置：${plText} ｜ 生效：${effText}${grpText}`;
  }

  function makeDemoText() {
    if (state.targetMode === 'tag') {
      const tn = (state.tagName || 'think').trim() || 'think';
      const inner = tags.get(tn) || '这里是标签内的示例正文内容。\n第二行内容示例。';
      return `正文开头一段话。\n<${tn}>\n${inner}\n</${tn}>\n正文结尾一段话。`;
    }
    if (state.targetMode === 'delim') {
      return `正文开头。\n${state.delimStart || '【'}这里是成对符号包裹的示例文字${state.delimEnd || '】'}\n正文结尾。`;
    }
    if (state.targetMode === 'literal') {
      return `前文示例。${state.literal || '需要处理的固定文字'}。后文示例。`;
    }
    // Even in custom mode, sniff any <tag> in rawFind so saved rules preview immediately
    const sniff = String(state.rawFind || '').match(/<([a-zA-Z_\u3400-\u9fff][\w\u3400-\u9fff:.-]*)/);
    if (sniff) {
      const tn = sniff[1];
      const inner = tags.get(tn) || '这里是标签内的示例正文内容。\n第二行内容示例。';
      return `正文开头一段话。\n<${tn}>\n${inner}\n</${tn}>\n正文结尾一段话。`;
    }
    return `正文第一行。\n\n\n\n<think>这里是思考过程示例</think>\n正文第二行。`;
  }

  pop(
    '正则工坊',
    `<div class="jm-studio" id="jm-rx-studio">
      <div class="jm-st-left">
        <div class="lk-help">
          正则相当于给酒馆装一个「自动文本处理小助手」：在文字显示到屏幕上（或发给 AI）前，自动帮你隐藏、折叠、替换或清理指定内容。左侧配规则，右侧输入示例实时核对效果。
          <details class="lk-fold lk-subfold jm-rx-guide">
            <summary><span>新手速查：什么情况需要用正则？怎么搭配勾选？</span><small>8 个常见场景 ▾</small></summary>
            <div class="lk-fold-body jm-rx-guide-body">
              <p><b>1. AI 回复里冒出一大段 &lt;think&gt; / &lt;thinking&gt; 思考过程，占屏又出戏</b><br>建议：点下方快捷按钮「隐藏思维链」或「折叠思考过程」，勾 <b>AI 回复 + 仅影响聊天显示</b>。</p>
              <p><b>2. 正文外面露出一对 &lt;content&gt; / &lt;story&gt; 等多余尖括号标签</b><br>建议：匹配目标选 <b>语义标签</b> 填标签名 → 处理方式选 <b>去除外层标签</b> → 勾 <b>AI 回复 + 仅影响聊天显示</b>，画面立刻只留正文。</p>
              <p><b>3. 想把状态栏 / 好感栏（如 &lt;status&gt; / &lt;timebar&gt;）做成好看卡片</b><br>建议：直接去 <b>「状态栏美化」</b> 选模板调样式（本质也是自动生成正则），不用在这里手写代码。</p>
              <p><b>4. 长对话里旧楼层的状态栏或思维链越积越多，占屏或浪费 Token</b><br>建议：展开「高级限制」，把 <b>最小深度</b> 填 <code>1</code>（最新一条保留，倒数第 2 条起生效）：想省屏幕选 <b>折叠 + 仅影响聊天显示</b>；想省 Token 选 <b>隐藏整段 + 仅影响发给 AI</b>。</p>
              <p><b>5. AI 爱输出多余空行、HTML 注释 &lt;!-- ... --&gt; 或固定口癖/错字</b><br>建议：空行和注释直接点下方快捷按钮；固定口癖选 <b>固定文字</b> → <b>替换为指定文字</b>（留空即删除）。</p>
              <p><b>6. 想把旁白、心声、系统提示（如 【…】）折叠或独立分段</b><br>建议：选 <b>成对符号</b> 填前后符号 → 选 <b>折叠</b> 或 <b>独立成段</b> → 勾 <b>AI 回复 + 仅影响聊天显示</b>。</p>
              <p><b>7. 怕配错把聊天搞坏？</b><br>建议：先在右侧贴一段真实 AI 回复，看到「✓ 命中」且预览满意再保存。只勾 <b>仅影响聊天显示</b> 时<b>绝不改动真实聊天记录</b>，随时停用或删除即可还原。</p>
              <p><b>8. 玩 MVU 自动变量角色卡时，回复里露出 &lt;UpdateVariable&gt; 更新代码</b><br>建议：点下方快捷按钮「安全隐藏 MVU 变量块」，<b>必须勾「仅影响聊天显示」</b>且不要删改原消息，否则 MVU 脚本读不到更新代码会导致数值不动。</p>
            </div>
          </details>
        </div>
        <div class="lk-box">
          <div class="lk-box-head">
            <b>当前编辑的正则规则</b>
            <div class="jm-st-mini-acts">
              <button type="button" data-rx="exportAll" title="导出当前预设里已保存的全部正则规则为合集 .json">导出全部正则 .json</button>
            </div>
          </div>
          <div class="lk-pair">
            <select id="rx-existing" aria-label="选择新建或编辑已有正则"></select>
            <button type="button" data-rx="delRule" id="rx-del-btn" class="jm-btn-danger" hidden>删除规则</button>
          </div>
          <div class="jm-rule-list" id="rx-rule-list"></div>
          <div id="rx-viewing-bar" class="lk-help" hidden style="background:color-mix(in srgb,var(--main) 9%,var(--paper));border:1px solid color-mix(in srgb,var(--main) 28%,transparent);border-radius:8px;padding:7px 10px;color:var(--ink);"></div>
          <div class="lk-help">新建不会替换同名规则。要修改已有正则，请先点选它。正则按 <b>01 → 02 → 03</b> 从上到下依次执行，可点 <b>↑ ↓</b> 调整顺序。</div>
          <div class="lk-pair">
            <input id="rx-name" placeholder="规则名称（留空则自动命名）" maxlength="60">
            <input id="rx-group-top" list="rx-group-list" placeholder="所属分组（可自填或选已有组）" maxlength="40" style="max-width:200px">
            <datalist id="rx-group-list"></datalist>
            <label class="lk-check"><input type="checkbox" id="rx-disabled"><span>停用</span></label>
          </div>
          <div class="jm-grp-mgr" id="rx-grp-mgr">
            <select id="rx-grp-old" aria-label="选择要改名的分组或批量归组范围"></select>
            <input id="rx-grp-new" placeholder="新分组名（留空=取消分组）" maxlength="40">
            <button type="button" data-rx="renameGroup" class="soft">改组名 / 归组</button>
          </div>
        </div>

        <div class="lk-box jm-scheme-box">
          <div class="lk-box-head"><b>我的正则方案</b><small id="rx-scheme-count">跨预设复用</small></div>
          <div class="jm-scheme-row">
            <input id="rx-scheme-name" placeholder="给当前正则配置起个名（如：隐藏思维链）" maxlength="48">
            <button type="button" data-rx="saveScheme" class="soft">存为新方案</button>
          </div>
          <div class="jm-scheme-row">
            <select id="rx-scheme-pick" aria-label="选择已保存的正则方案"></select>
            <button type="button" data-rx="applyScheme">套用</button>
            <button type="button" data-rx="updateScheme" title="用当前配置覆盖更新所选方案">更新所选</button>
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
          <div class="lk-box-head"><b>2. 处理方式与生效范围</b><small>怎么处理 + 用在哪里</small></div>
          <div class="lk-styles" id="rx-actions"></div>
          <small id="rx-action-help" class="lk-help"></small>
          <div id="rx-action-fields"></div>
          <div class="lk-sublabel">作用位置（去哪里找这段字）</div>
          <div class="lk-checks" id="rx-placements"></div>
          <div class="lk-help">• <b>AI 回复</b>（99% 勾这个）：只管模型发出来的话（隐藏思考链、折叠摘要、美化状态栏都勾它）。<br>• <b>用户消息</b>：只管你自己发出的话。<br>• <b>世界书 / 斜杠命令</b>：平时不用勾，只在专门处理世界书或 <code>/命令</code> 输出时勾。</div>
          <div class="lk-sublabel">生效方式（最关键：决定「你看得到吗」和「AI 下一轮还能看到吗」）</div>
          <div class="lk-checks" id="rx-flags"></div>
          <div id="rx-mvu-warn" class="jm-mvu-warn" hidden></div>
          <div class="lk-help">• <b>仅影响聊天显示</b>：只改屏幕画面，<b>AI 下一轮照常记得原文</b>（美化状态栏、折叠思考链、隐藏 MVU 变量块必勾）。<br>• <b>仅影响发给 AI</b>：你屏幕照常看得见，但<b>下一轮发给 AI 时自动删掉省 Token</b>（比如「创作摘要·不发送给AI」就勾它）。<br>• <b>两个都勾</b>：你看不见，AI 下一轮也看不见。<br>• <b>编辑消息时生效</b>：手动改完历史消息点保存后，自动重新跑一遍这条正则。</div>
          <details class="lk-fold lk-subfold">
            <summary><span>高级限制（只管哪几楼 / 提前删掉某些字）</span><small>平时不用填 ▾</small></summary>
            <div class="lk-fold-body">
              <div class="lk-pair">
                <input id="rx-minD" type="number" placeholder="从倒数第几楼开始（0=最新楼，留空全管）">
                <input id="rx-maxD" type="number" placeholder="只管到倒数第几楼（留空不限）">
              </div>
              <div class="lk-help"><b>楼层怎么算</b>：<code>0</code> = 最新那一楼，<code>1</code> = 倒数第 2 楼。比如左边填 <code>1</code>、右边留空，意思是「跳过最新一楼，只对更早的旧楼生效」（常用于让最新回复保持展开、旧楼层自动折叠或不发给 AI）。</div>
              <textarea id="rx-trims" rows="2" placeholder="替换前先删掉的字（每行一个词，不需要留空）"></textarea>
              <div class="lk-help"><b>提前删字</b>：把匹配内容里不想留下的固定词先清掉再替换，平时留空即可。</div>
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
          <div class="lk-sublabel">4. 起名并保存到本预设（不会存到别的预设）</div>
          <div class="lk-pair">
            <input id="rx-name-save" placeholder="给这条正则起个名（如：中文摘要·不发给AI，留空自动起名）" maxlength="60">
            <input id="rx-group" list="rx-group-list" placeholder="所属分组（可选，如：浮世录 预设正则）" maxlength="40" style="max-width:230px">
          </div>
          <div class="lk-help">分组名供酒馆「正则分组」插件识别（留空则不写分组；酒馆原生「预设正则」会自动按你的预设名归在一起）。</div>
          <div class="jm-st-savebar">
            <button type="button" data-rx="save" id="rx-save-btn" class="primary">新增到本预设正则列表</button>
            <button type="button" data-rx="saveAsNew" id="rx-save-new-btn" hidden>保留原条，在本预设另存一条</button>
            <button type="button" data-rx="exportOne" title="仅把这一条正则下载成单独的 .json 文件">单条导出 .json 文件</button>
          </div>
          <div class="lk-help">以上按钮都是存到<b>当前这份预设</b>的正则列表里；改完后点主界面右上角「保存与导出」写入酒馆即可生效。</div>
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
    $('#rx-existing').innerHTML =
      `<option value="">＋ 新建正则规则（当前预设已有 ${saved.length} 条）</option>` +
      saved
        .map(
          (r, i) => {
            const rid = r.id || ('__idx:' + i);
            return `<option value="${esc(rid)}" ${state.editId === rid ? 'selected' : ''}>${r.disabled ? '[停用] ' : ''}${esc(r.scriptName || '规则 ' + (i + 1))}</option>`;
          },
        )
        .join('');
    $('#rx-del-btn').hidden = !state.editId;
    if ($('#rx-rule-list')) $('#rx-rule-list').innerHTML = renderSharedRuleListHtml(saved, state.editId, 'rx', esc);
    const vbar = $('#rx-viewing-bar');
    if (vbar) {
      const sum = summarizeCurrentRule();
      vbar.hidden = !sum;
      vbar.textContent = sum;
    }
    $('#rx-name').value = state.name;
    if ($('#rx-name-save')) $('#rx-name-save').value = state.name;
    if ($('#rx-group')) $('#rx-group').value = state.group || '';
    if ($('#rx-group-top')) $('#rx-group-top').value = state.group || '';
    const allGroups = listAllRuleGroups(saved);
    if ($('#rx-group-list')) {
      $('#rx-group-list').innerHTML = allGroups.map((g) => `<option value="${esc(g)}"></option>`).join('');
    }
    if ($('#rx-grp-old')) {
      const prevVal = $('#rx-grp-old').value;
      const opts = [
        ...allGroups.map((g) => `<option value="grp:${esc(g)}">重命名分组：${esc(g)}</option>`),
        `<option value="__ungrouped">把所有「未分组」正则归到…</option>`,
        `<option value="__all">把本预设全部 ${saved.length} 条正则归到…</option>`,
      ];
      $('#rx-grp-old').innerHTML = opts.join('');
      if (prevVal && [...$('#rx-grp-old').options].some((o) => o.value === prevVal)) {
        $('#rx-grp-old').value = prevVal;
      }
    }
    if ($('#rx-grp-mgr')) $('#rx-grp-mgr').hidden = !saved.length;
    $('#rx-disabled').checked = state.disabled;

    $('#rx-quick-bar').innerHTML = quickPresets
      .map((q, i) => `<button type="button" data-rx-qp="${i}">${esc(q.label)}</button>`)
      .join('');

    $('#rx-tmodes').innerHTML = [
      ['tag', '语义标签 <tag>'],
      ['delim', '成对符号 【…】'],
      ['literal', '固定文字'],
      ['custom', '自定义正则'],
    ]
      .map(([k, t]) => `<button type="button" data-rx-tm="${k}" class="${state.targetMode === k ? 'on' : ''}">${t}</button>`)
      .join('');

    const tf = $('#rx-target-fields');
    if (state.targetMode === 'tag') {
      const tagOpts = [...tags.keys()]
        .map((t) => `<option value="${esc(t)}" ${state.tagName === t ? 'selected' : ''}>&lt;${esc(t)}&gt;</option>`)
        .join('');
      tf.innerHTML =
        `<div class="lk-pair"><select id="rx-tag-pick" aria-label="从预设已有标签选择"><option value="">从当前预设选标签（共 ${tags.size} 个）</option>${tagOpts}</select><input id="rx-tag-name" value="${esc(state.tagName)}" placeholder="或直接输入标签名，如 think"></div>` +
        `<label class="lk-check"><input type="checkbox" id="rx-icase" ${state.ignoreCase ? 'checked' : ''}><span>忽略大小写（同时匹配 &lt;Think&gt;）</span></label>`;
    } else if (state.targetMode === 'delim') {
      tf.innerHTML =
        `<div class="lk-pair"><input id="rx-dstart" value="${esc(state.delimStart)}" placeholder="开始符号，如 【 或 <!--"><input id="rx-dend" value="${esc(state.delimEnd)}" placeholder="结束符号，如 】 或 -->"></div>` +
        `<label class="lk-check"><input type="checkbox" id="rx-icase" ${state.ignoreCase ? 'checked' : ''}><span>忽略大小写</span></label>`;
    } else if (state.targetMode === 'literal') {
      tf.innerHTML =
        `<input id="rx-lit" value="${esc(state.literal)}" placeholder="输入要精确查找的文字片段">` +
        `<label class="lk-check"><input type="checkbox" id="rx-icase" ${state.ignoreCase ? 'checked' : ''}><span>忽略大小写</span></label>`;
    } else {
      tf.innerHTML =
        `<div class="lk-pair"><input id="rx-raw-find" value="${esc(state.rawFind)}" placeholder="正则主体或 /pattern/flags"><input id="rx-raw-flags" value="${esc(state.rawFlags)}" placeholder="标志如 gi" style="max-width:90px"></div>` +
        `<div class="lk-help">可直接粘贴完整的 <code>/表达式/gi</code>，也可以左侧填表达式主体、右侧填标志（g=全部匹配，i=忽略大小写，m=多行）。</div>`;
    }

    $('#rx-actions').innerHTML = Object.entries(actionMeta)
      .map(([k, [t]]) => `<button type="button" data-rx-act="${k}" class="${state.action === k ? 'on' : ''}">${t}</button>`)
      .join('');
    $('#rx-action-help').textContent = actionMeta[state.action]?.[1] || '';

    const af = $('#rx-action-fields');
    if (state.action === 'fold' || state.action === 'opened') {
      af.innerHTML = `<input id="rx-caption" value="${esc(state.caption)}" placeholder="折叠条上显示的标题，如：点击查看思考过程">`;
    } else if (state.action === 'replace') {
      af.innerHTML = `<input id="rx-rep-text" value="${esc(state.replaceText)}" placeholder="替换后的文字（留空则相当于删除）">`;
    } else if (state.action === 'wrap') {
      af.innerHTML = `<div class="lk-pair"><input id="rx-prefix" value="${esc(state.prefix)}" placeholder="前缀"><input id="rx-suffix" value="${esc(state.suffix)}" placeholder="后缀"></div>`;
    } else if (state.action === 'custom') {
      af.innerHTML = `<textarea id="rx-custom-rep" rows="3" placeholder="替换模板（$1 表示第一个捕获组，$& 表示整段匹配）">${esc(state.customReplace)}</textarea>`;
    } else {
      af.innerHTML = '';
    }

    $('#rx-placements').innerHTML = [
      [2, 'AI 回复', '处理 AI 模型发出来的回复（最常用）'],
      [1, '用户消息', '处理你自己发送的消息'],
      [5, '世界书', '处理注入的世界书词条'],
      [3, '斜杠命令', '处理酒馆斜杠命令产生的文本'],
    ]
      .map(([n, t, tip]) => `<label title="${tip}"><input type="checkbox" data-rx-pl="${n}" ${state.placement.includes(n) ? 'checked' : ''}>${t}</label>`)
      .join('');

    $('#rx-flags').innerHTML =
      `<label title="只改变你在屏幕上看到的样式，不改发给 AI 的上下文"><input type="checkbox" id="rx-mdOnly" ${state.markdownOnly ? 'checked' : ''}>仅影响聊天显示</label>` +
      `<label title="屏幕上原样显示，只在发送给 AI 前做删改"><input type="checkbox" id="rx-prOnly" ${state.promptOnly ? 'checked' : ''}>仅影响发给 AI</label>` +
      `<label title="手动编辑历史消息并保存时重新执行此正则"><input type="checkbox" id="rx-onEdit" ${state.runOnEdit ? 'checked' : ''}>编辑消息时生效</label>`;

    $('#rx-minD').value = state.minDepth;
    $('#rx-maxD').value = state.maxDepth;
    $('#rx-trims').value = state.trimStrings;

    $('#rx-save-btn').textContent = state.editId ? '保存修改（覆盖本条）' : '新增到本预设正则列表';
    $('#rx-save-new-btn').hidden = !state.editId;
  }

  async function updatePreview() {
    const ticket = ++seq;
    try {
      const rule = buildRule();
      const warnBox = $('#rx-mvu-warn');
      if (warnBox) {
        const hitMvu = isMvuSysTag(rule.findRegex) || isMvuSysTag(state.tagName);
        if (hitMvu && (!rule.markdownOnly || rule.promptOnly)) {
          warnBox.hidden = false;
          warnBox.innerHTML =
            '<span>⚠ <b>MVU 兼容提醒</b>：当前规则会匹配 MVU 变量标签，但未设为「仅影响聊天显示」（或勾了影响发给 AI），可能会导致 MVU 数值停止更新。</span>' +
            '<button type="button" data-rx="fixMvuSafe">一键改为安全模式</button>';
        } else {
          warnBox.hidden = true;
          warnBox.innerHTML = '';
        }
      }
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

  root.onclick = (e) => {
    const mv = e.target.closest('[data-rx-move]');
    if (mv) {
      const [idx, dir] = mv.dataset.rxMove.split(':').map(Number);
      const nextIdx = idx + dir;
      transact('调整正则执行顺序', (data) => {
        const arr = ensureRegexArray(data);
        if (idx < 0 || nextIdx < 0 || idx >= arr.length || nextIdx >= arr.length) return;
        const [item] = arr.splice(idx, 1);
        arr.splice(nextIdx, 0, item);
      }, w, true);
      renderControls();
      return;
    }
    const tog = e.target.closest('[data-rx-tog]');
    if (tog) {
      const tid = tog.dataset.rxTog;
      const tidx = tog.dataset.rxIdx != null ? +tog.dataset.rxIdx : -1;
      transact('切换正则启用状态', (data) => {
        const arr = ensureRegexArray(data);
        const r = arr.find((x) => x.id === tid);
        if(!r)return toast('无法确认正则编号，已保留原开关。');
        if (r) r.disabled = !r.disabled;
      }, w, true);
      if (state.editId === tid) {
        const hit = findSavedRule(tid, tidx);
        if (hit) state.disabled = !!hit.rule.disabled;
      }
      renderControls();
      return;
    }
    const rpick = e.target.closest('[data-rx-pick]');
    if (rpick) {
      const loaded = loadExistingRule(rpick.dataset.rxPick, rpick.dataset.rxIdx != null ? +rpick.dataset.rxIdx : -1);
      renderControls();
      $('#rx-sample').value = makeDemoText();
      updatePreview();
      if (loaded) toast(`已打开正则「${loaded.scriptName || '未命名'}」`);
      return;
    }
    if (e.target.closest('[data-rx="fixMvuSafe"]')) {
      state.markdownOnly = true;
      state.promptOnly = false;
      renderControls();
      updatePreview();
      toast('已切换为「仅影响聊天显示」，不会影响 MVU 变量刷新');
      return;
    }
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
        toast('已导出当前单条酒馆正则 .json');
      } else if (cmd === 'renameGroup') {
        const scope = $('#rx-grp-old')?.value || '';
        const newName = ($('#rx-grp-new')?.value || '').trim();
        let count = 0;
        if (scope.startsWith('grp:')) {
          const oldName = scope.slice(4);
          if (oldName === newName) return toast('新组名和原来一样，无需修改');
          transact(
            newName ? `重命名正则分组为「${newName}」` : `取消正则分组「${oldName}」`,
            (data) => {
              for (const r of ensureRegexArray(data)) {
                if (getRuleGroup(r) === oldName) {
                  if (newName) r.group = newName;
                  else { delete r.group; delete r.groupName; delete r.folder; }
                  count++;
                }
              }
            },
            w,
            true,
          );
          if (state.group === oldName) state.group = newName;
        } else if (scope === '__ungrouped' || scope === '__all') {
          transact(
            newName ? `批量设置正则分组为「${newName}」` : '批量取消正则分组',
            (data) => {
              for (const r of ensureRegexArray(data)) {
                if (scope === '__ungrouped' && getRuleGroup(r)) continue;
                if (newName) r.group = newName;
                else { delete r.group; delete r.groupName; delete r.folder; }
                count++;
              }
            },
            w,
            true,
          );
          if (state.editId) {
            const hit = findSavedRule(state.editId);
            if (hit) state.group = getRuleGroup(hit.rule);
          }
        }
        if ($('#rx-grp-new')) $('#rx-grp-new').value = '';
        renderControls();
        toast(
          count
            ? (newName ? `已将 ${count} 条正则归入分组「${newName}」` : `已取消 ${count} 条正则的分组`)
            : '没有符合条件的正则需要修改',
        );
      } else if (cmd === 'exportAll') {
        const all = getSavedRules();
        if (!all.length) return toast('当前预设还没有保存的正则规则');
        download((w.name || 'preset') + '-regex.json', JSON.stringify(all, null, 2));
        toast(`已导出全部 ${all.length} 条正则规则`);
      } else if (cmd === 'saveScheme') {
        if (!schemes) return;
        syncRxFromDom();
        const inp = $('#rx-scheme-name');
        const nm = (inp?.value || '').trim() || (state.name || '').trim() || '正则方案 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const snap = { ...clone(state), editId: '' };
        const saved = schemes.save(nm, snap);
        if (inp) inp.value = '';
        renderRxSchemes(saved.id);
        toast(`已保存正则方案「${saved.name}」`);
      } else if (cmd === 'updateScheme') {
        if (!schemes) return;
        syncRxFromDom();
        const id = $('#rx-scheme-pick')?.value;
        const item = schemes.list().find((x) => x.id === id);
        if (!item) return toast('请先选择一个要更新的正则方案');
        const saved = schemes.save(item.name, { ...clone(state), editId: '' });
        renderRxSchemes(saved.id);
        toast(`已用当前配置更新正则方案「${item.name}」`);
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
        if(String(delId).startsWith('__idx:'))throw Error('该规则没有稳定编号，已停止删除。');
        transact(
          '删除正则规则',
          (data) => {
            const arr = ensureRegexArray(data);
            const idx = arr.findIndex((x) => x.id === delId);
            if (idx >= 0) arr.splice(idx, 1);
          },
          w,
          true,
        );
        state.editId = '';
        state.name = '';
        renderControls();
        updatePreview();
        toast('已从预设草稿删除该正则');
      } else if (cmd === 'save' || cmd === 'saveAsNew') {
        syncRxFromDom();
        const forceNew = cmd === 'saveAsNew';
        const rule = buildRule(forceNew);
        let replaced = false;
        transact(
          forceNew ? '在本预设另存一条正则' : '保存正则规则',
          (data) => {
            const arr = ensureRegexArray(data);
            replaced = putRule(arr,rule,forceNew?'':state.editId,rxInitial,false);
          },
          w,
          true,
        );
        state.editId = rule.id;
        rxInitial=clone(rule);
        state.name = rule.scriptName;
        renderControls();
        toast(forceNew ? '已在本预设另存为新正则' : replaced ? '已更新选中的正则' : '已新增到本预设正则列表');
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
    if (el.id === 'rx-name') { state.name = el.value; if ($('#rx-name-save')) $('#rx-name-save').value = el.value; }
    else if (el.id === 'rx-name-save') { state.name = el.value; if ($('#rx-name')) $('#rx-name').value = el.value; }
    else if (el.id === 'rx-group') { state.group = el.value; if ($('#rx-group-top')) $('#rx-group-top').value = el.value; }
    else if (el.id === 'rx-group-top') { state.group = el.value; if ($('#rx-group')) $('#rx-group').value = el.value; }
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

  if (deps.initialRule) {
    const saved = getSavedRules();
    const target = saved.find((x) => x.id === deps.initialRule);
    if (target) {
      const idx = saved.indexOf(target);
      loadExistingRule(target.id || ('__idx:' + idx), idx);
    }
  }
  renderRxSchemes();
  renderControls();
  $('#rx-sample').value = makeDemoText();
  updatePreview();
}

// ============================================================================
// 2. 状态栏美化 (Status Bar Studio) — 零代码可视化款式、分字分段排版、导入与条目精准同步
// ============================================================================
const STATUS_PRESETS = [
  // 古风雅韵
  { id: 'bamboo', group: '古风雅韵', name: '竹青信息栏', bg: '#e6f2ea', fg: '#204231', accent: '#488a68', border: 'left', radius: 10, pad: 14, shadow: 'soft', font: 'serif', size: 14, align: 'left', lh: '1.7', header: false, headerIcon: '🎋', headerText: '当前状态', orn: '' },
  { id: 'ink', group: '古风雅韵', name: '水墨题签', bg: '#f5f4ee', fg: '#2f352e', accent: '#566951', border: 'left', radius: 4, pad: 12, shadow: 'none', font: 'serif', size: 14, align: 'left', lh: '1.8', header: false, headerIcon: '🪶', headerText: '浮生记事', orn: '' },
  { id: 'xuan', group: '古风雅韵', name: '宣纸信笺', bg: '#faf4e8', fg: '#4a3d2d', accent: '#b89462', border: 'double', radius: 6, pad: 16, shadow: 'soft', font: 'kai', size: 15, align: 'left', lh: '1.9', header: true, headerIcon: '📜', headerText: '见字如晤', orn: 'bracket' },
  { id: 'gilt', group: '古风雅韵', name: '鎏金玉牌', bg: '#1e1b18', fg: '#efe2c6', accent: '#c9a252', border: 'solid', radius: 8, pad: 14, shadow: 'glow', font: 'serif', size: 14, align: 'center', lh: '1.7', header: true, headerIcon: '✦', headerText: '时空状态', orn: 'star' },
  { id: 'rouge', group: '古风雅韵', name: '胭脂折扇', bg: '#fbf0f2', fg: '#5e2c36', accent: '#c7687c', border: 'top', radius: 10, pad: 14, shadow: 'soft', font: 'serif', size: 14, align: 'left', lh: '1.7', header: true, headerIcon: '🌸', headerText: '心绪档案', orn: 'flower' },
  // 现代卡片
  { id: 'paper', group: '现代卡片', name: '暖色便笺', bg: '#fff3dd', fg: '#6b3e1e', accent: '#d49a45', border: 'dashed', radius: 8, pad: 14, shadow: 'soft', font: 'sans', size: 14, align: 'left', lh: '1.6', header: false, headerIcon: '📌', headerText: '便笺', orn: '' },
  { id: 'glass', group: '现代卡片', name: '磨砂玻璃', bg: '#eef4fa', fg: '#233447', accent: '#688ec4', border: 'solid', radius: 14, pad: 14, shadow: 'card', font: 'sans', size: 14, align: 'left', lh: '1.6', header: true, headerIcon: '🫧', headerText: '状态栏', orn: '' },
  { id: 'mint', group: '现代卡片', name: '清风薄荷', bg: '#e9f7f4', fg: '#1b4d46', accent: '#4aa896', border: 'top', radius: 12, pad: 14, shadow: 'soft', font: 'sans', size: 14, align: 'left', lh: '1.6', header: true, headerIcon: '🌿', headerText: '场景记录', orn: '' },
  { id: 'lilac', group: '现代卡片', name: '柔雾紫笺', bg: '#f3effb', fg: '#43305e', accent: '#9a78c9', border: 'left', radius: 12, pad: 14, shadow: 'soft', font: 'sans', size: 14, align: 'left', lh: '1.6', header: false, headerIcon: '🌙', headerText: '记忆碎片', orn: '' },
  { id: 'cream', name: '奶油手账', group: '现代卡片', bg: '#fffaf0', fg: '#4b3b2b', accent: '#c88a4b', border: 'dashed', radius: 12, pad: 12, shadow: 'soft', font: 'sans', align: 'left', size: 13, lh: 1.75, header: true, headerIcon: '✿', headerText: '手账记录', orn: '·' },
  { id: 'cinnabar', name: '朱砂浮世', group: '古风雅韵', bg: '#231718', fg: '#f6e7dc', accent: '#d65a47', border: 'double', radius: 6, pad: 12, shadow: 'card', font: 'serif', align: 'left', size: 13, lh: 1.8, header: true, headerIcon: '❖', headerText: '浮世纪事', orn: '◈' },
  { id: 'clean', group: '现代卡片', name: '极简留白', bg: '#ffffff', fg: '#2b3036', accent: '#9aa3ad', border: 'solid', radius: 8, pad: 12, shadow: 'none', font: 'sans', size: 14, align: 'left', lh: '1.6', header: false, headerIcon: '◈', headerText: '信息', orn: '' },
  // 深色 / 赛博
  { id: 'night', group: '深色赛博', name: '夜间深蓝', bg: '#1b2633', fg: '#e4effa', accent: '#6898d4', border: 'solid', radius: 12, pad: 14, shadow: 'card', font: 'sans', size: 14, align: 'left', lh: '1.7', header: true, headerIcon: '🌙', headerText: '状态面板', orn: '' },
  { id: 'obsidian', group: '深色赛博', name: '暗金玄黑', bg: '#17171a', fg: '#e8e2d5', accent: '#d8b467', border: 'left', radius: 8, pad: 14, shadow: 'card', font: 'serif', size: 14, align: 'left', lh: '1.7', header: true, headerIcon: '❖', headerText: '人物档案', orn: 'diamond' },
  { id: 'cyber', group: '深色赛博', name: '霓虹终端', bg: '#121824', fg: '#d6f5ff', accent: '#38d9e8', border: 'glow', radius: 8, pad: 14, shadow: 'glow', font: 'mono', size: 13, align: 'left', lh: '1.6', header: true, headerIcon: '⚡', headerText: 'SYSTEM STATUS', orn: '' },
  { id: 'star', group: '深色赛博', name: '星夜微光', bg: '#1e1b2e', fg: '#ebe6ff', accent: '#a785d6', border: 'glow', radius: 12, pad: 14, shadow: 'glow', font: 'sans', size: 14, align: 'center', lh: '1.7', header: true, headerIcon: '✨', headerText: '星海纪事', orn: 'star' },
  // 状态专用
  { id: 'topbar', group: '状态专用', name: '顶部状态栏', bg: '#1f2b27', fg: '#e6f2ec', accent: '#5fb896', border: 'top', radius: 10, pad: 12, shadow: 'card', font: 'sans', size: 13, align: 'left', lh: '1.6', header: true, headerIcon: '📍', headerText: '时间 · 地点 · 状态', orn: '' },
  { id: 'scroll', group: '状态专用', name: '双线卷轴', bg: '#f6f0e2', fg: '#3e3325', accent: '#9e7e4f', border: 'double', radius: 4, pad: 14, shadow: 'none', font: 'serif', size: 14, align: 'center', lh: '1.8', header: true, headerIcon: '✦', headerText: '卷首提要', orn: 'line' },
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

const ORN_MAP = {
  '': ['', ''],
  star: ['✦ ', ' ✦'],
  diamond: ['❖ ', ' ❖'],
  flower: ['❀ ', ' ❀'],
  bracket: ['「 ', ' 」'],
  line: ['── ', ' ──'],
};

const DEMO_SAMPLES = {
  timebar: '时间：玄昭十五年七月十七日 · 子时\n地点：听泉轩 · 廊下薄雾\n人物状态：衣衫微湿｜警觉度 65%｜好感度 42',
  affection: '【角色状态】沈清晏\n当前情绪：表面冷静，眼底藏着探究\n好感度：68 / 100（暗生情愫）\n随身物品：青玉佩、折扇、半封未拆的密信',
  story: '檐角雨滴顺着青瓦滑落，灯影在窗纸上微微摇曳。\n他垂眸看着案上摊开的旧笺，指尖轻轻摩挲过泛黄的边角。',
};

function defaultLineStyles() {
  return [
    { align: '', color: '', scale: '1', bold: false },
    { align: '', color: '', scale: '1', bold: false },
    { align: '', color: '', scale: '1', bold: false },
    { align: '', color: '', scale: '1', bold: false },
  ];
}

function parseHexFromStyle(str, prop) {
  const m = String(str || '').match(new RegExp(prop + '\\s*:\\s*(#[0-9a-f]{6})', 'i'));
  return m ? m[1] : '';
}

export function statusStudio(w, deps) {
  const { pop, esc, $, textOf, pNow, runRules, safePreview, transact, download, copy, toast, warn, schemes = null } = deps;
  const tags = scanTags(w, pNow, textOf);
  const safeFirstTag = [...tags.keys()].find((t) => !MVU_SYS_TAG_RE.test(t));
  const preferredTag = ['status', 'timebar', 'state', 'statusbar', 'info', 'summary'].find((t) => tags.has(t)) || safeFirstTag || 'status';

  const basePreset = STATUS_PRESETS.find((x) => x.id === 'topbar');
  const st = {
    editId: '',
    name: '',
    tagName: preferredTag,
    presetId: basePreset.id,
    bg: basePreset.bg,
    fg: basePreset.fg,
    accent: basePreset.accent,
    bgAlpha: 1,
    textAlpha: 1,
    bgImg: '',
    bgDim: 0.45,
    border: basePreset.border,
    radius: basePreset.radius,
    pad: basePreset.pad,
    shadow: basePreset.shadow,
    widthPct: 100,
    minHeight: 0,
    boxAlign: 'center', // left | center | right
    font: basePreset.font,
    size: basePreset.size,
    align: basePreset.align,
    lh: basePreset.lh,
    letterSpacing: 0,
    bold: false,
    italic: false,
    glowText: false,
    header: basePreset.header,
    headerIcon: basePreset.headerIcon,
    headerText: basePreset.headerText,
    orn: basePreset.orn || '',
    layoutMode: 'flow', // flow | cards | grid2
    lineGap: 4,
    lineDivider: 'none', // none | dashed | solid
    firstLineAccent: false,
    perLineOn: false,
    lineStyles: defaultLineStyles(),
    foldMode: 'none', // none | closed | open
    foldTitle: '点击展开状态栏',
    customHtmlMode: false,
    customHtml: '',
    previewBg: 'dark',
  };

  let importedCandidates = []; // 导入整份预设/正则合集时的候选规则
  const presetScope = { color: true, frame: true, typo: true, header: true };
  let previewFoldOpen = null; // null=跟随设定, true/false=记住用户在预览区的展开/收起状态

  function getSavedRules() {
    const arr = w.data?.extensions?.regex_scripts;
    return Array.isArray(arr) ? arr : [];
  }

  function applyPresetValues(p) {
    st.presetId = p.id;
    st.customHtmlMode = false;
    if (presetScope.color) {
      st.bg = p.bg;
      st.fg = p.fg;
      st.accent = p.accent;
    }
    if (presetScope.frame) {
      st.border = p.border;
      st.radius = p.radius;
      st.pad = p.pad;
      st.shadow = p.shadow;
    }
    if (presetScope.typo) {
      st.font = p.font;
      st.size = p.size;
      st.align = p.align;
      st.lh = p.lh;
    }
    if (presetScope.header) {
      st.header = !!p.header;
      st.headerIcon = p.headerIcon || '';
      st.headerText = p.headerText || '';
      st.orn = p.orn || '';
    }
  }

  function syncStFromDom() {
    if ($('#st-tag-name')) st.tagName = $('#st-tag-name').value;
    if ($('#st-rule-name')) st.name = $('#st-rule-name').value;
    if ($('#st-bg')) st.bg = $('#st-bg').value;
    if ($('#st-fg')) st.fg = $('#st-fg').value;
    if ($('#st-accent')) st.accent = $('#st-accent').value;
    if ($('#st-bg-alpha')) st.bgAlpha = (+$('#st-bg-alpha').value || 100) / 100;
    if ($('#st-fg-alpha')) st.textAlpha = (+$('#st-fg-alpha').value || 100) / 100;
    if ($('#st-bg-url') && $('#st-bg-url').value.trim()) st.bgImg = $('#st-bg-url').value.trim();
    if ($('#st-bg-dim')) st.bgDim = (+$('#st-bg-dim').value || 45) / 100;
    if ($('#st-border')) st.border = $('#st-border').value;
    if ($('#st-shadow')) st.shadow = $('#st-shadow').value;
    if ($('#st-radius')) st.radius = +$('#st-radius').value;
    if ($('#st-pad')) st.pad = +$('#st-pad').value;
    if ($('#st-width')) st.widthPct = +$('#st-width').value;
    if ($('#st-minh')) st.minHeight = +$('#st-minh').value;
    if ($('#st-box-align')) st.boxAlign = $('#st-box-align').value;
    if ($('#st-font')) st.font = $('#st-font').value;
    if ($('#st-align')) st.align = $('#st-align').value;
    if ($('#st-size')) st.size = +$('#st-size').value;
    if ($('#st-lh')) st.lh = $('#st-lh').value;
    if ($('#st-ls')) st.letterSpacing = +$('#st-ls').value;
    if ($('#st-bold')) st.bold = $('#st-bold').checked;
    if ($('#st-italic')) st.italic = $('#st-italic').checked;
    if ($('#st-glowtxt')) st.glowText = $('#st-glowtxt').checked;
    if ($('#st-header')) st.header = $('#st-header').checked;
    if ($('#st-hicon')) st.headerIcon = $('#st-hicon').value;
    if ($('#st-htext')) st.headerText = $('#st-htext').value;
    if ($('#st-orn')) st.orn = $('#st-orn').value;
    if ($('#st-layout-mode')) st.layoutMode = $('#st-layout-mode').value;
    if ($('#st-line-gap')) st.lineGap = +$('#st-line-gap').value;
    if ($('#st-line-div')) st.lineDivider = $('#st-line-div').value;
    if ($('#st-first-acc')) st.firstLineAccent = $('#st-first-acc').checked;
    if ($('#st-perline-on')) st.perLineOn = $('#st-perline-on').checked;
    if ($('#st-fold')) st.foldMode = $('#st-fold').value;
    if ($('#st-ftitle')) st.foldTitle = $('#st-ftitle').value;
    if ($('#st-custom-mode')) st.customHtmlMode = $('#st-custom-mode').checked;
    if ($('#st-custom-html')) st.customHtml = $('#st-custom-html').value;
    for (let i = 0; i < 4; i++) {
      const ls = st.lineStyles[i];
      if (!ls) continue;
      if ($(`#st-la-${i}`)) ls.align = $(`#st-la-${i}`).value;
      if ($(`#st-lc-${i}`)) ls.color = $(`#st-lc-${i}`).value;
      if ($(`#st-lsz-${i}`)) ls.scale = $(`#st-lsz-${i}`).value;
      if ($(`#st-lb-${i}`)) ls.bold = $(`#st-lb-${i}`).checked;
    }
  }

  function needsMultiLineMatch() {
    return (
      !st.customHtmlMode &&
      (st.layoutMode !== 'flow' || st.firstLineAccent || st.perLineOn || st.lineDivider !== 'none')
    );
  }

  function buildHtml() {
    if (st.customHtmlMode && (st.customHtml || '').trim()) {
      const raw = st.customHtml.trim();
      if (st.foldMode === 'closed' || st.foldMode === 'open') {
        const base = unwrapDetailsWrapper(raw).inner;
        const ft = escHtml(st.foldTitle || '点击展开状态栏');
        const op = st.foldMode === 'open' ? ' open' : '';
        return `<details${op} style="margin:6px 0;"><summary style="cursor:pointer;color:${st.accent};font-weight:600;padding:4px 2px;">${ft}</summary>${base}</details>`;
      }
      return raw;
    }

    const fontMap = {
      sans: "-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif",
      serif: "'Songti SC','Noto Serif SC',SimSun,Georgia,serif",
      kai: "'Kaiti SC','STKaiti',KaiTi,serif",
      mono: "ui-monospace,SFMono-Regular,Consolas,'Courier New',monospace",
    };
    const borderMap = {
      none: 'border:none;',
      solid: `border:1px solid ${st.accent};`,
      left: `border-left:4px solid ${st.accent};`,
      top: `border-top:3px solid ${st.accent};`,
      dashed: `border:1.5px dashed ${st.accent};`,
      double: `border:3px double ${st.accent};`,
      glow: `border:1px solid ${st.accent};box-shadow:0 0 12px ${st.accent}55;`,
    };
    const shadowMap = {
      none: '',
      soft: 'box-shadow:0 2px 10px rgba(0,0,0,0.08);',
      card: 'box-shadow:0 6px 20px rgba(0,0,0,0.18);',
      glow: `box-shadow:0 0 16px ${st.accent}44;`,
    };

    const bgColor = hexToRgba(st.bg, st.bgAlpha);
    const fgColor = hexToRgba(st.fg, st.textAlpha);
    const boxMargin =
      st.widthPct < 100
        ? st.boxAlign === 'center'
          ? 'margin:8px auto;'
          : st.boxAlign === 'right'
            ? 'margin:8px 0 8px auto;'
            : 'margin:8px auto 8px 0;'
        : 'margin:8px 0;';
    const bgCss = st.bgImg
      ? `background:linear-gradient(rgba(0,0,0,${st.bgDim.toFixed(2)}),rgba(0,0,0,${st.bgDim.toFixed(2)})),url(${escHtml(st.bgImg)}) center/cover no-repeat;background-color:${bgColor};`
      : `background:${bgColor};`;
    const textEffects = [
      st.bold ? 'font-weight:700;' : '',
      st.italic ? 'font-style:italic;' : '',
      st.letterSpacing > 0 ? `letter-spacing:${st.letterSpacing}px;` : '',
      st.glowText ? `text-shadow:0 0 8px ${st.accent}99;` : '',
    ].join('');

    const cardStyle = [
      bgCss,
      `color:${fgColor};`,
      `padding:${st.pad}px;`,
      `border-radius:${st.radius}px;`,
      borderMap[st.border] || '',
      st.border === 'glow' ? '' : shadowMap[st.shadow] || '',
      `font-family:${fontMap[st.font] || fontMap.sans};`,
      `font-size:${st.size}px;`,
      `line-height:${st.lh};`,
      `text-align:${st.align}!important;`,
      st.widthPct < 100 ? `width:${st.widthPct}%;max-width:100%;` : 'width:100%;',
      st.minHeight > 0 ? `min-height:${st.minHeight}px;` : '',
      boxMargin,
      'box-sizing:border-box;',
      textEffects,
    ]
      .filter(Boolean)
      .join('');

    const [ornL, ornR] = ORN_MAP[st.orn || ''] || ['', ''];
    const headerHtml = st.header
      ? `<div style="display:block;width:100%;text-align:${st.align}!important;font-weight:700;color:${st.accent};border-bottom:1px solid ${st.accent}44;padding-bottom:6px;margin-bottom:8px;letter-spacing:0.5px;">${escHtml(ornL)}${escHtml(st.headerIcon ? st.headerIcon + ' ' : '')}${escHtml(st.headerText || '当前状态')}${escHtml(ornR)}</div>`
      : '';

    let bodyHtml = '';
    if (!needsMultiLineMatch()) {
      bodyHtml = `<div style="display:block;width:100%;margin:0;white-space:pre-wrap;text-align:${st.align}!important;">$1</div>`;
    } else {
      const containerStyle =
        st.layoutMode === 'grid2'
          ? `display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:${Math.max(4, st.lineGap)}px;`
          : `display:flex;flex-direction:column;gap:${st.lineGap}px;`;
      const divBorder =
        st.lineDivider === 'dashed'
          ? `border-top:1px dashed ${st.accent}44;padding-top:${Math.max(4, st.lineGap)}px;`
          : st.lineDivider === 'solid'
            ? `border-top:1px solid ${st.accent}44;padding-top:${Math.max(4, st.lineGap)}px;`
            : '';
      const cardLineBg = st.layoutMode === 'cards' || st.layoutMode === 'grid2' ? `background:${hexToRgba(st.accent, 0.1)};padding:6px 8px;border-radius:${Math.max(4, Math.min(10, st.radius - 2))}px;` : '';
      const mkLine = (idx, groupRef) => {
        const ls = st.lineStyles[idx] || {};
        const styles = ['white-space:pre-wrap;', `text-align:${(st.perLineOn && ls.align) || st.align}!important;`];
        if (cardLineBg) styles.push(cardLineBg);
        if (idx > 0 && divBorder && st.layoutMode === 'flow') styles.push(divBorder);
        if (idx === 0 && st.firstLineAccent) {
          styles.push(`color:${st.accent};font-weight:700;font-size:${Math.round(st.size * 1.1)}px;border-bottom:1px solid ${st.accent}44;padding-bottom:5px;`);
          if (st.layoutMode === 'grid2') styles.push('grid-column:1 / -1;');
        }
        if (st.perLineOn) {
          if (ls.align) styles.push(`text-align:${ls.align}!important;`);
          if (ls.color && /^#[0-9a-f]{6}$/i.test(ls.color)) styles.push(`color:${ls.color};`);
          if (ls.scale && ls.scale !== '1') styles.push(`font-size:${Math.round(st.size * parseFloat(ls.scale))}px;`);
          if (ls.bold) styles.push('font-weight:700;');
        }
        return `<div style="${styles.join('')}">${groupRef}</div>`;
      };
      bodyHtml = `<div style="${containerStyle}">${mkLine(0, '$1')}${mkLine(1, '$2')}${mkLine(2, '$3')}${mkLine(3, '$4')}</div>`;
    }

    const card = `<div style="${cardStyle}">${headerHtml}${bodyHtml}</div>`;
    if (st.foldMode === 'closed' || st.foldMode === 'open') {
      const ft = escHtml(st.foldTitle || '点击展开状态栏');
      const op = st.foldMode === 'open' ? ' open' : '';
      return `<details${op} style="margin:6px 0;"><summary style="cursor:pointer;color:${st.accent};font-weight:600;padding:4px 2px;">${ft}</summary>${card}</details>`;
    }
    return card;
  }

  function buildRule(forceNewId = false) {
    const tn = (st.tagName || '').trim().replace(/^<|>$/g, '');
    if (!tn) throw Error('请填写要美化的状态栏标签名（如 status / timebar）');
    const s = escRegex(tn);
    const findRegex = needsMultiLineMatch()
      ? `/<${s}(?:\\s[^<>]*?)?>\\s*([^\\n<]*)(?:\\r?\\n([^\\n<]*))?(?:\\r?\\n([^\\n<]*))?(?:\\r?\\n([\\s\\S]*?))?\\s*<\\/${s}\\s*>/gi`
      : `/<${s}(?:\\s[^<>]*?)?>\\s*([\\s\\S]*?)\\s*<\\/${s}\\s*>/gi`;
    const presetName = STATUS_PRESETS.find((x) => x.id === st.presetId)?.name || '自定义';
    return {
      id: !forceNewId && st.editId ? st.editId : uid(),
      scriptName: (st.name || '').trim() || `状态栏美化 · <${tn}>（${st.customHtmlMode ? '导入代码' : presetName}）`,
      findRegex,
      replaceString: buildHtml(),
      trimStrings: [],
      placement: [2],
      disabled: false,
      markdownOnly: true,
      promptOnly: false,
      runOnEdit: true,
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
      ...(!st.customHtmlMode ? {
        jmStatus: (() => {
          const snap = clone(st);
          delete snap.editId;
          delete snap.customHtml;
          delete snap.customHtmlMode;
          delete snap.previewBg;
          return snap;
        })(),
      } : {}),
    };
  }

  function currentSampleText(kind = 'auto') {
    const tn = (st.tagName || 'status').trim();
    const inner = kind === 'auto' ? tags.get(tn) || DEMO_SAMPLES.timebar : DEMO_SAMPLES[kind] || DEMO_SAMPLES.timebar;
    return `<${tn}>\n${inner}\n</${tn}>`;
  }

  let stInitial=null;
  function importRegexRuleObject(r,selected=false) {
    const keepEditId = selected && r?.id ? r.id : '';
    st.editId = keepEditId;
    if($('#st-rule-group'))$('#st-rule-group').value = String(r?.group || '');
    if (!r || typeof r !== 'object') throw Error('规则格式无效');
    const tm = String(r.findRegex || '').match(/<([a-zA-Z_\u3400-\u9fff][\w\u3400-\u9fff:.-]*)/);
    if (r.jmStatus && typeof r.jmStatus === 'object') {
      const keepPreviewBg = st.previewBg;
      Object.assign(st, { lineStyles: defaultLineStyles() }, clone(r.jmStatus), {
        editId: keepEditId,
        customHtmlMode: false,
        customHtml: '',
        previewBg: keepPreviewBg,
      });
      if (!Array.isArray(st.lineStyles) || st.lineStyles.length < 4) st.lineStyles = defaultLineStyles();
      if (tm) st.tagName = tm[1];
      st.name = r.scriptName || st.name || '状态栏美化';
    } else {
      if (tm) st.tagName = tm[1];
      st.name = r.scriptName || st.name || '导入的状态栏美化';
      const unwrapped = unwrapDetailsWrapper(String(r.replaceString || ''));
      st.customHtml = unwrapped.inner;
      st.foldMode = unwrapped.foldMode;
      st.foldTitle = unwrapped.foldTitle || '点击展开状态栏';
      st.customHtmlMode = true;
      // Try extracting hints for fallback visual controls
      const bgHex = parseHexFromStyle(st.customHtml, 'background(?:-color)?');
      const fgHex = parseHexFromStyle(st.customHtml, '(?:^|;|\\s)color');
      const acHex = parseHexFromStyle(st.customHtml, 'border(?:-[a-z]+)?');
      if (bgHex) st.bg = bgHex;
      if (fgHex) st.fg = fgHex;
      if (acHex) st.accent = acHex;
    }
    previewFoldOpen = st.foldMode === 'open' ? true : st.foldMode === 'closed' ? false : null;
    try{stInitial=selected?buildRule():null}catch{stInitial=null}
    renderUI();
    $('#st-sample').value = currentSampleText('auto');
    updatePreview();
  }

  function parseImportedPayload(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) throw Error('请先选择文件或粘贴内容');
    // Case 5: Raw HTML snippet (not JSON)
    if (trimmed.startsWith('<')) {
      const unwrapped = unwrapDetailsWrapper(trimmed);
      st.editId='';
      st.customHtml = unwrapped.inner;
      st.foldMode = unwrapped.foldMode;
      st.foldTitle = unwrapped.foldTitle || '点击展开状态栏';
      st.customHtmlMode = true;
      previewFoldOpen = st.foldMode === 'open' ? true : st.foldMode === 'closed' ? false : null;
      renderUI();
      updatePreview();
      toast('已原样导入 HTML 美化代码（可随时改绑定标签与折叠设置并实时预览）');
      return;
    }
    const obj = JSON.parse(trimmed);
    // Case 4: Jiaomo status scheme JSON
    if (obj?.type === 'jiaomo-status-scheme' && obj.data) {
      Object.assign(st, clone(obj.data), { editId: '' });
      renderUI();
      $('#st-sample').value = currentSampleText('auto');
      updatePreview();
      toast(`已导入校墨状态栏方案「${obj.name || '自定义'}」`);
      return;
    }
    // Case 1: Full SillyTavern preset JSON -> extract ONLY extensions.regex_scripts
    let list = [];
    if (Array.isArray(obj?.extensions?.regex_scripts)) {
      list = obj.extensions.regex_scripts;
    } else if (Array.isArray(obj)) {
      // Case 2: Array of regex scripts
      list = obj.filter((x) => x && typeof x === 'object' && ('findRegex' in x || 'replaceString' in x));
    } else if (obj && typeof obj === 'object' && ('findRegex' in obj || 'replaceString' in obj)) {
      // Case 3: Single regex script JSON
      list = [obj];
    }
    if (!list.length) throw Error('未在该文件中检测到状态栏美化或正则规则');
    if (list.length === 1) {
      importedCandidates = [];
      importRegexRuleObject(list[0]);
      toast(`已导入状态栏美化「${list[0].scriptName || '规则'}」（未改动当前预设条目）`);
      return;
    }
    // Multiple rules found -> let user pick ONLY the status bar one(s)
    importedCandidates = list;
    renderImportPicker();
    toast(`检测到 ${list.length} 条正则，请在下方点选要导入的那条状态栏美化`);
  }

  function renderImportPicker() {
    const box = $('#st-import-picker');
    if (!box) return;
    if (!importedCandidates.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML =
      `<div class="lk-help">检测到多条规则（已标出含 HTML 美化的条目），点选一条只导入它的状态栏美化：</div>` +
      `<div class="lk-scope-bar">` +
      importedCandidates
        .map((r, i) => {
          const isBeauty = /<(div|details|section|table|span)\b/i.test(String(r.replaceString || ''));
          return `<button type="button" data-st-imp-idx="${i}" class="${isBeauty ? 'soft' : ''}">${isBeauty ? '✦ ' : ''}${esc(r.scriptName || '规则 ' + (i + 1))}</button>`;
        })
        .join('') +
      `<button type="button" data-st="closeImpPick">收起</button></div>`;
  }

  function renderEntrySyncList() {
    const sel = $('#st-sync-entry');
    const posSel = $('#st-new-entry-pos');
    if (!sel && !posSel) return;
    const list = sorted(w.data, w.g);
    const tn = (st.tagName || '').trim();
    const reTag = tn ? new RegExp('<' + escRegex(tn) + '(?:\\s[^<>]*?)?>', 'i') : null;
    let bestId = '';
    const opts = list
      .map((p) => {
        const hit = reTag && reTag.test(textOf(p));
        if (hit && !bestId) bestId = p.identifier;
        return `<option value="${esc(p.identifier)}">${hit ? '★ [含此标签] ' : ''}${esc(p.name || p.identifier)}</option>`;
      })
      .join('');
    if (sel) {
      const prev = sel.value;
      sel.innerHTML = opts || '<option value="">当前预设暂无条目</option>';
      if (prev && list.some((p) => p.identifier === prev)) sel.value = prev;
      else if (bestId) sel.value = bestId;
    }
    if (posSel) {
      const prevPos = posSel.value;
      posSel.innerHTML =
        `<option value="__end__">插到预设末尾</option><option value="__start__">插到预设开头</option>` +
        list.map((p) => `<option value="${esc(p.identifier)}">插在「${esc((p.name || p.identifier).slice(0, 22))}」之后</option>`).join('');
      if (prevPos) posSel.value = prevPos;
    }
  }

  pop(
    '状态栏美化',
    `<div class="jm-studio" id="jm-st-studio">
      <div class="jm-st-left">
        <div class="lk-help">
          支持两种状态栏美化方式（右侧保存区可自由二选一）：<br>
          • <b>正则版美化（推荐·省 Token）</b>：AI 只输出纯文字 <code>&lt;标签&gt;…&lt;/标签&gt;</code>，由酒馆正则自动套皮肤；<b>本预设下所有同名 &lt;标签&gt; 都会一起生效</b>（不同状态栏用不同标签名区分），且改皮肤后历史旧楼层同步变新。<br>
          • <b>写入版美化（免开正则）</b>：直接把带 HTML/CSS 样式的代码模板写入指定状态栏条目，只作用于该条目；无需开酒馆正则，但每轮会多花些 Token，换皮肤后旧楼层不会跟着变。<br>
          • <b>兼容 MVU 角色卡</b>：正则版默认「仅影响聊天显示」，不会干扰 MVU 自动记分；若所玩角色卡已自带 MVU 状态栏，聊天时顺手关闭本预设的状态栏条目即可避免双状态栏。
        </div>

        <div class="lk-box">
          <div class="lk-box-head">
            <b>绑定标签与已有正则</b>
            <button type="button" data-st="delRule" id="st-del-btn" class="jm-btn-danger" hidden>删除此正则</button>
          </div>
          <select id="st-existing" aria-label="选择新建或替换已有美化正则"></select>
          <div class="jm-rule-list" id="st-rule-list"></div>
          <div class="lk-help">与「正则工坊」共用本预设全部正则，按 <b>01 → 02</b> 从上到下执行，点 <b>↑ ↓</b> 可排序，点条目可载入预览。改动先存草稿，可在「本次修改」或「保存与导出」里最终复核。</div>
          <div class="lk-pair">
            <select id="st-tag-pick" aria-label="选择预设中的语义标签"></select>
            <input id="st-tag-name" placeholder="标签名，如 status / timebar">
          </div>
          <div class="lk-help">正则版按这里填的标签名匹配：所有 AI 回复里的同名 <code>&lt;标签&gt;</code> 都会一起套用这套美化。</div>
          <div id="st-mvu-warn" class="jm-mvu-warn" hidden></div>
        </div>

        <div class="lk-box jm-scheme-box">
          <div class="lk-box-head"><b>我的状态栏方案</b><small id="st-scheme-count">跨预设复用</small></div>
          <div class="jm-scheme-row">
            <input id="st-scheme-name" placeholder="给当前状态栏美化起个名（如：暗金古风栏）" maxlength="48">
            <button type="button" data-st="saveScheme" class="soft">存为新方案</button>
          </div>
          <div class="jm-scheme-row">
            <select id="st-scheme-pick" aria-label="选择已保存的状态栏方案"></select>
            <button type="button" data-st="applyScheme">套用</button>
            <button type="button" data-st="updateScheme" title="用当前界面上的全部更改覆盖更新所选方案">更新所选</button>
            <button type="button" data-st="delScheme" class="jm-btn-danger">删除</button>
          </div>
          <details class="lk-fold lk-subfold">
            <summary><span>导入别人的状态栏美化</span><small>兼容整份预设 / 正则 / HTML ▾</small></summary>
            <div class="lk-fold-body">
              <div class="lk-help">支持直接导入别人的<b>整份预设 .json</b>（只提取里面的状态栏美化，不改你的条目）、酒馆正则 .json、校墨方案 .json，或直接粘贴 HTML 美化代码。</div>
              <div class="jm-st-mini-acts">
                <button type="button" data-st="importFile" class="soft">选择 .json 文件导入</button>
                <button type="button" data-st="exportScheme" title="把当前可视化参数导出为校墨状态栏方案 .json">导出当前方案 .json</button>
              </div>
              <textarea id="st-import-paste" rows="2" placeholder="或直接粘贴别人的 HTML 美化代码 / 正则 JSON，点下方识别导入…"></textarea>
              <button type="button" data-st="importPaste">识别粘贴内容并导入</button>
              <div id="st-import-picker" hidden></div>
            </div>
          </details>
        </div>

        <div class="lk-box" id="st-custom-banner" hidden>
          <div class="lk-box-head">
            <b>当前为导入代码模式</b>
            <label class="lk-check"><input type="checkbox" id="st-custom-mode"><span>保留原样代码</span></label>
          </div>
          <div class="lk-help">保留勾选可 100% 还原别人写的复杂状态栏（仍可修改上方绑定标签和下方折叠）；取消勾选则切回下方零代码可视化滑杆微调。</div>
          <textarea id="st-custom-html" rows="4" placeholder="导入的状态栏 HTML/CSS 代码（用 $1 表示状态栏正文）"></textarea>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>1. 挑选基础款式</b><small>勾选要套用的维度，不会乱动其他微调</small></div>
          <div class="lk-checks">
            <label title="点击款式时是否替换底色、文字色、强调色"><input type="checkbox" id="st-ps-color" checked>套用配色</label>
            <label title="点击款式时是否替换边框、阴影、圆角、内边距"><input type="checkbox" id="st-ps-frame" checked>套用边框/圆角</label>
            <label title="点击款式时是否替换字体、字号、行距、对齐"><input type="checkbox" id="st-ps-typo" checked>套用字体/对齐</label>
            <label title="点击款式时是否替换眉标与饰纹"><input type="checkbox" id="st-ps-header" checked>套用眉标/饰纹</label>
          </div>
          <div class="lk-help">只想要某款式的配色或边框？取消勾选其他项再点款式即可；透明度、背景图、宽高、分段排版和折叠设置永远不会被款式重置。</div>
          <div id="st-presets"></div>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>2. 配色、透明度与背景</b><small>实时联动右侧预览</small></div>
          <div class="lk-palette" id="st-cchips"></div>
          <div class="jm-st-colors3">
            <label class="lk-color"><input type="color" id="st-bg"><span>底色</span></label>
            <label class="lk-color"><input type="color" id="st-fg"><span>文字</span></label>
            <label class="lk-color"><input type="color" id="st-accent"><span>强调/边</span></label>
          </div>
          <div class="lk-pair">
            <label class="lk-range"><span>底色透明</span><input type="range" id="st-bg-alpha" min="0" max="100"><small id="st-bg-alpha-v"></small></label>
            <label class="lk-range"><span>文字透明</span><input type="range" id="st-fg-alpha" min="20" max="100"><small id="st-fg-alpha-v"></small></label>
          </div>
          <details class="lk-fold lk-subfold">
            <summary><span>卡片背景图（可选）</span><small>上传或填链接 ▾</small></summary>
            <div class="lk-fold-body">
              <div class="jm-st-mini-acts">
                <button type="button" data-st="uploadBg" class="soft">＋ 上传背景图</button>
                <button type="button" data-st="clearBg">清除背景图</button>
              </div>
              <input id="st-bg-url" type="url" placeholder="或粘贴图片链接（https://...）">
              <label class="lk-range"><span>背景暗度遮罩</span><input type="range" id="st-bg-dim" min="0" max="85"><small id="st-bg-dim-v"></small></label>
            </div>
          </details>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>3. 尺寸、边框与位置</b><small>自由调节宽高与摆放</small></div>
          <div class="lk-pair">
            <label class="lk-range"><span>宽度</span><input type="range" id="st-width" min="40" max="100"><small id="st-width-v"></small></label>
            <label class="lk-range"><span>最小高度</span><input type="range" id="st-minh" min="0" max="360" step="10"><small id="st-minh-v"></small></label>
          </div>
          <div class="lk-pair">
            <select id="st-box-align" aria-label="卡片摆放位置">
              <option value="center">卡片摆放：居中</option>
              <option value="left">卡片摆放：靠左</option>
              <option value="right">卡片摆放：靠右</option>
            </select>
            <select id="st-border" aria-label="边框样式">
              <option value="none">边框：无边框</option>
              <option value="solid">细实线框</option>
              <option value="left">左侧粗色带</option>
              <option value="top">顶部状态色条</option>
              <option value="dashed">虚线手账框</option>
              <option value="double">双线古风卷轴</option>
              <option value="glow">柔光描边</option>
            </select>
          </div>
          <div class="lk-pair">
            <select id="st-shadow" aria-label="阴影效果">
              <option value="none">阴影：无阴影</option>
              <option value="soft">柔和微影</option>
              <option value="card">立体卡片影</option>
              <option value="glow">霓虹微光</option>
            </select>
            <label class="lk-range"><span>圆角</span><input type="range" id="st-radius" min="0" max="24"><small id="st-radius-v"></small></label>
          </div>
          <label class="lk-range"><span>内边距</span><input type="range" id="st-pad" min="4" max="32"><small id="st-pad-v"></small></label>
        </div>

        <div class="lk-box">
          <div class="lk-box-head"><b>4. 字形、眉标与分字分段排版</b><small>自由调配每行位置与层次</small></div>
          <div class="lk-pair">
            <select id="st-font" aria-label="字体风格">
              <option value="sans">字体：黑体现代</option>
              <option value="serif">宋体书卷</option>
              <option value="kai">楷体古风</option>
              <option value="mono">等宽终端</option>
            </select>
            <select id="st-align" aria-label="整体对齐">
              <option value="left">整体对齐：靠左</option>
              <option value="center">整体对齐：居中</option>
              <option value="right">整体对齐：靠右</option>
            </select>
          </div>
          <div class="lk-pair">
            <label class="lk-range"><span>字号</span><input type="range" id="st-size" min="11" max="20"><small id="st-size-v"></small></label>
            <label class="lk-range"><span>字距</span><input type="range" id="st-ls" min="0" max="4" step="0.5"><small id="st-ls-v"></small></label>
          </div>
          <div class="lk-pair">
            <select id="st-lh" aria-label="行距">
              <option value="1.5">行距：紧凑</option>
              <option value="1.7">行距：适中</option>
              <option value="1.9">行距：舒展</option>
            </select>
            <select id="st-orn" aria-label="眉标饰纹">
              <option value="">眉标饰纹：无</option>
              <option value="star">✦ 星芒 ✦</option>
              <option value="diamond">❖ 菱纹 ❖</option>
              <option value="flower">❀ 花饰 ❀</option>
              <option value="bracket">「 书签 」</option>
              <option value="line">── 横线 ──</option>
            </select>
          </div>
          <div class="lk-checks">
            <label><input type="checkbox" id="st-bold">加粗</label>
            <label><input type="checkbox" id="st-italic">斜体</label>
            <label><input type="checkbox" id="st-glowtxt">微光字</label>
            <label><input type="checkbox" id="st-header">顶部眉标</label>
          </div>
          <div class="lk-pair" id="st-header-row">
            <input id="st-hicon" placeholder="图标，如 ✦ / 📍" style="max-width:96px">
            <input id="st-htext" placeholder="眉标标题，如 当前状态">
          </div>
          <div class="lk-sublabel">分字分段排布</div>
          <div class="lk-pair">
            <select id="st-layout-mode" aria-label="分段排布模式">
              <option value="flow">排布：逐行自然排列</option>
              <option value="cards">排布：每行独立信息条</option>
              <option value="grid2">排布：双栏并排卡片格</option>
            </select>
            <select id="st-line-div" aria-label="行间分隔线">
              <option value="none">行间分隔：无</option>
              <option value="dashed">细虚线分隔</option>
              <option value="solid">细实线分隔</option>
            </select>
          </div>
          <div class="lk-pair">
            <label class="lk-range"><span>分段间距</span><input type="range" id="st-line-gap" min="0" max="18"><small id="st-line-gap-v"></small></label>
            <label class="lk-check"><input type="checkbox" id="st-first-acc"><span>首行标题高亮</span></label>
          </div>
          <details class="lk-fold lk-subfold">
            <summary><span>按行自由摆放与配色（第 1～4 行）</span><small id="st-perline-tag">可选 ▾</small></summary>
            <div class="lk-fold-body">
              <label class="lk-check"><input type="checkbox" id="st-perline-on"><span>启用按行独立对齐 / 配色 / 字号</span></label>
              <div class="lk-help">开启后可分别控制状态栏第 1～4 行的位置、颜色与大小（如第一行居中高亮、第二行靠左偏小）。</div>
              <div id="st-line-rows"></div>
            </div>
          </details>
          <div class="lk-sublabel">折叠设置</div>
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
            <b>实时所见即所得预览</b>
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
          <textarea id="st-sample" rows="4" placeholder="可自由编辑测试/状态栏内容，实时看状态栏效果…"></textarea>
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
          <div class="lk-sublabel">方式 A：正则版美化（推荐 · 省 Token · 对所有同名 &lt;标签&gt; 生效）</div>
          <div class="lk-pair">
            <input id="st-rule-name" placeholder="给这条状态栏正则起个名（留空自动起名）" maxlength="60">
            <input id="st-rule-group" placeholder="分组名（可选）" maxlength="40" style="max-width:150px">
          </div>
          <div class="jm-st-savebar">
            <button type="button" data-st="save" id="st-save-btn" class="primary">新增到本预设正则列表</button>
            <button type="button" data-st="saveAsNew" id="st-save-new-btn" hidden>保留原条，在本预设另存一条</button>
            <button type="button" data-st="exportOne" title="把这一条状态栏正则下载成单独的 .json 文件">单条导出 .json 文件</button>
          </div>
          <div class="lk-help">新增不会覆盖同名或同标签的规则。正则版只保存皮肤规则，<b>不改条目正文</b>；本预设下所有 AI 回复里的同名 <code>&lt;标签&gt;</code> 都会一起套用这套美化。</div>

          <details class="lk-fold lk-subfold">
            <summary><span>方式 B：写入版美化 / 同步内容到预设条目</span><small>精准替换或新建条目 ▾</small></summary>
            <div class="lk-fold-body">
              <div class="lk-sublabel">选择写入到条目的内容形式</div>
              <div class="lk-checks">
                <label title="配合方式 A 正则版美化使用，条目里只写干净的 <标签> 纯文字模板"><input type="radio" name="st-write-mode" id="st-wm-tag" value="tag" checked>纯标签模板（配合正则版）</label>
                <label title="把带 HTML/CSS 美化代码的模板直接写进条目，无需开酒馆正则"><input type="radio" name="st-write-mode" id="st-wm-html" value="html">写入版美化（直接写 HTML 代码，免开正则）</label>
              </div>
              <div class="lk-help">• 选<b>纯标签模板</b>：条目保持干净，皮肤由上方正则版负责。<br>• 选<b>写入版美化</b>：直接把当前预览的 HTML 美化代码塞进条目模板，只作用于该条目，无需开启酒馆正则。</div>
              <div class="lk-sublabel">① 已有状态栏条目（只替换 &lt;标签&gt; 块，绝不碰状态栏规则）</div>
              <select id="st-sync-entry" aria-label="选择要同步的已有条目"></select>
              <div class="jm-st-mini-acts">
                <button type="button" data-st="syncReplace" class="soft">精准替换条目中的 &lt;标签&gt; 块</button>
                <button type="button" data-st="syncAppend">在条目末尾插入</button>
              </div>
              <div class="lk-sublabel">② 预设里还没有状态栏条目（现建一条并选插入位置）</div>
              <input id="st-new-entry-name" placeholder="新条目名称（留空则自动命名为：状态栏 · 标签名）" maxlength="60">
              <select id="st-new-entry-pos" aria-label="选择新条目插入位置"></select>
              <button type="button" data-st="createEntry">新建状态栏条目并插入预设</button>
            </div>
          </details>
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

  function renderLineEditors() {
    const box = $('#st-line-rows');
    if (!box) return;
    box.innerHTML = st.lineStyles
      .map(
        (ls, i) => `
      <div class="jm-line-cfg">
        <small>第${i + 1}行</small>
        <select id="st-la-${i}" aria-label="第${i + 1}行对齐">
          <option value="" ${!ls.align ? 'selected' : ''}>对齐:跟随</option>
          <option value="left" ${ls.align === 'left' ? 'selected' : ''}>靠左</option>
          <option value="center" ${ls.align === 'center' ? 'selected' : ''}>居中</option>
          <option value="right" ${ls.align === 'right' ? 'selected' : ''}>靠右</option>
        </select>
        <select id="st-lsz-${i}" aria-label="第${i + 1}行字号">
          <option value="0.88" ${ls.scale === '0.88' ? 'selected' : ''}>偏小</option>
          <option value="1" ${!ls.scale || ls.scale === '1' ? 'selected' : ''}>标准</option>
          <option value="1.15" ${ls.scale === '1.15' ? 'selected' : ''}>偏大</option>
        </select>
        <input type="text" id="st-lc-${i}" value="${esc(ls.color || '')}" placeholder="色值如#fff" style="max-width:78px">
        <label><input type="checkbox" id="st-lb-${i}" ${ls.bold ? 'checked' : ''}>粗</label>
      </div>`,
      )
      .join('');
  }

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

  function renderUI() {
    const saved = getSavedRules();
    $('#st-existing').innerHTML =
      `<option value="">＋ 新建状态栏美化正则（当前预设已有 ${saved.length} 条正则）</option>` +
      saved
        .map(
          (r, i) =>
            `<option value="${esc(r.id)}" ${st.editId === r.id ? 'selected' : ''}>替换已有：${esc(r.scriptName || '规则 ' + (i + 1))}</option>`,
        )
        .join('');
    if ($('#st-rule-list')) $('#st-rule-list').innerHTML = renderSharedRuleListHtml(saved, st.editId, 'st', esc);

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
            .map((p) => `<button type="button" data-st-preset="${p.id}" class="${!st.customHtmlMode && st.presetId === p.id ? 'on' : ''}">${esc(p.name)}</button>`)
            .join('')}</div></div>`,
      )
      .join('');

    $('#st-cchips').innerHTML = COLOR_CHIPS.map(
      ([nm, bg, fg, ac], i) =>
        `<button type="button" data-st-cchip="${i}" style="background:${bg};color:${fg};border-color:${ac}"><span style="background:${ac}"></span>${nm}</button>`,
    ).join('');

    $('#st-custom-banner').hidden = !st.customHtmlMode && !st.customHtml;
    $('#st-custom-mode').checked = !!st.customHtmlMode;
    $('#st-custom-html').value = st.customHtml || '';

    $('#st-bg').value = st.bg;
    $('#st-fg').value = st.fg;
    $('#st-accent').value = st.accent;
    $('#st-bg-alpha').value = Math.round((st.bgAlpha ?? 1) * 100);
    $('#st-bg-alpha-v').textContent = Math.round((st.bgAlpha ?? 1) * 100) + '%';
    $('#st-fg-alpha').value = Math.round((st.textAlpha ?? 1) * 100);
    $('#st-fg-alpha-v').textContent = Math.round((st.textAlpha ?? 1) * 100) + '%';
    $('#st-bg-url').value = st.bgImg?.startsWith('http') ? st.bgImg : '';
    $('#st-bg-dim').value = Math.round((st.bgDim ?? 0.45) * 100);
    $('#st-bg-dim-v').textContent = Math.round((st.bgDim ?? 0.45) * 100) + '%';

    $('#st-width').value = st.widthPct ?? 100;
    $('#st-width-v').textContent = (st.widthPct ?? 100) + '%';
    $('#st-minh').value = st.minHeight ?? 0;
    $('#st-minh-v').textContent = st.minHeight > 0 ? st.minHeight + 'px' : '自动';
    $('#st-box-align').value = st.boxAlign || 'center';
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
    $('#st-ls').value = st.letterSpacing ?? 0;
    $('#st-ls-v').textContent = (st.letterSpacing ?? 0) + 'px';
    $('#st-lh').value = String(st.lh);
    $('#st-orn').value = st.orn || '';
    $('#st-bold').checked = !!st.bold;
    $('#st-italic').checked = !!st.italic;
    $('#st-glowtxt').checked = !!st.glowText;
    $('#st-header').checked = !!st.header;
    $('#st-header-row').hidden = !st.header;
    $('#st-hicon').value = st.headerIcon || '';
    $('#st-htext').value = st.headerText || '';

    $('#st-layout-mode').value = st.layoutMode || 'flow';
    $('#st-line-div').value = st.lineDivider || 'none';
    $('#st-line-gap').value = st.lineGap ?? 4;
    $('#st-line-gap-v').textContent = (st.lineGap ?? 4) + 'px';
    $('#st-first-acc').checked = !!st.firstLineAccent;
    $('#st-perline-on').checked = !!st.perLineOn;
    $('#st-perline-tag').textContent = st.perLineOn ? '已开启 ▾' : '可选 ▾';
    renderLineEditors();

    $('#st-fold').value = st.foldMode;
    $('#st-ftitle').hidden = st.foldMode === 'none';
    $('#st-ftitle').value = st.foldTitle || '';

    $('#st-stage').className = 'jm-st-preview-stage ' + (st.previewBg === 'dark' ? 'is-dark' : 'is-light');
    $('#st-bg-dark').classList.toggle('soft', st.previewBg === 'dark');
    $('#st-bg-light').classList.toggle('soft', st.previewBg === 'light');

    $('#st-save-btn').textContent = st.editId ? '替换所选正则版美化' : '保存正则版美化到预设';
    $('#st-save-new-btn').hidden = !st.editId;
    if ($('#st-del-btn')) $('#st-del-btn').hidden = !st.editId;
    renderEntrySyncList();
  }

  async function updatePreview() {
    const ticket = ++seq;
    try {
      const prevDet = $('#st-preview details');
      if (prevDet && previewFoldOpen === null) previewFoldOpen = prevDet.open;
      const rule = buildRule();
      const stWarn = $('#st-mvu-warn');
      if (stWarn) {
        if (isMvuSysTag(st.tagName)) {
          stWarn.hidden = false;
          stWarn.innerHTML =
            '<span>⚠ <b>MVU 兼容提醒</b>：<code>&lt;' +
            esc(st.tagName) +
            '&gt;</code> 是 MVU 自动记分专用的系统标签，给它套状态栏皮肤可能影响变量刷新或与卡自带面板冲突；建议改用独立标签名（如 <code>timebar</code> / <code>status</code>）。</span>';
        } else {
          stWarn.hidden = true;
          stWarn.innerHTML = '';
        }
      }
      $('#st-code-html').textContent = rule.replaceString;
      const sample = $('#st-sample').value;
      const res = await runRules(sample, [rule]);
      if (!root.isConnected || ticket !== seq) return;
      safePreview($('#st-preview'), res.source);
      const nextDet = $('#st-preview details');
      if (nextDet) {
        if (previewFoldOpen !== null) nextDet.open = previewFoldOpen;
        nextDet.addEventListener('toggle', () => {
          previewFoldOpen = nextDet.open;
        });
      }
    } catch (err) {
      $('#st-preview').textContent = '⚠ ' + err.message;
    }
  }

  root.onclick = async (e) => {
    const mv = e.target.closest('[data-st-move]');
    if (mv) {
      const [idx, dir] = mv.dataset.stMove.split(':').map(Number);
      const nextIdx = idx + dir;
      transact('调整正则执行顺序', (data) => {
        const arr = ensureRegexArray(data);
        if (idx < 0 || nextIdx < 0 || idx >= arr.length || nextIdx >= arr.length) return;
        const [item] = arr.splice(idx, 1);
        arr.splice(nextIdx, 0, item);
      }, w, true);
      renderUI();
      return;
    }
    const tog = e.target.closest('[data-st-tog]');
    if (tog) {
      const tid = tog.dataset.stTog;
      const tidx = tog.dataset.stIdx != null ? +tog.dataset.stIdx : -1;
      transact('切换正则启用状态', (data) => {
        const arr = ensureRegexArray(data);
        const r = arr.find((x) => x.id === tid);
        if(!r)return toast('无法确认正则编号，已保留原开关。');
        if (r) r.disabled = !r.disabled;
      }, w, true);
      renderUI();
      return;
    }
    const rpick = e.target.closest('[data-st-pick]');
    if (rpick) {
      const rid = rpick.dataset.stPick;
      const ridx = rpick.dataset.stIdx != null ? +rpick.dataset.stIdx : -1;
      const saved = getSavedRules();
      const found = (rid && !rid.startsWith('__idx:') ? saved.find((x) => x.id === rid) : null) || (ridx >= 0 ? saved[ridx] : null);
      if (found) {
        st.editId = found.id || '';
        importRegexRuleObject(found,true);
        toast(`已载入已有规则「${found.scriptName || '未命名'}」进行预览/编辑`);
      }
      return;
    }
    const impBtn = e.target.closest('[data-st-imp-idx]');
    if (impBtn) {
      const r = importedCandidates[+impBtn.dataset.stImpIdx];
      if (r) {
        importRegexRuleObject(r);
        importedCandidates = [];
        renderImportPicker();
        toast(`已导入「${r.scriptName || '状态栏美化'}」（未改动你的预设条目）`);
      }
      return;
    }
    const pre = e.target.closest('[data-st-preset]');
    if (pre) {
      const found = STATUS_PRESETS.find((x) => x.id === pre.dataset.stPreset);
      if (found) {
        applyPresetValues(found);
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
      st.customHtmlMode = false;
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
      if (cmd === 'closeImpPick') {
        importedCandidates = [];
        renderImportPicker();
      } else if (cmd === 'importFile') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json,application/json,.txt,.html';
        inp.onchange = () => {
          const file = inp.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              parseImportedPayload(String(reader.result || ''));
            } catch (err) {
              warn(err);
            }
          };
          reader.readAsText(file);
        };
        inp.click();
      } else if (cmd === 'importPaste') {
        parseImportedPayload($('#st-import-paste')?.value || '');
        if ($('#st-import-paste')) $('#st-import-paste').value = '';
      } else if (cmd === 'exportScheme') {
        syncStFromDom();
        const nm = (st.name || st.tagName || 'status-scheme').trim();
        download(nm + '-scheme.json', JSON.stringify({ type: 'jiaomo-status-scheme', name: nm, data: { ...clone(st), editId: '' } }, null, 2));
        toast(`已导出校墨状态栏方案「${nm}」`);
      } else if (cmd === 'uploadBg') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/png,image/jpeg,image/webp,image/gif';
        inp.onchange = () => {
          const file = inp.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              const maxW = 720;
              const scale = Math.min(1, maxW / img.width);
              const cv = document.createElement('canvas');
              cv.width = Math.round(img.width * scale);
              cv.height = Math.round(img.height * scale);
              cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
              let out = cv.toDataURL('image/webp', 0.78);
              if (!out.startsWith('data:image/webp')) out = cv.toDataURL('image/jpeg', 0.78);
              st.bgImg = out;
              st.customHtmlMode = false;
              renderUI();
              updatePreview();
              toast('已设置状态栏背景图');
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        };
        inp.click();
      } else if (cmd === 'clearBg') {
        st.bgImg = '';
        if ($('#st-bg-url')) $('#st-bg-url').value = '';
        updatePreview();
        toast('已清除背景图');
      } else if (cmd === 'saveScheme') {
        if (!schemes) return;
        syncStFromDom();
        const inp = $('#st-scheme-name');
        const nm = (inp?.value || '').trim() || (st.name || '').trim() || '状态栏方案 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const snap = { ...clone(st), editId: '' };
        const saved = schemes.save(nm, snap);
        if (inp) inp.value = '';
        renderStSchemes(saved.id);
        toast(`已保存状态栏方案「${saved.name}」`);
      } else if (cmd === 'updateScheme') {
        if (!schemes) return;
        syncStFromDom();
        const id = $('#st-scheme-pick')?.value;
        const item = schemes.list().find((x) => x.id === id);
        if (!item) return toast('请先选择一个要更新的方案');
        const saved = schemes.save(item.name, { ...clone(st), editId: '' });
        renderStSchemes(saved.id);
        toast(`已用当前全部更改更新方案「${item.name}」`);
      } else if (cmd === 'applyScheme') {
        const id = $('#st-scheme-pick')?.value;
        const item = (schemes?.list?.() || []).find((x) => x.id === id);
        if (!item) return toast('请先选择一个已保存的状态栏方案');
        const keepEditId = st.editId;
        Object.assign(st, { lineStyles: defaultLineStyles() }, clone(item.data), { editId: keepEditId });
        if (!Array.isArray(st.lineStyles) || st.lineStyles.length < 4) st.lineStyles = defaultLineStyles();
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
        if (!confirmTwoStep(btn, st.editId, '确认删除？', '删除此正则', '再次点击从当前预设草稿删除此状态栏正则', toast)) return;
        const delId = st.editId;
        transact(
          '删除状态栏美化',
          (data) => {
            const arr = ensureRegexArray(data);
            const idx = arr.findIndex((x) => x.id === delId);
            if (idx >= 0) arr.splice(idx, 1);
          },
          w,
          true,
        );
        st.editId = '';
        st.name = '';
        renderUI();
        updatePreview();
        toast('已从预设草稿删除该状态栏正则');
      } else if (cmd === 'syncReplace' || cmd === 'syncAppend') {
        syncStFromDom();
        const targetId = $('#st-sync-entry')?.value;
        if (!targetId) return toast('请先选择目标条目');
        const tn = (st.tagName || '').trim().replace(/^<|>$/g, '');
        if (!tn) return toast('请先填写状态栏标签名');
        const rawBlock = ($('#st-sample')?.value || '').trim();
        if (!rawBlock) return toast('请先在上方编辑框填写状态栏模板内容');
        const isHtmlWrite = $('#st-wm-html')?.checked;
        let payloadBlock = rawBlock;
        if (isHtmlWrite) {
          const rule = buildRule();
          const res = await runRules(rawBlock, [rule]);
          payloadBlock = `<${tn}>\n${res.source.trim()}\n</${tn}>`;
        }
        const s = escRegex(tn);
        const reBlock = new RegExp(`<${s}(?:\\s[^<>]*?)?>[\\s\\S]*?<\\/${s}\\s*>`, 'i');
        const targetPrompt = (w.data?.prompts || []).find((p) => p.identifier === targetId);
        if (!targetPrompt) return toast('未找到所选条目');
        if (cmd === 'syncReplace' && !reBlock.test(textOf(targetPrompt))) {
          return toast(`条目「${targetPrompt.name}」里尚未找到 <${tn}>...</${tn}>，如需新增请点「在条目末尾插入」`);
        }
        transact(
          cmd === 'syncReplace'
            ? `${isHtmlWrite ? '写入版精准替换状态栏' : '精准替换状态栏标签'} · ${targetPrompt.name}`
            : `${isHtmlWrite ? '写入版插入状态栏' : '插入状态栏标签'} · ${targetPrompt.name}`,
          (data) => {
            const p = (data.prompts || []).find((x) => x.identifier === targetId);
            if (!p) return;
            const cur = String(p.content || '');
            p.content = cmd === 'syncReplace' ? cur.replace(reBlock, payloadBlock) : (cur ? cur.replace(/\s*$/, '') + '\n\n' : '') + payloadBlock;
          },
          w,
          true,
        );
        toast(
          cmd === 'syncReplace'
            ? `已以「${isHtmlWrite ? '写入版 HTML 美化' : '纯标签模板'}」精准替换「${targetPrompt.name}」中的 <${tn}> 块（条目其他规则原样保留）`
            : `已以「${isHtmlWrite ? '写入版 HTML 美化' : '纯标签模板'}」插入到「${targetPrompt.name}」末尾（原有规则未改动）`,
        );
      } else if (cmd === 'createEntry') {
        syncStFromDom();
        const tn = (st.tagName || '').trim().replace(/^<|>$/g, '');
        if (!tn) return toast('请先填写状态栏标签名');
        const rawBlock = ($('#st-sample')?.value || '').trim() || currentSampleText('auto');
        const isHtmlWrite = $('#st-wm-html')?.checked;
        let payloadBlock = rawBlock;
        if (isHtmlWrite) {
          const rule = buildRule();
          const res = await runRules(rawBlock, [rule]);
          payloadBlock = `<${tn}>\n${res.source.trim()}\n</${tn}>`;
        }
        const entryName = ($('#st-new-entry-name')?.value || '').trim() || `状态栏 · <${tn}>`;
        const pos = $('#st-new-entry-pos')?.value || '__end__';
        const newId = 'jm_status_' + uid();
        const content = isHtmlWrite
          ? `每次回复末尾请严格保留以下 HTML 样式代码结构，仅替换其中的状态文字内容输出状态栏：\n\n${payloadBlock}`
          : `每次回复末尾请严格按照以下格式输出状态栏，并包裹在 <${tn}> 与 </${tn}> 标签内：\n\n${payloadBlock}`;
        transact(
          `新建状态栏条目 · ${entryName}`,
          (data) => {
            data.prompts.push({
              identifier: newId,
              name: entryName,
              system_prompt: false,
              enabled: true,
              marker: false,
              role: 'system',
              content,
              injection_position: 0,
              injection_depth: 4,
              forbid_overrides: false,
            });
            const grp = data.prompt_order?.[w.g]?.order;
            if (Array.isArray(grp)) {
              const item = { identifier: newId, enabled: true };
              if (pos === '__start__') grp.unshift(item);
              else if (pos === '__end__') grp.push(item);
              else {
                const idx = grp.findIndex((x) => x.identifier === pos);
                if (idx >= 0) grp.splice(idx + 1, 0, item);
                else grp.push(item);
              }
            }
          },
          w,
          true,
        );
        if ($('#st-new-entry-name')) $('#st-new-entry-name').value = '';
        renderEntrySyncList();
        toast(`已新建状态栏条目「${entryName}」并插入预设草稿`);
      } else if (cmd === 'copyHtml') {
        syncStFromDom();
        copy(buildRule().replaceString);
      } else if (cmd === 'copyJson') {
        syncStFromDom();
        copy(JSON.stringify(buildRule(), null, 2));
      } else if (cmd === 'exportOne') {
        syncStFromDom();
        const r = buildRule();
        download((r.scriptName || 'status-beauty') + '.json', JSON.stringify(r, null, 2));
        toast('已导出标准酒馆状态栏美化正则 .json');
      } else if (cmd === 'save' || cmd === 'saveAsNew') {
        syncStFromDom();
        const forceNew = cmd === 'saveAsNew';
        const rule = buildRule(forceNew);
        const gVal = ($('#st-rule-group')?.value || '').trim();
        if (gVal) rule.group = gVal;
        let replaced = false;
        const tn = (st.tagName || '').trim().replace(/^<|>$/g, '');
        transact(
          forceNew ? '在本预设另存状态栏正则' : '保存状态栏美化正则',
          (data) => {
            const arr = ensureRegexArray(data);
            replaced = putRule(arr,rule,forceNew?'':st.editId,stInitial,true);
          },
          w,
          true,
        );
        st.editId = rule.id;
        stInitial=clone(rule);
        st.name = rule.scriptName;
        renderUI();
        toast(forceNew ? '已在本预设另存为一条新的状态栏正则' : replaced ? '已更新选中的状态栏正则' : '已新增状态栏美化正则到本预设');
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
        importRegexRuleObject(found,true);
      } else {
        st.name = '';
        st.customHtmlMode = false;
        st.customHtml = '';
        renderUI();
        $('#st-sample').value = currentSampleText('auto');
        updatePreview();
      }
      return;
    }
    if (el.id === 'st-tag-pick' && el.value) {
      st.tagName = el.value;
      $('#st-tag-name').value = el.value;
      $('#st-sample').value = currentSampleText('auto');
      renderEntrySyncList();
      updatePreview();
      return;
    }
    if (el.id === 'st-custom-mode') {
      st.customHtmlMode = el.checked;
      renderUI();
      updatePreview();
      return;
    }
    if (el.id === 'st-border') st.border = el.value;
    else if (el.id === 'st-shadow') st.shadow = el.value;
    else if (el.id === 'st-box-align') st.boxAlign = el.value;
    else if (el.id === 'st-font') st.font = el.value;
    else if (el.id === 'st-align') st.align = el.value;
    else if (el.id === 'st-lh') st.lh = el.value;
    else if (el.id === 'st-orn') st.orn = el.value;
    else if (el.id === 'st-bold') st.bold = el.checked;
    else if (el.id === 'st-italic') st.italic = el.checked;
    else if (el.id === 'st-glowtxt') st.glowText = el.checked;
    else if (el.id === 'st-header') {
      st.header = el.checked;
      $('#st-header-row').hidden = !st.header;
    } else if (el.id === 'st-layout-mode') st.layoutMode = el.value;
    else if (el.id === 'st-line-div') st.lineDivider = el.value;
    else if (el.id === 'st-first-acc') st.firstLineAccent = el.checked;
    else if (el.id === 'st-perline-on') {
      st.perLineOn = el.checked;
      $('#st-perline-tag').textContent = st.perLineOn ? '已开启 ▾' : '可选 ▾';
    } else if (el.id === 'st-ps-color') {
      presetScope.color = el.checked;
      return;
    } else if (el.id === 'st-ps-frame') {
      presetScope.frame = el.checked;
      return;
    } else if (el.id === 'st-ps-typo') {
      presetScope.typo = el.checked;
      return;
    } else if (el.id === 'st-ps-header') {
      presetScope.header = el.checked;
      return;
    } else if (el.id === 'st-fold') {
      st.foldMode = el.value;
      previewFoldOpen = st.foldMode === 'open' ? true : st.foldMode === 'closed' ? false : null;
      $('#st-ftitle').hidden = st.foldMode === 'none';
    } else if (/^st-l[aczb]-(\d)$/.test(el.id) || /^st-lsz-(\d)$/.test(el.id)) {
      syncStFromDom();
    }
    updatePreview();
  };

  root.oninput = (e) => {
    const el = e.target;
    if (el.id === 'st-tag-name') {
      st.tagName = el.value;
      $('#st-sample').value = currentSampleText('auto');
      renderEntrySyncList();
    } else if (el.id === 'st-rule-name') st.name = el.value;
    else if (el.id === 'st-bg') st.bg = el.value;
    else if (el.id === 'st-fg') st.fg = el.value;
    else if (el.id === 'st-accent') st.accent = el.value;
    else if (el.id === 'st-bg-alpha') {
      st.bgAlpha = +el.value / 100;
      $('#st-bg-alpha-v').textContent = el.value + '%';
    } else if (el.id === 'st-fg-alpha') {
      st.textAlpha = +el.value / 100;
      $('#st-fg-alpha-v').textContent = el.value + '%';
    } else if (el.id === 'st-bg-url') st.bgImg = el.value.trim();
    else if (el.id === 'st-bg-dim') {
      st.bgDim = +el.value / 100;
      $('#st-bg-dim-v').textContent = el.value + '%';
    } else if (el.id === 'st-width') {
      st.widthPct = +el.value;
      $('#st-width-v').textContent = st.widthPct + '%';
    } else if (el.id === 'st-minh') {
      st.minHeight = +el.value;
      $('#st-minh-v').textContent = st.minHeight > 0 ? st.minHeight + 'px' : '自动';
    } else if (el.id === 'st-radius') {
      st.radius = +el.value;
      $('#st-radius-v').textContent = st.radius + 'px';
    } else if (el.id === 'st-pad') {
      st.pad = +el.value;
      $('#st-pad-v').textContent = st.pad + 'px';
    } else if (el.id === 'st-size') {
      st.size = +el.value;
      $('#st-size-v').textContent = st.size + 'px';
    } else if (el.id === 'st-ls') {
      st.letterSpacing = +el.value;
      $('#st-ls-v').textContent = st.letterSpacing + 'px';
    } else if (el.id === 'st-line-gap') {
      st.lineGap = +el.value;
      $('#st-line-gap-v').textContent = st.lineGap + 'px';
    } else if (el.id === 'st-hicon') st.headerIcon = el.value;
    else if (el.id === 'st-htext') st.headerText = el.value;
    else if (el.id === 'st-ftitle') st.foldTitle = el.value;
    else if (el.id === 'st-custom-html') st.customHtml = el.value;
    else if (/^st-lc-(\d)$/.test(el.id)) syncStFromDom();
    updatePreview();
  };

  renderStSchemes();
  renderUI();
  $('#st-sample').value = currentSampleText('auto');
  updatePreview();
}
