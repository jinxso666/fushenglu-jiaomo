import { uid, sorted } from './engine.js';

// Only this self-contained function and a whitelisted configuration enter the preset.
export function mountLook(config, previewRoot) {
  const root = previewRoot || window.parent.document;
  const doc = previewRoot ? root.ownerDocument : root;
  const items = new Map(config.rows.map((r) => [r.id, r]));
  const folds = new Set(config.rows.filter((r) => r.fold && r.group).map((r) => r.group));
  const node = (tag, cls, text) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const btn = (cls, label, fn) => {
    const b = node('button', cls, label);
    b.type = 'button';
    b.onclick = (e) => {
      e.stopPropagation();
      fn();
    };
    return b;
  };
  const css = node(
    'style',
    'jm120-style',
    `
    .jm120-g,.jm120-tool,.jm120-pop button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;box-shadow:none;text-align:left;padding:.38em .55em;line-height:1.45;border-radius:6px;white-space:normal;overflow-wrap:anywhere}
    .jm120-g{width:100%;font-weight:650;margin:.28em 0;background:color-mix(in srgb,currentColor 9%,transparent)}
    .jm120-tool{font-size:.88em;opacity:.87}
    .jm120-g:hover,.jm120-tool:hover,.jm120-pop button:hover{background:color-mix(in srgb,currentColor 17%,transparent)}
    #completion_prompt_manager_list .jm120-hide{display:none!important}
    #completion_prompt_manager_list .jm120-tight{padding-block:.19em!important;margin-bottom:.17em!important}
    #completion_prompt_manager_list .jm120-div{border-top:2px solid currentColor!important;margin-top:.45em}
    #completion_prompt_manager_list .jm120-label{color:var(--jm120-fg,inherit)!important;font-weight:var(--jm120-weight,inherit)!important}
    #completion_prompt_manager_list .jm120-bg{background:color-mix(in srgb,var(--jm120-bg) 22%,transparent)!important}
    .jm120-note{grid-column:1/-1;white-space:normal;overflow-wrap:anywhere;font-size:.83em;opacity:.78;padding:.16em .35em}
    .jm120-pop{position:fixed;z-index:2900;right:14px;bottom:16vh;display:flex;align-items:end;flex-direction:column;gap:6px;color:var(--SmartThemeBodyColor,#eee);font:14px/1.5 system-ui}
    .jm120-pop>button,.jm120-menu{background:var(--SmartThemeBlurTintColor,#243833);backdrop-filter:blur(18px);box-shadow:0 3px 16px #0003;border:1px solid #8886;border-radius:12px}
    .jm120-pop>button{padding:.45em .8em;background:#325e51;color:white}
    .jm120-menu{display:grid;padding:8px;min-width:180px;max-width:min(78vw,300px);max-height:55vh;overflow:auto}
    .jm120-menu[hidden]{display:none}
  `,
  );
  (previewRoot || doc.head).append(css);
  let reveal = false,
    plain = false,
    menu,
    pop,
    observer,
    frame,
    dead = false;
  let clean = [];
  const undo = () => {
    for (const fn of clean) fn();
    clean = [];
  };
  const owned = (el) => {
    clean.push(() => el.remove());
    return el;
  };
  function draw() {
    if (dead) return;
    observer?.disconnect();
    undo();
    const list = root.querySelector('#completion_prompt_manager_list');
    const rows = list ? [...list.querySelectorAll('li[data-pm-identifier]')] : [];
    const get = (li) => items.get(li.dataset.pmIdentifier) || {};
    const actions = () => {
      const out = [];
      if (config.rows.some((r) => r.hidden))
        out.push(
          btn('jm120-tool', reveal ? '恢复隐藏' : '显示隐藏项', () => {
            reveal = !reveal;
            plain = false;
            draw();
          }),
        );
      if (config.rows.some((r) => r.group))
        out.push(
          btn('jm120-tool', folds.size ? '全部展开' : '全部折叠', () => {
            if (folds.size) folds.clear();
            else for (const r of config.rows) if (r.group) folds.add(r.group);
            plain = false;
            draw();
          }),
        );
      out.push(
        btn('jm120-tool', plain ? '恢复美化' : '原生列表', () => {
          plain = !plain;
          draw();
        }),
      );
      return out;
    };
    if (list && rows.length) {
      const bar = owned(node('div', 'jm120-bar'));
      bar.append(...actions());
      list.before(bar);
    }
    menu?.replaceChildren(...actions());
    let previous = '';
    for (const li of rows) {
      const r = get(li);
      const title = li.querySelector('[data-pm-name]');
      const label = title?.querySelector('a.prompt-manager-inspect-action,span[title]:not([class])');
      const name = label?.textContent || title?.dataset.pmName || li.dataset.pmIdentifier;
      if (menu && r.quick) {
        const toggle = li.querySelector('.prompt-manager-toggle-action');
        const on = toggle?.classList.contains('fa-toggle-on');
        const b = btn('', (toggle ? (on ? '●  ' : '○  ') : '—  ') + (r.alias || name), () => {
          if (li.isConnected) toggle?.click();
        });
        b.disabled = !toggle;
        b.title = toggle ? '切换此条目的启用状态' : '酒馆未提供开关';
        b.setAttribute('aria-pressed', String(!!on));
        menu.append(b);
      }
      if (plain) continue;
      const add = (el, cls) => {
        el.classList.add('jm120-' + cls);
        clean.push(() => el.classList.remove('jm120-' + cls));
      };
      const prop = (key, value) => {
        li.style.setProperty('--jm120-' + key, value);
        clean.push(() => li.style.removeProperty('--jm120-' + key));
      };
      if (r.hidden && !reveal) {
        add(li, 'hide');
        continue;
      }
      if (r.group && r.group !== previous) {
        const closed = folds.has(r.group);
        const header = owned(
          btn('jm120-g', (closed ? '▸  ' : '▾  ') + r.group, () => {
            if (closed) folds.delete(r.group);
            else folds.add(r.group);
            draw();
          }),
        );
        header.setAttribute('aria-expanded', String(!closed));
        if (r.tint) header.style.color = r.tint;
        li.before(header);
      }
      previous = r.group;
      if (r.group && folds.has(r.group)) {
        add(li, 'hide');
        continue;
      }
      if (config.tight) add(li, 'tight');
      if (r.divider) add(li, 'div');
      if (r.bg) {
        add(li, 'bg');
        prop('bg', r.bg);
      }
      if (label) {
        if (r.fg || r.bold) {
          add(label, 'label');
          if (r.fg) prop('fg', r.fg);
          if (r.bold) prop('weight', '700');
        }
        if (r.icon || r.alias) {
          const text = (r.icon ? r.icon + '  ' : '') + (r.alias || name);
          label.textContent = text;
          clean.push(() => {
            if (label.textContent === text) label.textContent = name;
          });
        }
      }
      if (r.note) li.append(owned(node('small', 'jm120-note', r.note)));
    }
    if (observer)
      observer.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      });
  }
  function dispose() {
    if (dead) return;
    dead = true;
    observer?.disconnect();
    if (frame) window.cancelAnimationFrame(frame);
    undo();
    css.remove();
    pop?.remove();
    if (root.__jm120Dispose === dispose) delete root.__jm120Dispose;
  }
  if (!previewRoot) {
    root.__jm120Dispose?.();
    root.__jm120Dispose = dispose;
    window.addEventListener('pagehide', dispose, { once: true });
    observer = new MutationObserver((changes) => {
      if (
        frame ||
        !changes.some((c) =>
          c.type === 'attributes'
            ? c.target.matches('.prompt-manager-toggle-action')
            : c.target.closest?.('#completion_prompt_manager_list') ||
              [...c.addedNodes, ...c.removedNodes].some(
                (n) =>
                  n.id === 'completion_prompt_manager_list' ||
                  n.querySelector?.('#completion_prompt_manager_list'),
              ),
        )
      )
        return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    });
  }
  if (config.float) {
    pop = node('div', 'jm120-pop');
    menu = node('div', 'jm120-menu');
    menu.hidden = true;
    const trigger = btn('', '预设', () => {
      menu.hidden = !menu.hidden;
      trigger.textContent = menu.hidden ? '预设' : '收起';
    });
    pop.append(menu, trigger);
    (previewRoot || doc.body).append(pop);
  }
  draw();
  return dispose;
}

