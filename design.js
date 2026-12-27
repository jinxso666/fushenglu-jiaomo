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
    #completion_prompt_manager_list li{border-color:color-mix(in srgb,currentColor 10%,transparent)!important;box-shadow:none!important;margin-bottom:2px!important;transition:background .16s ease,border-color .16s ease}
    .jm120-g,.jm120-tool,.jm120-pop button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;box-shadow:none;text-align:left;padding:.38em .6em;line-height:1.45;border-radius:7px;white-space:normal;overflow-wrap:anywhere;transition:background .18s ease,border-color .18s ease,opacity .18s ease}
    .jm120-g{width:100%;font-weight:600;letter-spacing:.03em;margin:.3em 0;background:color-mix(in srgb,currentColor 4%,transparent);border:1px solid color-mix(in srgb,currentColor 9%,transparent)}
    .jm120-tool{font-size:.86em;opacity:.82}
    .jm120-g:hover,.jm120-tool:hover,.jm120-pop button:hover{background:color-mix(in srgb,currentColor 10%,transparent)}
    #completion_prompt_manager_list .jm120-hide{display:none!important}
    #completion_prompt_manager_list .jm120-tight{padding-block:.18em!important;margin-bottom:1px!important}
    #completion_prompt_manager_list .jm120-div{border-top:1px solid color-mix(in srgb,currentColor 18%,transparent)!important;margin-top:.55em!important;padding-top:.34em!important}
    #completion_prompt_manager_list .jm120-sep{justify-content:center!important;text-align:center!important;background:transparent!important;border:0!important;padding:.42em .2em .28em!important;margin:.4em 0 .2em!important;font-size:.8em!important;letter-spacing:.12em!important;opacity:.62!important;display:flex!important;align-items:center!important;gap:8px!important}
    #completion_prompt_manager_list .jm120-sep::before,#completion_prompt_manager_list .jm120-sep::after{content:"";flex:1;height:1px;background:color-mix(in srgb,currentColor 22%,transparent)}
    #completion_prompt_manager_list .jm120-sep .prompt-manager-toggle-action{display:none!important}
    #completion_prompt_manager_list .jm120-label{color:inherit!important;font-weight:var(--jm120-weight,inherit)!important}
    #completion_prompt_manager_list[data-jm-style="wash"] .jm120-label,#completion_prompt_manager_list[data-jm-style="glass"] .jm120-label{color:color-mix(in srgb,var(--jm120-fg,currentColor) 80%,currentColor)!important}
    #completion_prompt_manager_list[data-jm-style="minimal"] .jm120-bg{background:transparent!important;border-radius:4px!important;border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) 72%,transparent)!important}
    #completion_prompt_manager_list[data-jm-style="minimal"] .jm120-bg:hover{background:color-mix(in srgb,currentColor 5%,transparent)!important}
    #completion_prompt_manager_list[data-jm-style="ink"] .jm120-bg{border-radius:3px!important;border:1px solid color-mix(in srgb,var(--jm120-bg) 28%,transparent)!important;border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) 62%,transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) 9%,transparent) 0%,transparent 90%)!important;letter-spacing:.03em}
    #completion_prompt_manager_list[data-jm-style="glass"] li{border-radius:8px!important;margin-bottom:5px!important;background:color-mix(in srgb,currentColor 4%,transparent)!important;border:1px solid color-mix(in srgb,currentColor 10%,transparent)!important;backdrop-filter:blur(8px)}
    #completion_prompt_manager_list[data-jm-style="glass"] .jm120-bg{background:color-mix(in srgb,var(--jm120-bg) 11%,color-mix(in srgb,currentColor 3%,transparent))!important;border-color:color-mix(in srgb,var(--jm120-bg) 26%,transparent)!important}
    #completion_prompt_manager_list[data-jm-style="wash"] .jm120-bg{border-radius:7px!important;border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) 68%,transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) 14%,transparent) 0%,color-mix(in srgb,var(--jm120-bg) 4%,transparent) 78%,transparent 100%)!important}
    .jm120-note{grid-column:1/-1;white-space:normal;overflow-wrap:anywhere;font-size:.77em;line-height:1.45;opacity:.66;padding:.14em .45em .14em .65em;margin:.12em 0 .04em .18em;border-left:1.5px solid color-mix(in srgb,currentColor 20%,transparent)}
    #completion_prompt_manager_list[data-jm-fold-notes="1"] .jm120-note{white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;max-height:1.6em;opacity:.54;cursor:pointer;transition:opacity .15s ease}
    #completion_prompt_manager_list[data-jm-fold-notes="1"] li:hover .jm120-note,#completion_prompt_manager_list[data-jm-fold-notes="1"] li:focus-within .jm120-note{white-space:pre-wrap!important;max-height:none;opacity:.82}
    .jm120-pop{position:fixed;z-index:2900;right:8px;bottom:16vh;display:flex;align-items:end;flex-direction:column;gap:6px;color:var(--SmartThemeBodyColor,#eee);font:14px/1.5 system-ui}
    .jm120-pop>button,.jm120-menu{background:var(--SmartThemeBlurTintColor,#243833);backdrop-filter:blur(18px);box-shadow:0 3px 16px #0003;border:1px solid #8885;border-radius:12px}
    .jm120-pop>button{padding:2px 6px;background:color-mix(in srgb,var(--SmartThemeBlurTintColor,#243833) 82%,transparent);color:inherit;font-size:11px;opacity:.42;transition:opacity .18s ease,padding .18s ease,transform .18s ease;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
    .jm120-pop>button .jm120-txt{max-width:0;overflow:hidden;opacity:0;transition:max-width .18s ease,opacity .15s ease}
    .jm120-pop:hover>button,.jm120-pop.open>button,.jm120-pop>button:focus-visible{opacity:1}
    .jm120-pop:hover>button .jm120-txt,.jm120-pop.open>button .jm120-txt{max-width:96px;opacity:1}
    .jm120-menu{display:grid;padding:8px;min-width:180px;max-width:min(78vw,300px);max-height:55vh;overflow:auto}
    .jm120-menu[hidden]{display:none}
    .jm120-menu small,.jm120-menu label{white-space:normal;overflow-wrap:anywhere;font-size:13px;padding:6px;text-align:left;max-width:260px}
    .jm120-menu [aria-pressed=true]{color:var(--SmartThemeQuoteColor,inherit);font-weight:bold}
    #send_form{position:relative}
    #send_form>.jm120-pop.jm120-chat{position:absolute;right:6px;bottom:calc(100% + 4px);inset-inline-start:auto;align-items:end;padding:0;margin:0;z-index:50;pointer-events:auto}
    #send_form .jm120-chat>button{border-radius:999px;font-size:11px;padding:2px 6px;line-height:1.25;box-shadow:0 1px 6px #0002}
    #send_form .jm120-chat.open>button{padding:3px 8px}
    #send_form .jm120-chat .jm120-menu{position:absolute;bottom:calc(100% + 6px);right:0;left:auto;transform:none;width:min(270px,82vw);white-space:normal}
    .jm120-menu button,.jm120-menu label{min-width:0;white-space:normal;overflow-wrap:anywhere}
    .jm120-menu button:focus-visible{outline:2px solid currentColor}
    .jm120-note{display:block;white-space:pre-wrap!important}
    
  `,
  );
  (previewRoot || doc.head).append(css);
  let choosing = false,
    menu,
    pop,
    observer,
    frame,
    dead = false;
  let clean = [],detachMenu;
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
    if (list) { list.dataset.jmStyle = config.style || 'minimal'; list.dataset.jmFoldNotes = config.collapseNotes === false ? '0' : '1'; }
    const rows = list ? [...list.querySelectorAll('li[data-pm-identifier]')] : [];
    const get = (li) => items.get(li.dataset.pmIdentifier) || {};
    if(menu){
      const manage=btn('','管理常用条目',()=>{choosing=!choosing;draw()});
      manage.textContent=choosing?'完成选择':'管理常用条目';
      menu.replaceChildren(manage);
      if(choosing)menu.append(node('small','', '勾选只改变我的菜单。返回后点条目才会切换启用状态。'));
      else menu.append(node('small','', '点条目切换启用状态，影响之后的生成。'));
    }
    let previous = null;
    for (const li of rows) {
      const r = get(li);
      const title = li.querySelector('[data-pm-name]');
      const label = title?.querySelector('a.prompt-manager-inspect-action,span[title]:not([class])');
      const name = label?.textContent || title?.dataset.pmName || li.dataset.pmIdentifier;
      if(menu && !r.hidden){
        const id=li.dataset.pmIdentifier;
        const toggle=li.querySelector('.prompt-manager-toggle-action');
        if(toggle && choosing){
          const line=node('label',''), check=node('input','');
          check.type='checkbox';check.checked=pins.has(id);
          check.onchange=()=>{if(check.checked)pins.add(id);else pins.delete(id);persist()};
          line.append(check,doc.createTextNode(' '+(r.alias||name)));menu.append(line);
        }else if(toggle && pins.has(id)){
          const on=toggle.classList.contains('fa-toggle-on');
          const b=btn('',(on?'●  ':'○  ')+(r.alias||name),()=>{if(!previewRoot&&li.isConnected)toggle.click()});
          b.setAttribute('aria-pressed',String(on));b.title=on?'已启用，点击禁用':'已禁用，点击启用';menu.append(b);
        }
      }
      const add = (el, cls) => {
        el.classList.add('jm120-' + cls);
        clean.push(() => el.classList.remove('jm120-' + cls));
      };
      const prop = (key, value) => {
        li.style.setProperty('--jm120-' + key, value);
        clean.push(() => li.style.removeProperty('--jm120-' + key));
      };
      if (r.hidden) {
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
      if (/^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test(name.trim())) add(li, 'sep');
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
      for(const a of r.explain||[])li.append(owned(node('small','jm120-note',(a.quote?'「'+a.quote+'」 · ':'')+a.text)));
    }
    if(menu && !choosing && !menu.querySelector('[aria-pressed]'))menu.append(node('small','','还没有可用开关，点上方管理添加。'));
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
    detachMenu?.();pop?.remove();
    if (root.__jm120Dispose === dispose) delete root.__jm120Dispose;
  }
  if (!previewRoot) {
    root.__jm120Dispose?.();
    for (const stale of doc.querySelectorAll('.jm120-pop, style.jm120-style')) {
      if (stale !== css) stale.remove();
    }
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
  const pins=new Set(config.rows.filter(r=>r.quick&&!r.hidden).map(r=>r.id));
  const storageKey='jiaomo.quick.'+config.scope;
  function persist(){if(!previewRoot)try{doc.defaultView.localStorage.setItem(storageKey,JSON.stringify([...pins]))}catch{}}
  if(config.float){
    if(!previewRoot)try{
      const saved=JSON.parse(doc.defaultView.localStorage.getItem(storageKey));
      if(Array.isArray(saved)){pins.clear();saved.forEach(id=>pins.add(id))}
    }catch{}
    pop=node('div','jm120-pop');
    menu=node('div','jm120-menu');menu.hidden=true;
    const setTrigger=(open)=>{
      pop.classList.toggle('open',open);
      trigger.replaceChildren(
        node('span','jm120-ico',open?'✕':'⚡'),
        node('span','jm120-txt',open?'收起':'预设常用条目')
      );
      trigger.setAttribute('aria-expanded',String(open));
    };
    const trigger=btn('','',()=>{const open=menu.hidden;menu.hidden=!open;setTrigger(open);choosing=false;draw()});
    setTrigger(false);
    trigger.title='预设常用条目（平时自动收缩，点击展开）';
    pop.append(menu,trigger);
    if(!previewRoot){
      const close=e=>{
        if(menu.hidden|| (e.type==='keydown'?e.key!=='Escape':pop.contains(e.target)))return;
        menu.hidden=true;setTrigger(false);choosing=false;
      };
      doc.addEventListener('pointerdown',close,true);
      doc.addEventListener('keydown',close,true);
      detachMenu=()=>{doc.removeEventListener('pointerdown',close,true);doc.removeEventListener('keydown',close,true)};
    }
    const host=!previewRoot&&doc.querySelector('#send_form');
    if(host)pop.classList.add('jm120-chat');
    (previewRoot||host||doc.body).append(pop);
  }
  draw();
  return dispose;
}

const marker = '// Fushenglu.Jiaomo.PromptLook.v1\nconst jmLook = ';
const sections = {
  style: ['alias', 'icon', 'bold', 'fg', 'bg', 'divider'],
  group: ['group', 'fold', 'tint'],
  hide: ['hidden'],
  notes: [],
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
export function packed(data) {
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
  return { share, rows, tight: share.style && look.tight, float: share.quick && look.float, style: look.style || 'minimal', collapseNotes: look.collapseNotes !== false };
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
    publish: (local && source===local) ? !!local.publish : !!pub, scope:pub?.scope||local?.scope,
    tight: source?.tight === true,
    float: source?.float === true,
    style: source?.style || 'minimal',
    collapseNotes: source?.collapseNotes !== false,
    rows: sorted(w.data, w.g).map((p) => ({ id: p.identifier, ...rows.get(p.identifier) })),
  };
}
export function writeLook(data, look) {
  const existing = managed(data);
  if (existing.length > 1) throw Error('有多份校墨美化脚本，请先在酒馆助手中保留一份。');
  const old = existing[0];
  const conf = look.publish ? publicConfig(look) : null;
  if(conf){
    conf.scope=look.scope||packed(data)?.scope||uid();
    for(const a of look.explanations||[]){
      let row=conf.rows.find(r=>r.id===a.id);
      if(!row){row={id:a.id};conf.rows.push(row)}
      (row.explain??=[]).push({text:a.text,quote:a.quote||'',start:a.start,key:a.key});
    }

  }
  if (!conf) {
    if (old) old.list.splice(old.list.indexOf(old.s), 1);
  } else {
    if (!conf.rows.length && !conf.tight && !conf.float) return writeLook(data,{...look,publish:false});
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
      info: '仅当前预设生效。显示条目样式和公开说明，可在聊天框管理常用条目。无需安装校墨。',
      button: { enabled: false, buttons: [] },
      data: {},
      export_with: { button: true, data: true },
    };
    script.info='仅当前预设生效。显示条目样式和公开说明，可在聊天框管理常用条目。无需安装校墨。';
    script.content = marker + encoded + ';\n(' + mountLook.toString() + ')(jmLook);';
    if (!old) helper.scripts.push(script);
  }
  return { ...look, scope:conf?.scope||look.scope, stamp: JSON.stringify(conf) };
}

export function designer(w, selection, { pop, esc, $, apply, explanations=[] }) {
  const look = readLook(w);
  if(!w.appearance&&!carriesLook(w.data))look.publish=true;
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
    quick: '常用开关',

  };
  pop(
    '条目美化',
    `<div class="look">
   <section class="lk-left">
   <div class="lk-head"><strong>已有条目</strong><small id="lk-count"></small></div>
   <input type="search" id="lk-search" placeholder="搜索名称、别名或分组" autocomplete="off">
   <div class="lk-tools">${act('all', '全选结果')}${act('invert', '反选')}${act('none', '清空')}${act('swipe', '滑动多选')}${act('hidden', '只看隐藏')}</div>
   <div id="lk-rows" tabindex="0" aria-label="条目列表"></div><div class="lk-help">勾选区直接拖/滑连选；Shift 连选，Ctrl/⌘ 加选，↑↓/Space 键盘选。<br>隐藏和折叠保留原有启用状态。</div>
   </section>
   <section class="lk-mid"><div class="lk-head"><strong>酒馆列表预览</strong><select id="lk-mode"><option value="me">设计预览</option><option value="them">接收者视角</option></select></div>
   <div class="lk-frame"><div id="lk-preview"></div></div>
   <div class="lk-help" id="lk-hint"></div></section>
   <section class="lk-right">
   <div class="lk-head"><strong id="lk-name"></strong>${act('reset', '清除所选样式')}</div>
   <div id="lk-edit"></div>
   <div class="lk-line"><b>整体风格</b><div class="lk-styles">${[['minimal','极简'],['ink','水墨'],['glass','玻璃'],['wash','淡彩']].map(([k,t]) => `<button type="button" data-look-style="${k}" class="${(look.style||'minimal')===k?'on':''}">${t}</button>`).join('')}</div></div>
   <div class="lk-line"><b>整个预设</b><div class="lk-checks">${flag('tight', '紧凑行距', look.tight)}${flag('collapseNotes', '备注默认收起（悬停展开）', look.collapseNotes !== false)}${flag('float', '酒馆聊天框旁显示常用开关', look.float)}</div></div>
   <div class="lk-help" id="quickHint"></div><div class="lk-share">${flag('publish', '随预设保存到酒馆', look.publish)}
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
    swipeMode = false,
    anchorId = '',
    focusId = '',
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
    const config=current();
    const conf=config||explanations.length?{...config,rows:(config?.rows||rows.map(r=>({id:r.id}))).map(r=>({...r}))}:null;
    for(const a of explanations){
      let row=conf.rows.find(r=>r.id===a.id);
      if(!row)conf.rows.push(row={id:a.id});
      (row.explain??=[]).push(a);
    }
    const mock = rows.filter((r) => enabled.has(r.id));
    list.innerHTML = mock
      .map(
        (r) =>
          `<li data-pm-identifier="${esc(r.id)}"><span data-pm-name="${esc(names.get(r.id))}"><span title="${esc(names.get(r.id))}">${esc(names.get(r.id))}</span></span><span class="prompt-manager-toggle-action ${enabled.get(r.id) ? 'fa-toggle-on' : 'fa-toggle-off'}">${enabled.get(r.id) ? '●' : '○'}</span></li>`,
      )
      .join('');
    target.append(list);
    if (conf) dispose = mountLook({...conf,scope:"preview"}, target);
    target.scrollTop = top;
    if (!mock.length) list.textContent = '当前顺序组没有条目';
    $('#lk-hint').textContent =
      (conf ? '这里预览酒馆效果。聊天框旁的常用开关可切换条目，预览不改启用状态。' : '本次发布将使用原生列表。') +
      ' 仅展示当前顺序组，未加入顺序的条目不显示。';
    const quick=rows.filter(r=>r.quick&&!r.hidden);
    $('#quickHint').textContent='酒馆聊天输入框旁可直接开关条目。'+(quick.length?'已加入 '+quick.map(r=>r.alias||names.get(r.id)).join('、'):'打开显示后，可在聊天框点「管理常用条目」添加。隐藏项不展示。');
    $('#lk-options').hidden = !look.publish;
    $('#lk-publish-info').textContent = look.publish
      ? '仅勾选的美化随预设分享。使用说明单独携带。接收者需允许酒馆助手运行预设脚本。'
      : '仅本机预览，不会改变酒馆显示。' + (carriesLook(w.data) ? '应用后移除发布的美化，公开使用说明仍随预设分享。' : '');
  }
  function left() {
    const query = $('#lk-search').value.trim().toLowerCase();
    filtered = rows.filter(
      (r) =>
        (!hiddenOnly || r.hidden) &&
        [names.get(r.id), r.alias, r.group].some((v) => v?.toLowerCase().includes(query)),
    );
    $('#lk-count').textContent = '已选 ' + ids.size + ' / ' + rows.length;
    const rowsEl = $('#lk-rows');
    rowsEl.classList.toggle('swipe-mode', swipeMode);
    rowsEl.innerHTML =
      filtered
        .map(
          (r) =>
            `<div class="lk-item ${ids.has(r.id) ? 'active' : ''} ${focusId === r.id ? 'focused' : ''}" data-lid="${esc(r.id)}"><label class="lk-check-zone"><input type="checkbox" aria-label="选择 ${esc(names.get(r.id))}" ${ids.has(r.id) ? 'checked' : ''}></label><button type="button" title="${esc(names.get(r.id))}">${esc(names.get(r.id))}</button>${r.hidden ? '<small>隐藏</small>' : !enabled.has(r.id) ? '<small>未用</small>' : ''}</div>`,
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
   <div class="lk-checks">${check('bold', '加粗')}${check('divider', '上分隔线')}${check('hidden', '在酒馆隐藏')}${check('quick', '加入酒馆常用开关')}</div>
   ${text('group', '分组名称，可输入或选已有组')}<datalist id="lk-groups">${[...new Set(rows.map((u) => u.group).filter(Boolean))].map((n) => '<option value="' + esc(n) + '"></option>').join('')}</datalist>
   <div class="lk-pair">${check('fold', '默认折叠')}${color('tint', '组名', '#529d85')}</div>
   <div class="lk-help">同名组同步折叠，保留原条目顺序。</div>
   <div class="lk-help">使用说明请在正文前点「加批注」添加，随预设独立分享。隐藏项的说明也会隐藏。</div>`;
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
  const rowsEl = $('#lk-rows');
  function syncRowVisuals() {
    $('#lk-count').textContent = '已选 ' + ids.size + ' / ' + rows.length;
    for (const el of rowsEl.querySelectorAll('.lk-item')) {
      const on = ids.has(el.dataset.lid);
      el.classList.toggle('active', on);
      el.classList.toggle('focused', focusId === el.dataset.lid);
      const cb = el.querySelector('input[type=checkbox]');
      if (cb) cb.checked = on;
    }
  }
  function applyRange(fromId, toId, select) {
    const a = filtered.findIndex((r) => r.id === fromId);
    const b = filtered.findIndex((r) => r.id === toId);
    if (a < 0 || b < 0) return;
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    for (let i = lo; i <= hi; i++) {
      if (select) ids.add(filtered[i].id);
      else ids.delete(filtered[i].id);
    }
  }

  let drag = null, suppressClick = false;
  rowsEl.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    const item = e.target.closest('[data-lid]');
    if (!item) return;
    const inCheckZone = !!e.target.closest('.lk-check-zone');
    if (!inCheckZone && !swipeMode) return;
    if (e.shiftKey) return;
    const id = item.dataset.lid;
    const targetVal = !ids.has(id);
    drag = {
      pointerId: e.pointerId,
      startId: id,
      lastId: id,
      startY: e.clientY,
      targetVal,
      moved: false,
      snapshot: new Set(ids),
    };
    if (inCheckZone || swipeMode) {
      e.preventDefault();
      rowsEl.setPointerCapture?.(e.pointerId);
    }
  });
  rowsEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.moved && Math.abs(e.clientY - drag.startY) > 6) {
      drag.moved = true;
      suppressClick = true;
      if (drag.targetVal) ids.add(drag.startId);
      else ids.delete(drag.startId);
      focusId = anchorId = drag.startId;
      syncRowVisuals();
    }
    if (!drag.moved) return;
    e.preventDefault();
    const rect = rowsEl.getBoundingClientRect();
    if (e.clientY < rect.top + 28) rowsEl.scrollTop -= 12;
    else if (e.clientY > rect.bottom - 28) rowsEl.scrollTop += 12;
    const rootNode = rowsEl.getRootNode?.() || document;
    const hit = rootNode.elementFromPoint?.(e.clientX, e.clientY);
    const item = hit?.closest?.('[data-lid]');
    if (!item || !rowsEl.contains(item)) return;
    const id = item.dataset.lid;
    if (id === drag.lastId) return;
    drag.lastId = id;
    focusId = id;
    ids.clear();
    for (const v of drag.snapshot) ids.add(v);
    applyRange(drag.startId, id, drag.targetVal);
    syncRowVisuals();
  });
  const finishDrag = (e) => {
    if (!drag || (e.pointerId != null && e.pointerId !== drag.pointerId)) return;
    const wasMoved = drag.moved;
    const startId = drag.startId;
    const targetVal = drag.targetVal;
    rowsEl.releasePointerCapture?.(drag.pointerId);
    drag = null;
    if (wasMoved) {
      form();
      setTimeout(() => { suppressClick = false; }, 50);
    } else if (e.type === 'pointerup') {
      // Single tap/click inside prevented check-zone or swipeMode
      if (targetVal) ids.add(startId);
      else ids.delete(startId);
      anchorId = focusId = startId;
      suppressClick = true;
      syncRowVisuals();
      form();
      setTimeout(() => { suppressClick = false; }, 50);
    }
  };
  rowsEl.addEventListener('pointerup', finishDrag);
  rowsEl.addEventListener('pointercancel', finishDrag);

  rowsEl.onclick = (e) => {
    if (suppressClick) {
      e.preventDefault();
      return;
    }
    const item = e.target.closest('[data-lid]');
    if (!item) return;
    const id = item.dataset.lid;
    const isCheck = !!e.target.closest('.lk-check-zone');
    if (e.shiftKey && anchorId && filtered.some((r) => r.id === anchorId)) {
      e.preventDefault();
      const select = isCheck ? !ids.has(id) : true;
      applyRange(anchorId, id, select);
      focusId = id;
    } else if (isCheck || e.ctrlKey || e.metaKey || swipeMode) {
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      anchorId = focusId = id;
    } else {
      ids.clear();
      ids.add(id);
      anchorId = focusId = id;
    }
    syncRowVisuals();
    form();
    rowsEl.focus({ preventScroll: true });
  };

  rowsEl.addEventListener('keydown', (e) => {
    if (!filtered.length) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      for (const r of filtered) ids.add(r.id);
      syncRowVisuals();
      form();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const cur = filtered.findIndex((r) => r.id === (focusId || anchorId));
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const nextIdx = cur < 0 ? (step > 0 ? 0 : filtered.length - 1) : Math.max(0, Math.min(filtered.length - 1, cur + step));
      const nextId = filtered[nextIdx].id;
      if (e.shiftKey) {
        if (!anchorId) anchorId = filtered[Math.max(0, cur)].id;
        applyRange(anchorId, nextId, true);
      } else {
        anchorId = nextId;
      }
      focusId = nextId;
      syncRowVisuals();
      form();
      rowsEl.querySelector(`[data-lid="${CSS.escape(nextId)}"]`)?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      const targetId = focusId || anchorId || filtered[0]?.id;
      if (!targetId) return;
      if (ids.has(targetId)) ids.delete(targetId);
      else ids.add(targetId);
      anchorId = focusId = targetId;
      syncRowVisuals();
      form();
    }
  });
  $('.look').onclick = (e) => {
    const styleBtn = e.target.closest('[data-look-style]');
    if (styleBtn) {
      look.style = styleBtn.dataset.lookStyle;
      for (const b of $('.look').querySelectorAll('[data-look-style]')) b.classList.toggle('on', b === styleBtn);
      preview();
      return;
    }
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
    if (a === 'invert') for (const r of filtered) ids.has(r.id) ? ids.delete(r.id) : ids.add(r.id);
    if (a === 'none') ids.clear();
    if (a === 'swipe') {
      swipeMode = !swipeMode;
      e.target.classList.toggle('soft', swipeMode);
      e.target.textContent = swipeMode ? '滑动多选 ✓' : '滑动多选';
    }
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
