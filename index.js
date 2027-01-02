import {book,anchor,output,levels,briefing,BRIEF_FIELDS,withoutPresentation,restorePresentation} from './notes.js?v=1.4.53';
import {managed,designer,readLook,writeLook,carriesLook,packed,mountLook,watchPresetDrawer43,computeToggleRules} from './design.js?v=1.4.53';
import {regexStudio,statusStudio} from './studio.js?v=1.4.53';
import * as E from './engine.js';
import {nameSuggestions,validName} from './naming.js';
import {
  clone,
  eq,
  uid,
  by,
  textOf,
  order,
  entry,
  sorted,
  builtin,
  groupIndex,
  validate,
  changes,
  splice,
} from './engine.js';
import { openStore } from './store.js';
const url = (f) => new URL(f, import.meta.url).href,
  face = url('huahua.png');
const ctx = () => globalThis.SillyTavern?.getContext?.();
const manager = () => ctx()?.getPresetManager?.('openai');
const liveName = () => ctx()?.chatCompletionSettings?.preset_settings_openai;
const val = (p, k) => p?.[k] ?? '';
const json = (x) => JSON.stringify(x, null, 2);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const button = (a, t, c = '', k = '', tip = '') =>
  `<button type="button" data-act="${a}" data-k="${esc(k)}" class="${c}" title="${esc(tip || t)}">${esc(t)}</button>`;
const opt = (a, v) =>
  a
    .map((i) => {
      let [k, n] = Array.isArray(i) ? i : [i, i];
      return `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`;
    })
    .join('');
const sel = (id, a, v) => `<select id="${id}" aria-label="${id}">${opt(a, v)}</select>`;
const box = (k, n, v) =>
  `<label class="cb"><input id="${k}" type="checkbox" ${v ? 'checked' : ''}>${esc(n)}</label>`;
const field = (id, n, v, type = 'text') =>
  `<label class="field">${esc(n)}<input id="${id}" type="${type}" value="${esc(v)}"></label>`;
const area = (id, v, rows = 7) => `<textarea spellcheck="false" id="${id}" rows="${rows}">
${esc(v)}</textarea>`;
const note = (s) => `<div class="note">${esc(s)}</div>`;
const stamp = (t) => new Date(t).toLocaleString('zh-CN', { hour12: false });
const icon = '<img alt="" src="' + face + '">';
const svg = (paths) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths +
  '"/></svg>';
const bamboo =
  '<svg aria-hidden="true" class="bamboo" viewBox="0 0 85 94" fill="currentColor"><path d="M0 11Q32 24 56 57M18 22q25 0 39 8M32 33Q34 51 29 66" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M20 21Q30 6 58 12Q39 14 20 21M41 24Q67 22 78 39Q58 27 41 24M54 29Q69 37 70 55Q58 42 54 29M38 38Q54 46 56 72Q46 56 38 38M32 45Q19 51 15 79Q27 63 32 45M32 49Q40 69 29 90Q31 69 32 49M18 22Q20 42 2 57Q15 31 18 22"/></svg>';
const glyph = [
  'M4 20l1-5L16 4l4 4L9 19zM6 14l4 4m2-10 4 4',
  'M3 20V5h7v15zm11 0V5h7v15zM3 10h7m4 4h7',
  'M3 6l2 2 3-4m3 2h9M3 13l2 2 3-4m3 2h6M4 20h9M15 21q1-6 8-7-1 7-8 7',
  'M3 5v5h5M3 10a9 9 0 1 1 1.5 7M12 7v6l3 2',
  'M4 4v16m5-16v16M3 4h7M3 20h7M3 10h2m3 4h2m3-9 4-1 4 15-4 1zm2 7 4-1',
];
const modes = ['编辑', '对比', '本次修改', '历史', '资料库'];
const root = document.createElement('div');
root.id = 'jiaomo-root';
root.hidden = true;
const shadow = root.attachShadow({ mode: 'open' }),
  $ = (s) => shadow.querySelector(s),
  all = (s) => Array.from(shadow.querySelectorAll(s)),
  V = (id) => $('#' + id)?.value || '',
  C = (id) => !!$('#' + id)?.checked;
shadow.innerHTML =
  '<link rel="stylesheet" href="' +
  url('style.css?v=1.4.53') +
  '"><div id="app"><header></header><div id="work"><aside></aside><main></main><section id="dock" hidden></section></div><footer></footer><div id="layer" hidden></div><div id="msg" hidden role="status"></div></div>';
let compareOverview = false,
  rightOnlyId = '',
  entryProps = false,
  parameterPage = false,
  groupMenu = false,
  multiMode = false,
  compareFilter = 'round',
  pairCache = null;
let db,
  S,
  w,
  tab = 0,
  account = '',
  opening = false,
  locked = false,
  queue = Promise.resolve(),
  tasks = [],
  drops = [],
  saveTimer,
  toastTimer,
  waitDraw,
  stage,
  stageDiff,
  writeFailed = false;
let selected = new Set(),
  lastPick,
  filter = '',
  onlyDiff = false,
  onlyUnused = false,
  onlySelected = false,
  showSide = true,
  showProps = false,
  refOpen = false,
  refKey,
  refId,
  refSearch = '',
  refPins = [],
  listId,
  activeHist,
  historyRows = [],
  histFilter = '',
  inFocus = false,
  dragged,
  readSide = '',
  view = {},
  lastRange = {},
  scrollMap = {},
  actionModal = null,
  modalId = 0,
  tokenId = 0,
  showHelp = false;
let nextCandidate = null;
const pNow = () => by(w.data, w.id),
  doc = (id) => S.docs.find((v) => v.key === id);
function toast(s, delay = 3600) {
  let m = $('#msg');
  m.textContent = s;
  m.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (m.hidden = true), delay);
}
function warn(e) {
  console.warn('[校墨]', e?.message || e);
  toast(e?.message || String(e), 6500);
}
function status(s) {
  for (const el of all('#saveStatus, .review-status')) el.textContent = writeFailed ? '未保存！' : s;
}
const VALID_THEMES = new Set(['follow', 'day', 'night', 'hua']);
function theme() {
  const app = $('#app');
  if (!VALID_THEMES.has(S.theme)) S.theme = 'follow';
  app.dataset.theme = S.theme;
  app.classList.toggle('noBear', !!S.hideBear);
  app.style.setProperty('--fs', S.fs + 'px');
  app.style.setProperty('--lh', S.lh);
  app.style.setProperty('--font', S.font || 'inherit');
  app.style.setProperty('--panew', S.width + 'px');
  const c = S.uiColors;
  for (const [k, prop] of [['paper', '--paper'], ['bg', '--bg'], ['fg', '--fg'], ['main', '--main']]) {
    if (c?.enabled && /^#[0-9a-f]{6}$/i.test(c[k] || '')) app.style.setProperty(prop, c[k]);
    else app.style.removeProperty(prop);
  }
}
function schemeStore(kind) {
  const bucket = () => {
    S.savedSchemes ??= {};
    if (!Array.isArray(S.savedSchemes[kind])) S.savedSchemes[kind] = [];
    return S.savedSchemes[kind];
  };
  return {
    list: () => bucket(),
    save(name, payload) {
      const cleanName = String(name || '').trim();
      if (!cleanName) throw Error('请输入方案名称');
      const arr = bucket();
      const idx = arr.findIndex((x) => x.name === cleanName);
      const item = { id: idx >= 0 ? arr[idx].id : uid(), name: cleanName, savedAt: Date.now(), data: clone(payload) };
      if (idx >= 0) arr[idx] = item;
      else arr.unshift(item);
      schedule();
      return item;
    },
    remove(id) {
      const arr = bucket();
      const idx = arr.findIndex((x) => x.id === id);
      if (idx < 0) return false;
      arr.splice(idx, 1);
      schedule();
      return true;
    },
  };
}
function schedule(delay = 300) {
  fsEpoch++;fsTimerPending=true;
  status('正在保存…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => flush().catch(warn), delay);
}
function flush() {
  fsTimerPending=false;fsEpoch++;
  clearTimeout(saveTimer);
  if (!S || !db) return Promise.resolve();
  const snapshot = clone(S),
    adds = tasks.splice(0),
    del = drops.splice(0);
  const run = queue.then(async () => {
    if (writeFailed) {
      tasks.unshift(...adds);
      drops.unshift(...del);
      throw Error('本地写入受阻。请导出完整备份后重新打开。');
    }
    try {
      await db.write(snapshot, adds, del);fsJm.kick(2200);
      status('草稿已保存');
    } catch (e) {
      tasks.unshift(...adds);
      drops.unshift(...del);
      writeFailed = true;
      status('未保存！');
      throw e;
    }
  });
  queue = run.catch(() => {});
  return run;
}
function pop(title, body, submit = null, ok = '确定', wide = false, risk=false) {
  const inline=$('#openInline');
  if(inline&&['新建预设','复制当前稿','修改草稿名','已打开过这份预设'].includes(title)){
    inline.hidden=false;
    inline.innerHTML='<h3>'+esc(title)+'</h3>'+body+'<div class="bar end">'+button('cancelInline','取消','plain')+(submit?button('commitInline',ok,'primary'):'')+'</div>';
    inline.querySelector('[data-act=cancelInline]').onclick=e=>{e.stopPropagation();inline.replaceChildren();inline.hidden=true};
    if(submit)inline.querySelector('[data-act=commitInline]').onclick=async e=>{
      e.stopPropagation();try{if(await submit()!==false)dismiss()}catch(error){warn(error)}
    };
    keepInView(inline);inline.querySelector('input')?.select();return
  }
  const layer = $('#layer');
  modalId++;
  actionModal = submit;
  layer.innerHTML = `<section class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="bar"><h2>${esc(title)}</h2><i></i>${button('dismiss', '×', 'plain')}</div><div class="mb">${body}</div><div class="bar end">${button('dismiss', submit ? '取消' : '关闭')}${submit ? button('submit', ok, 'primary') : ''}</div></section>`;
  const side=!risk&&innerWidth>=900&&['粘贴对比','差异清单','查找替换'].includes(title);
  const reading=!risk&&body.includes('class="result-text ');
  layer.className=risk?'':reading?'workResult':side?'workSide':'workPage';
  if(!risk){
    const section=layer.firstElementChild;
    section.removeAttribute('aria-modal');section.setAttribute('role','region');
    section.querySelector('button').textContent=(reading||side)?'收起':'返回';
    if(!section.querySelector('#guideSearch')){
      section.querySelector('.bar i').insertAdjacentHTML('afterend',button('toggleHints','隐藏说明','plain'));detailsMode()
    }
    if(!submit)section.lastElementChild.remove();
  }
  if(reading) $('footer').before(layer);
  else (side?$('#work'):$('#app')).append(layer);
  for(const node of all('header,footer,main,aside,#dock'))node.inert=true;
  layer.hidden = false;
  if(side&&S.align&&$('.review'))requestAnimationFrame(align);
  if (!layer.querySelector('.naming-box')) $('.modal textarea, .modal input:not([type=checkbox])')?.focus({ preventScroll: true });
}
function dismiss() {
  modalId++;
  for(const node of all('header,footer,main,aside,#dock'))node.inert=false;
  $('#layer').hidden = true;
  if($('#layer').classList.contains('workSide')&&S.align&&$('.review'))requestAnimationFrame(align);
  $('#layer').innerHTML = '';$('#app').append($('#layer'));
  actionModal = null;
}
async function submit() {
  const id = modalId;
  let fn = actionModal;
  if (!fn) return;
  const el = $('[data-act=submit]');
  if (el?.disabled) return;
  el.disabled = true;
  try {
    if ((await fn()) !== false && modalId === id) dismiss();
  } finally {
    if (!el.closest('.modal')?.querySelector('.naming-box')) el.disabled = false;
  }
}
function ask(t, s, fn, yes = '确认') {
  pop(t, note(s), fn, yes,false,true);
}
function download(name, data) {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : json(data)], { type: name.endsWith('.md')?'text/markdown;charset=utf-8':'application/json;charset=utf-8' }),
  );
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function chooseFile(fn, multiple = false) {
  const el = document.createElement('input');
  el.type = 'file';
  el.accept = '.json,.txt,.md';
  el.multiple = multiple;
  el.onchange = async () => {
    try {
      for (const file of el.files) {
        await fn(await file.text(), file.name.replace(/\.[^.]+$/, ''));
      }
    } catch (e) {
      warn(e);
    }
  };
  el.click();
}
function copy(s) {
  if (!s) return toast('没有可复制的内容');
  navigator.clipboard
    ?.writeText(s)
    .then(() => toast('已复制'))
    .catch(() => pop('复制文字', area('copytext', s))) || pop('复制文字', area('copytext', s));
}
function presets() {
  const t = manager()?.getPresetList?.();
  if (!t) return [];
  return Object.entries(t.preset_names || {})
    .map(([k, v]) => ({ name: k, data: t.presets[v] }))
    .filter((x) => x.data);
}
const options = () => S.docs.map((d) => [d.key, d.name]);
function ids(d, markers = true) {
  return sorted(d.data, d.g)
    .filter((p) => markers || !p.marker)
    .map((p) => [p.identifier, p.name || p.identifier]);
}
function defaults() {
  return {
    schema: 1,
    theme: 'follow',
    fs: 18,
    lh: 1.86,
    font: '',
    width: 248,
    docs: [],
    items: [],
    active: '',
    tab: 0,
    days: 30,
    long: 180,
    filter: { mode: 'sentence' },
    sync: true,
    align: true,
    autoNext: true,
    scope: 'paragraph',
    expiry: {},
    templates: [],
    macros: [],
    bookmarks: [],
    savedMargins: {},
    uiColors: null,
    savedSchemes: { look: [], status: [], regex: [], ui: [] },
  };
}
function create(data, name, saved = false, activate = true) {
  validate(data);
  const g = groupIndex(data);
  const p = sorted(data, g).find((p) => !p.marker);
  const d = {
    key: uid(),
    name,
    data: clone(data),
    base: clone(data),
    disk: saved ? clone(data) : null,
    source: saved ? name : '',
    id: p?.identifier || data.prompts[0]?.identifier,
    g,
    start: Date.now(),
    session: uid(),
    right: {},
    reviews: {},
    audit: {},
    pin: [],
    notes: {},
    locks: [],
    position: {},
    groups: {},
    fixed: {},
  };
  book(d);
  mergeSavedMargin(d);
  S.docs.push(d);
  if (activate) switchDoc(d.key);
  else schedule();
  return d;
}
function switchDoc(key) {
  finish();
  w = doc(key);
  S.active = key;
  tab = 0;
  parameterPage = false;
  entryProps = false;
  rightOnlyId = '';
  compareOverview = false;
  notesOpen = false;
  reset();
  render();
  schedule();
}
function reset() {
  selected.clear();
  filter = '';
  multiMode = false;
  groupMenu = false;
  onlySelected = false;
  onlyDiff = false;
  onlyUnused = false;
  lastPick = null;
  refOpen = false;
  inFocus = false;
  readSide = '';
  activeHist = null;
  lastRange = {};
  scrollMap = {};
  showSide = innerWidth > 780;
}
function record(d, label, type = 'auto', data = d.data, note = '', extra = {}) {
  let r = {
    key: d.key,
    session: d.session,
    name: d.name,
    label,
    type,
    id: uid(),
    time: Date.now(),
    data: clone(data),
    note,
    ...extra,
  };
  tasks.push(r);
  return r;
}
function remember(d, prev, label, lookChange = null) {
  if (!lookChange && eq(prev, d.data)) return;
  d.undo ??= [];
  d.redo = [];
  let r = record(d, label, 'op', prev, '', { after: clone(d.data), focus: d.id, ...(lookChange ? {lookChange} : {}) });
  d.undo.push(r.id);
  d.undo = d.undo.slice(-80);
  d.changed = true;
  delete d.autoSeed;
}
function finish() {
  clearTimeout(stageDiff);
  if (stage) {
    remember(stage.d, stage.prev, stage.label);
    stage = null;
    schedule(10);
  }
}
function begin(d, label) {
  if (stage && stage.d !== d) finish();
  if (!stage) stage = { d, label, prev: clone(d.data) };
  clearTimeout(stageDiff);
  stageDiff = setTimeout(finish, 1950);
}
function transact(label, fn, d = w, large = false) {
  finish();
  let before = clone(d.data),
    meta = [d.g, d.id];
  try {
    fn(d.data);
    verifyLocks(d, before, d.data);
    validate(d.data);
  } catch (e) {
    d.data = before;
    [d.g, d.id] = meta;
    throw e;
  }
  if (eq(before, d.data)) return;
  if (large) record(d, label + ' · 之前', 'auto', before);
  remember(d, before, label);
  if (large) record(d, label + ' · 之后');
  repair(d);
  schedule(10);
}
function repair(d) {
  if (!d.data.prompt_order[d.g]) d.g = groupIndex(d.data);
  if (!by(d.data, d.id)) d.id = sorted(d.data, d.g)[0]?.identifier;
  for (let id of selected) if (!by(w?.data, id)) selected.delete(id);
}
async function undo(redo = false, d = w) {
  finish();
  await flush();
  let from = redo ? d.redo : d.undo,
    to = redo ? d.undo : d.redo;
  if (!from?.length) return toast(redo ? '没有可重做的操作' : '没有可撤销的操作');
  let r = await db.one(from.at(-1));
  if (!r) return toast('历史记录已清理');
  const before = d.data;
  verifyLocks(d, d.data, redo ? r.after : r.data);
  d.data = clone(redo ? r.after : r.data);
  if (r.lookChange) {
    if(r.lookChange.oldBook)d.margin=clone(redo?r.lookChange.newBook:r.lookChange.oldBook);
    d.appearance = clone(redo ? r.lookChange.after : r.lookChange.before);
    looks.delete(d);
  }
  to.push(from.pop());
  record(d, (redo ? '重做' : '撤销') + ' · ' + r.label, 'op', before, '', { after: clone(d.data) });
  repair(d);
  d.changed = true;
  delete d.autoSeed;
  if (tab === 1 && $('.review-nav') && view.st === state()) {
    keepResult(redo ? '重做' : '撤销');
  } else resetPosition();
  state().manual = [];
  render();
  schedule();
}
function leaveEntry() {
  finish();
  if (w?.changed) {
    record(w, '切换条目 · ' + (pNow()?.name || '编辑'), 'auto');
    w.changed = false;
  }
}
function selectEntry(id) {
  leaveEntry();
  w.id = id;
  parameterPage = false;
  rightOnlyId = '';
  compareOverview = false;
  lastRange = {};
  readSide = '';
  inFocus = false;
  activeHist = null;
  onlySelected = false;
  if (tab > 1) tab = 0;
  if (tab === 1) autoMatch();
  if (innerWidth < 780) showSide = false;
  render();
  schedule();
}
function expires(r) {
  if (r.star || r.type === 'manual') return 0;
  const days = r.type === 'op' ? S.days : S.long;
  let start = r.type === 'op' ? S.expiry[r.session] : r.time;
  return start && days ? start + days * 86400000 : 0;
}
async function init() {
  if (opening || !root.hidden) return;
  opening = true;
  try {
    if (!S) {
      let mod;
      try {
        mod = await import('/scripts/user.js');
      } catch {}
      account = mod?.getCurrentUserHandle?.() || ctx()?.accountStorage?.getItem('jiaomo-account');
      if (!account) {
        let st = ctx()?.accountStorage;
        account = st ? uid() : 'local';
        st?.setItem('jiaomo-account', account);
      }
      db = await openStore(account);
      const stored = await db.get();
      S = { ...defaults(), ...stored };
      delete S.readSeconds;
      for(const d of S.docs){book(d);mergeSavedMargin(d);}
      if (S.busy) delete S.busy;
      w = doc(S.active) || S.docs[0];
      if (!w) {
        const t = presets().find((x) => x.name === liveName()) || presets()[0];
        if (t?.data?.prompts){const auto=create(t.data,t.name,true);if(!stored){auto.autoSeed=true;fsAuto=auto.key}}
      }
      const rows = await db.titles();
      for (const r of rows) {
        let until = expires(r);
        if (until && until < Date.now()) drops.push(r.id);
      }
      if (drops.length) schedule(20);
      tab = w ? S.tab : 0;
      reset();
      showSide = innerWidth > 780;
    }
    fsJm.start();fsJm.kick(850)
    hostScroll = {
      x: window.scrollX,
      y: window.scrollY,
      docTop: document.documentElement.scrollTop,
      bodyTop: document.body.scrollTop,
    };
    root.hidden = false;
    snapHostViewport(false);
    theme();
    render();
    if (!w) openDialog();
  } catch (e) {
    warn(e);
    root.hidden = false;
    $('#app').dataset.theme = 'day';
    $('main').textContent = '无法打开校墨：' + e.message;
    header();
  } finally {
    opening = false;
  }
}
let hostScroll = null;
function keepInView(el) {
  if (!el) return;
  let box = el.parentElement;
  while (box && box !== root) {
    const oy = getComputedStyle(box).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight + 1) {
      const br = box.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      if (er.top < br.top) box.scrollTop += er.top - br.top - 6;
      else if (er.bottom > br.bottom) box.scrollTop += er.bottom - br.bottom + 6;
      return;
    }
    box = box.parentElement;
  }
}
function snapHostViewport(restore) {
  try {
    const locked = getComputedStyle(document.body).overflowY === 'hidden' || getComputedStyle(document.documentElement).overflowY === 'hidden';
    if (locked) {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo(0, 0);
    } else if (restore && hostScroll) {
      window.scrollTo(hostScroll.x, hostScroll.y);
      document.documentElement.scrollTop = hostScroll.docTop;
      document.body.scrollTop = hostScroll.bodyTop;
    }
  } catch {}
}
function close() {
  endWriting(false);
  finish();
  rememberScroll();
  flush().catch(warn);
  dismiss();
  root.hidden = true;
  snapHostViewport(true);
}
function header() {
  $('header').innerHTML =
    `<button data-act="side" class="brand" title="显示或收起条目目录">${icon}<strong>浮世录·校墨</strong></button><nav>${modes.map((m, i) => button('tab', m, tab === i ? 'on' : '', i).replace('>' + m, '>' + svg(glyph[i]) + m)).join('')}</nav><i></i><small id="saveStatus">${writeFailed ? '未保存！' : '本地草稿'}</small>${button('open', '打开')}${button('save', '保存与导出', 'primary', '', '另存、覆盖或单独导出，可选保存后切换。')}${button('native', '收起到酒馆', 'plain', '', '打开酒馆原生管理，按 Alt + Shift + J 回到校墨') + button('help', '说明', 'plain')}${button('settings', '设置', 'plain')}${button('close', '×', 'plain big', '', '关闭校墨')}</button>`.replace(
      '</button></button>',
      '</button>',
    );
}
function footer() {
  $('footer').innerHTML =
    button('side', '☰', 'plain', '', '条目目录') +
    button('undo', tab === 1 && !compareOverview ? '↶ 撤销原文' : '↶ 撤销', 'plain') +
    button('redo', '↷ 重做', 'plain') +
    '<small id="stat"></small><i></i>' +
    button('toggleHints','隐藏说明','plain')+button('snapshot', '保存版本', 'plain', '', '仅存入校墨历史，不写入酒馆') +
    button('more', '备份与归档', 'plain', '', '备份所有数据、归档或移除本地草稿') +
    button('goBack', '← 返回', 'plain', '', '先收起侧栏，再回到上次查看的页面或条目。不会撤销正文。');
  stat();
}
function stat() {
  let p = w && pNow();
  if (!$('#stat')) return;
  let s = textOf(p);
  $('#stat').textContent = (w?.name || '') + '  ·  ' + s.length + ' 字符　' + s.split('\n').length + ' 行';
  let n = ++tokenId;
  if (s && ctx()?.getTokenCountAsync && S.count)
    setTimeout(async () => {
      if (n !== tokenId) return;
      try {
        let z = await ctx().getTokenCountAsync(s);
        if (n === tokenId) $('#stat').textContent += '　≈ ' + z + ' tokens';
      } catch {}
    }, 450);
}
function render() {
  noteObserver?.disconnect();
  endWriting(false);
  undock();
  paintRanges();
  paintRanges(null, 'jiaomo-result');
  if (!S) return;
  if (tab !== 1 || compareOverview || rightOnlyId) recent = null;
  S.tab = tab;
  theme();
  header();
  footer();detailsMode();
  if (writeFailed) status('未保存！');
  $('#work').className = showSide && !inFocus && !readSide && tab !== 4 ? '' : 'no-side';
  if (!w) {
    $('footer').innerHTML = '';
    $('aside').innerHTML = '';
    $('main').innerHTML =
      '<div class="empty">' +
      icon +
      '<h2>浮世录·校墨</h2>' +
      button('open', '打开预设', 'primary') +
      button('import', '导入 JSON') +
      button('restoreBackup', '从备份追加草稿与历史') +
      '</div>';
    return;
  }
  sidebar();
  $('main').className = '';
  if (tab === 0) {
    if (parameterPage) parameterEditor();
    else edit();
  }
  if (tab === 1) {
    if (compareOverview) overview();
    else if (rightOnlyId) previewExclusive();
    else review();
  }
  if (tab === 2) summary();
  if (tab === 3) history().catch(warn);
  if (tab === 4) library();
}
function sidebar() {
  const top = $('#list')?.scrollTop || 0;
  if (tab === 1 && doc(w.right.key) && !compareOverview) {
    comparisonSidebar(top);
    return;
  }
  if (tab === 1 && compareOverview) {
    $('aside').innerHTML = '';
    $('#work').classList.add('no-side');
    return;
  }
  $('aside').innerHTML =
    `<div class="asideHead"><div class="bar">${sel('docs', options(), w.key)}${button('open', '＋', 'plain big')}${button('side', '×', 'plain mobile')}</div>
 <input id="find" value="${esc(filter)}" placeholder="搜标题、正文或 ID">
 <div class="bar">${button('multi', selected.size || multiMode ? '退出多选' : '多选', 'plain', '', 'Ctrl 或 ⌘ 加选，Shift 连选，拖动所选条目一起移动')}${button('onlyDiff', onlyDiff ? '本轮改动 ✓' : '本轮改动', 'plain', '', '相对于打开时的原稿')}${(() => { const oSet = new Set(order(w.data, w.g).map(e => e.identifier)); const uCnt = (w.data.prompts || []).filter(p => !oSet.has(p.identifier)).length; return button('onlyUnused', (onlyUnused ? '未插入 ✓' : '未插入') + (uCnt ? ' (' + uCnt + ')' : ''), onlyUnused ? 'soft' : 'plain', '', '只看存在预设里但尚未加入当前顺序组的条目'); })()}${button('new', '新建', 'plain')}</div></div>
 <div class="listarea"><div id="list"></div><div class="mascot">${bamboo}${icon}</div></div><div id="batchbar"></div><div class="bar sfoot">${button('manage', '条目管理', 'plain')}${button('groups', '顺序组', 'plain', '', '聊天补全发送顺序；通常只需主顺序')}</div><div id="groupPanel" ${groupMenu ? '' : 'hidden'}>${groupControl()}</div>`;
  list();
  $('#list').scrollTop = top;
  batchStrip();
  if ($('#manager')) {
    undock();
    manage();
  }
}
const looks = new WeakMap();
function sideLook(){
  if(tab!==0||(!w.appearance&&!carriesLook(w.data)))return null;
  try{
    const design=readLook(w);
    let state=looks.get(w);
    if(!state||state.data!==w.data){
      state={data:w.data,reveal:false,folds:new Set(design.rows.filter(r=>r.fold&&r.group).map(r=>r.group))};
      looks.set(w,state);
    }
    return {design,state,map:new Map(design.rows.map(r=>[r.id,r]))};
  }catch{return null}
}
function styleList(style){
 const aliases=book(w).aliases;
 for(const el of all('#list .row')){
   const id=el.dataset.id,r=style?.map.get(id),title=el.querySelector('.entry');
   if(Object.hasOwn(aliases,id)&&aliases[id])title.textContent=aliases[id]+' · '+title.textContent;
   if(r?.bold)title.style.fontWeight='bold';
   const eye=el.querySelector('[data-act=hideRow]');
   if(eye&&style?.design.publish&&style.design.share.hide&&r?.hidden){
     eye.textContent='已藏';eye.title='恢复酒馆列表显示';eye.classList.add('soft');
   }
 }
}
function showList() {
  let arr = sorted(w.data, w.g),
    custom = filter ? sideLook()?.map : null,
    d = doc(w.right.key);
  return arr
    .sort((p, q) => Number(w.pin.includes(q.identifier)) - Number(w.pin.includes(p.identifier)))
    .filter((p) => {
      const id = p.identifier;
      if (onlySelected && !selected.has(id)) return false;
      if (onlyUnused && order(w.data, w.g).some((e) => e.identifier === id)) return false;
      if (onlyDiff) {
        const q = tab === 1 && d ? E.counterpart(p, d.data) : by(w.base, id);
        const source = tab === 1 && d ? d.data : w.base;
        if (
          q &&
          eq(q, p) &&
          eq(entry(w.data, id, w.g), entry(source, q.identifier, tab === 1 && d ? d.g : w.g)) &&
          order(source, tab === 1 && d ? d.g : w.g).findIndex((e) => e.identifier === q.identifier) ===
            order(w.data, w.g).findIndex((e) => e.identifier === id)
        )
          return false;
      }
      return [id, p.name, p.content, w.groups[id],book(w).aliases[id],custom?.get(id)?.alias,custom?.get(id)?.group].some((v) =>
        String(v || '')
          .toLowerCase()
          .includes(filter.toLowerCase()),
      );
    });
}
function list() {
  let rows = showList(),
    o = order(w.data, w.g);
  let unusedBannerShown = false;
  const unusedTotal = rows.filter((p) => !o.some((e) => e.identifier === p.identifier)).length;
  $('#list').innerHTML =
    rows
      .map((p) => {
        let id = p.identifier,
          i = o.findIndex((e) => e.identifier === id),
          sep = '';
        if (i < 0 && !unusedBannerShown) {
          unusedBannerShown = true;
          sep = `<div class="jm-unused-sep"><span>未加入当前顺序组（共 ${unusedTotal} 条 · 不发送给 AI）</span></div>`;
        }
        return sep + `<div class="row ${id === w.id ? 'current' : ''} ${selected.has(id) ? 'chosen' : ''} ${i < 0 ? 'is-unused' : ''}" draggable="true" data-id="${esc(id)}"><button class="pick" data-act="pick" data-k="${esc(id)}" title="${i < 0 ? '未加入当前顺序组；可点击多选或点右侧 ○ 加入' : '多选，Shift 连选'}">${selected.has(id) ? '✓' : i < 0 ? '未插' : String(i + 1).padStart(2, '0')}</button>${button('select', (w.pin.includes(id) ? '★ ' : '') + (w.locks.includes(id) ? '🔒 ' : '') + (w.groups[id] ? '[' + w.groups[id] + '] ' : '') + (p.name || id), 'entry ' + (o[i]?.enabled === false || i === -1 ? 'off' : ''), id, (p.name || id) + ' · ' + (p.marker ? '占位符' : i < 0 ? '未加入顺序' : o[i].enabled ? '启用' : '禁用'))}${tab===0?button('hideRow','藏','plain rowHide',id,'仅在酒馆隐藏，保留正文与启用状态'):''}${button('rowToggle', o[i]?.enabled ? '●' : '○', 'rowtoggle', id, i < 0 ? '点击加入当前顺序组并启用' : o[i]?.enabled ? '点击禁用' : '点击启用')}${button('peek', '↗', 'peek', id, '临时查阅').replace('↗', svg('M6 18 18 6M7 6h11v11'))}</div>`;
      })
      .join('') || note('没有匹配的条目');
  const style=sideLook();
  if(tab===0)styleList(style);
  $('aside').classList.toggle('hasrows', rows.length > 0);
}
function pick(id, shift) {
  const ids = all('#list .row:not([hidden])').map(el=>el.dataset.id);
  if (shift && ids.includes(lastPick)) {
    let a = ids.indexOf(lastPick),
      b = ids.indexOf(id);
    for (const v of ids.slice(Math.min(a, b), Math.max(a, b) + 1)) selected.add(v);
  } else if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  lastPick = id;
  sidebar();
}
function guard(id = w.id, d = w) {
  if (d.locks.includes(id) || by(d.data, id)?.marker) throw Error('条目为占位符或已锁定，无法改写正文。');
}
const commentKind={private:'给自己',public:'给使用者',ai:'给外部 AI'};
const tipText=s=>'<span class="jmExplanation">'+esc(s)+'</span>';
function detailsMode(){
  $('#app').dataset.hints=S.hideHints?'off':S.hintStyle||'inline';
  for(const b of all('[data-act=toggleHints]'))b.textContent=S.hideHints?'显示说明':'隐藏说明';
}
function saveMarginMirror(d, aliasName = '') {
  if (!d) return;
  const b = book(d);
  const keys = [d.source, d.name, aliasName].filter(Boolean);
  if (!keys.length) return;
  S.savedMargins ??= {};
  const snap = clone(b);
  for (const k of keys) S.savedMargins[k] = snap;
}
function mergeSavedMargin(d) {
  if (!d || !S?.savedMargins) return;
  const saved = S.savedMargins[d.source] || S.savedMargins[d.name];
  if (!saved) return;
  const b = book(d);
  const sig = (a) => [a.id, a.kind, a.text, a.quote || ''].join('\x00');
  const seen = new Set(b.list.map(sig));
  for (const item of saved.list || []) {
    if (!item || typeof item.id !== 'string' || typeof item.text !== 'string') continue;
    if (!seen.has(sig(item))) {
      b.list.push(clone(item));
      seen.add(sig(item));
    }
  }
  for (const [id, alias] of Object.entries(saved.aliases || {})) {
    if (alias && !b.aliases[id]) b.aliases[id] = alias;
  }
}
function changeBook(label,fn){
 finish();
 const before=clone(book(w));fn(book(w));
 if(!eq(before,w.margin)){
   saveMarginMirror(w);
   remember(w,clone(w.data),label,{before:w.appearance,after:w.appearance,oldBook:before,newBook:clone(w.margin)});
   schedule(10);
 }
}
function entryLook(ids,prop){
 const current=readLook(w), set=current.rows.filter(r=>ids.includes(r.id));
 if(!set.length)return;
 const next=!current.publish||!current.share[prop==='quick'?'quick':'hide']||(prop==='quick'&&!current.float)||!set.every(r=>r[prop]);
 if(!current.publish&&w.appearance?.rows?.some(r=>Object.keys(r).length>1))current.share={style:false,group:false,hide:false,notes:false,quick:false,rules:false};
 current.publish=true;
 current.share[prop==='hidden'?'hide':'quick']=true;
 for(const r of set)r[prop]=next;
 if(prop==='quick')current.float=next||current.rows.some(r=>r.quick);
 saveLook(current);
 toast(prop==='hidden'?(next?'酒馆列表将隐藏，校墨保留全文。保存与导出后生效。':'已恢复酒馆显示。'):(next?'已加入酒馆聊天框旁的常用开关。隐藏项不会显示。':'已移出常用开关。'));
}
function syncLiveLook(docData) {
 try {
   if (carriesLook(docData) && managed(docData)[0].s.enabled!==false) {
     const cfg = packed(docData);
     if (cfg) mountLook(cfg);
   } else {
     window.parent.document.__jm120Dispose?.();
   }
 } catch (error) { console.warn('[浮世录·校墨] 条目美化挂载失败',error); }
}
function saveLook(look, silent = false){
 finish();book(w);
 const before=clone(w.data),next=clone(w.data);
 if(Array.isArray(look.newOrder)&&look.newOrder.length){
   const grp=next.prompt_order?.[w.g];
   if(Array.isArray(grp?.order)){
     const byId=new Map(grp.order.map(e=>[e.identifier,e]));
     const reordered=[];
     for(const id of look.newOrder){
       const hit=byId.get(id);
       if(hit){reordered.push(hit);byId.delete(id);}
     }
     for(const rest of byId.values())reordered.push(rest);
     grp.order=reordered;
   }
 }
 const pubExplanations=book(w).list.filter(a=>a.kind==='public'&&!anchor(w,a).status);
 const appearance=writeLook(next,{...look,explanations:pubExplanations});
 if(!appearance.scope)appearance.scope=w.key;
 validate(next);verifyLocks(w,before,next);
 if(!eq(next,before)||!eq(w.appearance,appearance)){
   w.data.extensions=next.extensions;
   w.data.prompt_order=next.prompt_order;
   remember(w,before,'酒馆条目显示',{before:w.appearance,after:appearance});w.appearance=appearance;
 }
 looks.delete(w);schedule(10);sidebar();
 if($('#editor'))refreshTools();
 const cur = liveName();
 if (cur && (w.source === cur || w.name === cur)) syncLiveLook(w.data);
 if (!silent) toast('已应用到草稿' + (cur && (w.source === cur || w.name === cur) ? '并实时生效（点「保存」可永久写入预设）' : ''));
}
// 校墨仅维护自己的美化脚本。覆盖时以酒馆已保存的脚本库为准。
function helperOf(data) {
  const h=data?.extensions?.tavern_helper;
  if(h===undefined)return undefined;
  if(!h||typeof h!=='object'||Array.isArray(h))throw Error('酒馆助手数据格式异常，已停止覆盖。');
  function verify(list){
    if(!Array.isArray(list))throw Error('预设脚本目录无法读取，已停止覆盖。');
    for(const item of list)if(item?.type==='folder')verify(item.scripts);
  }
  if(h.scripts!==undefined)verify(h.scripts);
  return h;
}
function userScripts(data) {
  const helper=clone(helperOf(data));
  if(!helper)return {};
  const temp={extensions:{tavern_helper:helper}};
  for(const {list,s} of managed(temp))list.splice(list.indexOf(s),1);
  if(!helper.scripts?.length)delete helper.scripts;
  if(helper.variables&&typeof helper.variables==='object'&&!Object.keys(helper.variables).length)delete helper.variables;
  return helper;
}
function scriptFiles(data) {
  const rows=[];
  function walk(list,path){
    for(const s of list||[]){
      if(s?.type==='folder')walk(s.scripts,path+(s.name||'文件夹')+' / ');
      else if(s?.type==='script'&&typeof s.content==='string')rows.push({path:path+(s.name||'未命名脚本'),s});
    }
  }
  walk(data?.extensions?.tavern_helper?.scripts,'');
  return rows;
}
function regexOf(data){
  const rows=data?.extensions?.regex_scripts;
  if(rows===undefined)return [];
  if(!Array.isArray(rows)||rows.some(r=>!r||typeof r!=='object'||Array.isArray(r)))
    throw Error('内嵌正则格式异常，已保留原预设。');
  return rows;
}
function copyField(next,disk,key){
  if(Object.hasOwn(disk?.extensions||{},key)) Object.defineProperty(next.extensions??={},key,{value:clone(disk.extensions[key]),enumerable:true,configurable:true,writable:true});
  else if(next.extensions)delete next.extensions[key];
}
function checkLocalScripts(d,name,disk,lookOnly=false) {
  const local=livePreset(name);
  if(!local)return;
  const base=d.source===name&&d.disk;
  const rx=regexOf(local);
  const serverRx=regexOf(disk);
  if(!eq(rx,serverRx)&&!(base&&eq(rx,regexOf(base))&&rx.every(r=>r.id&&serverRx.some(row=>row.id===r.id))))
    throw Error('酒馆里的正则还没有同步到服务器。请先在酒馆保存正则，再重试。');
  const get=lookOnly?userScripts:helperOf;
  const h=get(local);
  if(eq(h,get(disk)))return;
  if(base&&eq(h,get(base))){
    const current=scriptFiles(disk);
    if(scriptFiles(local).every(({s})=>(lookOnly&&managed(local).some(x=>x.s===s))||current.some(x=>x.s.id===s.id)))return;
  }
  throw Error('酒馆当前脚本与已保存版本不同，已停止覆盖。请先在酒馆确认脚本已保存，再重试。');
}
function uniqueRules(list){
  const ids=new Set();
  for(const r of list){
    if(!r.id||typeof r.id!=='string'||ids.has(r.id)||r.id.startsWith('__idx:'))
      throw Error('正则编号缺失或重复，无法安全识别修改对象。请另存新名称。');
    ids.add(r.id);
  }
  return new Map(list.map(r=>[r.id,r]));
}
// Apply the draft's explicit changes to the server order. Never guess by tag, name or position.
function mergeRules(base,local,latest){
  if(eq(local,base)||eq(local,latest))return latest;
  const old=uniqueRules(base), ours=uniqueRules(local), theirs=uniqueRules(latest);
  if(eq(latest,base))return local;
  const conflict=()=>{throw Error('同一条正则或执行顺序在两边都变了，已停止覆盖。请另存新名称，保留两份预设。')};
  if(!eq(local.filter(r=>old.has(r.id)).map(r=>r.id),base.filter(r=>ours.has(r.id)).map(r=>r.id)))conflict();
  const result=new Map(theirs);
  for(const [id,r] of old){
    const a=ours.get(id),b=theirs.get(id);
    if(eq(a,r)||eq(a,b))continue;
    if(!eq(b,r))conflict();
    if(a)result.set(id,a);else result.delete(id);
  }
  let newSeen=false;
  for(const r of local){
    if(old.has(r.id)){if(newSeen)conflict();continue}
    newSeen=true;
    if(theirs.has(r.id)&&!eq(theirs.get(r.id),r))conflict();
    result.set(r.id,r);
  }
  return [...result.values()];
}
function protectRegex(d,next,name,disk,mode){
  const same=d.source===name&&d.disk, latest=regexOf(disk), local=regexOf(d.data);
  const baseline=same?regexOf(d.disk):null;
  const pending=!eq(local,latest)&&(!same?local.length>0:!eq(local,baseline));
  if(!pending||mode==='keep'){
    if(pending&&(!same||!eq(baseline,latest)))throw Error('两边都有不同的正则。请另存新名称，避免丢失草稿。');
    copyField(next,disk,'regex_scripts');
    return mode==='keep'&&pending;
  }
  if(mode==='look')throw Error('正则草稿尚未保存。美化和正则都已留在草稿，请在「保存与导出」核对后一起保存。');
  if(!same)throw Error('目标预设与草稿的正则不同，无法确认哪些可以替换。请另存新名称。');
  const merged=mergeRules(baseline,local,latest);
  const out=new Map(merged.map(r=>[r.id,r]));
  const diff=latest.flatMap((r,i)=>eq(out.get(r.id),r)?[]:[(out.has(r.id)?'修改':'删除')+' 第 '+(i+1)+' 条「'+(r.scriptName||'未命名')+'」']);
  const ids=new Set(latest.map(r=>r.id));
  if(!eq(latest.filter(r=>out.has(r.id)).map(r=>r.id),merged.filter(r=>ids.has(r.id)).map(r=>r.id)))diff.push('调整已有正则的执行顺序');
  if(diff.length&&!window.confirm('将改动「'+name+'」已有的正则，请核对后再保存。\n'+diff.join('\n')+'\n取消会保留草稿。'))throw Error('已取消覆盖，草稿已保留。');
  (next.extensions??={}).regex_scripts=clone(merged);
  return false;
}
function protectScripts(d,next,name,disk,removeLook=false){
  if(!disk||!Array.isArray(disk.prompts))throw Error('无法核对原预设，已停止覆盖。');
  checkLocalScripts(d,name,disk);
  const from=userScripts(next), to=userScripts(disk),same=d.source===name&&d.disk;
  // Some extensions keep companion data next to the script and regex libraries.
  if(same){
    const fields=new Set([...Object.keys(disk.extensions||{}),...Object.keys(d.disk.extensions||{})]);
    for(const key of fields){
      if(['tavern_helper','regex_scripts','jiaomo_editor_notes'].includes(key))continue;
      const previous=d.disk.extensions?.[key],current=disk.extensions?.[key];
      if(eq(previous,current))continue;
      if(!eq(previous,next.extensions?.[key])&&!eq(current,next.extensions?.[key]))
        throw Error('其他扩展的数据在两边都有变化，已停止覆盖。请另存新名称。');
      copyField(next,disk,key);
    }
  }
  if(!eq(from,to)&&!(same&&eq(from,userScripts(d.disk)))&&Object.keys(from).length)
    throw Error('草稿和目标预设各有不同的脚本或变量。请另存新名称，以免覆盖其中一份。');
  const desired=managed(next),existing=managed(disk),original=same?managed(d.disk):[];
  if([desired,existing,original].some(a=>a.length>1))throw Error('有多个条目美化脚本，无法自动合并。请另存新名称。');
  const helper=clone(helperOf(disk))||{};
  const slot=managed({extensions:{tavern_helper:helper}})[0];
  const incoming=desired[0]?.s, prior=original[0]?.s;
  const changed=removeLook||(!same?!!incoming:incoming?.content!==prior?.content);
  if(changed&&same&&slot?.s.content!==prior?.content&&slot?.s.content!==incoming?.content)
    throw Error('酒馆和草稿中的条目美化都变了，请另存新名称。');
  if(changed&&incoming){
    if(slot){
      slot.s.content=incoming.content;slot.s.info=incoming.info;
    }else{
      if(incoming.id&&scriptFiles(disk).some(x=>x.s.id===incoming.id))throw Error('脚本编号冲突，已停止覆盖。');
      (helper.scripts??=[]).push(clone(incoming));
    }
  }else if(changed&&slot&&(removeLook||prior))slot.list.splice(slot.list.indexOf(slot.s),1);
  if(helperOf(disk)!==undefined||Object.keys(helper).length)(next.extensions??={}).tavern_helper=helper;
  else if(next.extensions)delete next.extensions.tavern_helper;
  if(!eq(userScripts(next),to))throw Error('无法完整保留其他脚本，已停止覆盖。');
  return !eq(from,to);
}
async function verifyTarget(d,name,before){
  const list=await serverList();
  if(!before){
    if([...list.keys(),...presets().map(p=>p.name)].some(n=>n.toLowerCase()===name.toLowerCase()))throw Error('刚出现了同名预设，已取消另存，请重新核对名称。');
    return;
  }
  const latest=list.get(name);
  if(!latest||!eq(latest.extensions,before.extensions))
    throw Error('保存期间脚本、正则或其他扩展数据有变，未覆盖。请重试。');
  checkLocalScripts(d,name,latest);
}

// The "apply appearance" button writes only its own script (and an explicit
// reorder). Do not publish a stale copy of the whole editor draft.
function makeLookCandidate(d, snapshot, disk, look, changedNames=new Map()) {
  const next=clone(disk);
  for(const [id,oldName] of changedNames){
    const prev=by(next,id), current=by(snapshot,id);
    if(!prev||!current||![oldName,current.name].includes(prev.name))throw Error('目标条目名称已改变，请重新核对。');
    prev.name=current.name;
  }
  const old=managed(next), desired=managed(snapshot);
  if(old.length>1||desired.length>1)throw Error('存在多份条目美化脚本，请先保留一份。');
  const incoming=desired[0]?.s, slot=old[0];
  if(look.publish!==false && incoming){
    const ids=new Set((disk.prompts||[]).map(p=>p.identifier));
    const cfg=packed(snapshot);
    for(const r of cfg.rows){
      if(!ids.has(r.id)||[...(r.off||[]),...(r.scene||[]),...(r.fallback?[r.fallback]:[])].some(id=>!ids.has(id)))
        throw Error('目标预设缺少美化或联动涉及的条目。请先保存新增条目，或重新选取目标预设。');
    }
    if(slot){slot.s.content=incoming.content;slot.s.info=incoming.info;}
    else{
      if(incoming.id&&scriptFiles(disk).some(x=>x.s.id===incoming.id))throw Error('美化脚本编号冲突，已停止保存。');
      const helper=(next.extensions??={}).tavern_helper??={};
      (helper.scripts??=[]).push({...clone(incoming),enabled:true});
    }
  }else if(slot)slot.list.splice(slot.list.indexOf(slot.s),1);
  if(Array.isArray(look.newOrder)&&look.newOrder.length){
    const source=snapshot.prompt_order?.[d.g];
    const group=next.prompt_order?.find(g=>String(g.character_id)===String(source?.character_id));
    if(!group||!Array.isArray(group.order))throw Error('目标顺序组已变化，请重新载入。');
    const remaining=new Map(group.order.map(e=>[e.identifier,e]));
    const arranged=[];
    for(const id of look.newOrder){
      if(!remaining.has(id))throw Error('目标顺序组缺少条目，请先保存新增条目。');
      arranged.push(remaining.get(id));remaining.delete(id);
    }
    group.order=[...arranged,...remaining.values()];
  }
  if(!eq(userScripts(next),userScripts(disk)))throw Error('无法完整保留其他脚本，已停止保存。');
  return next;
}
async function saveLookToST(look,changedNames=new Map()){
 saveLook(look, true);
 const pm = ctx()?.getPresetManager?.('openai');
 const targetName = (w.source || w.name || liveName() || '').trim();
 if (!pm || !targetName) {
   toast('已应用到草稿，请在保存窗口写入酒馆预设。');
   setTimeout(() => saveDialog(false), 60);
   return;
 }
 try {
   const d=w, snapshot=clone(d.data), previousDisk=d.disk&&clone(d.disk);
   const unchanged=()=>w===d&&eq(d.data,snapshot)&&(d.source||d.name||liveName()||'').trim()===targetName;
   const disk=(await serverList()).get(targetName);
   if(!disk)throw Error('未找到同名预设，美化已留在草稿中，请从保存页另存。');
   if(!unchanged())throw Error('草稿已变，已停止保存。');
   // Ignore differences in the managed look script here; genuinely unsaved
   // external script/regex edits still block an unsafe whole-preset write.
   checkLocalScripts(d,targetName,disk,true);
   const candidate=makeLookCandidate(d,snapshot,disk,look,changedNames);
   record(d,'覆盖前备份 · '+targetName,'auto',disk);
   await flush();
   const latest=(await serverList()).get(targetName);
   if(!latest||!eq(latest,disk))throw Error('保存期间目标预设有变，未覆盖。请重试。');
   checkLocalScripts(d,targetName,latest,true);
   if(!unchanged())throw Error('草稿已变，已停止保存。');
   const isLive = targetName === liveName();
   if(isLive){
     // Preview is a sandbox. Carry only real native toggles through the reload.
     const live=ctx()?.chatCompletionSettings?.prompt_order;
     for(const group of candidate.prompt_order||[]){
       const existing=live?.find(x=>String(x.character_id)===String(group.character_id))?.order;
       if(!existing)continue;
       const flags=new Map(existing.map(x=>[x.identifier,x.enabled]));
       for(const e of group.order)if(typeof flags.get(e.identifier)==='boolean')e.enabled=flags.get(e.identifier);
     }
   }
   await pm.savePreset(targetName, clone(candidate), { skipUpdate: !isLive });
   if (!isLive) {
     const { presets: allPresets, preset_names: pnames } = pm.getPresetList();
     if (Object.hasOwn(pnames, targetName)) allPresets[pnames[targetName]] = clone(candidate);
   }
   if(eq(d.data,snapshot)){
     // Keep pending edits; rebase fields which the user did not edit.
     const merged=clone(snapshot);
     if(previousDisk&&d.source===targetName){
       for(const key of new Set([...Object.keys(previousDisk),...Object.keys(candidate)])){
         if(key==='extensions'||!eq(snapshot[key],previousDisk[key]))continue;
         if(Object.hasOwn(candidate,key))merged[key]=clone(candidate[key]);else delete merged[key];
       }
     }
     // Only refresh the unrelated script library when no draft edits to it
     // need preserving. Its disk copy was preserved regardless.
     if(eq(userScripts(snapshot),userScripts(candidate))||
        (previousDisk&&eq(userScripts(snapshot),userScripts(previousDisk))))copyField(merged,candidate,'tavern_helper');
     else{
       const m=managed(merged)[0]?.s, c=managed(candidate)[0]?.s;
       if(m&&c)m.enabled=c.enabled;
     }
     d.data=merged;
     if(d.appearance)d.appearance.stamp=JSON.stringify(packed(merged));
   }
   d.source=d.name=targetName;
   d.disk=clone(candidate);
   saveMarginMirror(d,targetName);
   if (isLive) syncLiveLook(candidate);
   record(d, '已保存美化 · ' + targetName,'auto',candidate);
   await flush();
   render();
   toast('已保存条目美化与联动「' + targetName + '」；其他脚本、正则和正文原样保留。');
 } catch (err) {
   warn(err);
   return false;
 }
}
function refreshTools(){
 const design=sideLook(),r=design?.map.get(w.id);
 for(const [action,active,on,off] of [['hideST',design?.design.publish&&design.design.share.hide&&r?.hidden,'酒馆已隐藏','在酒馆隐藏'],['pinST',design?.design.publish&&design.design.share.quick&&design.design.float&&r?.quick,'已加常用','加入常用开关']]){
  const b=$('main [data-act='+action+']');if(b){b.textContent=active?on:off;b.classList.toggle('soft',!!active)}
 }
}
function currentQuote(){
 const el=$('#editor');
 let i=el.selectionStart,j=el.selectionEnd;
 return i<j?{start:i,quote:el.value.slice(i,j)}:{};
}
function paintNotes(){
 const el=$('#editor'), mirror=$('#noteMirror');
 if(!el||!mirror)return;
 mirror.hidden=!notesOpen;
 if(!notesOpen)return;
 const ranges=book(w).list.filter(a=>a.id===w.id&&a.quote).map(a=>[anchor(w,a).start,a.quote.length,a.kind]).filter(a=>Number.isInteger(a[0])).sort((x,y)=>x[0]-y[0]);
 mirror.replaceChildren();
 if(!ranges.length)return;
 const css=getComputedStyle(el);
 for(const prop of ['font','lineHeight','letterSpacing','tabSize','padding','wordBreak','overflowWrap','textAlign'])mirror.style[prop]=css[prop];
 mirror.style.width=el.clientWidth+'px';
 let pos=0;
 for(const [i,len,k] of ranges){
  const end=i+len;
  if(end<=pos)continue;
  if(pos<i)mirror.append(document.createTextNode(el.value.slice(pos,i)));
  const m=document.createElement('span');m.className='nm-hl';m.dataset.kind=k;m.textContent=el.value.slice(Math.max(i,pos),end);mirror.append(m);pos=end;
 }
 mirror.append(document.createTextNode(el.value.slice(pos)+'\n'));mirror.scrollTop=el.scrollTop;
}
let noteObserver, notesOpen = false;
function showNotes(){
 const host=$('#jmNotes');if(!host||!w?.id)return;
 const b=book(w), notes=b.list.filter(a=>a.id===w.id),strays=b.list.filter(a=>!by(w.data,a.id));
 const alias=Object.hasOwn(b.aliases,w.id)&&b.aliases[w.id]||'';
 const el=$('#editor');
 const active=$('main [data-act=noteToggle]');
 const totalNotes=notes.length+(alias?1:0)+strays.length;
 const collapsed=!notesOpen;
 if(active){active.textContent=collapsed?'展开批注 ('+totalNotes+')':'收起批注';active.hidden=!totalNotes}
 const card=(a,orphan=false)=>{
   const loc=anchor(w,a);
   let extraActs='';
   if(orphan){
     extraActs=button('detachNote','挂到当前条目','soft',a.key,'将这条批注转挂到当前打开的条目上');
   }else if(!a.quote){
     if(loc.status)extraActs=button('confirmNote','✓ 确认仍适用','soft jm-note-confirm',a.key,'正文已改但批注仍适用，点此一键复核通过');
   }else{
     if(loc.status){
       extraActs=button('detachNote','改为整条并确认','soft jm-note-confirm',a.key,'不再绑定原选文，直接作为整条批注并确认通过')+
         button('reanchor','重选对应正文','plain',a.key,'如果想继续绑定某段话，先在正文选中再点此');
     }else{
       extraActs=button('reanchor','改绑选文','plain',a.key,'先在正文中选中新文字再点此')+
         button('detachNote','改为整条','plain',a.key,'取消选文绑定，改为整条批注');
     }
   }
   return '<article class="jmAnnotation" data-kind="'+a.kind+'"><div class="commentLabel">'+esc(commentKind[a.kind])+
   (a.kind==='ai'?' · '+esc(a.level):'')+
   (orphan?' · 原条目已移除':loc.status?' · '+esc(loc.status):'')+'</div>'+
   (a.quote?button('toQuote','「'+a.quote.replace(/\s+/g,' ')+'」','quoteBtn',a.key,'点击在左侧正文定位高亮'):'')+
   '<div class="commentText">'+esc(a.text)+'</div><div class="commentActs">'+
   extraActs+
   button('editComment','修改','plain',a.key)+
   button('delComment','删除','plain',a.key)+'</div></article>';
 };
 const first=notes[0];
 const previewText=alias?('私人标题：'+alias):(first?('['+commentKind[first.kind]+'] '+first.text.replace(/\s+/g,' ').slice(0,48)+(first.text.length>48?'…':'')):'失去原条目的批注 '+strays.length+' 条');
 const hasPanelContent=totalNotes>0;
 const railHeader='<div class="notes-rail-head"><span>批注'+(totalNotes?' · '+totalNotes:'')+'</span><i></i>'+button('addComment','＋ 加整条','plain','','为整条添加批注')+button('noteToggle','收起','plain','','收起批注侧栏')+'</div>';
 const bar=totalNotes?'<div class="notes-bar" data-act="noteToggle" role="button" tabindex="0" title="点击展开或收起批注"><span class="notes-badge">批注 '+totalNotes+'</span><span class="notes-preview">'+esc(previewText)+'</span><span class="notes-caret">'+(collapsed?'展开 ▾':'收起 ▴')+'</span></div>':'';
 host.classList.toggle('is-open', !collapsed);
 host.classList.toggle('is-empty', !hasPanelContent);
 host.innerHTML=bar+railHeader+'<div id="notesRead" '+(collapsed?'hidden':'')+'>'+
 (notes.length?notes.map(a=>card(a)).join(''):'<div class="notes-empty-tip">在左侧正文里<b>划选任意一句或一段</b>，即可点击浮出的「＋ 批注这段」精准标注；或点上方「＋ 加整条」写整条说明。</div>')+
 (strays.length?'<details><summary>失去原条目的批注 · '+strays.length+'</summary>'+strays.map(a=>card(a,true)).join('')+'</details>':'')+'</div><div id="notesWrite"></div>';
 noteObserver?.disconnect();
 noteObserver=new ResizeObserver(paintNotes);noteObserver.observe(el);paintNotes();
}
const DEFAULT_NOTE_PRESETS = [
  { id: 'p_base', kind: 'ai', label: '底层原理', tip: '偏底层逻辑与第一性原理，不写死表面补丁' },
  { id: 'p_rule', kind: 'ai', label: '核心规定', tip: '硬性规则与权限边界，不可弱化或偷换前提' },
  { id: 'p_narr', kind: 'ai', label: '叙事规范', tip: '叙事视角、节奏与描写方式指引' },
  { id: 'p_fmt',  kind: 'ai', label: '结构与格式', tip: '标签结构、输出格式或占位衔接' },
  { id: 'p_ref',  kind: 'ai', label: '仅作参考', tip: '辅助说明，可随整体逻辑调整' },
  { id: 'p_pub',  kind: 'public', label: '使用说明', tip: '给预设使用者看（不发给模型）' },
  { id: 'p_priv', kind: 'private', label: '私人备忘', tip: '默认存本机，不写入预设（开启同步或完整备份会包含）' },
];
const COMBO_CHIPS = ['偏底层', '偏原理', '偏规定', '偏叙事', '边界红线', '不打补丁', '可重构', '暂定待改'];
function editComment(a, forcedRange=null){
 if(!notesOpen){notesOpen=true;showNotes();}
 const host=$('#jmNotes');
 if(host)host.classList.add('is-open');
 const target=$('#notesWrite'),range=a||(forcedRange||currentQuote());
 if(!Array.isArray(S.notePresets))S.notePresets=[];
 let curKind=a?.kind||S.lastNoteKind||'ai';
 let curTag=a?.level||(curKind==='ai'?(S.lastNoteTag||'底层原理'):'');
 let freeBoxOpen = !!(a && !DEFAULT_NOTE_PRESETS.some(p=>p.kind===curKind && p.label===curTag));
 const splitTags = (s) => String(s||'').split(/\s*[·、,，]\s*/).filter(Boolean);
 const toggleAiTag = (label) => {
  const lbl = String(label||'').trim();
  if (!lbl) return;
  if (curKind !== 'ai') {
    curKind = 'ai';
    curTag = lbl;
    return;
  }
  const parts = splitTags(curTag);
  const idx = parts.indexOf(lbl);
  if (idx >= 0) {
    if (parts.length > 1) parts.splice(idx, 1);
  } else {
    parts.push(lbl);
  }
  curTag = parts.join(' · ');
 };
 const renderEditor=()=>{
  const curParts = splitTags(curTag);
  const presetsHtml = DEFAULT_NOTE_PRESETS.map(p=>{
    const active = curKind===p.kind && (p.kind!=='ai' || curParts.includes(p.label));
    return '<button type="button" class="nt-chip'+(active?' on':'')+'" data-nt-preset="'+esc(p.id)+'" title="'+esc(p.tip)+'">'+
      '<span class="nt-dot" data-kind="'+p.kind+'"></span>'+esc(p.label)+'</button>';
  }).join('');
  const customHtml = S.notePresets.map((p,idx)=>{
    const active = curKind===p.kind && (p.kind!=='ai' || curParts.includes(p.label));
    return '<span class="nt-custom-wrap"><button type="button" class="nt-chip'+(active?' on':'')+'" data-nt-custom="'+idx+'" title="'+esc(p.text||p.label)+'">'+
      '<span class="nt-dot" data-kind="'+p.kind+'"></span>'+esc(p.label)+'</button>'+
      '<button type="button" class="nt-del" data-nt-del="'+idx+'" title="删除此常用标签">×</button></span>';
  }).join('');
  const comboHtml = COMBO_CHIPS.map(c=>{
    const active = curParts.includes(c);
    return '<button type="button" class="nt-combo'+(active?' on':'')+'" data-nt-combo="'+esc(c)+'">'+esc(c)+'</button>';
  }).join('');
  target.innerHTML='<div class="commentEditor">'+
    '<div class="nt-sec-head"><span>一键选标配（紫标可多选）</span><i></i>'+button('cancelComment','取消','plain')+button('commitComment','保存','primary')+'</div>'+
    '<div class="nt-chips">'+presetsHtml+customHtml+'</div>'+
    '<details class="nt-free-box"'+(freeBoxOpen?' open':'')+'>'+
      '<summary>自由搭配 / 自定义常用标签</summary>'+
      '<div class="nt-free-body">'+
        '<div class="bar wrap">'+
          sel('commentType',[['ai','给外部 AI'],['public','给使用者'],['private','给自己']],curKind)+
          '<input id="commentTag" type="text" value="'+esc(curTag)+'" placeholder="自定义标签，如：底层原理 · 偏叙事" style="flex:1;min-width:120px" '+(curKind!=='ai'?'hidden':'')+'>'+
        '</div>'+
        '<div class="nt-combos"'+(curKind!=='ai'?' hidden':'')+'>'+comboHtml+'</div>'+
        '<div class="bar wrap" style="margin-top:4px">'+
          '<button type="button" class="plain" id="ntSavePreset" title="把当前「对象 + 标签 + 下方常用文案」存成一键按钮">＋ 存为常用标签</button>'+
        '</div>'+
      '</div>'+
    '</details>'+
    '<div id="commentHint"></div>'+
    '<div id="commentQuote">'+esc(range.quote?'标注选段 · 「'+range.quote.replace(/\s+/g,' ').slice(0,48)+(range.quote.length>48?'…':'')+'」':'标注范围 · 整条')+'</div>'+
    area('commentInput',a?.text||'',3)+'</div>';
  const syncMeta=()=>{
    $('#commentHint').textContent={
      private:'给自己看 · 默认存本机、不写入预设；开启多端同步或完整备份时会一并包含。',
      public:'给使用者看 · 显示在酒馆条目说明里，不发给模型。',
      ai:'给外部 AI · 定位标签：「'+(curTag||'底层原理')+'」，导出编辑稿或勾选携带时生效。'
    }[curKind];
    const inp=$('#commentInput');
    if(inp){
      inp.placeholder=curKind==='ai'
        ?'补充具体要求（也可留空，直接用「'+(curTag||'底层原理')+'」作为标签保存）…'
        :curKind==='public'?'写给预设使用者的说明…'
        :'写给自己的备忘…';
    }
  };
  syncMeta();
  const freeDet = target.querySelector('.nt-free-box');
  if (freeDet) freeDet.addEventListener('toggle', () => { freeBoxOpen = freeDet.open; });
  target.querySelectorAll('[data-nt-preset]').forEach(btn=>{
    btn.onclick=(ev)=>{
      ev.stopPropagation();
      const p=DEFAULT_NOTE_PRESETS.find(x=>x.id===btn.dataset.ntPreset);
      if(!p)return;
      if(p.kind==='ai') toggleAiTag(p.label);
      else curKind=p.kind;
      const keepText=V('commentInput');
      renderEditor();
      if($('#commentInput'))$('#commentInput').value=keepText;
    };
  });
  target.querySelectorAll('[data-nt-custom]').forEach(btn=>{
    btn.onclick=(ev)=>{
      ev.stopPropagation();
      const p=S.notePresets[Number(btn.dataset.ntCustom)];
      if(!p)return;
      if(p.kind==='ai') toggleAiTag(p.label);
      else curKind=p.kind;
      const prevText=V('commentInput').trim();
      renderEditor();
      if($('#commentInput'))$('#commentInput').value=prevText||p.text||'';
    };
  });
  target.querySelectorAll('[data-nt-del]').forEach(btn=>{
    btn.onclick=(ev)=>{
      ev.stopPropagation();
      const idx=Number(btn.dataset.ntDel);
      S.notePresets.splice(idx,1);
      schedule();
      const keepText=V('commentInput');
      renderEditor();
      if($('#commentInput'))$('#commentInput').value=keepText;
      toast('已删除自定义常用标签');
    };
  });
  target.querySelectorAll('[data-nt-combo]').forEach(btn=>{
    btn.onclick=(ev)=>{
      ev.stopPropagation();
      const word=btn.dataset.ntCombo;
      const parts=curTag.split(/\s*[·、,，]\s*/).filter(Boolean);
      const i=parts.indexOf(word);
      if(i>=0)parts.splice(i,1);else parts.push(word);
      curTag=parts.join(' · ');
      const tagInp=$('#commentTag');
      if(tagInp)tagInp.value=curTag;
      btn.classList.toggle('on',i<0);
      syncMeta();
    };
  });
  const typeSel=$('#commentType');
  if(typeSel)typeSel.onchange=()=>{
    curKind=typeSel.value;
    if(curKind==='ai'&&!curTag)curTag='底层原理';
    const keepText=V('commentInput');
    renderEditor();
    if($('#commentInput'))$('#commentInput').value=keepText;
  };
  const tagInp=$('#commentTag');
  if(tagInp)tagInp.oninput=()=>{curTag=tagInp.value.trim();syncMeta();};
  const savePreBtn=$('#ntSavePreset');
  if(savePreBtn)savePreBtn.onclick=(ev)=>{
    ev.stopPropagation();
    const label=(curKind==='ai'?(V('commentTag').trim()||curTag):prompt('给这个常用标签起个短名字（如：开关提示、待办灵感）：',curKind==='public'?'使用说明':'私人备忘')?.trim());
    if(!label)return toast('请先输入标签名称');
    const tplText=V('commentInput').trim();
    const exist=S.notePresets.find(x=>x.kind===curKind&&x.label===label);
    if(exist)exist.text=tplText;
    else S.notePresets.push({kind:curKind,label,text:tplText});
    schedule();
    renderEditor();
    if($('#commentInput'))$('#commentInput').value=tplText;
    toast('已存为常用标签「'+label+'」，下次一键即选');
  };
  $('[data-act=commitComment]').onclick=e=>{
    e.stopPropagation();
    const k=curKind;
    const lv=k==='ai'?(V('commentTag').trim()||curTag||'底层原理'):undefined;
    let text=V('commentInput').trim();
    if(!text){
      if(k==='ai'&&lv)text=lv;
      else return toast('请填写标注内容');
    }
    S.lastNoteKind=k;
    if(k==='ai')S.lastNoteTag=lv;
    schedule();
    changeBook('编辑标注',b=>{
      const item={...range,key:a?.key||uid(),kind:k,text,level:lv,id:a?.id||w.id,base:a?.base??normText(pNow())};
      if(a){if(!item.quote)item.base=normText(by(w.data,item.id));b.list[b.list.indexOf(a)]=item}else b.list.push(item);
    });
    showNotes();sidebar();$('#editor').focus({ preventScroll: true });
  };
 };
 renderEditor();
 $('#commentInput')?.focus({ preventScroll: true });
}
const normText=p=>textOf(p).replace(/\r\n?/g,'\n');
function noteOp(action,key){
 const a=book(w).list.find(x=>x.key===key);
 if(action==='editComment')return editComment(a);
 if(action==='cancelComment')return showNotes();
 if(action==='noteToggle'){notesOpen=!notesOpen;showNotes();return}
 if(action==='brief'){
   const ids=new Set(chosen().filter(x=>!x.marker).map(x=>x.identifier));
   if(!ids.size)return toast('请先选择有正文的条目。酒馆占位符不会加入编辑稿。');
   return copy(briefing(w,ids));
 }
 if(!a)return;
 if(action==='toQuote'){
   const {start}=anchor(w,a);
   if(start==null)return toast('请在正文中选定对应文字，再点「关联选文」。');
   const el=$('#editor');el.focus({ preventScroll: true });el.setSelectionRange(start,start+a.quote.length);
   const m=[...all('#noteMirror .nm-hl, #noteMirror mark')].find(n=>n.textContent===a.quote);
   if(m)el.scrollTop=m.offsetTop-el.clientHeight/3;
   return;
 }
 if(action==='confirmNote'){
   const target=by(w.data,a.id)||pNow();
   changeBook('复核确认标注',()=>{a.base=normText(target);});
   showNotes();
   return toast('已确认仍适用，保存/导出时将正常包含此条。');
 }
 const span=currentQuote();
 if(action==='reanchor'&&!span.quote)return toast('请先在正文里拖选要绑定的文字；不需要绑定具体段落的话，点「改为整条并确认」即可。');
 changeBook('更新标注',b=>{
   if(action==='delComment')b.list.splice(b.list.indexOf(a),1);
   else Object.assign(a,{id:w.id,base:normText(pNow()),start:undefined,quote:undefined,},action==='reanchor'?span:{});
 });
 showNotes();
}

function edit() {
  const p = pNow(),
    en = entry(w.data, w.id, w.g),
    locked = p?.marker || w.locks.includes(w.id);
  $('main').innerHTML =
    `<div class="title"><h2 class="editable-title" data-entry-id="${esc(p?.identifier || '')}" title="双击直接修改条目名称">${esc(p?.name || '空预设')}</h2>${p ? button('inlineRename', '✎', 'plain title-rename', p.identifier, '修改正式条目名称') + button('editAlias', (book(w).aliases[w.id] ? '别名：' + book(w).aliases[w.id] : '私人标题'), 'plain title-alias', p.identifier, '仅在校墨里显示的私人别名，不改正式标题') : ''}<small>${!p ? '' : p.marker ? '占位符' : p.system_prompt ? '内置' : esc(roleLabel(p.role))}</small><i></i>${button('toggle', !en ? '加入顺序' : en.enabled ? '已启用' : '已禁用', en?.enabled ? 'soft' : '')}${button('props', entryProps ? '收起条目设置' : '条目设置', entryProps ? 'soft' : '')}${button('params', '预设设置')}</div>
 <div class="tools">${[
   [
     ['format', '排版'],
     ['macro', '插入宏'],
     ['replace', '查找替换'],
     ['check', '检查标签与重复'],
   ],
   [
     ['design', '条目美化'],
     ['beauty', '状态栏美化'],
     ['regex', '正则工坊' + ((w.data?.extensions?.regex_scripts?.length) ? ' (' + w.data.extensions.regex_scripts.length + ')' : '')],
   ],
   [
     ['hideST', '在酒馆隐藏'],
     ['pinST', '加入常用开关'],
     ['addComment', '加批注'],
     ['noteToggle', '收起批注'],
     ['lock', w.locks.includes(w.id) ? '解锁正文' : '锁定正文'],
   ],
   [
     ['ref', '查阅'],
     ['aiBrief', 'AI 总纲' + (Object.values(book(w).brief || {}).some(v => String(v || '').trim()) ? ' ✓' : '')],
     ['brief', '复制给 AI'],
     ['copy', '复制正文'],
     ['collect', '收藏'],
     ['duplicate', '克隆为新条目'],
   ],
 ]
   .map((grp) => '<span class="tool-grp">' + grp.map(([a, t]) => button(a, t, 'plain')).join('') + '</span>')
   .join('<span class="tool-sep" aria-hidden="true"></span>')}</div>
 <div class="body"><div class="paper edit">${p ? (locked && p.marker ? note('由酒馆在发送时填入。可调整位置和启用状态。') : '') : note('点击左侧「新建」创建第一个条目。')}
 <div class="editWorkspace"><div class="editorFrame"><div id="noteMirror" aria-hidden="true"></div><textarea spellcheck="false" id="editor" ${!p || locked ? 'readonly' : ''}>${esc(textOf(p))}</textarea><div id="selNoteFloat" class="sel-note-float" hidden><button type="button" class="soft" data-act="addQuoteComment">＋ 批注这段</button></div></div><aside id="jmNotes"></aside></div></div><div id="drawer" hidden></div></div>`;
  if (locked) {
    for (const a of ['macro', 'replace', 'format']) {
      const n = $('main [data-act=' + a + ']');
      if (n) {
        n.disabled = true;
        n.title = '正文只读，无法使用此操作';
      }
    }
    if (p && !p.marker)
      $('.paper').insertAdjacentHTML(
        'afterbegin',
        note('🔒 整条正文已锁定 · 不能打字、插宏、排版或替换。仍可复制、修改设置和设计聊天显示效果。'),
      );
  }
  const ed = $('#editor');
  ed.value = textOf(p);
  showNotes();refreshTools();
  let refreshTimer;
  ed.scrollTop = w.position[w.id] || 0;
  let selQuoteCache = null;
  const selFloat = $('#selNoteFloat');
  const updateSelFloat = (ev) => {
    if (!selFloat || !p || p.marker) return;
    const i = ed.selectionStart, j = ed.selectionEnd;
    const picked = i < j ? ed.value.slice(i, j) : '';
    if (!picked.trim()) {
      selFloat.hidden = true;
      selQuoteCache = null;
      return;
    }
    selQuoteCache = { start: i, quote: picked };
    const frameRect = ed.parentElement.getBoundingClientRect();
    let left = frameRect.width - 126;
    let top = 12;
    if (ev && typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
      left = Math.max(10, Math.min(frameRect.width - 118, ev.clientX - frameRect.left - 44));
      const relY = ev.clientY - frameRect.top;
      top = relY < 54
        ? Math.min(frameRect.height - 42, relY + 22)
        : Math.max(8, Math.min(frameRect.height - 42, relY - 40));
    }
    selFloat.style.left = left + 'px';
    selFloat.style.top = top + 'px';
    selFloat.hidden = false;
  };
  let draggingEd = false;
  ed.addEventListener('pointerdown', () => {
    draggingEd = true;
    if (selFloat) selFloat.hidden = true;
  });
  const onGlobalUp = (ev) => {
    if (!ed.isConnected) {
      window.removeEventListener('pointerup', onGlobalUp, true);
      return;
    }
    if (!draggingEd) return;
    draggingEd = false;
    setTimeout(() => updateSelFloat(ev), 0);
  };
  window.addEventListener('pointerup', onGlobalUp, true);
  ed.addEventListener('select', () => updateSelFloat(null));
  ed.addEventListener('keyup', () => updateSelFloat(null));
  if (selFloat) {
    selFloat.onmousedown = (ev) => ev.preventDefault();
    selFloat.onclick = (ev) => {
      ev.stopPropagation();
      const q = selQuoteCache || currentQuote();
      selFloat.hidden = true;
      if (q && q.quote) editComment(null, q);
    };
  }
  ed.onscroll = () => {
    $('#noteMirror').scrollTop=ed.scrollTop;
    w.position[w.id] = ed.scrollTop;
    if (selFloat) selFloat.hidden = true;
  };
  ed.oninput = () => {
    if (ed.readOnly) return;
    lastRange = {};
    begin(w, '编辑 · ' + p.name);
    p.content = lineEnd(ed.value, p.content);
    if(book(w).list.some(a=>a.id===w.id)){
      paintNotes();
      clearTimeout(refreshTimer);
      refreshTimer=setTimeout(()=>{if(ed.isConnected&&!$('#commentInput'))showNotes()},320);
    }
    stat();
    schedule(2000);
  };
  if (refOpen) drawer();
  if (entryProps) props();
}
function startInlineRename(targetEl, entryId) {
  if (!w || !entryId) return;
  const p = by(w.data, entryId);
  if (!p) return;
  if (targetEl.querySelector('input.inline-rename')) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'inline-rename';
  input.value = p.name || '';
  input.setAttribute('aria-label', '修改条目名称');
  let finished = false;
  const done = (save) => {
    if (finished) return;
    finished = true;
    const next = input.value.trim();
    if (save && next && next !== p.name) {
      transact('修改条目名称', () => { p.name = next; });
      schedule();
    }
    render();
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); done(true); }
    else if (e.key === 'Escape') { e.preventDefault(); done(false); }
  });
  input.addEventListener('blur', () => done(true));
  input.addEventListener('click', (e) => e.stopPropagation());
  input.addEventListener('dblclick', (e) => e.stopPropagation());
  targetEl.textContent = '';
  targetEl.append(input);
  input.focus({ preventScroll: true });
  input.select();
}
function lineEnd(s, old = '') {
  return String(old).includes('\r\n') ? s.replace(/\r?\n/g, '\r\n') : s;
}
const roleLabel = (x) => ({ system: '系统', user: '用户', assistant: '助手' })[x] || x || '系统';
const helpTip=t=>'<span class="jmHelp"><span role="button" tabindex="0" class="hint" aria-label="查看说明">?</span>'+tipText(t)+'</span>';
function groupControl() {
  return (
    '<label class="field">预设发送顺序 ' +
    helpTip('酒馆为不同用途保存顺序组。切换只更改当前编辑的顺序组，条目正文共享。') +
    sel(
      'groupId',
      w.data.prompt_order.map((g, i) => [
        i,
        (String(g.character_id) === '100001'
          ? '聊天补全主顺序'
          : String(g.character_id) === '100000'
            ? '其他顺序（100000）'
            : '其他顺序 · ' + (i + 1)) +
          '（' +
          g.order.length +
          '项）',
      ]),
      w.g,
    ) +
    '</label>'
  );
}
function batchStrip() {
  const bar = $('#batchbar');
  if (!bar) return;
  bar.hidden = !multiMode && !selected.size;
  bar.innerHTML =
    '<div class="bar wrap"><b>已选 ' +
    selected.size +
    ' 项</b>' +
    button('all', '全选', 'plain') +
    button('none', '清空', 'plain') +
    button('unused', '移出', 'plain', '', '仅移出当前顺序组，保留条目') +
    '</div><div class="bar wrap">' +
    button('enable', '启用') +
    button('disable', '禁用') +button('hideMulti','酒馆隐藏 / 恢复')+
    button('duplicate', '复制到…') +
    button('move', '移动到…') +
    button('delete', '删除', 'danger') +
    '</div>';
  if (chosen().some((p) => w.locks.includes(p.identifier) || builtin(p)))
    bar.querySelectorAll('[data-act=unused],[data-act=delete]').forEach((el) => {
      el.disabled = true;
      el.title = '请先排除内置或已锁定条目';
    });
  if (!selected.size)
    bar.querySelectorAll('.bar:last-child button,[data-act=unused]').forEach((b) => (b.disabled = true));
}
function props() {
  const p = pNow();
  if (!p || !$('#drawer')) return;
  if (refOpen) {
    refOpen = false;
  }
  const old = $('#entrySettings');
  if (old) old.remove();
  const triggers = ['normal', 'continue', 'impersonate', 'swipe', 'regenerate', 'quiet'];
  const pane = document.createElement('section');
  pane.id = 'entrySettings';
  pane.className = 'entry-settings';
  const en = entry(w.data, p.identifier, w.g);
  const baseRoles = [
    ['system', '系统'],
    ['user', '用户'],
    ['assistant', '助手'],
  ];
  if (p.role && !baseRoles.some((r) => r[0] === p.role)) baseRoles.push([p.role, '原值 · ' + p.role]);
  const label = (name, tip, control) =>
    '<label class="field"><span>' + name + (tip ? ' ' + helpTip(tip) : '') + '</span>' + control + '</label>';
  pane.innerHTML =
    '<div class="bar"><b>条目设置</b><i></i>' +
    '<input id="propWidth" type="range" min="300" max="760" aria-label="条目设置宽度" title="调整设置栏宽度">'+button('props', '×', 'plain') +
    '</div>' +
    '<div class="propScroll">' +
    field('pname', '正式标题', p.name)+helpTip('酒馆用它标识条目，默认不会把标题作为提示正文发送。需要模型读到的标题请写在正文里。')+
    '<div class="triggerState">'+(!en?'本组未使用':en.enabled?'本组已启用':'本组已禁用')+'</div>'+helpTip('酒馆按顺序、启用状态和触发条件组装请求。隐藏只改变列表显示，不会停发。')+
    (p.marker
      ? note('酒馆自动填充的占位符。可调整顺序和启用状态。')
      : label(
          '消息角色',
          '酒馆把正文交给聊天模型。系统表示指令，用户表示用户发言，助手表示模型先前的发言。这里设置消息身份，不会给真人发消息。',
          sel('role', baseRoles, p.role || 'system'),
        ) +
        label(
          '插入位置',
          '按顺序会把正文放在提示列表对应位置。插入聊天记录时，酒馆把正文放进本次发给模型的对话上下文，不会改写聊天记录。',
          sel(
            'where',
            [
              [0, '按条目顺序'],
              [1, '插入聊天记录'],
            ],
            p.injection_position ?? 0,
          ),
        ) +
        '<div id="depthFields" ' +
        (Number(p.injection_position) === 1 ? '' : 'hidden') +
        '>' +
        field('dep', '聊天深度（0 为末尾）', p.injection_depth ?? 4, 'number') +
        field('ord', '同深度顺序（数值较小先发送）', p.injection_order ?? 100, 'number') +
        '</div>' +
        helpTip('深度从最近的消息往前数，0 在末尾，1 在最后一条消息前。同深度按顺序值排列。')+
        box('forbid', '禁止角色卡覆盖', p.forbid_overrides)+helpTip('对主提示和越狱提示等可被角色卡替代的字段生效。勾选后酒馆保留预设内容，不采用卡内对应提示。普通自定义条目通常不受影响。')+
        '<h4>哪些操作带上正文？</h4>'+
        sel('triggerMode',[['all','全部生成操作'],['some','只在勾选的操作中发送']],p.injection_trigger?.length?'some':'all')+
        helpTip('仅对已启用的条目生效。选全部时没有额外限制。选指定操作时，未勾选的请求不会带上本条。')+
        '<div id="triggerList" '+(p.injection_trigger?.length?'':'hidden')+'>'+
        triggers.map((t,i)=>'<div class="triggerRow">'+box('t'+i,['普通回复','继续生成','代写用户','滑动换回复','重新生成','后台静默生成'][i],p.injection_trigger?.includes(t))+
          helpTip(['你发消息后，酒馆请模型生成下一条回复。','酒馆让模型接着上一条往下写。','酒馆请模型模拟用户写下一句。不会自动替你向别人发送。','你滑动请求新候选回复时带上，查看已有候选不生成。','你要求重写上一条回复时带上。','酒馆或扩展请求静默生成时带上。内容仍会交给模型，结果通常不显示在聊天区。'][i])+'</div>').join('')+
        '</div>')+
    label(
      '目录分组',
      '只在校墨目录显示和搜索，不改变发送顺序。',
      '<input id="pgroup" list="existingGroups" value="' +
        esc(w.groups[p.identifier] || '') +
        '"><datalist id="existingGroups">' +
        [...new Set(Object.values(w.groups))]
          .filter(Boolean)
          .map((v) => '<option value="' + esc(v) + '"></option>')
          .join('') +
        '</datalist>',
    ) +
    '<details><summary>高级 · 原始字段</summary><p>条目标识（ID）用于酒馆关联顺序和校墨匹配版本，请勿随意更改。</p><code>' +
    esc(p.identifier) +
    '</code>' +
    button('rawEntry', '编辑原始字段').replace(
      '<button',
      w.locks.includes(w.id) || p.marker ? '<button disabled' : '<button',
    ) +
    '</details></div>';
  $('#drawer').before(pane);
  const slider=$('#propWidth');
  slider.value=S.propWidth||430;
  const resizePane=()=>pane.style.setProperty('--setWidth',slider.value+'px');
  slider.oninput=resizePane; resizePane();
  pane.addEventListener('change', (e) => {
    const k = e.target.id;
    if (!k) return;
    try {
      const id = p.identifier;
      if(k==='propWidth'){S.propWidth=+slider.value;schedule();return}
      if(k==='pgroup'){
        w.groups[id] = V(k);
        sidebar();
        schedule();
        return;
      }
      transact('条目设置 · ' + p.name, () => {
        if (k === 'pname') p.name = V(k);
        if (k === 'role') p.role = V(k);
        if (k === 'where') p.injection_position = +V(k);
        if (k === 'dep' || k === 'ord') {
          const n = Number(V(k));
          if (V(k) === '' || !Number.isInteger(n) || (k === 'dep' && n < 0)) throw Error('请输入有效整数');
          p[k === 'dep' ? 'injection_depth' : 'injection_order'] = n;
        }
        if (k === 'forbid') p.forbid_overrides = C(k);
        if(k==='triggerMode'){
          const only=V(k)==='some';
          $('#triggerList').hidden=!only;
          if(only&&!triggers.some((t,i)=>C('t'+i)))$('#t0').checked=true;
          p.injection_trigger=only?triggers.filter((t,i)=>C('t'+i)):[];
        }
        if(/^t[0-5]$/.test(k)&&!triggers.some((t,i)=>C('t'+i))){
          e.target.checked=true;toast('至少选一项。需要停发时请禁用条目。');return
        }
        if (/^t[0-5]$/.test(k))
          p.injection_trigger = [
            ...triggers.filter((t, i) => C('t' + i)),
            ...(p.injection_trigger || []).filter((x) => !triggers.includes(x)),
          ];
      });
      if (k === 'where') $('#depthFields').hidden = Number(p.injection_position) !== 1;
      if (k === 'pname') {
        $('main .title h2').textContent = p.name;
        sidebar();
      }
      if (k === 'role') $('main .title small').textContent = roleLabel(p.role);
    } catch (e) {
      warn(e);
      render();
    }
  });
}
function resetPosition() {
  recent = null;
  lastRange = {};
  const st = state();
  st.scope = 'diff';
  st.idx = 0;
  st.goto = true;
  delete st.draft;
}
function resetReview(continuingPaste = false) {
  recent = null;
  if (continuingPaste) {
    // A new paste replaces only this entry, not decisions on previous entries.
    delete w.reviews[w.id];
  } else {
    w.reviews = {};
    delete w.pasteDrafts;
  }
  delete w.tempUndo;
  lastRange = {};
  inFocus = false;
}
// Reviews are local to a pair of drafts, order lists and mapped entries.
function ledger(d) {
  const key = JSON.stringify([d.key, w.g, d.g]);
  w.audit ??= {};
  return (w.audit[key] ??= { items: {}, overrides: {} });
}
function reviewState(d, left, right) {
  const items = ledger(d).items,
    k = JSON.stringify([left || null, right || null]);
  if (!items[k]) {
    const old = left && w.reviews?.[left];
    items[k] = old?.marks ? clone(old) : { idx: 0, marks: {}, manual: [] };
    if (old) delete w.reviews[left];
  }
  return items[k];
}
function state() {
  const d = doc(w.right.key);
  if (d) return reviewState(d, w.id, w.right.id);
  const k = w.id || '_';
  return (w.reviews[k] ??= { idx: 0, marks: {}, manual: [] });
}
function signatures(a, b, manual) {
  const changes = E.compare(a, b, S.filter, manual);
  const freq = new Map();
  for (const [i, h] of changes.entries()) {
    const key = fingerprint(h, a, b),
      n = freq.get(key) || 0;
    h.key = n ? key + '-' + n : key;
    freq.set(key, n + 1);
    h.index = i;
  }
  return changes;
}
// Count per entry, keeping structural decisions separate from text decisions.
const countMemo = new WeakMap();
// Retain a decision when a nearby edit only shifts its offsets. Never guess
// which identical phrase moved when an edit intersects the reviewed text.
function relocate(before, after) {
  let n = 0,
    end = before.length,
    last = after.length;
  if (before === after) return (a, b) => [a, b];
  while (n < end && n < last && before[n] === after[n]) n++;
  while (end > n && last > n && before[end - 1] === after[last - 1]) {
    end--;
    last--;
  }
  return (a, b) => (b <= n ? [a, b] : a >= end ? [a + last - end, b + last - end] : null);
}
function carryMarks(st, prev, a, b, hs) {
  if (!prev || (prev.a === a && prev.b === b) || !prev.hs.some((z) => st.marks[z.key])) return;
  const l = relocate(prev.a, a),
    r = relocate(prev.b, b);
  const now = new Map(hs.map((z) => [[z.type, z.a, z.x, z.b, z.y].join('|'), z.key]));
  for (const old of prev.hs) {
    const flag = st.marks[old.key];
    if (!flag) continue;
    const x = l(old.a, old.x),
      y = r(old.b, old.y);
    if (!x || !y) continue;
    const key = now.get([old.type, ...x, ...y].join('|'));
    if (key && !st.marks[key]) st.marks[key] = flag;
  }
}
function tally(d, r) {
  const st = reviewState(d, r.p?.identifier, r.q?.identifier);
  if (r.types.length) st.seen = true;
  const a = textOf(r.p),
    b = textOf(r.q);
  const opt = JSON.stringify([S.filter, st.manual]);
  let memo = countMemo.get(st);
  if (!memo || memo.a !== a || memo.b !== b || memo.opt !== opt) {
    const hs = r.types.includes('正文') ? signatures(a, b, st.manual) : [];
    carryMarks(st, memo, a, b, hs);
    memo = { a, b, opt, hs, keys: hs.map((h) => h.key) };
    countMemo.set(st, memo);
  }
  const keys = memo.keys,
    keep = keys.filter((k) => st.marks[k] === 'keep').length,
    later = keys.filter((k) => st.marks[k] === 'later').length;
  const structural = r.types.filter((t) => t !== '正文');
  const meta = (p) => p && { ...p, content: r.p && r.q ? undefined : p.content };
  const sig = structural.length
    ? JSON.stringify([
        structural,
        meta(r.p),
        meta(r.q),
        r.i,
        r.j,
        entry(w.data, r.p?.identifier, w.g)?.enabled,
        entry(d.data, r.q?.identifier, d.g)?.enabled,
      ])
    : '';
  const decision = !!sig && sig === st.accepted;
  const hidden = r.types.includes('正文') && !keys.length;
  const pending = keys.length - keep - later;
  const open = pending > 0 || (!!sig && !decision) || hidden;
  const settled = !r.types.length && !!st.seen;
  const parts = [];
  if (pending) parts.push('未审 ' + pending);
  if (later) parts.push('待复看 ' + later);
  if (keep) parts.push('已保留 ' + keep);
  if (hidden) parts.push('差异已过滤');
  if (sig) parts.push(decision ? '已保留条目差异' : structural.join('、') + '待审');
  if (settled) parts.push('✓ 已对齐');
  return {
    st,
    sig,
    decision,
    open,
    settled,
    later,
    keep,
    hidden,
    pending,
    kept: keep > 0 || decision,
    text: parts.join(' · ') || '相同',
  };
}
function auditedRows(d) {
  const rows = pairRows(d);
  for (const row of rows) row.progress = tally(d, row);
  return rows;
}
function reviewCounts(d) {
  const rows = auditedRows(d);
  const n = (k) => rows.filter((r) => r.progress[k]).length;
  return [
    ['round', '本轮', rows.filter((r) => r.progress.st.seen).length],
    ['pending', '未审', n('open')],
    ['again', '待复看', n('later')],
    ['kept', '已保留', n('kept')],
    ['settled', '已对齐', n('settled')],
  ];
}
function totals(d) {
  const counts = reviewCounts(d),
    remaining = pairRows(d).filter((r) => r.progress.open || r.progress.later).length;
  return (
    '<div class="audit" title="按条目统计。同一条可以有未审、待复看和已保留的不同内容。"><small>剩 ' +
    remaining +
    ' 条</small>' +
    counts
      .map(([key, name, n]) =>
        button(
          'auditFilter',
          name + ' ' + n,
          key === compareFilter ? 'soft' : 'plain',
          key,
          '查看' + name + '条目',
        ),
      )
      .join('') +
    '</div>'
  );
}
function matchRow(row) {
  return rightOnlyId ? row.q?.identifier === rightOnlyId : row.p?.identifier === w.id;
}
// Continue in original order, wrapping only on request. Never re-open the same
// entry as the "next" one. Deferred items form a second pass after open work.
function nextEntry(rows) {
  const i = rows.findIndex(matchRow);
  const candidates = i < 0 ? rows : rows.slice(i + 1).concat(rows.slice(0, i));
  return (
    candidates.find((r) => r.progress.open && r.types.includes('正文') && !r.progress.hidden) ||
    candidates.find((r) => r.progress.open && r.types.length) ||
    candidates.find((r) => r.progress.later && r.types.length)
  );
}
function nextAudit() {
  const d = doc(w.right.key);
  if (!d) return;
  const rows = auditedRows(d), next = nextEntry(rows);
  if (!next) {
    const current = rows.find(matchRow)?.progress;
    return toast(current?.open ? '只剩当前条目未审。' : current?.later ? '只剩本条的待复看内容。' : '本轮条目已全部核对。');
  }
  if (next.progress.hidden) toast('有差异被过滤，点「忽略格式与标点」中的「全部显示」核对。');
  if (compareFilter !== 'changed' && compareFilter !== 'all') compareFilter = 'changed';
  filter = '';
  choosePair(next.p?.identifier, next.q?.identifier, next.progress.open ? '' : 'later');
}
function entryNavigation(next, finished, current, skip = false) {
  if (!next) {
    if (!finished) return '';
    const label = current?.open ? '本条仍有待审项' : current?.later ? '本条有待复看' : '本轮已审完';
    return '<small class="review-end">' + label + '</small>';
  }
  const name = next.p?.name || next.q?.name || '未命名';
  const label = next.progress.open ? '下一待审条目' : '下一待复看条目';
  return button(finished ? 'next' : 'nextAudit', skip ? '暂跳' + label : label, finished ? 'primary' : 'soft', '', label + ' · ' + name + '（不改变当前条目的审稿状态）');
}
function decisionButton(r) {
  if (!r?.progress.sig) return '';
  return button(
    'confirmRow',
    r.progress.decision ? '取消保留条目差异' : '保留' + r.types.filter((t) => t !== '正文').join('、'),
    'soft',
    pairKey(r),
    '只标记这条的非正文差异，不改动任何预设',
  );
}
function decideRow(k) {
  const d = doc(w.right.key),
    r = auditedRows(d).find((x) => pairKey(x) === k);
  if (!r?.progress.sig) return;
  r.progress.st.accepted = r.progress.decision ? '' : r.progress.sig;
  schedule();
  render();
}
function refreshIndex() {
  if (tab !== 1 || compareOverview || !doc(w.right.key) || !$('#pairFilter')) return;
  const top = $('#list')?.scrollTop || 0;
  comparisonSidebar(top);
}
function filterAudit(k) {
  compareFilter = k;
  const d = doc(w.right.key);
  if (!d) return;
  if (compareOverview) {
    $('#pairFilter').value = k;
    $('.audit').outerHTML = totals(d);
    overviewList();
  } else comparisonSidebar();
}
function goKept() {
  const { hs, st } = view;
  for (let i = 1; i <= hs.length; i++) {
    const j = (i + st.idx - (pendingResult() ? 1 : 0)) % hs.length;
    if (st.marks[hs[j].key] === 'keep') return newIndex(j);
  }
  toast('点「保留」可标明故意留下的差异。');
}
// Keep inactive single-entry drafts apart from the preset and from each other.
// The active draft still uses w.right so existing sessions work as-is.
function parkPaste() {
  const id = w.right.forId;
  if (id && w.right.text != null) {
    w.pasteDrafts ??= {};
    w.pasteDrafts[id] = { right: w.right, undo: w.tempUndo };
  }
}
function restorePaste() {
  if (!w.right.forId || w.right.forId === w.id) return;
  const saved = w.pasteDrafts?.[w.id];
  if (!saved) return; // other() shows an empty right pane until the next paste.
  parkPaste();
  w.right = saved.right;
  w.tempUndo = saved.undo;
  delete w.pasteDrafts[w.id];
}
function autoMatch() {
  restorePaste();
  const d = doc(w.right.key);
  if (d) w.right.id = pairRows(d).find((row) => row.p?.identifier === w.id)?.q?.identifier || '';
  if (w.right.base) w.right.id = w.id;
}
function other() {
  const r = w.right,
    d = doc(r.key);
  if (r.forId && r.forId !== w.id) return { name: '请选择修改稿', s: '', missing: true };
  if (r.key && d) {
    const p = by(d.data, r.id);
    return { name: d.name + ' / ' + (p?.name || '未对应'), s: textOf(p), d, p, missing: !p };
  }
  if (r.base) {
    const p = by(w.base, r.id || w.id);
    return { name: '打开时 / ' + (p?.name || '未对应'), s: textOf(p), p, missing: !p };
  }
  return { name: r.name || '临时文字', s: r.text ?? '', missing: r.text == null };
}
function setRight(r) {
  selected.clear();
  multiMode = false;
  S.only = false;
  readSide = '';
  const continuingPaste = !!(r.forId && w.right.forId);
  if (continuingPaste && r.forId !== w.right.forId) parkPaste();
  if (r.forId && w.pasteDrafts) delete w.pasteDrafts[r.forId];
  w.right = r;
  compareOverview = false;
  rightOnlyId = '';
  pairCache = null;
  resetReview(continuingPaste);
  tab = 1;
  refOpen = false;
  onlyDiff = false;
  onlyUnused = false;
  showSide = false;
  render();
  schedule();
}
function selectCompare() {
  selected.clear();
  multiMode = false;
  finish();
  if (!doc(w.right.key) && w.right.text == null && !w.right.base && S.docs.some((d) => d !== w))
    return openComparison([...S.docs].reverse().find((d) => d !== w).key);
  tab = 1;
  compareOverview = false;
  rightOnlyId = '';
  lastRange = {};
  readSide = '';
  inFocus = false;
  refOpen = false;
  showSide = innerWidth > 850;
  render();
  if ($('.review-nav')) reviewPanel('sources', true);
  schedule();
}
function paste() {
  rememberRange();
  const snapRange = currentRange('a');
  const snapLen = snapRange ? Math.max(0, snapRange[1] - snapRange[0]) : 0;
  pop(
    '粘贴对比',
    '粘贴正文或预设 JSON '+helpTip('默认对比当前整条正文；如需只对比局部，可先在左侧拖选文字后再勾选下方「只比较左边选区」。') +
      area('clip', '', 12) +
      (snapLen > 0 ? box('clipPart', '只比较左边选区（已选 ' + snapLen + ' 字）', false) : '') +
      box('splitHeads', '按条目名 / 标记自动分段并匹配', false),
    () => {
      let s = V('clip');
      if (!s.trim()) throw Error('请先粘贴正文');
      if ((s.trim().startsWith('{') && !s.trim().startsWith('{{')) || /^```json/.test(s.trim())) {
        let d;
        try {
          d = E.parse(s);
        } catch (e) {
          if (s.includes('"prompts"')) throw e;
        }
        if (d?.prompts) {
          addRight(d, '粘贴的预设');
          return;
        }
        if (typeof d?.content === 'string') s = d.content;
      }
      if (C('splitHeads')) {
        dismiss();
        importNotebookCompare(s, '粘贴的分段稿');
        return;
      }
      const st = stripBriefingMeta(s);
      if (st.stripped) s = st.cleaned;
      let rg = C('clipPart') ? (currentRange('a') || snapRange) : null;
      if (rg && tab === 1 && view.part) rg = rg.map((x) => x + view.part.start);
      if (C('clipPart') && !rg) throw Error('请先在左侧选中文字');
      setRight({
        text: s,
        forId: w.id,
        name: '粘贴的文字',
        part: rg ? { id: w.id, start: rg[0], end: rg[1], source: textOf(pNow()) } : null,
      });
    },
    '开始对比',
    true,
  );
}
function normMatchKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/^#+\s*/, '')
    .replace(/^\d+[\s.、·\-]+/, '')
    .replace(/[\s\-_—·.,，。:：;；!！?？()（）【】\[\]{}<>《》"'“”‘’]/g, '');
}
const BRIEFING_BODY_LINE = /^(?:#{1,6}\s*)?(?:>\s*)?(?:\*\*|__)?正文(?:\*\*|__)?\s*[：:]?\s*$/;
const BRIEFING_GUIDE_LINE = /^(?:#{1,6}\s*)?(?:>\s*)?(?:\*\*|__)?编辑指引(?:\*\*|__)?(?:\s*[（(：:]|$)/;
function looksLikeBriefingEntry(chunk) {
  const lines = String(chunk || '').replace(/\r\n?/g, '\n').trim().split('\n');
  if (lines.length < 2) return false;
  let i = /^#{1,6}\s+/.test(lines[0].trim()) ? 1 : 0;
  while (i < lines.length && !lines[i].trim()) i++;
  if (i >= lines.length) return false;
  const first = lines[i].trim();
  if (BRIEFING_BODY_LINE.test(first)) return true;
  if (BRIEFING_GUIDE_LINE.test(first)) {
    for (let j = i + 1; j < lines.length; j++) {
      if (BRIEFING_BODY_LINE.test(lines[j].trim())) return true;
    }
  }
  return false;
}
function stripBriefingMeta(rawBody) {
  const txt = String(rawBody || '').replace(/\r\n?/g, '\n').trim();
  if (!txt) return { cleaned: '', stripped: false };
  const lines = txt.split('\n');
  let startIdx = 0;
  if (/^#{1,6}\s+/.test(lines[0].trim())) startIdx = 1;
  while (startIdx < lines.length && !lines[startIdx].trim()) startIdx++;
  if (startIdx >= lines.length) return { cleaned: txt, stripped: false };
  const firstBodyLine = lines[startIdx].trim();
  // Case 1: starts directly with standalone 「正文」 line
  if (BRIEFING_BODY_LINE.test(firstBodyLine)) {
    const after = lines.slice(startIdx + 1).join('\n').replace(/^\n+/, '').replace(/\n[-=—_*]{3,}\s*$/, '').trimEnd();
    return { cleaned: after, stripped: true };
  }
  // Case 2: starts with 「编辑指引（...）」 followed later by standalone 「正文」 line
  if (BRIEFING_GUIDE_LINE.test(firstBodyLine)) {
    for (let j = startIdx + 1; j < lines.length; j++) {
      if (BRIEFING_BODY_LINE.test(lines[j].trim())) {
        const after = lines.slice(j + 1).join('\n').replace(/^\n+/, '').replace(/\n[-=—_*]{3,}\s*$/, '').trimEnd();
        return { cleaned: after, stripped: true };
      }
    }
  }
  return { cleaned: txt, stripped: false };
}
function isBriefingCoverChunk(chunk) {
  const t = String(chunk || '').trim();
  if (/^##\s+给修改\s*AI\s*的总纲/.test(t)) return true;
  if (!/^#\s+.*·\s*外部编辑稿/.test(t)) return false;
  return /请依据本次修改任务处理正文/.test(t) || t.split('\n').length <= 6;
}
function parseNotebookSections(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [];
  const hasMd = /^#{1,6}\s+\S/m.test(text);
  const hasTag = /^(?:条目|标题|名称|ID|id)\s*[：:]\s*\S|^【[^】\n]{1,60}】\s*$|^\[[^\]\n]{1,60}\]\s*$/m.test(text);
  const hasRule = /^[-=—_*]{3,}\s*$/m.test(text);
  const isBriefingDoc = /^#{1,3}\s+\S/m.test(text) && (
    /^#\s+.*·\s*外部编辑稿/m.test(text) ||
    /^(?:#{1,6}\s*)?(?:>\s*)?(?:\*\*|__)?正文(?:\*\*|__)?\s*[：:]?\s*$/m.test(text) ||
    /^(?:#{1,6}\s*)?(?:>\s*)?(?:\*\*|__)?编辑指引(?:\*\*|__)?(?:\s*[（(：:]|$)/m.test(text)
  );
  let chunks = [];
  if (isBriefingDoc) {
    const rawChunks = text.split(/(?=^#{1,6}\s+\S)/m);
    for (const rc of rawChunks) {
      const t = rc.trim();
      if (!t) continue;
      if (isBriefingCoverChunk(t) || looksLikeBriefingEntry(t)) {
        chunks.push(t);
        continue;
      }
      const prev = chunks.length ? chunks[chunks.length - 1].trim() : '';
      const prevHasBody = prev && /^(?:#{1,6}\s*)?(?:>\s*)?(?:\*\*|__)?正文(?:\*\*|__)?\s*[：:]?\s*$/m.test(prev);
      if (prev && prevHasBody) {
        // Inside an entry's 「正文」: keep internal Markdown headings attached to that entry
        chunks[chunks.length - 1] = prev + '\n\n' + t;
      } else {
        chunks.push(t);
      }
    }
    chunks = chunks.map((c) => c.replace(/\n[-=—_*]{3,}\s*$/, '').trim()).filter(Boolean);
  } else if (hasRule && !hasMd) {
    chunks = text.split(/\n?^[-=—_*]{3,}\s*$\n?/m);
  } else if (hasTag) {
    chunks = text.split(/(?=^(?:(?:条目|标题|名称|ID|id)\s*[：:]\s*\S|【[^】\n]{1,60}】\s*$|\[[^\]\n]{1,60}\]\s*$))/m);
  } else if (hasMd) {
    const rawChunks = text.split(/(?=^#{1,6}\s+\S)/m);
    for (const rc of rawChunks) {
      const t = rc.trim();
      if (!t) continue;
      const prev = chunks.length ? chunks[chunks.length - 1].trim() : '';
      const prevLines = prev ? prev.split('\n') : [];
      if (prev && prevLines.length === 1 && !/^#{1,6}\s+/.test(prev)) {
        chunks[chunks.length - 1] = prev + '\n' + t;
      } else {
        chunks.push(t);
      }
    }
  } else {
    chunks = text.split(/\n{2,}/);
  }
  while (chunks.length > 1 && isBriefingCoverChunk(chunks[0])) {
    chunks.shift();
  }
  const sections = [];
  for (let i = 0; i < chunks.length; i++) {
    const rawChunk = chunks[i].trim();
    if (!rawChunk) continue;
    const lines = rawChunk.split('\n');
    const first = lines[0].trim();
    let title = '';
    let idHint = '';
    let body = rawChunk;
    const idLine = rawChunk.match(/^(?:ID|id|标识符|条目标记)\s*[：:]\s*([^\n]+)$/m);
    if (idLine) idHint = idLine[1].trim();
    if (/^#{1,6}\s+/.test(first)) {
      title = first.replace(/^#+\s*/, '').trim();
    } else if (/^(?:条目|标题|名称)\s*[：:]\s*/.test(first)) {
      title = first.replace(/^(?:条目|标题|名称)\s*[：:]\s*/, '').trim();
      body = lines.slice(1).join('\n').trim() || rawChunk;
    } else if (/^ID\s*[：:]\s*/i.test(first)) {
      title = first.replace(/^ID\s*[：:]\s*/i, '').trim();
      body = lines.slice(1).join('\n').trim() || rawChunk;
    } else if (/^【([^】]{1,60})】$/.test(first)) {
      title = first.slice(1, -1).trim();
      body = lines.slice(1).join('\n').trim() || rawChunk;
    } else if (/^\[([^\]]{1,60})\]$/.test(first)) {
      title = first.slice(1, -1).trim();
      body = lines.slice(1).join('\n').trim() || rawChunk;
    } else {
      const preview = first.replace(/^#+\s*/, '').slice(0, 18);
      title = '未匹配段 ' + (sections.length + 1) + (preview ? ' · ' + preview + (first.length > 18 ? '…' : '') : '');
    }
    if (!title) title = '分段 ' + (sections.length + 1);
    sections.push({ title, idHint, body, raw: rawChunk });
  }
  return sections;
}
function matchNotebookSection(sec, presetDoc, used) {
  const list = presetDoc?.data?.prompts || [];
  const aliases = book(presetDoc)?.aliases || {};
  const available = (p) => !used.has(p.identifier);
  if (sec.idHint) {
    const exactId = list.find((p) => p.identifier === sec.idHint && available(p));
    if (exactId) return { id: exactId.identifier, how: '标记精确匹配' };
  }
  const t = sec.title.trim();
  const tn = normMatchKey(t);
  const byExactId = list.find((p) => p.identifier === t && available(p));
  if (byExactId) return { id: byExactId.identifier, how: '标记匹配' };
  const byExactName = list.find(
    (p) => available(p) && (p.name?.trim() === t || (aliases[p.identifier] || '').trim() === t),
  );
  if (byExactName) return { id: byExactName.identifier, how: '名称精确匹配' };
  if (tn.length >= 2) {
    const byNorm = list.find((p) => {
      if (!available(p)) return false;
      const pn = normMatchKey(p.name);
      const an = normMatchKey(aliases[p.identifier]);
      const idn = normMatchKey(p.identifier);
      return (pn && pn === tn) || (an && an === tn) || (idn && idn === tn);
    });
    if (byNorm) return { id: byNorm.identifier, how: '名称近似匹配' };
    const byInc = list.find((p) => {
      if (!available(p)) return false;
      const pn = normMatchKey(p.name);
      const an = normMatchKey(aliases[p.identifier]);
      return (pn.length >= 2 && (tn.includes(pn) || pn.includes(tn))) ||
             (an.length >= 2 && (tn.includes(an) || an.includes(tn)));
    });
    if (byInc) return { id: byInc.identifier, how: '标题包含匹配' };
  }
  return { id: '', how: '' };
}
function importNotebookCompare(raw, fileName = '记事本修改稿') {
  const sections = parseNotebookSections(raw);
  if (!sections.length) throw Error('没有检测到可用的文字段落');
  const used = new Set();
  const items = sections.map((sec, idx) => {
    const m = matchNotebookSection(sec, w, used);
    if (m.id) used.add(m.id);
    const matched = m.id ? by(w.data, m.id) : null;
    const rawContent = matched && /^#{1,6}\s+/.test(sec.body) && !/^#{1,6}\s+/.test(textOf(matched))
      ? sec.body.replace(/^#{1,6}\s+[^\n]*\n?/, '').trim() || sec.body
      : sec.body;
    const stripped = stripBriefingMeta(sec.body);
    let cleanContent = stripped.stripped ? stripped.cleaned : rawContent;
    if (stripped.stripped && matched && /^#{1,6}\s+/.test(cleanContent) && !/^#{1,6}\s+/.test(textOf(matched))) {
      cleanContent = cleanContent.replace(/^#{1,6}\s+[^\n]*\n?/, '').trim() || cleanContent;
    }
    return {
      idx,
      name: sec.title,
      body: cleanContent,
      rawBody: rawContent,
      hadBriefing: stripped.stripped,
      targetId: m.id,
      how: m.how,
    };
  });
  const matchedCount = items.filter((x) => x.targetId).length;
  const briefingCount = items.filter((x) => x.hadBriefing).length;
  const entryOpts = [['', '不配对（作为新条目）'], ...ids(w)];
  const rowsHtml = items.map((it) => {
    const snippet = it.body.replace(/\s+/g, ' ').slice(0, 56) + (it.body.length > 56 ? '…' : '');
    const badge = it.targetId
      ? '<span class="nb-badge ok">✓ ' + esc(it.how) + '</span>'
      : '<span class="nb-badge pending">待匹配</span>';
    const metaTag = it.hadBriefing ? '<span class="nb-badge ok" title="已自动剥离编辑指引与正文标记">已去标注</span>' : '';
    return '<div class="nb-row' + (it.targetId ? ' matched' : '') + '">' +
      '<div class="nb-head"><input type="text" class="nb-name" data-i="' + it.idx + '" value="' + esc(it.name) + '" placeholder="段落名称">' + metaTag + badge + '</div>' +
      '<div class="nb-snippet" data-i="' + it.idx + '">' + esc(snippet) + '</div>' +
      '<select class="nb-target" data-i="' + it.idx + '">' +
        entryOpts.map(([id, label]) => '<option value="' + esc(id) + '"' + (id === it.targetId ? ' selected' : '') + '>' + esc(label) + '</option>').join('') +
      '</select></div>';
  }).join('');
  const stripOptHtml = briefingCount
    ? '<div style="margin:6px 0 8px">' + box('nbStripBriefing', '自动剥离外部编辑稿的「编辑指引」与「正文」标注（已识别 ' + briefingCount + ' 段，避免把标注当成正文差异）', true) + '</div>'
    : '';
  pop(
    '导入记事本对比 · ' + esc(fileName),
    '<div class="nb-summary">共 <b>' + items.length + '</b> 段 · 已自动匹配 <b>' + matchedCount + '</b> 段 · 待确认 <b>' + (items.length - matchedCount) + '</b> 段</div>' +
    stripOptHtml +
    '<div class="nb-list">' + rowsHtml + '</div>',
    () => {
      const stripOn = !$('#nbStripBriefing') || C('nbStripBriefing');
      const usedFinal = new Set();
      const rightData = clone(w.data);
      const orderArr = rightData.prompt_order?.[w.g]?.order;
      for (const it of items) {
        const nameEl = $('#layer .nb-name[data-i="' + it.idx + '"]');
        const selEl = $('#layer .nb-target[data-i="' + it.idx + '"]');
        const finalName = (nameEl?.value || it.name).trim() || ('分段 ' + (it.idx + 1));
        const pickId = selEl?.value || '';
        const target = pickId && !usedFinal.has(pickId) ? by(rightData, pickId) : null;
        const chosenBody = stripOn ? it.body : it.rawBody;
        if (target) {
          usedFinal.add(target.identifier);
          target.content = chosenBody;
        } else {
          const added = E.make(finalName, chosenBody);
          rightData.prompts.push(added);
          if (Array.isArray(orderArr)) orderArr.push({ identifier: added.identifier, enabled: true });
        }
      }
      addRight(rightData, fileName);
    },
    '开始对比',
    true,
  );
  const stripCb = $('#nbStripBriefing');
  if (stripCb) {
    stripCb.onchange = () => {
      const on = stripCb.checked;
      for (const it of items) {
        const el = $('#layer .nb-snippet[data-i="' + it.idx + '"]');
        if (!el) continue;
        const txt = on ? it.body : it.rawBody;
        el.textContent = txt.replace(/\s+/g, ' ').slice(0, 56) + (txt.length > 56 ? '…' : '');
      }
    };
  }
}
function addRight(data, name) {
  const d = create(data, name, false, false);
  openComparison(d.key);
}
function rangeFrom(el) {
  if (!el) return;
  if (el.tagName === 'TEXTAREA') {
    const n = (t) => lineEnd(el.value.slice(0, t), textOf(pNow())).length;
    return [n(el.selectionStart), n(el.selectionEnd)];
  }
  const sel = shadow.getSelection?.() || window.getSelection();
  if (!sel?.rangeCount) return;
  let r = sel.getRangeAt(0);
  if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return;
  const pos = (node, i) => {
    let t = document.createRange();
    t.selectNodeContents(el);
    t.setEnd(node, i);
    return t.toString().length;
  };
  if (['a', 'b'].includes(el.id)) {
    const get = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest('[data-from]');
    const start = get(r.startContainer),
      end = get(r.endContainer);
    if (!start || start !== end) return;
    const pos2 = (node, i) => {
      const t = document.createRange();
      t.selectNodeContents(start);
      t.setEnd(node, i);
      return t.toString().length;
    };
    return [
      +start.dataset.from + pos2(r.startContainer, r.startOffset),
      +start.dataset.from + pos2(r.endContainer, r.endOffset),
    ];
  }
  const offset = view.offsets?.[el.id] || 0;
  return [offset + pos(r.startContainer, r.startOffset), offset + pos(r.endContainer, r.endOffset)];
}
function rememberRange(forceSide = '') {
  if (!w || !$('#layer').hidden || (tab === 1 && (compareOverview || rightOnlyId))) return;
  const actEl = shadow.activeElement;
  for (const [side, id] of [
    ['a', tab === 0 ? 'editor' : 'a'],
    ['b', 'b'],
    ['ref', 'refbody'],
  ]) {
    const el = $('#' + id);
    if (!el) continue;
    const rg = rangeFrom(el);
    if (
      rg &&
      (rg[0] !== rg[1] ||
        side === forceSide ||
        el.tagName === 'TEXTAREA' ||
        actEl === el ||
        (actEl && el.contains(actEl)))
    )
      lastRange[side] = rg;
  }
}
function currentRange(side, allowCaret = false) {
  let r = lastRange[side];
  if (!r || (!allowCaret && r[0] === r[1])) return null;
  return [...r];
}
function fingerprint(h, a, b) {
  const s =
    h.type +
    '|' +
    (h.i ?? '') +
    '|' +
    (h.j ?? '') +
    '|' +
    a.slice(Math.max(0, h.a - 9), h.x + 9) +
    '|' +
    b.slice(Math.max(0, h.b - 9), h.y + 9);
  let x = 0;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return String(x >>> 0);
}
// Only the current comparison keeps a before/after preview. No extra draft
// or history entry, and no automatic selection of a different change.
let recent = null;
// A write leaves the result selected until an explicit navigation action.
function pendingResult() {
  return recent && !recent.ready;
}
function findFollowing(hs, st) {
  const r = recent;
  if (r.ready) return hs.findIndex(z => z.key === r.activeKey);
  const open = z => !st.marks[z.key];
  const [lo, hi] = r.pair.a;
  // Undo goes back to the affected difference, including a restored move.
  if (r.undo) {
    const restored = hs.findIndex(z => z.a <= hi && z.x >= lo && z.b <= r.pair.b[1] && z.y >= r.pair.b[0]);
    if (restored >= 0) return restored;
    return hs.findIndex(z => z.a <= hi && z.x >= lo);
  }
  // A manual edit may create its own new diff. Do not present it again as
  // the next replacement, or silently mark it as reviewed.
  const next = hs.findIndex(z => {
    if (!open(z) || z.a < r.cursor) return false;
    if (!r.manual) return true;
    const changed = r.edits[0].side;
    const [l, end] = r.pair[changed];
    const start = changed === 'a' ? z.a : z.b, stop = changed === 'a' ? z.x : z.y;
    return l === end ? start > l : start >= end && stop > l;
  });
  return next;
}
function nextVisible(i) {
  if (inFocus || i < 0) return false;
  let count = 0;
  for (const side of ['a','b']) {
    const pane = $('#' + side);
    if (!pane) continue;
    const bounds = pane.getBoundingClientRect();
    const visible = [...pane.querySelectorAll('[data-idx="' + i + '"]')].some(mark => {
      const rect = mark.getBoundingClientRect();
      return rect.top >= bounds.top + 2 && rect.top < bounds.bottom - 24 &&
        (rect.bottom <= bounds.bottom - 3 || rect.height > pane.clientHeight * 0.75);
    });
    if (!visible) return false;
    count++;
  }
  return count > 0;
}
function proceedReview() {
  const r = recent;
  if (!pendingResult() || r.next < 0 || !view.hs[r.next]) return;
  r.ready = true;
  r.activeKey = view.hs[r.next].key;
  if (nextVisible(r.next)) return selectMark(r.next, true);
  rememberScroll();
  view.st.idx = r.next;
  view.st.goto = true;
  review();
  schedule();
}
function shortPassage(text, l, r, value, before = 58) {
  const compact = s => esc(s.replace(/(?:\r?\n)+/g, ' ↵ '));
  const scale = Math.max(8, Math.floor((innerWidth - 460) / 15));
  before = Math.min(before, Math.max(4, Math.floor(scale * 0.45)));
  const limit = Math.max(8, Math.min(58, Math.floor(scale * 0.43)));
  const cut = value.length > limit ? value.slice(0,limit-5) + '…' + value.slice(-4) : value;
  return (l > before ? '…' : '') + compact(text.slice(Math.max(0, l-before), l)) +
    (cut ? '<strong>' + compact(cut) + '</strong>' : '<em title="此处已删去文字">│</em>') +
    compact(text.slice(r,r+36)) + (text.length > r+36 ? '…' : '');
}
function readback() {
  if (!recent) return '';
  const r = recent, edit = r.edits[0], side = edit.side;
  let [l, end] = r.pair[side], value = edit.to;
  if (r.moved && edit.from !== edit.to) {
    const span = changedSpan(edit.from, edit.to);
    end = l + span.stop;
    l += span.start;
    value = edit.to.slice(span.start, span.stop);
  }
  const label = r.moveNote || (r.undo ? '已撤销' : '刚改 · ' + (side === 'a' ? '原文' : '修改稿') + '第' + edit.line + '行');
  const tail = r.next < 0 && !r.undo ? (view.hs.some(h => !view.st.marks[h.key]) ? '后面已审完' : '本条正文已审完') : '';
  return '<div id="readback"><b>' + esc(label) + '</b><div class="read-context">' +
    shortPassage(r.after[side], l, end, value) + '</div>' +
    (tail ? '<small>' + tail + '</small>' : '') +
    button('inspectResult','改前改后','plain') +
    button('resultPosition',r.moved ? '新位置':'回看','plain') +
    (!r.undo ? button('undoResult','↶ 撤销','soft') : '') + '</div>';
}
function previewWrite(act) {
  const hint = $('#scopeInfo');
  if (!hint || writing || !view.h || !$('.review .actions')) return;
  const side = act === 'reverse' ? 'b' : 'a';
  const isMove = side === 'a' && view.h.type === '移动' && !['whole','selection'].includes(view.st.scope);
  try {
    const [l,r] = ranges();
    const src = side === 'a' ? view.b.slice(...r) : view.a.slice(...l);
    const [from,to] = side === 'a' ? l : r;
    let value = src, place = from, end = to;
    let label = side === 'a' ? '原文预览' : '修改稿预览';
    let text = view[side];
    if (isMove) {
      label = '移至第' + (view.h.j + 1) + '段';
      value = act === 'both' ? src : view.a.slice(...l);
      const [start,stop] = E.lineRange(text,from,to);
      text = splice(text,start,stop,'');
      place = end = view.h.to >= stop ? view.h.to-(stop-start) : view.h.to;
    } else if (view.h.type === '新增' || view.h.type === '删除') {
      if (!['whole','selection'].includes(view.st.scope)) {
        if (value && from === to) {
          const next = E.inject(text,from,value,side === 'a' ? view.b : view.a);
          place = next.indexOf(value,from);
          end = place + value.length;
          text = next;
        } else if (!value && from !== to) [place,end] = E.lineRange(text,from,to);
      }
    }
    hint.innerHTML = '<span class="read-context"><b>' + label + '　</b>' +
      shortPassage(text,place,end,value,75) + '</span>';
  } catch {}
}
// Hover preview disabled in v1.3.4 to prevent bottom-bar layout shift during rapid review.

function changedSpan(before, after) {
  let start = 0, end = before.length, stop = after.length;
  while (start < end && start < stop && before[start] === after[start]) ++start;
  while (end > start && stop > start && before[end-1] === after[stop-1]) {
    --end;
    --stop;
  }
  return { start, end, stop };
}
function keepResult(label, before = view, target = null) {
  const st = state(), part = w.right.part?.id === w.id ? w.right.part : null;
  const raw = textOf(pNow());
  const after = { a: part ? raw.slice(part.start, part.end) : raw, b: other().s };
  const edits = [];
  const pair = {};
  for (const side of ['a', 'b']) {
    const old = before[side], now = after[side];
    if (old === now) continue;
    const {start, end, stop} = changedSpan(old, now);
    let l = start, r = stop;
    let from = old.slice(start, end), to = now.slice(start, stop);
    if (target?.move && side === 'a') {
      const m = target.move, [p, q] = E.lineRange(old, m.a, m.x);
      const dest = m.to >= q ? m.to - (q - p) : m.to;
      from = old.slice(m.a, m.x);
      to = target.both ? target.value : from;
      const pos = now.indexOf(to, dest);
      if (pos >= 0) { l = pos; r = pos + to.length; }
    }
    pair[side] = [l, r];
    edits.push({side, from, to, line: now.slice(0,l).split('\n').length});
  }
  if (!edits.length) { rememberScroll(); return; }
  rememberScroll();
  const h = before.h;
  const manual = label === '手动修改' || label === '互换选区';
  const undo = label.startsWith('撤销') || label === '重做';
  const ref = target?.ranges || (h && [[h.a,h.x], [h.b,h.y]]);
  let restoredKey;
  if (label.startsWith('撤销') && recent?.st === st && recent.restore) {
    const prior = recent.restore;
    if (prior.a === after.a && prior.b === after.b) {
      restoredKey = prior.key;
      if (prior.ranges) {
        pair.a = prior.ranges[0];
        pair.b = prior.ranges[1];
      }
      for (const side of ['a','b']) {
        const pane = $('#'+side);
        if (pane && prior.scroll[side] != null) {
          st[scrollKey(side)] = prior.scroll[side];
        }
      }
    }
  }
  for (const [i,side] of ['a','b'].entries()) {
    if (pair[side]) continue;
    const pos = Math.min(after[side].length, pair[side === 'a' ? 'b' : 'a'][0]);
    pair[side] = ref?.[i] || [pos, pos];
  }
  recent = {
    st, label, edits, pair, after, undo, manual, ready:!!restoredKey, activeKey:restoredKey,
    restore: { a: before.a, b: before.b, key:h?.key, ranges: ref,
      scroll: {a: $('#a')?.scrollTop, b: $('#b')?.scrollTop} },
    cursor: target?.ranges?.[0][0] ?? (manual && edits[0].side === 'b' ? (h?.a ?? 0) : pair.a[0]),
    moved: !!target?.move,
    moveNote: target?.move ? '第' + (target.move.i + 1) + '段 → 第' + (target.move.j + 1) +
      '段 · ' + (target.both ? '位置和文字已更新' : '仅移动位置') : '',
  };
  if (!['sentence','paragraph'].includes(st.scope)) st.scope = 'diff';
  lastRange = {};
  delete st.goto;
  delete st.draft;
}
function inspectResult() {
  if (!recent) return;
  const text = (val, cls) => '<div class="result-text ' + cls + '">' + (val ? esc(val) : '<small>空位</small>') + '</div>';
  pop(recent.moveNote || recent.label, recent.edits.map(e =>
    '<h3>' + (e.side === 'a' ? '原文' : '修改稿') + ' · 第' + e.line + '行</h3><h4>改前</h4>' +
    text(e.from,'was') + '<h4>改后</h4>' + text(e.to,'now')).join(''), null, '', true);
}
function resultPosition() {
  if (!recent) return;
  if (recent.ready && !recent.undo) {
    // On an explicit look back the off-screen next action must not stay armed.
    recent.ready = false;
    rememberScroll();
    review();
    requestAnimationFrame(() => { if (pendingResult()) resultPosition(); });
    return;
  }
  for (const side of ['a','b']) {
    const pane = $('#' + side);
    if (!pane) continue;
    const pos = recent.pair[side][0];
    const block = fragments(side).find(el => pos >= +el.dataset.from && pos <= +el.dataset.from + el.textContent.length);
    if (!block) continue;
    const node = document.createRange();
    node.setStart(...nodePos(block, pos - Number(block.dataset.from)));
    node.collapse(true);
    const rect = node.getClientRects()[0] || block.getBoundingClientRect();
    pane.scrollTop += rect.top - pane.getBoundingClientRect().top - pane.clientHeight * 0.38;
  }
  rememberScroll();
  bindReviewScroll(view.st);
}
function jumpOptions(hs, st) {
  const list = hs.map((z, i) => [i, i + 1 + ' / ' + hs.length + ' · ' +
    (st.marks[z.key] === 'keep' ? '已保留' : st.marks[z.key] === 'later' ? '待复看' : changeCaption(z))]);
  if (pendingResult()) list.unshift(['', (recent.undo ? '已还原' : '刚刚修改') + ' · 未审 ' + hs.filter(z=>!st.marks[z.key]).length + ' 处']);
  return list.length ? list : [['', '无正文差异']];
}
function compute() {
  const raw = textOf(pNow()),
    r = other(),
    st = state(),
    part = w.right.part?.id === w.id ? w.right.part : null;
  if (part && part.source !== undefined && part.source !== raw) {
    w.right.part = null;
    delete st.draft;
    toast('原文已发生变化，选区对比已暂停。请重新选取。');
    w.right.invalid = true;
    return compute();
  }
  if (w.right.invalid) {
    r.missing = true;
    r.s = '';
    r.name = '请重新选择修改稿';
  }
  let a = part ? raw.slice(part.start, part.end) : raw,
    b = r.s;
  const hs = r.missing ? [] : signatures(a, b, st.manual);
  if (r.d) {
    const row = pairRows(r.d).find(matchRow);
    if (row) tally(r.d, row);
  }
  if (recent && (recent.st !== st || recent.after.a !== a || recent.after.b !== b)) recent = null;
  if (view.st === st && !r.d && view.hs) carryMarks(st, view, a, b, hs);
  if (recent) {
    recent.next = findFollowing(hs, st);
    if (S.autoNext !== false && !recent.undo && !recent.manual && !recent.ready && recent.next >= 0) {
      recent.ready = true;
      recent.activeKey = hs[recent.next].key;
      st.idx = recent.next;
      st.goto = true;
    } else if (recent.next >= 0) {
      st.idx = recent.next;
    } else {
      recent.ready = false;
      const idx = hs.findIndex(z => z.a >= recent.cursor);
      st.idx = idx < 0 ? 0 : idx;
    }
  }
  st.idx = Math.min(st.idx, Math.max(0, hs.length - 1));
  const h = pendingResult() ? null : hs[st.idx],
    key = h?.key || 'all';
  if (st.scope === 'selection' && !currentRange('a') && !currentRange('b')) st.scope = 'diff';
  view = { raw, a, b, r, st, part, hs, h, key, offsets: {} };
}
function marked(s, side, from = 0, to = s.length) {
  let out = '',
    pos = from,
    left = side === 'a';
  const ranges = view.hs
    .map((h) => ({ h, l: left ? h.a : h.b, r: left ? h.x : h.y }))
    .filter((v) => v.r >= from && v.l <= to)
    .sort((v, t) => v.l - t.l || (v.h.type === '移动' ? 1 : -1));
  const str = (l, r) => esc(s.slice(l, r)).replace(/\r/g, '&#13;');
  for (let { l, r, h } of ranges) {
    l = Math.max(from, l);
    r = Math.min(to, r);
    let act = h === view.h,
      move = h.type === '移动';
    if (move && h.also) {
      if (l >= pos) {
        out += str(pos, l);
        pos = l;
      }
      out +=
        '<span class="jump ' +
        (act ? 'active' : '') +
        '" data-idx="' +
        h.index +
        '" title="移动 ' +
        (h.i + 1) +
        ' → ' +
        (h.j + 1) +
        '"></span>';
      continue;
    }
    if (l < pos) continue;
    out += str(pos, l);
    out +=
      '<mark class="' +
      (left ? 'old ' : 'new ') +
      (act ? 'active ' : '') +
      (l === r ? 'zero ' : '') +
      (move ? 'moved ' : '') +
      (view.st.marks[h.key] ? 'done' : '') +
      '" data-idx="' +
      h.index +
      '" title="' +
      (move ? '移动 ' + (h.i + 1) + ' → ' + (h.j + 1) : h.type) +
      '">' +
      str(l, r) +
      '</mark>';
    pos = r;
  }
  return out + str(pos, to);
}
function chunk(side) {
  let { a, b, h } = view,
    s = side === 'a' ? a : b;
  const ce = lockedSide(side) ? '' : ' contenteditable="plaintext-only" spellcheck="false"';
  if (S.only && !inFocus) {
    if (!view.hs.length && !recent)
      return (
        '<div class="diff-empty">' + (view.r.missing ? '未匹配到对应条目' : '当前正文没有差异') + '</div>'
      );
    const groups = [];
    for (const change of view.hs) {
      const l = side === 'a' ? change.a : change.b,
        r = side === 'a' ? change.x : change.y;
      const bounds = E.blockRange(s, l, r, '段落');
      const same = groups.find((g) => g[0] === bounds[0] && g[1] === bounds[1]);
      if (same) same[2].push(change.index);
      else groups.push([bounds[0], bounds[1], [change.index]]);
    }
    if (pendingResult()) {
      const [l, r] = E.blockRange(s, ...recent.pair[side], '段落');
      if (!groups.some(g => g[0] <= l && g[1] >= r)) {
        const i = groups.findIndex(g => g[2][0] >= view.st.idx);
        groups.splice(i < 0 || (!view.st.idx && view.hs[0]?.a < recent.cursor) ? groups.length : i, 0, [l,r,[]]);
      }
    }
    return groups
      .map(
        ([l, r, indices]) =>
          '<section class="diff-fragment">' +
          (indices.length ? button('gotoDiff', '差异 ' + indices.map(i => i + 1).join('、'), 'fragment-title', indices[0])
            : button('inspectResult', '刚刚修改', 'fragment-title soft')) +
          '<div data-from="' +
          l +
          '"' + ce + '>' +
          (marked(s, side, l, r) || '<span class="empty-fragment" title="此侧为空"></span>') +
          '</div></section>',
      )
      .join('');
  }
  if ((!h && !pendingResult()) || !inFocus) return '<div data-from="0"' + ce + '>' + marked(s, side) + '</div>';
  let partial = pendingResult() ? recent.pair[side] : side === 'a' ? [h.a, h.x] : [h.b, h.y],
    r = E.blockRange(s, ...partial, inFocus ? '句子' : '段落');
  view.offsets[side] = r[0];
  return '<div data-from="' + r[0] + '"' + ce + '>' + marked(s, side, ...r) + '</div>';
}
// Restore both viewports independently. A jump can put corresponding passages
// at very different offsets. Keep that anchor when the user starts scrolling.
function scrollKey(side) {
  return side + (inFocus ? 'FocusScroll' : S.only ? 'OnlyScroll' : 'Scroll');
}
function rememberScroll() {
  if (!w || !view.st) return;
  for (const side of ['a', 'b']) {
    const el = $('#' + side);
    if (el) view.st[scrollKey(side)] = el.scrollTop;
  }
}
function bindReviewScroll(st) {
  const panes = { a: $('#a'), b: $('#b') };
  const expected = {}, anchor = {};
  const extent = el => Math.max(0, el.scrollHeight - el.clientHeight);
  const record = side => {
    const el = panes[side];
    expected[side] = st[scrollKey(side)] = el.scrollTop;
  };
  for (const [side, el] of Object.entries(panes)) {
    if (el) el.scrollTop = st[scrollKey(side)] || 0;
  }
  if (st.goto && !pendingResult()) locate();
  delete st.goto;
  for (const [side, el] of Object.entries(panes)) {
    if (!el) continue;
    record(side);
    anchor[side] = extent(el) ? el.scrollTop / extent(el) : 0;
    el.onscroll = () => {
      if (!el.isConnected || st !== view.st || el.scrollTop === expected[side]) return;
      record(side);
      const peer = side === 'a' ? 'b' : 'a', other = panes[peer];
      if (!S.sync || !other || !extent(el) || !extent(other)) return;
      const t = Math.max(0, Math.min(1, el.scrollTop / extent(el)));
      const x = anchor[side], y = anchor[peer];
      // Interpolate from the current pair to either endpoint. If one pane is
      // already at an edge, use proportional travel instead of a dead zone.
      let u = t;
      if (x > 0 && x < 1 && y > 0 && y < 1)
        u = t < x ? y * t / x : y + (1 - y) * (t - x) / (1 - x);
      other.scrollTop = u * extent(other);
      // Suppress only this exact mirrored event, never the next user frame.
      record(peer);
    };
  }
}
function align() {
  if (tab !== 1 || !view.hs || S.only || inFocus || !S.align) return;
  const a = $('#a'),
    b = $('#b');
  if (!a || !b) return;
  for (const el of [a, b]) el.querySelectorAll('.alignpad').forEach((e) => e.remove());
  const done = new Set();
  for (let h of view.hs) {
    if (h.type === '移动' || h.i == null || h.j == null || done.has(h.i) || done.size > 90) continue;
    done.add(h.i);
    const m = a.querySelector('[data-idx="' + h.index + '"]'),
      n = b.querySelector('[data-idx="' + h.index + '"]');
    if (!m || !n) continue;
    const diff = m.offsetTop - n.offsetTop;
    if (Math.abs(diff) < 10) continue;
    const el = diff < 0 ? m : n;
    let node = el;
    while (node.previousSibling && !node.previousSibling.textContent.includes('\n'))
      node = node.previousSibling;
    const prev = node.previousSibling;
    if (prev?.nodeType === 3 && prev.textContent.includes('\n'))
      node = prev.splitText(prev.textContent.lastIndexOf('\n') + 1);
    let gap = document.createElement('span');
    gap.className = 'alignpad';
    gap.style.height = Math.abs(diff) + 'px';
    node.before(gap);
  }
}
function locate() {
  for (const side of ['a', 'b']) {
    const pane = $('#' + side),
      m = pane?.querySelector('.active');
    if (!m) continue;
    pane.scrollTop +=
      m.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight * 0.38;
  }
}
function changeCaption(z) {
  return (
    (z.type === '移动' ? '移动 ' + (z.i + 1) + ' → ' + (z.j + 1) + (z.also ? ' · 同时改字' : '') : z.type) +
    (z.maybe ? ' · 待核对' : '') +
    (z.coarse ? ' · 整段' : '')
  );
}
// The detail view owns its panels. Leaving it restores the regular workspace.
function reviewPanel(panel, initial = false) {
  const nav = $('.review-nav');
  if (!nav) return;
  nav.dataset.panel = panel;
  for (const el of all('[data-act="reviewPanel"]')) {
    const on = el.dataset.k === panel;
    el.classList.toggle('soft', on);
    el.setAttribute('aria-expanded', String(on));
  }
  if (!initial && !inFocus && !S.only && S.align) requestAnimationFrame(align);
}
let paraPickMode = false;
let paraPick = { a: null, b: null };

function hideCmpFloat() {
  const fl = $('#cmpFloat');
  if (fl) {
    fl.hidden = true;
    fl.innerHTML = '';
  }
}

function getParagraphBounds(text, pos) {
  const s = String(text || '');
  const p = Math.max(0, Math.min(pos, s.length));
  let l = p, r = p;
  while (l > 0 && s[l - 1] !== '\n') l--;
  while (r < s.length && s[r] !== '\n') r++;
  const lineNo = s.slice(0, l).split('\n').length;
  return [l, r, lineNo];
}

function updateParaPickUI() {
  const hint = $('#scopeInfo');
  const revRoot = $('.review');
  if (revRoot) revRoot.classList.toggle('para-pick-on', paraPickMode);
  const pickBtn = $('.scope-pills [data-act="toggleParaPick"]');
  if (pickBtn) {
    pickBtn.classList.toggle('on', paraPickMode);
    pickBtn.classList.toggle('plain', !paraPickMode);
  }
  if (!paraPickMode) {
    if (globalThis.CSS?.highlights) CSS.highlights.delete('jiaomo-pick');
    return;
  }
  paintRanges([paraPick.a, paraPick.b], 'jiaomo-pick');
  if (!hint) return;
  const a = paraPick.a, b = paraPick.b;
  if (b && !a) {
    const txt = view.b.slice(b[0], b[1]).trim();
    const short = txt.length > 26 ? txt.slice(0, 26) + '…' : txt;
    hint.innerHTML =
      '<span><b>点段直换</b> · 已拿取修改稿第 ' + b[2] + ' 段「' + esc(short) + '」→ 现在<b>点左侧原文任意一段</b>即可直接替换！</span>' +
      button('appendPickToEnd', '＋ 追加到原文末尾', 'soft') +
      button('toggleParaPick', '退出点段直换', 'plain');
  } else if (a && !b) {
    const txt = view.a.slice(a[0], a[1]).trim();
    const short = txt.length > 26 ? txt.slice(0, 26) + '…' : txt;
    hint.innerHTML =
      '<span><b>点段直换</b> · 已选中原文第 ' + a[2] + ' 段「' + esc(short) + '」→ 现在<b>点右侧修改稿任意一段</b>即可换入！</span>' +
      button('toggleParaPick', '退出点段直换', 'plain');
  } else {
    hint.innerHTML =
      '<span><b>点段直换已开启</b>：不用拖选！先点右侧修改稿想要的一段，再点左侧原文想换掉的一段，点两下直接替换（支持 Ctrl+Z 撤销）。</span>' +
      button('toggleParaPick', '退出点段直换', 'plain');
  }
}

function handleParaPickClick(side, paneEl) {
  if (!paraPickMode || !paneEl) return false;
  const rg = rangeFrom(paneEl);
  if (!rg) return false;
  const text = side === 'a' ? view.a : view.b;
  const [l, r, lineNo] = getParagraphBounds(text, rg[0]);
  if (l === r && side === 'b') {
    toast('点到了空行，请点一段有文字的段落');
    return true;
  }
  paraPick[side] = [l, r, lineNo];
  if (paraPick.a && paraPick.b) {
    const [al, ar, aLine] = paraPick.a;
    const [bl, br, bLine] = paraPick.b;
    const val = view.b.slice(bl, br);
    const next = splice(view.a, al, ar, lineEnd(val, view.a));
    paraPickMode = false;
    paraPick = { a: null, b: null };
    hideCmpFloat();
    writeLeft(next, '点段直换 · 第' + bLine + '段 → 第' + aLine + '段', { ranges: [[al, ar], [bl, br]], value: val });
    toast('已将修改稿第 ' + bLine + ' 段替换到原文第 ' + aLine + ' 段（可 Ctrl+Z 撤销）');
    return true;
  }
  updateParaPickUI();
  return true;
}

function showCmpFloat(rect, html) {
  const fl = $('#cmpFloat');
  const host = $('.review');
  if (!fl || !host || !rect || !html) return hideCmpFloat();
  fl.innerHTML = html;
  fl.hidden = false;
  const hRect = host.getBoundingClientRect();
  const fw = fl.offsetWidth || 220;
  const fh = fl.offsetHeight || 36;
  let left = rect.left - hRect.left + rect.width / 2 - fw / 2;
  left = Math.max(8, Math.min(left, hRect.width - fw - 8));
  let top = rect.top - hRect.top - fh - 8;
  if (top < 6) top = rect.bottom - hRect.top + 8;
  fl.style.left = Math.round(left) + 'px';
  fl.style.top = Math.round(top) + 'px';
}

function showMarkFloat(markEl) {
  if (!markEl || paraPickMode) return hideCmpFloat();
  const rect = markEl.getBoundingClientRect();
  if (!rect.width && !rect.height) return hideCmpFloat();
  const h = view.h;
  if (!h) return hideCmpFloat();
  const kept = view.st.marks[h.key] === 'keep';
  const later = view.st.marks[h.key] === 'later';
  const useLbl = h.type === '新增' ? '✓ 补入' : h.type === '删除' ? '✓ 删去' : h.type === '移动' ? '✓ 移位' : '✓ 采纳';
  showCmpFloat(
    rect,
    button('floatUse', useLbl, 'primary', '', '直接用修改稿替换这一处') +
      button('floatKeep', kept ? '取消保留' : '✕ 保留', 'soft', '', '保留原文并跳过') +
      button('floatLater', later ? '取消稍后' : '⚑ 稍后', 'plain', '', '标为待复看') +
      button('floatEdit', '✎ 改原文', 'plain', '', '直接在这处原文里打字修改'),
  );
}

function showSelFloat(side, paneEl) {
  if (paraPickMode || !paneEl) return hideCmpFloat();
  const sel = shadow.getSelection?.() || window.getSelection();
  if (!sel || !sel.rangeCount) return hideCmpFloat();
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) return hideCmpFloat();
  const lSel = currentRange('a', false);
  const rSel = currentRange('b', false);
  const lPos = currentRange('a', true);
  if (rSel && lSel) {
    showCmpFloat(
      rect,
      button('floatUse', '✓ 替换所选原文', 'primary') +
        button('exchange', '⇄ 互换', 'soft') +
        button('clearRange', '取消', 'plain'),
    );
  } else if (rSel && lPos) {
    showCmpFloat(
      rect,
      button('floatUse', '✓ 插入到原文光标', 'primary') +
        button('clearRange', '取消', 'plain'),
    );
  } else if (side === 'b' && rSel) {
    showCmpFloat(
      rect,
      button('floatAppendRight', '→ 追加到原文末尾', 'primary') +
        button('copyRight', '复制', 'soft') +
        '<span class="fl-tip">或去左侧点/拖选替换位置</span>',
    );
  } else if (side === 'a' && lSel) {
    showCmpFloat(
      rect,
      button('floatDelLeft', '删去所选原文', 'soft') +
        button('copy', '复制', 'plain') +
        '<span class="fl-tip">或去右侧拖选要换入的字</span>',
    );
  } else {
    hideCmpFloat();
  }
}

function review() {
  noteObserver?.disconnect();
  endWriting(false);
  undock();
  if (!pNow()) {
    tab = 0;
    edit();
    return;
  }
  compute();
  let { a, b, raw, r, hs, h, st, part } = view;
  const d = doc(w.right.key);
  const notesCount=book(w).list.filter(a=>a.id===w.id).length;
  const rows = d ? auditedRows(d) : [];
  const pair = rows.find(matchRow);
  if (d) refreshIndex();
  const done = hs.filter((x) => st.marks[x.key]).length,
    later = hs.filter((x) => st.marks[x.key] === 'later').length;
  const finished = !!d && hs.length === done;
  const entryNav = d && !finished ? entryNavigation(nextEntry(rows), false, pair?.progress, true) : '';
  const prevPanel = $('.review-nav')?.dataset.panel || '';
  const panel = prevPanel === 'menu' ? '' : prevPanel || (r.missing && !d ? 'sources' : '');
  const toggle = (key, label, tip) => button('reviewPanel', label, 'plain', key, tip);
  const warning = part ? '已限定选区' : pair?.how === '相似正文' ? '相似配对 · ' + Math.round(pair.score * 100) + '%（请核对）' : '';
  const pane = (
    side,
    name,
    desc,
  ) => `<div class="pane pane-${side}"><div class="bar">${button('exitClean', '退出净屏', 'soft', '', '退出净屏（Esc）')}<b class="pane-badge ${side}">${name}</b><small title="${esc(desc)}">${esc(desc)}</small><i></i>${side === 'a' ? sel('leftEntry', ids(w), w.id) : d ? sel('rightEntry', [['', w.right.id ? '恢复自动匹配' : '未匹配，请选择'], ...ids(d)], w.right.id || '') : ''}${lockedSide(side) ? '<small class="read-lock">🔒 只读</small>' : ''}${side === 'b' ? button('undoRight', '↶', 'plain', '', '撤销修改稿操作') : button('undo', '↶', 'plain', '', '撤销原文操作（Ctrl+Z）')}${side === 'b' && d && w.right.id ? button('unmatchRight', '× 解除此条', 'plain', '', '仅取消当前这一条的配对（不影响整份修改稿）') : side === 'b' && !d && w.right.text != null ? button('clearRight', '× 关闭粘贴稿', 'plain', '', '关闭并清空当前粘贴的临时文字') : ''}${button('expand', readSide ? '双栏' : '放大', 'plain', side)}</div>
 <div class="difftext" tabindex="0" id="${side}">${chunk(side)}</div></div>`;
  if (!d && r.missing) {
    $('main').innerHTML =
      `<div class="cmp-empty">
        <div class="cmp-empty-card">
          <h2>对比</h2>
          <p class="cmp-empty-sub">选择另一份预设，或直接粘贴 AI 修改稿开始对比。</p>
          <div class="cmp-empty-fields">
            <label>原预设 ${sel('cmpLeft', [...options(), ...comparisonChoices().filter(([k]) => k.startsWith('saved:'))], w.key)}</label>
            <label>修改稿 ${sel('cmpDoc', comparisonChoices(), '')}</label>
          </div>
          <textarea id="cmpQuickPaste" class="cmp-quick-paste" rows="4" placeholder="直接在这里 Ctrl+V / 长按粘贴修改稿、记事本或预设 JSON…"></textarea>
          <div class="cmp-empty-actions">
            ${button('quickPasteGo', '开始对比', 'primary')}
            ${button('rightFile', '导入 JSON / 记事本')}
            ${button('base', '和打开时对比')}
          </div>
        </div>
      </div>`;
    const qp = $('#cmpQuickPaste');
    if (qp) {
      qp.addEventListener('keydown', (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
          ev.preventDefault();
          act('quickPasteGo', '', ev).catch(warn);
        }
      });
    }
    return;
  }
  const autoOn = S.autoNext !== false;
  $('main').innerHTML =
    `<div class="review-nav">
 <div class="nav-grp" aria-label="对比来源">
 ${button('side', '目录', 'plain', '', '显示或收起条目目录')}
 ${toggle('sources', d ? '换对比稿' : '换对比稿', '选择预设、导入 JSON/TXT、粘贴文字或和打开时对比')}
 ${button('rightFile', '导入', 'plain', '', '直接导入 .txt / .md 记事本或预设 .json')}
 ${!d ? button('paste', '粘贴新稿', 'soft', '', '粘贴新的 AI 修改稿进行对比') : ''}
 </div>
 <span class="nav-sep"></span>
 <div class="nav-grp" aria-label="显示方式">
 <div class="seg-group" role="group" aria-label="视图模式">${button('fullMode', '全文', !S.only && !inFocus ? 'on' : 'plain')}${button('only', '仅差异', S.only ? 'on' : 'plain', '', '只看有改动的段落')}${button('focus', '专注', inFocus ? 'on' : 'plain', '', '只看当前差异附近')}</div>
 ${sel(
   'mode',
   [
     ['para', '逐段'],
     ['sentence', '逐句'],
     ['word', '逐词'],
     ['char', '逐字'],
   ],
   S.filter.mode,
 )}
 ${toggle('tools', '显示工具' + (notesCount ? ' · 批注' + notesCount : ''), '同步滚动、对齐段落、忽略标点空格、查阅、净屏、字号等')}
 </div>
 <i></i>
 <div class="nav-grp" aria-label="条目进度">
 ${warning ? '<b class="review-warning">' + esc(warning) + '</b>' : ''}${decisionButton(pair)}
 ${button('toggleAutoNext', autoOn ? '连审 ✓' : '连审', autoOn ? 'soft' : 'plain', '', '开启后，采纳差异自动跳到下一处未审差异')}
 ${entryNav}
 </div></div>
 ${cmpToolbar()}<div class="review-options">${extraLine(notesCount)}</div>
 <div class="body"><div class="col review ${inFocus ? 'focus' : ''}${paraPickMode ? ' para-pick-on' : ''}"><div id="cmpFloat" class="cmp-float" hidden></div><div class="panes ${inFocus ? 'vertical' : ''}">
 ${readSide === 'b' ? '' : pane('a', '原文', w.name)}${readSide === 'a' ? '' : pane('b', '修改稿', d && r.p ? d.name : r.name)}
 </div>
 ${reviewBar(h, hs, st, done, later)}</div><div id="drawer" hidden></div></div>`;
  reviewPanel(panel, true);
  updateScope();
  updateParaPickUI();
  if (canUnswap()) $('.actions').insertAdjacentHTML('afterbegin', button('undoExchange', '撤销互换', 'soft'));
  if (refOpen) drawer();
  const currentPanes = $('.review .panes');
  requestAnimationFrame(() => {
    if (!currentPanes?.isConnected || tab !== 1 || compareOverview || rightOnlyId || st !== view.st) return;
    align();
    bindReviewScroll(st);
  });
}
function newIndex(i) {
  endWriting(false);
  recent = null;
  const st = state();
  rememberScroll();
  st.idx = i;
  if (st.scope === 'selection') st.scope = 'diff';
  st.goto = true;
  delete st.draft;
  lastRange = {};
  review();
  schedule();
}
// A single pasted text cannot stand in for a second preset. Only navigate to
// a known difference if the destination has its own draft; otherwise offer
// the next original and wait for the user to supply its text.
const pasteMemo = new WeakMap();
function pasteDestination(later) {
  if (view.r.missing) return { label: '粘贴修改稿', paste: true };
  const end = { label: later ? '本条有待复看' : view.part ? '选区已审完' : '本条已审完' };
  if (!w.right.forId) return end;
  const list = sorted(w.data, w.g);
  const start = list.findIndex(p => p.identifier === w.id);
  let blank, deferred, missing = false;
  for (let i = 1; i < list.length; i++) {
    const p = list[(start + i) % list.length], id = p.identifier;
    if (p.marker) continue;
    const draft = w.pasteDrafts?.[id]?.right;
    if (!draft) {
      missing = true;
      if (!blank && start + i < list.length && textOf(p).trim())
        blank = { id, label: '下一条·粘贴', tip: '切换到「' + p.name + '」，等待粘贴该条的修改稿' };
      continue;
    }
    const raw = textOf(p), part = draft.part;
    if (draft.invalid || (part && part.source !== undefined && part.source !== raw))
      return { id, label: '重新核对选区', tip: p.name };
    const st = w.reviews[id], marks = st?.marks || {};
    const a = part ? raw.slice(part.start, part.end) : raw;
    const opt = JSON.stringify([S.filter, st?.manual]);
    let memo = pasteMemo.get(draft);
    if (!memo || memo.a !== a || memo.b !== draft.text || memo.opt !== opt) {
      const keys = signatures(a, draft.text, st?.manual || []).map(h => h.key);
      memo = { a, b: draft.text, opt, keys };
      pasteMemo.set(draft, memo);
    }
    const idx = memo.keys.findIndex(k => !marks[k]);
    if (idx >= 0) return { id, idx, label: '下一待审条目', tip: p.name };
    const revisit = memo.keys.findIndex(k => marks[k] === 'later');
    if (revisit >= 0 && !deferred) deferred = { id, idx: revisit, label: '下一待复看条目', tip: p.name };
  }
  if (deferred || blank) return deferred || blank;
  return missing || later || view.part ? end : { label: '全部审完' };
}
function advancePaste() {
  const target = pasteDestination(view.hs.some(h => view.st.marks[h.key] === 'later'));
  if (target.paste) return paste();
  if (!target.id) return toast(target.label);
  notePage();
  if (target.idx != null) {
    const st = w.reviews[target.id] ??= { marks: {}, manual: [] };
    st.idx = target.idx;
    st.goto = true;
  }
  if (target.idx == null) S.only = false; // Show the original while waiting for text.
  selectEntry(target.id);
  if (view.r.missing) toast('已切换到「' + pNow().name + '」。请粘贴这一条的修改稿。');
}
function step(delta, unseen = false) {
  const { st, hs } = view;
  if (delta > 0 && !hs.some(z => !st.marks[z.key])) {
    if (unseen) return toast('本条没有未审差异。');
    if (!view.r.d) return advancePaste();
    notePage();
    return nextAudit();
  }
  if (!hs.length) return;
  if (pendingResult() && recent.next >= 0 && delta > 0) return proceedReview();
  for (let i = 1; i <= hs.length; i++) {
    const j = (st.idx + delta * i + hs.length - (pendingResult() && delta > 0 ? 1 : 0)) % hs.length;
    if (delta < 0 || !st.marks[hs[j].key]) return newIndex(j);
  }
  toast('已审完。点「待复看」回到已标记的差异。');
  review();
  schedule();
}
function ranges(scope = state().scope || 'diff') {
  const { h, a, b } = view;
  if (scope === 'whole')
    return [
      [0, a.length],
      [0, b.length],
    ];
  if (scope === 'selection') {
    const lSel = currentRange('a', false),
      rSel = currentRange('b', false),
      lPos = currentRange('a', true),
      rPos = currentRange('b', true);
    if (lSel && rSel) return [lSel, rSel];
    if (rSel && lPos) return [lPos, rSel];
    if (lSel && rPos) return [lSel, rPos];
    throw Error(
      rSel
        ? '已选修改稿 → 请在左侧原文【拖选要换掉的文字】或【点一下要插入的位置】'
        : lSel
          ? '已选原文 → 请在右侧修改稿【拖选要拿来替换的文字】或【点一下位置】'
          : '自由选区模式：在修改稿拖选想要的内容，再到原文拖选要换掉的字（或点一下要插入的位置），即可直接替换/插入。',
    );
  }
  if (!h) throw Error('没有可替换的差异，请选中范围。');
  if (scope === 'diff' || h.type === '新增' || h.type === '删除' || h.type === '移动')
    return [
      [h.a, h.x],
      [h.b, h.y],
    ];
  return [
    E.blockRange(a, h.a, h.x, scope === 'sentence' ? '句子' : '段'),
    E.blockRange(b, h.b, h.y, scope === 'sentence' ? '句子' : '段'),
  ];
}

let writing = null,
  ignoreOpen = false,
  swapRecord = null;
const ignoreNames = { space: '空格', breaks: '换行', punct: '标点', width: '全角半角', lower: '英文大小写' };
function lockedSide(side) {
  if (side === 'a') return w.locks.includes(w.id) || pNow()?.marker;
  const { d, p, missing } = view.r;
  return missing || p?.marker || (d && (d.locks.includes(p?.identifier) || p === pNow()));
}
function reviewTools() {
  const n = Object.keys(ignoreNames).filter((k) => S.filter[k]).length;
  return (
    button(
      'filters',
      n ? '忽略 ' + n + ' 类差异' : '忽略格式与标点…',
      'plain',
      '',
      '设置哪些差异不标记，不修改正文',
    ) +
    button(
      'align',
      S.align ? '对齐对应段落 ✓' : '对齐对应段落',
      'plain',
      '',
      '点击切换。自动补空白对齐两边的对应段落，不改变实际排版',
    )
  );
}
function extraLine(notesCount = 0) {
  const b = (a, label, tip = '') => button(a, label, 'plain', '', tip);
  return (
    '<div class="line-tools">' +
    button('sync', S.sync ? '同步滚动 ✓' : '独立滚动', 'plain', '', '双栏同步滚动') +
    reviewTools() +
    b('clean', '净屏', '只显示对比栏，按 Esc 退出') +
    b('ref', '查阅', '查阅其他预设条目') +
    (notesCount ? button('readNotes', '批注 ' + notesCount, 'plain') : '') +
    b('paste', '粘贴新稿', '粘贴一段新文字作为修改稿') +
    b('fontDown', 'A−', '减小字号') + b('fontUp', 'A＋', '增大字号') +
    b('swap', '左右换位', '交换查看方向，不互换正文') +
    b('manual', '指定对应段落') +
    b('unpair', '恢复自动配对') +
    b('readBase', '查看最初原文') +
    b('insertSelect', '转移原文选段') +
    b('savePiece', '收藏原文选段') +
    b('copy', '复制原文或选段') +
    b('fastFormat', '原文一键排版', '使用上次的排版选项，可撤销') +
    b('pure', '只读原文') +
    '</div>' +
    '<div class="line-tools" ' +
    (ignoreOpen ? '' : 'hidden') +
    '><small>勾选后不标记这些差异，正文照常保留</small>' +
    Object.entries(ignoreNames)
      .map(([k, name]) => box('ignore_' + k, name, S.filter[k]))
      .join('') +
    b('resetFilter', '全部显示') +
    '</div>'
  );
}
let moreActionsOpen = false;
function reviewBar(h, hs, st, done, later) {
  const d = view.r.d;
  const scope = st.scope || 'diff';
  const kept = done - later;
  const todo = hs.length - done;
  let next;
  if (todo > 0) {
    next = button('next', '下一处 ↓', pendingResult() && recent.next >= 0 ? 'primary' : 'plain', '', '下一处未审差异（J 或 Alt+↓）');
  } else if (d) {
    const rows = auditedRows(d);
    next = entryNavigation(nextEntry(rows), true, rows.find(matchRow)?.progress);
  } else {
    const target = pasteDestination(later);
    next = target.id || target.paste
      ? button('next', target.label, 'primary', '', target.tip || target.label)
      : '<small class="review-end" role="status">' + target.label + '</small>';
  }
  const scopePills = [
    ['diff', '本处'],
    ['sentence', '本句'],
    ['paragraph', '本段'],
    ['whole', view.part ? '选区' : '整条'],
    ['selection', '自由选区'],
  ].map(([k, lbl]) => button('setScope', lbl, !paraPickMode && scope === k ? 'on' : 'plain', k, k === 'selection' ? '不按自动差异走：自由拖选任意文字并替换或插入到指定位置' : '切换操作范围：' + lbl)).join('') +
    button('toggleParaPick', '点段直换', paraPickMode ? 'on' : 'plain', '', '不用拖选！先点修改稿一段，再点原文一段，点两下直接替换');
  return (
    readback() +
    '<div id="scopeInfo" aria-live="polite"></div>' +
    '<div id="reviewMore" class="more-pop"' + (moreActionsOpen ? '' : ' hidden') + '>' +
      button('reverse', '原文 → 修改稿', 'plain', '', '用左侧原文覆盖右侧修改稿') +
      button('exchange', '⇄ 互换选区', 'plain', '', '左右各拖选一段后同时对调') +
      (h?.type === '移动' && h.also ? button('both', '位置和文字都用修改稿', 'plain') : '') +
      '<span class="shortcut-tip">快捷键：<b>A</b> 采纳 · <b>X</b> 保留 · <b>F</b> 稍后 · <b>E</b> 微调 · <b>J/K</b> 切换 · <b>Ctrl+Z</b> 撤销</span>' +
    '</div>' +
    '<div class="bar actions">' +
    '<div class="progress-chips">' +
      (hs.length ?
        button('nextTodo', '未审 ' + todo, todo ? 'soft' : 'plain', '', '跳到下一处未审差异') +
        sel('diffJump', jumpOptions(hs, st), pendingResult() ? '' : st.idx) +
        (todo > 0
          ? button('markAllDone', '✓ 一键审完本条', 'soft', '', '把本条剩余未审差异全部标为已审（不改正文），自由改完后一键收尾')
          : button('resetAllMarks', '重标未审', 'plain', '', '清空本条已审标记，重新逐处核对差异')) +
        (later ? button('revisit', '待复看 ' + later, 'soft', '', '循环查看标记待复看的差异') : '') +
        (kept ? button('jumpKeep', '已保留 ' + kept, 'plain', '', '逐处查看有意保留的原文') : '')
      : '<small class="review-end">无差异</small>') +
    '</div>' +
    '<i></i>' +
    '<div class="review-jump">' +
      button('prev', '↑', 'plain', '', '上一处差异（K 或 Alt+↑）') +
      '<input type="hidden" id="scope" value="' + esc(scope) + '">' +
      '<div class="seg-group scope-pills" role="group" aria-label="操作范围">' + scopePills + '</div>' +
      '<div class="review-advance">' +
        button('use', '✓ 采纳', 'primary', '', '采用修改稿写入原文（快捷键 A）') +
        (h ? button('keep', st.marks[h.key] === 'keep' ? '取消保留' : '✕ 保留', 'soft', '', '保留原文并跳过（快捷键 X）') : '') +
        (h ? button('later', st.marks[h.key] === 'later' ? '取消稍后' : '⚑', 'plain', '', '标记待复看（快捷键 F）') : '') +
        '<span class="review-next">' + next + '</span>' +
      '</div>' +
      button('toggleMore', '更多 ▾', moreActionsOpen ? 'soft' : 'plain', '', '反向写入、互换选区与快捷键说明') +
    '</div></div>'
  );
}
function fragments(side) {
  return all('#' + side + ' [data-from]');
}
function nodePos(container, index) {
  const walk = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = walk.nextNode())) {
    if (index <= t.length) return [t, index];
    index -= t.length;
  }
  return [container, container.childNodes.length];
}
function paintResult() {
  const r = recent;
  const pair = r && !r.undo && !writing ? ['a','b'].map(side =>
    r.edits.some(e => e.side === side) ? r.pair[side] : null) : null;
  paintRanges(pair, 'jiaomo-result');
}
function paintRanges(pair, name = 'jiaomo-range') {
  if (!globalThis.CSS?.highlights || !globalThis.Highlight) return;
  const ranges = [];
  for (const [side, rg] of [
    ['a', pair?.[0]],
    ['b', pair?.[1]],
  ]) {
    if (!rg) continue;
    for (const el of fragments(side)) {
      const offset = +el.dataset.from,
        l = Math.max(0, rg[0] - offset),
        r = Math.min(el.textContent.length, rg[1] - offset);
      if (l >= r) continue;
      const t = new Range();
      t.setStart(...nodePos(el, l));
      t.setEnd(...nodePos(el, r));
      ranges.push(t);
    }
  }
  if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
  else CSS.highlights.delete(name);
}
function showRange(side, [l, r]) {
  const s = view[side],
    part = s.slice(l, r),
    num = s.slice(0, l).split('\n').length;
  const preview = part.replaceAll('\r', '').replaceAll('\n', '↵').replaceAll(' ', '·');
  let body = '';
  if (part) {
    body = '「' + esc(preview.slice(0, 36)) + (preview.length > 36 ? '…' : '') + '」 ' + [...part].length + ' 字';
  } else {
    const pre = s.slice(Math.max(0, l - 6), l).replaceAll('\r', '').replaceAll('\n', '↵');
    const post = s.slice(l, Math.min(s.length, l + 6)).replaceAll('\r', '').replaceAll('\n', '↵');
    body = '光标处「' + esc(pre) + '│' + esc(post) + '」';
  }
  return (
    '<span title="' +
    esc(part.slice(0, 900)) +
    '"><b>' +
    (side === 'a' ? '原文' : '修改稿') +
    ' · 第' +
    num +
    '行</b> ' +
    body +
    '</span>'
  );
}
function updateScope() {
  const hint = $('#scopeInfo');
  if (!hint) return;
  if (paraPickMode) {
    updateParaPickUI();
    return;
  }
  paintResult();
  const btn = (a) => $('.review .actions [data-act="' + a + '"]') || $('#reviewMore [data-act="' + a + '"]') || $('[data-act="' + a + '"]'),
    useBtn = btn('use'),
    rev = btn('reverse'),
    ex = btn('exchange');
  const scope = state().scope || 'diff',
    h = view.h;
  if ($('#scope')) $('#scope').value = scope;
  for (const p of all('.scope-pills [data-act="setScope"]')) {
    const on = p.dataset.k === scope;
    p.classList.toggle('on', on);
    p.classList.toggle('plain', !on);
  }
  const label = { diff: '本处', sentence: '本句', paragraph: '本段', selection: '选区', whole: '整条' }[
    scope
  ];
  if (h && btn('keep')) {
    btn('keep').textContent = state().marks[h.key] === 'keep' ? '取消保留' : (scope === 'diff' ? '✕ 保留' : '✕ 保留' + label);
    if (btn('later')) {
      btn('later').classList.toggle('soft', state().marks[h.key] === 'later');
      btn('later').classList.toggle('plain', state().marks[h.key] !== 'later');
    }
  }
  for (const a of ['fastFormat', 'insertSelect']) if (btn(a)) btn(a).disabled = !!lockedSide('a');
  const undoLeft = $('.review [data-act="undo"]');
  if (undoLeft) undoLeft.disabled = !(w.undo?.length || (writing?.side === 'a' && writing.dirty));
  if (btn('undoRight'))
    btn('undoRight').disabled =
      !!lockedSide('b') || !(view.r.d ? view.r.d.undo?.length || (writing?.side === 'b' && writing.dirty) : w.tempUndo);
  if (btn('swap')) btn('swap').disabled = !view.r.d || !view.r.p || !!view.part;

  const move = h?.type === '移动' && !['selection', 'whole'].includes(scope);
  let useText = move ? '✓ 移位' : '✓ 采纳';
  if (useBtn) {
    useBtn.textContent = useText;
    useBtn.title = move ? '把原文段落移到修改稿对应位置（快捷键 A）' : '用右侧修改稿替换左侧框内文字（快捷键 A）';
  }
  if (rev) {
    rev.textContent = '原文 → 修改稿';
    rev.title = '用左侧原文替换右侧框内文字';
  }
  if (ex) ex.hidden = scope !== 'selection';
  const both = btn('both');
  if (both) {
    both.hidden = !move;
    both.disabled = !!lockedSide('a');
  }
  if (pendingResult() && !h && !['selection','whole'].includes(scope)) {
    hint.innerHTML = '<span>' + (recent.next < 0 ? (view.hs.some(z => !view.st.marks[z.key]) ? '本条还有未审差异，点「未审」回看。' : ($('.review-next button') ? '正文已核对，点右下角按钮继续下一条。' : '没有下一处未审差异。')) : '下一处 · '+esc(changeCaption(view.hs[recent.next]))+'　'+(recent.undo ? '点「下一处」返回。' : '点「下一处」可直接前往。')) + '</span>';
    paintRanges();
    if (useBtn) useBtn.disabled = true;
    if (rev) rev.disabled = true;
    if (ex) ex.disabled = true;
    return;
  }
  try {
    if (view.r.missing) throw Error('');
    if (writing?.unmatched && scope === 'diff') throw Error('此处已相同或被忽略，点完成修改重新核对。');
    const pair = ranges(scope),
      [l, r] = pair;
    hint.innerHTML = scope === 'selection' ? showRange('a', l) + ' ⇄ ' + showRange('b', r) + ' ' + button('clearRange', '退出自由选区', 'plain') : '';
    paintRanges(pair);
    const leftLocked = !!lockedSide('a');
    if (useBtn) useBtn.disabled = leftLocked;
    if (rev) rev.disabled = !!lockedSide('b') || move;
    if (ex) ex.disabled = !!(rev?.disabled || leftLocked || !currentRange('a') || !currentRange('b'));
    if (l[0] === l[1] && r[0] !== r[1]) {
      useText = scope === 'selection' ? '✓ 插入到原文光标' : '✓ 补入';
      if (useBtn) { useBtn.textContent = useText; useBtn.title = '把右侧所选文字直接插入到左侧原文光标处（快捷键 A）'; }
      if (rev) { rev.textContent = '删除修改稿选文'; rev.title = '只删除右侧框内文字'; }
    } else if (r[0] === r[1] && l[0] !== l[1]) {
      useText = scope === 'selection' ? '✓ 删去所选原文' : '✓ 删去';
      if (useBtn) { useBtn.textContent = useText; useBtn.title = '删去左侧选中的原文文字（快捷键 A）'; }
      if (rev) { rev.textContent = '补到修改稿光标'; rev.title = '把左侧选中文字插入到右侧修改稿光标处'; }
    } else if (!move) {
      useText = scope === 'selection' ? '✓ 替换所选原文' : scope === 'diff' ? '✓ 采纳' : '✓ 采纳' + label;
      if (useBtn) useBtn.textContent = useText;
      if (rev) rev.textContent = scope === 'selection' ? '替换所选修改稿' : '原文 → 修改稿';
    }
    if (scope === 'whole') {
      useText = view.part ? '✓ 覆盖选区' : '✓ 覆盖整条';
      if (useBtn) useBtn.textContent = useText;
      if (rev) rev.textContent = view.part ? '覆盖修改稿选区' : '覆盖整条修改稿';
    }
  } catch (e) {
    paintRanges([currentRange('a'), currentRange('b')]);
    hint.innerHTML = '<span>' + esc(e.message) + '</span>' + (scope === 'selection' ? ' ' + button('clearRange', '退出自由选区', 'plain') : '');
    if (useBtn) useBtn.disabled = true;
    if (rev) rev.disabled = true;
    if (ex) ex.disabled = true;
  }
}
function selectMark(i, automatic = false) {
  const h = view.hs[i];
  if (!h) return;
  const resume = !!recent || !view.h || (h.type === '移动' && h.also) !== !!$('[data-act=both]');
  if (!automatic) recent = null;
  view.h = h;
  view.st.idx = i;
  view.key = h.key;
  lastRange = {};
  if (view.st.scope === 'selection') view.st.scope = 'diff';
  if (resume) {
    const {hs, st} = view;
    const old = $('.review .actions');
    $('#readback')?.remove();
    $('#scopeInfo')?.remove();
    $('#reviewMore')?.remove();
    old.outerHTML = reviewBar(h, hs, st, hs.filter(z => st.marks[z.key]).length, hs.filter(z => st.marks[z.key] === 'later').length);
    if (canUnswap()) $('.actions').insertAdjacentHTML('afterbegin',button('undoExchange','撤销互换','soft'));
    if ($('#diffJump')) $('#diffJump').innerHTML = opt(jumpOptions(hs, st),i);
    if (!automatic) for (const el of all('.diff-fragment [data-act=inspectResult]')) {
      el.textContent = '刚才的片段';
      el.disabled = true;
    }
  }
  if ($('#scope')) $('#scope').value = view.st.scope || 'diff';
  if ($('#diffJump')) $('#diffJump').value = i;
  all('.difftext [data-idx]').forEach((el) => el.classList.toggle('active', +el.dataset.idx === i));
  updateScope();
  schedule();
}
function armDirectEdit(el) {
  const side = el?.closest('.difftext')?.id;
  if (!side || !['a', 'b'].includes(side) || lockedSide(side)) return;
  if (writing?.el === el) return;
  if (writing) endWriting(writing.dirty);
  writing = {
    el,
    side,
    offset: +el.dataset.from,
    t: el.textContent,
    dirty: false,
    before: { a: view.a, b: view.b, h: view.h && { ...view.h } },
  };
}
function beginWriting(el, point) {
  const side = el.closest('.difftext').id;
  if (lockedSide(side)) return toast('此栏只读。锁定的正文请先在编辑页解锁。');
  armDirectEdit(el);
  const offset = +el.dataset.from;
  const pos =
    point && document.caretPositionFromPoint?.(point.clientX, point.clientY, { shadowRoots: [shadow] });
  const coord =
    pos && el.contains(pos.offsetNode)
      ? [pos.offsetNode, pos.offset]
      : nodePos(el, Math.max(0, ((side === 'a' ? view.h?.a : view.h?.b) ?? recent?.pair[side][0] ?? 0) - offset));
  el.focus({ preventScroll: true });
  const selection = shadow.getSelection?.() || window.getSelection();
  selection.collapse(...coord);
  lastRange = {};
  if (state().scope === 'selection') {
    state().scope = 'diff';
    if ($('#scope')) $('#scope').value = 'diff';
  }
  updateScope();
}
function recordTyping() {
  if (!writing) return;
  const { el, side, offset, t } = writing;
  const n = lineEnd(el.textContent, view[side]);
  if (t === n) return;
  recent = null;
  $('#readback')?.remove();
  const right = side === 'b',
    target = right ? view.r.d : w;
  let l = 0,
    e = t.length,
    f = n.length;
  while (l < e && l < f && t[l] === n[l]) l++;
  while (e > l && f > l && t[e - 1] === n[f - 1]) {
    e--;
    f--;
  }
  const delta = f - e,
    start = offset + l,
    end = offset + e;
  const updated = splice(view[side], offset, offset + t.length, n);
  if (target)
    begin(target, '对比中修改' + (right ? '修改稿' : '原文') + ' · ' + (right ? view.r.p : pNow()).name);
  if (right) {
    if (target) view.r.p.content = updated;
    else {
      if (!writing.dirty) w.tempUndo = clone(w.right);
      w.right = { name: '临时修改稿', forId: w.id, text: updated, part: view.part };
    }
    view.r.s = updated;
  } else {
    const part = view.part;
    view.raw = pNow().content = part ? splice(view.raw, part.start, part.end, updated) : updated;
    if (part) {
      part.end += delta;
      part.source = view.raw;
    }
  }
  const [lo, hi] = right ? ['b', 'y'] : ['a', 'x'];
  const current = view.h;
  const outside = !current || start < current[lo] || end > current[hi];

  for (const h of view.hs) {
    const active = h === view.h;
    if (!right && h.to != null && h.to >= end) h.to += delta;
    if (h[hi] < start || (h[hi] === start && !active)) continue;
    if (h[lo] > end || (h[lo] === end && !active)) {
      h[lo] += delta;
      h[hi] += delta;
    } else {
      h[lo] = Math.min(h[lo], start);
      h[hi] = Math.max(h[lo], h[hi] >= end ? h[hi] + delta : start + f - l);
    }
  }
  for (const block of fragments(side))
    if (block !== el && +block.dataset.from >= offset + t.length)
      block.dataset.from = String(+block.dataset.from + delta);
  view[side] = updated;
  writing.dirty = true;
  writing.t = n;
  if (outside || writing.unmatched) {
    // A change outside the original mark must not transfer an unrelated difference.
    const focus = view.offsets;
    compute();
    view.offsets = focus;
    let idx = view.hs.findIndex(
      (z) => z[lo] <= start + Math.max(0, f - l) && z[hi] >= start && z.type !== '移动',
    );
    if (idx < 0) {
      view.h = null;
      writing.unmatched = true;
    } else {
      writing.unmatched = false;
      view.h = view.hs[idx];
      view.st.idx = idx;
      view.key = view.h.key;
    }
    const jump = $('#diffJump');
    jump.innerHTML = opt(
      view.hs.map((z, i) => [i, i + 1 + ' / ' + view.hs.length + ' · ' + changeCaption(z)]),
      idx,
    );
    for (const col of ['a', 'b'])
      for (const block of fragments(col)) {
        const off = +block.dataset.from;
        if (block === el) continue;
        block.innerHTML = marked(view[col], col, off, off + block.textContent.length);
      }
  }

  delete view.st.draft;
  lastRange = {};
  stat();
  updateScope();
  schedule(750);
}
function endWriting(repaint = true) {
  if (!writing) return;
  const { dirty, before } = writing;
  writing = null;
  finish();
  if (dirty && tab === 1) refreshIndex();
  if (repaint && dirty) {
    keepResult('手动修改', before);
    render();
  }
}
function markReview(kind) {
  const st = state(),
    h = view.h;
  if (!h) return;
  const [l, r] = ranges();
  const group =
    st.scope === 'whole'
      ? view.hs
      : !st.scope || st.scope === 'diff'
        ? [h]
        : view.hs.filter((z) => z.a >= l[0] && z.x <= l[1] && z.b >= r[0] && z.y <= r[1]);
  if (!group.length) return toast('选区没有覆盖完整差异，请选当前框选差异。');
  const cancel = group.every((z) => st.marks[z.key] === kind);
  for (const z of group)
    if (cancel) delete st.marks[z.key];
    else st.marks[z.key] = kind;
  schedule();
  lastRange = {};
  if (!['sentence','paragraph'].includes(st.scope)) st.scope = 'diff';
  if (cancel) return review();
  const next = view.hs.find(z => z.index > st.idx && !st.marks[z.key]);
  if (next) newIndex(next.index);
  else if (view.hs.some(z => !st.marks[z.key])) {
    review();
    toast('后面已审完，点「未审」回到前面。');
  }
  else {
    review();
    const advance = $('.review-next button');
    toast(advance ? '本条未审 0。点「' + advance.textContent + '」继续。' : $('.review-next').textContent + '。');
  }
}
function reverseWrite() {
  if (lockedSide('b')) throw Error('修改稿只读');
  const [l, r] = ranges(),
    value = lineEnd(view.a.slice(...l), view.b);
  let next = splice(view.b, ...r, value);
  if (!['selection', 'whole'].includes(state().scope)) {
    const h = view.h;
    if (h?.type === '移动') throw Error('调换左右位置后，可采用另一边的段落顺序。');
    if (['新增', '删除'].includes(h?.type))
      next = E.apply(
        view.b,
        view.a,
        { a: r[0], x: r[1], b: l[0], y: l[1], type: h.type === '删除' ? '新增' : '删除' },
        value,
      );
  }
  const go = () => {
    lastRange = {};
    rightWrite(next, '原文 → 修改稿', [l, r]);
  };
  go();
}
function exchange() {
  const l = currentRange('a'),
    r = currentRange('b');
  if (!l || !r || lockedSide('a') || lockedSide('b')) throw Error('请在两栏分别选中文字，确认两栏可修改。');
  const { a, b, raw, part } = view,
    p = pNow(),
    q = view.r.p,
    d = view.r.d;
  const left = splice(a, ...l, lineEnd(b.slice(...r), a)),
    right = splice(b, ...r, lineEnd(a.slice(...l), b));
  const prior = clone(w.right),
    oldB = d ? q.content : b,
    nextA = part ? splice(raw, part.start, part.end, left) : left;
  const apply = () => {
    p.content = nextA;
    if (d === w) q.content = right;
  };
  transact('交换两栏选区', apply);
  if (d && d !== w) transact('交换两栏选区', () => (q.content = right), d);
  if (!d) w.right = { name: '已交换的修改稿', text: right, forId: w.id, part };
  if (part) {
    part.end = part.start + left.length;
    part.source = nextA;
  }
  swapRecord = { w, d, p, q, raw, oldB, nextA, right, prior };
  keepResult('互换选区', view, {ranges:[l,r]});
  state().manual = [];
  render();
  schedule();
}
function canUnswap() {
  const s = swapRecord;
  return (
    s &&
    s.w === w &&
    pNow() === s.p &&
    s.d === view.r.d &&
    s.q === view.r.p &&
    textOf(s.p) === s.nextA &&
    view.b === s.right
  );
}
function undoExchange() {
  if (!canUnswap() || lockedSide('a') || lockedSide('b')) throw Error('正文已变化，请从历史恢复。');
  const s = swapRecord;
  transact('恢复互换前原文', () => {
    s.p.content = s.raw;
    if (w === s.d) s.q.content = s.oldB;
  });
  if (s.d && s.d !== w) transact('恢复互换前修改稿', () => (s.q.content = s.oldB), s.d);
  w.right = s.prior;
  swapRecord = null;
  keepResult("撤销互换");
  state().manual = [];
  render();
  schedule();
}

function prepared(both = false) {
  let { raw, a, b, h, st, part } = view;
  const [l, r] = ranges();
  let value = lineEnd(b.slice(...r), raw),
    out;
  const scope = st.scope || 'diff';
  if (
    h &&
    scope !== 'whole' &&
    scope !== 'selection' &&
    (scope === 'diff' || ['新增', '删除', '移动'].includes(h.type))
  )
    out = E.apply(a, b, h, value, both);
  else out = splice(a, ...l, value);
  return { next: part ? splice(raw, part.start, part.end, out) : out, scope, value, l, r };
}
function writeLeft(next, label, target = null) {
  guard();
  const { part, raw, st } = view;
  if (raw !== textOf(pNow())) throw Error('原文已变，请重新对比');
  if (next === raw) {
    render();
    return toast('正文没有变化');
  }
  transact(label, () => (pNow().content = next));
  if (part && w.right.part === part) {
    part.end += next.length - raw.length;
    part.source = next;
  }
  delete st.draft;
  st.manual = [];
  keepResult(target?.move ? changeCaption(target.move) : '原文修改', view, target);
  lastRange = {};
  render();
  schedule();
}
function use(both = false) {
  if (view.r.missing) throw Error('请先选择修改稿');
  const { next, scope, value, l, r } = prepared(both);
  const move = view.h?.type === '移动' && !['selection','whole'].includes(scope) ? view.h : null;
  writeLeft(next, '采用 · ' + view.r.name + ' → ' + pNow().name, { ranges: [l, r], move, both, value });
}
function diffList() {
  const { hs, a, b, st } = view;
  pop(
    '差异清单',
    hs
      .map((h, i) =>
        button(
          'gotoDiff',
          i +
            1 +
            '　' +
            (st.marks[h.key] === 'edited'
              ? '已改写 · '
              : st.marks[h.key] === 'later'
                ? '稍后 · '
                : st.marks[h.key]
                  ? '已保留 · '
                  : '') +
            h.type +
            '　' +
            (h.type === '移动'
              ? h.i + 1 + ' → ' + (h.j + 1)
              : a.slice(h.a, h.x).slice(0, 36) + ' → ' + b.slice(h.b, h.y).slice(0, 36)),
          'block',
          i,
        ),
      )
      .join('') || note('当前没有可见差异。可关闭忽略选项复核。'),
  );
}
function rightWrite(s, label, selectedRanges) {
  let { d, p } = view.r;
  if (d && p) {
    if (d === w && p.identifier === w.id) throw Error('左右指向同一条目');
    guard(p.identifier, d);
    transact(label, () => (p.content = lineEnd(s, p.content)), d);
  } else {
    w.tempUndo = w.right;
    w.right = { name: '临时修改稿', forId: w.id, text: s, part: view.part };
  }
  keepResult(label, view, {ranges:selectedRanges});
  state().manual = [];
  render();
  schedule();
}
function manualPair() {
  let opts = (s) =>
    s
      .split(/\r?\n/)
      .filter((v) => v.trim())
      .map((l, i) => [i, i + 1 + '　' + l.slice(0, 55)]);
  panel(
    '指定对应段落',
    '<p>原文</p>' + sel('lp', opts(view.a), view.h?.i) + '<p>修改稿</p>' + sel('rp', opts(view.b), view.h?.j),
    () => {
      const st = state(),
        i = +V('lp'),
        j = +V('rp');
      st.manual = st.manual.filter(([a, b]) => a !== i && b !== j).concat([[i, j]]);
      st.idx = 0;
      delete st.draft;
      review();
      schedule();
    },
  );
}
function drawer() {
  const box = $('#drawer');
  if (!box) return;
  box.hidden = !refOpen;
  if (!refOpen) return;
  let d = doc(refKey) || w;
  refKey = d.key;
  let p = by(d.data, refId) || sorted(d.data, d.g)[0];
  refId = p?.identifier;
  box.innerHTML =
    '<div class="bar"><b>查阅</b><i></i>' +
    button('refPin', '固定', 'plain') +
    button('ref', '×', 'plain') +
    '</div>' +
    sel('refdoc', options(), refKey) +
    '<div class="bar wrap">' +
    refPins.map(([k, id], i) => button('refGo', by(doc(k)?.data, id)?.name || '已移除', 'soft', i)).join('') +
    '</div>' +
    '<input id="refSearch" placeholder="搜索所有已打开的预设" value="' +
    esc(refSearch) +
    '"><div id="refResults"></div>' +
    sel('refsel', ids(d), refId) +
    '<div id="refbody" class="difftext" tabindex="0">' +
    esc(textOf(p)) +
    '</div><div class="bar wrap">' +
    button('refCompare', '并排对比') +
    button('refEdit', '编辑') +
    button('pull', '取入选文') +
    button('push', '移到这里') +
    '</div>';
  refFind();
}
function refFind() {
  if (!$('#refResults')) return;
  const q = V('refSearch').trim();
  refSearch = q;
  const out = [];
  if (q)
    for (const d of S.docs)
      for (const p of d.data.prompts)
        if ((p.name + ' ' + textOf(p)).includes(q))
          out.push(
            button('refResult', d.name + ' / ' + p.name, 'block', JSON.stringify([d.key, p.identifier])),
          );
  $('#refResults').innerHTML = out.join('') || (q ? note('无结果') : '');
}
function peek(k = w.key, id = w.id) {
  delete lastRange.ref;
  refOpen = true;
  refId = id;
  refKey = k;
  if (!$('#drawer')) {
    tab = 0;
    render();
  } else drawer();
}
function insertSelect(fromRef = false, toRef = false) {
  const ref = doc(refKey),
    src = fromRef ? ref : w,
    p = fromRef ? by(ref.data, refId) : pNow();
  guard(p.identifier, src);
  let l = currentRange(fromRef ? 'ref' : 'a');
  if (!l && fromRef) l = [0, textOf(p).length];
  if (!l) throw Error('请先在正文中选择需要转移的文字');
  if (!fromRef && tab === 1 && view.part) l = l.map((x) => x + view.part.start);
  const t = textOf(p).slice(...l);
  const dest = toRef ? ref : w;
  panel(
    '复制或移动到其他条目',
    area('picked', t, 4) +
      sel('dest', options(), dest.key) +
      '<div id="destField"></div>' +
      field('pos', '插入至第几段（留空为末尾）', '', 'number') +
      sel('where2', ['之后', '之前', '替换该段'], '之后') +
      box('remove', '同时移除来源中的选文', toRef) +
      note('指定段落按非空行计。同一预设内移动可一次撤销，跨预设移动请在两边分别撤销。'),
    () => {
      let d = doc(V('dest')),
        id = V('destid'),
        q = by(d.data, id);
      if (!q) throw Error('请选择目标条目');
      if (q === p && C('remove')) throw Error('同条目内请使用剪切粘贴或段落对比');
      guard(id, d);
      let s = textOf(q),
        v = V('picked'),
        line = Array.from(s.matchAll(/[^\r\n]+/g)).filter((m) => m[0].trim())[+V('pos') - 1];
      if (V('pos') && !line) throw Error('目标段落不存在');
      let start = line?.index ?? s.length,
        end = start + (line?.[0].length || 0);
      let out =
        V('where2') === '替换该段' && line
          ? splice(s, start, end, v)
          : E.inject(s, V('where2') === '之前' ? start : end, v, t);
      const del = () => (p.content = splice(textOf(p), ...l, ''));
      const mv = C('remove');
      transact(
        (mv ? '移动' : '复制') + ' · ' + p.name + ' → ' + q.name,
        () => {
          q.content = out;
          if (mv && src === d) del();
        },
        d,
        true,
      );
      if (mv && src !== d) transact('移出至 ' + q.name, del, src, true);
      lastRange = {};
      resetReview();
      render();
    },
    '确认写入',
  );
  const fill = () => {
    $('#destField').innerHTML = sel('destid', ids(doc(V('dest')), false), toRef ? refId : w.id);
  };
  fill();
  $('#dest').onchange = fill;
}
function comparisonChoices() {
  const opened = options().filter(([k]) => k !== w.key);
  return [
    ['', '选择修改稿…'],
    ...opened,
    ...presets()
      .filter((p) => p.data?.prompts && p.name !== w.source && !S.docs.some((d) => d.source === p.name))
      .map((p) => ['saved:' + p.name, p.name + '（酒馆）']),
  ];
}
function pairRows(d) {
  const key = w.key + '|' + d.key + '|' + w.g + '|' + d.g;
  const fingerprint = JSON.stringify([
    w.data.prompts,
    d.data.prompts,
    w.data.prompt_order,
    d.data.prompt_order,
    w.right.overrides || {},
  ]);
  if (pairCache?.key === key && pairCache.fingerprint === fingerprint) return pairCache.rows;
  const a = sorted(w.data, w.g),
    b = sorted(d.data, d.g),
    { pairs, used } = E.pairEntries(a, b, w.right.overrides || {});
  const stable = E.steady(
    a.map((p, i) => [i, b.indexOf(pairs.get(p.identifier)?.q)]).filter((x) => x[1] >= 0),
  );
  const rows = a.map((p, i) => {
    const match = pairs.get(p.identifier),
      q = match?.q,
      types = [];
    if (!q) types.push('原文独有');
    else {
      if (textOf(p) !== textOf(q)) types.push('正文');
      if (p.name !== q.name) types.push('名称');
      if (!stable.has(i)) types.push('移动 ' + (i + 1) + '→' + (b.indexOf(q) + 1));
      if (
        !eq({ ...p, identifier: 0, name: 0, content: 0 }, { ...q, identifier: 0, name: 0, content: 0 }) ||
        entry(w.data, p.identifier, w.g)?.enabled !== entry(d.data, q.identifier, d.g)?.enabled
      )
        types.push('配置');
    }
    return { p, q, i, j: q ? b.indexOf(q) : -1, types, how: match?.how, score: match?.score };
  });
  b.forEach((q, j) => {
    if (!used.has(q.identifier)) rows.push({ p: null, q, i: -1, j, types: ['修改稿独有'] });
  });
  pairCache = { key, fingerprint, rows };
  return rows;
}
function filteredPairs(d, query = filter) {
  return auditedRows(d).filter((r) => {
    const t = r.progress;
    if (compareFilter === 'round' && !t.st.seen) return false;
    if (compareFilter === 'pending' && !t.open) return false;
    if (compareFilter === 'again' && !t.later) return false;
    if (compareFilter === 'kept' && !t.kept) return false;
    if (compareFilter === 'settled' && !t.settled) return false;
    if (compareFilter === 'changed' && !r.types.length) return false;
    if (compareFilter === 'left' && r.q) return false;
    if (compareFilter === 'right' && r.p) return false;
    if (compareFilter === 'same' && r.types.length) return false;
    if (
      ['正文', '移动', '配置', '名称'].includes(compareFilter) &&
      !r.types.some((x) => x.startsWith(compareFilter))
    )
      return false;
    return [r.p?.name, r.q?.name, r.p?.content, r.q?.content].some((v) =>
      String(v || '')
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  });
}
function openComparison(key) {
  leaveEntry();
  readSide = '';
  refOpen = false;
  inFocus = false;
  selected.clear();
  multiMode = false;
  entryProps = false;
  parameterPage = false;
  lastRange = {};
  S.only = false;

  if (key.startsWith('saved:')) {
    const name = key.slice(6);
    key = create(livePreset(name), name, true, false).key;
  }
  if (!key) {
    w.right = {};
    compareOverview = false;
    tab = 1;
    showSide = innerWidth > 850;
    render();
    if ($('.review-nav')) reviewPanel('sources', true);
    schedule();
    return;
  }
  const d = doc(key);
  if (!d || d === w) throw Error('请选择另一份预设');
  w.right = { key: d.key, overrides: ledger(d).overrides };
  resetReview();
  rightOnlyId = '';
  compareOverview = false;
  compareFilter = 'changed';
  filter = '';
  tab = 1;
  showSide = innerWidth > 850;
  pairCache = null;
  const rows = auditedRows(d);
  const curRow = rows.find((r) => r.p?.identifier === w.id);
  const firstDiff = rows.find((r) => r.types.length && r.p) || rows.find((r) => r.types.length);
  if ((!curRow || !curRow.types.length) && firstDiff) {
    if (firstDiff.p) {
      w.id = firstDiff.p.identifier;
      w.right.id = firstDiff.q?.identifier || '';
    } else if (firstDiff.q) {
      rightOnlyId = firstDiff.q.identifier;
    }
  } else {
    autoMatch();
  }
  render();
  keepInView($('.pair-side.current'));
  schedule();
}
function cmpToolbar() {
  return (
    '<div class="comparison-head"><label>原预设 ' +
    sel('cmpLeft', [...options(), ...comparisonChoices().filter(([k]) => k.startsWith('saved:'))], w.key) +
    '</label><label>修改稿 ' +
    sel('cmpDoc', comparisonChoices(), doc(w.right.key)?.key || '') +
    '</label>' +
    button('rightFile', '导入 JSON / 记事本') +
    button('paste', '粘贴文字') +
    button('base', '和打开时对比') +
    (doc(w.right.key) || w.right.text != null ? button('clearRight', '关闭整份对比稿', 'plain') : '') +
    '</div>'
  );
}
function cmpFilters(d) {
  const rows = pairRows(d);
  return sel(
    'pairFilter',
    [
      ...reviewCounts(d).map(([k, name, n]) => [k, name + ' ' + n]),
      ['changed', '有差异 ' + rows.filter((r) => r.types.length).length],
      ['all', '全部 ' + rows.length],
      ...['正文', '移动', '配置', '名称'].map((t) => [
        t,
        t + '变化 ' + rows.filter((r) => r.types.some((x) => x.startsWith(t))).length,
      ]),
      ['left', '原文独有 ' + rows.filter((r) => !r.q).length],
      ['right', '修改稿独有 ' + rows.filter((r) => !r.p).length],
      ['same', '相同 ' + rows.filter((r) => !r.types.length).length],
    ],
    compareFilter,
  );
}
function pairKey(r) {
  return JSON.stringify([r.p?.identifier || null, r.q?.identifier || null]);
}
function overview() {
  const d = doc(w.right.key);
  $('main').innerHTML =
    '<div class="title"><h2>预设对比</h2><i></i>' +
    (w.right.text != null && w.right.forId && by(w.data, w.right.forId)
      ? button('resumeText', '返回粘贴稿', 'soft')
      : '') +
    button('base', '和打开时对比') +
    '</div>' +
    cmpToolbar() +
    (d
      ? totals(d) +
        '<div class="tools overview-tools">' +
        cmpFilters(d) +
        '<input id="pairSearch" placeholder="搜索两份预设的标题或正文" value="' +
        esc(filter) +
        '"><i></i>' +
        button('pairConfig', '参数差异') +
        button('pairOrder', '顺序差异') +
        button('bulkPair', '采用勾选正文') +
        '</div><div class="overview-body" id="overviewList"></div>'
      : '<div class="empty"><h2>选择一份修改稿</h2><p>先看两个预设的条目、顺序和正文有哪些不同。也可以直接粘贴文字。</p></div>');
  if (d) overviewList();
}
function overviewList() {
  const d = doc(w.right.key);
  if (!d || !$('#overviewList')) return;
  const rows = filteredPairs(d);
  $('#overviewList').innerHTML =
    '<div class="pair-table"><div class="pair-head"><span></span><b>原预设</b><span>差异</span><b>修改稿</b><span></span></div>' +
    rows
      .map(
        (r) =>
          '<div class="pair-line"><input type="checkbox" class="pairpick" value="' +
          esc(pairKey(r)) +
          '" ' +
          (!r.q || r.q.marker || r.p?.marker || (!r.p && builtin(r.q)) || (r.p && !r.types.includes('正文'))
            ? 'disabled'
            : '') +
          ' title="勾选后批量采用正文"><button class="pair-name" data-act="pairGo" data-k="' +
          esc(pairKey(r)) +
          '">' +
          esc(r.p ? r.i + 1 + '. ' + r.p.name : '—') +
          '</button><span class="pair-kind" title="' +
          esc(r.how === '相似正文' ? '文字相似配对，需核对' : r.how || '') +
          '">' +
          esc(r.types.join(' · ') || '相同') +
          '<b class="progressText">' +
          esc(r.progress.text) +
          '</b>' +
          (r.how === '相似正文' ? '<small>相似配对 ' + Math.round(r.score * 100) + '%</small>' : '') +
          '</span><button class="pair-name" data-act="pairGo" data-k="' +
          esc(pairKey(r)) +
          '">' +
          esc(r.q ? r.j + 1 + '. ' + r.q.name : '—') +
          '</button>' +
          button('pairGo', '查看', 'soft', pairKey(r)) +
          '</div>',
      )
      .join('') +
    '</div>' +
    (rows.length
      ? ''
      : note(
          filter
            ? '没有匹配结果，请修改搜索内容或切换筛选。'
            : compareFilter === 'changed'
              ? '没有条目差异，可切换到全部或查看参数差异。'
              : '没有符合条件的条目。',
        ));
}
function comparisonSidebar(top = 0) {
  const d = doc(w.right.key);
  const allRows = pairRows(d);
  const diffCount = allRows.filter((r) => r.types.length).length;
  $('aside').innerHTML =
    '<div class="asideHead">' +
    button('side', '收起目录', 'mobile plain') +
    '<div class="cmp-summary"><b>差异 ' +
    diffCount +
    ' / ' +
    allRows.length +
    ' 篇</b><i></i>' +
    button('pairConfig', '参数差异', 'plain') +
    button('pairOrder', '顺序差异', 'plain') +
    '</div>' +
    '<input id="pairSearch" placeholder="搜索两份预设" value="' +
    esc(filter) +
    '">' +
    cmpFilters(d) +
    totals(d) +
    '</div><div id="list"></div><div class="bar sfoot">' +
    button('pairStep', '↑ 上一条', 'plain', '-1') +
    button('sidebarNextAudit', '下个未审', 'soft') +
    button('pairStep', '下一条 ↓', 'plain', '1') +
    '</div>';
  pairSideList();
  $('#list').scrollTop = top;
}
function pairSideList() {
  const d = doc(w.right.key);
  if (!d || !$('#list')) return;
  $('#list').innerHTML =
    filteredPairs(d)
      .map(
        (r) =>
          '<button class="pair-side ' +
          ((r.p && r.p.identifier === w.id && !rightOnlyId) || (!r.p && r.q?.identifier === rightOnlyId)
            ? 'current'
            : '') +
          '" data-act="pairGo" data-k="' +
          esc(pairKey(r)) +
          '" title="' +
          esc((r.p?.name || '—') + ' / ' + (r.q?.name || '—')) +
          '"><span>' +
          esc(
            (r.i >= 0 ? r.i + 1 : '—') +
              ' · ' +
              (r.p?.name || r.q?.name || '') +
              (r.q && r.p && r.q.name !== r.p.name ? ' → ' + r.q.name : ''),
          ) +
          '</span><small>' +
          esc(r.progress.text) +
          (r.how === '相似正文' ? ' · 相似' : '') +
          '</small></button>',
      )
      .join('') || note('没有符合条件的条目，可切换全部。');
}
function pairList() {
  return selectCompare();
}
function choosePair(id, j, requestedFlag) {
  recent = null;
  const d = doc(w.right.key);
  if (!d) return selectCompare();
  leaveEntry();
  compareOverview = false;
  rightOnlyId = id ? '' : j;
  tab = 1;
  readSide = '';
  inFocus = false;
  lastRange = {};
  refOpen = false;
  showSide = innerWidth > 850 && (!id || (!!$('.review-nav') && showSide));
  if (id) {
    w.id = id;
    w.right.id = j || '';
    const row = pairRows(d).find(matchRow);
    const st = state();
    st.goto = true;
    const keys = row ? (tally(d, row), countMemo.get(st)?.keys || []) : [];
    const flag = requestedFlag ?? (compareFilter === 'again' ? 'later' : compareFilter === 'kept' ? 'keep' : '');
    const idx = keys.findIndex((k) => (st.marks[k] || '') === flag);
    st.idx = idx >= 0 ? idx : 0;
  }
  render();
  keepInView($('.pair-side.current'));
  schedule();
}
function previewExclusive() {
  const d = doc(w.right.key),
    p = by(d?.data, rightOnlyId);
  if (!p) {
    rightOnlyId = '';
    return review();
  }
  $('main').innerHTML =
    '<div class="title">' +
    button('side', '目录', 'mobile plain') +
    '<h2>' +
    esc(p.name) +
    '</h2><small>修改稿独有</small><i></i>' +
    decisionButton(auditedRows(d).find(matchRow)) +
    entryNavigation(nextEntry(pairRows(d)), false) +
    (builtin(p)
      ? note('酒馆内置条目不能重复添加')
      : button('addExclusive', '加入原预设（默认禁用）', 'primary')) +
    '</div>' +
    cmpToolbar() +
    '<div class="panes"><div class="pane"><div class="bar"><b>原文</b><i></i>' +
    sel('matchLeft', [['', '选择原条目对比…'], ...ids(w)], '') +
    '</div><div class="difftext">' +
    note('没有自动匹配的条目。可在上方选择想要融合的原条目。') +
    '</div></div><div class="pane"><div class="bar"><b>修改稿</b></div><div class="difftext">' +
    esc(textOf(p)) +
    '</div></div></div>';
}
function batchPairs(d, rows, stay = false) {
  if (!rows.length) throw Error('请勾选需要采用的条目');
  for (let [id, j] of rows) {
    if (id) guard(id);
    else if (builtin(by(d.data, j))) throw Error('无法复制内置条目，请取消勾选');
  }
  ask(
    '采用 ' + rows.length + ' 项',
    '将修改左侧正文。新增项在顺序末尾，默认关闭。确认前会保留历史版本。',
    () => {
      const sourceScroll = stay ? $('.panes .pane:last-child .difftext')?.scrollTop || 0 : 0;
      let inserted;
      transact(
        '批量采用 · ' + d.name,
        () => {
          for (let [id, j] of rows) {
            const p = by(d.data, j);
            if (id) by(w.data, id).content = textOf(p);
            else {
              inserted = clone(p);
              addPrompt(inserted, w, '', false);
            }
          }
        },
        w,
        true,
      );
      pairCache = null;
      if (stay && inserted) {
        choosePair(inserted.identifier, rows[0][1]);
        state().goto = false;
        for (const side of ['a','b']) state()[scrollKey(side)] = sourceScroll;
        return;
      }
      resetReview();
      rightOnlyId = '';
      compareOverview = false;
      render();
    },
  );
}
function compareJSON(a, b, label) {
  const fmt = (v) => json(v) ?? '（无）';
  const left = fmt(a),
    right = fmt(b),
    hs = E.hunks(left, right, { mode: 'line' });
  const side = (s, old) => {
    let i = 0,
      out = '';
    for (let h of hs) {
      let l = old ? h.a : h.b,
        r = old ? h.x : h.y;
      out +=
        esc(s.slice(i, l)) + '<mark class="' + (old ? 'old' : 'new') + '">' + esc(s.slice(l, r)) + '</mark>';
      i = r;
    }
    return out + esc(s.slice(i));
  };
  return (
    '<h3>' +
    esc(label) +
    '</h3><div class="pair"><pre>' +
    side(left, true) +
    '</pre><pre>' +
    side(right, false) +
    '</pre></div>'
  );
}
function addPrompt(p, d = w, target = '', enabled = true) {
  if (builtin(p)) throw Error('内置条目不能重复插入');
  if (by(d.data, p.identifier) || !p.identifier) p.identifier = uid();
  d.data.prompts.push(p);
  insertRow(d, p.identifier, target, enabled);
}
function insertRow(d, id, target, enabled) {
  E.insert(order(d.data, d.g), [{ identifier: id, enabled }], target, true);
}
function newEntry(){
 const p=E.make('新条目','');
 transact('新建条目',()=>addPrompt(p,w,w.id,true));
 tab=0;entryProps=true;refOpen=false;selectEntry(p.identifier);
 $('#pname')?.select();
}
function chosen() {
  return sorted(w.data, w.g).filter((p) =>
    selected.size || multiMode ? selected.has(p.identifier) : p.identifier === w.id,
  );
}
function move(ids, target, after) {
  transact('移动 ' + ids.length + ' 项', (d) => E.reorder(d, w.g, ids, target, after), w, true);
  selected.clear();
  render();
}
function batch(a) {
  const arr = chosen(),
    ids0 = arr.map((p) => p.identifier);
  if (!arr.length) throw Error('请先选择条目');
  if (a === 'enable' || a === 'disable') {
    transact(a === 'enable' ? '启用' : '禁用', (d) => {
      for (const id of ids0) {
        let e = entry(d, id, w.g);
        if (e) e.enabled = a === 'enable';
        else insertRow(w, id, '', a === 'enable');
      }
    });
  } else if (a === 'delete' || a === 'unused') {
    if (arr.some(builtin)) throw Error('内置条目只能关闭，请先排除内置条目。');
    if (ids0.some((id) => w.locks.includes(id))) throw Error('存在锁定条目');
    return (a==='unused'?((title,names,apply)=>apply()):ask)(
      a === 'delete' ? '从所有顺序组删除' : '仅移出当前顺序',
      arr.map((p) => p.name).join('、'),
      () => {
        transact(
          '整理条目',
          (d) => {
            for (const g of a === 'delete' ? d.prompt_order : [d.prompt_order[w.g]])
              g.order = g.order.filter((e) => !ids0.includes(e.identifier));
            if (a === 'delete') d.prompts = d.prompts.filter((p) => !ids0.includes(p.identifier));
          },
          w,
          true,
        );
        selected.clear();
        multiMode = false;
        tab = 0;
        render();
        toast('已' + (a === 'delete' ? '删除' : '移出') + ids0.length + ' 项，可在底栏撤销');
      },
    );
  } else if (a === 'move' || a === 'duplicate') {
    const cp = a === 'duplicate';
    panel(
      cp ? '复制到' : '移动到',
      helpTip('保留原相对顺序。复制会分配新标识。') +
        (cp ? sel('targetDoc', options(), w.key) : '') +
        '<div id="targetChoices"></div>' +
        sel('direction', ['之前', '之后'], '之后') +
        (cp ? box('convert', '将内置正文转成普通条目', false) : ''),
      () => {
        let target = V('targetEntry'),
          after = V('direction') === '之后';
        if (!cp) return move(ids0, target, after);
        let dest = doc(V('targetDoc'));
        const added = [];
        transact(
          '复制 ' + arr.length + ' 项',
          () => {
            for (let p of arr) {
              if (p.marker || (builtin(p) && !C('convert')))
                throw Error('占位符无法复制，内置正文请先勾选转换。');
              const q = builtin(p) ? E.make(p.name, textOf(p)) : clone(p);
              q.identifier = uid();
              if (dest === w || dest.data.prompts.some((e) => e.name === q.name)) q.name += ' · 副本';
              addPrompt(q, dest, '', entry(w.data, p.identifier, w.g)?.enabled ?? false);
              added.push(q.identifier);
            }
            E.reorder(dest.data, dest.g, added, target, after);
          },
          dest,
          true,
        );
        selected.clear();
        render();
        toast('已复制至 ' + dest.name);
      },
    );
    const fill = () => {
      const d = cp ? doc(V('targetDoc')) : w;
      $('#targetChoices').innerHTML = sel(
        'targetEntry',
        [
          ['', '末尾'],
          ...order(d.data, d.g)
            .filter((x) => cp || !ids0.includes(x.identifier))
            .map((x) => [x.identifier, by(d.data, x.identifier)?.name || x.identifier]),
        ],
        '',
      );
    };
    fill();
    if (cp) $('#targetDoc').onchange = fill;
    return;
  } else if (a === 'batchProps') {
    return panel(
      '批量改属性',
      sel(
        'bulkRole',
        ['保持角色', ...['system', 'user', 'assistant'].map((x) => [x, roleLabel(x)])],
        '保持角色',
      ) +
        sel(
          'bulkWhere',
          [
            ['', '保持位置'],
            ['0', '相对位置'],
            ['1', '聊天内'],
          ],
          '',
        ) +
        field('depth', '深度 · 空白不改', '', 'number') +
        field('ord', '同层顺序 · 空白不改', '', 'number'),
      () => {
        transact(
          '批量修改属性',
          () =>
            arr
              .filter((p) => !p.marker)
              .forEach((p) => {
                if (V('bulkRole') !== '保持角色') p.role = V('bulkRole');
                if (V('bulkWhere')) p.injection_position = +V('bulkWhere');
                if (V('depth')) p.injection_depth = +V('depth');
                if (V('ord')) p.injection_order = +V('ord');
              }),
          w,
          true,
        );
        render();
      },
    );
  } else if (a === 'join') {
    if (arr.length < 2 || arr.some(builtin)) throw Error('请勾选两个以上普通条目');
    ids0.forEach((id) => guard(id));
    return panel(
      '合并为首项正文',
      area('joined', arr.map(textOf).join('\n\n'), 12) + box('dis', '关闭当前组其余选中项', true),
      () => {
        transact(
          '合并正文',
          (d) => {
            arr[0].content = V('joined');
            if (C('dis'))
              for (const id of ids0.slice(1)) {
                let e = entry(d, id, w.g);
                if (e) e.enabled = false;
              }
          },
          w,
          true,
        );
        selected.clear();
        selectEntry(ids0[0]);
      },
    );
  } else if (a === 'split') {
    let rg = currentRange('a');
    if (!rg || tab !== 0) throw Error('请在编辑页先选择一段正文。');
    guard();
    const p = pNow(),
      q = E.make(p.name + ' · 拆分', p.content.slice(...rg));
    transact(
      '拆分',
      () => {
        p.content = splice(p.content, ...rg, '');
        addPrompt(q, w, p.identifier);
      },
      w,
      true,
    );
  } else if (a === 'lock' || a === 'pin') {
    const field = a === 'pin' ? 'pin' : 'locks';
    const on = !ids0.every((k) => w[field].includes(k));
    w[field] = w[field].filter((id) => !ids0.includes(id)).concat(on ? ids0 : []);
    schedule();
  } else if (a === 'groupName')
    return panel(
      '分组',
      '<label class="field">目录分组，可选已有分组或输入新名称，留空移除<input id="groupName" list="batchGroups"></label><datalist id="batchGroups">' +
        [...new Set(Object.values(w.groups))]
          .filter(Boolean)
          .map((v) => '<option value="' + esc(v) + '"></option>')
          .join('') +
        '</datalist>',
      () => {
        for (let id of ids0) w.groups[id] = V('groupName');
        render();
        schedule();
      },
    );
  undock();
  dismiss();
  render();
}
function openDialog() {
  const ps = presets();
  pop(
    '打开预设',
    '<div class="bar wrap" id="openActions">' +
      button('import', '导入 JSON', 'primary') +
      button('newPreset', '新建预设') +
      button('clonePreset', '复制当前') +
      button('rename', '草稿改名') +
      button('restoreBackup', '从备份追加草稿与历史') +
      '</div><div id="openInline" hidden></div><h3>本地草稿</h3>' +
      S.docs
        .map((d) =>
          button(
            'doc',
            d.name + (w === d ? '　· 当前' : '') + (eq(d.data, d.disk || d.base) ? '' : '　· 已修改'),
            'block',
            d.key,
          ),
        )
        .join('') +
      '<h3>酒馆 · 聊天补全预设</h3>' +
      helpTip('选择预设的已保存版本。酒馆面板内尚未保存的调整请先在原生面板保存。') +
      ps
        .map((p, i) =>
          button('stOpen', p.name + (p.name === liveName() ? '　· 酒馆当前' : ''), 'block', p.name),
        )
        .join('') +
      (!ps.length ? note('未连接酒馆预设管理器，仍可使用本地文件。') : '') +
      (w ? button('dropDoc', '移除当前本地草稿', 'danger') : ''),
  );
}
function openFile(right = false) {
  chooseFile((s, name) => {
    const trimmed = s.trim();
    const looksJson = trimmed.startsWith('{') && !trimmed.startsWith('{{');
    if (right && !looksJson) {
      dismiss();
      importNotebookCompare(s, name);
      return;
    }
    let d;
    try {
      d = E.parse(s);
      validate(d);
    } catch (err) {
      if (right) {
        dismiss();
        importNotebookCompare(s, name);
        return;
      }
      throw err;
    }
    dismiss();
    if (right) addRight(d, name);
    else create(d, name);
  }, !right);
}
function livePreset(name) {
  return presets().find((p) => p.name === name)?.data;
}
async function serverList() {
  const c = ctx();
  if (!c?.getRequestHeaders) throw Error('酒馆接口不可用，请导出 JSON');
  let res = await fetch('/api/settings/get', {
    method: 'POST',
    headers: c.getRequestHeaders(),
    cache: 'no-store',
    body: '{}',
  });
  if (!res.ok) throw Error('无法检查酒馆中的现有版本');
  const { openai_setting_names: n, openai_settings: d } = await res.json();
  if (!Array.isArray(n) || !Array.isArray(d)) throw Error('不支持的酒馆版本，已停止写入');
  return new Map(n.map((v, i) => [v, typeof d[i] === 'string' ? E.parse(d[i]) : d[i]]));
}
// Naming is shared by saving, export and local version history.
// Explicit choices belong to this draft. Never persist permission to overwrite.
const namingDrafts=new WeakMap();
function namedDialog({seed,rememberName,title,id,base,original='',occupied=[],current=false,action,submitLabel,extra='',mode='local'}) {
  let names=[...occupied], pending=false, touched=typeof seed==='string', confirmedOverwrite='';
  const choices=()=>nameSuggestions(base,names);
  const preferred=()=>current?base:choices()[0].name;
  const optionsHtml=()=>choices().map((c,i)=>
    '<button type="button" data-name-choice="'+esc(c.name)+'" title="'+esc(c.name)+'">'+esc(c.label)+'</button>'
  ).join('');
  pop(title,
    '<div class="naming-box">'+
    '<small>当前名称 · '+esc(base)+'</small>'+
    field(id,mode==='local'?'版本名称':'预设名称',seed??preferred())+
    '<div class="naming-label">命名建议</div><div class="naming-choices">'+optionsHtml()+'</div>'+
    '<div class="naming-original">'+
    (original?button('useOrig','使用原名「'+original+'」','plain'):'')+
    (original!==base?'<button type="button" data-name-choice="'+esc(base)+'" class="plain">使用当前名称</button>':'')+
    '</div><div class="naming-status" role="status"></div></div>'+extra,
    async()=>{
      const name=V(id).trim();
      if(!validName(name))throw Error('请换一个有效的名称');
      if(pending)return false;
      const match=mode==='save'?names.find(n=>String(n).toLowerCase()===name.toLowerCase()):null;
      if(mode==='save'&&match&&confirmedOverwrite!==match){
        confirmedOverwrite=match;
        sync();
        return false;
      }
      pending=true;sync();
      try{return await action(match||name,!!match);}
      finally{pending=false;if(input.isConnected)sync();}
    },submitLabel);
  const input=$('#'+id), dialog=input.closest('.modal'), status=dialog.querySelector('.naming-status'),
    submit=dialog.querySelector('[data-act=submit]');
  const target=document.createElement('small');
  target.className='jm-save-target';target.setAttribute('aria-live','polite');
  if(mode!=='local')submit.parentElement.prepend(target);
  // Use the actual requested name to determine whether the action overwrites.
  function sync(){
    const name=input.value.trim(), valid=validName(name);
    const match=names.find(n=>String(n).toLowerCase()===name.toLowerCase());
    if(confirmedOverwrite&&(!match||match!==confirmedOverwrite))confirmedOverwrite='';
    const overwrite=mode==='save'&&!!match;
    const armed=overwrite&&confirmedOverwrite===match;
    let blocked=!valid, message='', tone='';
    target.textContent=(mode==='export'?'导出':overwrite?'覆盖':'另存')+' · '+(match||name||'尚未命名');
    target.title=target.textContent;
    target.classList.toggle('overwrite',overwrite);
    submit.classList.toggle('danger',armed);
    submit.classList.toggle('primary',!armed);
    submit.textContent=mode==='save'
      ?(armed?'确认覆盖「'+match+'」':overwrite?'覆盖已有预设':'另存为')+(armed?'':(C('alsoFile')?'并导出':'')+(C('alsoSwitch')?'并切换':''))
      :submitLabel;
    for(const b of dialog.querySelectorAll('.saveOptions input,[data-act=fileOnly],[data-act=dismiss]'))b.disabled=pending;
    if(!valid){message='请输入有效名称';tone='warning'}
    else if(armed){
      message='⚠️ 再次点击将直接覆盖酒馆中的「'+match+'」，原内容会自动备份到校墨历史。';tone='warning';
    }else if(overwrite){
      message=(match===original?'将覆盖原预设「'+match+'」，':'酒馆中已有同名预设「'+match+'」，保存将直接覆盖它，')+'点击按钮后二次确认。';tone='warning';
    }else if(mode==='save'){message='将另存为新预设，原预设会保留。';tone='safe';}
    else if(mode==='export'){message='将下载 '+name+'.json，酒馆中的预设保持不变。';}
    else if(match){message='历史中已有同名版本，本次仍会新增独立记录。';tone='warning';}
    else message='将保存一份本地历史版本。';
    status.className='naming-status '+tone;status.textContent=message;
    submit.disabled=pending||blocked;
    input.disabled=pending;
    for(const b of dialog.querySelectorAll('[data-name-choice], [data-act=useOrig]')){
      b.disabled=pending;
      b.classList.toggle('soft',b.dataset.nameChoice===name||b.dataset.act==='useOrig'&&name===original);
    }
  }
  const remember=()=>{touched=true;rememberName?.(input.value);sync()};
  dialog.onchange=sync; input.oninput=remember;
  input.autocomplete='off';
  input.spellcheck=false;
  // A late response must not change the choice while the user is clicking.
  dialog.querySelector('.naming-box').addEventListener('pointerdown',()=>{touched=true},{once:true});
  dialog.querySelector('.naming-box').onclick=e=>{
    const b=e.target.closest('[data-name-choice], [data-act=useOrig]');
    if(!b||pending)return;
    e.preventDefault();e.stopPropagation();
    confirmedOverwrite='';
    const pane=dialog.querySelector('.mb'), top=pane.scrollTop;
    input.value=b.dataset.act==='useOrig'?original:b.dataset.nameChoice;
    remember();
    pane.scrollTop=top;
  };
  sync();
  return {input,refresh(fresh){
    if(!input.isConnected)return;
    const prior=preferred();
    names=[...new Set([...names,...fresh])];
    if(!pending&&!touched&&!confirmedOverwrite&&input.value===prior){
      dialog.querySelector('.naming-choices').innerHTML=optionsHtml();
      input.value=preferred();
    }
    sync();
  }};
}
function draftAudit(d) {
  const entryChanges = changes(withoutPresentation(d.base), withoutPresentation(d.data), d.g);
  const oldRx = Array.isArray(d.base?.extensions?.regex_scripts) ? d.base.extensions.regex_scripts : [];
  const newRx = Array.isArray(d.data?.extensions?.regex_scripts) ? d.data.extensions.regex_scripts : [];
  const oldMap = new Map(oldRx.map((r, i) => [r.id || ('idx:' + i), { r, i }]));
  const newMap = new Map(newRx.map((r, i) => [r.id || ('idx:' + i), { r, i }]));
  const rxChanges = [];
  for (const [k, { r }] of newMap) {
    const prev = oldMap.get(k);
    if (!prev) rxChanges.push({ kind: '新增', name: r.scriptName || '未命名正则' });
    else if (!eq(prev.r, r)) rxChanges.push({ kind: '修改', name: r.scriptName || '未命名正则' });
  }
  for (const [k, { r }] of oldMap) {
    if (!newMap.has(k)) rxChanges.push({ kind: '删除', name: r.scriptName || '未命名正则' });
  }
  const commonOld = oldRx.map((r, i) => r.id || ('idx:' + i)).filter((k) => newMap.has(k));
  const commonNew = newRx.map((r, i) => r.id || ('idx:' + i)).filter((k) => oldMap.has(k));
  if (commonOld.length > 1 && commonOld.join('|') !== commonNew.join('|')) {
    rxChanges.push({ kind: '顺序调整', name: '正则执行顺序已重新排列' });
  }
  const oldLook = carriesLook(d.base) ? packed(d.base) : null;
  const newLook = carriesLook(d.data) ? packed(d.data) : null;
  let lookStatus = '';
  if (!eq(oldLook, newLook)) {
    if (!oldLook && newLook) lookStatus = '已启用条目美化脚本';
    else if (oldLook && !newLook) lookStatus = '已清空并还原为酒馆原生列表';
    else lookStatus = '已更新条目美化 / 归类分组 / 常用开关';
  }
  return { entryChanges, rxChanges, lookStatus };
}

const AI_BRIEF_SAMPLE = {
  purpose: 'RP 角色扮演与持续运行的世界模拟。',
  style: '{{user}} 作为世界中的一名普通参与者；{{char}} 扮演除 {{user}} 外的所有人物，各角色与事件按自身逻辑独立推进，世界持续运行。',
  model: 'Gemini 4n / Gemini 4 系列',
  habits: '偏保守、喜欢强行点亮旧线索、爱当上帝视角剧透或指路、过度迎合/媚 {{user}}、容易替 {{user}} 抢话或代做决定。',
  core: '让模型更像真实人类，捋清容易混淆的逻辑边界，从底层原理解决问题。',
  reject: '拒绝带歪模型、拒绝过度限制模型、拒绝不解决源头只针对单个现象打补丁、拒绝擅自文学润色或堆砌辞藻。',
  method: '从「是什么 → 为什么 → 怎么做」入手；表达简洁克制、直指底层逻辑，避免重复同义句。',
  terms: '统一使用 {{char}} 与 {{user}}；禁止使用「旁白」「小说」「读者」「作者」「扮演」等出戏词汇。',
  extra: '',
};
function aiBriefDialog() {
  if (!w) return;
  const b = book(w);
  if (!b.brief || typeof b.brief !== 'object') b.brief = {};
  if (!Array.isArray(S.briefTemplates)) S.briefTemplates = [];
  const tplOpts = S.briefTemplates.length
    ? '<div class="bar wrap" style="margin-bottom:8px">' +
        sel('briefTplPick', [['', '套用已存总纲模板…'], ...S.briefTemplates.map((t, i) => [String(i), t.name])], '') +
        '<button type="button" class="plain" id="briefTplDel">删除所选模板</button>' +
      '</div>'
    : '';
  const fieldsHtml = BRIEF_FIELDS.map(([k, label, ph]) =>
    '<label class="ab-field"><span>' + esc(label) + '</span>' +
    '<textarea id="ab_' + k + '" rows="' + (k === 'extra' ? 3 : 2) + '" placeholder="' + esc(ph) + '">' + esc(b.brief[k] || '') + '</textarea></label>'
  ).join('');
  pop(
    '给修改 AI 的总纲与注意事项',
    '<p class="note">这里写清楚预设的定位、目标模型、模型惯性、核心红线与术语规范——不会发给酒馆聊天模型，但会在「复制给 AI」和「导出外部 AI 编辑稿」时自动放在最开头，防止外部 AI 改偏或改歪。留空的项不会导出。</p>' +
    '<div class="bar wrap" style="margin:8px 0">' +
      '<button type="button" class="soft" id="abFillSample">填入 RP 预设参考范例</button>' +
      '<button type="button" class="plain" id="abSaveTpl">＋ 存为常用总纲模板</button>' +
      '<button type="button" class="plain" id="abClearAll">清空全部</button>' +
    '</div>' +
    tplOpts +
    '<div class="ab-grid">' + fieldsHtml + '</div>',
    () => {
      changeBook('更新 AI 修改总纲', (bk) => {
        bk.brief = {};
        for (const [k] of BRIEF_FIELDS) {
          const val = ($('#ab_' + k)?.value || '').trim();
          if (val) bk.brief[k] = val;
        }
      });
      if (tab === 0) edit();
      toast('已保存 AI 修改总纲，复制或导出外部编辑稿时将自动附带在开头。');
    },
    '保存总纲',
    true,
  );
  const readForm = () => {
    const out = {};
    for (const [k] of BRIEF_FIELDS) {
      const val = ($('#ab_' + k)?.value || '').trim();
      if (val) out[k] = val;
    }
    return out;
  };
  const writeForm = (obj) => {
    for (const [k] of BRIEF_FIELDS) {
      const el = $('#ab_' + k);
      if (el) el.value = obj?.[k] || '';
    }
  };
  const fillBtn = $('#abFillSample');
  if (fillBtn) fillBtn.onclick = (ev) => {
    ev.stopPropagation();
    const hasAny = Object.keys(readForm()).length > 0;
    if (hasAny && !fillBtn.dataset.armed) {
      fillBtn.dataset.armed = '1';
      fillBtn.textContent = '再次点击确认覆盖当前内容';
      return;
    }
    writeForm(AI_BRIEF_SAMPLE);
    fillBtn.dataset.armed = '';
    fillBtn.textContent = '填入 RP 预设参考范例';
    toast('已填入参考范例，可按需修改后点「保存总纲」。');
  };
  const clearBtn = $('#abClearAll');
  if (clearBtn) clearBtn.onclick = (ev) => {
    ev.stopPropagation();
    if (!clearBtn.dataset.armed) {
      clearBtn.dataset.armed = '1';
      clearBtn.textContent = '再次点击确认清空';
      return;
    }
    writeForm({});
    clearBtn.dataset.armed = '';
    clearBtn.textContent = '清空全部';
  };
  const saveTplBtn = $('#abSaveTpl');
  if (saveTplBtn) saveTplBtn.onclick = (ev) => {
    ev.stopPropagation();
    const data = readForm();
    if (!Object.keys(data).length) return toast('请先填写至少一项内容再存为模板');
    const name = prompt('给这份常用总纲起个名字（如：浮世录 4n 总纲）：', w.name + ' 总纲')?.trim();
    if (!name) return;
    const exist = S.briefTemplates.find((x) => x.name === name);
    if (exist) exist.data = data;
    else S.briefTemplates.push({ name, data });
    schedule();
    toast('已存为常用总纲模板「' + name + '」');
  };
  const pickSel = $('#briefTplPick');
  if (pickSel) pickSel.onchange = () => {
    const idx = pickSel.value;
    if (idx === '') return;
    const t = S.briefTemplates[Number(idx)];
    if (t) {
      writeForm(t.data);
      toast('已套用模板「' + t.name + '」');
    }
  };
  const delTplBtn = $('#briefTplDel');
  if (delTplBtn) delTplBtn.onclick = (ev) => {
    ev.stopPropagation();
    const idx = $('#briefTplPick')?.value;
    if (idx === '' || idx == null) return toast('请先在左侧下拉框选中要删除的模板');
    const removed = S.briefTemplates.splice(Number(idx), 1)[0];
    schedule();
    dismiss();
    aiBriefDialog();
    if (removed) toast('已删除模板「' + removed.name + '」');
  };
}

function saveDialog(fileOnly=false, opts={}) {
 if(!w)return openDialog();
 finish();
 const d=w,orig=d.source,pm=manager(),only=fileOnly||!pm?.savePreset;
 const ai=book(d).list.filter(a=>a.kind==='ai');
 const ready=ai.filter(a=>!anchor(d,a).status);
 const pendingList=book(d).list.filter(a=>a.kind!=='private'&&anchor(d,a).status);
 const pending=pendingList.length;
 const alivePending=pendingList.filter(a=>!!by(d.data,a.id));
 const lostQuotePending=alivePending.filter(a=>!!a.quote);
 const pendingBox=pending?(`<div class="jm-pending-box"><div class="bar wrap"><span>⚠️ <b>${pending}</b> 项使用说明或 AI 指引待复核（未确认前本次不会发布）</span><i></i>${alivePending.length?button('confirmAllPending',lostQuotePending.length?`✓ 一键全部确认（含 ${lostQuotePending.length} 项失效选文转为整条）`:`✓ 一键全部确认仍适用（${alivePending.length} 项）`,'soft jm-note-confirm',only?'1':'0'):''}</div><details class="jm-pending-details"${opts.openPending?" open":""}><summary>展开逐条查看 / 单独确认（${pending} 项）</summary><div class="jm-pending-list">${pendingList.map(a=>{const p=by(d.data,a.id),loc=anchor(d,a),txt=(a.text||'').replace(/\s+/g,' ');return `<div class="jm-pending-row"><div class="jm-pending-info"><b>${esc(p?p.name:'[原条目已移除]')}</b> <span class="badge">${esc(commentKind[a.kind])}</span> <small>${esc(loc.status)}</small><div class="jm-pending-txt">${esc(txt.slice(0,68)+(txt.length>68?'…':''))}</div></div><div class="jm-pending-acts">${p?button('confirmOnePending','✓ 确认','soft',a.key+(only?'|1':'|0')):''}${p?button('jumpPendingNote','去查看','plain',a.id):''}</div></div>`;}).join('')}</div></details></div>`):'';
 const ordList = order(d.data, d.g);
 const ordSet = new Set(ordList.map(e => e.identifier));
 const totalP = (d.data.prompts || []).length;
 const enP = ordList.filter(e => e.enabled).length;
 const disP = ordList.length - enP;
 const unP = (d.data.prompts || []).filter(p => !ordSet.has(p.identifier)).length;
 const rxList = Array.isArray(d.data.extensions?.regex_scripts) ? d.data.extensions.regex_scripts : [];
 const rxDis = rxList.filter(r => r.disabled).length;
 const rxPreview = rxList.length
   ? rxList.slice(0, 6).map(r => (r.disabled ? '[停]' : '') + (r.scriptName || '未命名')).join('、') + (rxList.length > 6 ? ` 等共 ${rxList.length} 条` : '')
   : '无';
 const pubNotes = book(d).list.filter(a => a.kind === 'public' && !anchor(d, a).status).length;
 const lookCfg = carriesLook(d.data) ? packed(d.data) : null;
 const lookSummary = lookCfg
   ? `已包含（风格：${lookCfg.style || '默认'} · 隐藏 ${(lookCfg.rows || []).filter(r => r.hidden).length} 条 · 常用开关 ${(lookCfg.rows || []).filter(r => r.quick).length} 条 · 归类分组 ${new Set((lookCfg.rows || []).map(r => r.group).filter(Boolean)).size} 组）`
   : '未启用（酒馆原生列表）';
 const audit = draftAudit(d);
 const totalOps = audit.entryChanges.length + audit.rxChanges.length + (audit.lookStatus ? 1 : 0);
 const entryDiffHtml = audit.entryChanges.length
   ? audit.entryChanges.slice(0, 6).map((x) => `${esc(x.name)}（${esc(x.kind)}）`).join('、') + (audit.entryChanges.length > 6 ? ` 等共 ${audit.entryChanges.length} 项` : '')
   : '无改动';
 const rxDiffHtml = audit.rxChanges.length
   ? audit.rxChanges.map((x) => `[${esc(x.kind)}] ${esc(x.name)}`).join('、')
   : '无改动';
 const manifestCard = `<div class="jm-save-manifest">
   <div class="bar"><b>保存前最终复核（本轮草稿变动：${totalOps} 项）</b><i></i>${button('goSummary', '去「本次修改」逐条细看', 'plain')}</div>
   <ul>
     <li><b>条目与参数改动：</b>${entryDiffHtml}</li>
     <li><b>正则与状态栏美化改动：</b>${rxDiffHtml}</li>
     <li><b>条目美化改动：</b>${audit.lookStatus ? esc(audit.lookStatus) : '无改动'}</li>
   </ul>
   <div class="jm-manifest-sep"></div>
   <b>本次${only ? '导出' : '保存 / 导出'}包含的完整内容</b>
   <ul>
     <li><b>预设条目：</b>共 ${totalP} 条（已启用 ${enP} 条 · 已禁用 ${disP} 条 · 未插入顺序 ${unP} 条）</li>
     <li><b>预设内嵌正则（含状态栏美化）：</b>共 ${rxList.length} 条${rxDis ? `（含停用 ${rxDis} 条）` : ''} — ${esc(rxPreview)}</li>
     <li><b>酒馆条目美化脚本：</b>${esc(lookSummary)}</li>
     <li><b>公开使用说明：</b>${pubNotes} 条${ready.length ? ` · 外部 AI 指引 ${ready.length} 条` : ''}（私人批注与本地自定义方案默认存本机、不写入预设；开启多端同步或完整备份时会一并包含）</li>
   </ul>
 </div>`;
 const flags = manifestCard + '<div class="saveOptions">'+
 ((rxList.length||(!only&&d.disk?.extensions?.regex_scripts?.length)) ? box('includeRegex', `带上草稿正则（${rxList.length} 条）。取消勾选时，同名保存保留酒馆原正则，另存或单独导出不带正则`, true) : '') +
 (lookCfg ? box('includeLook', '确认写入/导出酒馆条目美化脚本（取消则本次按原生列表保存）', true) : '') +
 (only?'':box('alsoFile','同时导出 JSON',false)+box('alsoSwitch','保存后切换',S.switchAfter!==false))+
 (ready.length?box('carryAI','随预设携带外部 AI 指引（文件接收者也能读取）',true):'')+
 (only?'':note('同名保存会保护其他脚本和正则。修改或删除已有正则时会请你确认。另存新名称、单独导出使用当前草稿。'))+
 (carriesLook(d.data)||book(d).list.some(a=>a.kind==='public')?note('酒馆列表美化、常用开关和使用说明依赖酒馆助手运行预设脚本。只授权你信任的脚本。'):'')+
 pendingBox+
 '</div><div class="bar wrap">'+(only?'':button('fileOnly','仅导出 JSON'))+button('aiBrief','编辑 AI 总纲','plain')+button('downloadBrief','导出外部 AI 编辑稿','plain')+'</div>';
 const kind=only?'export':'save';
 const memo=namingDrafts.get(d)||{};
 const selected=memo[kind];
 const same=selected&&selected.base===d.name&&selected.source===orig;
 const dialog=namedDialog({
  seed:opts.name??(same?selected.name:(d.jmUseOriginal&&orig?orig:undefined)),
  rememberName(value){
   memo[kind]={base:d.name,source:orig,name:value};namingDrafts.set(d,memo);
   if(!only){
    const useOriginal=!!orig&&value.trim()===orig;
    if(!!d.jmUseOriginal!==useOriginal){d.jmUseOriginal=useOriginal;schedule()}
   }
  },
  title:only?'导出预设':'保存与导出',id:only?'exportName':'saveName',base:d.name,original:orig||d.name,mode:only?'export':'save',
  current:only&&!!orig&&eq(d.data,d.disk),
  occupied:presets().map(p=>p.name),submitLabel:only?'下载 JSON':'另存为并切换',extra:flags,
  async action(name, allowOverwrite=false){
   if(w!==d)throw Error('草稿发生变化，已取消');
   const id=modalId, candidate=output(d,C('carryAI')), stateBefore=clone(d.data);
   const keepRegex=!!$('#includeRegex')&&!C('includeRegex');
   if (keepRegex && candidate.extensions) delete candidate.extensions.regex_scripts;
   if ($('#includeLook') && !C('includeLook')) writeLook(candidate, { ...readLook(d), publish: false });
   if (candidate.extensions) {
     if (Array.isArray(candidate.extensions.regex_scripts) && !candidate.extensions.regex_scripts.length) delete candidate.extensions.regex_scripts;
     if (!Object.keys(candidate.extensions).length) delete candidate.extensions;
   }
   validate(candidate);
   if(only){download(name.replace(/\.json$/i,'')+'.json',candidate);return}
   const file=C('alsoFile'),sw=C('alsoSwitch');
   if(!candidate.prompts.length)throw Error('预设为空，请先加入条目');
   const curr=await serverList();
   const match=[...curr.keys()].find(n=>n.toLowerCase()===name.toLowerCase());
   const targetName=match||name;
   if(match&&!allowOverwrite){
    dialog.refresh([...curr.keys()]);
    throw Error('酒馆中已存在同名预设「'+match+'」，请再次点击确认覆盖。');
   }
   const unchanged=()=>w===d&&modalId===id&&eq(stateBefore,d.data)&&V('saveName').trim().toLowerCase()===targetName.toLowerCase();
   if(!unchanged())throw Error('草稿发生变化，已取消');
   const preserved=match&&protectScripts(d,candidate,targetName,curr.get(match),!!$('#includeLook')&&!C('includeLook'));
   const keepPending=match&&protectRegex(d,candidate,targetName,curr.get(match),keepRegex?'keep':'save');
   if(!match&&livePreset(targetName))throw Error('当前预设仍未同步，已停止写入，请重试。');
   if(match)record(d,'覆盖前备份 · '+targetName,'auto',curr.get(match));
   record(d,'准备写入 · '+targetName,'auto',candidate);
   saveMarginMirror(d, targetName);
   await flush();
   await verifyTarget(d,targetName,curr.get(match));
   if(!unchanged())throw Error('已取消保存');
   name=targetName;
   await pm.savePreset(name,clone(candidate),{skipUpdate:!sw});
   if(!sw){
    const {presets:allPresets,preset_names:names}=pm.getPresetList();
    if(Object.hasOwn(names,name))allPresets[names[name]]=clone(candidate);
    else{
     const index=allPresets.push(clone(candidate))-1;names[name]=index;
     document.querySelector('#settings_preset_openai')?.append(new Option(name,String(index)));
    }
   }
   if (file) {
     const hasStPopup = () => {
       const nodes = document.querySelectorAll('dialog.popup[open], dialog[open]:not(#jiaomo *), .dialogue_popup:not([style*="display: none"])');
       return [...nodes].some(el => !el.closest('#jiaomo') && el.offsetParent !== null || el.matches('dialog[open]'));
     };
     const triggerDownload = () => download(name + '.json', candidate);
     if (sw) {
       setTimeout(async () => {
         if (hasStPopup()) {
           toast('请先处理酒馆弹窗，完成后将自动弹出 JSON 保存窗口。');
           const deadline = Date.now() + 180000;
           while (hasStPopup() && Date.now() < deadline) {
             await new Promise(r => setTimeout(r, 180));
           }
           await new Promise(r => setTimeout(r, 120));
         }
         triggerDownload();
       }, 380);
     } else {
       triggerDownload();
     }
   }
   S.switchAfter=sw;
   namingDrafts.delete(d);
   d.jmUseOriginal=!!orig&&name===orig;
   d.source=d.name=name;d.disk=clone(candidate);
   saveMarginMirror(d, name);
   if ((sw || name === liveName()) && carriesLook(candidate)) {
     syncLiveLook(candidate);
   }
   if(eq(d.data,stateBefore)){
     const prev=readLook(d);d.data=clone(candidate);
     if(keepPending)copyField(d.data,stateBefore,'regex_scripts');
     d.appearance={...prev,stamp:JSON.stringify(packed(candidate))};
   }
   record(d,'已保存 · '+name);await flush();render();
   toast('已写入酒馆 · '+name+(keepPending?'，正则修改仍在草稿中':'')+(preserved?'，已同步酒馆脚本库':'')+(file?'，已导出':''));
  }
 });
 if (typeof opts.name === 'string') {
  const inp = $(only ? '#exportName' : '#saveName');
  if (inp) {
   inp.value = opts.name;
   inp.dispatchEvent(new Event('input', { bubbles: true }));
  }
 }
 if (opts.checks && typeof opts.checks === 'object') {
  for (const [cid, val] of Object.entries(opts.checks)) {
   const cb = $('#' + cid);
   if (cb && typeof val === 'boolean') cb.checked = val;
  }
 }
 dialog.input.dispatchEvent(new Event('change',{bubbles:true}));
 if (typeof opts.scrollTop === 'number' && opts.scrollTop > 0) {
  const restore = () => { const mb = dialog.input.closest('.mb'); if (mb?.isConnected) mb.scrollTop = opts.scrollTop; };
  restore();
  requestAnimationFrame(restore);
 }
 if(!only)serverList().then(list=>dialog.refresh([...list.keys()])).catch(()=>{});
}
function exportDialog(){return saveDialog(true)}

function parameterEditor() {
  parameterPage = true;
  tab = 0;
  const defs = {
    temperature: ['温度', '越高越随机，模型支持范围各异。'],
    top_p: ['Top P · 核采样', '控制候选词概率总和。'],
    top_k: ['Top K · 候选数量', '限制候选词数量。'],
    top_a: ['Top A', '部分后端支持的采样参数。'],
    min_p: ['Min P', '相对于最可能词的最低概率。'],
    frequency_penalty: ['频率惩罚', '减少高频重复词。'],
    presence_penalty: ['存在惩罚', '鼓励引入新内容。'],
    repetition_penalty: ['重复惩罚', '减少重复生成。'],
    openai_max_context: ['上下文上限', '发送给模型的上下文 Token 上限。'],
    openai_max_tokens: ['回复上限', '单次生成的 Token 上限。'],
    stream_openai: ['流式回复', '边生成边显示。'],
    seed: ['随机种子', '部分服务用于复现，-1 通常表示随机。'],
    reasoning_effort: ['推理强度', '不同模型支持不同档位；自动由服务决定。'],
    wi_format: ['世界书模板', '包装世界书内容，{0} 代表世界书正文。'],
    scenario_format: ['场景模板', '包装角色卡的场景描述。'],
    personality_format: ['性格模板', '包装角色卡的性格说明。'],
    new_chat_prompt: ['新聊天', '新对话开始时发送的提示。'],
    new_group_chat_prompt: ['新群聊', '群聊开场提示，group 宏填充参与者。'],
    new_example_chat_prompt: ['示例聊天', '标识角色卡示例对话的提示。'],
    continue_nudge_prompt: ['继续提示', '点击继续生成时发送。'],
    impersonation_prompt: ['代写提示', '请求模型代写用户消息时发送。'],
    send_if_empty: ['空消息替代', '用户发送空消息时使用。'],
  };
  const known = Object.keys(defs).filter(
    (k) => Object.hasOwn(w.data, k) && ['string', 'number', 'boolean'].includes(typeof w.data[k]),
  );
  const renderField = (k) => {
    const v = w.data[k],
      [name, desc] = defs[k];
    let control;
    if (k === 'reasoning_effort') {
      const choices = [
        ['auto', '自动'],
        ['min', '最低'],
        ['low', '低'],
        ['medium', '中'],
        ['high', '高'],
        ['max', '最高'],
      ];
      // Source values are read from the installed Tavern if it exposes additional choices.
      const names = { none: '关闭', minimal: '极低', xhigh: '极高', maximum: '最高', minimum: '最低' };
      for (const o of document.querySelectorAll('#openai_reasoning_effort option'))
        if (!choices.some((x) => x[0] === o.value)) choices.push([o.value, names[o.value] || o.textContent]);
      if (!choices.some((x) => x[0] === String(v))) choices.push([v, '原设置（' + v + '）']);
      control = sel(k, choices, v);
    } else if (typeof v === 'boolean') control = box(k, '启用', v);
    else if (typeof v === 'number')
      control = '<input id="' + esc(k) + '" type="number" step="any" value="' + esc(v) + '">';
    else control = area(k, v, 3);
    return (
      '<label class="field paramField"><b>' + esc(name) + ' ' + helpTip(desc) + '</b>' + control + '</label>'
    );
  };
  const basic = known.filter((k) => Object.keys(defs).indexOf(k) <= 12),
    templates = known.filter((k) => !basic.includes(k));
  $('main').innerHTML =
    '<div class="title">' +
    button('returnEdit', '← 返回正文', 'soft') +
    '<h2>预设设置</h2><i></i><small>修改自动保存到草稿</small>' +
    button('native', '酒馆原生设置') +
    '</div><div class="scrollpad params-page"><h3>生成参数</h3><div class="param-grid">' +
    basic.map(renderField).join('') +
    '</div><details open><summary>提示词模板（' +
    templates.length +
    '项）</summary><p class="muted">这些内容由酒馆在组装消息时使用。无需调整时保留原值。</p><div class="param-grid templates">' +
    templates.map(renderField).join('') +
    '</div></details><details><summary>高级设置</summary><p>所有原始字段都保留在预设里。</p>' +
    button('fullJson', '编辑完整 JSON') +
    '</details></div>';
  $('.params-page').addEventListener('change', (e) => {
    const k = e.target.id;
    if (!known.includes(k)) return;
    try {
      transact('预设参数 · ' + defs[k][0], (d) => {
        const v = d[k];
        if (typeof v === 'number') {
          if (V(k) === '' || !Number.isFinite(+V(k))) throw Error('请输入有效数值');
          d[k] = +V(k);
        } else if (typeof v === 'boolean') d[k] = C(k);
        else d[k] = k === 'reasoning_effort' ? V(k) : lineEnd(V(k), v);
      });
    } catch (e) {
      warn(e);
      parameterEditor();
    }
  });
}
function rawEditor(one = false) {
  if (one) guard();
  const v = one ? pNow() : w.data;
  pop(
    one ? '编辑条目字段' : '完整预设 JSON',
    note('含未识别字段。仅修改你了解的设置，分享前检查私有参数。') + area('jsonedit', json(v), 20),
    () => {
      let x = E.parse(V('jsonedit'));
      if (one) {
        if (x.identifier !== w.id) throw Error('条目标识受保护');
        transact('编辑原始字段', (d) => (d.prompts[d.prompts.indexOf(pNow())] = x), w, true);
      } else {
        validate(x);
        transact('完整 JSON 编辑', () => (w.data = x), w, true);
      }
      resetReview();
      render();
    },
    '应用到草稿',
    true,
  );
}
function summary() {
  const audit = draftAudit(w);
  const arr = audit.entryChanges;
  const rxArr = audit.rxChanges;
  const total = arr.length + rxArr.length + (audit.lookStatus ? 1 : 0);
  const text = [
    ...arr.map((item) => '• [条目] ' + item.name + '　' + item.kind),
    ...rxArr.map((item) => '• [正则] ' + item.name + '　' + item.kind),
    ...(audit.lookStatus ? ['• [条目美化] ' + audit.lookStatus] : []),
  ].join('\n');
  const rxSection = rxArr.length
    ? '<h3 style="margin:14px 0 6px">正则与状态栏美化改动（' + rxArr.length + ' 项）</h3>' +
      rxArr.map((r) => '<div class="bar report"><b>' + esc(r.name) + '</b><span>' + esc(r.kind) + '</span><i></i>' + button('regex', '去正则工坊查看', 'plain', r.name) + '</div>').join('')
    : '';
  const lookSection = audit.lookStatus
    ? '<h3 style="margin:14px 0 6px">条目美化改动</h3><div class="bar report"><b>酒馆条目美化脚本</b><span>' + esc(audit.lookStatus) + '</span><i></i>' + button('design', '去条目美化查看', 'plain') + '</div>'
    : '';
  $('main').innerHTML =
    '<div class="title"><h2>本次修改（草稿最终操作总览）</h2><small>' +
    esc(stamp(w.start)) +
    ' 至今</small><i></i>' +
    button('save', '确认无误 · 去保存与导出', 'primary') +
    button('copySummary', '复制清单') +
    button('ops', '操作记录') +
    button('archive', '归档本轮，继续编辑', '', '', archiveInfo()) +
    '</div><div class="scrollpad"><p>共 ' +
    total +
    ' 项最终变动（条目/参数 ' + arr.length + ' 项 · 正则/状态栏 ' + rxArr.length + ' 项' + (audit.lookStatus ? ' · 条目美化已改' : '') + '）　·　多次改写只显示最终结果</p>' +
    (arr.length ? '<h3 style="margin:10px 0 6px">条目与参数改动（' + arr.length + ' 项）</h3>' : '') +
    arr
      .map(
        (row, i) =>
          '<div class="bar report"><b>' +
          esc(row.name) +
          '</b><span>' +
          esc(row.kind) +
          '</span><i></i>' +
          button('seeChange', '核对', '', i) +
          (row.id ? button('undoEntry', '恢复此项', '', i) : '') +
          '</div>',
      )
      .join('') +
    rxSection +
    lookSection +
    (!total ? note('目前和打开时一致。之前的写法可从操作记录找回。') : '') +
    helpTip('这里汇总当前草稿相对于打开时的全部最终操作（含条目、正则、状态栏美化与条目美化）。核对无误后点上方「确认无误 · 去保存与导出」写入酒馆。') +
    '</div>';
  listId = { arr, text };
}
async function snapshot() {
  const d=w, id=modalId;
  finish();
  const rows=await db.titles();
  if(w!==d||modalId!==id)return;
  const occupied=[...new Set([...rows,...tasks].filter(r=>r.key===d.key&&r.type==='manual').map(r=>r.label))];
  namedDialog({
    title:'保存本地版本',id:'version',base:d.name,original:d.name,occupied,mode:'local',
    submitLabel:'保存版本',
    extra:area('remark','',4)+note('可记录试跑表现。手动版本不按时间清理。'),
    action(name){
      if(w!==d)throw Error('草稿已变更');
      record(d,name,'manual',d.data,V('remark'));
      schedule(10);
      if(tab===3)history();
      toast('已加入版本历史');
    }
  });
}
function archive(drop = false) {
  return ask(
    drop ? '仅移除本地草稿 · ' + w.name : '归档本轮并开始新一轮',
    drop ? '仅移除这份校墨草稿，保留起始和最终版本。不会删除酒馆预设、其他对比稿或收藏。' : archiveInfo(),
    async () => {
      finish();
      const d = w;
      trails.delete(d);
      record(d, '本次修改 · 起始版', 'archive', d.base);
      record(d, '本次修改 · 最终版', 'archive', d.data, '', { before: clone(d.base) });
      S.expiry[d.session] = Date.now();
      Object.assign(d, {
        session: uid(),
        start: Date.now(),
        base: clone(d.data),
        undo: [],
        redo: [],
        reviews: {},
        audit: {},
        right: {},
        changed: false,
      });
      if (drop) {
        S.docs = S.docs.filter((x) => x !== d);
        w = S.docs[0];
        S.active = w?.key || '';
      }
      tab = 0;
      reset();
      render();
      await flush();
    },
  );
}
async function history() {
  finish();
  await flush();
  const rows = await db.titles();
  if (tab !== 3) return;
  historyRows = rows.sort((a, b) => b.time - a.time);
  $('main').innerHTML =
    '<div class="title"><h2>历史</h2>' +
    sel(
      'histType',
      [
        ['all', '当前预设全部'],
        ['op', '操作记录'],
        ['auto', '自动版本'],
        ['archive', '本次修改归档'],
        ['saved', '手动与加星'],
        ['every', '所有预设'],
      ],
      histFilter || 'all',
    ) +
    '<i></i>' +
    button('snapshot', '保存版本', 'primary') +
    button('backup', '完整备份 · 全部校墨数据') +
    '</div><div class="scrollpad"><input id="histQuery" placeholder="搜索旧句、版本名或备注"><div class="bar wrap" id="histBatchBar" style="margin:8px 0 6px;gap:6px;align-items:center"><small id="histCount"></small><i></i>' +
    button('histCleanAuto', '清理操作与自动记录', 'soft') +
    button('histCleanByPreset', '按预设清理…', '') +
    button('histCleanFiltered', '清理当前筛选', 'plain') +
    '</div><div id="histRows"></div></div>';
  histLimit = 200;
  histList();
}
let searchRevision = 0, histLimit = 200, histLastRows = [];
function histList() {
  renderHistory(++searchRevision).catch(warn);
}
async function renderHistory(rev) {
  const el = $('#histRows');
  if (!el) return;
  let q = V('histQuery'),
    type = V('histType');
  let rows = historyRows.filter(
    (r) =>
      type === 'every' ||
      (r.key === w.key &&
        (type === 'all' || r.type === type || (type === 'saved' && (r.star || r.type === 'manual')))),
  );
  if (q) {
    el.textContent = '正在查找历史正文…';
    await new Promise((done) => setTimeout(done, 180));
    const matches = [];
    for (let i = 0; i < rows.length; i += 12) {
      if (rev !== searchRevision || !el.isConnected) return;
      const chunk = rows.slice(i, i + 12);
      const found = await Promise.all(
        chunk.map(async (r) => {
          if ([r.name, r.label, r.note].join(' ').includes(q)) return true;
          const rec = await db.one(r.id);
          if (!rec) return false;
          return [rec.data, rec.after, rec.before].some((d) =>
            d?.prompts.some((p) => textOf(p).includes(q) || String(p.name || '').includes(q)),
          );
        }),
      );
      matches.push(...chunk.filter((_, i) => found[i]));
    }
    rows = matches;
  }
  if (rev !== searchRevision || !el.isConnected) return;
  histLastRows = rows;
  const hc = $('#histCount');
  if (hc) {
    const autoN = rows.filter((r) => !r.star && (r.type === 'op' || r.type === 'auto')).length;
    hc.textContent = '共 ' + rows.length + ' 条（其中未加星操作/自动 ' + autoN + ' 条）';
  }
  const shown = rows.slice(0, histLimit);
  $('#histRows').innerHTML =
    shown
      .map((r) => {
        let t = expires(r);
        return `<div class="report"><div class="bar">${button('star', r.star ? '★' : '☆', 'plain big', r.id)}<b>${esc(r.label)}</b><i></i>${button('histOpen', '查看 / 取回', '', r.id)}${button('histRemove', '删除', 'plain', r.id)}</div><small>${esc(r.name)} · ${stamp(r.time)} · ${t ? '预计清理 ' + stamp(t) : r.type === 'op' && !S.expiry[r.session] ? '编辑中' : '不自动清理'}</small><div>${esc(r.note)}</div></div>`;
      })
      .join('') +
      (rows.length > shown.length ? '<div class="bar" style="justify-content:center;margin:10px 0">' + button('histMore', '显示更多（还剩 ' + (rows.length - shown.length) + ' 条）', 'soft') + '</div>' : '') ||
    note('暂无匹配记录。手动保存或编辑后可在这里找回旧稿。');
}
function histOpen(r) {
  activeHist = r;
  const options = [['data', r.type === 'op' ? '操作前' : '保存时']];
  if (r.after) options.push(['after', '操作后']);
  if (r.before) options.push(['before', '打开时']);
  pop(
    r.label,
    sel('histData', options, 'data') +
      '<div id="hScriptFiles"></div><div id="hChoices"></div><div class="bar wrap">' +
      button('histCompare', '对比当前条目', 'soft') +
      button('histAs', '作为新草稿') +
      button('histRestore', '恢复整份') +
      button('histExport', '导出此版') +
      '</div><pre id="hText"></pre><div id="hChanges"></div>',
    null,
    '',
    true,
  );
  function fill() {
    let d = r[V('histData')];
    const scripts=scriptFiles(d);
    $('#hScriptFiles').innerHTML=scripts.length?'<div class="bar wrap">'+sel('historyScript',scripts.map((item,i)=>[String(i),item.path]),'0')+button('histScript','仅导出此脚本','soft')+'</div>':note('此版本没有预设脚本');
    $('#hChoices').innerHTML = sel(
      'hId',
      sorted(d).map((p) => [p.identifier, p.name || p.identifier]),
      by(d, r.focus) ? r.focus : w.id,
    );
    const preview = () => {
      $('#hText').textContent = textOf(by(d, V('hId')));
    };
    $('#hId').onchange = preview;
    preview();
    $('#hChanges').innerHTML = note(
      '与当前草稿的差异\n' +
        changes(withoutPresentation(d), withoutPresentation(w.data), w.g)
          .map((c) => c.name + ' · ' + c.kind)
          .join('\n'),
    );
  }
  $('#histData').onchange = fill;
  fill();
}
async function backup() {
  finish();
  await queue;
  const h = await db.all(),
    all = new Map(h.concat(tasks).map((t) => [t.id, t]));
  download('校墨_全部数据备份_' + Date.now() + '.json', {
    format: 'jiaomo-backup-1',
    workspace: S,
    history: [...all.values()],
  });
}
function restoreBackup() {
  chooseFile(async (s) => {
    const x = E.parse(s);
    if (x?.format !== 'jiaomo-backup-1' || !Array.isArray(x.workspace?.docs) || !Array.isArray(x.history))
      throw Error('请选择「下载校墨完整备份 JSON」导出的文件，预设 JSON 请在「打开」中导入。');
    for (const d of x.workspace.docs) {
      validate(d.data);
      validate(d.base);
    }
    for (const r of x.history) {
      validate(r.data);
      if (r.after) validate(r.after);
      if (r.before) validate(r.before);
    }
    ask(
      '从备份追加副本',
      '将导入 ' +
        x.workspace.docs.length +
        ' 份草稿、' +
        x.history.length +
        ' 条历史和 ' +
        x.workspace.items.length +
        ' 项收藏。以独立副本加入，不覆盖当前稿。',
      async () => {
        const map = new Map(),
          id = (k) => (k ? (map.has(k) ? map.get(k) : (map.set(k, uid()), map.get(k))) : k);
        for (const d of x.workspace.docs) {
          d.key = id(d.key);
          d.session = id(d.session);
          d.name += ' · 恢复';
          d.source = '';
          d.disk = null;
          d.undo = [];
          d.redo = [];
          if (d.audit)
            d.audit = Object.fromEntries(
              Object.entries(d.audit).map(([key, v]) => {
                const [peer, i, j] = JSON.parse(key);
                return [JSON.stringify([id(peer), i, j]), v];
              }),
            );
          if (d.right.key) d.right.key = id(d.right.key);
          book(d);
          S.docs.push(d);
        }
        for (const r of x.history) {
          r.key = id(r.key);
          r.session = id(r.session);
          r.id = uid();
          tasks.push(r);
        }
        for (const [k, v] of Object.entries(x.workspace.expiry)) S.expiry[id(k)] = v;
        for (const item of x.workspace.items) {
          item.id = uid();
          S.items.push(item);
        }
        if (!w) {
          w = S.docs[0];
          S.active = w?.key || '';
        }
        await flush();
        render();
        toast('已追加独立副本，保留当前界面偏好');
      },
    );
  });
}
function collect() {
  let rg = currentRange('a'),
    a = chosen().map(clone);
  if (rg && !selected.size)
    a = [E.make(pNow().name + ' · 选段', (tab === 1 ? view.a : textOf(pNow())).slice(...rg))];
  if (!a.length) return toast('请先选择要收藏的条目');
  panel(
    '加入资料库',
    field('itemName', '名称', a.length > 1 ? w.name + ' · ' + a.length + ' 项' : a[0].name) +
      field('tag', '标签', '') +
      field('source', '来源', w.name) +
      area('memo', '', 3) +
      helpTip('按当前顺序收藏选中的内容，私人备注不写进预设。'),
    () => {
      S.items.unshift({
        id: uid(),
        name: V('itemName'),
        tags: V('tag'),
        source: V('source'),
        note: V('memo'),
        entries: a,
      });
      schedule();
      toast('已收藏');
    },
  );
}
let basket = [];
function library() {
  $('main').innerHTML =
    '<div class="title"><h2>资料库</h2><i></i>' +
    button('libSave', '收藏整份预设') +
    button('libNew', '新建素材') +
    button('backup', '完整备份 · 全部校墨数据') +
    '</div><div class="body"><div class="scrollpad grow"><input id="libFind" placeholder="搜索名称、正文、标签或来源"><div id="items"></div></div><div class="bucket"><h3>临时拼接</h3><div id="basket"></div></div></div>';
  libItems();
  bucket();
}
function libItems() {
  $('#items').innerHTML =
    S.items
      .filter((t) => JSON.stringify(t).includes(V('libFind')))
      .sort((a, b) => Number(!!b.pin) - Number(!!a.pin))
      .map(
        (t) =>
          '<div class="report"><b>' +
          esc((t.pin ? '★ ' : '') + t.name) +
          '</b><p class="muted">' +
          esc([t.tags, t.source, t.note].filter(Boolean).join(' · ')) +
          '</p><div class="bar wrap">' +
          (t.data
            ? button('libOpen', '打开副本', 'soft', t.id)
            : button('libAdd', '加入拼接', 'soft', t.id)) +
          button('libInfo', '查看 / 编辑', '', t.id) +
          button('libPin', '置顶', 'plain', t.id) +
          button('libDownload', '导出', 'plain', t.id) +
          button('libDelete', '删除', 'plain', t.id) +
          '</div></div>',
      )
      .join('') || note('选择条目或一段文字，点「收藏」。默认保存在当前浏览器中，开启多端同步或完整备份时会一并包含。');
}
function bucket() {
  $('#basket').innerHTML =
    basket
      .map(
        (p, i) =>
          '<div class="bar">' +
          button('piece', p.name || '选段', 'entry', i) +
          button('up', '↑', 'plain', i) +
          button('down', '↓', 'plain', i) +
          button('minus', '×', 'plain', i) +
          '</div>',
      )
      .join('') +
    (basket.length
      ? button('assemble', '整理并插入', 'primary')
      : note('可从多个收藏反复加入内容，再调整顺序。'));
}
function assemble() {
  pop(
    '整理并插入',
    sel('dest', options(), w.key) +
      '<div id="assemTarget"></div>' +
      sel('putMode', ['逐项新建', '合为新条目', '追加到目标正文', '插到目标正文前'], '逐项新建') +
      area('assembly', basket.map(textOf).join('\n\n'), 10) +
      helpTip('逐项新建按临时列表原内容写入，其他方式使用上方可编辑的拼接稿。新建条目默认关闭。'),
    () => {
      let d = doc(V('dest')),
        id = V('destid'),
        mode = V('putMode'),
        s = V('assembly');
      transact(
        '资料库拼接',
        () => {
          if (mode === '逐项新建') {
            let after = id;
            for (let p of basket) {
              let v = builtin(p) ? E.make(p.name, textOf(p)) : clone(p);
              v.identifier = uid();
              addPrompt(v, d, after, false);
              after = v.identifier;
            }
          } else if (mode === '合为新条目') addPrompt(E.make('拼接条目', s), d, id, false);
          else {
            guard(id, d);
            let p = by(d.data, id);
            p.content = mode === '追加到目标正文' ? [textOf(p), s].join('\n\n') : [s, textOf(p)].join('\n\n');
          }
        },
        d,
        true,
      );
      basket = [];
      switchDoc(d.key);
    },
    '插入草稿',
    true,
  );
  const fill = () => ($('#assemTarget').innerHTML = sel('destid', ids(doc(V('dest'))), doc(V('dest')).id));
  fill();
  $('#dest').onchange = fill;
}
function formatDialog() {
  const arr = chosen().filter((p) => !p.marker && !w.locks.includes(p.identifier));
  if (!arr.length) throw Error('没有可编辑的条目');
  const rg = tab === 0 && arr.length === 1 && arr[0] === pNow() ? currentRange('a') : null;
  panel(
    '一键排版',
    helpTip('只处理普通正文。跳过代码块、宏所在行、标签、列表、缩进敏感内容和 <noformat> 保护区。先检查预览。') +
      '<div class="bar wrap">段间 ' +
      sel(
        'blank',
        [
          [-1, '保留'],
          [0, '不空行'],
          [1, '空一行'],
          [2, '空两行'],
          [3, '跟随当前正文'],
        ],
        S.fmt?.blank ?? 1,
      ) +
      ' 缩进 ' +
      sel(
        'indent',
        [
          [0, '不增加'],
          [1, '一格'],
          [2, '两格'],
        ],
        S.fmt?.indent ?? 0,
      ) +
      box('trim', '清理多余空白', S.fmt?.trim ?? true) +
      '</div>' +
      note(rg ? '仅排版选区' : '共 ' + arr.length + ' 项，将记住这次设置。') +
      '<div id="fmt"></div>',
    () => {
      S.fmt = params();
      const pairs = result();
      transact(
        '排版',
        () =>
          pairs.forEach(([p, s]) => {
            if (s !== textOf(p)) p.content = s;
          }),
        w,
        true,
      );
      render();
      schedule();
    },
    '应用排版',
    true,
  );
  function params() {
    return { blank: +V('blank'), indent: +V('indent'), trim: C('trim') };
  }
  function result() {
    let settings = params();
    if (settings.blank === 3) settings.blank = /\n\s*\n/.test(textOf(pNow())) ? 1 : 0;
    return arr.map((p) => {
      let s = textOf(p);
      if (rg && /[<>{}`]/.test(s)) throw Error('选区所在条目有特殊结构，取消选区后使用整条排版。');
      return [p, rg ? splice(s, ...rg, E.format(s.slice(...rg), settings)) : E.format(s, settings)];
    });
  }
  function prev() {
    $('#fmt').innerHTML = result()
      .map(([p, s]) => '<h3>' + esc(p.name) + '</h3><pre>' + esc(s) + '</pre>')
      .join('');
  }
  $('.dock-content').onchange = () => {
    try {
      prev();
    } catch (e) {
      warn(e);
    }
  };
  prev();
}
const macros = [
  ['用户名称', 'user', '发给 AI 时自动替换为你当前的人设名字（如：钟意）'],
  ['角色名称', 'char', '发给 AI 时自动替换为当前对话角色的名字'],
  ['当前日期', 'date', '自动填入今天的现实日期'],
  ['当前时间', 'time', '自动填入现在的现实时间'],
  ['换行', 'newline', '在当前位置强制插入一个换行'],
  ['最后一条消息', 'lastMessage', '自动读取聊天里最新的一条消息（不分谁发的）'],
  ['最后一条用户消息', 'lastUserMessage', '自动读取你发出的最新一条消息'],
  ['角色描述', 'description', '自动填入当前角色卡里的「描述」内容'],
  ['角色性格', 'personality', '自动填入当前角色卡里的「性格」内容'],
  ['角色情景', 'scenario', '自动填入当前角色卡里的「情景」内容'],
  ['随机选一个', 'random::甲::乙', '每次发送时从「甲」「乙」里随机抽一个（可用 :: 继续加选项）'],
  ['读取聊天变量', 'getvar::变量名', '读取当前聊天里存好的变量值（把“变量名”改成你起的名字）'],
  ['写入聊天变量', 'setvar::变量名::值', '把数值写入当前聊天变量（预览时不会真的修改）'],
  ['隐藏注释（不发给 AI）', '// 注释内容', '只给自己看的备注，发送给 AI 前会被酒馆自动删掉'],
  ['清除相邻多余空行', 'trim', '去掉这个宏前后紧挨着的多余换行，让排版更紧凑'],
];

const MACRO_GROUPS = [
  ['我的自定义宏', '你自己新建保存的常用宏，点上方“新建”可随时添加'],
  ['最常用 · 角色与对话', '新手写预设最常放进正文的基础占位符'],
  ['角色卡与人设', '读取角色卡设定、用户人设与群聊名单'],
  ['聊天记录与消息', '读取最近发言、消息编号或划卡分支编号'],
  ['日期与时间', '自动插入现实日期、星期、时间与发言间隔'],
  ['随机与掷骰子', '每次随机抽选、按聊天固定抽选或跑团掷骰'],
  ['变量与记忆存取', '读写当前聊天变量，或跨聊天通用的全局变量'],
  ['排版与条件判断', '控制空格、换行、注释与简单条件分支'],
  ['运行状态与上限', '读取当前模型名、上下文/回复长度上限等状态'],
  ['指令模板与进阶提示词', '给本地模型或高级模板用的系统标记，日常写预设一般用不到'],
  ['其他扩展宏', '酒馆或第三方扩展注册的其他宏'],
];

function autoCnMacro(name, rawCat, rawDesc) {
  const dict = {
    instruct: '指令', user: '用户', assistant: 'AI回复', char: '角色', system: '系统',
    first: '首条', last: '末条', prefix: '前缀', suffix: '后缀', input: '输入', output: '输出',
    prompt: '提示词', prompts: '提示词', separator: '分隔符', stop: '停止词', filler: '占位词',
    story: '故事', string: '文本', message: '消息', mes: '消息', chat: '聊天', time: '时间',
    date: '日期', world: '世界书', info: '信息', wi: '世界书', lore: '世界书', before: '前置',
    after: '后置', depth: '深度', note: '备注', notes: '备注', author: '作者', authors: '作者',
    group: '群聊', var: '变量', global: '全局', get: '读取', set: '写入', add: '增加',
    inc: '加一', dec: '减一', del: '删除', delete: '删除', flush: '清空', has: '检查',
    max: '上限', min: '下限', count: '数量', id: '编号', name: '名称', names: '名单',
    swipe: '划卡', random: '随机', pick: '固定选', roll: '掷骰', trim: '去空行',
    newline: '换行', wrap: '包裹', macro: '宏', macros: '宏', desc: '描述', description: '描述',
    persona: '人设', scenario: '情景', personality: '性格', example: '示例', examples: '示例',
    raw: '原始', format: '格式', duration: '时长', diff: '间隔', idle: '空闲', banned: '禁用词',
    outlet: '出口', mobile: '手机端', model: '模型', extension: '扩展', version: '版本',
    creator: '作者', muted: '静音', not: '非', all: '全部', range: '范围', current: '当前',
    included: '已包含', displayed: '已显示', generation: '生成', type: '方式', header: '头部',
    footer: '尾部', start: '开头', end: '结尾', title: '标题', text: '文本', content: '内容',
    value: '数值', key: '键名', list: '列表', index: '序号', length: '长度', len: '长度',
    upper: '大写', lower: '小写', reverse: '反转', replace: '替换', split: '拆分', join: '拼接',
    default: '默认', comment: '注释', anchor: '锚点', bias: '偏置', summary: '摘要',
    jailbreak: '破限', main: '主提示词', utc: '国际标准时', iso: '标准格式', context: '上下文',
    response: '回复', tokens: '词元', token: '词元', if: '如果', else: '否则', noop: '空内容',
    space: '空格', tab: '缩进', br: '换行', calc: '计算', math: '数学',
  };
  const parts = String(name || '')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .split(/[_\-\s.:]+/)
    .filter(Boolean);
  const translated = parts.map((p) => dict[p.toLowerCase()] || null);
  const hitCount = translated.filter(Boolean).length;
  let title = '';
  if (hitCount > 0) {
    title = translated.map((t, i) => t || parts[i]).join('');
  } else {
    title = (rawCat || '扩展') + '宏 · ' + name;
  }
  const hasZh = /[\u4e00-\u9fa5]/.test(rawDesc || '');
  let detail = hasZh ? rawDesc : '';
  if (!detail) {
    if (/^instruct/i.test(name)) {
      detail = '指令模板里的系统标记，用于本地模型/自定义指令格式，日常写预设一般用不到。';
    } else if (/^(wi|worldinfo|lore)/i.test(name)) {
      detail = '自动插入对应位置的世界书条目内容。';
    } else if (/var/i.test(name)) {
      detail = '读写酒馆变量数据，用于记录剧情数值或状态。';
    } else {
      detail = '由酒馆或已安装扩展提供的动态占位符，发送给 AI 时会自动替换成对应内容。';
    }
  }
  return { title, detail };
}

function catalogue() {
  const labels = {
    utility: '排版与条件判断',
    random: '随机与掷骰子',
    names: '角色卡与人设',
    character: '角色卡与人设',
    chat: '聊天记录与消息',
    time: '日期与时间',
    variable: '变量与记忆存取',
    prompts: '指令模板与进阶提示词',
    state: '运行状态与上限',
    misc: '其他扩展宏',
    uncategorized: '其他扩展宏',
  };
  const cn = {
    // 聊天记录
    lastMessageId: ['最后一条消息编号', '当前聊天最后一条消息的序号（从 0 开始）'],
    lastCharMessage: ['最后一条角色消息', 'AI 角色最近发出的那一条回复内容'],
    firstIncludedMessageId: ['包含的首条消息编号', '本次发给 AI 的上下文里最早那条消息的编号'],
    firstDisplayedMessageId: ['当前显示的首条消息编号', '聊天界面目前加载出的第一条消息编号'],
    lastSwipeId: ['最后一条划卡编号', '当前消息一共有多少个候选回复（划卡总数）'],
    currentSwipeId: ['当前划卡编号', '你现在停在第几个候选回复上'],
    allChatRange: ['全部聊天消息范围', '从第一条到最后一条聊天记录的编号区间'],
    lastMessageTime: ['最后一条消息时间', '最近一条聊天消息发出的时间'],
    // 排版与条件
    space: ['插入空格', '插入指定数量的空格（把 2 改成想要的空格数）'],
    noop: ['输出空内容', '什么都不输出，常用来配合条件或占位'],
    if: ['条件判断（如果）', '满足某个条件时才显示后面的文字（进阶用法）'],
    else: ['条件判断（否则）', '配合条件判断使用，不满足时显示这段文字'],
    reverse: ['反转文字', '把里面的文字倒过来排列（例如“示例”变成“例示”）'],
    comment: ['隐藏注释', '写给自己看的备注，发给 AI 时会被自动移除'],
    trim: ['清除相邻多余空行', '删掉这个宏前后紧挨着的多余换行'],
    newline: ['换行', '插入一个换行符'],
    // 随机与骰子
    roll: ['掷骰子', '模拟跑团掷骰子，例如 1d6 会随机给出 1 到 6 的整数'],
    pick: ['本聊天固定抽选', '从选项里抽一个，但同一场聊天里会一直保持抽中同一个'],
    random: ['每次随机抽选', '每次发消息时都重新从选项里随机挑一个'],
    // 角色卡与人设
    group: ['群聊全部成员', '群聊模式下所有角色的名单'],
    groupNotMuted: ['群聊未静音成员', '群聊模式下当前可以发言的角色名单'],
    notChar: ['其他参与者名单', '除当前发言角色以外的其他成员名字'],
    charIfNotGroup: ['单聊角色名 / 群聊成员', '单聊时显示角色名，群聊时显示成员名单'],
    charPrompt: ['角色主提示词', '角色卡高级定义里填写的专属主提示词'],
    charInstruction: ['角色历史后指令', '角色卡里填写的「历史后指令 / 破限」内容'],
    charDescription: ['角色描述', '当前角色卡的「描述」栏内容'],
    charPersonality: ['角色性格', '当前角色卡的「性格」栏内容'],
    charScenario: ['角色情景', '当前角色卡的「情景」栏内容'],
    persona: ['用户人设描述', '你在酒馆「用户人设」里写的自我介绍'],
    mesExamplesRaw: ['原始对话示例', '角色卡里未加工的原始对话示例文本'],
    mesExamples: ['对话示例', '角色卡里填写的角色说话示例'],
    charDepthPrompt: ['角色深度提示词', '角色卡里按深度插入聊天的提示词'],
    charCreatorNotes: ['角色卡作者备注', '角色卡创作者留下的使用说明（一般不发给 AI）'],
    charFirstMessage: ['角色开场白', '当前角色卡的第一条开场白内容'],
    charVersion: ['角色卡版本号', '当前角色卡标注的版本号'],
    // 日期与时间
    weekday: ['今天是星期几', '自动填入当前是星期一到星期日'],
    isotime: ['标准格式时间', '24 小时制标准时间（如 21:30）'],
    isodate: ['标准格式日期', '年-月-日格式日期（如 2026-12-27）'],
    datetimeformat: ['自定义日期时间格式', '按指定模板显示日期时间（如 YYYY-MM-DD HH:mm）'],
    idleDuration: ['距上次发言时长', '距离聊天里上一条消息过去了多久'],
    idle_duration: ['距上次发言时长', '距离聊天里上一条消息过去了多久'],
    timeDiff: ['计算时间间隔', '计算两个时间点之间相差多久'],
    // 运行状态与上限
    input: ['输入框里的文字', '你当前打在底部输入框里还没发出去的文字'],
    maxPrompt: ['提示词长度上限', '当前设置允许发送的最大上下文词元数'],
    maxContext: ['上下文窗口上限', '当前模型/设置允许的最大上下文总长度'],
    maxResponse: ['AI 回复长度上限', '当前设置的单次回复最大字数/词元上限'],
    model: ['当前使用的模型名', '你现在连接的 AI 模型名称'],
    isMobile: ['是否手机端', '判断当前是不是在手机上打开酒馆'],
    lastGenerationType: ['上次生成方式', '上一条消息是普通发送、继续生成还是重新生成'],
    hasExtension: ['检查是否装了某扩展', '判断酒馆里有没有启用指定扩展'],
    // 提示词与指令模板（进阶）
    original: ['酒馆原本的提示词', '保留酒馆默认位置原有的系统提示词内容'],
    systemPrompt: ['系统提示词', '当前预设/酒馆使用的主系统提示词'],
    banned: ['禁用词列表', '当前设置的禁止 AI 输出的词'],
    outlet: ['世界书指定出口', '把绑定了该出口名称的世界书条目插入到这里'],
    wiBefore: ['角色前世界书', '自动插入设在「角色定义之前」的世界书内容'],
    wiAfter: ['角色后世界书', '自动插入设在「角色定义之后」的世界书内容'],
    anchorBefore: ['深度前锚点', '世界书或插件使用的前置插入锚点'],
    anchorAfter: ['深度后锚点', '世界书或插件使用的后置插入锚点'],
    chatStart: ['聊天开始标记', '告诉模型「以下是正式对话开始」的分隔标记'],
    chatSeparator: ['对话分隔符', '用来分隔不同对话段落的符号'],
    instructUserPrefix: ['用户发言前缀', '指令模板中加在「用户消息」开头前的系统标记（日常写预设一般不用）'],
    instructUserSuffix: ['用户发言后缀', '指令模板中加在「用户消息」结尾后的结束标记（日常写预设一般不用）'],
    instructAssistantPrefix: ['AI 回复前缀', '指令模板中加在「AI 回复」开头前的系统标记（日常写预设一般不用）'],
    instructAssistantSuffix: ['AI 回复后缀', '指令模板中加在「AI 回复」结尾后的结束标记（日常写预设一般不用）'],
    instructSystemPrefix: ['系统指令前缀', '指令模板中加在「系统提示词」开头前的系统标记'],
    instructSystemSuffix: ['系统指令后缀', '指令模板中加在「系统提示词」结尾后的结束标记'],
    instructFirstAssistantPrefix: ['首条 AI 回复前缀', '指令模板中专用于对话第一条 AI 回复前的开头标记'],
    instructLastAssistantPrefix: ['末条 AI 回复前缀', '指令模板中专用于最新一条 AI 回复前的开头标记'],
    instructFirstOutputPrefix: ['首条输出前缀', '指令模板中模型首次开始输出前的标记'],
    instructLastOutputPrefix: ['末条输出前缀', '指令模板中模型最新一次开始输出前的标记'],
    instructOutput: ['指令输出位置标记', '指令模板里标明「轮到 AI 输出」的位置标记'],
    instructInput: ['指令输入位置标记', '指令模板里标明「用户输入」的位置标记'],
    instructSeparator: ['指令轮次分隔符', '指令模板里隔开每一轮对话的系统分隔符'],
    instructStop: ['指令停止词', '告诉本地模型看到这个标记就立刻停止输出'],
    instructUserFiller: ['用户空白消息占位词', '当你发送空白消息时，指令模板自动补上的占位文字'],
    instructSystemPrompt: ['指令模式系统提示词', '当前指令模板自带的系统提示词'],
    instructStoryStringPrefix: ['故事设定前缀', '加在角色/世界观总设定文本前面的标记'],
    instructStoryStringSuffix: ['故事设定后缀', '加在角色/世界观总设定文本后面的标记'],
  };
  const extra = [
    ['排版与条件判断', 'space::2'],
    ['排版与条件判断', 'reverse::示例'],
    ['排版与条件判断', 'noop'],
    ['日期与时间', 'weekday'],
    ['日期与时间', 'isodate'],
    ['日期与时间', 'isotime'],
    ['日期与时间', 'datetimeformat::YYYY-MM-DD HH:mm'],
    ['日期与时间', 'idleDuration'],
    ['随机与掷骰子', 'roll::1d6'],
    ['随机与掷骰子', 'pick::甲::乙'],
    ['角色卡与人设', 'group'],
    ['角色卡与人设', 'groupNotMuted'],
    ['角色卡与人设', 'notChar'],
    ...[
      'charDescription',
      'charPersonality',
      'charScenario',
      'persona',
      'mesExamplesRaw',
      'mesExamples',
      'charDepthPrompt',
      'charCreatorNotes',
      'charFirstMessage',
      'charVersion',
      'charPrompt',
      'charInstruction',
    ].map((x) => ['角色卡与人设', x]),
    ...[
      'lastMessageId',
      'lastCharMessage',
      'firstIncludedMessageId',
      'firstDisplayedMessageId',
      'currentSwipeId',
      'lastSwipeId',
    ].map((x) => ['聊天记录与消息', x]),
    ...['model', 'isMobile', 'lastGenerationType', 'maxPrompt', 'maxContext', 'maxResponse', 'input'].map(
      (x) => ['运行状态与上限', x],
    ),
  ];

  const entries = new Map();
  function item(category, title, k, detail, extraProps = {}) {
    const name = k.split(/::| /)[0].toLowerCase();
    entries.set(name, { category, title, code: '{{' + k + '}}', detail, ...extraProps });
  }
  for (const [name, k, eg] of macros) item('最常用 · 角色与对话', name, k, eg);
  for (const [cat, k] of extra) {
    const base = k.split('::')[0];
    const hit = cn[base];
    item(cat, hit ? hit[0] : base, k, hit ? hit[1] : '由酒馆自动替换');
  }
  for (const global of ['', 'global'])
    for (const [op, title, arg, desc] of [
      ['get', '读取', '', '取出已保存的值'],
      ['set', '写入', '::值', '设置成新值（发消息时生效）'],
      ['has', '检查是否存在', '', '判断这个变量有没有存过'],
      ['add', '增加数值', '::1', '在原数值上加上指定数字'],
      ['inc', '数值加 1', '', '把数字变量自动加 1'],
      ['dec', '数值减 1', '', '把数字变量自动减 1'],
      ['delete', '删除', '', '删掉这个变量'],
      ['getkey', '读取子项', '::键名', '从对象变量里取出指定键的值'],
      ['setkey', '写入子项', '::键名::值', '给对象变量里的指定键赋值'],
    ]) {
      const token = op.replace('key', '') + global + 'var' + (op.endsWith('key') ? 'key' : '');
      item(
        '变量与记忆存取',
        title + (global ? '全局' : '聊天') + '变量',
        token + '::变量名' + arg,
        desc + (global ? '（跨所有聊天通用）' : '（仅在当前聊天生效）'),
      );
    }

  let list = [];
  try {
    list = ctx()?.macros?.registry?.getAllMacros?.({ excludeHiddenAliases: true }) || [];
  } catch {}
  for (const m of list) {
    if (!m?.name) continue;
    const key = m.name.toLowerCase(),
      old = entries.get(key);
    const sample = m.exampleUsage?.find?.(
      (x) => typeof x === 'string' && x.startsWith('{{') && x.endsWith('}}'),
    );
    const args = (m.unnamedArgDefs || []).slice(0, m.minArgs || 0).map((x) => x.name || '参数');
    const code = old?.code || sample || '{{' + [m.name, ...args].join('::') + '}}';
    const isInstruct = /^instruct/i.test(m.name);
    const mappedCat = isInstruct ? '指令模板与进阶提示词' : labels[m.category] || '其他扩展宏';
    const cnHit = cn[m.name] || Object.entries(cn).find(([k]) => k.toLowerCase() === key)?.[1];
    const auto = !old && !cnHit ? autoCnMacro(m.name, mappedCat, m.description) : null;
    entries.set(key, {
      category: old?.category || mappedCat,
      title: old?.title || cnHit?.[0] || auto.title,
      code,
      detail: old?.detail || cnHit?.[1] || auto.detail,
      registered: true,
    });
  }

  // Prepend user custom macros
  const customList = (Array.isArray(S.macros) ? S.macros : []).map((m, idx) => ({
    category: '我的自定义宏',
    title: m.title || '自定义宏 ' + (idx + 1),
    code: m.code || '',
    detail: m.detail || '你保存的自定义常用宏',
    custom: true,
    id: m.id || 'cm_' + idx,
  }));

  return [...customList, ...entries.values()];
}

function macro() {
  guard();
  const p = pNow();
  let curStart = 0;
  let curEnd = 0;
  let deleteConfirmId = '';
  let createOpen = false;

  const readCursor = () => {
    const ed = $('#editor');
    if (!ed) return;
    curStart = ed.selectionStart ?? ed.value.length;
    curEnd = ed.selectionEnd ?? curStart;
  };
  readCursor();

  const describeLoc = () => {
    const ed = $('#editor');
    const txt = ed ? ed.value : textOf(p);
    const s = Math.max(0, Math.min(curStart, txt.length));
    const e = Math.max(s, Math.min(curEnd, txt.length));
    const lineNo = txt.slice(0, s).split('\n').length;
    if (e > s) {
      const picked = txt.slice(s, e).replace(/\s+/g, ' ');
      const short = picked.length > 18 ? picked.slice(0, 18) + '…' : picked;
      return {
        isSelection: true,
        lineNo,
        btnLabel: '用宏替换所选文字',
        summary: '将替换第 ' + lineNo + ' 行选区：「' + short + '」',
      };
    }
    const before = txt.slice(Math.max(0, s - 8), s).replace(/\n/g, '↵');
    const after = txt.slice(s, Math.min(txt.length, s + 8)).replace(/\n/g, '↵');
    let where = '';
    if (!txt.length) where = '第 1 行（当前为空）';
    else if (s === 0) where = '第 1 行开头 · 「│' + after + (txt.length > 8 ? '…' : '') + '」';
    else if (s === txt.length) where = '第 ' + lineNo + ' 行末尾 · 「' + (s > 8 ? '…' : '') + before + '│」';
    else where = '第 ' + lineNo + ' 行 · 「' + (s > 8 ? '…' : '') + before + '│' + after + (s + 8 < txt.length ? '…' : '') + '」';
    return {
      isSelection: false,
      lineNo,
      btnLabel: '插入到光标位置',
      summary: '光标位置：' + where,
    };
  };

  let list = catalogue();
  const buildCatOptions = () => {
    const counts = new Map();
    counts.set('我的自定义宏', 0);
    for (const item of list) counts.set(item.category, (counts.get(item.category) || 0) + 1);
    const ordered = MACRO_GROUPS.map(([g]) => g).filter((g) => counts.has(g));
    for (const g of counts.keys()) if (!ordered.includes(g)) ordered.push(g);
    return [
      ['', '全部分组（' + list.length + '）'],
      ...ordered.map((g) => [g, g + '（' + counts.get(g) + '）']),
    ];
  };

  panel(
    '插入宏',
    '<div id="macroBrowser">' +
      '<div class="lk-help mac-guide">' +
      '<b>宏是什么？</b>像 <code>{{user}}</code>、<code>{{char}}</code> 这样的占位符，发给 AI 时由酒馆自动替换成真实名字、时间或变量。<br>' +
      '<b>怎么用？</b>① 在左侧正文点一下想放的位置（拖选文字则直接替换）；② 下方点选宏（可改参数）→ 点底部按钮插入。' +
      '</div>' +
      '<div class="mac-box">' +
      '<div class="mac-box-head"><b>即将插入的宏（可改参数）</b><button type="button" data-act="macCopy">复制代码</button></div>' +
      area('mac', '{{user}}', 2) +
      '<small id="macHint">发给 AI 时自动替换为你当前的人设名字</small>' +
      '<div class="mac-loc-inline" id="macLocText"></div>' +
      '</div>' +
      '<div class="bar">' +
      '<input id="mq" placeholder="搜中文用途、关键词或宏名">' +
      '<select id="mCat"></select>' +
      '</div>' +
      '<div id="macros"></div>' +
      '</div>',
    () => {
      guard();
      if (p !== pNow()) throw Error('当前已切换条目，请重新打开「插入宏」。');
      const v = V('mac');
      if (!v.trim()) throw Error('请先在下方点选或输入一个宏');
      const ed = $('#editor');
      const saved = textOf(p);
      const rawVal = ed ? ed.value : saved;
      const toSavedPos = (i) => lineEnd(rawVal.slice(0, i), saved).length;
      readCursor();
      const insL = toSavedPos(curStart);
      const insR = toSavedPos(curEnd);
      const insertText = lineEnd(v, saved);
      transact('插入宏', () => (p.content = splice(saved, insL, insR, insertText)));
      edit();
      const editor = $('#editor');
      const nextCaret = saved.slice(0, insL).replaceAll('\r', '').length + v.length;
      editor.focus({ preventScroll: true });
      editor.setSelectionRange(nextCaret, nextCaret);
      lastRange = {};
      schedule();
      toast('已插入宏 ' + v.trim());
    },
    '插入到光标位置',
  );

  const refreshLocUI = () => {
    const info = describeLoc();
    const locEl = $('#macLocText');
    const applyBtn = $('#dock [data-act="dockApply"]');
    if (locEl) locEl.textContent = info.summary;
    if (applyBtn) applyBtn.textContent = info.btnLabel;
  };

  const onEditorCursor = () => {
    readCursor();
    refreshLocUI();
  };
  const edEl = $('#editor');
  if (edEl) {
    ['mouseup', 'keyup', 'select', 'input', 'focus'].forEach((ev) => edEl.addEventListener(ev, onEditorCursor));
    dockClean = () => {
      ['mouseup', 'keyup', 'select', 'input', 'focus'].forEach((ev) => edEl.removeEventListener(ev, onEditorCursor));
    };
  }

  const syncCatSelect = (keepVal) => {
    const selEl = $('#mCat');
    if (!selEl) return;
    const opts = buildCatOptions();
    selEl.innerHTML = opts.map(([v, t]) => '<option value="' + esc(v) + '">' + esc(t) + '</option>').join('');
    if (keepVal && opts.some(([v]) => v === keepVal)) selEl.value = keepVal;
  };

  const groupDescMap = new Map(MACRO_GROUPS);

  const fill = () => {
    const q = V('mq').trim().toLowerCase();
    const cat = V('mCat');
    const filtered = list.filter(
      (t) =>
        (!cat || t.category === cat) &&
        (!q || [t.category, t.title, t.code, t.detail].join(' ').toLowerCase().includes(q)),
    );
    const grouped = new Map();
    // Always include "我的自定义宏" when not filtered out by another category or non-matching search
    if ((!cat || cat === '我的自定义宏') && !q) {
      grouped.set('我的自定义宏', []);
    }
    for (const t of filtered) {
      if (!grouped.has(t.category)) grouped.set(t.category, []);
      grouped.get(t.category).push(t);
    }
    if (!grouped.size) {
      $('#macros').innerHTML = note('没有找到匹配的宏，试试换个中文关键词，或在「我的自定义宏」里新建一个。');
      return;
    }
    const orderedKeys = MACRO_GROUPS.map(([g]) => g).filter((g) => grouped.has(g));
    for (const g of grouped.keys()) if (!orderedKeys.includes(g)) orderedKeys.push(g);

    const curCode = V('mac');
    $('#macros').innerHTML = orderedKeys
      .map((g) => {
        const items = grouped.get(g);
        const isCustomGroup = g === '我的自定义宏';
        const openByDefault = Boolean(
          q || cat || (isCustomGroup && (items.length > 0 || createOpen)) || g === '最常用 · 角色与对话',
        );
        const sub = isCustomGroup ? '自己新建保存的常用宏，增删都在这一组里' : groupDescMap.get(g) || '';
        const createBox = isCustomGroup
          ? '<details class="mac-create"' +
            (createOpen ? ' open' : '') +
            '>' +
            '<summary>＋ 新建自定义宏</summary>' +
            '<div class="mac-create-body">' +
            '<input id="macNewName" placeholder="中文名字，如：读取好感度">' +
            '<input id="macNewCode" placeholder="宏代码，如：{{getvar::好感度}}（不写花括号会自动补）">' +
            '<input id="macNewDesc" placeholder="用途说明（可选），如：显示当前角色对我的好感度">' +
            '<div class="bar"><button type="button" class="primary" data-act="macSaveCustom">保存到本组</button></div>' +
            '</div>' +
            '</details>'
          : '';
        const rows = items.length
          ? items
              .map((t) => {
                const active = t.code === curCode ? ' on' : '';
                const delBtn = t.custom
                  ? '<button type="button" class="mac-del" data-del="' +
                    esc(t.id) +
                    '" title="删除这条自定义宏">' +
                    (deleteConfirmId === t.id ? '确认删？' : '删除') +
                    '</button>'
                  : '';
                return (
                  '<div class="mac-row">' +
                  '<button type="button" class="mac-item' +
                  active +
                  '" data-act="macroPick" data-k="' +
                  esc(t.code) +
                  '" data-desc="' +
                  esc(t.detail) +
                  '">' +
                  '<span class="mac-top"><b>' +
                  esc(t.title) +
                  '</b><code>' +
                  esc(t.code) +
                  '</code></span>' +
                  '<small class="lk-help mac-desc">' +
                  esc(t.detail) +
                  '</small>' +
                  '</button>' +
                  delBtn +
                  '</div>'
                );
              })
              .join('')
          : isCustomGroup
            ? '<small class="mac-empty">还没有自定义宏，点上方「＋ 新建自定义宏」即可添加。</small>'
            : '';
        return (
          '<details class="mac-group"' +
          (openByDefault ? ' open' : '') +
          '>' +
          '<summary><span class="mac-g-title">' +
          esc(g) +
          '</span><span class="mac-g-cnt">' +
          items.length +
          '</span>' +
          (sub ? '<small class="lk-help mac-g-sub">' + esc(sub) + '</small>' : '') +
          '</summary>' +
          '<div class="mac-g-list">' +
          createBox +
          rows +
          '</div></details>'
        );
      })
      .join('');
  };

  syncCatSelect('');
  refreshLocUI();
  fill();

  $('#mq').oninput = fill;
  $('#mCat').onchange = fill;

  $('#macroBrowser').onclick = (e) => {
    const copyBtn = e.target.closest('[data-act="macCopy"]');
    if (copyBtn) {
      e.stopPropagation();
      const v = V('mac').trim();
      if (!v) return toast('当前没有可复制的宏代码');
      copy(v);
      return;
    }
    const saveBtn = e.target.closest('[data-act="macSaveCustom"]');
    if (saveBtn) {
      e.stopPropagation();
      const title = V('macNewName').trim();
      let code = V('macNewCode').trim();
      const detail = V('macNewDesc').trim();
      if (!title) return toast('请先给自定义宏起个中文名字');
      if (!code) return toast('请填写宏代码，例如 {{getvar::好感度}}');
      if (!code.startsWith('{{') && !code.endsWith('}}')) code = '{{' + code + '}}';
      if (!Array.isArray(S.macros)) S.macros = [];
      S.macros.unshift({
        id: 'cm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title,
        code,
        detail: detail || '你保存的自定义常用宏',
      });
      schedule();
      createOpen = false;
      $('#mac').value = code;
      $('#macHint').textContent = detail || '你保存的自定义常用宏';
      list = catalogue();
      syncCatSelect(V('mCat'));
      fill();
      toast('已保存到「我的自定义宏」');
      return;
    }
    const delBtn = e.target.closest('button[data-del]');
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.del;
      if (deleteConfirmId !== id) {
        deleteConfirmId = id;
        fill();
        return;
      }
      deleteConfirmId = '';
      S.macros = (Array.isArray(S.macros) ? S.macros : []).filter((m) => m.id !== id);
      schedule();
      list = catalogue();
      syncCatSelect(V('mCat'));
      fill();
      toast('已删除自定义宏');
      return;
    }
    const itemBtn = e.target.closest('button.mac-item');
    if (itemBtn) {
      e.stopPropagation();
      deleteConfirmId = '';
      $('#mac').value = itemBtn.dataset.k || '';
      $('#macHint').textContent = itemBtn.dataset.desc || '';
      all('#macros button.mac-item.on').forEach((x) => x.classList.remove('on'));
      itemBtn.classList.add('on');
    }
  };
}
function runRules(source, rules) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(url('tester.js'));
    const timeout = setTimeout(() => {
      worker.terminate();
      reject(Error('正则测试超时，请简化表达式或样本'));
    }, 1300);
    const stop = () => {
      clearTimeout(timeout);
      worker.terminate();
    };
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) reject(Error(data.error));
      else resolve(data);
    };
    worker.onerror = () => {
      stop();
      reject(Error('浏览器禁止测试线程，请检查站点权限'));
    };
    worker.postMessage({ source, rules });
  });
}
function replaceDialog() {
  let result;
  pop(
    '查找替换',
    field('needle', '查找', '') +
      field('replacement', '替换为', '') +
      box('re', '正则表达式（如 /词/g）', false) +
      sel('whereRep', ['当前条目', '已选条目', '整份预设'], '当前条目') +
      button('retest', '预览结果') +
      '<div id="ret"></div>',
    () => {
      if (!result) throw Error('请先预览');
      transact('批量替换', () => result.forEach(([p, t]) => (p.content = t)), w, true);
      render();
    },
    '应用预览',
    true,
  );
  const signature = () => json([V('needle'), V('replacement'), C('re'), V('whereRep')]);
  $('.mb').oninput = () => {
    result = null;
    $('#ret').textContent = '请重新预览';
  };
  $('[data-act=retest]').onclick = async (e) => {
    e.stopPropagation();
    try {
      let key = signature(),
        a = V('needle'),
        b = V('replacement');
      if (!a) throw Error('请输入查找内容');
      let arr =
        V('whereRep') === '整份预设' ? w.data.prompts : V('whereRep') === '已选条目' ? chosen() : [pNow()];
      let pairs = [];
      for (let p of arr.filter((p) => !p.marker && !w.locks.includes(p.identifier))) {
        let s = textOf(p),
          next = C('re')
            ? (await runRules(s, [{ findRegex: a, replaceString: b }])).source
            : s.split(a).join(b);
        if (next !== s) pairs.push([p, next]);
      }
      if (signature() !== key) return;
      result = pairs;
      $('#ret').innerHTML =
        note('将修改 ' + pairs.length + ' 项。查找替换包括宏和标签，请核对。') +
        pairs.map(([p, t]) => compareJSON(textOf(p).split('\n'), t.split('\n'), p.name)).join('');
    } catch (e) {
      warn(e);
    }
  };
}
function safePreview(preview, source) {
  preview.replaceChildren();
  let parent = preview;
  const tagPat = '(?:details|summary|div|p|b|br|hr|span|strong|em|u|s|section|header|footer|small|code|pre|ul|ol|li|table|tr|td|th)';
  const splitRe = new RegExp(`(<\\/?${tagPat}\\b[^>]*>)`, 'gi');
  const matchRe = new RegExp(`^<(\\/?)(${tagPat})\\b[^>]*>$`, 'i');
  const allowedProps = new Set([
    'background', 'background-color', 'background-size', 'background-position', 'color', 'opacity',
    'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
    'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
    'width', 'max-width', 'min-width', 'height', 'min-height', 'box-sizing', 'overflow',
    'border', 'border-left', 'border-right', 'border-bottom', 'border-top', 'border-radius', 'border-bottom-left-radius',
    'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-shadow', 'text-decoration',
    'display', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'gap', 'row-gap', 'column-gap',
    'grid-template-columns', 'grid-column', 'white-space', 'box-shadow', 'cursor', 'backdrop-filter',
  ]);
  for (let token of String(source || '').slice(0, 16000).split(splitRe)) {
    let tag = token.match(matchRe);
    if (!tag) {
      parent.append(document.createTextNode(token));
      continue;
    }
    if (tag[1]) {
      if (parent !== preview) parent = parent.parentElement;
      continue;
    }
    let el = document.createElement(tag[2].toLowerCase());
    const stAttr = token.match(/\bstyle\s*=\s*"([^"]*)"/i) || token.match(/\bstyle\s*=\s*'([^']*)'/i);
    if (stAttr) {
      for (const decl of stAttr[1].split(';')) {
        const ci = decl.indexOf(':');
        if (ci < 1) continue;
        const prop = decl.slice(0, ci).trim().toLowerCase();
        const val = decl.slice(ci + 1).trim();
        if (!allowedProps.has(prop) || !val || /expression\s*\(|javascript:/i.test(val)) continue;
        if (/url\s*\(/i.test(val) && !/url\s*\(\s*['"]?(?:https?:|data:image\/)/i.test(val)) continue;
        el.style.setProperty(prop, val);
      }
    }
    if (el.tagName === 'DETAILS' && /^<details\s+open[ >]/i.test(token)) el.open = true;
    parent.append(el);
    if (el.tagName !== 'BR' && el.tagName !== 'HR') parent = el;
  }
}

const plans = new WeakMap(), lastPlans=new WeakMap();
const behaviors = {
  fold: ['折叠', '默认收起，点预览标题可展开。'],
  opened: ['默认展开', '初始显示正文，可以点标题收起。'],
  hide: ['隐藏整段', '匹配到的整段在聊天显示中隐藏。'],
  plain: ['去掉外层标签', '只显示标签里面的文字，指定原样文字则保持原样。'],
  alias: ['替换成提示', '匹配部分只显示你填写的提示。'],
  prefix: ['加前缀', '在匹配内容前加上自定文字。'],
  suffix: ['加后缀', '在匹配内容后加上自定文字。'],
  separate: ['独立成段', '在前后补换行，单独显示这一段。'],
  quote: ['加引号', '用中文引号包裹匹配内容。'],
  paren: ['加括号', '用圆括号包裹匹配内容。'],
};
const layouts = {
  bamboo: ['竹青信息栏', '#e4f1e7', '#244735', 12, 10],
  paper: ['暖色便笺', '#fff0d8', '#70401f', 14, 5],
  night: ['夜间卡片', '#243444', '#eaf4ff', 16, 14],
  badge: ['淡紫圆角标签', '#ede7fb', '#4c3565', 6, 22, 'display:inline-block;'],
  bold: ['加粗文字'],
  italic: ['斜体旁注'],
  under: ['下划线'],
  strike: ['删除线'],
  marker: ['重点标黄', '#fff1a8', '#513d0b', 2, 3, 'display:inline;'],
  memo: ['批注竖线', '#f1f5fc', '#234770', 12, 3, 'border-left:4px solid #648bb8;'],
  alert: ['重要提醒', '#fff0ea', '#762e1f', 12, 8, 'border:1px solid #db9480;'],
  note: ['虚线备忘', '#fffdf4', '#694f27', 14, 6, 'border:1px dashed #b98a45;'],
  time: ['时间地点', '#e9f5f5', '#174e54', 8, 6, 'text-align:center;letter-spacing:1px;'],
  heading: [
    '章节标题',
    '#f0efe9',
    '#403c2c',
    12,
    0,
    'text-align:center;font-weight:bold;border-bottom:2px solid #948762;',
  ],
  talk: ['对白气泡', '#e5edf9', '#27466b', 12, 16, 'display:inline-block;border-bottom-left-radius:2px;'],
  code: ['等宽记录', '#292939', '#efedf9', 12, 8, 'font-family:monospace;'],
  letter: ['信笺正文', '#f8f3e8', '#4d4334', 18, 4, 'font-family:serif;line-height:2;'],
  quiet: ['小字补充', '#f0f1f1', '#555d62', 8, 6, 'font-size:13px;'],
  list: ['状态面板', '#e9f2eb', '#234535', 12, 5, 'border-top:3px solid #48845e;line-height:2;'],
  ink: [
    '水墨题签',
    '#f4f4ee',
    '#363c35',
    10,
    0,
    'font-family:serif;letter-spacing:2px;border-left:3px solid #51634c;',
  ],
  custom: ['自定颜色与间距'],
};
const styles = { ...behaviors, ...layouts };
const fx = Object.keys(layouts);
const fxDefaults = {
  alias: '已隐藏',
  prefix: '提示：',
  suffix: '（完）',
  fold: '展开查看',
  opened: '点击收起',
};
function decoration(g, val) {
  const k = g.effect;
  if (['bold', 'italic', 'under', 'strike'].includes(k)) {
    const tag = { bold: 'strong', italic: 'em', under: 'u', strike: 's' }[k];
    return '<' + tag + '>' + val + '</' + tag + '>';
  }
  const [, bg, fg, pad, corner, extra = ''] =
    k === 'custom' ? ['自定', g.bg || '#e4f1e7', g.fg || '#244735', g.pad ?? 12, g.corner ?? 8] : styles[k];
  if (bg)
    return (
      '<div style="white-space:pre-wrap;background:' +
      bg +
      ';color:' +
      fg +
      ';padding:' +
      pad +
      'px;border-radius:' +
      corner +
      'px;font-size:16px;' +
      extra +
      '">' +
      val +
      '</div>'
    );
  return val;
}
function finalEffect(g, val) {
  const k = g.effect;
  const title = esc(g.caption ?? fxDefaults[k] ?? '展开查看')
    .replaceAll('$', '&#36;')
    .replaceAll('{', '&#123;')
    .replaceAll('}', '&#125;');
  if (k === 'hide') return '';
  if (k === 'alias') return title;
  if (k === 'prefix') return title + val;
  if (k === 'suffix') return val + title;
  if (k === 'separate') return '\n\n' + val + '\n\n';
  if (k === 'quote') return '“' + val + '”';
  if (k === 'paren') return '（' + val + '）';
  const content = decoration(g, val);
  if (k === 'fold' || k === 'opened' || (fx.includes(k) && g.fold))
    return (
      '<details' +
      (k === 'opened' ? ' open' : '') +
      '><summary>' +
      title +
      '</summary>' +
      content +
      '</details>'
    );
  return content;
}
const keyTarget = (t) => t.kind + '|' + t.text;
function targetName(t) {
  return t.kind === 'tag' ? '<' + t.text + '> 内的内容' : '原样文字「' + t.text.slice(0, 30) + '」';
}
function makeEffect(g) {
  const each = g.targets.map((t) => {
    const str = t.text.replace(/[.*+?^$()|[\]{}\\/]/g, '\\$&').replace(/\r?\n/g, '\\r?\\n');
    return t.kind === 'tag'
      ? '<' + str + '(?:\\s[^<>]*?)?>([\\s\\S]*?)<\\/' + str + '\\s*>'
      : '(' + str + ')';
  });
  const [label] = styles[g.effect];
  let val = g.targets.map((_, i) => '$' + (i + 1)).join('');
  val = finalEffect(g, val);
  return {
    id: g.id,
    scriptName: g.name || label + ' · ' + g.targets.map(targetName).join('、').slice(0, 64),
    findRegex: '/(?:' + each.join('|') + ')/g',
    replaceString: val,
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
function effects(kind = 'regex') {
  const rootDoc = w;
  let plan = plans.get(w);
  const getSel = () => {
    const el = $('#editor');
    if (!el) return '';
    return el.value.slice(el.selectionStart, el.selectionEnd);
  };
  const picked = getSel();
  const tags = new Map();
  for (const p of [pNow(), ...w.data.prompts]) {
    if (!p) continue;
    for (const m of textOf(p).matchAll(/<([a-zA-Z_\u3400-\u9fff][\w\u3400-\u9fff:.-]*)(?:\s[^<>]*?)?>/g)) {
      if (tags.has(m[1])) continue;
      const end = textOf(p).indexOf('</' + m[1] + '>', m.index + m[0].length);
      tags.set(
        m[1],
        end < 0
          ? ''
          : textOf(p)
              .slice(m.index + m[0].length, end)
              .trim()
              .slice(0, 600),
      );
    }
  }
  const fallback = { kind: 'tag', text: tags.keys().next().value || 'timebar' };
  const fromText = (s) => {
    const m = s.trim().match(/^<([\w\u3400-\u9fff:.-]+)(?:\s[^<>]*?)?>(?:[\s\S]*<\/\1>)?$/);
    return m ? { kind: 'tag', text: m[1] } : { kind: 'text', text: s };
  };
  const demo = (t) =>
    t.kind === 'tag'
      ? '<' + t.text + '>' + (tags.get(t.text) || '七月十七日 · 01:15　听泉轩') + '</' + t.text + '>'
      : t.text;
  const newGroup = (t) => ({
    id: uid(),
    targets: [t],
    effect: kind === 'regex' ? 'fold' : 'bamboo',
    name: '',
  });
  if (!plan) {
    plan = { groups: [newGroup(picked ? fromText(picked) : fallback)], i: 0 };
    plans.set(w, plan);
  } else if ((kind === 'style') !== fx.includes(plan.groups[plan.i].effect)) {
    const g = plan.groups[plan.i];
    g.effect = kind === 'style' ? g.lastStyle || 'bamboo' : g.lastRule || 'fold';
    g.caption = g.captions?.[g.effect];
  }
  const group = () => plan.groups[plan.i];
  const small = (a, t, k = '') => button(a, t, 'plain', k);
  const label = (i) => String.fromCharCode(65 + i);

  panel(
    '正则与美化',
    '<div id="wizard">' +
      '<small>只改变 AI 回复在聊天里的显示，不改预设正文、聊天原文或发送给模型的内容。</small>' +
      '<h4>1　选要处理的内容</h4><div id="groups"></div><div id="parts"></div>' +
      '<select id="sourceType" aria-label="选择内容来源"></select>' +
      area('literal', picked, 2) +
      '<div class="bar wrap">' +
      small('readSel', '读取新选区') +
      small('setOne', '替换本组目标') +
      small('withA', '加入本组') +
      small('newB', '另建一组') +
      '</div>' +
      '<small>同组共用一种效果。新选的内容可替换本组全部目标、加入本组或另建一组。</small>' +
      '<h4>2　挑选效果</h4><div id="modes" class="bar wrap"></div><div id="looks" class="bar wrap"></div>' +
      '<div id="fxSettings"></div><small id="fxHelp"></small><h4>3　查看实际匹配</h4><div class="bar wrap">' +
      small('resetDemo', '填入示例') +
      small('testFx', '重新测试') +
      '</div>' +
      area('trial', '', 4) +
      '<small id="hits"></small><div id="look"></div><p id="fxStatus"></p>' +
      '<div class="bar wrap">' +
      button('saveFx', '添加到预设草稿', 'primary') +
      small('clearFx', '重新设计') +small('restoreFx','撤销移除 / 重置')+
      '</div>' +
      '<small>添加后在「保存与导出」生效，需酒馆允许此预设的正则。不同主题可能改变样式。</small>' +
      '<details id="fxCode"><summary>查看和复制本组代码</summary><p>查找正则</p><pre id="fxFind"></pre>' +
      small('copyFind', '复制正则') +
      '<p>替换内容 · 可含美化 HTML</p><pre id="fxReplace"></pre>' +
      small('copyReplace', '复制替换内容') +
      small('copyRule', '复制整条规则 JSON') +
      '</details>' +
      '<details><summary>已绑定规则与高级设置</summary><div id="fxSaved"></div>' +
      small('expert', '高级正则编辑与测试') +
      '</details></div>',
  );
  const pane = $('#wizard');
  const live = document.createElement('section');
  live.className = 'liveFx';
  live.append($('#hits'), $('#look'), $('#fxStatus'), $('[data-act=saveFx]').parentElement);
  $('#dock').append(live);
  const chooser = $('#sourceType'),
    sample = $('#trial');
  const choices = [
    ['literal', '指定文字 · 只匹配一模一样的这段'],
    ['custom', '自己填写标签名称'],
    ...[...tags.keys()].map((t) => ['tag:' + t, '标签 <' + t + '> … </' + t + '>']),
  ];
  const init = picked ? fromText(picked) : group().targets[0];
  chooser.innerHTML = opt(
    choices,
    init.kind === 'text' ? 'literal' : tags.has(init.text) ? 'tag:' + init.text : 'custom',
  );
  $('#literal').value = init.text;
  const sync = () => {
    const type = chooser.value;
    $('#literal').hidden = type.startsWith('tag:');
    $('#literal').placeholder = type === 'custom' ? '标签名，如 timebar' : '输入原样文字或先拖选正文';
  };
  sync();
  function capture() {
    const v = chooser.value;
    const t = {
      kind: v === 'literal' ? 'text' : 'tag',
      text: v.startsWith('tag:') ? v.slice(4) : V('literal'),
    };
    if (t.kind === 'tag') {
      t.text = t.text.trim().replace(/^<|>$/g, '');
      if (!/^[a-zA-Z_\u3400-\u9fff][\w\u3400-\u9fff:.-]*$/.test(t.text))
        throw Error('请填单个标签名，如 timebar');
    }
    if (!t.text.trim() || t.text.length > 5000) throw Error('请选择 1 至 5000 字的目标');
    return t;
  }
  function put(a) {
    const t = capture();
    if (
      plan.groups.some(
        (g) => (a !== 'setOne' || g !== group()) && g.targets.some((x) => keyTarget(x) === keyTarget(t)),
      )
    )
      throw Error('这个目标已经添加过了');
    if (a === 'newB') {
      if (plan.groups.length >= 26) throw Error('本次最多设计 26 组');
      plan.groups.push(newGroup(t));
      plan.i = plan.groups.length - 1;
    } else if (a === 'withA') {
      if (group().targets.length >= 9) throw Error('每组最多 9 项，请另建一组');
      group().targets.push(t);
    } else group().targets = [t];
    draw(true);
  }
  function pendingTarget() {
    let pending = true;
    try {
      const t = capture();
      pending = !group().targets.some((x) => keyTarget(x) === keyTarget(t));
    } catch {}
    live.querySelector('[data-act=saveFx]').disabled = pending;
    $('#fxStatus').textContent = pending
      ? '新目标尚未加入。请在第 1 步点替换、加入本组或另建一组。'
      : '将保存 ' + plan.groups.length + ' 组显示规则。';
  }
  chooser.onchange = () => {
    sync();
    pendingTarget();
  };
  $('#literal').oninput = pendingTarget;
  let seq = 0;
  async function preview() {
    clearTimeout(sample.timer);
    const ticket = ++seq;
    const res = await runRules(sample.value, plan.groups.map(makeEffect));
    if (!pane.isConnected || ticket !== seq) return null;
    $('#hits').textContent = res.trace
      .map(
        (t, i) =>
          (plan.groups.length === 1 ? '' : label(i) + ' 组') +
          '命中 ' +
          t.匹配.length +
          (t.匹配.length === 100 ? '+' : '') +
          ' 处',
      )
      .join('　');
    safePreview($('#look'), res.source);
    if (!res.source) $('#look').textContent = '（处理后没有可见文字）';
    return res;
  }
  const update = () => preview().catch(warn);
  sample.oninput = () => {
    clearTimeout(sample.timer);
    sample.timer = setTimeout(() => {
      if (pane.isConnected) update();
    }, 200);
  };
  function refreshCode() {
    const rule = makeEffect(group());
    $('#fxFind').textContent = rule.findRegex;
    $('#fxReplace').textContent = rule.replaceString || '（留空，隐藏匹配内容）';
  }
  function draw(reset = false) {
    const g = group();
    $('#groups').innerHTML =
      plan.groups.length > 1
        ? '<small>切换目标组</small>' +
          plan.groups
            .map((item, i) =>
              button(
                'pickFx',
                label(i) + ' 组 · ' + item.targets.length + ' 项',
                i === plan.i ? 'soft' : 'plain',
                i,
              ),
            )
            .join('')
        : '';
    $('#parts').innerHTML = g.targets
      .map(
        (t, i) =>
          '<div class="bar"><span>已选　' +
          esc(targetName(t)) +
          '</span><i></i>' +
          (g.targets.length > 1 || plan.groups.length > 1 ? small('minusTarget', '移除', i) : '') +
          '</div>',
      )
      .join('');
    $('#modes').innerHTML = ['regex', 'style']
      .map((k, i) => button('modeFx', i ? '美化样式' : '正则处理', k === kind ? 'soft' : 'plain', k))
      .join('');
    $('#looks').innerHTML = (kind === 'regex' ? Object.keys(behaviors) : fx)
      .map((x) => button('styleFx', styles[x][0], x === g.effect ? 'primary' : '', x))
      .join('');
    $('#fxHelp').textContent = behaviors[g.effect]?.[1] || '选择样式可直接试看，也可以让卡片默认折叠。';
    $('#fxSettings').innerHTML =
      (fx.includes(g.effect) ? box('wrapFx', '同时折叠，点击展开', !!g.fold) : '') +
      (g.effect === 'custom'
        ? '<div class="bar wrap">' +
          field('fxBg', '背景', g.bg || '#e4f1e7', 'color') +
          field('fxFg', '文字', g.fg || '#244735', 'color') +
          '<label>内边距' +
          sel('fxPad', [0, 4, 8, 12, 16, 20, 24], g.pad ?? 12) +
          '</label><label>圆角' +
          sel('fxRadius', [0, 4, 8, 12, 18, 24], g.corner ?? 8) +
          '</label></div>'
        : '') +
      (Object.hasOwn(fxDefaults, g.effect) || (fx.includes(g.effect) && g.fold)
        ? field(
            'captionFx',
            g.effect === 'alias'
              ? '显示这句话'
              : ['prefix', 'suffix'].includes(g.effect)
                ? '附加文字'
                : '折叠标题',
            g.caption ?? fxDefaults[g.effect] ?? '展开查看',
          )
        : '');
    const updateLive = () => {
      refreshCode();
      clearTimeout(sample.timer);
      sample.timer = setTimeout(() => {
        if (pane.isConnected) update();
      }, 150);
    };
    if ($('#wrapFx'))
      $('#wrapFx').onchange = () => {
        g.fold = C('wrapFx');
        draw();
      };
    if ($('#captionFx'))
      $('#captionFx').oninput = () => {
        g.caption = V('captionFx');
        g.captions ??= {};
        g.captions[g.effect] = g.caption;
        updateLive();
      };
    for (const [id, key] of [
      ['fxBg', 'bg'],
      ['fxFg', 'fg'],
      ['fxPad', 'pad'],
      ['fxRadius', 'corner'],
    ]) {
      const el = $('#' + id);
      if (el)
        el.oninput = () => {
          g[key] = el.type === 'color' ? el.value : +el.value;
          updateLive();
        };
    }
    refreshCode();
    if (reset) sample.value = plan.groups.flatMap((g) => g.targets.map(demo)).join('\n\n');
    const existing = w.data.extensions?.regex_scripts;
    $('#fxSaved').innerHTML =
      Array.isArray(existing) && existing.length
        ? existing
            .map(
              (r, i) =>
                '<details><summary>' +
                esc((r.scriptName || '规则 ' + (i + 1)) + (r.disabled ? '（停用）' : '')) +
                '</summary><small>查找正则</small><pre>' +
                esc(r.findRegex) +
                '</pre><small>替换内容</small><pre>' +
                esc(r.replaceString || '（留空）') +
                '</pre>' +
                small('copyBound', '复制规则 JSON', i) +
                '</details>',
            )
            .join('')
        : '还没有绑定规则';
    pendingTarget();
    update();
  }
  pane.onclick = async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    e.stopPropagation();
    const a = btn.dataset.act,
      k = btn.dataset.k;
    try {
      if (a === 'copyBound') return copy(json(w.data.extensions.regex_scripts[+k]));
      if (a === 'copyFind') return copy(makeEffect(group()).findRegex);
      if (a === 'copyReplace') return copy(makeEffect(group()).replaceString);
      if (a === 'copyRule') return copy(json(makeEffect(group())));
      if (a === 'readSel') {
        const t = getSel();
        if (!t) throw Error('请在正文拖选一段文字');
        const parsed = fromText(t);
        chooser.value =
          parsed.kind === 'text' ? 'literal' : tags.has(parsed.text) ? 'tag:' + parsed.text : 'custom';
        $('#literal').value = parsed.text;
        sync();
        pendingTarget();
        return;
      }
      if (['setOne', 'newB', 'withA'].includes(a)) {
        put(a);
        group().touched = true;
        return;
      }
      if (a === 'pickFx') {
        plan.i = +k;
        kind = fx.includes(group().effect) ? 'style' : 'regex';
        const t = group().targets[0];
        chooser.value = t.kind === 'text' ? 'literal' : tags.has(t.text) ? 'tag:' + t.text : 'custom';
        $('#literal').value = t.text;
        sync();
      }
      if (a === 'styleFx') {
        const g = group();
        g.captions ??= {};
        g.captions[g.effect] = g.caption;
        g.effect = k;
        g.caption = g.captions[k];
        g[kind === 'style' ? 'lastStyle' : 'lastRule'] = k;
        group().touched = true;
      }
      if (a === 'modeFx') {
        kind = k;
        if (fx.includes(group().effect) !== (kind === 'style')) {
          const g = group();
          g.captions ??= {};
          g.captions[g.effect] = g.caption;
          g.effect = kind === 'style' ? g.lastStyle || 'bamboo' : g.lastRule || 'fold';
          g.caption = g.captions[g.effect];
        }
        group().touched = true;
      }
      if(a==='restoreFx'){
        if(!lastPlans.has(w))return toast('没有要恢复的设计');
        plans.set(w,lastPlans.get(w));lastPlans.delete(w);return effects(kind);
      }
      if (a === 'minusTarget'){
          lastPlans.set(w,clone(plan));
          group().targets.splice(+k, 1);
          if (!group().targets.length) {
            plan.groups.splice(plan.i, 1);
            plan.i = 0;
          }
          kind = fx.includes(group().effect) ? 'style' : 'regex';
          const t = group().targets[0];
          chooser.value = t.kind === 'text' ? 'literal' : tags.has(t.text) ? 'tag:' + t.text : 'custom';
          $('#literal').value = t.text;
          sync();
          draw(true);return;
      }
      if(a==='clearFx'){lastPlans.set(w,clone(plan));plans.delete(w);return effects(kind)}
      if (a === 'expert') {
        undock();
        return regexDialog();
      }
      if (a === 'saveFx') {
        if (btn.disabled) return;
        const rules = plan.groups.map(makeEffect);
        const test = await preview();
        if (!test || w !== rootDoc || btn.disabled) return;
        if (test.trace.some((x) => !x.匹配.length))
          throw Error('有目标组未命中。请先点「填入示例」并核对结果。');
        transact(
          '添加显示规则',
          (data) => {
            data.extensions ??= {};
            const arr = (data.extensions.regex_scripts ??= []);
            if (!Array.isArray(arr)) throw Error('请核对预设的原始规则');
            for (const r of rules) {
              const n = arr.findIndex((x) => x.id === r.id);
              if (n < 0) arr.push(r);
              else throw Error('正则编号已经存在，已停止添加。请到正则工坊选择需要修改的规则。');
            }
          },
          w,
          true,
        );
        draw();
        $('#fxStatus').textContent = '已写入草稿。请在正则工坊核对。';
        toast('已更新预设草稿中的显示规则');
        return;
      }
      draw(a === 'resetDemo');
    } catch (err) {
      warn(err);
    }
  };
  live.onclick = pane.onclick;
  if (picked && group().targets[0]?.text !== init.text) $('#literal').value = init.text;
  draw(true);
}

function regexDialog() {
  let saved = w.data.extensions?.regex_scripts || [];
  if (!Array.isArray(saved)) throw Error('未知正则存储结构，请查看完整字段');
  const demo = '<timebar>玄昭十五年七月十七日　01:15\n拜月教圣殿 · 九曲桥头　薄雾</timebar>';
  pop(
    '预设正则与美化',
    note(
      '只编辑本预设的规则。示例测试采用 JavaScript 正则，不执行 HTML、脚本和宏。实际显示还取决于酒馆主题和其他规则。',
    ) +
      '<div class="pair"><div>' +
      sel(
        'rule',
        [['', '新建 · 标签美化'], ...saved.map((r, i) => [i, r.scriptName || '规则 ' + (i + 1)])],
        '',
      ) +
      field('ruleName', '规则名', '时空栏') +
      '<div class="grid">' +
      field('tagName', '标签名', 'timebar') +
      sel('ruleKind', ['信息栏', '折叠内容', '保留标签内文字', '移除整段'], '信息栏') +
      '</div>' +
      '<div class="bar wrap">' +
      field('bg', '背景', '#e3eee5', 'color') +
      field('fg', '文字', '#224b39', 'color') +
      field('fontsize', '字号', 17, 'number') +
      button('buildRule', '生成规则') +
      '</div>' +
      field('pattern', '查找表达式', '') +
      '替换内容' +
      area('replaceRule', '', 4) +
      box('onlyShow', '仅美化显示', true) +
      box('disabled', '停用', true) +
      note('新规则用于 AI 回复，默认停用。启用前检查影响范围。') +
      '</div><div>示例输入' +
      area('sample', demo, 5) +
      '<div class="bar wrap">' +
      button('run', '测试当前规则', 'soft') +
      button('pipeline', '依次测试启用项') +
      button('mobile', '窄屏预览') +
      '</div><div id="look"></div><pre id="trace">点击测试查看命中和捕获</pre></div></div>',
    () => {
      let r = getRule();
      if (!r.scriptName || !r.findRegex) throw Error('请填写规则');
      new RegExp(r.findRegex.replace(/^\/(.*)\/[dgimsuvy]*$/s, '$1'));
      transact(
        '预设绑定正则',
        (d) => {
          d.extensions ??= {};
          d.extensions.regex_scripts ??= [];
          if (V('rule') === '') d.extensions.regex_scripts.push(r);
          else {
            const prev=d.extensions.regex_scripts[+V('rule')];
            if(!prev||!prev.id)throw Error('请重新选择带有编号的规则。');
            Object.assign(prev,{scriptName:r.scriptName,findRegex:r.findRegex,replaceString:r.replaceString});
          }
        },
        w,
        true,
      );
      toast('已写入草稿。规则是否运行还取决于酒馆的正则授权。');
    },
    '加入或更新草稿',
    true,
  );
  function getRule() {
    let r =
      V('rule') !== ''
        ? clone(saved[+V('rule')])
        : {
            id: uid(),
            trimStrings: [],
            placement: [2],
            runOnEdit: true,
            substituteRegex: 0,
            minDepth: null,
            maxDepth: null,
            promptOnly: false,
          };
    return {
      ...r,
      scriptName: V('ruleName'),
      findRegex: V('pattern'),
      replaceString: V('replaceRule'),
      disabled: C('disabled'),
      markdownOnly: C('onlyShow'),
    };
  }
  const build = () => {
    const tag = V('tagName');
    if (!/^[A-Za-z][\w-]*$/.test(tag)) throw Error('请使用英文标签名，不带尖括号');
    $('#pattern').value = '/<' + tag + '>([\\s\\S]*?)<\\/' + tag + '>/g';
    $('#replaceRule').value = [
      '<div style="white-space:pre-wrap;background:' +
        V('bg') +
        ';color:' +
        V('fg') +
        ';padding:12px;border-radius:9px;font-size:' +
        Math.max(10, Math.min(38, +V('fontsize'))) +
        'px">$1</div>',
      '<details><summary>' + esc(V('ruleName')) + '</summary>$1</details>',
      '$1',
      '',
    ][$('#ruleKind').selectedIndex];
  };
  const test = async (multi) => {
    let rules = multi ? saved.filter((r) => !r.disabled) : [getRule()];
    const res = await runRules(V('sample'), rules);
    if (!$('#look')) return;
    $('#trace').textContent =
      '处理结果\n' +
      res.source.slice(0, 4000) +
      '\n\n匹配详情（最多 100 处）\n' +
      json(res.trace).slice(0, 9000);
    const preview = $('#look');
    safePreview(preview, res.source);
  };
  $('#rule').onchange = () => {
    if (V('rule') === '') {
      build();
      return;
    }
    let r = saved[+V('rule')];
    $('#pattern').value = r.findRegex;
    $('#replaceRule').value = r.replaceString;
    $('#ruleName').value = r.scriptName;
    $('#onlyShow').checked = r.markdownOnly;
    $('#disabled').checked = r.disabled;
  };
  for (let [act, fn] of Object.entries({
    buildRule: () => {
      build();
      return test(false);
    },
    run: () => test(false),
    pipeline: () => test(true),
    mobile: () => $('#look').classList.toggle('phone'),
  })) {
    $('[data-act=' + act + ']').onclick = (e) => {
      e.stopPropagation();
      Promise.resolve().then(fn).catch(warn);
    };
  }
  build();
  test(false).catch(warn);
}
const DEFAULT_HOTKEYS = {
  enabled: true,
  singleKey: true,
  toggleApp: 'Alt+Shift+J',
  save: 'Ctrl+S',
  use: 'A',
  keep: 'X',
  later: 'F',
  next: 'J',
  prev: 'K',
  edit: 'E',
};
const HOTKEY_META = [
  ['toggleApp', '呼出 / 收起校墨（全局）', true],
  ['save', '打开保存与导出', true],
  ['use', '对比 · 采纳当前差异', false],
  ['keep', '对比 · 保留原文并跳过', false],
  ['later', '对比 · 标为待复看', false],
  ['next', '对比 · 下一处差异', false],
  ['prev', '对比 · 上一处差异', false],
  ['edit', '对比 · 直接编辑原文', false],
];
const CONFLICT_HOTKEYS = {
  'Ctrl+C': '系统复制',
  'Ctrl+V': '系统粘贴',
  'Ctrl+X': '系统剪切',
  'Ctrl+Z': '系统撤销',
  'Ctrl+A': '系统全选',
  'Ctrl+W': '关闭浏览器标签页',
  'Ctrl+T': '新建浏览器标签页',
  'Ctrl+R': '刷新网页',
  'Ctrl+N': '新建浏览器窗口',
  'Ctrl+L': '聚焦地址栏',
  'Ctrl+F': '浏览器页内查找',
  'Ctrl+P': '浏览器打印',
  'Ctrl+Shift+I': '浏览器开发者工具',
  'Ctrl+Shift+J': '浏览器控制台',
  'Alt+F4': '关闭系统窗口',
  'Alt+A': '微信默认截图快捷键',
  'Ctrl+Alt+A': 'QQ 默认截图快捷键',
  'Alt+Tab': '切换系统窗口',
};
function getHotkeys() {
  return { ...DEFAULT_HOTKEYS, ...(S.hotkeys || {}) };
}
function formatKeyEvent(e) {
  const code = e.code || '';
  const key = e.key || '';
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return '';
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  let main = '';
  if (/^Key[A-Z]$/.test(code)) main = code.slice(3);
  else if (/^Digit[0-9]$/.test(code)) main = code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(key)) main = key;
  else if (key === 'ArrowUp') main = 'Up';
  else if (key === 'ArrowDown') main = 'Down';
  else if (key === 'ArrowLeft') main = 'Left';
  else if (key === 'ArrowRight') main = 'Right';
  else if (key === ' ') main = 'Space';
  else if (key.length === 1) main = key.toUpperCase();
  else main = key;
  if (!main) return '';
  parts.push(main);
  return parts.join('+');
}
function matchHotkey(e, spec) {
  if (!spec) return false;
  return formatKeyEvent(e).toLowerCase() === String(spec).toLowerCase();
}

function settingsDialog() {
  pop(
    '设置 · 浮世录·校墨 1.4.53',
    button('jmDeviceOpen','电脑与手机同步')+'<h3>功能说明</h3>'+sel('hintStyle',[['inline','逐条显示'],['hover','悬浮说明 · 指向或点按问号']],S.hintStyle||'inline')+
      box('hideHints','隐藏功能说明（底栏可随时恢复）',S.hideHints)+
      '<h3>外观与阅读</h3>' +
      sel(
        'theme',
        [
          ['follow', '跟随酒馆美化'],
          ['day', '日间'],
          ['night', '夜间'],
          ['hua', '和花花'],
        ],
        VALID_THEMES.has(S.theme) ? S.theme : 'follow',
      ) +
      '<div class="grid">' +
      field('fs', '正文字号 14–34', S.fs, 'number') +
      field('lh', '行距 1.3–2.6', S.lh, 'number') +
      field('width', '条目目录宽度', S.width, 'number') +
      sel(
        'font',
        [
          ['', '跟随酒馆'],
          ['sans-serif', '黑体'],
          ['serif', '宋体'],
          ['monospace', '等宽'],
        ],
        S.font,
      ) +
      '</div>' +
      box('count', '用酒馆估算 Token', S.count) +
      box('hideBear', '隐藏侧栏头像', S.hideBear) +
      `<details class="lk-fold lk-subfold" ${S.uiColors?.enabled ? 'open' : ''}><summary><span>校墨内部自定义配色</span><small>${S.uiColors?.enabled ? '已启用' : '可选'} ▾</small></summary>
        <div class="lk-fold-body">
          ${box('uiColorOn', '启用自定义配色（覆盖所选主题色）', !!S.uiColors?.enabled)}
          <div class="jm-ui-colors">
            <label class="lk-color"><input type="color" id="ui-paper" value="${esc(S.uiColors?.paper || '#fffef8')}"><span>纸面底色</span></label>
            <label class="lk-color"><input type="color" id="ui-bg" value="${esc(S.uiColors?.bg || '#f2f3e9')}"><span>侧栏背景</span></label>
            <label class="lk-color"><input type="color" id="ui-fg" value="${esc(S.uiColors?.fg || '#26332b')}"><span>正文文字</span></label>
            <label class="lk-color"><input type="color" id="ui-main" value="${esc(S.uiColors?.main || '#306149')}"><span>主强调色</span></label>
          </div>
        </div>
      </details>
      <div class="lk-box jm-scheme-box" id="ui-scheme-box">
        <div class="lk-box-head"><b>我的校墨外观方案</b><small id="ui-scheme-count">自定义保存</small></div>
        <div class="jm-scheme-row">
          <input id="ui-scheme-name" placeholder="给当前校墨外观起个名（如：夜间护眼宋体）" maxlength="48">
          <button type="button" id="ui-scheme-save" class="soft">存为方案</button>
        </div>
        <div class="jm-scheme-row">
          <select id="ui-scheme-pick" aria-label="选择已保存的校墨外观方案"></select>
          <button type="button" id="ui-scheme-apply">套用</button>
          <button type="button" id="ui-scheme-update" title="用当前界面上的校墨外观设置覆盖更新所选方案">更新所选</button>
          <button type="button" id="ui-scheme-del" class="jm-btn-danger">删除</button>
        </div>
        <div class="jm-st-mini-acts">
          <button type="button" id="ui-reset-default" class="jm-btn-danger">一键还原校墨默认外观</button>
        </div>
      </div>` +
      (() => {
        const hk = getHotkeys();
        const rows = HOTKEY_META.map(
          ([k, lbl]) =>
            `<div class="jm-hk-row"><span>${esc(lbl)}</span><button type="button" class="jm-hk-btn" data-hk-key="${esc(k)}" title="点击后按下你想设定的键位；按 Backspace 可清空禁用">${esc(hk[k] || '未设置')}</button></div>`,
        ).join('');
        return (
          `<h3>快捷键设置</h3>` +
          `<details class="lk-fold lk-subfold"><summary><span>自定义快捷键与防冲突保护</span><small>${hk.enabled ? '已启用' : '已关闭'} ▾</small></summary>` +
          `<div class="lk-fold-body">` +
          `<div class="lk-help">点击任意键位按钮后直接按键盘即可改键（按 Backspace 清空禁用）。会自动拦截 Ctrl+C/V、Alt+A（微信截图）、Ctrl+Alt+A（QQ 截图）等常见冲突快捷键。</div>` +
          box('hkEnabled', '启用校墨快捷键（关闭后仅保留 Esc 退出）', !!hk.enabled) +
          box('hkSingleKey', '启用对比页单键速审（如 A/X/F/J/K，怕误触可关闭）', !!hk.singleKey) +
          `<div id="jm-hk-list" class="jm-hk-list">${rows}</div>` +
          `<div class="jm-st-mini-acts"><button type="button" id="jm-hk-reset">恢复默认快捷键</button></div>` +
          `</div></details>`
        );
      })() +
      '<h3>历史与备份</h3><div class="grid">' +
      field('days', '归档或移除草稿后保留操作明细（天）', S.days, 'number') +
      field('long', '自动版本及归档保留（天）', S.long, 'number') +
      '</div>' +
      note(
        '填 0 不自动清理。手动保存、加星、进行中的草稿与资料库不自动过期。按当前网站、浏览器与酒馆账号分开保存。清除站点数据有丢失风险。',
      ) +
      '<div id="usage"></div><div class="bar wrap">' +
      button('backup', '完整备份 · 全部校墨数据') +
      button('restoreBackup', '从备份追加草稿与历史') +
      button('cleanup', '清理过期历史') +
      '</div>',
    async () => {
      const n = (id, min, max) => {
        let v = Number(V(id));
        if (!V(id) || v < min || v > max || !Number.isFinite(v)) throw Error('请核对数值范围');
        return v;
      };
      const data = {
        hintStyle:V('hintStyle'),hideHints:C('hideHints'),theme: V('theme'),
        fs: n('fs', 14, 34),
        lh: n('lh', 1.3, 2.6),
        font: V('font'),
        width: n('width', 200, 460),
        count: C('count'),
        hideBear: C('hideBear'),
        uiColors: C('uiColorOn')
          ? { enabled: true, paper: V('ui-paper'), bg: V('ui-bg'), fg: V('ui-fg'), main: V('ui-main') }
          : null,
        hotkeys: {
          ...getHotkeys(),
          enabled: C('hkEnabled'),
          singleKey: C('hkSingleKey'),
          ...Object.fromEntries(HOTKEY_META.map(([k]) => [k, $('#jm-hk-list [data-hk-key="' + k + '"]')?.dataset.val ?? getHotkeys()[k]])),
        },
        days: n('days', 0, 50000),
        long: n('long', 0, 50000),
      };
      const rows = await db.titles(),
        changed = rows.filter((r) => {
          let t = expires(r),
            prev = S;
          S = { ...prev, ...data };
          let next = expires(r);
          S = prev;
          return next && (!t || next < t);
        });
      if(changed.length){
        const apply=$('#layer [data-act=submit]'),key=JSON.stringify(data);
        if(apply.dataset.ack!==key){
          apply.dataset.ack=key;apply.textContent='确认缩短期限并应用';
          toast('将影响 '+changed.length+' 条历史，过期后下次打开时清除。再次点击确认。',8000);return false;
        }
      }
      Object.assign(S, data, { uiTouched: true });
      theme();
      render();
      schedule();
    },
    '应用设置',
  );
  const uiSchemes = schemeStore('ui');
  function renderUiSchemes(selectId = '') {
    const sel = $('#ui-scheme-pick');
    const cnt = $('#ui-scheme-count');
    if (!sel) return;
    const list = uiSchemes.list();
    if (cnt) cnt.textContent = list.length ? `已存 ${list.length} 套` : '尚未保存';
    sel.innerHTML = list.length
      ? list.map((x) => `<option value="${esc(x.id)}" ${selectId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')
      : '<option value="">暂无已存方案</option>';
  }
  function readUiForm() {
    return {
      theme: V('theme'),
      fs: Number(V('fs')) || 18,
      lh: Number(V('lh')) || 1.86,
      width: Number(V('width')) || 248,
      font: V('font'),
      hideBear: C('hideBear'),
      uiColors: C('uiColorOn')
        ? { enabled: true, paper: V('ui-paper'), bg: V('ui-bg'), fg: V('ui-fg'), main: V('ui-main') }
        : null,
    };
  }
  function fillUiForm(cfg) {
    if ($('#theme')) $('#theme').value = VALID_THEMES.has(cfg.theme) ? cfg.theme : 'follow';
    if ($('#fs')) $('#fs').value = cfg.fs ?? 18;
    if ($('#lh')) $('#lh').value = cfg.lh ?? 1.86;
    if ($('#width')) $('#width').value = cfg.width ?? 248;
    if ($('#font')) $('#font').value = cfg.font || '';
    if ($('#hideBear')) $('#hideBear').checked = !!cfg.hideBear;
    const on = !!cfg.uiColors?.enabled;
    if ($('#uiColorOn')) $('#uiColorOn').checked = on;
    if ($('#ui-paper')) $('#ui-paper').value = cfg.uiColors?.paper || '#fffef8';
    if ($('#ui-bg')) $('#ui-bg').value = cfg.uiColors?.bg || '#f2f3e9';
    if ($('#ui-fg')) $('#ui-fg').value = cfg.uiColors?.fg || '#26332b';
    if ($('#ui-main')) $('#ui-main').value = cfg.uiColors?.main || '#306149';
  }
  renderUiSchemes();
  if ($('#ui-scheme-save')) {
    $('#ui-scheme-save').onclick = () => {
      const inp = $('#ui-scheme-name');
      const nm = (inp?.value || '').trim() || `校墨外观 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
      const saved = uiSchemes.save(nm, readUiForm());
      if (inp) inp.value = '';
      renderUiSchemes(saved.id);
      toast(`已保存校墨外观方案「${saved.name}」`);
    };
  }
  if ($('#ui-scheme-apply')) {
    $('#ui-scheme-apply').onclick = () => {
      const id = $('#ui-scheme-pick')?.value;
      const item = uiSchemes.list().find((x) => x.id === id);
      if (!item) return toast('请先选择一个已保存的外观方案');
      fillUiForm(item.data);
      Object.assign(S, item.data, { uiTouched: true });
      theme();
      schedule();
      toast(`已套用校墨外观方案「${item.name}」`);
    };
  }
  if ($('#ui-scheme-update')) {
    $('#ui-scheme-update').onclick = () => {
      const id = $('#ui-scheme-pick')?.value;
      const item = uiSchemes.list().find((x) => x.id === id);
      if (!item) return toast('请先选择一个要更新的外观方案');
      const saved = uiSchemes.save(item.name, readUiForm());
      renderUiSchemes(saved.id);
      toast(`已用当前外观设置更新方案「${item.name}」`);
    };
  }
  if ($('#ui-scheme-del')) {
    let delTimer = null;
    $('#ui-scheme-del').onclick = () => {
      const btn = $('#ui-scheme-del');
      const id = $('#ui-scheme-pick')?.value;
      const item = uiSchemes.list().find((x) => x.id === id);
      if (!item) return toast('暂无可删除的方案');
      if (btn.dataset.ack !== id) {
        btn.dataset.ack = id;
        btn.classList.add('jm-btn-danger-ack');
        btn.textContent = '确认删除？';
        toast(`再次点击删除外观方案「${item.name}」`, 4000);
        clearTimeout(delTimer);
        delTimer = setTimeout(() => {
          btn.dataset.ack = '';
          btn.classList.remove('jm-btn-danger-ack');
          btn.textContent = '删除';
        }, 4500);
        return;
      }
      clearTimeout(delTimer);
      btn.dataset.ack = '';
      btn.classList.remove('jm-btn-danger-ack');
      btn.textContent = '删除';
      uiSchemes.remove(id);
      renderUiSchemes();
      toast(`已删除外观方案「${item.name}」`);
    };
  }
  // Bind hotkey recorder inside settingsDialog
  {
    const hk = getHotkeys();
    let recordingBtn = null;
    for (const [k] of HOTKEY_META) {
      const b = $('#jm-hk-list [data-hk-key="' + k + '"]');
      if (b) b.dataset.val = hk[k] || '';
    }
    const stopRec = () => {
      if (!recordingBtn) return;
      recordingBtn.classList.remove('recording');
      recordingBtn.textContent = recordingBtn.dataset.val || '未设置';
      recordingBtn = null;
    };
    const hkListEl = $('#jm-hk-list');
    if (hkListEl) {
      hkListEl.onclick = (ev) => {
        const b = ev.target.closest('.jm-hk-btn');
        if (!b) return;
        ev.stopPropagation();
        if (recordingBtn === b) return stopRec();
        stopRec();
        recordingBtn = b;
        b.classList.add('recording');
        b.textContent = '请按新键位…（Esc取消 / 退格清空）';
      };
      const onRecKey = (ev) => {
        if (!recordingBtn || !recordingBtn.isConnected) {
          document.removeEventListener('keydown', onRecKey, true);
          return;
        }
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (ev.key === 'Escape') return stopRec();
        if (ev.key === 'Backspace' || ev.key === 'Delete') {
          recordingBtn.dataset.val = '';
          stopRec();
          toast('已清空该快捷键');
          return;
        }
        const combo = formatKeyEvent(ev);
        if (!combo) return;
        const keyName = recordingBtn.dataset.hkKey;
        const needMod = HOTKEY_META.find(([k]) => k === keyName)?.[2];
        if (needMod && !combo.includes('+')) {
          toast('全局/保存快捷键需带 Ctrl 或 Alt 组合键，防止打字误触', 4500);
          return;
        }
        const conflict = Object.entries(CONFLICT_HOTKEYS).find(([c]) => c.toLowerCase() === combo.toLowerCase());
        if (conflict) {
          toast(`与「${conflict[1]}」(${conflict[0]}) 冲突，请换一个组合键`, 4500);
          return;
        }
        const dup = HOTKEY_META.find(([k]) => k !== keyName && ($('#jm-hk-list [data-hk-key="' + k + '"]')?.dataset.val || '').toLowerCase() === combo.toLowerCase());
        if (dup) {
          toast(`该键位已被「${dup[1]}」占用，请换一个或先清空旧键位`, 4500);
          return;
        }
        recordingBtn.dataset.val = combo;
        stopRec();
        toast('已设为 ' + combo + '（点底部确定保存生效）');
      };
      document.addEventListener('keydown', onRecKey, true);
    }
    const hkReset = $('#jm-hk-reset');
    if (hkReset) {
      hkReset.onclick = (ev) => {
        ev.stopPropagation();
        stopRec();
        if ($('#hkEnabled')) $('#hkEnabled').checked = DEFAULT_HOTKEYS.enabled;
        if ($('#hkSingleKey')) $('#hkSingleKey').checked = DEFAULT_HOTKEYS.singleKey;
        for (const [k] of HOTKEY_META) {
          const b = $('#jm-hk-list [data-hk-key="' + k + '"]');
          if (b) {
            b.dataset.val = DEFAULT_HOTKEYS[k];
            b.textContent = DEFAULT_HOTKEYS[k];
          }
        }
        toast('已恢复默认快捷键（点底部确定保存）');
      };
    }
  }
  if ($('#ui-reset-default')) {
    let resetTimer = null;
    $('#ui-reset-default').onclick = () => {
      const btn = $('#ui-reset-default');
      if (btn.dataset.ack !== '1') {
        btn.dataset.ack = '1';
        btn.classList.add('jm-btn-danger-ack');
        btn.textContent = '确认还原校墨默认外观？（再次点击）';
        toast('再次点击将恢复校墨默认主题、字号、行距、字体、目录宽度与配色（不影响已保存的方案）', 5000);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          btn.dataset.ack = '';
          btn.classList.remove('jm-btn-danger-ack');
          btn.textContent = '一键还原校墨默认外观';
        }, 5500);
        return;
      }
      clearTimeout(resetTimer);
      btn.dataset.ack = '';
      btn.classList.remove('jm-btn-danger-ack');
      btn.textContent = '一键还原校墨默认外观';
      const defUi = { theme: 'follow', fs: 18, lh: 1.86, width: 248, font: '', hideBear: false, uiColors: null };
      fillUiForm(defUi);
      Object.assign(S, defUi);
      theme();
      schedule();
      toast('已一键还原为校墨默认外观');
    };
  }
  navigator.storage?.estimate().then((o) => {
    if ($('#usage'))
      $('#usage').textContent = '当前站点合计使用约 ' + ((o.usage || 0) / 1048576).toFixed(1) + ' MB';
  });
}
function help() {
  const entries = [
    [
      '1. 从哪里开始？草稿安全吗？',
      '点顶部「打开」载入酒馆预设或导入 JSON。你在校墨里做的全部修改（正文、条目美化、状态栏美化、正则规则）都会先保存在本地独立草稿里，不会立刻改动酒馆原预设；直到点「保存与导出」复核确认后才会真正写入酒馆。底部「隐藏说明 / 显示说明」可随时一键收起或展开全站提示。',
    ],
    [
      '2. 编辑正文、插宏与批量管理',
      '编辑栏按功能分为 4 组：正文编辑（排版、插入宏、查找替换、检查标签）、美化与正则、酒馆显示与批注、查阅与流转。「插入宏」已全部中文化并按用途折叠分组，在「我的自定义宏」组内可直接新建和删除常用宏。左侧目录支持按「未插入」筛选未进顺序组的条目，双击标题或点 ✎ 可直接改名。',
    ],
    [
      '3. 条目美化（给酒馆预设列表换皮肤）',
      '专门美化酒馆里的预设条目列表与快捷悬浮菜单，分「整体风格」「条目外观」「标题与归类」「开关与联动」4 个标签页。支持按标题把条目折叠成归类分组、保存/更新自己的多套美化方案，底栏「一键还原酒馆默认」带二次确认，随时可回到酒馆原样。',
    ],
    [
      '4. 状态栏美化（正则版 vs 写入版）',
      '内置 18 款零代码样式模板，选基础款式时可勾选只套用配色/边框/字体/标题栏，不会冲掉你调好的透明度和尺寸。支持「正则版美化」（省 Token、对所有同名标签生效）和「写入版美化」（免开正则、精准替换条目里的标签块且绝不碰规则）两种方式，也可直接导入别人的整份预设只提取状态栏美化。',
    ],
    [
      '5. 正则工坊与 MVU 角色卡兼容',
      '给不懂正则的新手准备了「8 个常见场景新手速查」和一键快捷规则（含「安全隐藏 MVU 变量块」）。所有作用位置和生效方式都有白话说明；若规则碰到 MVU 系统标签却未勾选「仅影响聊天显示」，会自动弹出防误伤提醒并提供一键修复。正则工坊与状态栏美化共用同一份正则列表，按 01→02 顺序执行并支持 ↑↓ 调序。',
    ],
    [
      '6. 对比页：点点点秒审 + 点段直换 + 自由选区',
      '顶栏按「对比来源｜显示方式｜条间切换」分 3 组，底栏按「本条进度｜范围与动作」分 2 组。看差异时无需低头找按钮：点任意高亮直接弹出手边浮条（采纳/保留/稍后/改原文）；想按自己想法换段落，点「点段直换」先点右侧一段再点左侧一段直接换；拖选任意文字也可直接替换或插到光标处。改完后点「✓ 一键审完本条」即可一次清完剩余未审标记。',
    ],
    [
      '7. 保存前复核与干净导出',
      '点「本次修改」或「保存与导出」可逐项复核本轮草稿改动（条目、正则/状态栏美化、条目美化），并自由勾选本次是否携带正则或条目美化。导出时会自动剔除私人批注、本地方案、空规则数组和孤立排序项，保证写回酒馆或分享给别人的 JSON 干净无残留。',
    ],
    [
      '8. 校墨内部外观与快捷键',
      '点右上角「设置」可切换校墨自身主题、微调自定义配色并保存多套校墨外观方案（带一键还原默认）。常用快捷键：Ctrl/⌘+Z 撤销、Alt+Shift+J 在酒馆和校墨间快速切换；对比页按 A 采纳、X 保留、F 稍后、J/K 上下切差异、Esc 退出净屏。',
    ],
  ];
  pop(
    '使用说明',
    '<div class="bar brand">' +
      icon +
      '<b>浮世录·校墨　1.4.53</b><small>作者　钟意</small></div>' +
      note('编辑、对比和合并酒馆聊天补全预设，收藏段落、恢复旧稿。只有点击「保存与导出」并确认才会写入。') +
      '<input id="guideSearch" type="search" placeholder="搜索说明，例如 选文、开关、覆盖">'+entries
        .map(
          ([t, s], i) =>
            '<details ' + (!i ? 'open' : '') + '><summary>' + t + '</summary><p>' + esc(s) + '</p></details>',
        )
        .join(''),
  );
  $('#guideSearch').oninput=()=>{const q=V('guideSearch').trim().toLowerCase();all('.mb details').forEach((d,i)=>{d.hidden=!d.textContent.toLowerCase().includes(q);d.open=q?!d.hidden:!i})};
}

let dockFn, dockClean;
function undock() {
  dockClean?.();
  dockClean = null;
  $('#dock').hidden = true;
  $('#dock').replaceChildren();
  dockFn = null;
}
function panel(title, body, fn = null, ok = '应用到草稿') {
  dockClean?.();
  dockClean = null;
  const el = $('#dock');
  dockFn = fn;
  el.hidden = false;
  el.innerHTML =
    '<div class="bar"><b>' +
    esc(title) +
    '</b><i></i>' +
    button('undock', '×', 'plain', '', '收起面板') +
    '</div><div class="dock-content">' +
    body +
    '</div>' +
    (fn ? button('dockApply', ok, 'primary') : '');
}
function manage() {
  if ($('#manager')) return undock();
  const arr = chosen(),
    lock = arr.some((p) => w.locks.includes(p.identifier) || p.marker);
  const cannotRemove = lock || arr.some(builtin);
  const group = (label, ...rows) =>
    '<h4>' +
    label +
    '</h4><div class="grid">' +
    rows
      .map(([a, name, off]) =>
        button(a, name, a === 'delete' ? 'danger' : '').replace(
          '<button',
          '<button ' + (off || !arr.length ? 'disabled' : ''),
        ),
      )
      .join('') +
    '</div>';
  panel(
    '条目管理 · ' + arr.length + ' 项',
    '<div id="manager">' +
      note(arr.map((p) => p.name).join('、') || '请勾选条目序号') +
      group(
        '顺序与复制',
        ['move', '移动到…'],
        ['duplicate', '复制到…'],
        ['enable', '启用'],
        ['disable', '禁用'],
      ) +
      group(
        '正文与属性',
        ['batchProps', '批量改属性'],
        ['split', '拆出原文选区', lock || arr.length !== 1],
        ['join', '合并条目', lock || arr.length < 2],
        ['format', '排版', lock],
      ) +
      group(
        '私人整理',
        ['collect', '收藏为组合'],
        ['groupName', '目录分组'],
        ['pin', '置顶 / 取消置顶'],
        ['lock', arr.every((p) => w.locks.includes(p.identifier)) ? '解锁正文' : '锁定正文'],
      ) +
      group(
        '移出可撤销 · 删除前确认',
        ['unused', '仅移出本组', cannotRemove],
        ['delete', '从全部组删除', cannotRemove],
      ) +
      '<p>勾序号多选，Shift 连选。拖动其中一项可移动整组。</p></div>',
  );
}
function duration(n) {
  return Number(n) ? n + ' 天' : '不按时间清理';
}
function archiveInfo() {
  return (
    '保存在校墨工作区。起始版和最终版保留 ' +
    duration(S.long) +
    '，中间操作记录从归档起' +
    (Number(S.days) ? '再留 ' : '') +
    duration(S.days) +
    '。连续输入会合并记录。当前草稿继续使用，重置本轮审稿标记和撤销列表，不写入酒馆。'
  );
}
function extra() {
  if ($('#filesPage')) return undock();
  const line = (a, t, desc, cls = '') =>
    '<section>' + button(a, t, cls) + '<p>' + esc(desc) + '</p></section>';
  panel(
    '备份与归档',
    '<div id="filesPage">'+line('jmDeviceOpen','电脑与手机同步','同一酒馆账号下同步草稿、历史、批注和资料库。')+'<h3>当前草稿 · ' +
      esc(w.name) +
      '</h3>' +
      line(
        'snapshot',
        '保存一个本地版本',
        '把当前草稿存进校墨历史，可命名、写备注。手动版本不按时间清理，不下载文件。',
      ) +
      '<h3>全部本地数据</h3>' +
      line(
        'backup',
        '下载校墨完整备份 JSON',
        '包含全部 ' +
          S.docs.length +
          ' 份草稿、各自的对比进度、历史、私人批注、资料库及设置。用于迁移或恢复，含私人内容，请勿公开。',
      ) +
      line(
        'restoreBackup',
        '从完整备份追加副本',
        '选择校墨备份 JSON。草稿以独立副本加入，同时追加收藏和历史。原有草稿与界面偏好不变，副本的撤销列表重新开始。',
      ) +
      '<h3>结束本轮</h3>' +
      line('archive', '归档本轮，继续编辑', archiveInfo()) +
      line(
        'dropDoc',
        '移除这份本地草稿',
        '只移除「' +
          w.name +
          '」及随稿保存的本地整理信息。起始版、最终版和操作按归档期限保留。其他草稿、收藏和酒馆预设不受影响。',
        'danger',
      ) +
      '</div>',
  );
}
// Record view locations, never snapshots of the text. Back must not undo an edit.
const trails = new WeakMap();
function notePage() {
  if (!w) return;
  const stack = trails.get(w) || [];
  const loc = {
    tab,
    id: w.id,
    right: w.right.key || '',
    other: w.right.id || '',
    compareOverview,
    rightOnlyId,
    parameterPage,
    entryProps,
    showSide,
    inFocus,
    readSide,
    filter,
    compareFilter,
    only: S.only,
    index: state().idx,
    top: $('#list')?.scrollTop || 0,
    overviewTop: $('#overviewList')?.scrollTop || 0,
  };
  if (!eq(stack.at(-1), loc)) stack.push(loc);
  if (stack.length > 60) stack.shift();
  trails.set(w, stack);
}
function goBack() {
  if (!$('#dock').hidden) return undock();
  if (refOpen) {
    refOpen = false;
    return render();
  }
  if (entryProps && tab === 0) {
    entryProps = false;
    return render();
  }
  const stack = trails.get(w);
  while (stack?.length) {
    const prev = stack.pop();
    if (
      prev.tab === tab &&
      prev.id === w.id &&
      prev.parameterPage === parameterPage &&
      prev.compareOverview === compareOverview &&
      prev.inFocus === inFocus &&
      prev.readSide === readSide &&
      prev.only === S.only &&
      prev.rightOnlyId === rightOnlyId
    )
      continue;
    if (prev.id && !by(w.data, prev.id)) continue;
    if (prev.tab === 1 && prev.right !== (w.right.key || '')) continue;
    if (prev.tab === 1 && !prev.compareOverview && !prev.right && w.right.forId &&
        prev.id !== w.right.forId && !w.pasteDrafts?.[prev.id]) continue;
    leaveEntry();
    selected.clear();
    multiMode = false;
    lastRange = {};
    tab = prev.tab;
    w.id = prev.id;
    parameterPage = prev.parameterPage;
    entryProps = prev.entryProps;
    compareOverview = prev.compareOverview;
    rightOnlyId = prev.rightOnlyId;
    if (tab === 1 && prev.right) w.right.id = prev.other;
    else if (tab === 1) autoMatch();
    showSide = prev.showSide;
    inFocus = prev.inFocus;
    readSide = prev.readSide;
    filter = prev.filter;
    compareFilter = prev.compareFilter;
    S.only = prev.only;
    state().idx = prev.index;
    render();
    if ($('#list')) $('#list').scrollTop = prev.top;
    if ($('#overviewList')) $('#overviewList').scrollTop = prev.overviewTop;
    schedule();
    return;
  }
  if (tab !== 0 || parameterPage) {
    tab = 0;
    parameterPage = false;
    reset();
    render();
    schedule();
    return;
  }
  toast('已在最初的编辑页。');
}
function inspectOrder() {
  panel(
    '检查标签、重复段落和宏',
    '<p>选择一次生成操作，按发送顺序检查这一组启用的条目。只读检查，不发请求。</p>' +
      sel(
        'trig',
        [
          ['normal', '普通回复'],
          ['continue', '继续生成'],
          ['impersonate', '代写用户'],
          ['swipe', '滑动换回复'],
          ['regenerate', '重新生成'],
          ['quiet', '静默生成'],
        ],
        'normal',
      ) +
      '<div id="checks"></div>',
  );
  const fill = () => {
    const list = E.check(w.data, w.g, V('trig')),
      ok = list.filter((x) => x.startsWith('已配对')),
      dynamic = list.filter((x) => x.startsWith('未展开')),
      issues = list.filter((x) => !ok.includes(x) && !dynamic.includes(x));
    $('#checks').innerHTML =
      '<h4>' +
      (issues.length ? '建议核对 ' + issues.length + ' 处' : '未发现明显异常') +
      '</h4>' +
      issues.map(note).join('') +
      '<details><summary>已正常配对 ' +
      ok.length +
      ' 组</summary><p>开始和结束标签可以分在不同条目。箭头表示它们各自所在的条目。</p>' +
      ok.map(note).join('') +
      '</details>' +
      (dynamic.length
        ? '<details><summary>哪些内容无法静态检查？</summary>' + dynamic.map(note).join('') + '</details>'
        : '') +
      '<p>若提示嵌套顺序，请看内层标签是否先闭合。示例文字也可能被识别为标签，按需核对。</p>';
  };
  $('#trig').onchange = fill;
  fill();
}
function verifyLocks(d, before, next) {
  for (const id of d.locks || []) {
    const old = by(before, id),
      future = by(next, id);
    if (old && (!future || textOf(old) !== textOf(future)))
      throw Error('「' + old.name + '」正文已锁定，解锁后才能改写。');
  }
}
function fastCollect() {
  const rg = currentRange('a'),
    text = rg ? view.a.slice(...rg) : view.a;
  if (!text) throw Error('请先选择原文');
  S.items.unshift({
    id: uid(),
    name: pNow().name + (rg ? ' · 选段' : ' · 正文'),
    tags: '',
    source: w.name,
    note: '',
    time: Date.now(),
    entries: [E.make(pNow().name, text)],
  });
  schedule();
  toast('已收藏到资料库');
}

async function act(a, k, e) {
  if(fsApplying)return
  if(a==='jmDeviceOpen'){finish();await flush();fsJmOpen();return}
  if(a==='jmSync'){if(k!=='toggle'){finish();await flush()}await fsJm.act(k);return}
  if (
    !w &&
    ![
      'open',
      'help',
      'settings',
      'close',
      'submit',
      'dismiss',
      'import',
      'newPreset',
      'toggleHints',
      'restoreBackup',
      'backup',
      'cleanup',
      'stOpen',
      'reloadDoc',
      'doc',
      'tab',
      'side',
      'native',
    ].includes(a)
  )
    return openDialog();
  if (!['pick', 'select', 'dismiss', 'submit'].includes(a)) finish();
  let st = w ? state() : null,
    h = view.h,
    r = () => historyRows.find((r) => r.id === k),
    item = () => S.items.find((t) => t.id === k);
  if (
    [
      'params',
      'pairGo',
      'pairStep',
      'nextAudit',
      'sidebarNextAudit',
      'focus',
      'only',
      'expand',
      'pairs',
      'base',
      'ops',
      'compare',
    ].includes(a) ||
    (a === 'tab' && (+k !== tab || (tab === 1 && !compareOverview))) ||
    (a === 'select' && k !== w.id && !multiMode && !e.ctrlKey && !e.metaKey && !e.shiftKey)
  )
    notePage();
  switch (a) {
    case 'goBack':
      return goBack();
    case 'dockApply': {
      const fn = dockFn;
      if (fn && (await fn()) !== false && fn === dockFn) undock();
      return;
    }
    case 'undock':
      return undock();
    case 'submit':
      return submit();
    case 'dismiss':
      return dismiss();
    case 'close':
      return close();
    case 'side':
      showSide = !showSide;
      $('#work').classList.toggle('no-side', !showSide);
      if ($('.review-nav') && S.align) requestAnimationFrame(align);
      return;
    case 'tab':
      if (!w) return openDialog();
      rememberScroll();
      leaveEntry();
      if (tab !== +k) {
        selected.clear();
        multiMode = false;
        lastPick = null;
      }
      tab = +k;
      if (tab === 1 && !doc(w.right.key) && w.right.text == null && !w.right.base && S.docs.some((d) => d !== w))
        return openComparison([...S.docs].reverse().find((d) => d !== w).key);
      parameterPage = false;
      entryProps = false;
      rightOnlyId = '';
      compareOverview = false;
      readSide = '';
      inFocus = false;
      lastRange = {};
      onlyDiff = false;
  onlyUnused = false;
      showSide = innerWidth > (tab === 1 ? 850 : 780);
      render();
      schedule();
      return;
    case 'help':
      return help();
    case 'settings':
      return settingsDialog();
    case 'open':
      return openDialog();
    case 'newPreset':
    case 'clonePreset':
      return pop(
        a === 'newPreset' ? '新建预设' : '复制当前稿',
        field('pTitle', '名称', a === 'newPreset' ? '新预设' : (w?.name || '预设') + ' · 副本') +
          note('从当前模板继承全部参数。新建仅保留内置条目，移除自定义条目和预设绑定规则。'),
        () => {
          const data = clone(
            w?.data ||
              presets()[0]?.data || {
                prompts: [
                  {
                    identifier: 'main',
                    name: 'Main Prompt',
                    system_prompt: true,
                    role: 'system',
                    content: '',
                  },
                ],
                prompt_order: [{ character_id: 100001, order: [{ identifier: 'main', enabled: true }] }],
              },
          );
          if (a === 'newPreset') {
            data.prompts = data.prompts.filter(builtin);
            for (let g of data.prompt_order) g.order = g.order.filter((e) => !!by(data, e.identifier));
            if (data.extensions) delete data.extensions.regex_scripts;
          }
          const sourceDoc=w;
          const newDoc=create(a==='newPreset'?withoutPresentation(data):data, V('pTitle') || '新预设');
          if(a==='clonePreset'&&sourceDoc){newDoc.margin=clone(book(sourceDoc));newDoc.appearance=clone(sourceDoc.appearance);render();schedule()}
        },
      );
    case 'rename':
      if (!w) return;
      return pop('修改草稿名', field('pTitle', '仅修改本地名称', w.name), () => {
        w.name = V('pTitle') || w.name;
        schedule();
        render();
      });
    case 'stOpen': {
      let known = S.docs.find((d) => d.source === k);
      if (known)
        return pop(
          '已打开过这份预设',
          button('doc', '继续上次草稿', 'primary', known.key) +
            button('reloadDoc', '另开当前已保存版本', '', k),
        );
    }
    case 'reloadDoc':
      dismiss();
      return create(livePreset(k), k, true);
    case 'doc':
      dismiss();
      return switchDoc(k);
    case 'import':
      return openFile();
    case 'rightFile':
      return openFile(true);
    case 'unmatchRight':
      if (!doc(w.right.key)) return;
      w.right.id = '';
      w.right.overrides ??= {};
      w.right.overrides[w.id] = '';
      pairCache = null;
      resetReview();
      render();
      schedule();
      toast('已解除当前条目的配对，整份修改稿仍在');
      return;
    case 'clearRight':
      if (w.right.forId && w.pasteDrafts) delete w.pasteDrafts[w.right.forId];
      w.right = {};
      rightOnlyId = '';
      compareOverview = false;
      readSide = '';
      inFocus = false;
      lastRange = {};
      pairCache = null;
      resetReview();
      render();
      schedule();
      toast('已关闭当前修改稿');
      return;
    case 'export':
      if (w) return exportDialog();
      return;
    case 'save':
      return saveDialog();
    case 'useOrig':
      return; // handled directly by the naming dialog
    case 'params':
      dismiss();
      finish();
      parameterPage = true;
      tab = 0;
      entryProps = false;
      refOpen = false;
      return render();
    case 'returnEdit':
      parameterPage = false;
      return render();
    case 'native':
      close();
      document.querySelector('#ai-config-button .drawer-toggle:not(:has(.openIcon))')?.click();
      return;
    case 'fullJson':
      return rawEditor();
    case 'rawEntry':
      return rawEditor(true);
    case 'more':
      return extra();
    case 'backup':
      return backup();
    case 'restoreBackup':
      return restoreBackup();
    case 'cleanup': {
      await flush();
      const list = (await db.titles()).filter((r) => expires(r) && expires(r) <= Date.now());
      if (!list.length) return toast('没有过期记录');
      return ask('清理 ' + list.length + ' 项', list.map((t) => t.label).join('、'), async () => {
        drops.push(...list.map((r) => r.id));
        await flush();
        render();
      });
    }
    case 'pick':
      return pick(k, e.shiftKey);
    case 'select':
      if (multiMode || e.ctrlKey || e.metaKey || e.shiftKey) return pick(k, e.shiftKey);
      selected.clear();
      return selectEntry(k);
    case 'peek':
      return peek(w.key, k);
    case 'onlyUnused':
      onlyUnused = !onlyUnused;
      sidebar();
      return;
    case 'onlyDiff':
      onlyDiff = !onlyDiff;
      return sidebar();
    case 'multi':
      multiMode = !(multiMode || selected.size);
      if (!multiMode) selected.clear();
      return sidebar();
    case 'manage':
      return manage();
    case 'groups':
      groupMenu = !groupMenu;
      return sidebar();
    case 'rowToggle': {
      transact('切换启用状态', () => {
        const row = entry(w.data, k, w.g);
        if (row) row.enabled = !row.enabled;
        else insertRow(w, k, '', true);
        const rules=computeToggleRules(w,k,!!entry(w.data,k,w.g)?.enabled);
        for(const [list,on] of [[rules.enable,true],[rules.disable,false]])
          for(const id of list){const target=entry(w.data,id,w.g);if(target)target.enabled=on;}
      });
      return render();
    }
    case 'all':
    case 'none':
      selected = new Set(a === 'all' ? showList().map((p) => p.identifier) : []);
      sidebar();
      dismiss();
      return;
    case 'move':
    case 'duplicate':
    case 'enable':
    case 'disable':
    case 'delete':
    case 'unused':
    case 'batchProps':
    case 'join':
    case 'split':
    case 'pin':
    case 'lock':
      if (a === 'lock' && e.target.closest('main') && tab === 0) {
        selected.clear();
        multiMode = false;
      }
    case 'groupName':
      return batch(a);
    case 'group':
      dismiss();
      tab = 0;
      groupMenu = true;
      showSide = true;
      parameterPage = false;
      return render();
    case 'new':
      return newEntry();
    case 'props':
      entryProps = !entryProps;
      if (entryProps) {
        refOpen = false;
        drawer();
      }
      return render();
    case 'toggle': {
      if (!pNow()) return;
      let turnedOn = true;
      let syncCount = 0, offCount = 0;
      transact('切换启用状态', (d) => {
        const row = entry(d, w.id, w.g);
        if (row) {
          row.enabled = !row.enabled;
          turnedOn = row.enabled;
        } else {
          insertRow(w, w.id, '', true);
          turnedOn = true;
        }
        const { enable, disable } = computeToggleRules(w, w.id, turnedOn);
        for (const eid of enable) {
          const er = entry(d, eid, w.g);
          if (er && !er.enabled) { er.enabled = true; syncCount++; }
        }
        for (const did of disable) {
          const dr = entry(d, did, w.g);
          if (dr && dr.enabled) { dr.enabled = false; offCount++; }
        }
      });
      render();
      if (syncCount || offCount) {
        const parts = [];
        if (syncCount) parts.push('联动开启 ' + syncCount + ' 条');
        if (offCount) parts.push((turnedOn ? '自动关闭 ' : '联动关闭 ') + offCount + ' 条');
        toast('已' + parts.join('，'));
      }
      return;
    }
    case 'undo':
    case 'redo':
      return undo(a === 'redo');
    case 'copy': {
      const rg = currentRange('a'),
        s = tab === 1 ? view.a : textOf(pNow());
      return copy(rg ? s.slice(...rg) : s);
    }
    case 'compare':
      return selectCompare();
    case 'quickPasteGo': {
      let s = ($('#cmpQuickPaste')?.value || '').trim();
      if (!s) return toast('请先在上方输入框粘贴或输入修改稿');
      if ((s.startsWith('{') && !s.startsWith('{{')) || /^```json/.test(s)) {
        let d;
        try {
          d = E.parse(s);
        } catch (err) {
          if (s.includes('"prompts"')) throw err;
        }
        if (d?.prompts) return addRight(d, '粘贴的预设');
      }
      const looksMulti =
        /^#{1,6}\s+\S/m.test(s) ||
        /^(?:条目|标题|名称|ID|id)\s*[：:]\s*\S|^【[^】\n]{1,60}】\s*$|^[-=—_*]{3,}\s*$/m.test(s);
      if (looksMulti) return importNotebookCompare(s, '粘贴的记事本');
      const st = stripBriefingMeta(s);
      if (st.stripped) { s = st.cleaned; toast('已自动剥离外部编辑稿的「编辑指引」与「正文」标注'); }
      return setRight({ text: s, forId: w.id, name: '粘贴的文字', part: null });
    }
    case 'paste':
      return paste();
    case 'base':
      dismiss();
      return setRight({ base: true });
    case 'leftChoose':
      showSide = true;
      $('#work').classList.remove('no-side');
      return;
    case 'expand':
      readSide = readSide ? '' : k;
      return render();
    case 'focus':
      rememberScroll();
      S.only = false;
      inFocus = !inFocus;
      readSide = '';
      st.goto = true;
      return render();
    case 'fullMode':
    case 'only':
      rememberScroll();
      inFocus = false;
      S.only = a === 'only';
      lastRange = {};
      st.goto = true;
      render();
      schedule();
      return;
    case 'sync':
    case 'align':
      rememberScroll();
      S[a] = !S[a];
      render();
      schedule();
      return;
    case 'fontDown':
    case 'fontUp':
      S.fs = Math.max(14, Math.min(34, S.fs + (a === 'fontDown' ? -1 : 1)));
      theme();
      schedule();
      return;
    case 'filters':
      ignoreOpen = !ignoreOpen;
      rememberScroll();
      return review();
    case 'resetFilter':
      S.filter = { mode: S.filter.mode };
      resetPosition();
      review();
      schedule();
      return;
    case 'undoResult':
      if (!recent) return;
      if (recent.edits.length > 1 && canUnswap()) return undoExchange();
      return act(recent.edits[0].side === 'a' ? 'undo' : 'undoRight', '', e);
    case 'inspectResult':
      return inspectResult();
    case 'resultPosition':
      return resultPosition();
    case 'prev':
    case 'next':
      return step(a === 'prev' ? -1 : 1);
    case 'diffs':
      return diffList();
    case 'gotoDiff':
      dismiss();
      return newIndex(+k);
    case 'confirmRow':
      return decideRow(k);
    case 'jumpKeep':
      return goKept();
    case 'auditFilter':
      return filterAudit(k);
    case 'sidebarNextAudit':
    case 'nextAudit':
      return nextAudit();
    case 'keep':
    case 'later':
      return markReview(a);
    case 'markAllDone': {
      const stNow = state();
      let count = 0;
      for (const z of view.hs) {
        if (!stNow.marks[z.key]) {
          stNow.marks[z.key] = 'keep';
          count++;
        }
      }
      const d = doc(w.right.key);
      if (d) {
        const pair = auditedRows(d).find(matchRow);
        if (pair?.progress?.sig && !pair.progress.decision) {
          pair.progress.st.accepted = pair.progress.sig;
        }
      }
      recent = null;
      lastRange = {};
      if (stNow.scope === 'selection') stNow.scope = 'diff';
      schedule();
      review();
      return toast(count ? '已将本条剩余 ' + count + ' 处差异全部标为已审' : '本条已全部审完');
    }
    case 'resetAllMarks': {
      const stNow = state();
      stNow.marks = {};
      const d = doc(w.right.key);
      if (d) {
        const pair = auditedRows(d).find(matchRow);
        if (pair?.progress?.st) pair.progress.st.accepted = '';
      }
      recent = null;
      lastRange = {};
      schedule();
      review();
      return toast('已清空本条已审标记，可重新核对');
    }
    case 'revisit': {
      for (let i = 1; i <= view.hs.length; i++) {
        const j = (st.idx + i - (pendingResult() ? 1 : 0)) % view.hs.length;
        if (st.marks[view.hs[j].key] === 'later') return newIndex(j);
      }
      return toast('还没有标记待复看的差异');
    }
    case 'savePiece':
      return fastCollect();
    case 'fastFormat': {
      const fmt = { ...(S.fmt || {}) };
      if (fmt.blank === 3) fmt.blank = /\n\s*\n/.test(view.raw) ? 1 : 0;
      return writeLeft(E.format(view.raw, fmt), '对比时排版原文');
    }
    case 'exchange':
      return exchange();
    case 'undoExchange':
      return undoExchange();
    case 'toggleAutoNext':
      S.autoNext = S.autoNext === false;
      review();
      schedule();
      return toast(S.autoNext ? '已开启连审：采纳后自动跳到下一处' : '已关闭连审：采纳后停在原处');
    case 'setScope':
      paraPickMode = false;
      paraPick = { a: null, b: null };
      hideCmpFloat();
      state().scope = k;
      delete state().draft;
      updateScope();
      updateParaPickUI();
      schedule();
      return;
    case 'toggleParaPick':
      paraPickMode = !paraPickMode;
      paraPick = { a: null, b: null };
      hideCmpFloat();
      if (paraPickMode) {
        lastRange = {};
        (shadow.getSelection?.() || window.getSelection())?.removeAllRanges?.();
        endWriting(false);
        updateParaPickUI();
      } else {
        updateParaPickUI();
        updateScope();
      }
      return;
    case 'appendPickToEnd': {
      if (!paraPick.b) return toast('请先点选右侧修改稿的一段');
      const [bl, br, bLine] = paraPick.b;
      const val = view.b.slice(bl, br);
      const sep = view.a.length && !view.a.endsWith('\n') ? '\n\n' : '';
      const next = view.a + lineEnd(sep + val, view.a);
      paraPickMode = false;
      paraPick = { a: null, b: null };
      hideCmpFloat();
      writeLeft(next, '追加段落 · 第' + bLine + '段', { ranges: [[view.a.length, view.a.length], [bl, br]], value: val });
      return toast('已将修改稿第 ' + bLine + ' 段追加到原文末尾');
    }
    case 'floatUse':
      hideCmpFloat();
      return use();
    case 'floatKeep':
      hideCmpFloat();
      return markReview('keep');
    case 'floatLater':
      hideCmpFloat();
      return markReview('later');
    case 'floatEdit': {
      hideCmpFloat();
      const el = $('#a .active')?.closest('[data-from]') || fragments('a')[0];
      if (el) beginWriting(el);
      return;
    }
    case 'floatAppendRight': {
      const rSel = currentRange('b', false);
      if (!rSel) return toast('请先拖选修改稿文字');
      const val = view.b.slice(...rSel);
      const sep = view.a.length && !view.a.endsWith('\n') ? '\n\n' : '';
      const next = view.a + lineEnd(sep + val, view.a);
      hideCmpFloat();
      lastRange = {};
      writeLeft(next, '追加选文到原文末尾', { ranges: [[view.a.length, view.a.length], rSel], value: val });
      return toast('已将所选文字追加到原文末尾');
    }
    case 'floatDelLeft': {
      const lSel = currentRange('a', false);
      if (!lSel) return toast('请先拖选要删除的原文文字');
      const next = splice(view.a, lSel[0], lSel[1], '');
      hideCmpFloat();
      lastRange = {};
      writeLeft(next, '删去所选原文', { ranges: [lSel, [0, 0]], value: '' });
      return toast('已删去所选原文（可 Ctrl+Z 撤销）');
    }
    case 'toggleMore':
      moreActionsOpen = !moreActionsOpen;
      if ($('#reviewMore')) $('#reviewMore').hidden = !moreActionsOpen;
      if ($('[data-act="toggleMore"]')) {
        $('[data-act="toggleMore"]').classList.toggle('soft', moreActionsOpen);
        $('[data-act="toggleMore"]').classList.toggle('plain', !moreActionsOpen);
      }
      return;
    case 'inlineRename': {
      const h2 = $('.title h2.editable-title');
      if (h2 && k) startInlineRename(h2, k);
      return;
    }
    case 'editAlias': {
      const cur = book(w).aliases[w.id] || '';
      pop(
        '设置私人标题（仅校墨内显示）',
        '<p class="note">仅在浮世录·校墨的目录和标题栏显示，不会修改预设里的正式条目名称。留空保存即可清除。</p>' +
          '<input id="aliasInput" type="text" value="' + esc(cur) + '" placeholder="输入方便自己记忆的别名…" style="width:100%;margin-top:8px">',
        () => {
          const val = V('aliasInput').trim();
          changeBook('设置私人标题', (b) => {
            if (val) b.aliases[w.id] = val;
            else delete b.aliases[w.id];
          });
          sidebar();
          edit();
          toast(val ? '已设置私人标题' : '已清除私人标题');
        },
        '保存',
      );
      setTimeout(() => $('#aliasInput')?.focus(), 20);
      return;
    }
    case 'quickEdit':
      return act('writeSide', 'a', e);
    case 'clearRange':
      lastRange = {};
      (shadow.getSelection?.() || window.getSelection())?.removeAllRanges?.();
      state().scope = 'diff';
      updateScope();
      return;
    case 'copyRight': {
      const rg = currentRange('b');
      return rg ? copy(view.b.slice(...rg)) : toast('请先选中修改稿文字');
    }
    case 'use':
      return use();
    case 'both':
      dismiss();
      return use(true);
    case 'reviewPanel':
      return reviewPanel($('.review-nav').dataset.panel === k ? '' : k);
    case 'clean':
      return reviewPanel('clean');
    case 'exitClean':
      return reviewPanel('');
    case 'nextTodo':
      dismiss();
      return step(1, true);
    case 'manual':
      return manualPair();
    case 'unpair':
      st.manual = [];
      dismiss();
      review();
      schedule();
      return;
    case 'reverse':
      return reverseWrite();
    case 'swap': {
      const right = view.r;
      if (!right.d || !right.p || view.part) throw Error('仅可交换两份已打开的完整条目');
      const before = w;
      const oldId = w.id;
      dismiss();
      w = right.d;
      S.active = w.key;
      w.id = right.p.identifier;
      return setRight({ key: before.key, id: oldId });
    }
    case 'writeSide': {
      if (writing?.side === k) return endWriting();
      const el = $('#' + k + ' .active')?.closest('[data-from]') || fragments(k)[0];
      if (el) beginWriting(el);
      else toast('当前没有可编辑的差异，请切换全文。');
      return;
    }
    case 'undoRight':
      dismiss();
      if (view.r.d) return undo(false, view.r.d);
      if (w.tempUndo) {
        w.right = w.tempUndo;
        delete w.tempUndo;
        keepResult('撤销修改稿');
        state().manual = [];
        render();
        schedule();
      }
      return;
    case 'readBase':
      return panel(
        '本轮打开时的原文',
        '<div class="pure">' + esc(textOf(by(w.base, w.id)) || '本轮新增条目，打开时没有正文。') + '</div>',
      );
    case 'pure':
      return panel('原文 · 只读', '<div class="pure">' + esc(view.raw) + '</div>');
    case 'resumeText':
      return selectEntry(w.right.forId);
    case 'pairs':
      return pairList();
    case 'addExclusive':
      return batchPairs(doc(w.right.key), [[null, rightOnlyId]], true);
    case 'bulkPair':
      return batchPairs(
        doc(V('cmpDoc')),
        all('.pairpick:checked').map((e) => JSON.parse(e.value)),
      );
    case 'pairStep': {
      const list = filteredPairs(doc(w.right.key));
      const i = list.findIndex((r) =>
        rightOnlyId ? r.q?.identifier === rightOnlyId : r.p?.identifier === w.id,
      );
      const pos = pairRows(doc(w.right.key));
      const current = pos.findIndex((r) =>
        rightOnlyId ? r.q?.identifier === rightOnlyId : r.p?.identifier === w.id,
      );
      const next =
        i >= 0
          ? list[i + +k]
          : +k > 0
            ? list.find((r) => pos.indexOf(r) > current)
            : [...list].reverse().find((r) => pos.indexOf(r) < current);
      if (!next) return toast(list.length ? '已到列表边界' : '可切换到全部条目');
      choosePair(next.p?.identifier, next.q?.identifier);
      keepInView($('.pair-side.current'));
      return;
    }
    case 'pairGo': {
      const [id, j] = JSON.parse(k);
      return choosePair(id, j);
    }
    case 'pairConfig':
    case 'pairOrder': {
      const d = doc(w.right.key) || doc(V('cmpDoc')),
        o = a === 'pairOrder',
        pick = (x) => (o ? x.data.prompt_order : E.settings(withoutPresentation(x.data)));
      return pop(
        o ? '顺序和启用状态' : '预设参数',
        compareJSON(pick(w), pick(d), w.name + ' / ' + d.name) +
          note('若要局部采用，修改下方左侧 JSON 后确认。') +
          area('copyJson', json(pick(w)), 8) +
          button('fillConfig', '填入右侧全部', '', d.key + (o ? '1' : '0')),
        () => {
          const v = E.parse(V('copyJson'));
          transact(
            '修改配置',
            (data) => {
              if (o) {
                if (v.some((g) => g.order.some((x) => !by(data, x.identifier))))
                  throw Error('含未导入的条目，请先加入正文');
                data.prompt_order = v;
              } else {
                if (Array.isArray(v) || !v || typeof v !== 'object') throw Error('配置应为对象');
                const params={...v, prompts:data.prompts, prompt_order:data.prompt_order};
                if(params.extensions)params.extensions=clone(params.extensions);
                copyField(params,data,'tavern_helper');
                copyField(params,data,'regex_scripts');
                w.data=restorePresentation(params,data);
              }
            },
            w,
            true,
          );
          render();
        },
        '更新左侧配置',
        true,
      );
    }
    case 'fillConfig': {
      let d = doc(k.slice(0, -1));
      $('#copyJson').value = json(k.endsWith('1') ? d.data.prompt_order : E.settings(withoutPresentation(d.data)));
      return;
    }
    case 'ref':
      if (entryProps) {
        entryProps = false;
        refOpen = true;
        return render();
      }
      refOpen = !refOpen;
      if (refOpen && !$('#drawer')) {
        tab = 0;
        render();
      } else drawer();
      return;
    case 'refPin':
      refPins.push([refKey, refId]);
      refPins = refPins.slice(-6);
      return drawer();
    case 'refGo':
      return peek(...refPins[+k]);
    case 'refResult':
      return peek(...JSON.parse(k));
    case 'refCompare':
      return setRight({ key: refKey, id: refId });
    case 'refEdit': {
      let d = doc(refKey),
        p = by(d.data, refId);
      guard(refId, d);
      const el=$('#drawer');
      el.innerHTML='<b>'+esc(p.name)+'</b>'+area('refEdit',textOf(p),12)+'<div class="bar">'+button('refCancel','取消')+button('refSave','应用修改','primary')+'</div>';
      $('#refEdit').focus({ preventScroll: true });return;
    }
    case 'refCancel':return drawer();
    case 'refSave':{
      const d=doc(refKey),p=by(d.data,refId);guard(refId,d);
      transact('修改参考条目',()=>p.content=lineEnd(V('refEdit'),p.content),d);render();return
    }
    case 'insertSelect':
    case 'pull':
    case 'push':
      return insertSelect(a === 'pull', a === 'push');
    case 'format':
      return formatDialog();
    case 'replace':
      return replaceDialog();
    case 'macro':
      return macro();
    case 'macroPick':
      $('#mac').value = k;
      return;
    case 'readNotes':{
      if($('#readNotes'))return undock();
      const renderCmpNotes=(editKey='')=>{
        const rows=book(w).list.filter(a=>a.id===w.id);
        const pendingHere=rows.filter(a=>anchor(w,a).status);
        const headBar=pendingHere.length?('<div class="bar wrap" style="margin-bottom:8px"><small style="color:var(--warn,#9a6700)">本条有 '+pendingHere.length+' 项待复核</small><i></i>'+button('cmpConfirmAll','✓ 本条全部确认','soft jm-note-confirm')+'</div>'):'';
        const body=rows.length?rows.map(a=>{
          const loc=anchor(w,a);
          if(editKey===a.key){
            return '<article class="jm-cmp-note-card" data-key="'+esc(a.key)+'"><strong>'+esc(commentKind[a.kind])+(a.level?' · '+esc(a.level):'')+'</strong>'+
              '<textarea class="jm-cmp-note-edit" rows="4" style="width:100%;margin:6px 0;padding:6px;border-radius:6px;border:1px solid var(--line);font:inherit">'+esc(a.text)+'</textarea>'+
              '<div class="bar">'+button('cmpSaveNote','保存并确认','primary',a.key)+button('cmpCancelEdit','取消','plain')+'</div></article>';
          }
          const confirmBtn=loc.status?button('cmpConfirmNote',a.quote?'改为整条并确认':'✓ 确认仍适用','soft jm-note-confirm',a.key):'';
          return '<article class="jm-cmp-note-card"><strong>'+esc(commentKind[a.kind])+(a.level?' · '+esc(a.level):'')+(loc.status?' · <span style="color:var(--warn,#9a6700)">'+esc(loc.status)+'</span>':'')+'</strong>'+
            (a.quote?'<small>选文：'+esc(a.quote)+'</small>':'')+
            '<p>'+esc(a.text)+'</p>'+
            '<div class="bar wrap" style="margin-top:6px">'+confirmBtn+button('cmpEditNote','修改','plain',a.key)+button('cmpDelNote','删除','plain',a.key)+'</div></article>';
        }).join(''):'<div class="note">本条暂无批注。</div>';
        panel('原文批注 · 改完顺手复核','<div id="readNotes">'+headBar+body+'</div>');
        const box=$('#readNotes');
        if(box){
          box.onclick=(ev)=>{
            const btn=ev.target.closest('button[data-act]');
            if(!btn)return;
            ev.stopPropagation();
            const act=btn.dataset.act, keyId=btn.dataset.key;
            const p=by(w.data,w.id);
            if(act==='cmpConfirmAll'){
              let c=0;
              changeBook('对比页确认本条批注',b=>{
                for(const x of b.list){
                  if(x.id!==w.id||!anchor(w,x).status)continue;
                  if(p)x.base=normText(p);
                  if(x.quote){x.quote=undefined;x.start=undefined;}
                  c++;
                }
              });
              if(c)toast('已确认本条 '+c+' 项批注仍适用');
              return renderCmpNotes();
            }
            const item=book(w).list.find(x=>x.key===keyId);
            if(act==='cmpCancelEdit')return renderCmpNotes();
            if(!item)return;
            if(act==='cmpConfirmNote'){
              changeBook('对比页确认批注',()=>{
                if(p)item.base=normText(p);
                if(item.quote){item.quote=undefined;item.start=undefined;}
              });
              toast('已确认此条批注仍适用');
              return renderCmpNotes();
            }
            if(act==='cmpEditNote')return renderCmpNotes(keyId);
            if(act==='cmpSaveNote'){
              const ta=btn.closest('article')?.querySelector('.jm-cmp-note-edit');
              const val=(ta?.value||'').trim();
              if(!val)return toast('批注内容不能为空');
              changeBook('对比页修改并确认批注',()=>{
                item.text=val;
                if(p)item.base=normText(p);
                if(item.quote&&anchor(w,item).status){item.quote=undefined;item.start=undefined;}
              });
              toast('已保存并确认批注');
              return renderCmpNotes();
            }
            if(act==='cmpDelNote'){
              changeBook('对比页删除批注',b=>{const idx=b.list.indexOf(item);if(idx>=0)b.list.splice(idx,1);});
              toast('已删除批注');
              return renderCmpNotes();
            }
          };
        }
      };
      return renderCmpNotes();
    }
    case 'toggleHints':
      S.hideHints=!S.hideHints;detailsMode();schedule();return;
    case 'aiBrief': return aiBriefDialog();
    case 'downloadBrief': return download(w.name+'-编辑稿.md',briefing(w));
    case 'goSummary':
      dismiss();
      tab = 2;
      render();
      return;
    case 'confirmAllPending': {
      const onlyFlag = k === '1';
      let count = 0;
      changeBook('一键复核确认全部待复核批注', (b) => {
        for (const a of b.list) {
          if (a.kind === 'private' || !anchor(w, a).status) continue;
          const p = by(w.data, a.id);
          if (!p) continue;
          a.base = normText(p);
          if (a.quote) {
            a.quote = undefined;
            a.start = undefined;
            
          }
          count++;
        }
      });
      if (count) toast(`已确认 ${count} 项批注仍适用，本次将随预设发布。`);
      const prevScroll = $('#layer .mb')?.scrollTop || 0;
      const prevName = $(onlyFlag ? '#exportName' : '#saveName')?.value;
      const prevChecks = {};
      for (const cid of ['includeRegex', 'includeLook', 'alsoFile', 'alsoSwitch', 'carryAI']) {
        if ($('#' + cid)) prevChecks[cid] = $('#' + cid).checked;
      }
      dismiss();
      return saveDialog(onlyFlag, { scrollTop: prevScroll, openPending: false, name: prevName, checks: prevChecks });
    }
    case 'confirmOnePending': {
      const [keyId, onlyStr] = String(k || '').split('|');
      const onlyFlag = onlyStr === '1';
      const target = book(w).list.find(x => x.key === keyId);
      if (target) {
        const p = by(w.data, target.id);
        if (p) {
          changeBook('复核确认批注', () => {
            target.base = normText(p);
            if (target.quote) {
              target.quote = undefined;
              target.start = undefined;
              
            }
          });
          toast('已确认该条批注仍适用。');
        }
      }
      const prevScroll = $('#layer .mb')?.scrollTop || 0;
      const wasOpen = !!$('#layer .jm-pending-details')?.open;
      const prevName = $(onlyFlag ? '#exportName' : '#saveName')?.value;
      const prevChecks = {};
      for (const cid of ['includeRegex', 'includeLook', 'alsoFile', 'alsoSwitch', 'carryAI']) {
        if ($('#' + cid)) prevChecks[cid] = $('#' + cid).checked;
      }
      dismiss();
      return saveDialog(onlyFlag, { scrollTop: prevScroll, openPending: wasOpen, name: prevName, checks: prevChecks });
    }
    case 'jumpPendingNote': {
      dismiss();
      tab = 0;
      w.id = k;
      notesOpen = true;
      render();
      return;
    }
    case 'fileOnly': {
      const n=V('saveName').trim();
      if(!validName(n))throw Error('请输入有效名称');
      const obj=output(w,C('carryAI'));
      if ($('#includeRegex') && !C('includeRegex') && obj.extensions) delete obj.extensions.regex_scripts;
      if ($('#includeLook') && !C('includeLook')) writeLook(obj, { ...readLook(w), publish: false });
      validate(obj);
      download(n.replace(/\.json$/i,'')+'.json',obj);dismiss();return;
    }
    case 'hideRow':return entryLook([k],'hidden');
    case 'hideST':case 'pinST':if(w.id)return entryLook([w.id],a==='pinST'?'quick':'hidden');return;
    case 'hideMulti':if(selected.size)return entryLook([...selected],'hidden');return;
    case 'addComment':if(w.id){notesOpen=true;showNotes();editComment()}return;
    case 'editComment':case 'cancelComment':case 'noteToggle':case 'brief':case 'toQuote':
    case 'confirmNote':case 'reanchor':case 'detachNote':case 'delComment':return noteOp(a,k);
    case 'design':
      book(w);
      return designer(w,chosen(),{pop,esc,$,apply:saveLook,applyAndSave:saveLookToST,explanations:book(w).list.filter(a=>a.kind==='public'&&!anchor(w,a).status),schemes:schemeStore('look'),toast,download});
    case 'regex':
      undock();
      return regexStudio(w, { pop, esc, $, textOf, pNow, runRules, safePreview, transact, download, copy, toast, warn, schemes: schemeStore('regex'), initialRule: k || '' });
    case 'beauty':
      undock();
      return statusStudio(w, { pop, esc, $, textOf, pNow, runRules, safePreview, transact, download, copy, toast, warn, schemes: schemeStore('status') });
    case 'check':
      return inspectOrder();
    case 'copySummary':
      return copy(listId.text);
    case 'ops':
      tab = 3;
      histFilter = 'op';
      return render();
    case 'seeChange':
    case 'undoEntry': {
      const id = listId.arr[+k].id,
        original = by(w.base, id),
        p = by(w.data, id);
      if (a === 'seeChange') {
        if (p && original && textOf(p) !== textOf(original)) {
          w.id = id;
          return setRight({ base: true, id });
        }
        return pop(
          '打开时 / 当前',
          compareJSON(
            id
              ? [original, entry(w.base, id, w.g), order(w.base, w.g).findIndex((e) => e.identifier === id)]
              : withoutPresentation(w.base),
            id
              ? [p, entry(w.data, id, w.g), order(w.data, w.g).findIndex((e) => e.identifier === id)]
              : withoutPresentation(w.data),
            '前后对比',
          ),
          null,
          '',
          true,
        );
      }
      return ask('恢复此项', '恢复该条目原始正文、字段及所有组中的位置。新增条目将被移除。', () => {
        transact(
          '恢复单项',
          (d) => {
            if (p) d.prompts.splice(d.prompts.indexOf(p), 1);
            if (original) d.prompts.splice(w.base.prompts.indexOf(original), 0, clone(original));
            d.prompt_order.forEach((g, i) => {
              let old = order(w.base, i),
                j = old.findIndex((e) => e.identifier === id);
              g.order = g.order.filter((e) => e.identifier !== id);
              if (j >= 0) g.order.splice(j, 0, clone(old[j]));
            });
          },
          w,
          true,
        );
        render();
      });
    }
    case 'snapshot':
      return snapshot();
    case 'archive':
    case 'dropDoc':
      return archive(a === 'dropDoc');
    case 'star': {
      const row = r(),
        record = await db.one(k);
      if (!record) return;
      row.star = !row.star;
      record.star = row.star;
      tasks.push(record);
      schedule();
      histList();
      return;
    }
    case 'histRemove':
      return ask('删除这条历史记录', r().label + '　删除后无法从校墨恢复。', async () => {
        drops.push(k);
        await flush();
        history();
      });
    case 'histMore':
      histLimit += 200;
      return renderHistory(++searchRevision).catch(warn);
    case 'histCleanAuto': {
      const target = histLastRows.filter((x) => !x.star && (x.type === 'op' || x.type === 'auto'));
      if (!target.length) return toast('当前筛选下没有可清理的操作/自动记录');
      return ask(
        '清理 ' + target.length + ' 条操作与自动记录',
        '将删除当前筛选里未加星的「操作记录」和「自动版本」，保留手动保存、归档和加星记录。删除后无法恢复。',
        async () => {
          drops.push(...target.map((x) => x.id));
          await flush();
          toast('已清理 ' + target.length + ' 条历史记录');
          history();
        },
      );
    }
    case 'histCleanFiltered': {
      const target = histLastRows.filter((x) => !x.star);
      if (!target.length) return toast('当前筛选下没有未加星记录可清理');
      return ask(
        '清理当前筛选中的 ' + target.length + ' 条记录',
        '将删除当前筛选里全部未加星记录（含操作、自动、归档和手动保存），仅保留加星（★）记录。删除后无法恢复。',
        async () => {
          drops.push(...target.map((x) => x.id));
          await flush();
          toast('已清理 ' + target.length + ' 条历史记录');
          history();
        },
      );
    }
    case 'histCleanByPreset': {
      const map = new Map();
      for (const x of historyRows) {
        const name = x.name || '(未命名预设)';
        let g = map.get(name);
        if (!g) { g = { name, total: 0, auto: 0, unstar: 0 }; map.set(name, g); }
        g.total++;
        if (!x.star) g.unstar++;
        if (!x.star && (x.type === 'op' || x.type === 'auto')) g.auto++;
      }
      const groups = [...map.values()].sort((a, b) => b.total - a.total);
      if (!groups.length) return toast('暂无历史记录');
      const curName = w?.name || '';
      const body =
        '<p><small>勾选要清理的旧预设名称，点「确认清理」。加星（★）记录默认保留。</small></p>' +
        '<label style="display:flex;align-items:center;gap:6px;margin:6px 0 10px"><input type="checkbox" id="hcKeepManual" checked>保留手动保存与归档（取消勾选则连手动保存也删）</label>' +
        '<div style="max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:6px">' +
        groups
          .map(
            (g, i) =>
              `<label class="report" style="display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer;margin:0"><input type="checkbox" class="hcPreset" data-name="${esc(g.name)}" ${g.name !== curName ? 'checked' : ''}><span style="flex:1;min-width:0"><b>${esc(g.name)}${g.name === curName ? '（当前）' : ''}</b><br><small>共 ${g.total} 条 · 未加星操作/自动 ${g.auto} 条 · 未加星总计 ${g.unstar} 条</small></span></label>`,
          )
          .join('') +
        '</div>';
      return pop(
        '按预设批量清理历史',
        body,
        async () => {
          const picked = new Set(all('.hcPreset').filter((el) => el.checked).map((el) => el.dataset.name));
          if (!picked.size) { toast('请至少勾选一个预设'); return false; }
          const keepManual = $('#hcKeepManual')?.checked;
          const target = historyRows.filter(
            (x) =>
              !x.star &&
              picked.has(x.name || '(未命名预设)') &&
              (!keepManual || x.type === 'op' || x.type === 'auto'),
          );
          if (!target.length) { toast('所选预设没有符合条件的记录可清理'); return false; }
          drops.push(...target.map((x) => x.id));
          await flush();
          toast('已清理 ' + target.length + ' 条历史记录');
          history();
          return true;
        },
        '确认清理',
      );
    }
    case 'histOpen': {
      let entry = await db.one(k);
      if (entry) histOpen(entry);
      return;
    }
    case 'histScript': {
      const item=scriptFiles(activeHist[V('histData')])[Number(V('historyScript'))];
      if(!item)throw Error('此版本没有可导出的脚本。');
      return download((item.s.name||'预设脚本')+'.json',item.s);
    }
    case 'histExport':
    case 'histCompare':
    case 'histAs':
    case 'histRestore': {
      const d = activeHist[V('histData')],
        p = by(d, V('hId')),
        label = activeHist.label;
      if (a === 'histExport') return download(label + '.json', d);
      if (a === 'histCompare') {
        if (!p) throw Error('请先选择历史条目');
        dismiss();
        return setRight({ forId: w.id, name: label + ' / ' + p?.name, text: textOf(p) });
      }
      if (a === 'histAs') {
        dismiss();
        return create(d, label);
      }
      return ask('整份恢复到草稿', '当前版会自动保留。酒馆预设需另行保存。', () => {
        transact('恢复 · ' + label, () => (w.data = clone(d)), w, true);
        resetReview();
        tab = 0;
        render();
      });
    }

    case 'collect':
      return collect();
    case 'libNew':
      return pop('新建素材', field('libName', '名称', '新素材') + area('libText', ''), () => {
        S.items.unshift({ id: uid(), name: V('libName'), entries: [E.make(V('libName'), V('libText'))] });
        libItems();
        schedule();
      });
    case 'libSave':
      S.items.unshift({ id: uid(), name: w.name, source: stamp(Date.now()), data: clone(w.data) });
      libItems();
      schedule();
      return;
    case 'assemble':
      return assemble();
    case 'libAdd':
      basket.push(...clone(item().entries));
      return bucket();
    case 'libOpen':
      return create(item().data, item().name + ' · 资料库');
    case 'libDownload':
      return download(item().name + '.json', item().data || item().entries);
    case 'libPin':
      item().pin = !item().pin;
      libItems();
      schedule();
      return;
    case 'libDelete':
      return ask('删除收藏', item().name, () => {
        S.items = S.items.filter((x) => x.id !== k);
        libItems();
        schedule();
      });
    case 'libInfo': {
      const t = item();
      return pop(
        '素材信息',
        field('iname', '名称', t.name) +
          field('itag', '标签', t.tags) +
          field('isrc', '来源', t.source) +
          area('inote', t.note, 2) +
          (t.entries
            ? t.entries.map((v, i) => area('ix' + i, textOf(v), 4)).join('')
            : note('完整预设，请打开副本编辑')),
        () => {
          t.name = V('iname');
          t.tags = V('itag');
          t.source = V('isrc');
          t.note = V('inote');
          t.entries?.forEach((p, i) => (p.content = V('ix' + i)));
          libItems();
          schedule();
        },
      );
    }
    case 'piece':
      return pop('编辑临时段落', area('bit', textOf(basket[k])), () => {
        basket[k].content = V('bit');
        bucket();
      });
    case 'up':
    case 'down':
    case 'minus': {
      const i = +k,
        j = a === 'up' ? i - 1 : i + 1;
      if (a === 'minus')
        {const former=basket.splice(i,1);bucket();
         const undo=document.createElement('button');undo.textContent='撤销移出';
         undo.onclick=()=>{basket.splice(i,0,...former);bucket()};$('.bucket')?.prepend(undo);return}
      else if (basket[j]) [basket[i], basket[j]] = [basket[j], basket[i]];
      bucket();
      return;
    }
  }
}
shadow.addEventListener('pointerup', (e) => {
  const paneEl = e.target.closest?.('#a,#b');
  const side = paneEl?.id || '';
  if (e.target.closest('.difftext,#editor,#refbody')) rememberRange(side);
  if (tab === 1 && !compareOverview && !rightOnlyId && $('#scope')) {
    if (e.target.closest('#cmpFloat, #scopeInfo, .actions')) return;
    if (paraPickMode && paneEl) {
      handleParaPickClick(side, paneEl);
      return;
    }
    if (side) {
      const hasDrag = !!currentRange(side, false);
      const otherDrag = !!currentRange(side === 'a' ? 'b' : 'a', false);
      if (hasDrag) {
        state().scope = $('#scope').value = 'selection';
        delete state().draft;
        updateScope();
        showSelFloat(side, paneEl);
        return;
      }
      if (state().scope === 'selection' && otherDrag) {
        updateScope();
        showSelFloat(side, paneEl);
        return;
      }
    }
    updateScope();
  }
});
shadow.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  const mark = e.target.closest?.('.difftext [data-idx]');
  if (mark && !writing?.dirty) {
    e.preventDefault();
    selectMark(+mark.dataset.idx);
  }
});
shadow.addEventListener('focusin', (e) => {
  const el = e.target.closest?.('.difftext [data-from][contenteditable]');
  if (el) armDirectEdit(el);
});
shadow.addEventListener('focusout', (e) => {
  const el = e.target.closest?.('.difftext [data-from][contenteditable]');
  if (!el) return;
  setTimeout(() => {
    if (writing && writing.el === el && !el.contains(shadow.activeElement)) {
      endWriting(writing.dirty);
    }
  }, 0);
});
shadow.addEventListener('dblclick', (e) => {
  const titleEl = e.target.closest('.title h2.editable-title');
  if (titleEl && titleEl.dataset.entryId) {
    e.preventDefault();
    startInlineRename(titleEl, titleEl.dataset.entryId);
    return;
  }
  const rowBtn = e.target.closest('#list .row .entry');
  if (rowBtn && rowBtn.dataset.k) {
    e.preventDefault();
    e.stopPropagation();
    startInlineRename(rowBtn, rowBtn.dataset.k);
    return;
  }
});
shadow.addEventListener('input', (e) => {
  const el = e.target.closest?.('.difftext [data-from][contenteditable]');
  if (el) {
    if (writing?.el !== el) armDirectEdit(el);
    if (writing?.el === el) recordTyping();
  }
});
function displayHint(tip){
 if($('#app').dataset.hints!=='hover')return;
 const p=tip.nextElementSibling,r=tip.getBoundingClientRect();
 if(!p)return;
 p.style.left=Math.max(6,Math.min(innerWidth-p.offsetWidth-10,r.left-30))+'px';
 p.style.top=(r.bottom+p.offsetHeight+12>innerHeight?Math.max(4,r.top-p.offsetHeight-6):r.bottom+6)+'px';
}
for(const event of ['pointerover','focusin'])shadow.addEventListener(event,e=>{if(e.target.matches('.hint'))displayHint(e.target)});
shadow.addEventListener('click', (e) => {
  const tip = e.target.closest('.hint');
  if (tip) {
    e.preventDefault();
    tip.focus({ preventScroll: true });displayHint(tip);
    return;
  }
  const b = e.target.closest('[data-act]'),
    m = e.target.closest('[data-idx]');
  if (writing?.el.contains(e.target)) {
    if (paraPickMode) return;
    if (m && e.detail < 2) {
      const paneEl = m.closest('.difftext');
      const otherSide = paneEl?.id === 'a' ? 'b' : 'a';
      const inFreeSel = state().scope === 'selection' && !!currentRange(otherSide, false);
      const rg = rangeFrom(paneEl);
      if (!rg || rg[0] === rg[1]) {
        if (inFreeSel) {
          rememberRange(paneEl?.id || '');
          updateScope();
          showSelFloat(paneEl?.id || '', paneEl);
        } else if (writing.dirty) endWriting(true);
        else {
          selectMark(+m.dataset.idx);
          showMarkFloat(m);
        }
      }
    }
    return;
  }
  if (b) {
    if (writing && b.dataset.act !== 'writeSide') {
      const navigating = ['prev','next','nextTodo','nextAudit','sidebarNextAudit'].includes(b.dataset.act);
      endWriting(navigating);
    }
    act(b.dataset.act, b.dataset.k, e).catch(warn);
    return;
  }
  if (paraPickMode && e.target.closest?.('#a,#b')) return;
  if (m && e.detail < 2) {
    const paneEl = m.closest('.difftext');
    const otherSide = paneEl?.id === 'a' ? 'b' : 'a';
    const inFreeSel = state().scope === 'selection' && !!currentRange(otherSide, false);
    const rg = rangeFrom(paneEl);
    if (!rg || rg[0] === rg[1]) {
      if (inFreeSel) {
        rememberRange(paneEl?.id || '');
        updateScope();
        showSelFloat(paneEl?.id || '', paneEl);
      } else {
        selectMark(+m.dataset.idx);
        showMarkFloat(m);
      }
    }
    return;
  }
  if (!e.target.closest?.('#cmpFloat,#a,#b')) hideCmpFloat();
});

shadow.addEventListener('input', (e) => {
  if (e.target.id === 'pairSearch') {
    filter = e.target.value;
    if (compareOverview) overviewList();
    else pairSideList();
  }
  if (e.target.id === 'find') {
    filter = V('find');
    list();
  }
  if (e.target.id === 'libFind') libItems();
  if (e.target.id === 'refSearch') refFind();
  if (e.target.id === 'histQuery') histList();
});
shadow.addEventListener('change', (e) => {
  if (writing) endWriting(false);
  if (e.target.id.startsWith('ignore_')) {
    S.filter[e.target.id.slice(7)] = e.target.checked;
    resetPosition();
    review();
    schedule();
    return;
  }
  switch (e.target.id) {
    case 'cmpLeft': {
      const old = w.right.key,
        left = w.key;
      let key = e.target.value;
      if (key.startsWith('saved:')) {
        const n = key.slice(6);
        key = create(livePreset(n), n, true, false).key;
      }
      switchDoc(key);
      tab = 1;
      compareOverview = false;
      const other = old && old !== w.key ? old : left;
      if (w.right.key !== other) openComparison(other);
      else {
        autoMatch();
        render();
        schedule();
      }
      break;
    }
    case 'cmpDoc':
      openComparison(e.target.value);
      break;
    case 'pairFilter':
      filterAudit(e.target.value);
      break;
    case 'leftEntry':
      notePage();
      selectEntry(e.target.value);
      break;
    case 'matchLeft':
    case 'rightEntry': {
      const fromRight = e.target.id === 'matchLeft';
      const id = fromRight ? rightOnlyId : e.target.value;
      if (fromRight) {
        if (!e.target.value) return;
        w.id = e.target.value;
        rightOnlyId = '';
        inFocus = false;
        readSide = '';
      }
      w.right.overrides ??= {};
      ledger(doc(w.right.key)).overrides = w.right.overrides;
      for (const [key, v] of Object.entries(w.right.overrides))
        if (id && v === id) delete w.right.overrides[key];
      if (id) w.right.overrides[w.id] = id;
      else delete w.right.overrides[w.id];
      pairCache = null;
      autoMatch();
      delete w.reviews[w.id];
      pairCache = null;
      lastRange = {};
      render();
      schedule();
      break;
    }
    case 'diffJump':
      if (e.target.value !== '') newIndex(+e.target.value);
      break;
    case 'groupId': {
      finish();
      w.g = +e.target.value;
      selected.clear();
      groupMenu = false;
      pairCache = null;
      render();
      schedule();
      break;
    }
    case 'docs':
      switchDoc(e.target.value);
      break;
    case 'mode':
      S.filter.mode = e.target.value;
      resetPosition();
      review();
      schedule();
      break;
    case 'scope':
      state().scope = e.target.value;
      delete state().draft;

      updateScope();
      schedule();
      break;
    case 'refsel':
      peek(refKey, e.target.value);
      break;
    case 'refdoc':
      peek(e.target.value, null);
      break;
    case 'histType':
      histFilter = e.target.value;
      histList();
      break;
  }
});
shadow.addEventListener('dragstart', (e) => {
  let row = e.target.closest('[data-id]');
  if (!row) return;
  let id = row.dataset.id;
  dragged = selected.has(id) ? chosen().map((p) => p.identifier) : [id];
  e.dataTransfer.setData('text/plain', '校墨内部条目');
  e.dataTransfer.effectAllowed = 'move';
});
shadow.addEventListener('dragover', (e) => {
  let row = e.target.closest('[data-id]');
  if (!dragged || !row) return;
  e.preventDefault();
  row.classList.add('target');
});
shadow.addEventListener('dragleave', (e) => e.target.closest('[data-id]')?.classList.remove('target'));
shadow.addEventListener('dragend', () => {
  dragged = null;
  all('.target').forEach((n) => n.classList.remove('target'));
});
shadow.addEventListener('drop', (e) => {
  let row = e.target.closest('[data-id]');
  if (!dragged || !row) return;
  e.preventDefault();
  try {
    move(dragged, row.dataset.id, e.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2);
  } catch (err) {
    warn(err);
  }
  dragged = null;
});
document.addEventListener(
  'keydown',
  (e) => {
    const hk = getHotkeys();
    if (hk.enabled && hk.toggleApp && matchHotkey(e, hk.toggleApp)) {
      e.preventDefault();
      init();
      return;
    }
    if (root.hidden) return;
    if (e.isComposing) return;
    if ((writing || shadow.activeElement?.isContentEditable) && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const dirty = !!writing?.dirty;
      endWriting(dirty);
      shadow.activeElement?.blur?.();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if($('#layer .naming-box input:disabled'))return;
      if (!$('#layer').hidden) dismiss();
      else if (!$('#dock').hidden) undock();
      else if (paraPickMode) { paraPickMode = false; paraPick = { a: null, b: null }; updateParaPickUI(); updateScope(); }
      else if (moreActionsOpen) { moreActionsOpen = false; if ($('#reviewMore')) $('#reviewMore').hidden = true; }
      else if ($('.review-nav')?.dataset.panel) reviewPanel('');
      else if (refOpen) {
        refOpen = false;
        drawer();
      } else if (inFocus) {
        inFocus = false;
        render();
      } else close();
    } else if (hk.enabled && hk.save && matchHotkey(e, hk.save)) {
      e.preventDefault();
      endWriting(false);
      if ($('#layer').hidden) saveDialog();
    } else if (
      tab === 0 &&
      !parameterPage &&
      $('#layer').hidden &&
      e.altKey &&
      ['ArrowUp', 'ArrowDown'].includes(e.key) &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(shadow.activeElement?.tagName)
    ) {
      e.preventDefault();
      const ids0 = chosen().map((p) => p.identifier),
        o = order(w.data, w.g).map((p) => p.identifier);
      const pos = o.map((id, i) => (ids0.includes(id) ? i : -1)).filter((i) => i >= 0);
      if (!pos.length) return;
      const down = e.key === 'ArrowDown',
        target = o[down ? Math.max(...pos) + 1 : Math.min(...pos) - 1];
      if (target)
        try {
          const saved = [...selected];
          move(ids0, target, down);
          selected = new Set(saved);
          sidebar();
        } catch (err) {
          warn(err);
        }
    } else if (
      tab === 1 &&
      !compareOverview &&
      !rightOnlyId &&
      $('#layer').hidden
    ) {
      if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        endWriting();
        step(e.key === 'ArrowUp' ? -1 : 1);
      } else if (!writing?.dirty && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(shadow.activeElement?.tagName)) {
        if (w.undo?.length) {
          e.preventDefault();
          act('undo', '', e).catch(warn);
        }
      } else if (hk.enabled && !writing?.dirty && !shadow.activeElement?.isContentEditable &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(shadow.activeElement?.tagName)) {
        const allow = (spec) => spec && (spec.includes('+') || hk.singleKey) && matchHotkey(e, spec);
        if (allow(hk.next)) { e.preventDefault(); step(1); }
        else if (allow(hk.prev)) { e.preventDefault(); step(-1); }
        else if (allow(hk.use) && view.h && !lockedSide('a')) { e.preventDefault(); act('use', '', e).catch(warn); }
        else if (allow(hk.keep) && view.h) { e.preventDefault(); markReview('keep'); }
        else if (allow(hk.later) && view.h) { e.preventDefault(); markReview('later'); }
        else if (allow(hk.edit) && !lockedSide('a')) { e.preventDefault(); act('quickEdit', '', e).catch(warn); }
      }
    }
  },
  true,
);
shadow.addEventListener('keydown', (e) => e.stopPropagation());
window.addEventListener('pagehide', () => {
  if (!root.hidden) {
    finish();
    rememberScroll();
    flush().catch(warn);
  }
});
// Resolve the host's own live module once. A preset may run in a separate iframe.
import('/scripts/openai.js').then(api=>{
  document.__jm120Manager=()=>api.promptManager;
}).catch(()=>{ /* Older clients use the native toggle path. */ });
let lastMountedName, upgradeTimer, lookEnabled=false;
function upgradeLiveQuickToggle(){
  try{
    const name=liveName(), cur=name && livePreset(name);
    if(!cur)return;
    const changed=name!==lastMountedName;
    lastMountedName=name;
    lookEnabled=carriesLook(cur)&&managed(cur)[0]?.s.enabled!==false;
    if(!lookEnabled){
      document.__jm120Dispose?.();return;
    }
    if(changed||!document.__jm120Dispose||document.__jm120RuleVersion!=='1.4.53')syncLiveLook(cur);
  }catch(e){console.warn('[浮世录·校墨] 无法载入当前预设的条目美化',e)}
}
// Private account files. Immutable snapshots and per-installation version vectors.
function makeDeviceSync(env){
 const {win,context,app,paint}=env,base='fsl.sync.v2.'+app+'.'
 const get=k=>{try{return JSON.parse(win.localStorage.getItem(base+k)||'null')}catch{return null}}
 const put=(k,v)=>win.localStorage.setItem(base+k,JSON.stringify(v))
 const random=()=>Array.from(win.crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(16).padStart(8,'0')).join('')
 function sig(s){
  let a=98,b=255
  for(let i=0;i<s.length;i++){const n=s.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b+n,65599)}
  return [s.length,a>>>0,b>>>0].map(x=>x.toString(36)).join('_')
 }
 function safeSize(val){
  try{
   if(val&&val.format==='jiaomo-backup-1'&&Array.isArray(val.history)&&val.workspace){
    let total=JSON.stringify(val.workspace).length+64
    for(const r of val.history){
     total+=JSON.stringify(r).length+1
     if(total>180*1024*1024)fail('历史版本太多（'+val.history.length+' 条，已超同步上限），请先导出备份并清理旧历史后再点「立即同步」（本机数据未改动）')
    }
    return total
   }
   return JSON.stringify(val).length
  }catch(e){
   if(e?.name==='RangeError'||/Invalid string length/i.test(String(e?.message||''))){
    const hc=Array.isArray(val?.history)?val.history.length:0
    fail((hc?'历史版本太多（'+hc+' 条）':'资料体积过大')+'，浏览器一次打包不下，请先导出备份并清理旧历史后再同步（本机数据未改动）')
   }
   throw e
  }
 }
 let device=get('device')||random(),account=get('enabled'),working=false,closed=false,timer,poll,again=false,version=0,listMode='auto'
 const infos=new Map()
 const enabled=()=>!!account&&(!env.account||env.account()===account)
 const heads=()=>context()?.getRequestHeaders?.()
 const stamp=()=>new Date().toLocaleTimeString('zh-CN',{hour12:false})
 const esc=v=>String(v??'').replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';')
 const info=s=>{infos.set(s.key,s);paint()}
 function fail(t){throw Error(t)}
 async function request(path,body,allow404=false){
  const h=heads()
  if(!h)fail('缺少酒馆接口，请更新酒馆后重试')
  const ctrl=new AbortController(),id=setTimeout(()=>ctrl.abort(),20000)
  try{
   const r=await win.fetch(path,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'same-origin',redirect:'error',signal:ctrl.signal})
   if(allow404&&(r.status===404||r.status===405))return null
   if(!r.ok)fail('酒馆请求失败 HTTP '+r.status)
   if(path.startsWith('/user/files/'))return await r.text()
   return path.endsWith('/delete')?null:await r.json()
  }finally{clearTimeout(id)}
 }
 async function user(){
  const h=(await request('/api/users/me'))?.handle
  if(!h||env.account&&env.account()!==h)fail('无法确认当前酒馆账号，请重新登录')
  return h
 }
 async function pack(raw){
  const bin=new TextEncoder().encode(raw)
  if(typeof CompressionStream==='undefined'||bin.length<4096)return bin
  return new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
 }
 const b64=bytes=>{
  let r=''
  for(let i=0;i<bytes.length;i+=16384)r+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(r)
 }
 async function decode(str){
  if(str[0]==='{')return JSON.parse(str)
  if(!str.startsWith('FSL2.'))fail('同步文件格式异常')
  const body=Uint8Array.from(atob(str.slice(5)),c=>c.charCodeAt(0))
  let stream=new Blob([body]).stream()
  if(body[0]===31){if(typeof DecompressionStream==='undefined')fail('此浏览器不支持解压，请升级浏览器');stream=stream.pipeThrough(new DecompressionStream('gzip'))}
  return JSON.parse(await new Response(stream).text())
 }
 const same=(a,b)=>Object.entries(a).every(([k,n])=>n<=(b[k]||0))
 const validClock=c=>c&&Object.keys(c).length>0&&Object.entries(c).every(([key,n])=>/^[a-f0-9]{24}$/.test(key)&&Number.isSafeInteger(n)&&n>0)
 const validRecName=(prefix,n)=>typeof n==='string'&&n.startsWith(prefix)&&/^[a-f0-9]{24}-[a-f0-9]{24}\.txt$/.test(n.slice(prefix.length))
 async function list(prefix){
  if(listMode!=='index'){
   const names=await request('/api/files/list',{prefix},true)
   if(Array.isArray(names)){listMode='api';return names.filter(n=>validRecName(prefix,n)).sort()}
   listMode='index'
  }
  const raw=await request('/user/files/'+prefix+'index.txt',null,true)
  if(raw===null)return []
  const idxDoc=await decode(raw)
  if(idxDoc?.fmt!==2||idxDoc.kind!=='index'||idxDoc.prefix!==prefix||!Array.isArray(idxDoc.names))fail('同步索引格式异常，已保留本机版本')
  return [...new Set(idxDoc.names.filter(n=>validRecName(prefix,n)))].sort()
 }
 async function exchange(io,resolution,session){
  const key=io.key,prefix='fsl2-'+app+'-'+sig(account)+'-'+key+'-',metaKey='head.'+prefix
  const beforeMeta=JSON.stringify(get(metaKey)||{})
  const meta=get(metaKey)||{clock:{},names:[]},prior=infos.get(key)
  const local=await io.read();safeSize(local);const tag=sig(JSON.stringify(local)),names=await list(prefix)
  const check=()=>{if(JSON.stringify(get(metaKey)||{})!==beforeMeta)fail('另一窗口已同步，请刷新后继续');if(closed||version!==session||!enabled()||!io.safe()||get('enabled')!==account)fail('本机有变化，稍后再同步')}
  check()
  const clean=meta.tag===tag,unchanged=meta.names?.join()===names.join()
  const ok=()=>info({key,text:stamp()+' 已同步'})
  if(unchanged&&clean&&names.length&&!resolution){ok();return}
  let records=[]
  if(!unchanged||resolution||!meta.tag){
   for(const name of names){
    const raw=await request('/user/files/'+name,null,listMode==='index')
    if(raw===null)continue
    const rec=await decode(raw)
    if(rec.fmt!==2||rec.prefix!==prefix||rec.name!==name||!validClock(rec.clock)||rec.tag!==sig(JSON.stringify(rec.data))||!io.valid(rec.data))fail('资料校验失败，已保留本机版本')
    records.push(rec)
   }
  }
  const latest=records.filter(a=>!records.some(b=>a!==b&&same(a.clock,b.clock)&&!same(b.clock,a.clock)))
  const all=Object.assign({},meta.clock)
  for(const r of latest)for(const [k,v] of Object.entries(r.clock))all[k]=Math.max(v,all[k]||0)
  const fresh=latest.filter(r=>!same(r.clock,meta.clock)||r.tag!==meta.tag&&same(meta.clock,r.clock))
  const target=latest[0]
  const equivSeed=!!(target&&fresh.length&&!meta.tag&&io.sameSeed&&io.sameSeed(local,target.data))
  const conflict=!equivSeed&&(new Set(latest.map(r=>r.tag)).size>1||fresh.length&&target.tag!==tag&&(!clean&&(!io.empty(local)||meta.tag)||!same(meta.clock,target.clock)))
  const label=r=>(r.deviceType==='small'?'小屏端 · ':r.deviceType==='wide'?'大屏端 · ':'')+new Date(r.at).toLocaleString('zh-CN',{hour12:false})+' · '+io.describe(r.data)
  const manual=resolution&&prior?.conflict&&prior.names.join()===names.join()&&prior.tag===tag
  if(conflict&&!manual){
   info({key,text:'两端都有改动，已暂停覆盖',conflict:true,tag,names,local:io.describe(local),options:latest.map(r=>({name:r.name,label:label(r)+(io.diff?' · '+io.diff(local,r.data):'')}))})
   return
  }
  check()
  const selected=manual?latest.find(r=>r.name===resolution):fresh.length?target:null
  if(manual){
   if(!win.confirm('以'+(selected?'所选酒馆版本':'本机版本')+'为准同步「'+io.label+'」？将先下载另一版备份，其余设备下次同步时会接收所选版本。'))return
   env.backup({scope:key,local,versions:latest.map(r=>({at:r.at,data:r.data}))})
  }
  let data=local
  if(selected&&selected.tag!==tag){
   check()
   if(sig(JSON.stringify(await io.read()))!==tag)fail('本机刚有改动，请再同步一次')
   check()
   await io.apply(selected.data)
   data=selected.data
  }
  if(!manual&&(fresh.length||target&&target.tag===tag)){
   put(metaKey,{clock:all,tag:sig(JSON.stringify(data)),names})
   ok();return
  }
  if(!names.length&&io.empty(data)&&!meta.tag){info({key,text:'等待首份资料'});return}
  if(!io.valid(data))fail('本机资料不完整，暂停上传')
  if(!manual&&meta.tag&&!clean&&(io.cleared||io.empty)(data)&&names.length){
   const last=names.slice()
   const versions=[]
   for(const n of last){const r=await decode(await request('/user/files/'+n));if(r.prefix!==prefix||!io.valid(r.data))fail('文件校验失败');versions.push(r)}
   const heads=versions.filter(a=>!versions.some(b=>a!==b&&same(a.clock,b.clock)&&!same(b.clock,a.clock)))
   info({key,text:'本机资料已清空，请确认是否同步',conflict:true,tag,names,local:io.describe(local),options:heads.map(r=>({name:r.name,label:label(r)}))})
   return
  }
  if(!names.length&&meta.tag&&clean){info({key,text:'酒馆副本已移除，等待本机下次保存'});return}
  all[device]=(all[device]||0)+1
  const name=prefix+device+'-'+random()+'.txt',payload={fmt:2,prefix,name,tag:sig(JSON.stringify(data)),clock:all,deviceType:win.innerWidth<800?'small':'wide',at:Date.now(),data}
  const body='FSL2.'+b64(await pack(JSON.stringify(payload)))
  if(body.length>40*1024*1024)fail('压缩后仍超过 40MB 同步上限，请先导出备份并清理旧历史后再点「立即同步」')
  check()
  if((await list(prefix)).join()!==names.join())fail('另一台设备刚更新，请再同步一次')
  check()
  const result=await request('/api/files/upload',{name,data:btoa(body)})
  if(String(result?.path||'').replace(/^\/+/,'')!=='user/files/'+name)fail('酒馆未确认保存')
  if(await request('/user/files/'+name)!==body)fail('酒馆写入核对失败')
  const keep=names.filter(n=>!n.startsWith(prefix+device+'-'))
  for(const n of names)if(!keep.includes(n)){
   try{check();await request('/api/files/delete',{path:'user/files/'+n})}catch{keep.push(n)}
  }
  const nextNames=keep.concat(name).sort()
  if(listMode==='index'){
   const idxName=prefix+'index.txt',idxBody='FSL2.'+b64(await pack(JSON.stringify({fmt:2,kind:'index',prefix,names:nextNames,at:Date.now()})))
   const ir=await request('/api/files/upload',{name:idxName,data:btoa(idxBody)})
   if(String(ir?.path||'').replace(/^\/+/,'')!=='user/files/'+idxName)fail('同步索引未确认保存')
   if(await request('/user/files/'+idxName)!==idxBody)fail('同步索引核对失败')
  }
  put(metaKey,{clock:all,tag:payload.tag,names:nextNames})
  ok()
 }
 async function sync(key='',choice=''){
  if(closed||!enabled())return
  if(working){again=true;return}
  working=true;paint()
  const session=version
  try{
   if(await user()!==account)fail('酒馆账号已变化，暂停同步')
   infos.delete('account')
   for(const io of env.scopes()){
    if(key&&key!==io.key)continue
    if(!io.safe()){if(!infos.get(io.key)?.conflict)info({key:io.key,text:(io.safeReason?io.safeReason():'还没保存完，请稍等两秒再点「立即同步」')});continue}
    try{await exchange(io,choice,session)}catch(e){info({key:io.key,text:msg(e),error:true})}
   }
  }catch(e){for(const io of env.scopes())if(!infos.get(io.key)?.conflict)infos.set(io.key,{key:io.key,text:'本次同步未完成',error:true});info({key:'account',text:msg(e),error:true})}
  finally{working=false;paint();if(again){again=false;kick()}}
 }
 const msg=e=>e.name==='AbortError'?'连接超时，本机数据保留':e.name==='RangeError'||/Invalid string length/i.test(String(e.message||''))?'资料太大，浏览器一次打包不下（请先清理部分旧历史版本后再同步，本机数据未改动）':e.name==='TypeError'||e.name==='SyntaxError'?'连接或文件异常，已保留本机数据':String(e.message).slice(0,85)
 function kick(delay=1800){if(!enabled()||closed)return;clearTimeout(timer);timer=setTimeout(()=>sync(),delay)}
 const resume=()=>{if(!win.document.hidden)kick(450)}
 function start(){
  if(poll)return
  win.document.addEventListener('visibilitychange',resume)
  win.addEventListener('focus',resume)
  poll=setInterval(()=>{if(!win.document.hidden&&env.visible())kick(100)},60000)
  kick(300)
 }
 function stop(){closed=true;version++;clearTimeout(timer);clearInterval(poll);win.removeEventListener('focus',resume);win.document.removeEventListener('visibilitychange',resume)}
 async function act(op){
  if(working)return
  if(op==='toggle'){
   if(enabled()){account='';put('enabled','');infos.clear();version++;paint();return}
   if(!win.confirm(env.warning+'\\n仅在你信任的酒馆开启。关闭后保留已上传副本。'.replace('\\n','\n')))return
   try{account=await user();device=get('device')||device;put('device',device);put('enabled',account);infos.clear();version++}
   catch(e){account='';info({key:'account',text:msg(e),error:true});return}
  }
  if(op==='now')infos.delete('account')
  const [,k,v]=op.split('|')
  await sync(k,v)
 }
 function ui(button){
  const on=enabled(),err=infos.get('account')
  let out='<div class="fsls-box"><small>同步开关：'+(on?'已开启（账号 · '+esc(account)+'）':'已关闭')+'</small>'+(err?'<p>本次同步异常：'+esc(err.text)+'</p>':'')
  if(on){
   for(const io of env.scopes()){
    const i=infos.get(io.key)
    out+='<div class="fsls-item"><b>'+esc(io.label)+'</b><span>'+esc(i?.text||'等待同步')+'</span></div>'
    if(i?.conflict)out+='<div class="fsls-conflict"><p>本机 · '+esc(i.local)+'</p>'+button('pick|'+io.key+'|local','以本机为准')+i.options.map(r=>'<p>酒馆 · '+esc(r.label)+'</p>'+button('pick|'+io.key+'|'+r.name,'采用此版')).join('')+'</div>'
   }
  }
  return out+'<div class="fsls-row">'+(on?button('now',working?'同步中…':'立即同步'):'')+button('toggle',on?'关闭本机同步':'开启本机同步')+'</div></div>'
 }
 return {act,kick,start,stop,ui,enabled,busy:()=>working,conflict:()=>[...infos.values()].some(i=>i.conflict)}
}

const fsMessage='同步本账号的校墨草稿、版本历史、批注、资料库与方案。内容可能包括私人预设和脚本，只在可信酒馆开启。同步不会写回酒馆预设。'
let fsEpoch=0,fsAuto='',fsApplying=false,fsTimerPending=false
function fsSafeReason(id){
 if(!S||!db)return '校墨还在加载，请稍等片刻再点「立即同步」'
 if(writeFailed)return '本地保存失败，暂时无法同步（请先导出备份）'
 if(fsApplying)return '正在把云端内容写回本机，请稍等几秒'
 if(stage||fsTimerPending||tasks.length||drops.length)return '草稿还在保存中，稍等两秒会自动继续'
 if(!root.hidden){
  if($('#dock:not([hidden])')&&!$('#jmDevice'))return '请先关掉右侧浮窗，再点「立即同步」'
  if(shadow.activeElement?.matches('input,select,textarea,[contenteditable=true]'))return '请先点一下空白处退出输入框，再点「立即同步」'
  if(!$('#layer').hidden&&!$('#jmDevice')&&(w||S.docs.length))return '请先关掉当前弹窗，再点「立即同步」'
 }
 if(id!==undefined&&id!==fsEpoch)return '刚才有新保存，再点一次「立即同步」即可'
 return ''
}
function fsSafe(){
 return !fsSafeReason()
}
function fsJmUI(){
 return fsJm.ui((v,t)=>button('jmSync',t,v==='now'?'primary':'',v))
}
function fsJmPaint(){
 const box=$('#jmDevice')
 if(box)box.innerHTML=fsJmUI()
 const s=$('#saveStatus')
 if(s&&!writeFailed){if(fsJm.conflict())s.textContent='同步待核对';else if(s.textContent==='同步待核对')s.textContent='草稿已保存'}
}
function fsJmOpen(){
 pop('电脑与手机同步','<p>'+esc(fsMessage)+'</p><div id="jmDevice">'+fsJmUI()+'</div><p>两台设备分别开启。现在只同步工作区（草稿、批注、资料库、方案与设置），不再打包本地历史版本，点保存即可直接同步到酒馆；各设备原有历史记录会保留。</p>')
}
function fsValidate(x){
 if(x?.format!=='jiaomo-backup-1'||x.workspace?.schema!==1||!Array.isArray(x.workspace.docs)||!Array.isArray(x.workspace.items)||!Array.isArray(x.history)||!x.history.every(r=>r&&typeof r.id==='string'))return false
 for(const d of x.workspace.docs){try{validate(d.data)}catch{return false}if(!d.key||!d.right||typeof d.name!=='string')return false}
 return true
}
function fsJmScopes(){
 let id=fsEpoch
 const safeReason=()=>fsSafeReason(id)
 const safe=()=>!safeReason()
 const defPrefs=defaults()
 const hasCustomPrefs=ws=>{
  if(ws.uiTouched)return true
  for(const k of ['theme','fs','lh','font','width','count','hideBear','hintStyle','hideHints','days','long']){
   if(ws[k]!==undefined&&!eq(ws[k],defPrefs[k]))return true
  }
  if(ws.uiColors?.enabled)return true
  if(ws.hotkeys&&!eq(ws.hotkeys,defPrefs.hotkeys))return true
  return false
 }
 const untouchedSeed=d=>!!(d&&(d.autoSeed||d.key===fsAuto)&&!d.changed&&eq(d.data,d.disk)&&!Object.keys(d.notes||{}).length&&!Object.keys(d.privateTitles||{}).length)
 const isEmptyWs=x=>!x.history.length&&!x.workspace.items.length&&!hasCustomPrefs(x.workspace)&&(!x.workspace.docs.length||x.workspace.docs.length===1&&untouchedSeed(x.workspace.docs[0]))&&!x.workspace.templates?.length&&!x.workspace.macros?.length&&!Object.values(x.workspace.savedSchemes||{}).some(a=>a.length)
 const sameSeed=(a,b)=>isEmptyWs(a)&&isEmptyWs(b)&&a.workspace.docs.length===1&&b.workspace.docs.length===1&&a.workspace.docs[0].name===b.workspace.docs[0].name&&eq(a.workspace.docs[0].data,b.workspace.docs[0].data)
 return [{key:'workspace',label:'校墨工作区',safe,safeReason,valid:fsValidate,sameSeed,
  cleared:x=>!x.workspace.docs.length&&!x.workspace.items.length&&!x.history.length,empty:isEmptyWs,
  diff:(a,b)=>{
   const diff=b.workspace.docs.filter(d=>{
    const m=a.workspace.docs.find(x=>x.key===d.key)||(untouchedSeed(d)&&a.workspace.docs.find(x=>untouchedSeed(x)&&x.name===d.name&&eq(x.data,d.data)))
    return !m||!eq(d.data,m.data)
   })
   return diff.length?'不同稿件 '+diff.slice(0,3).map(x=>x.name).join('、'):'请核对历史、批注与设置'
  },
  describe:x=>x.workspace.docs.length+' 份草稿 · '+(x.jmWsOnly?'仅工作区':x.history.length+' 条历史')+' · '+String(x.workspace.docs[0]?.name||'').slice(0,32),
  read:async()=>{
   await queue
   const workspace=clone(S)
   delete workspace.busy
   delete workspace.tab
   delete workspace.active
   for(const d of workspace.docs){delete d.position;delete d.id}
   return {format:'jiaomo-backup-1',jmWsOnly:true,workspace,history:[]}
  },
  apply:async data=>{
   const fresh=E.parse(JSON.stringify(data))
   if(!fsValidate(fresh))throw Error('校墨草稿格式不兼容')
   const next=fresh.workspace,ids=new Set(fresh.history.map(x=>x.id))
   next.tab=S.tab;next.active=next.docs.some(d=>d.key===S.active)?S.active:next.docs[0]?.key||''
   for(const d of next.docs){
    const here=doc(d.key)
    d.position=here?.position||{}
    d.id=here?.id&&by(d.data,here.id)?here.id:(sorted(d.data,d.g).find(x=>!x.marker)?.identifier||d.data.prompts[0]?.identifier)
   }
   const wsOnly=!!fresh.jmWsOnly
   const del=wsOnly?[]:(await db.titles()).filter(r=>!ids.has(r.id)).map(r=>r.id)
   if(!safe())throw Error(safeReason()||'还没保存完，请稍后再试')
   const modal=!!$('#jmDevice')
   fsApplying=true;root.inert=true
   try{
    await db.write(next,wsOnly?[]:fresh.history,del)
    S={...defaults(),...next}
    w=doc(S.active)||S.docs[0];tab=w?S.tab:0;fsAuto=''
    for(const d of S.docs)book(d)
    id=++fsEpoch;undock();parameterPage=entryProps=compareOverview=notesOpen=false;rightOnlyId='';reset()
    theme();if(!root.hidden){dismiss();render();if(modal)fsJmOpen();else if(!w)openDialog()}
    toast('已同步校墨工作区')
   }finally{fsApplying=false;root.inert=false}
  }}]
}
const fsJm=makeDeviceSync({app:'jiaomo',win:window,context:ctx,account:()=>account,visible:()=>!!S&&!root.hidden,scopes:fsJmScopes,paint:fsJmPaint,warning:fsMessage,backup:x=>download('校墨_同步前两端备份_'+Date.now()+'.json',x)})


function mount() {
  if (!document.__jmDrawer43) document.__jmDrawer43 = watchPresetDrawer43(document);
  else document.__jmDrawer43.refresh();
  if(!window.__jm120UpgradeGuard){
    const bus=ctx()?.eventSource, key=ctx()?.eventTypes?.OAI_PRESET_CHANGED_AFTER;
    if(bus && key)bus.on(key,()=>{lastMountedName=null;clearTimeout(upgradeTimer);upgradeTimer=setTimeout(upgradeLiveQuickToggle,80)});
    setTimeout(upgradeLiveQuickToggle,1200);
    window.__jm120UpgradeGuard=setInterval(()=>{
      document.__jmDrawer43?.refresh();
      if(liveName()!==lastMountedName || (lookEnabled&&document.__jm120RuleVersion!=='1.4.53'))upgradeLiveQuickToggle();
    },3000);
  }
  if (!root.isConnected) document.body.append(root);
  for (const [selector, id] of [
    ['#extensions_settings', 'jiaomo-setting'],
    ['#extensionsMenu', 'jiaomo-button'],
    ['#openai_settings', 'jiaomo-preset'],
  ]) {
    let where = document.querySelector(selector);
    if (!where || document.getElementById(id)) continue;
    const b = document.createElement('div');
    b.id = id;
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    b.className =
      id === 'jiaomo-button' ? 'list-group-item flex-container flexGap5' : 'menu_button menu_button_icon';
    b.style.cssText =
      'cursor:pointer;align-items:center;gap:6px;max-width:100%;width:auto;display:flex;justify-content:flex-start';
    b.innerHTML =
      '<img src="' +
      face +
      '" width="26" style="height:22px;object-fit:contain" alt=""><span>浮世录·校墨</span>';
    b.title = '打开预设编辑与对比 · Alt + Shift + J';
    b.onclick = init;
    b.onkeydown = (e) => {
      if (e.key === 'Enter') init();
    };
    where.prepend(b);
  }
}
mount();
setTimeout(mount, 2500);