const marker = '// Fushenglu.Jiaomo.PromptLook.v1\nconst jmLook = ';
const sections = {
  style: ['alias', 'icon', 'bold', 'fg', 'bg', 'divider'],
  group: ['group', 'fold', 'tint'],
  hide: ['hidden'],
  notes: ['note'],
  quick: ['quick'],
};
const defaults = { style: true, group: true, hide: true, notes: false, quick: true };
function safeRow(raw) {
  const out = {};
  for (const k of Object.values(sections).flat()) {
    const v = raw?.[k];
    if (['fg', 'bg', 'tint'].includes(k)) {
      if (/^#[a-f0-9]{6}$/i.test(String(v))) out[k] = String(v);
    } else if (['bold', 'divider', 'fold', 'hidden', 'quick'].includes(k)) {
      if (v === true) out[k] = true;
    } else if (typeof v === 'string' && v.trim())
      out[k] = v.trim().slice(0, k === 'note' ? 240 : k === 'icon' ? 16 : 80);
  }
  if (!out.group) {
    delete out.fold;
    delete out.tint;
  }
  return out;
}
function managed(data) {
  const arr = data.extensions?.tavern_helper?.scripts;
  if (!Array.isArray(arr)) return [];
  const result = [];
  function scan(list) {
    for (const s of list) {
      if (s?.type === 'folder' && Array.isArray(s.scripts)) scan(s.scripts);
      else if (s?.type === 'script' && typeof s.content === 'string' && s.content.startsWith(marker))
        result.push({ list, s });
    }
  }
  scan(arr);
  return result;
}
export const carriesLook = (data) => !!managed(data).length;
function packed(data) {
  const s = managed(data)[0]?.s;
  if (!s) return null;
  try {
    const value = JSON.parse(s.content.slice(marker.length).split('\n', 1)[0].replace(/;$/, ''));
    if (Array.isArray(value.rows)) return value;
  } catch {}
  throw Error('内嵌美化配置无法读取，已保留原脚本。');
}
function publicConfig(look) {
  const share = look.share;
  const rows = look.rows
    .map((r) => {
      const out = { id: r.id };
      for (const [key, keys] of Object.entries(sections))
        if (share[key] && (key !== 'quick' || look.float)) for (const k of keys) if (r[k]) out[k] = r[k];
      return out;
    })
    .filter((r) => Object.keys(r).length > 1);
  return { share, rows, tight: share.style && look.tight, float: share.quick && look.float };
}
export function readLook(w) {
  const pub = packed(w.data);
  const local = w.appearance;
  const source = local && local.stamp === JSON.stringify(pub) ? local : pub;
  const rows = new Map((Array.isArray(source?.rows) ? source.rows : []).map((r) => [r?.id, safeRow(r)]));
  const share = { ...defaults };
  for (const k in share) if (typeof source?.share?.[k] === 'boolean') share[k] = source.share[k];
  return {
    share,
    publish: !!pub,
    tight: source?.tight === true,
    float: source?.float === true,
    rows: sorted(w.data, w.g).map((p) => ({ id: p.identifier, ...rows.get(p.identifier) })),
  };
}
export function writeLook(data, look) {
  const existing = managed(data);
  if (existing.length > 1) throw Error('有多份校墨美化脚本，请先在酒馆助手中保留一份。');
  const old = existing[0];
  const conf = look.publish ? publicConfig(look) : null;
  if (!conf) {
    if (old) old.list.splice(old.list.indexOf(old.s), 1);
  } else {
    if (!conf.rows.length && !conf.tight && !conf.float) throw Error('尚未选择要发布的样式或功能。');
    for (const v of [data.extensions, data.extensions?.tavern_helper]) {
      if (v !== undefined && (!v || typeof v !== 'object' || Array.isArray(v)))
        throw Error('已有扩展数据格式不兼容，已停止写入。');
    }
    data.extensions ??= {};
    const helper = (data.extensions.tavern_helper ??= { variables: {} });
    if (helper.scripts !== undefined && !Array.isArray(helper.scripts))
      throw Error('原脚本库格式异常，已停止写入。');
    helper.scripts ??= [];
    const encoded = JSON.stringify(conf).replace(
      /[<>&\u2028\u2029]/g,
      (s) => '\\u' + s.charCodeAt(0).toString(16).padStart(4, '0'),
    );
    const script = old?.s || {
      type: 'script',
      enabled: true,
      id: uid(),
      name: '浮生录 · 条目美化',
      info: '仅在本预设中美化条目。可切回原生列表。由校墨生成，无需安装校墨。',
      button: { enabled: false, buttons: [] },
      data: {},
      export_with: { button: true, data: true },
    };
    script.content = marker + encoded + ';\n(' + mountLook.toString() + ')(jmLook);';
    if (!old) helper.scripts.push(script);
  }
  return { ...look, stamp: JSON.stringify(conf) };
}

export function designer(w, selection, { pop, esc, $, apply }) {
  const look = readLook(w);
  const rows = look.rows;
  const ids = new Set(selection.map((p) => p.identifier));
  if (!ids.size && rows.length) ids.add(rows[0].id);
  const names = new Map(w.data.prompts.map((p) => [p.identifier, p.name || p.identifier]));
  const enabled = new Map(w.data.prompt_order[w.g].order.map((e) => [e.identifier, e.enabled]));
  const flag = (k, t, v) => `<label><input type="checkbox" id="look-${k}" ${v ? 'checked' : ''}>${t}</label>`;
  const act = (k, t) => `<button type="button" data-look="${k}">${t}</button>`;
  const palette = [
    ['松青', '#30826e', '#74b79a'],
    ['琥珀', '#b27b31', '#e4ab4e'],
    ['紫藤', '#9270bc', '#b394dd'],
    ['蔷薇', '#ba647d', '#dd91a7'],
  ];
  const rights = {
    style: '样式与别名',
    group: '分组折叠',
    hide: '隐藏',
    quick: '悬浮开关',
    notes: '条目说明',
  };
  pop(
    '条目美化',
    `<div class="look">
   <section class="lk-left">
   <div class="lk-head"><strong>已有条目</strong><small id="lk-count"></small></div>
   <input type="search" id="lk-search" placeholder="搜索名称、别名或分组" autocomplete="off">
   <div class="lk-tools">${act('all', '全选结果')}${act('none', '清空选择')}${act('hidden', '只看隐藏')}</div>
   <div id="lk-rows"></div><div class="lk-help">点名称单选，勾选可批量设置。<br>隐藏和折叠保留原有启用状态。</div>
   </section>
   <section class="lk-mid"><div class="lk-head"><strong>酒馆列表预览</strong><select id="lk-mode"><option value="me">我的效果</option><option value="them">接收者视角</option></select></div>
   <div class="lk-frame"><div id="lk-preview"></div></div>
   <div class="lk-help" id="lk-hint"></div></section>
   <section class="lk-right">
   <div class="lk-head"><strong id="lk-name"></strong>${act('reset', '清除所选样式')}</div>
   <div id="lk-edit"></div>
   <div class="lk-line"><b>整个预设</b><div class="lk-checks">${flag('tight', '紧凑行距', look.tight)}${flag('float', '显示悬浮窗', look.float)}</div></div>
   <div class="lk-share">${flag('publish', '随预设发布', look.publish)}
     <div id="lk-options" class="lk-checks">${Object.entries(rights)
       .map(([k, t]) => flag('share-' + k, t, look.share[k]))
       .join('')}</div>
     <div id="lk-publish-info" class="lk-help"></div>
   </div>
   </section>
 </div>`,
    () => {
      look.rows = rows.map((r) => ({ id: r.id, ...safeRow(r) }));
      apply(look);
    },
    '应用到草稿',
    true,
  );
  $('.modal').classList.add('look-dialog');
  let hiddenOnly = false,
    dispose,
    filtered = [];
  const picked = () => rows.filter((r) => ids.has(r.id));
  const current = () => ($('#lk-mode').value === 'them' ? (look.publish ? publicConfig(look) : null) : look);
  function preview() {
    dispose?.();
    const target = $('#lk-preview');
    const top = target.scrollTop;
    target.replaceChildren();
    const list = document.createElement('ul');
    list.id = 'completion_prompt_manager_list';
    const conf = current();
    const mock = rows.filter((r) => enabled.has(r.id));
    list.innerHTML = mock
      .map(
        (r) =>
          `<li data-pm-identifier="${esc(r.id)}"><span data-pm-name="${esc(names.get(r.id))}"><span title="${esc(names.get(r.id))}">${esc(names.get(r.id))}</span></span><span class="prompt-manager-toggle-action ${enabled.get(r.id) ? 'fa-toggle-on' : 'fa-toggle-off'}">${enabled.get(r.id) ? '●' : '○'}</span></li>`,
      )
      .join('');
    target.append(list);
    if (conf) dispose = mountLook(conf, target);
    target.scrollTop = top;
    if (!mock.length) list.textContent = '当前顺序组没有条目';
    $('#lk-hint').textContent =
      (conf ? '可试点分组和悬浮窗。开关仅作展示。' : '本次发布将使用原生列表。') +
      ' 仅展示当前顺序组，未加入顺序的条目不显示。';
    $('#lk-options').hidden = !look.publish;
    $('#lk-publish-info').textContent = look.publish
      ? '仅勾选的功能会写入预设。接收者需在酒馆助手中允许预设脚本。'
      : '仅保留在本机校墨草稿中。' + (carriesLook(w.data) ? '应用后将移除本预设中的校墨美化脚本。' : '');
  }
  function left() {
    const query = $('#lk-search').value.trim().toLowerCase();
    filtered = rows.filter(
      (r) =>
        (!hiddenOnly || r.hidden) &&
        [names.get(r.id), r.alias, r.group].some((v) => v?.toLowerCase().includes(query)),
    );
    $('#lk-count').textContent = '已选 ' + ids.size + ' / ' + rows.length;
    $('#lk-rows').innerHTML =
      filtered
        .map(
          (r) =>
            `<div class="lk-item ${ids.has(r.id) ? 'active' : ''}" data-lid="${esc(r.id)}"><input type="checkbox" aria-label="选择 ${esc(names.get(r.id))}" ${ids.has(r.id) ? 'checked' : ''}><button type="button" title="${esc(names.get(r.id))}">${esc(names.get(r.id))}</button>${r.hidden ? '<small>隐藏</small>' : !enabled.has(r.id) ? '<small>未用</small>' : ''}</div>`,
        )
        .join('') || '<small>没有匹配条目</small>';
  }
  function form() {
    const set = picked(),
      r = set[0];
    $('#lk-name').textContent =
      set.length > 1 ? '批量设置 · ' + set.length + ' 项' : r ? names.get(r.id) : '尚未选择条目';
    $('[data-look="reset"]').disabled = !r;
    const area = $('#lk-edit');
    if (!r) {
      area.textContent = '在左侧选择要美化的条目';
      return;
    }
    const mixed = (k) => set.some((x) => x[k] !== r[k]);
    const text = (k, t, n = 80) =>
      `<input data-prop="${k}" maxlength="${n}" aria-label="${t}" placeholder="${mixed(k) ? '多种' + t : t}" value="${esc(mixed(k) ? '' : r[k])}" ${k === 'group' ? 'list="lk-groups"' : ''}>`;
    const check = (k, t) =>
      `<label><input type="checkbox" data-prop="${k}" ${r[k] ? 'checked' : ''}>${t}</label>`;
    const color = (k, t, f) =>
      `<label class="lk-color"><input type="color" aria-label="${t}" data-prop="${k}" value="${esc(mixed(k) ? f : r[k] || f)}">${t}<button type="button" data-clear="${k}" title="恢复默认${t}">${mixed(k) ? '混合' : r[k] ? '×' : '默认'}</button></label>`;
    area.innerHTML = `<div class="lk-pair">${text('icon', '图标', 16)}${set.length === 1 ? text('alias', '显示别名') : '<small>批量修改保留各自别名</small>'}</div>
   <div class="lk-palette">${palette.map(([name, fg, bg], i) => `<button type="button" data-palette="${i}" style="background:${bg}35;border-color:${fg}80"><span style="background:${fg}"></span>${name}</button>`).join('')}</div>
   <div class="lk-pair">${color('fg', '文字', '#368977')}${color('bg', '底色', '#81b6a6')}</div>
   <div class="lk-checks">${check('bold', '加粗')}${check('divider', '上分隔线')}${check('hidden', '隐藏条目')}${check('quick', '加入悬浮开关')}</div>
   ${text('group', '分组名称，可输入或选已有组')}<datalist id="lk-groups">${[...new Set(rows.map((u) => u.group).filter(Boolean))].map((n) => '<option value="' + esc(n) + '"></option>').join('')}</datalist>
   <div class="lk-pair">${check('fold', '默认折叠')}${color('tint', '组名', '#529d85')}</div>
   <div class="lk-help">同名组同步折叠，保留原条目顺序。</div>
   ${text('note', '条目说明，默认仅自己可见', 240)}`;
    for (const el of area.querySelectorAll('[type=checkbox]')) el.indeterminate = mixed(el.dataset.prop);
  }
  function refresh() {
    left();
    form();
    preview();
  }
  function update(k, v) {
    if (k === 'quick' && v) {
      look.float = true;
      $('#look-float').checked = true;
    }
    const set = picked();
    for (const r of set) {
      if (k === 'group' && v) {
        const found = rows.find((x) => !ids.has(x.id) && x.group === v);
        if (found) {
          r.fold = found.fold;
          r.tint = found.tint;
        } else {
          r.fold = set[0].fold;
          r.tint = set[0].tint;
        }
      }
      r[k] = v;
    }
    if (['fold', 'tint'].includes(k)) {
      const groups = new Set(set.map((r) => r.group).filter(Boolean));
      for (const r of rows) if (groups.has(r.group)) r[k] = v;
    }
    left();
    preview();
  }
  $('#lk-rows').onclick = (e) => {
    const item = e.target.closest('[data-lid]');
    if (!item) return;
    const id = item.dataset.lid;
    if (!e.target.matches('input')) {
      ids.clear();
      ids.add(id);
    } else if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    left();
    form();
  };
  $('.look').onclick = (e) => {
    const chip = e.target.closest('[data-palette]');
    if (chip) {
      const [, fg, bg] = palette[chip.dataset.palette];
      for (const r of picked()) Object.assign(r, { fg, bg });
      form();
      preview();
      return;
    }
    const a = e.target.dataset.look,
      c = e.target.dataset.clear;
    if (c) {
      update(c, '');
      form();
      return;
    }
    if (!a) return;
    if (a === 'all') for (const r of filtered) ids.add(r.id);
    if (a === 'none') ids.clear();
    if (a === 'hidden') {
      hiddenOnly = !hiddenOnly;
      e.target.classList.toggle('soft', hiddenOnly);
      e.target.textContent = hiddenOnly ? '显示全部' : '只看隐藏';
    }
    if (a === 'reset') for (const r of picked()) for (const k of Object.keys(r)) if (k !== 'id') delete r[k];
    refresh();
  };
  $('.look').oninput = (e) => {
    const el = e.target,
      k = el.dataset.prop;
    if (el.id === 'lk-search') return left();
    if (k) {
      update(k, el.type === 'checkbox' ? el.checked : el.value);
      if (el.type === 'color') el.parentElement.querySelector('button').textContent = '×';
      return;
    }
    if (el.id.startsWith('look-share-')) look.share[el.id.slice(11)] = el.checked;
    else if (el.id.startsWith('look-')) look[el.id.slice(5)] = el.checked;
    preview();
  };
  $('#lk-edit').onchange = (e) => {
    if (e.target.dataset.prop === 'group')
      for (const el of $('#lk-edit').querySelectorAll('input[data-prop=fold],input[data-prop=tint]')) {
        const r = picked()[0];
        if (el.type === 'checkbox') el.checked = !!r.fold;
        else el.value = r.tint || '#529d85';
      }
  };
  refresh();
  $('#lk-rows .active')?.scrollIntoView({ block: 'nearest' });
}
