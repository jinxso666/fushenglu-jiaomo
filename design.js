import { uid, sorted } from './engine.js';

// Observe the native preset drawer only. Never resize the chat or an arbitrary list parent.
export function watchPresetDrawer43(doc) {
  const win = doc.defaultView;
  let panel = null, previous = [], frame = 0;
  function restore() {
    for (const [key, value, priority, applied] of previous) {
      if (panel.style.getPropertyValue(key) !== applied || panel.style.getPropertyPriority(key) !== 'important') continue;
      if (value) panel.style.setProperty(key, value, priority);
      else panel.style.removeProperty(key);
    }
    previous = [];
  }
  function limit(key, value) {
    const style = panel.style;
    previous.push([key, style.getPropertyValue(key), style.getPropertyPriority(key), value]);
    style.setProperty(key, value, 'important');
  }
  function measure() {
    if (!panel?.isConnected || !panel.offsetWidth) return;
    const vw = doc.documentElement.clientWidth || win.innerWidth;
    if (!vw) return;
    const cap = Math.floor(Math.min(vw * .94, Math.max(432, vw * .37), 620));
    if (panel.offsetWidth <= cap + 1) return;
    restore();
    if (panel.offsetWidth <= cap + 1) return;
    const cs = win.getComputedStyle(panel);
    const edge = cs.boxSizing === 'border-box' ? 0 :
      ['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((n,k)=>n+(parseFloat(cs[k])||0),0);
    const max = Math.max(1, Math.floor(cap - edge)) + 'px';
    limit('max-width', max);
    // A theme may impose a minimum in vw, %, calc() or min-content.
    if (panel.offsetWidth > cap + 1) limit('min-width','0px');
  }
  const observer = win.ResizeObserver ? new win.ResizeObserver(measure) : null;
  function refresh() {
    const list = doc.getElementById('completion_prompt_manager_list');
    const settings = doc.getElementById('openai_settings');
    const next = list?.closest('#left-nav-panel') || settings?.closest('#left-nav-panel') ||
      settings?.closest('.drawer-content') || list?.closest('.drawer-content') || null;
    if (next !== panel) {
      observer?.disconnect();
      restore();
      panel = next;
      if (panel) observer?.observe(panel);
    } else if (observer) return;
    measure();
  }
  function resize() {
    if (!frame) frame = win.requestAnimationFrame(() => {
      frame = 0;
      restore();
      refresh();
      measure();
    });
  }
  win.addEventListener('resize',resize);
  refresh();
  return { refresh, dispose() {
    win.removeEventListener('resize',resize);
    if (frame) win.cancelAnimationFrame(frame);
    observer?.disconnect();
    restore();
  }};
}

// Self-contained helpers for the embedded preset script.
export function mountLook(config, previewRoot, planRules = planSwitches, watchDrawer = watchPresetDrawer43) {
  const root = previewRoot || window.parent.document;
  const doc = previewRoot ? root.ownerDocument : root;
  const items = new Map(config.rows.map((r) => [r.id, r]));
  const foldKey = 'jiaomo.folds.' + (config.scope || 'default');
  const foldState = {};
  if (!previewRoot) {
    try {
      const saved = JSON.parse(doc.defaultView.localStorage.getItem(foldKey));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) Object.assign(foldState, saved);
    } catch {}
  }
  const folds = new Set();
  for (const r of config.rows) {
    if (!r.group) continue;
    if (Object.prototype.hasOwnProperty.call(foldState, r.group)) {
      if (foldState[r.group]) folds.add(r.group);
    } else if (r.fold) {
      folds.add(r.group);
    }
  }
  const persistFolds = (g, isClosed) => {
    foldState[g] = !!isClosed;
    if (!previewRoot) {
      try { doc.defaultView.localStorage.setItem(foldKey, JSON.stringify(foldState)); } catch {}
    }
  };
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
    #completion_prompt_manager_list[data-jm-layout]{max-width:100%;min-width:0;box-sizing:border-box;overflow-wrap:anywhere}
    #completion_prompt_manager #completion_prompt_manager_list,#completion_prompt_manager_list{padding-inline:0!important;margin-inline:0!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.ui-sortable-helper):not(.ui-sortable-placeholder),#completion_prompt_manager_list li:not(.ui-sortable-helper):not(.ui-sortable-placeholder){width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;overflow:hidden!important;margin-inline:0!important;padding-inline:4px!important;border-color:color-mix(in srgb,currentColor 10%,transparent)!important;box-shadow:none!important;margin-bottom:2px!important;transition:background .16s ease,border-color .16s ease}
    #completion_prompt_manager_list li.ui-sortable-helper{z-index:9999!important;opacity:.92!important;pointer-events:none!important;box-shadow:0 6px 18px rgba(0,0,0,.28)!important}
    #completion_prompt_manager_list li.ui-sortable-placeholder{visibility:visible!important;min-height:32px!important;border:1.5px dashed color-mix(in srgb,currentColor 38%,transparent)!important;background:color-mix(in srgb,currentColor 6%,transparent)!important;border-radius:6px!important}
    #completion_prompt_manager_list .jm120-c-drag,#completion_prompt_manager_list .drag-handle{cursor:grab!important;pointer-events:auto!important;touch-action:none}@media (pointer:coarse),(max-width:768px){#completion_prompt_manager_list li,#completion_prompt_manager_list .jm120-c-drag,#completion_prompt_manager_list .drag-handle{touch-action:pan-y!important}}
    .jm120-g,.jm120-tool,.jm120-pop button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;box-shadow:none;text-align:left;padding:.38em .6em;line-height:1.45;border-radius:7px;white-space:normal;overflow-wrap:anywhere;transition:background .18s ease,border-color .18s ease,opacity .18s ease}
    .jm120-g{width:100%;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:6px!important;font-weight:600;letter-spacing:.03em;margin:.34em 0 .18em;padding:.38em .68em!important;border-radius:8px;color:var(--jm120-gtint,inherit);background:transparent;border:0;box-sizing:border-box!important}
    .jm120-g .jm120-garr{font-size:.82em;opacity:.68;flex:none;transition:transform .16s ease}
    .jm120-g .jm120-gtxt{min-width:0;overflow-wrap:anywhere}
    .jm120-g .jm120-gcnt{font-size:.74em;font-weight:500;opacity:.52;padding:0 5px;border-radius:999px;background:color-mix(in srgb,currentColor 8%,transparent);flex:none}
    #completion_prompt_manager_list[data-jm-center="1"] .jm120-g:not(.jm120-ga-left):not(.jm120-ga-right),.jm120-g.jm120-ga-center{justify-content:center!important;text-align:center!important}
    .jm120-g.jm120-ga-left{justify-content:flex-start!important;text-align:left!important}
    .jm120-g.jm120-ga-right{justify-content:flex-end!important;text-align:right!important}
    .jm120-g.jm120-gs-plain{background:transparent!important;border:0!important;padding:.3em .45em!important}
    .jm120-g.jm120-gs-plain:hover{background:color-mix(in srgb,currentColor 6%,transparent)!important}
    .jm120-g.jm120-gs-line{background:transparent!important;border:0!important;padding:.38em .2em!important;gap:8px!important}
    .jm120-g.jm120-gs-line::before,.jm120-g.jm120-gs-line::after{content:"";flex:1 1 12px;height:1px;background:color-mix(in srgb,var(--jm120-gtint,var(--jm120-gbg,currentColor)) 30%,transparent)}
    .jm120-g.jm120-gs-line.jm120-ga-left::before{display:none!important}
    .jm120-g.jm120-gs-line.jm120-ga-right::after{display:none!important}
    .jm120-g.jm120-gs-pill{width:fit-content!important;max-width:100%!important;margin-inline:auto!important;padding:.24em .95em!important;border-radius:999px!important;border:1px solid color-mix(in srgb,var(--jm120-gtint,var(--jm120-gbg,currentColor)) 36%,transparent)!important;background:color-mix(in srgb,var(--jm120-gbg,var(--jm120-gtint,currentColor)) 14%,transparent)!important}
    .jm120-g.jm120-gs-pill.jm120-ga-left{margin-left:0!important;margin-right:auto!important}
    .jm120-g.jm120-gs-pill.jm120-ga-right{margin-left:auto!important;margin-right:0!important}
    .jm120-g.jm120-gs-ribbon{border-radius:6px!important;border:0!important;border-left:3.5px solid color-mix(in srgb,var(--jm120-gtint,var(--jm120-gbg,currentColor)) 78%,transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-gbg,var(--jm120-gtint,currentColor)) 18%,transparent) 0%,transparent 92%)!important}
    .jm120-g.jm120-gs-card{border-radius:9px!important;border:1px solid color-mix(in srgb,var(--jm120-gtint,var(--jm120-gbg,currentColor)) 28%,transparent)!important;background:color-mix(in srgb,var(--jm120-gbg,var(--jm120-gtint,currentColor)) 11%,transparent)!important;box-shadow:0 1px 6px color-mix(in srgb,var(--jm120-gbg,currentColor) 8%,transparent)!important}
    .jm120-g.jm120-gs-orn{background:transparent!important;border:0!important}
    .jm120-g.jm120-gs-orn .jm120-gtxt::before{content:"✦";opacity:.65;margin-right:.32em}
    .jm120-g.jm120-gs-orn .jm120-gtxt::after{content:"✦";opacity:.65;margin-left:.32em}
    .jm120-tool{font-size:.86em;opacity:.82}
    .jm120-g:hover,.jm120-tool:hover,.jm120-pop button:hover{background:color-mix(in srgb,currentColor 10%,transparent)}
    #completion_prompt_manager_list .jm120-hide{display:none!important}
    #completion_prompt_manager_list .jm120-tight{padding-block:.18em!important;margin-bottom:1px!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-div,#completion_prompt_manager_list[data-jm-style] li[data-pm-identifier].jm120-div,#completion_prompt_manager_list li.jm120-div{border-top:1px solid color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,currentColor)) 28%,transparent)!important;margin-top:.55em!important;padding-top:.34em!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-sep,#completion_prompt_manager_list li.jm120-sep{position:relative!important;display:flex!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:center!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;overflow:hidden!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:.52em .25em .34em!important;margin:.48em 0 .22em!important;font-size:.86em!important;letter-spacing:.08em!important;opacity:.88!important;gap:8px!important;grid-template-columns:none!important}
    #completion_prompt_manager_list li.jm120-sep::before,#completion_prompt_manager_list li.jm120-sep::after{content:"";flex:1 1 10px!important;min-width:10px!important;height:1px;background:color-mix(in srgb,var(--jm120-fg,currentColor) 28%,transparent)}
    #completion_prompt_manager_list li.jm120-sep [data-pm-name]{flex:0 1 auto!important;width:auto!important;min-width:0!important;max-width:calc(100% - 28px)!important;text-align:center!important;justify-content:center!important;display:inline-flex!important;align-items:center!important;white-space:normal!important;word-break:keep-all!important;overflow-wrap:anywhere!important;line-height:1.4!important;padding:0!important;margin:0!important}
    #completion_prompt_manager_list li.jm120-sep [data-pm-name] a,#completion_prompt_manager_list li.jm120-sep [data-pm-name] span{white-space:normal!important;display:inline!important;width:auto!important}
    #completion_prompt_manager_list li.jm120-sep [data-pm-name]>.fa-solid,#completion_prompt_manager_list li.jm120-sep [data-pm-name]>.fa-regular,#completion_prompt_manager_list li.jm120-sep .jm120-left-ico{display:none!important}
    #completion_prompt_manager_list li.jm120-sep>:not([data-pm-name]):not(.jm120-note){display:none!important}
    #completion_prompt_manager_list li.jm120-sep:hover>:not([data-pm-name]):not(.jm120-note){display:inline-flex!important;position:absolute!important;right:4px!important;top:50%!important;transform:translateY(-50%)!important;z-index:3;opacity:.9!important;background:var(--SmartThemeBlurTintColor,#1f2228)!important;border:1px solid color-mix(in srgb,currentColor 18%,transparent)!important;border-radius:999px!important;padding:2px 6px!important;gap:5px!important}
    #completion_prompt_manager_list li.jm120-sep .prompt-manager-toggle-action{display:none!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-scene .prompt-manager-toggle-action{display:inline-flex!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-scene>:not([data-pm-name]):not(.jm120-note):has(.prompt-manager-toggle-action){display:inline-flex!important;position:absolute!important;right:6px!important;top:50%!important;transform:translateY(-50%)!important;z-index:2;opacity:.92!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-ha-left{justify-content:flex-start!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-ha-left::before{display:none!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-ha-left [data-pm-name]{text-align:left!important;justify-content:flex-start!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-ha-right{justify-content:flex-end!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-ha-right::after{display:none!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-ha-right [data-pm-name]{text-align:right!important;justify-content:flex-end!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-orn [data-pm-name]::before{content:"✦";opacity:.65;margin-right:.35em}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-orn [data-pm-name]::after{content:"✦";opacity:.65;margin-left:.35em}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-pill::before,#completion_prompt_manager_list li.jm120-sep.jm120-hs-pill::after{opacity:.4}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-pill [data-pm-name]{padding:.18em .9em!important;border-radius:999px!important;border:1px solid color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,currentColor)) 36%,transparent)!important;background:color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 14%,transparent)!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-ribbon::before,#completion_prompt_manager_list li.jm120-sep.jm120-hs-ribbon::after{display:none!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-ribbon [data-pm-name]{width:100%!important;max-width:100%!important;padding:.24em .8em!important;border-radius:6px!important;border-left:3px solid color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,currentColor)) 75%,transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 16%,transparent) 0%,transparent 92%)!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-underline::before,#completion_prompt_manager_list li.jm120-sep.jm120-hs-underline::after{display:none!important}
    #completion_prompt_manager_list li.jm120-sep.jm120-hs-underline [data-pm-name]{width:100%!important;max-width:100%!important;padding:.18em .2em .32em!important;border-bottom:1.5px solid color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,currentColor)) 38%,transparent)!important;font-size:1.06em!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier] .jm120-label,#completion_prompt_manager #completion_prompt_manager_list .jm120-label,#completion_prompt_manager_list .jm120-label{color:color-mix(in srgb,var(--jm120-fg,currentColor) 86%,currentColor)!important;font-weight:var(--jm120-weight,inherit)!important;font-family:var(--jm120-font,inherit)!important;font-size:var(--jm120-size,inherit)!important;font-style:var(--jm120-italic,normal)!important;text-shadow:var(--jm120-glow,none)!important}
    #completion_prompt_manager_list[data-jm-style="minimal"] .jm120-bg{background:transparent!important;border-radius:4px!important;border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) calc(72% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important}
    #completion_prompt_manager_list[data-jm-style="minimal"] .jm120-bg:hover{background:color-mix(in srgb,currentColor 5%,transparent)!important}
    #completion_prompt_manager_list[data-jm-style="ink"] .jm120-bg{border-radius:3px!important;border:1px solid color-mix(in srgb,var(--jm120-bg) calc(28% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) calc(62% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) calc(12% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent) 0%,transparent 90%)!important;letter-spacing:.03em}
    #completion_prompt_manager_list[data-jm-style="gilt"] .jm120-bg{border-radius:4px!important;border:1px solid color-mix(in srgb,var(--jm120-bg,#c9a25e) calc(38% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;box-shadow:inset 2px 0 0 color-mix(in srgb,var(--jm120-bg,#c9a25e) calc(76% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent),0 1px 6px rgba(0,0,0,.18)!important;background:linear-gradient(100deg,color-mix(in srgb,var(--jm120-bg,#c9a25e) calc(14% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent) 0%,color-mix(in srgb,var(--jm120-bg,#c9a25e) calc(3% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent) 68%,transparent 100%)!important}
    #completion_prompt_manager_list[data-jm-style="glass"] li{border-radius:8px!important;margin-bottom:5px!important;background:color-mix(in srgb,currentColor calc(6% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;border:1px solid color-mix(in srgb,currentColor calc(12% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;backdrop-filter:blur(8px)}
    #completion_prompt_manager_list[data-jm-style="glass"] .jm120-bg{background:color-mix(in srgb,var(--jm120-bg) calc(16% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;border-color:color-mix(in srgb,var(--jm120-bg) calc(30% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important}
    #completion_prompt_manager_list[data-jm-style="wash"] .jm120-bg{border-radius:7px!important;border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) calc(68% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) calc(18% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent) 0%,color-mix(in srgb,var(--jm120-bg) calc(5% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent) 78%,transparent 100%)!important}
    #completion_prompt_manager_list[data-jm-style="neon"] .jm120-bg{border-radius:6px!important;border-left:3px solid color-mix(in srgb,var(--jm120-bg) calc(100% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;box-shadow:inset 6px 0 12px -6px color-mix(in srgb,var(--jm120-bg) calc(60% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) calc(15% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent) 0%,transparent 75%)!important}
    #completion_prompt_manager_list:not([data-jm-style="float"])[data-jm-bga] li:not(.jm120-bg):not(.jm120-sep):not(.jm120-hide),#completion_prompt_manager_list:not([data-jm-style="float"]) li.jm120-bga:not(.jm120-bg):not(.jm120-sep):not(.jm120-hide){background:color-mix(in srgb,var(--SmartThemeBlurTintColor,currentColor) calc(10% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important;border-color:color-mix(in srgb,currentColor calc(12% * var(--jm120-row-bga,var(--jm120-bga,1))),transparent)!important}
    #completion_prompt_manager_list[data-jm-style="float"] li{border:0!important;background:transparent!important;box-shadow:none!important;padding-block:.34em!important;margin-bottom:2px!important}
    #completion_prompt_manager_list[data-jm-style="float"] li:hover{background:color-mix(in srgb,currentColor 7%,transparent)!important;border-radius:8px!important}
    #completion_prompt_manager_list[data-jm-style="float"] .jm120-bg{border:0!important;background:transparent!important;text-shadow:0 1px 6px rgba(0,0,0,.45)}
    #completion_prompt_manager_list[data-jm-style="float"] .jm120-g.jm120-gs-plain{border:0!important;background:transparent!important;opacity:.88}
    #completion_prompt_manager_list li.jm120-sep-fold{cursor:pointer!important;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.jm120-g{touch-action:manipulation!important;-webkit-tap-highlight-color:transparent;position:relative;z-index:2;flex:0 0 auto!important;min-height:2.15em!important;line-height:1.35!important;box-sizing:border-box!important;max-width:100%!important;overflow:hidden}.jm120-g *{pointer-events:none}
    #completion_prompt_manager_list li.jm120-sep-fold [data-pm-name]{gap:5px!important}
    #completion_prompt_manager_list li.jm120-sep-fold .jm120-garr{font-size:.82em;opacity:.72;flex:none}
    #completion_prompt_manager_list li.jm120-sep-fold .jm120-gcnt{font-size:.74em;font-weight:500;opacity:.55;padding:0 5px;border-radius:999px;background:color-mix(in srgb,currentColor 10%,transparent);flex:none}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title{width:100%!important;min-width:0!important;max-width:100%!important;overflow:hidden!important;display:flex!important;align-items:center!important;gap:3px!important;margin:0!important;padding:0!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>.fa-solid,#completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>.fa-regular,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>.fa-solid,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>.fa-regular{flex:0 0 auto!important;margin:0!important;padding:0!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>a,#completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>span[title],#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>a,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-title>span[title]{min-width:0!important;max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;flex:0 1 auto!important;margin:0!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-drag,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-drag{flex:0 0 auto!important;width:auto!important;min-width:0!important;margin:0!important;padding:0!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl{flex:0 0 auto!important;width:auto!important;min-width:0!important;max-width:none!important;white-space:nowrap!important;display:inline-flex!important;align-items:center!important;justify-content:flex-end!important;gap:3px!important;margin:0!important;padding:0!important;font-size:1em!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl>span,#completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl>a,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl>span,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl>a{width:auto!important;height:auto!important;min-width:0!important;margin:0!important;padding:1px 2px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important}
    #completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-tok,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-tok{flex:0 0 auto!important;width:auto!important;min-width:1.8em!important;max-width:3.6em!important;font-size:.74em!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;margin:0!important;padding:0!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="left"] li:not(.jm120-sep):not(.jm120-hide),#completion_prompt_manager_list[data-jm-layout="left"] li:not(.jm120-sep):not(.jm120-hide){display:flex!important;align-items:center!important;gap:4px!important;grid-template-columns:none!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="left"] li:not(.jm120-sep) .jm120-c-title,#completion_prompt_manager_list[data-jm-layout="left"] li:not(.jm120-sep) .jm120-c-title{flex:1 1 0!important;justify-content:flex-start!important;text-align:left!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep):not(.jm120-hide),#completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep):not(.jm120-hide){display:grid!important;grid-template-columns:auto minmax(0,1fr) auto auto!important;align-items:center!important;column-gap:4px!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-drag,#completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-drag{grid-column:1!important;grid-row:1!important;justify-self:start!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-title,#completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-title{grid-column:2!important;grid-row:1!important;width:100%!important;justify-content:center!important;text-align:center!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-ctrl,#completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-ctrl{grid-column:3!important;grid-row:1!important;justify-self:end!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-tok,#completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-c-tok{grid-column:4!important;grid-row:1!important;justify-self:end!important;text-align:right!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep):not(.jm120-hide),#completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep):not(.jm120-hide){display:grid!important;grid-template-columns:auto auto minmax(0,1fr) auto!important;align-items:center!important;column-gap:4px!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-tok,#completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-tok{grid-column:1!important;grid-row:1!important;justify-self:start!important;text-align:left!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-ctrl,#completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-ctrl{grid-column:2!important;grid-row:1!important;justify-self:start!important;flex-direction:row-reverse!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-title,#completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-title{grid-column:3!important;grid-row:1!important;width:100%!important;justify-content:center!important;text-align:center!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-drag,#completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-c-drag{grid-column:4!important;grid-row:1!important;justify-self:end!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-note,#completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-note,#completion_prompt_manager_list[data-jm-layout="center"] li:not(.jm120-sep) .jm120-note,#completion_prompt_manager_list[data-jm-layout="flipCenter"] li:not(.jm120-sep) .jm120-note{grid-column:1/-1!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep):not(.jm120-hide),#completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep):not(.jm120-hide){display:flex!important;flex-direction:row-reverse!important;align-items:center!important;gap:4px!important;grid-template-columns:none!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep) .jm120-c-ctrl,#completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep) .jm120-c-ctrl{flex-direction:row-reverse!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep) .jm120-c-title,#completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep) .jm120-c-title{flex:1 1 0!important;justify-content:flex-end!important;text-align:right!important}
    #completion_prompt_manager #completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep) .jm120-c-drag,#completion_prompt_manager_list[data-jm-layout="flip"] li:not(.jm120-sep) .jm120-c-drag{margin-right:0!important;margin-left:2px!important}
    @media (max-width:600px){#completion_prompt_manager #completion_prompt_manager_list li,#completion_prompt_manager_list li{padding-inline:2px!important;column-gap:2px!important;gap:2px!important}#completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-ctrl{gap:2px!important}#completion_prompt_manager #completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-tok,#completion_prompt_manager_list li:not(.jm120-sep) .jm120-c-tok{font-size:.68em!important;min-width:1.4em!important}}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-indent,#completion_prompt_manager_list li.jm120-gm-indent{margin-left:8px!important;width:calc(100% - 8px)!important;max-width:calc(100% - 8px)!important;padding-left:6px!important;border-left:1.5px solid color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 34%,transparent)!important;border-radius:0 6px 6px 0!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-paper,#completion_prompt_manager_list li.jm120-gm-paper{margin-inline:4px!important;width:calc(100% - 8px)!important;max-width:calc(100% - 8px)!important;margin-bottom:0!important;border-radius:0!important;background:color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 7%,transparent)!important;border-left:1px solid color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 22%,transparent)!important;border-right:1px solid color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 22%,transparent)!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-paper.jm120-gm-first,#completion_prompt_manager_list li.jm120-gm-paper.jm120-gm-first{border-top:1px solid color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 22%,transparent)!important;border-radius:8px 8px 0 0!important;margin-top:2px!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-paper.jm120-gm-last,#completion_prompt_manager_list li.jm120-gm-paper.jm120-gm-last{border-bottom:1px solid color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 22%,transparent)!important;border-radius:0 0 8px 8px!important;margin-bottom:4px!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-paper.jm120-gm-first.jm120-gm-last,#completion_prompt_manager_list li.jm120-gm-paper.jm120-gm-first.jm120-gm-last{border-radius:8px!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-gilt,#completion_prompt_manager_list li.jm120-gm-gilt{margin-left:6px!important;width:calc(100% - 6px)!important;max-width:calc(100% - 6px)!important;padding-left:6px!important;box-shadow:inset 2.5px 0 0 color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,#c9a25e)) 68%,transparent),inset 12px 0 16px -10px color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,#c9a25e)) 24%,transparent)!important;border-radius:4px 7px 7px 4px!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-gm-float,#completion_prompt_manager_list li.jm120-gm-float{margin-inline:6px!important;width:calc(100% - 12px)!important;max-width:calc(100% - 12px)!important;margin-bottom:3px!important;border-radius:8px!important;background:color-mix(in srgb,var(--jm120-gaccent,var(--jm120-fg,currentColor)) 5%,transparent)!important}
    #completion_prompt_manager_list.jm120-has-bg{position:relative;background-image:linear-gradient(rgba(10,10,12,var(--jm120-dim,.45)),rgba(10,10,12,var(--jm120-dim,.45))),var(--jm120-canvas)!important;background-size:cover!important;background-position:center top!important;background-attachment:local!important;border-radius:12px!important;padding:10px 8px!important;overflow:hidden}
    #completion_prompt_manager_list.jm120-has-bg li{text-shadow:0 1px 4px rgba(0,0,0,.55)}
    #completion_prompt_manager_list[data-jm-txta] li [data-pm-name],#completion_prompt_manager_list li.jm120-txta [data-pm-name]{opacity:var(--jm120-row-txta,var(--jm120-txta,1))!important;transition:opacity .16s ease}
    #completion_prompt_manager_list[data-jm-txta] li:hover [data-pm-name],#completion_prompt_manager_list li.jm120-txta:hover [data-pm-name]{opacity:min(1,calc(var(--jm120-row-txta,var(--jm120-txta,1)) + .18))!important}
    #completion_prompt_manager_list li:has(.jm120-note){flex-wrap:wrap!important}
    #completion_prompt_manager_list .jm120-note{flex:0 0 100%!important;width:100%!important;box-sizing:border-box!important;grid-column:1/-1;white-space:normal;overflow-wrap:anywhere;font-size:.77em;line-height:1.45;opacity:.68;padding:.14em .45em .14em .65em;margin:.16em 0 .04em .18em;border-left:1.5px solid color-mix(in srgb,var(--jm120-fg,currentColor) 32%,transparent)}
    #completion_prompt_manager_list .prompt_manager_prompt_controls,#completion_prompt_manager_list .completion_prompt_manager_prompt_controls{display:inline-flex!important;align-items:center!important;gap:6px!important}
    #completion_prompt_manager_list li .fa-solid,#completion_prompt_manager_list li .fa-regular{transition:opacity .16s ease,color .16s ease,transform .14s ease,filter .16s ease}
    #completion_prompt_manager_list li .prompt-manager-toggle-action{font-size:1.05em!important;cursor:pointer}
    #completion_prompt_manager_list li .jm120-c-ctrl{position:relative!important;z-index:2!important;pointer-events:auto!important}
    #completion_prompt_manager_list li .prompt-manager-toggle-action{position:relative!important;z-index:3!important;pointer-events:auto!important;touch-action:manipulation}
    #completion_prompt_manager_list li .prompt-manager-toggle-action.fa-toggle-on{color:color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,#78b8a0)) 92%,#fff)!important;filter:drop-shadow(0 0 5px color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,#78b8a0)) 45%,transparent))!important;opacity:.95!important}
    #completion_prompt_manager_list li .prompt-manager-toggle-action.fa-toggle-off{color:color-mix(in srgb,var(--jm120-fg,currentColor) 45%,transparent)!important;opacity:.38!important}
    #completion_prompt_manager_list li:hover .prompt-manager-toggle-action.fa-toggle-off{opacity:.72!important}
    #completion_prompt_manager_list li .prompt_manager_prompt_tokens,#completion_prompt_manager_list li .completion_prompt_manager_prompt_tokens{font-size:.74em!important;opacity:.42!important;font-variant-numeric:tabular-nums;min-width:2.4em;text-align:right;transition:opacity .16s ease}
    #completion_prompt_manager_list li:hover .prompt_manager_prompt_tokens,#completion_prompt_manager_list li:hover .completion_prompt_manager_prompt_tokens{opacity:.76!important}
    #completion_prompt_manager_list li .prompt-manager-inspect-action:not(a),#completion_prompt_manager_list li .prompt-manager-edit-action,#completion_prompt_manager_list li .prompt-manager-detach-action,#completion_prompt_manager_list li .fa-ellipsis,#completion_prompt_manager_list li .fa-ellipsis-vertical,#completion_prompt_manager_list li .fa-pencil,#completion_prompt_manager_list li .fa-pen,#completion_prompt_manager_list li .fa-unlink{color:color-mix(in srgb,var(--jm120-fg,currentColor) 72%,currentColor)!important;opacity:.48;padding:2px 4px;border-radius:6px}
    #completion_prompt_manager_list li:hover .prompt-manager-inspect-action:not(a),#completion_prompt_manager_list li:hover .prompt-manager-edit-action,#completion_prompt_manager_list li:hover .prompt-manager-detach-action,#completion_prompt_manager_list li:hover .fa-ellipsis,#completion_prompt_manager_list li:hover .fa-ellipsis-vertical,#completion_prompt_manager_list li:hover .fa-pencil,#completion_prompt_manager_list li:hover .fa-pen,#completion_prompt_manager_list li:hover .fa-unlink{opacity:.85}
    #completion_prompt_manager_list[data-jm-clean="1"] li [data-pm-name]>.fa-solid,#completion_prompt_manager_list[data-jm-clean="1"] li [data-pm-name]>.fa-regular,#completion_prompt_manager_list[data-jm-clean="1"] li>.fa-solid,#completion_prompt_manager_list[data-jm-clean="1"] li>.fa-regular,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-thumbtack,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-asterisk,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-file-lines,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-file-alt{opacity:.14!important;font-size:.78em!important;color:color-mix(in srgb,var(--jm120-fg,currentColor) 65%,transparent)!important}
    #completion_prompt_manager_list[data-jm-clean="1"] li:hover [data-pm-name]>.fa-solid,#completion_prompt_manager_list[data-jm-clean="1"] li:hover [data-pm-name]>.fa-regular,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-thumbtack,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-asterisk,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-file-lines,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-file-alt{opacity:.58!important}
    #completion_prompt_manager_list[data-jm-clean="1"] li .prompt-manager-edit-action,#completion_prompt_manager_list[data-jm-clean="1"] li .prompt-manager-detach-action,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-ellipsis,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-ellipsis-vertical,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-pencil,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-pen,#completion_prompt_manager_list[data-jm-clean="1"] li .fa-unlink{opacity:.12!important}
    #completion_prompt_manager_list[data-jm-clean="1"] li:hover .prompt-manager-edit-action,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .prompt-manager-detach-action,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-ellipsis,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-ellipsis-vertical,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-pencil,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-pen,#completion_prompt_manager_list[data-jm-clean="1"] li:hover .fa-unlink{opacity:.88!important}
    #completion_prompt_manager_list .jm120-left-ico{font-size:.82em;opacity:.45;margin-right:4px;flex:none;transition:opacity .16s ease}
    #completion_prompt_manager_list[data-jm-clean="1"] li:not(:hover) .jm120-left-ico{opacity:.14!important}
    #completion_prompt_manager_list[data-jm-btn="pill"] li .prompt-manager-edit-action,#completion_prompt_manager_list[data-jm-btn="pill"] li .fa-ellipsis,#completion_prompt_manager_list[data-jm-btn="pill"] li .fa-pencil{background:color-mix(in srgb,var(--jm120-fg,currentColor) 12%,transparent)!important;border:1px solid color-mix(in srgb,var(--jm120-fg,currentColor) 26%,transparent)!important;border-radius:999px!important;padding:2px 6px!important}
    #completion_prompt_manager_list[data-jm-btn="pill"] li .prompt-manager-toggle-action{padding:1px 6px!important;border-radius:999px!important;border:1px solid color-mix(in srgb,var(--jm120-fg,currentColor) 30%,transparent)!important;background:color-mix(in srgb,var(--jm120-fg,currentColor) 10%,transparent)!important}
    #completion_prompt_manager_list[data-jm-btn="crystal"] li .prompt-manager-edit-action,#completion_prompt_manager_list[data-jm-btn="crystal"] li .fa-ellipsis,#completion_prompt_manager_list[data-jm-btn="crystal"] li .fa-pencil{background:color-mix(in srgb,#fff 10%,transparent)!important;border:1px solid color-mix(in srgb,var(--jm120-fg,#a8c8ff) 40%,transparent)!important;border-radius:8px!important;box-shadow:0 0 6px color-mix(in srgb,var(--jm120-fg,#a8c8ff) 25%,transparent)!important;padding:2px 5px!important}
    #completion_prompt_manager_list[data-jm-btn="crystal"] li .prompt-manager-toggle-action.fa-toggle-on{filter:drop-shadow(0 0 7px color-mix(in srgb,var(--jm120-fg,#8cc4ff) 75%,transparent))!important}
    #completion_prompt_manager_list[data-jm-btn="ink"] li .prompt-manager-edit-action,#completion_prompt_manager_list[data-jm-btn="ink"] li .fa-ellipsis,#completion_prompt_manager_list[data-jm-btn="ink"] li .fa-pencil{border-bottom:1px solid color-mix(in srgb,var(--jm120-fg,currentColor) 35%,transparent)!important;border-radius:2px!important;padding:1px 4px!important}
    #completion_prompt_manager_list[data-jm-btn="ink"] li .prompt-manager-toggle-action.fa-toggle-on{filter:none!important;color:var(--jm120-fg,currentColor)!important}
    #completion_prompt_manager_list[data-jm-btn="minimal"] li:not(:hover) .prompt_manager_prompt_tokens,#completion_prompt_manager_list[data-jm-btn="minimal"] li:not(:hover) .completion_prompt_manager_prompt_tokens,#completion_prompt_manager_list[data-jm-btn="minimal"] li:not(:hover) .prompt-manager-edit-action,#completion_prompt_manager_list[data-jm-btn="minimal"] li:not(:hover) .fa-ellipsis,#completion_prompt_manager_list[data-jm-btn="minimal"] li:not(:hover) .fa-pencil,#completion_prompt_manager_list[data-jm-btn="minimal"] li:not(:hover) .jm120-left-ico{opacity:0!important}
    #completion_prompt_manager_list[data-jm-note-align="center"] .jm120-note{text-align:center!important;border-left:0!important;padding-inline:1em!important;margin-left:0!important}
    #completion_prompt_manager_list[data-jm-note-align="left"] .jm120-note{text-align:left!important}
    #completion_prompt_manager_list[data-jm-note-align="right"] .jm120-note{text-align:right!important;border-left:0!important;border-right:1.5px solid color-mix(in srgb,var(--jm120-fg,currentColor) 32%,transparent)!important;padding:.14em .65em .14em .45em!important;margin-left:0!important}
    #completion_prompt_manager_list[data-jm-note-mode="hide"] .jm120-note{max-height:0!important;opacity:0!important;padding-block:0!important;margin-block:0!important;border-width:0!important;overflow:hidden!important;pointer-events:none;transition:opacity .16s ease,max-height .18s ease}
    #completion_prompt_manager_list[data-jm-note-mode="hide"] li:hover .jm120-note,#completion_prompt_manager_list[data-jm-note-mode="hide"] li:focus-within .jm120-note{max-height:16em!important;opacity:.84!important;padding-block:.16em!important;margin-top:.16em!important;margin-bottom:.04em!important;border-width:1.5px!important;pointer-events:auto}
    #completion_prompt_manager_list[data-jm-note-mode="one"] .jm120-note{white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;max-height:1.6em;opacity:.58;cursor:pointer;transition:opacity .15s ease}
    #completion_prompt_manager_list[data-jm-note-mode="one"] li:hover .jm120-note,#completion_prompt_manager_list[data-jm-note-mode="one"] li:focus-within .jm120-note{white-space:pre-wrap!important;max-height:none;opacity:.86}
    .jm120-pop{position:fixed;z-index:2900;right:8px;bottom:16vh;display:flex;align-items:end;flex-direction:column;gap:6px;color:var(--SmartThemeBodyColor,#eee);font:14px/1.5 system-ui}
    .jm120-pop>button,.jm120-menu{background:var(--SmartThemeBlurTintColor,#243833);backdrop-filter:blur(18px);box-shadow:0 3px 16px #0003;border:1px solid #8885;border-radius:12px}
    .jm120-pop>button{padding:2px 6px;background:color-mix(in srgb,var(--SmartThemeBlurTintColor,#243833) 82%,transparent);color:inherit;font-size:11px;opacity:.42;transition:opacity .18s ease,padding .18s ease,transform .18s ease;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
    .jm120-pop>button .jm120-txt{max-width:0;overflow:hidden;opacity:0;transition:max-width .18s ease,opacity .15s ease}
    .jm120-pop:hover>button,.jm120-pop.open>button,.jm120-pop>button:focus-visible{opacity:1}
    .jm120-pop:hover>button .jm120-txt,.jm120-pop.open>button .jm120-txt{max-width:96px;opacity:1}
    .jm120-menu{display:flex;flex-direction:column;gap:3px;padding:9px 8px;min-width:210px;max-width:min(82vw,320px);max-height:58vh;overflow:auto}
    .jm120-menu[hidden]{display:none}
    .jm120-menu.jm120-has-bg{background-image:linear-gradient(rgba(10,10,12,var(--jm120-dim,.45)),rgba(10,10,12,var(--jm120-dim,.45))),var(--jm120-canvas)!important;background-size:cover!important;background-position:center top!important;background-attachment:local!important}
    .jm120-menu small,.jm120-menu label{white-space:normal;overflow-wrap:anywhere;font-size:12px;padding:4px 6px;text-align:left;max-width:100%;opacity:.76}
    .jm120-menu .jm120-mhead{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 4px 5px;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent);margin-bottom:2px}
    .jm120-menu .jm120-mhead button{font-size:12px;opacity:.85;padding:2px 6px}
    .jm120-menu .jm120-mg{font-size:11.5px;font-weight:600;opacity:.72;padding:4px 6px 1px;letter-spacing:.04em}
    .jm120-menu[data-jm-center="1"] .jm120-mg{text-align:center}
    .jm120-menu[data-jm-center="1"] .jm120-mhead{justify-content:center!important}
    .jm120-menu .jm120-mitem{display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:space-between!important;gap:6px!important;width:100%!important;box-sizing:border-box!important;padding:.42em .65em!important;border-radius:7px;border:1px solid transparent;transition:background .16s ease,border-color .16s ease,opacity .16s ease}
    .jm120-menu[data-jm-txta] .jm120-mitem .jm120-mlabel,.jm120-menu .jm120-mitem.jm120-txta .jm120-mlabel{opacity:var(--jm120-row-txta,var(--jm120-txta,1))}
    .jm120-menu[data-jm-txta] .jm120-mitem:hover .jm120-mlabel,.jm120-menu .jm120-mitem.jm120-txta:hover .jm120-mlabel{opacity:min(1,calc(var(--jm120-row-txta,var(--jm120-txta,1)) + .18))}
    .jm120-menu .jm120-mitem .jm120-mlabel{flex:1 1 auto!important;min-width:0!important;display:inline-flex!important;align-items:center!important;gap:2px;color:color-mix(in srgb,var(--jm120-fg,currentColor) 88%,currentColor);font-weight:var(--jm120-weight,inherit);font-family:var(--jm120-font,inherit);font-size:var(--jm120-size,inherit);font-style:var(--jm120-italic,normal);text-shadow:var(--jm120-glow,none)}
    .jm120-menu[data-jm-layout="center"] .jm120-mitem .jm120-mlabel,.jm120-menu[data-jm-layout="flipCenter"] .jm120-mitem .jm120-mlabel{justify-content:center!important;text-align:center!important;padding-left:18px!important}
    .jm120-menu[data-jm-layout="flip"] .jm120-mitem,.jm120-menu[data-jm-layout="flipCenter"] .jm120-mitem{flex-direction:row-reverse!important}
    .jm120-menu[data-jm-layout="flip"] .jm120-mitem .jm120-mlabel{justify-content:flex-end!important;text-align:right!important}
    .jm120-menu[data-jm-layout="flipCenter"] .jm120-mitem .jm120-mlabel{padding-left:0!important;padding-right:18px!important}
    .jm120-menu .jm120-mitem .jm120-orn::before{content:attr(data-jm-orn-l);opacity:.65;margin-right:.28em;font-weight:400}
    .jm120-menu .jm120-mitem .jm120-orn::after{content:attr(data-jm-orn-r);opacity:.65;margin-left:.28em;font-weight:400}
    .jm120-menu .jm120-mitem .jm120-mdot{flex:none;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;border-radius:999px;transition:color .16s ease,opacity .16s ease,filter .16s ease}
    .jm120-menu .jm120-mitem[aria-pressed=true] .jm120-mdot{color:color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,#78b8a0)) 92%,#fff);filter:drop-shadow(0 0 4px color-mix(in srgb,var(--jm120-fg,var(--jm120-bg,#78b8a0)) 50%,transparent));opacity:.96}
    .jm120-menu .jm120-mitem[aria-pressed=false] .jm120-mdot{opacity:.38}
    .jm120-menu .jm120-mitem .jm120-note{flex:0 0 100%;width:100%;font-size:.76em;opacity:.62;margin:.12em 0 0;padding:.1em .4em;border-left:1.5px solid color-mix(in srgb,var(--jm120-fg,currentColor) 30%,transparent)}
    .jm120-menu[data-jm-center="1"] .jm120-mitem .jm120-note{text-align:center;border-left:0}
    .jm120-menu[data-jm-note-mode="hide"] .jm120-mitem .jm120-note{max-height:0!important;opacity:0!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden!important}
    .jm120-menu[data-jm-note-mode="hide"] .jm120-mitem:hover .jm120-note{max-height:12em!important;opacity:.85!important;padding:.1em .4em!important;margin:.12em 0 0!important}
    .jm120-menu[data-jm-note-mode="one"] .jm120-mitem .jm120-note{white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;max-height:1.5em}
    .jm120-menu[data-jm-note-mode="one"] .jm120-mitem:hover .jm120-note{white-space:pre-wrap!important;max-height:none;opacity:.85}
    .jm120-menu[data-jm-style="minimal"] .jm120-mitem.jm120-bg{border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) 72%,transparent)}
    .jm120-menu[data-jm-style="ink"] .jm120-mitem.jm120-bg{border:1px solid color-mix(in srgb,var(--jm120-bg) 28%,transparent);border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) 62%,transparent);background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) 10%,transparent) 0%,transparent 90%)}
    .jm120-menu[data-jm-style="gilt"] .jm120-mitem.jm120-bg{border:1px solid color-mix(in srgb,var(--jm120-bg,#c9a25e) 38%,transparent);background:linear-gradient(100deg,color-mix(in srgb,var(--jm120-bg,#c9a25e) 12%,transparent) 0%,transparent 95%)}
    .jm120-menu[data-jm-style="glass"] .jm120-mitem{background:color-mix(in srgb,currentColor 4%,transparent);border:1px solid color-mix(in srgb,currentColor 10%,transparent)}
    .jm120-menu[data-jm-style="glass"] .jm120-mitem.jm120-bg{background:color-mix(in srgb,var(--jm120-bg) 12%,color-mix(in srgb,currentColor 3%,transparent));border-color:color-mix(in srgb,var(--jm120-bg) 28%,transparent)}
    .jm120-menu[data-jm-style="wash"] .jm120-mitem.jm120-bg{border-left:2.5px solid color-mix(in srgb,var(--jm120-bg) 68%,transparent);background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg) 15%,transparent) 0%,transparent 92%)}
    .jm120-menu[data-jm-style="neon"] .jm120-mitem.jm120-bg{border-left:3px solid var(--jm120-bg);box-shadow:inset 6px 0 12px -6px color-mix(in srgb,var(--jm120-bg) 60%,transparent)}
    .jm120-menu[data-jm-style="float"] .jm120-mitem{border:0;background:transparent}
    .jm120-menu[data-jm-style="float"] .jm120-mitem:hover{background:color-mix(in srgb,currentColor 8%,transparent)}
    .jm120-menu[data-jm-style] .jm120-mitem.jm120-f-double,.jm120-menu .jm120-mitem.jm120-f-double{border:3px double color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 52%,transparent)!important}
    .jm120-menu[data-jm-style] .jm120-mitem.jm120-f-dashed,.jm120-menu .jm120-mitem.jm120-f-dashed{border:1px dashed color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 56%,transparent)!important}
    .jm120-menu[data-jm-style] .jm120-mitem.jm120-f-pill,.jm120-menu .jm120-mitem.jm120-f-pill{border-radius:999px!important;padding-inline:1em!important;border:1px solid color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 42%,transparent)!important}
    .jm120-menu[data-jm-style] .jm120-mitem.jm120-f-corner,.jm120-menu .jm120-mitem.jm120-f-corner{border-radius:2px!important;border:1px solid color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 28%,transparent)!important}
    .jm120-menu[data-jm-style] .jm120-mitem.jm120-f-ribbon,.jm120-menu .jm120-mitem.jm120-f-ribbon{border-radius:4px 12px 12px 4px!important;border-left:4px solid color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 82%,transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 14%,transparent) 0%,transparent 92%)!important}
    #send_form{position:relative}
    #send_form>.jm120-pop.jm120-chat{position:absolute;right:6px;bottom:calc(100% + 4px);inset-inline-start:auto;align-items:end;padding:0;margin:0;z-index:50;pointer-events:auto}
    #send_form .jm120-chat>button{border-radius:999px;font-size:11px;padding:2px 6px;line-height:1.25;box-shadow:0 1px 6px #0002}
    #send_form .jm120-chat.open>button{padding:3px 8px}
    #send_form .jm120-chat .jm120-menu{position:absolute;bottom:calc(100% + 6px);right:0;left:auto;transform:none;width:min(270px,82vw);white-space:normal}
    .jm120-menu button,.jm120-menu label{min-width:0;white-space:normal;overflow-wrap:anywhere}
    .jm120-menu button:focus-visible{outline:2px solid currentColor}
    .jm120-note{display:block;white-space:pre-wrap!important}
    .jm120-ico{display:inline-block;width:1.28em;height:1.28em;object-fit:cover;border-radius:4px;vertical-align:-.22em;margin-right:.38em;flex:none}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-f-double,#completion_prompt_manager_list[data-jm-style] li[data-pm-identifier].jm120-f-double,#completion_prompt_manager_list li.jm120-f-double{border:3px double color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 56%,transparent)!important;border-radius:6px!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-f-dashed,#completion_prompt_manager_list[data-jm-style] li[data-pm-identifier].jm120-f-dashed,#completion_prompt_manager_list li.jm120-f-dashed{border:1px dashed color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 60%,transparent)!important;border-radius:8px!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-f-pill,#completion_prompt_manager_list[data-jm-style] li[data-pm-identifier].jm120-f-pill,#completion_prompt_manager_list li.jm120-f-pill{border-radius:999px!important;padding-inline:1em!important;border:1px solid color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 44%,transparent)!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-f-corner,#completion_prompt_manager_list[data-jm-style] li[data-pm-identifier].jm120-f-corner,#completion_prompt_manager_list li.jm120-f-corner{position:relative;border-radius:2px!important;border:1px solid color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 26%,transparent)!important;background-image:linear-gradient(var(--jm120-bg,var(--jm120-fg,currentColor)),var(--jm120-bg,var(--jm120-fg,currentColor))),linear-gradient(var(--jm120-bg,var(--jm120-fg,currentColor)),var(--jm120-bg,var(--jm120-fg,currentColor))),linear-gradient(var(--jm120-bg,var(--jm120-fg,currentColor)),var(--jm120-bg,var(--jm120-fg,currentColor))),linear-gradient(var(--jm120-bg,var(--jm120-fg,currentColor)),var(--jm120-bg,var(--jm120-fg,currentColor)))!important;background-repeat:no-repeat!important;background-size:9px 1.5px,1.5px 9px,9px 1.5px,1.5px 9px!important;background-position:0 0,0 0,100% 100%,100% 100%!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-f-ribbon,#completion_prompt_manager_list[data-jm-style] li[data-pm-identifier].jm120-f-ribbon,#completion_prompt_manager_list li.jm120-f-ribbon{border-radius:4px 12px 12px 4px!important;border-left:4px solid color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 82%,transparent)!important;background:linear-gradient(90deg,color-mix(in srgb,var(--jm120-bg,var(--jm120-fg,currentColor)) 14%,transparent) 0%,transparent 92%)!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier].jm120-sep[class*="jm120-f-"],#completion_prompt_manager_list li.jm120-sep[class*="jm120-f-"]{padding:.34em .75em!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-sep[class*="jm120-f-"]::before,#completion_prompt_manager #completion_prompt_manager_list li.jm120-sep[class*="jm120-f-"]::after,#completion_prompt_manager_list li.jm120-sep[class*="jm120-f-"]::before,#completion_prompt_manager_list li.jm120-sep[class*="jm120-f-"]::after{display:none!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier] .jm120-orn::before,#completion_prompt_manager_list .jm120-orn::before{content:attr(data-jm-orn-l)!important;opacity:.72!important;margin-right:.28em!important;font-weight:400!important}
    #completion_prompt_manager #completion_prompt_manager_list li[data-pm-identifier] .jm120-orn::after,#completion_prompt_manager_list .jm120-orn::after{content:attr(data-jm-orn-r)!important;opacity:.72!important;margin-left:.28em!important;font-weight:400!important}
    #completion_prompt_manager #completion_prompt_manager_list li.jm120-hide,#completion_prompt_manager #completion_prompt_manager_list[data-jm-layout] li.jm120-hide,#completion_prompt_manager_list li.jm120-hide,#completion_prompt_manager_list[data-jm-layout] li.jm120-hide{display:none!important}
    
  `,
  );
  (previewRoot || doc.head).append(css);
  let choosing = false,
    menu,
    pop,
    observer,
    frame,
    dead = false;
  let clean = [],detachMenu,detachRules;
  let revision=0, internalClick=false;

  const undo = () => {
    for (const fn of clean) fn();
    clean = [];
  };
  const owned = (el) => {
    clean.push(() => el.remove());
    return el;
  };
  const isDragging = () => {
    const ul = root.querySelector('#completion_prompt_manager_list');
    return !!ul?.querySelector('.ui-sortable-helper, .ui-sortable-placeholder');
  };
  let dragRedrawTimer = 0;
  function draw() {
    if (dead || isDragging()) return;
    observer?.disconnect();
    undo();
    const list = root.querySelector('#completion_prompt_manager_list');
    if (!previewRoot) (drawerWatch || doc.__jmDrawer43)?.refresh();
    if (list) {
      const noteMode = config.noteMode || (config.collapseNotes === false ? 'show' : 'hide');
      const rowLayout = config.rowLayout || (config.centerTitle ? 'center' : 'left');
      const noteAlign = config.noteAlign || (rowLayout === 'center' || rowLayout === 'flipCenter' ? 'center' : rowLayout === 'flip' ? 'right' : 'left');
      list.dataset.jmVer = '1.4.53';
      list.dataset.jmStyle = config.style || 'minimal';
      list.dataset.jmNoteMode = noteMode;
      list.dataset.jmNoteAlign = noteAlign;
      list.dataset.jmLayout = rowLayout;
      list.dataset.jmCenter = (rowLayout === 'center' || rowLayout === 'flipCenter') ? '1' : '0';
      list.dataset.jmClean = config.cleanIcons === false ? '0' : '1';
      list.dataset.jmBtn = config.btnStyle || 'soft';
      if (typeof config.bgAlpha === 'number' && config.bgAlpha < 1) {
        list.dataset.jmBga = '1';
        list.style.setProperty('--jm120-bga', String(config.bgAlpha));
        clean.push(() => { delete list.dataset.jmBga; list.style.removeProperty('--jm120-bga'); });
      }
      if (typeof config.textAlpha === 'number' && config.textAlpha < 1) {
        list.dataset.jmTxta = '1';
        list.style.setProperty('--jm120-txta', String(config.textAlpha));
        clean.push(() => { delete list.dataset.jmTxta; list.style.removeProperty('--jm120-txta'); });
      }
      if (config.bgImg) {
        list.classList.add('jm120-has-bg');
        list.style.setProperty('--jm120-canvas', 'url("' + config.bgImg.replace(/"/g, '%22') + '")');
        list.style.setProperty('--jm120-dim', String(typeof config.bgDim === 'number' ? config.bgDim : 0.45));
        clean.push(() => {
          list.classList.remove('jm120-has-bg');
          list.style.removeProperty('--jm120-canvas');
          list.style.removeProperty('--jm120-dim');
        });
      }
    }
    const rows = list ? [...list.querySelectorAll('li[data-pm-identifier]:not(.ui-sortable-helper):not(.ui-sortable-placeholder)')] : [];
    const get = (li) => items.get(li.dataset.pmIdentifier) || {};
    const fontMap = {
      serif: '"Source Han Serif SC","Noto Serif SC","Songti SC","STSong","SimSun","NSimSun","FangSong",Georgia,serif',
      kai: '"Kaiti SC","STKaiti","KaiTi","SimKai","FangSong",serif',
      sans: '"PingFang SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif',
      mono: 'ui-monospace,"JetBrains Mono",Consolas,monospace',
    };
    const sizeMap = { sm: '.88em', lg: '1.08em', xl: '1.16em' };
    const ornMap = {
      star: ['✦', '✦'],
      quote: ['「', '」'],
      dquote: ['『', '』'],
      flower: ['❀', '❀'],
      dot: ['·', '·'],
      bracket: ['〔', '〕'],
      moon: ['☾', '☽'],
    };
    if(menu){
      const mNoteMode = config.noteMode || (config.collapseNotes === false ? 'show' : 'hide');
      const mLayout = config.rowLayout || (config.centerTitle ? 'center' : 'left');
      menu.dataset.jmStyle = config.style || 'minimal';
      menu.dataset.jmLayout = mLayout;
      menu.dataset.jmCenter = (mLayout === 'center' || mLayout === 'flipCenter') ? '1' : '0';
      menu.dataset.jmNoteMode = mNoteMode;
      if (typeof config.bgAlpha === 'number' && config.bgAlpha < 1) {
        menu.style.setProperty('--jm120-bga', String(config.bgAlpha));
      } else {
        menu.style.removeProperty('--jm120-bga');
      }
      if (typeof config.textAlpha === 'number' && config.textAlpha < 1) {
        menu.dataset.jmTxta = '1';
        menu.style.setProperty('--jm120-txta', String(config.textAlpha));
      } else {
        delete menu.dataset.jmTxta;
        menu.style.removeProperty('--jm120-txta');
      }
      if (config.bgImg) {
        menu.classList.add('jm120-has-bg');
        menu.style.setProperty('--jm120-canvas', 'url("' + config.bgImg.replace(/"/g, '%22') + '")');
        menu.style.setProperty('--jm120-dim', String(typeof config.bgDim === 'number' ? config.bgDim : 0.45));
      } else {
        menu.classList.remove('jm120-has-bg');
        menu.style.removeProperty('--jm120-canvas');
        menu.style.removeProperty('--jm120-dim');
      }
      const head = node('div', 'jm120-mhead');
      const manage = btn('', choosing ? '完成选择' : '管理常用条目', () => { choosing = !choosing; draw(); });
      head.append(manage);
      if(!previewRoot)head.append(node('small','jm120-version','校墨联动 1.4.53'));
      menu.replaceChildren(head);
      if (choosing) menu.append(node('small', '', '勾选只改变我的菜单。返回后点条目才会切换启用状态。'));
    }
    const visibleIds = new Set(rows.filter((li) => !get(li).hidden).map((li) => li.dataset.pmIdentifier));
    const headGroups = new Map();
    for (const li of rows) {
      const r = get(li);
      if (r.hidden || !r.group || !r.gHead || !visibleIds.has(r.gHead)) continue;
      const rec = headGroups.get(r.gHead) || { group: r.group, count: 0, gStyle: r.gStyle, gAlign: r.gAlign, tint: r.tint, gBg: r.gBg };
      rec.count++;
      headGroups.set(r.gHead, rec);
    }
    let previous = null, prevMenuGroup = null;
    for (const li of rows) {
      const r = get(li);
      const isIconEl = (el) =>
        el.classList.contains('fa-solid') ||
        el.classList.contains('fa-regular') ||
        el.classList.contains('fa-brands') ||
        el.classList.contains('jm120-garr') ||
        el.classList.contains('jm120-gcnt') ||
        el.classList.contains('jm120-left-ico');
      const title = li.querySelector('[data-pm-name]') || li.querySelector('.completion_prompt_manager_prompt_name');
      const label = !title ? null : (
        title.matches?.('a.prompt-manager-inspect-action,span.prompt-manager-inspect-action,a') ? title :
        title.querySelector('[data-jm-preview-name]') || title.querySelector('a.prompt-manager-inspect-action') ||
        title.querySelector('span.prompt-manager-inspect-action') ||
        [...title.querySelectorAll('a')].find((el) => !isIconEl(el)) ||
        [...title.querySelectorAll('span[title]')].find((el) => !isIconEl(el)) ||
        [...title.children].find((el) => !isIconEl(el) && (el.textContent || '').trim()) ||
        title
      );
      const name = (label?.dataset?.jmOrigName) || (label !== title ? label?.textContent : '') || title?.dataset?.pmName || label?.textContent || li.dataset.pmIdentifier;
      if(menu && !r.hidden){
        const id=li.dataset.pmIdentifier;
        const toggle=li.querySelector('.prompt-manager-toggle-action,.completion_prompt_manager_prompt_toggle,.prompt_manager_enable_cb');
        if(toggle && choosing){
          const line=node('label',''), check=node('input','');
          check.type='checkbox';check.checked=pins.has(id);
          check.onchange=()=>{if(check.checked)pins.add(id);else pins.delete(id);persist()};
          line.append(check,doc.createTextNode(' '+(r.alias||name)));menu.append(line);
        }else if(toggle && pins.has(id)){
          if (r.group && r.group !== prevMenuGroup) {
            const mg = node('div', 'jm120-mg', r.group);
            if (r.tint) mg.style.color = r.tint;
            menu.append(mg);
            prevMenuGroup = r.group;
          } else if (!r.group) {
            prevMenuGroup = null;
          }
          const on = state(toggle)===true;
          const b = btn('jm120-mitem', '', () => {
            if (previewRoot || li.isConnected) {
              findToggle(id)?.click();
              setTimeout(() => draw(), 110);
            }
          });
          if (r.bg) { b.classList.add('jm120-bg'); b.style.setProperty('--jm120-bg', r.bg); }
          if (r.frame) b.classList.add('jm120-f-' + r.frame);
          if (typeof r.bgAlpha === 'number' && r.bgAlpha < 1) b.style.setProperty('--jm120-row-bga', String(r.bgAlpha));
          if (typeof r.textAlpha === 'number' && r.textAlpha < 1) { b.classList.add('jm120-txta'); b.style.setProperty('--jm120-row-txta', String(r.textAlpha)); }
          if (r.fg) b.style.setProperty('--jm120-fg', r.fg);
          if (r.bold) b.style.setProperty('--jm120-weight', '700');
          if (r.italic) b.style.setProperty('--jm120-italic', 'italic');
          if (r.glow) b.style.setProperty('--jm120-glow', '0 0 8px color-mix(in srgb,' + (r.fg || r.bg || 'currentColor') + ' 55%,transparent)');
          if (r.font && fontMap[r.font]) b.style.setProperty('--jm120-font', fontMap[r.font]);
          if (r.size && sizeMap[r.size]) b.style.setProperty('--jm120-size', sizeMap[r.size]);
          const lbl = node('span', 'jm120-mlabel');
          if (r.orn && ornMap[r.orn]) {
            lbl.classList.add('jm120-orn');
            lbl.dataset.jmOrnL = ornMap[r.orn][0];
            lbl.dataset.jmOrnR = ornMap[r.orn][1];
          }
          if (r.iconImg) {
            const img = doc.createElement('img');
            img.className = 'jm120-ico';
            img.src = r.iconImg;
            img.alt = '';
            lbl.append(img);
          }
          lbl.append(doc.createTextNode((!r.iconImg && r.icon ? r.icon + '  ' : '') + (r.alias || name)));
          const dot = node('span', 'jm120-mdot', on ? '●' : '○');
          b.append(lbl, dot);
          if (r.note) b.append(node('small', 'jm120-note', r.note));
          for (const a of r.explain || []) b.append(node('small', 'jm120-note', (a.quote ? '「' + a.quote + '」 · ' : '') + a.text));
          b.setAttribute('aria-pressed', String(on));
          b.title = on ? '已启用，点击禁用' : '已禁用，点击启用';
          menu.append(b);
        }
      }
      const add = (el, cls) => {
        el.classList.add('jm120-' + cls);
        clean.push(() => {
          el.classList.remove('jm120-' + cls);
          if (el.getAttribute && el.getAttribute('class') === '') el.removeAttribute('class');
        });
      };
      const prop = (key, value) => {
        li.style.setProperty('--jm120-' + key, value);
        clean.push(() => li.style.removeProperty('--jm120-' + key));
      };
      if (r.hidden) {
        add(li, 'hide');
        continue;
      }
      const boundGrp = headGroups.get(li.dataset.pmIdentifier);
      if (boundGrp && title) {
        const closed = folds.has(boundGrp.group);
        add(li, 'sep-fold');
        const arr = owned(node('span', 'jm120-garr', closed ? '▸' : '▾'));
        const cnt = owned(node('small', 'jm120-gcnt', String(boundGrp.count)));
        title.prepend(arr);
        title.append(cnt);
        const onFoldClick = (ev) => {
          if (ev.target.closest?.('.prompt-manager-toggle-action,.prompt-manager-edit-action,.prompt-manager-detach-action,.fa-ellipsis,.fa-pencil,.drag-handle,.jm120-c-drag,.fa-bars')) return;
          if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
          ev.preventDefault();
          ev.stopPropagation();
          const nowClosed = !folds.has(boundGrp.group);
          if (nowClosed) folds.add(boundGrp.group);
          else folds.delete(boundGrp.group);
          persistFolds(boundGrp.group, nowClosed);
          draw();
        };
        let sepTouch = null, sepLastTap = 0;
        const doSepToggle = () => {
          const nowClosed = !folds.has(boundGrp.group);
          if (nowClosed) folds.add(boundGrp.group);
          else folds.delete(boundGrp.group);
          persistFolds(boundGrp.group, nowClosed);
          draw();
        };
        const sepIgn = (t) => t?.closest?.('.prompt-manager-toggle-action,.prompt-manager-edit-action,.prompt-manager-detach-action,.fa-ellipsis,.fa-pencil,.drag-handle,.jm120-c-drag,.fa-bars');
        const onSepTouchStart = (ev) => {
          if (sepIgn(ev.target)) { sepTouch = null; return; }
          const pt = ev.touches?.[0];
          sepTouch = pt ? { x: pt.clientX, y: pt.clientY } : null;
        };
        const onSepTouchEnd = (ev) => {
          if (!sepTouch || sepIgn(ev.target)) { sepTouch = null; return; }
          const pt = ev.changedTouches?.[0];
          const moved = pt ? Math.hypot(pt.clientX - sepTouch.x, pt.clientY - sepTouch.y) : 99;
          sepTouch = null;
          if (moved > 10) return;
          sepLastTap = Date.now();
          ev.preventDefault();
          ev.stopPropagation();
          doSepToggle();
        };
        const onSepClick = (ev) => {
          if (Date.now() - sepLastTap < 400) { ev.preventDefault(); ev.stopPropagation(); return; }
          onFoldClick(ev);
        };
        li.addEventListener('touchstart', onSepTouchStart, { capture: true, passive: true });
        li.addEventListener('touchend', onSepTouchEnd, { capture: true, passive: false });
        li.addEventListener('click', onSepClick, true);
        clean.push(() => {
          li.removeEventListener('touchstart', onSepTouchStart, true);
          li.removeEventListener('touchend', onSepTouchEnd, true);
          li.removeEventListener('click', onSepClick, true);
        });
      }
      if (r.group && r.group !== previous && !(r.gHead && headGroups.has(r.gHead))) {
        const closed = folds.has(r.group);
        let blockCount = 0;
        const startIdx = rows.indexOf(li);
        for (let j = startIdx; j < rows.length; j++) {
          const rj = get(rows[j]);
          if (rj.hidden) continue;
          if (rj.group !== r.group) break;
          blockCount++;
        }
        const gCls = 'jm120-g jm120-gs-' + (r.gStyle || 'plain') + (r.gAlign ? ' jm120-ga-' + r.gAlign : '');
        let gTouch = null, gLastTap = 0;
        const doGToggle = () => {
          if (closed) folds.delete(r.group);
          else folds.add(r.group);
          persistFolds(r.group, !closed);
          draw();
        };
        const header = owned(
          btn(gCls, '', () => {
            if (Date.now() - gLastTap < 400) return;
            doGToggle();
          }),
        );
        header.addEventListener('touchstart', (ev) => {
          const pt = ev.touches?.[0];
          gTouch = pt ? { x: pt.clientX, y: pt.clientY } : null;
        }, { passive: true });
        header.addEventListener('touchend', (ev) => {
          if (!gTouch) return;
          const pt = ev.changedTouches?.[0];
          const moved = pt ? Math.hypot(pt.clientX - gTouch.x, pt.clientY - gTouch.y) : 99;
          gTouch = null;
          if (moved > 10) return;
          gLastTap = Date.now();
          ev.preventDefault();
          ev.stopPropagation();
          doGToggle();
        }, { passive: false });
        header.append(
          node('span', 'jm120-garr', closed ? '▸' : '▾'),
          node('span', 'jm120-gtxt', r.group),
          node('small', 'jm120-gcnt', String(blockCount)),
        );
        header.setAttribute('aria-expanded', String(!closed));
        header.title = closed ? '点击展开分组「' + r.group + '」' : '点击收起分组「' + r.group + '」';
        if (r.tint) header.style.setProperty('--jm120-gtint', r.tint);
        if (r.gBg) header.style.setProperty('--jm120-gbg', r.gBg);
        li.before(header);
      }
      previous = r.group;
      if (r.group && folds.has(r.group)) {
        add(li, 'hide');
        continue;
      }
      if (r.group && r.gStyle && ['indent', 'paper', 'gilt', 'float'].includes(r.gStyle)) {
        add(li, 'gm-' + r.gStyle);
        const headRow = r.gHead ? items.get(r.gHead) : null;
        const gAcc = r.tint || headRow?.fg || headRow?.bg || '';
        if (gAcc) prop('gaccent', gAcc);
      }
      if (config.tight) add(li, 'tight');
      if (r.divider) add(li, 'div');
      const isSep = !!r.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test(name.trim());
      if (isSep) {
        add(li, 'sep');
        if (r.hStyle) add(li, 'hs-' + r.hStyle);
        if (r.hAlign) add(li, 'ha-' + r.hAlign);
      } else {
        const kids = [...li.children].filter((c) => !c.classList.contains('jm120-note'));
        const titleEl = title && kids.includes(title) ? title : kids.find((c) => c.hasAttribute('data-pm-name') || c.querySelector('[data-pm-name]'));
        if (titleEl) add(titleEl, 'c-title');
        const ctrlEl = kids.find((c) => c !== titleEl && (c.matches('.prompt_manager_prompt_controls,.completion_prompt_manager_prompt_controls') || c.querySelector('.prompt-manager-toggle-action,.prompt-manager-edit-action,.fa-ellipsis')));
        if (ctrlEl) add(ctrlEl, 'c-ctrl');
        const tokEl = kids.find((c) => c !== titleEl && c !== ctrlEl && (c.matches('.prompt_manager_prompt_tokens,.completion_prompt_manager_prompt_tokens,.prompt-manager-prompt-tokens') || /^\s*(\d+|-)\s*$/.test(c.textContent || '')));
        if (tokEl) add(tokEl, 'c-tok');
        const dragEl = kids.find((c) => c !== titleEl && c !== ctrlEl && c !== tokEl);
        if (dragEl) add(dragEl, 'c-drag');
      }
      if (r.bg) {
        add(li, 'bg');
        prop('bg', r.bg);
      }
      if (r.frame) add(li, 'f-' + r.frame);
      if (Array.isArray(r.scene) && r.scene.length) add(li, 'scene');
      if (typeof r.bgAlpha === 'number' && r.bgAlpha < 1) { add(li, 'bga'); prop('row-bga', String(r.bgAlpha)); }
      if (typeof r.textAlpha === 'number' && r.textAlpha < 1) { add(li, 'txta'); prop('row-txta', String(r.textAlpha)); }
      if (label) {
        const setL = (k, v) => {
          const old=label.style.getPropertyValue(k), priority=label.style.getPropertyPriority(k);
          label.style.setProperty(k, v, 'important');
          clean.push(() => old?label.style.setProperty(k,old,priority):label.style.removeProperty(k));
        };
        if (r.fg || r.bold || r.italic || r.glow || r.font || r.size) {
          add(label, 'label');
          if (r.fg) { prop('fg', r.fg); setL('color', r.fg); }
          if (r.bold) { prop('weight', '700'); setL('font-weight', '700'); }
          if (r.italic) { prop('italic', 'italic'); setL('font-style', 'italic'); }
          if (r.glow) {
            const gw = '0 0 8px color-mix(in srgb,' + (r.fg || r.bg || 'currentColor') + ' 55%,transparent)';
            prop('glow', gw);
            setL('text-shadow', gw);
          }
          if (r.font && fontMap[r.font]) { prop('font', fontMap[r.font]); setL('font-family', fontMap[r.font]); }
          if (r.size && sizeMap[r.size]) { prop('size', sizeMap[r.size]); setL('font-size', sizeMap[r.size]); }
        }

        if (r.orn && ornMap[r.orn]) {
          add(label, 'orn');
          label.dataset.jmOrnL = ornMap[r.orn][0];
          label.dataset.jmOrnR = ornMap[r.orn][1];
          clean.push(() => { delete label.dataset.jmOrnL; delete label.dataset.jmOrnR; });
        }
        if (r.iconImg || r.icon || r.alias) {
          const text = (!r.iconImg && r.icon ? r.icon + '  ' : '') + (r.alias || name);
          if (label !== title) {
            if (!label.dataset.jmOrigName) label.dataset.jmOrigName = name;
            label.textContent = text;
            if (r.iconImg) {
              const img = doc.createElement('img');
              img.className = 'jm120-ico';
              img.src = r.iconImg;
              img.alt = '';
              label.prepend(img);
            }
            clean.push(() => {
              label.querySelector('.jm120-ico')?.remove();
              const orig = label.dataset.jmOrigName || name;
              if (label.textContent === text) label.textContent = orig;
              delete label.dataset.jmOrigName;
            });
          } else {
            const tNode = [...label.childNodes].find((n) => n.nodeType === 3 && (n.textContent || '').trim());
            if (tNode) {
              const origText = tNode.textContent;
              tNode.textContent = text;
              let img = null;
              if (r.iconImg) {
                img = doc.createElement('img');
                img.className = 'jm120-ico';
                img.src = r.iconImg;
                img.alt = '';
                tNode.before(img);
              }
              clean.push(() => {
                img?.remove();
                if (tNode.textContent === text) tNode.textContent = origText;
              });
            }
          }
        }
      }
      if (r.note) li.append(owned(node('small', 'jm120-note', r.note)));
      for(const a of r.explain||[])li.append(owned(node('small','jm120-note',(a.quote?'「'+a.quote+'」 · ':'')+a.text)));
    }
    let prevG = null, prevLi = null;
    for (const li of rows) {
      if (li.classList.contains('jm120-hide')) continue;
      const r = get(li);
      const curG = r.group && r.gStyle === 'paper' ? r.group : null;
      if (curG) {
        if (curG !== prevG) {
          li.classList.add('jm120-gm-first');
          clean.push(() => li.classList.remove('jm120-gm-first'));
          if (prevLi) {
            const p = prevLi;
            p.classList.add('jm120-gm-last');
            clean.push(() => p.classList.remove('jm120-gm-last'));
          }
        }
        prevLi = li;
      } else if (prevLi) {
        const p = prevLi;
        p.classList.add('jm120-gm-last');
        clean.push(() => p.classList.remove('jm120-gm-last'));
        prevLi = null;
      }
      prevG = curG;
    }
    if (prevLi) {
      const p = prevLi;
      p.classList.add('jm120-gm-last');
      clean.push(() => p.classList.remove('jm120-gm-last'));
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
  let drawerWatch;
  function dispose() {
    if (dead) return;
    dead = true;
    drawerWatch?.dispose();
    observer?.disconnect();
    if (frame) window.cancelAnimationFrame(frame);
    clearTimeout(dragRedrawTimer);
    undo();
    css.remove();
    detachMenu?.();detachRules?.();pop?.remove();
    window.removeEventListener('pagehide',dispose);
    if (root.__jm120Dispose === dispose) { delete root.__jm120Dispose; delete root.__jm120RuleVersion; }
  }
  if (!previewRoot) {
    root.__jm120Dispose?.();
    if (!doc.__jmDrawer43) drawerWatch = watchDrawer(doc);
    for (const stale of doc.querySelectorAll('.jm120-pop, style.jm120-style')) {
      if (stale !== css) stale.remove();
    }
    root.__jm120Dispose = dispose;
    root.__jm120RuleVersion = '1.4.53';
    window.addEventListener('pagehide', dispose, { once: true });
    observer = new MutationObserver((changes) => {
      if (isDragging()) {
        clearTimeout(dragRedrawTimer);
        const waitDrop = () => {
          if (dead) return;
          if (isDragging()) {
            dragRedrawTimer = setTimeout(waitDrop, 120);
          } else {
            dragRedrawTimer = setTimeout(() => { if (!dead && !isDragging()) draw(); }, 80);
          }
        };
        dragRedrawTimer = setTimeout(waitDrop, 120);
        return;
      }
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
        if (!isDragging()) draw();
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
  function findToggle(id) {
    const list = root.querySelector('#completion_prompt_manager_list');
    return [...(list?.querySelectorAll('li[data-pm-identifier]') || [])]
      .find(li => li.dataset.pmIdentifier === id)?.querySelector('.prompt-manager-toggle-action,.completion_prompt_manager_prompt_toggle,.prompt_manager_enable_cb');
  }
  function state(t) {
    if (!t) return null;
    if(t.matches('input[type=checkbox]'))return t.checked;
    if (t.classList.contains('fa-toggle-on')) return true;
    if (t.classList.contains('fa-toggle-off')) return false;
    const flag=t.getAttribute('aria-checked')??t.getAttribute('aria-pressed');
    if(flag!==null)return flag==='true';
    return null;
  }
  function showSwitch(t, on) {
    if(!t)return;
    if(t.matches('input[type=checkbox]'))t.checked=on;
    for(const attr of ['aria-checked','aria-pressed'])if(t.hasAttribute(attr))t.setAttribute(attr,String(on));
    t.classList.toggle('fa-toggle-on',on);
    t.classList.toggle('fa-toggle-off',!on);
    const li=t.closest('li');
    if(previewRoot){
      t.textContent=on?'●':'○';
      const tok=li.querySelector('.prompt_manager_prompt_tokens');
      if(tok)tok.textContent=on?'120':'-';
      li.classList.add('jm120-flash');
      setTimeout(()=>li.classList.remove('jm120-flash'),650);
    }else li.classList.toggle('completion_prompt_manager_prompt_disabled',!on);
  }
  const context=()=>doc.defaultView?.SillyTavern?.getContext?.();
  const liveOrder=()=>{
    const settings=context()?.chatCompletionSettings;
    return settings?.prompt_order?.find(g=>String(g.character_id)==='100001')?.order;
  };
  function reconcile(id, on, order) {
    const indexed=new Map(order.map(e=>[e.identifier,e]));
    const {enable,disable}=planRules(config.rows,order,id,on);
    const synced=[], disabled=[];
    for(const [targets,want] of [[enable,true],[disable,false]]){
      for(const k of targets){
        const item=indexed.get(k);
        if(!item||item.enabled===want||k===id)continue;
        item.enabled=want;
        (want||!on?synced:disabled).push(k);
        showSwitch(findToggle(k),want);
      }
    }
    showSwitch(findToggle(id),on);
    if(previewRoot)config.onRuleTrigger?.({id,turnedOn:on,synced,disabled});
    else if(synced.length||disabled.length)context()?.saveSettingsDebounced?.();
  }
  function onToggleClick(e){
    if(dead||internalClick)return;
    const t=e.target?.closest?.('.prompt-manager-toggle-action,.completion_prompt_manager_prompt_toggle,.prompt_manager_enable_cb');
    const li=t?.closest('li[data-pm-identifier]');
    const list=root.querySelector('#completion_prompt_manager_list');
    if(!li||!list?.contains(li))return;
    const id=li.dataset.pmIdentifier;
    const domOrder=()=>[...list.querySelectorAll('li[data-pm-identifier]')].map(n=>({
      identifier:n.dataset.pmIdentifier,enabled:state(n.querySelector('.prompt-manager-toggle-action,.completion_prompt_manager_prompt_toggle,.prompt_manager_enable_cb'))
    })).filter(r=>r.enabled!==null);
    if(previewRoot){reconcile(id,!state(t),domOrder());return}
    const pm=doc.__jm120Manager?.();
    const managedOrder=pm?.getPromptOrderForCharacter?.(pm.activeCharacter);
    const current=managedOrder?.find(x=>x.identifier===id);
    const revAtClick=++revision;
    // Apply the complete action to the actual active character, in a single
    // render/save cycle. Never intercept inspect, edit, drag or unlinked entries.
    if(current && typeof current.enabled==='boolean' && typeof pm.render==='function' &&
       typeof pm.saveServiceSettings==='function' && t.matches('.prompt-manager-toggle-action') &&
       pm.containerElement?.contains(t) && !e.defaultPrevented){
      const on=!current.enabled;
      const plan=planRules(config.rows,managedOrder,id,on);
      const changes=new Map([...plan.enable.map(k=>[k,true]),...plan.disable.map(k=>[k,false])]);
      changes.delete(id);
      const affected=managedOrder.filter(x=>changes.has(x.identifier)&&x.enabled!==changes.get(x.identifier));
      if(affected.length){
        const counts=pm.tokenHandler?.getCounts?.();
        e.preventDefault();
        e.stopImmediatePropagation();
        for(const item of [current,...affected]){
          const k=item.identifier;
          item.enabled=item===current?on:changes.get(k);
          if(counts)counts[k]=null;
          showSwitch(findToggle(k),item.enabled);
        }
        pm.render();
        pm.saveServiceSettings();
        return;
      }
      return; // Only the original switch needs changing.
    }
    const order=liveOrder(), source=order?.find(x=>x.identifier===id);
    if(source&&typeof source.enabled==='boolean'){
      const before=source.enabled, preset=context()?.chatCompletionSettings?.preset_settings_openai;
      let applied=false;
      const finish=event=>{
        if(event&&event!==e)return;
        if(applied||dead||revision!==revAtClick||preset!==context()?.chatCompletionSettings?.preset_settings_openai)return;
        const latest=liveOrder();
        if(latest?.find(x=>x.identifier===id)?.enabled!==!before)return;
        applied=true;
        reconcile(id,!before,latest);
      };
      t.addEventListener('click',finish,{once:true});
      let attempt=0;
      const check=()=>{
        t.removeEventListener('click',finish);
        if(applied||dead||revision!==revAtClick)return;
        finish();
        if(!applied&&attempt++<24)doc.defaultView.setTimeout(check,40);
      };
      doc.defaultView.setTimeout(check,0);
      return;
    }
    // Older hosts without an exposed order: follow the observed native result.
    const before=state(t);
    if(before===null)return;
    const rev=++revision;
    const changed=async(k,v)=>{
      for(let i=0;i<100&&!dead&&revision===rev;i++){
        if(state(findToggle(k))===v)return true;
        await new Promise(done=>setTimeout(done,25));
      }
      return false;
    };
    (async()=>{
      if(!await changed(id,!before))return;
      const plan=planRules(config.rows,domOrder(),id,!before);
      for(const [targets,on] of [[plan.enable,true],[plan.disable,false]]){
        for(const k of targets){
          if(dead||revision!==rev)return;
          const btn=findToggle(k);
          if(!btn||state(btn)!==!on)continue;
          internalClick=true;
          try{btn.click()}finally{internalClick=false}
          if(!await changed(k,on))return;
        }
      }
    })().catch(err=>console.warn('[浮世录·校墨] 联动未完成',err));
  }
  const isCoarseTouch = () => !!(doc.defaultView?.matchMedia?.('(pointer: coarse)')?.matches || doc.defaultView?.innerWidth <= 768);
  const onTouchScrollGuard = (ev) => {
    if (dead || !isCoarseTouch()) return;
    const li = ev.target?.closest?.('#completion_prompt_manager_list li[data-pm-identifier]');
    if (!li) return;
    // Let vertical scrolling proceed normally unless user specifically touches a drag handle.
    if (ev.target?.closest?.('.drag-handle,.jm120-c-drag,.jm120-sep-fold,.jm120-g')) return;
    ev.stopPropagation();
  };
  const eventRoot=previewRoot||doc.defaultView;
  eventRoot.addEventListener('click',onToggleClick,true);
  if (!previewRoot) {
    eventRoot.addEventListener('touchstart', onTouchScrollGuard, { capture: true, passive: true });
    eventRoot.addEventListener('touchmove', onTouchScrollGuard, { capture: true, passive: true });
  }
  detachRules=()=>{
    eventRoot.removeEventListener('click',onToggleClick,true);
    if (!previewRoot) {
      eventRoot.removeEventListener('touchstart', onTouchScrollGuard, true);
      eventRoot.removeEventListener('touchmove', onTouchScrollGuard, true);
    }
  };
  draw();
  return dispose;
}

const marker = '// Fushilu.Jiaomo.PromptLook.v1\nconst jmLook = ';
const sections = {
  style: ['alias', 'icon', 'iconImg', 'bold', 'italic', 'glow', 'font', 'size', 'frame', 'orn', 'fg', 'bg', 'divider', 'bgAlpha', 'textAlpha', 'heading', 'hStyle', 'hAlign'],
  group: ['group', 'fold', 'tint', 'gBg', 'gStyle', 'gAlign', 'gHead'],
  hide: ['hidden'],
  notes: ['note'],
  quick: ['quick'],
  rules: ['mutex', 'sync', 'off', 'scene', 'fallback'],
};
const defaults = { style: true, group: true, hide: true, notes: true, quick: true, rules: true };
const asList = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? [v.trim()] : []);
function safeRow(raw) {
  const out = {};
  for (const k of Object.values(sections).flat()) {
    const v = raw?.[k];
    if (['fg', 'bg', 'tint', 'gBg'].includes(k)) {
      if (/^#[a-f0-9]{6}$/i.test(String(v))) out[k] = String(v);
    } else if (['bold', 'italic', 'glow', 'divider', 'fold', 'hidden', 'quick', 'heading'].includes(k)) {
      if (v === true) out[k] = true;
    } else if (k === 'bgAlpha' || k === 'textAlpha') {
      const num = Number(v);
      const minV = k === 'bgAlpha' ? 0 : 0.2;
      if (Number.isFinite(num) && num >= minV && num < 1) out[k] = Math.round(num * 100) / 100;
    } else if (k === 'iconImg') {
      if (typeof v === 'string' && /^data:image\/(png|webp|jpeg|gif|svg\+xml);base64,/i.test(v) && v.length <= 24000) out.iconImg = v;
    } else if (k === 'mutex' || k === 'sync') {
      const cleanG = [...new Set(asList(v).map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean))];
      if (cleanG.length === 1) out[k] = cleanG[0];
      else if (cleanG.length > 1) out[k] = cleanG;
    } else if (k === 'off' || k === 'scene') {
      if (Array.isArray(v)) {
        const cleanArr = [...new Set(v.map((x) => String(x || '').trim()).filter((x) => x && x !== raw?.id))];
        if (cleanArr.length) out[k] = cleanArr;
      }
    } else if (typeof v === 'string' && v.trim())
      out[k] = v.trim().slice(0, k === 'note' ? 240 : k === 'icon' ? 16 : 80);
  }
  if (!out.group) {
    delete out.fold;
    delete out.tint;
    delete out.gBg;
    delete out.gStyle;
    delete out.gAlign;
    delete out.gHead;
  }
  return out;
}
export function computeToggleRules(w, id, turnedOn) {
  return planSwitches(readLook(w).rows,w.data.prompt_order[w.g].order,id,turnedOn);
}
export function planSwitches(rows,ord,id,turnedOn) {
  const look={rows};
  const asList=v=>Array.isArray(v)?v:typeof v==='string'&&v.trim()?[v.trim()]:[];
  const items = new Map(look.rows.map((r) => [r.id, r]));
  const r = items.get(id);
  const enable = new Set();
  const disable = new Set();
  if(!turnedOn && r?.fallback && r.off?.includes(r.fallback) && ord.some(e=>e.identifier===r.fallback)
      && !ord.some(e=>e.identifier!==id && r.off.includes(e.identifier) && e.enabled)){
    const next=planSwitches(rows,ord,r.fallback,true);
    return {enable:[r.fallback,...next.enable],disable:next.disable.filter(x=>x!==id)};
  }
  const sceneMasters = look.rows.filter((x) => Array.isArray(x.scene) && x.scene.length > 0);
  if (r && Array.isArray(r.scene) && r.scene.length > 0) {
    if (turnedOn) {
      const keepSet = new Set([id, ...r.scene]);
      for (const sid of r.scene) if (sid !== id) enable.add(sid);

      for (const o of ord) {
        const oid = o?.identifier;
        if (!oid || keepSet.has(oid)) continue;
        const or = items.get(oid);
        if (or?.heading && !(Array.isArray(or.scene) && or.scene.length)) continue;
        disable.add(oid);
      }
    }
    return { enable: [...enable], disable: [...disable] };
  }
  if (!r && !sceneMasters.length) return { enable: [], disable: [] };
  const syncSet = new Set([id]);
  const q = [id];
  while (q.length) {
    const cur = items.get(q.shift());
    const sgs = asList(cur?.sync);
    if (!sgs.length) continue;
    for (const x of look.rows) {
      if (syncSet.has(x.id)) continue;
      if (asList(x.sync).some((g) => sgs.includes(g))) {
        syncSet.add(x.id);
        q.push(x.id);
      }
    }
  }
  const sameSync = [...syncSet].filter((x) => x !== id);
  for (const sid of sameSync) (turnedOn ? enable : disable).add(sid);
  if (turnedOn) {
    const activeIds = syncSet;
    for (const aid of activeIds) {
      const ar = items.get(aid);
      if (!ar) continue;
      const mgs = asList(ar.mutex);
      if (mgs.length) {
        for (const x of look.rows) {
          if (!activeIds.has(x.id) && asList(x.mutex).some((g) => mgs.includes(g))) disable.add(x.id);
        }
      }
      if (Array.isArray(ar.off)) {
        for (const oid of ar.off) {
          if (!activeIds.has(oid)) disable.add(oid);
        }
      }
    }
    const dq = [...disable];
    while (dq.length) {
      const dr = items.get(dq.shift());
      const dsgs = asList(dr?.sync);
      if (!dsgs.length) continue;
      for (const x of look.rows) {
        if (!activeIds.has(x.id) && !disable.has(x.id) && asList(x.sync).some((g) => dsgs.includes(g))) {
          disable.add(x.id);
          dq.push(x.id);
        }
      }
    }
  }
  for (const m of sceneMasters) {
    if (m.id === id) continue;
    const inScene = m.scene.includes(id);
    if ((turnedOn && !inScene) || (!turnedOn && inScene)) disable.add(m.id);
  }
  return { enable: [...enable], disable: [...disable] };
}
// 仅用于读取旧版预设中的校墨美化标记。
const legacyMarker = marker.replace('Fushilu.', 'Fushenglu.');
export function lookPrefix(content) {
  if (typeof content !== 'string') return '';
  for(const m of [marker,legacyMarker]){
    if(content.startsWith(m))return m;
    const cr=m.replace('\n','\r\n');
    if(content.startsWith(cr))return cr;
  }
  return '';
}
export function managed(data) {
  const arr = data.extensions?.tavern_helper?.scripts;
  if (!Array.isArray(arr)) return [];
  const result = [];
  function scan(list) {
    for (const s of list) {
      if (s?.type === 'folder' && Array.isArray(s.scripts)) scan(s.scripts);
      else if (s?.type === 'script' && typeof s.content === 'string' && lookPrefix(s.content))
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
    const value = JSON.parse(s.content.slice(lookPrefix(s.content).length).split('\n', 1)[0].trimEnd().replace(/;$/, ''));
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
  return { share, rows, tight: share.style && look.tight, float: share.quick && look.float, style: look.style || 'minimal', noteMode: look.noteMode || 'hide', noteAlign: look.noteAlign || '', rowLayout: look.rowLayout || (look.centerTitle ? 'center' : 'left'), centerTitle: (look.rowLayout || (look.centerTitle ? 'center' : 'left')) === 'center' || look.rowLayout === 'flipCenter', bgImg: share.style && look.bgImg ? look.bgImg : '', bgDim: typeof look.bgDim === 'number' ? look.bgDim : 0.45, bgAlpha: share.style && typeof look.bgAlpha === 'number' ? look.bgAlpha : 1, textAlpha: share.style && typeof look.textAlpha === 'number' ? look.textAlpha : 1, cleanIcons: look.cleanIcons !== false, btnStyle: look.btnStyle || 'soft' };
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
    noteMode: source?.noteMode || (source?.collapseNotes === false ? 'show' : 'hide'),
    noteAlign: source?.noteAlign || '',
    rowLayout: source?.rowLayout || (source?.centerTitle ? 'center' : 'left'),
    centerTitle: (source?.rowLayout || (source?.centerTitle ? 'center' : 'left')) === 'center' || source?.rowLayout === 'flipCenter',
    bgImg: typeof source?.bgImg === 'string' ? source.bgImg : '',
    bgDim: typeof source?.bgDim === 'number' ? source.bgDim : 0.45,
    bgAlpha: typeof source?.bgAlpha === 'number' ? Math.max(0, Math.min(1, source.bgAlpha)) : 1,
    textAlpha: typeof source?.textAlpha === 'number' ? Math.max(0.2, Math.min(1, source.textAlpha)) : 1,
    cleanIcons: source?.cleanIcons !== false,
    btnStyle: source?.btnStyle || 'soft',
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
    if (!conf.rows.length && !conf.tight && !conf.float && !conf.bgImg && !conf.centerTitle && (!conf.bgAlpha || conf.bgAlpha >= 1) && (!conf.textAlpha || conf.textAlpha >= 1) && (!conf.style || conf.style === 'minimal')) return writeLook(data,{...look,publish:false});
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
      name: '浮世录 · 条目美化',
      info: '仅当前预设生效。显示条目样式和公开说明，可在聊天框管理常用条目。无需安装校墨。',
      button: { enabled: false, buttons: [] },
      data: {},
      export_with: { button: true, data: true },
    };
    script.info='仅当前预设生效。显示条目样式和公开说明，可在聊天框管理常用条目。无需安装校墨。';
    script.content = marker + encoded + ';\n(' + mountLook.toString() + ')(jmLook, null, ' + planSwitches.toString() + ', ' + watchPresetDrawer43.toString() + ');';
    if (!old) helper.scripts.push(script);
  }
  return { ...look, scope:conf?.scope||look.scope, stamp: JSON.stringify(conf) };
}

export function designer(w, selection, { pop, esc, $, apply, applyAndSave, explanations=[], schemes=null, toast=()=>{}, download=null }) {
  const look = readLook(w);
  if(!w.appearance&&!carriesLook(w.data))look.publish=true;
  const rows = look.rows;
  const changedNames = new Map();
  const ids = new Set(selection.map((p) => p.identifier));
  if (!ids.size && rows.length) ids.add(rows[0].id);
  const names = new Map(w.data.prompts.map((p) => [p.identifier, p.name || p.identifier]));
  const enabled = new Map(w.data.prompt_order[w.g].order.map((e) => [e.identifier, e.enabled]));
  const flag = (k, t, v) => `<label><input type="checkbox" id="look-${k}" ${v ? 'checked' : ''}>${t}</label>`;
  const act = (k, t) => `<button type="button" data-look="${k}">${t}</button>`;
  const palette = [
    ['松青', '#4aa88c', '#4aa88c'],
    ['竹墨', '#6c9c86', '#547d6b'],
    ['黛蓝', '#688ec4', '#587db3'],
    ['天青', '#58adc2', '#4c99ad'],
    ['琥珀', '#d49a45', '#d49a45'],
    ['鎏金', '#d8b467', '#c9a252'],
    ['朱砂', '#cf5c56', '#c4504a'],
    ['胭脂', '#c7687c', '#b85a6f'],
    ['蔷薇', '#dd89a4', '#d17b96'],
    ['紫藤', '#a785d6', '#9a78c9'],
    ['暮灰', '#9aa3ad', '#858e99'],
    ['霜银', '#cad2db', '#b5bec9'],
  ];
  const iconGroups = [
    ['可爱', ['🐽', '🐾', '🐱', '🐰', '🐻', '🦊', '🐼', '🦋', '🍓', '🍑', '🍒', '🍡', '🎀', '🧸', '🫧', '🌙']],
    ['古风', ['🎋', '🏮', '🌸', '🪷', '🍁', '🪶', '📜', '⚔️', '🪭', '🍵', '🕯️', '🎐', '✦', '❖', '◈', '❀']],
    ['标记', ['✨', '💫', '🔥', '💎', '🔮', '🎭', '🎬', '✍️', '🧠', '🔒', '⚡', '❤️', '🖤', '🤍', '📌', '🏷️']],
  ];
  const rights = {
    style: '样式与别名',
    group: '分组折叠',
    hide: '隐藏',
    quick: '常用开关',
    rules: '互斥与联动',
  };
  pop(
    '条目美化',
    `<div class="look">
   <section class="lk-left">
   <div class="lk-head"><strong>已有条目</strong><small id="lk-count"></small></div>
   <input type="search" id="lk-search" placeholder="搜索名称、别名或分组" autocomplete="off">
   <div class="lk-tools">${act('all', '全选结果')}${act('invert', '反选')}${act('none', '清空')}${act('allHeadings', '选全部标题')}${act('swipe', '滑动多选')}${act('hidden', '只看隐藏')}${act('moveUp', '↑ 上移')}${act('moveDown', '↓ 下移')}</div>
   <div id="lk-rows" tabindex="0" aria-label="条目列表"></div><div class="lk-help">按住右侧 ⋮⋮ 可上下拖动排序，或选中后点「↑ 上移 / ↓ 下移」；勾选区拖/滑连选。<br>隐藏和折叠保留原有启用状态。</div>
   </section>
   <section class="lk-mid"><div class="lk-head"><strong>酒馆列表预览</strong><div class="lk-mid-acts"><button type="button" data-look="swapLayout" title="在「预览居中」与「左选+中改紧挨」之间切换">⇄ 紧挨编辑</button><select id="lk-mode"><option value="me">设计预览</option><option value="them">接收者视角</option></select></div></div>
   <div id="lk-rule-log" class="lk-rule-log">点预览条目直接选中编辑（Ctrl/Shift多选），点右侧开关 ● / ○ 实测互斥联动</div>
   <div class="lk-frame"><div id="lk-preview"></div></div>
   <div class="lk-help" id="lk-hint"></div></section>
   <section class="lk-right">
   <div class="lk-rtabs" role="tablist" aria-label="美化配置分区">
     <button type="button" data-rtab="global" class="on" role="tab">① 整体风格</button>
     <button type="button" data-rtab="entry" role="tab">② 条目外观</button>
     <button type="button" data-rtab="cat" role="tab">③ 标题与归类</button>
     <button type="button" data-rtab="rules" role="tab">④ 开关与联动</button>
   </div>
   <div class="lk-rp" data-rp="global">
     <div class="lk-line jm-scheme-box">
       <div class="lk-box-head"><b>我的美化方案</b><small id="lk-scheme-count">自定义保存</small></div>
       <div class="jm-scheme-row">
         <input id="lk-scheme-name" placeholder="给当前美化起个名（如：古风悬空蓝）" maxlength="48">
         <button type="button" data-look="saveScheme" class="soft">保存当前</button>
       </div>
       <div class="jm-scheme-row">
         <select id="lk-scheme-pick" aria-label="选择已保存的美化方案"></select>
         <button type="button" data-look="applyScheme">套用</button>
         <button type="button" data-look="updateScheme" title="用当前条目美化覆盖更新所选方案">更新所选</button>
         <button type="button" data-look="delScheme" class="jm-btn-danger">删除</button>
       </div>
       <div class="jm-st-mini-acts">
         <button type="button" data-look="exportScheme" title="把所选自定义方案导出为 .json 备份或分享">导出方案 .json</button>
         <button type="button" data-look="importScheme" title="从 .json 文件导入一套美化方案">导入方案 .json</button>
       </div>
     </div>
     <div class="lk-line"><b>基础风格</b><div class="lk-styles">${[['minimal','极简'],['float','悬空画卷'],['ink','水墨'],['gilt','暗金'],['glass','玻璃'],['wash','淡彩'],['neon','霓虹']].map(([k,t]) => `<button type="button" data-look-style="${k}" class="${(look.style||'minimal')===k?'on':''}">${t}</button>`).join('')}</div></div>
     <div class="lk-line"><b>排版与按钮</b>
       <div class="lk-sublabel">标题与开关位置</div>
       <div class="lk-styles">${[['left','左标·右开'],['center','中标·右开'],['flip','左开·右标'],['flipCenter','左开·中标']].map(([k,t]) => `<button type="button" data-look-layout="${k}" class="${(look.rowLayout||(look.centerTitle?'center':'left'))===k?'on':''}">${t}</button>`).join('')}</div>
       <div class="lk-sublabel">两侧按钮样式</div>
       <div class="lk-styles">${[['soft','柔和微光'],['pill','圆润胶囊'],['crystal','琉璃晶点'],['ink','水墨素雅'],['minimal','极简隐形']].map(([k,t]) => `<button type="button" data-look-btn="${k}" class="${(look.btnStyle||'soft')===k?'on':''}">${t}</button>`).join('')}</div>
       <div class="lk-checks">${flag('tight', '紧凑行距', look.tight)}${flag('cleanIcons', '精简两侧图标', look.cleanIcons !== false)}</div>
     </div>
     <div class="lk-line"><b>透明度与标注</b>
       <label class="lk-range"><span>底色透明度</span><input type="range" id="look-bgAlpha" min="0" max="100" value="${Math.round((look.bgAlpha ?? 1) * 100)}"><small id="look-bgAlphaVal">${Math.round((look.bgAlpha ?? 1) * 100)}%</small></label>
       <label class="lk-range"><span>文字透明度</span><input type="range" id="look-textAlpha" min="20" max="100" value="${Math.round((look.textAlpha ?? 1) * 100)}"><small id="look-textAlphaVal">${Math.round((look.textAlpha ?? 1) * 100)}%</small></label>
       <div class="lk-pair">
         <select id="look-noteMode" aria-label="标注显示方式">
           <option value="hide" ${(look.noteMode||'hide')==='hide'?'selected':''}>标注：默认隐藏（悬停展开）</option>
           <option value="one" ${look.noteMode==='one'?'selected':''}>标注：单行略览</option>
           <option value="show" ${look.noteMode==='show'?'selected':''}>标注：始终展开</option>
         </select>
         <select id="look-noteAlign" aria-label="标注对齐">
           <option value="" ${!look.noteAlign?'selected':''}>标注对齐：随标题</option>
           <option value="center" ${look.noteAlign==='center'?'selected':''}>标注：居中</option>
           <option value="left" ${look.noteAlign==='left'?'selected':''}>标注：靠左</option>
           <option value="right" ${look.noteAlign==='right'?'selected':''}>标注：靠右</option>
         </select>
       </div>
     </div>
     <details class="lk-fold lk-bg-fold" ${look.bgImg ? 'open' : ''}><summary><span>整张列表背景图</span><small>${look.bgImg ? '已设置' : '可选'} ▾</small></summary>
       <div class="lk-fold-body">
         <div class="lk-upload-row">
           <button type="button" data-look="uploadBg" class="soft">＋ 上传背景大图</button>
           <button type="button" data-look="clearBg">清除背景图</button>
         </div>
         <input type="url" id="look-bgUrl" placeholder="或直接粘贴图片链接（https://...，不占预设体积）" value="${esc(look.bgImg?.startsWith('http') ? look.bgImg : '')}">
         <label class="lk-range"><span>遮罩暗度</span><input type="range" id="look-bgDim" min="0" max="85" value="${Math.round((look.bgDim ?? 0.45) * 100)}"><small id="look-bgDimVal">${Math.round((look.bgDim ?? 0.45) * 100)}%</small></label>
       </div>
     </details>
     <details class="lk-fold lk-bg-fold"><summary><span>随预设发布范围</span><small>${look.publish ? '随预设分享' : '仅本机预览'} ▾</small></summary>
       <div class="lk-fold-body">
         <div class="lk-share-in">${flag('publish', '随预设保存到酒馆', look.publish)}
           <div id="lk-options" class="lk-checks">${Object.entries(rights)
             .map(([k, t]) => flag('share-' + k, t, look.share[k]))
             .join('')}</div>
           <div id="lk-publish-info" class="lk-help"></div>
         </div>
       </div>
     </details>
   </div>
   <div class="lk-rp" data-rp="entry" hidden>
     <div class="lk-head"><strong id="lk-name"></strong>${act('reset', '清除所选样式')}</div>
     <div class="lk-scope-bar">
       <button type="button" data-look="allNormal" title="一键勾选全部普通条目（不含标题条与隐藏项）">选全部普通条目</button>
       <button type="button" data-look="hideXmlTags" title="把 <char>、</logic> 这类尖括号标记条目一键设为隐藏">一键隐藏 &lt;标签&gt;</button>
     </div>
     <div id="lk-edit"></div>
   </div>
   <div class="lk-rp" data-rp="cat" hidden>
     <div class="lk-box" id="lk-hc"></div>
     <div class="lk-box">
       <div class="lk-box-head"><b>归类分组（按标题折叠与装帧）</b><small id="lk-gc-count">未建立</small></div>
       <div id="lk-gc"></div>
     </div>
   </div>
   <div class="lk-rp" data-rp="rules" hidden>
     <details class="lk-fold lk-bg-fold" data-gfold="rulesCenter" open><summary><span>开关联动与互斥</span><small id="lk-rc-count">点击配置 ▾</small></summary>
       <div class="lk-fold-body" id="lk-rc"></div>
     </details>
     <details class="lk-fold lk-bg-fold" data-gfold="quickList" open><summary><span>聊天框常用开关</span><small id="lk-quick-count">0 条 ▾</small></summary>
       <div class="lk-fold-body">
         <div class="lk-checks">${flag('float', '在酒馆聊天框旁显示常用开关', look.float)}</div>
         <div class="lk-off-chips" id="lk-quick-chips"></div>
         <div class="lk-pick-box">
           <div class="lk-pick-bar">
             <b>直接勾选常用条目</b>
             <input type="search" id="qk-search" placeholder="搜索条目名称/别名…" autocomplete="off">
             <button type="button" data-qk-import="1" title="把左侧已勾选的条目一键加入常用开关">带入左侧(${ids.size})</button>
           </div>
           <div class="lk-pick-list" id="qk-list"></div>
         </div>
         <div class="lk-help" id="quickHint"></div>
       </div>
     </details>
   </div>
   </section>
 </div>`,
    async () => {
      look.rows = rows.map((r) => ({ id: r.id, ...safeRow(r) }));
      if (orderChanged) look.newOrder = rows.map((r) => r.id);
      if (applyAndSave) return await applyAndSave(look,changedNames);
      apply(look);
    },
    applyAndSave ? '应用并保存到酒馆' : '应用到草稿',
    true,
  );
  $('.modal').classList.add('look-dialog');
  const footerBar = $('.modal .bar.end');
  if (footerBar) {
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'jm-btn-danger jm-footer-reset';
    resetBtn.textContent = '一键还原酒馆默认';
    resetBtn.title = '清空本预设的全部条目美化、别名、归类与开关，恢复酒馆原生列表（不改条目正文）';
    let resetTimer = null;
    resetBtn.onclick = async () => {
      if (resetBtn.dataset.ack !== '1') {
        resetBtn.dataset.ack = '1';
        resetBtn.classList.add('jm-btn-danger-ack');
        resetBtn.textContent = '确认还原酒馆默认？（再次点击）';
        toast('再次点击将清空所有条目美化、别名、归类与开关设置，恢复酒馆原生列表（不改条目正文）', 6000);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          resetBtn.dataset.ack = '';
          resetBtn.classList.remove('jm-btn-danger-ack');
          resetBtn.textContent = '一键还原酒馆默认';
        }, 6000);
        return;
      }
      clearTimeout(resetTimer);
      const cleanLook = {
        share: { ...defaults },
        publish: false,
        scope: look.scope,
        tight: false,
        float: false,
        style: 'minimal',
        noteMode: 'hide',
        noteAlign: '',
        rowLayout: 'left',
        centerTitle: false,
        bgImg: '',
        bgDim: 0.45,
        bgAlpha: 1,
        textAlpha: 1,
        cleanIcons: true,
        btnStyle: 'soft',
        rows: rows.map((r) => ({ id: r.id })),
      };
      if (applyAndSave) { if (await applyAndSave(cleanLook) === false) return; }
      else apply(cleanLook);
      toast('已一键还原为酒馆默认列表');
      $('.modal [data-act="dismiss"]')?.click();
    };
    footerBar.prepend(resetBtn);
  }
  if (applyAndSave) {
    const subBtn = $('.modal [data-act="submit"]');
    if (subBtn) {
      const draftBtn = document.createElement('button');
      draftBtn.type = 'button';
      draftBtn.textContent = '仅存草稿';
      draftBtn.title = '只保存到校墨草稿并在当前酒馆实时预览，不立即覆盖预设文件';
      draftBtn.onclick = () => {
        look.rows = rows.map((r) => ({ id: r.id, ...safeRow(r) }));
        if (orderChanged) look.newOrder = rows.map((r) => r.id);
        apply(look);
        $('.modal [data-act="dismiss"]')?.click();
      };
      subBtn.before(draftBtn);
    }
  }
  function renderLookSchemes(selectId = '') {
    const sel = $('#lk-scheme-pick');
    const cnt = $('#lk-scheme-count');
    if (!sel) return;
    const list = schemes?.list?.() || [];
    if (cnt) cnt.textContent = list.length ? `已存 ${list.length} 套` : '尚未保存';
    sel.innerHTML = list.length
      ? list.map((x) => `<option value="${esc(x.id)}" ${selectId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')
      : '<option value="">暂无已存方案</option>';
  }
  function syncGlobalControls() {
    for (const b of $('.look').querySelectorAll('[data-look-style]')) b.classList.toggle('on', b.dataset.lookStyle === (look.style || 'minimal'));
    const curLayout = look.rowLayout || (look.centerTitle ? 'center' : 'left');
    for (const b of $('.look').querySelectorAll('[data-look-layout]')) b.classList.toggle('on', b.dataset.lookLayout === curLayout);
    for (const b of $('.look').querySelectorAll('[data-look-btn]')) b.classList.toggle('on', b.dataset.lookBtn === (look.btnStyle || 'soft'));
    if ($('#look-tight')) $('#look-tight').checked = !!look.tight;
    if ($('#look-cleanIcons')) $('#look-cleanIcons').checked = look.cleanIcons !== false;
    if ($('#look-float')) $('#look-float').checked = !!look.float;
    if ($('#look-publish')) $('#look-publish').checked = !!look.publish;
    for (const k of Object.keys(defaults)) {
      if ($('#look-share-' + k)) $('#look-share-' + k).checked = !!look.share[k];
    }
    const bgA = Math.round((look.bgAlpha ?? 1) * 100);
    if ($('#look-bgAlpha')) $('#look-bgAlpha').value = bgA;
    if ($('#look-bgAlphaVal')) $('#look-bgAlphaVal').textContent = bgA + '%';
    const txtA = Math.round((look.textAlpha ?? 1) * 100);
    if ($('#look-textAlpha')) $('#look-textAlpha').value = txtA;
    if ($('#look-textAlphaVal')) $('#look-textAlphaVal').textContent = txtA + '%';
    const dim = Math.round((look.bgDim ?? 0.45) * 100);
    if ($('#look-bgDim')) $('#look-bgDim').value = dim;
    if ($('#look-bgDimVal')) $('#look-bgDimVal').textContent = dim + '%';
    if ($('#look-bgUrl')) $('#look-bgUrl').value = look.bgImg?.startsWith('http') ? look.bgImg : '';
    if ($('#look-noteMode')) $('#look-noteMode').value = look.noteMode || 'hide';
    if ($('#look-noteAlign')) $('#look-noteAlign').value = look.noteAlign || '';
  }
  function snapshotLookScheme() {
    const savedRows = rows
      .map((r) => {
        const clean = safeRow(r);
        if (!Object.keys(clean).length) return null;
        return { id: r.id, origName: names.get(r.id) || '', ...clean };
      })
      .filter(Boolean);
    return {
      share: { ...look.share },
      publish: !!look.publish,
      tight: !!look.tight,
      float: !!look.float,
      style: look.style || 'minimal',
      noteMode: look.noteMode || 'hide',
      noteAlign: look.noteAlign || '',
      rowLayout: look.rowLayout || (look.centerTitle ? 'center' : 'left'),
      centerTitle: !!look.centerTitle,
      bgImg: look.bgImg || '',
      bgDim: typeof look.bgDim === 'number' ? look.bgDim : 0.45,
      bgAlpha: typeof look.bgAlpha === 'number' ? look.bgAlpha : 1,
      textAlpha: typeof look.textAlpha === 'number' ? look.textAlpha : 1,
      cleanIcons: look.cleanIcons !== false,
      btnStyle: look.btnStyle || 'soft',
      rows: savedRows,
    };
  }
  function applyLookSchemeData(d) {
    if (!d || typeof d !== 'object') return;
    look.share = { ...defaults, ...(d.share || {}) };
    look.publish = d.publish !== undefined ? !!d.publish : true;
    look.tight = !!d.tight;
    look.float = !!d.float;
    look.style = d.style || 'minimal';
    look.noteMode = d.noteMode || 'hide';
    look.noteAlign = d.noteAlign || '';
    look.rowLayout = d.rowLayout || (d.centerTitle ? 'center' : 'left');
    look.centerTitle = look.rowLayout === 'center' || look.rowLayout === 'flipCenter';
    look.bgImg = typeof d.bgImg === 'string' ? d.bgImg : '';
    look.bgDim = typeof d.bgDim === 'number' ? d.bgDim : 0.45;
    look.bgAlpha = typeof d.bgAlpha === 'number' ? d.bgAlpha : 1;
    look.textAlpha = typeof d.textAlpha === 'number' ? d.textAlpha : 1;
    look.cleanIcons = d.cleanIcons !== false;
    look.btnStyle = d.btnStyle || 'soft';
    const byId = new Map();
    const byName = new Map();
    for (const sr of Array.isArray(d.rows) ? d.rows : []) {
      if (sr?.id) byId.set(sr.id, sr);
      if (sr?.origName && !byName.has(sr.origName)) byName.set(sr.origName, sr);
    }
    for (const r of rows) {
      for (const k of Object.keys(r)) if (k !== 'id') delete r[k];
      const hit = byId.get(r.id) || byName.get(names.get(r.id) || '');
      if (hit) Object.assign(r, safeRow(hit));
    }
    syncGlobalControls();
    refresh();
  }
  renderLookSchemes();
  let orderChanged = false,
    hiddenOnly = false,
    swipeMode = false,
    anchorId = '',
    focusId = '',
    dispose,
    filtered = [];
  const openFolds = new Set();
  let rightTab = 'global';
  let qkSearch = '';
  function setRightTab(t) {
    rightTab = t;
    for (const b of $('.look').querySelectorAll('[data-rtab]')) b.classList.toggle('on', b.dataset.rtab === t);
    for (const p of $('.look').querySelectorAll('[data-rp]')) p.hidden = p.dataset.rp !== t;
  }
  function renderQuickPicker() {
    const listEl = $('#qk-list');
    if (!listEl) return;
    const matched = rows.filter((r) => !r.hidden && matchRow(r, qkSearch));
    listEl.innerHTML = matched.length
      ? matched
          .map((r) => {
            const on = !!r.quick;
            return `<label class="lk-pick-row ${on ? 'on' : ''}" data-qk-id="${esc(r.id)}"><input type="checkbox" ${on ? 'checked' : ''}><span>${esc(rowLabel(r.id))}</span></label>`;
          })
          .join('')
      : '<div class="lk-help">没有匹配的条目</div>';
  }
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
          `<li data-pm-identifier="${esc(r.id)}"><span class="jm120-left-ico" aria-hidden="true">✦</span><span data-pm-name="${esc(names.get(r.id))}"><span data-jm-preview-name title="${esc(names.get(r.id))}">${esc(names.get(r.id))}</span></span><span class="prompt_manager_prompt_controls"><span class="fa-ellipsis" aria-hidden="true">···</span><span class="prompt-manager-edit-action fa-pencil" aria-hidden="true">✎</span><span class="prompt-manager-toggle-action ${enabled.get(r.id) ? 'fa-toggle-on' : 'fa-toggle-off'}">${enabled.get(r.id) ? '●' : '○'}</span></span><span class="prompt_manager_prompt_tokens" aria-hidden="true">${enabled.get(r.id) ? '120' : '-'}</span></li>`,
      )
      .join('');
    target.append(list);
    if (conf) dispose = mountLook({
      ...conf,
      scope: "preview",
      onRuleTrigger: ({ id, turnedOn, synced, disabled }) => {
        const log = $('#lk-rule-log');
        if (!log) return;
        const nm = (x) => names.get(x) || x;
        for(const row of list.querySelectorAll('li[data-pm-identifier]')){
          const toggle=row.querySelector('.prompt-manager-toggle-action');
          if(toggle)enabled.set(row.dataset.pmIdentifier,toggle.classList.contains('fa-toggle-on'));
        }
        const parts = [];
        for(const state of [true,false]){
          const affected=synced.filter(k=>enabled.get(k)===state);
          if(affected.length)parts.push((state?'联动开启：':'联动关闭：')+affected.map(nm).join('、'));
        }
        if (disabled.length) parts.push('自动关闭：' + disabled.map(nm).join('、'));
        log.textContent = parts.length
          ? '⚡ ' + (turnedOn ? '开启' : '关闭') + '「' + nm(id) + '」→ ' + parts.join('；')
          : (turnedOn ? '已开启' : '已关闭') + '「' + nm(id) + '」（未触发其他联动或互斥）';
        log.classList.toggle('hit', parts.length > 0);
      },
    }, target);
    for (const li of list.querySelectorAll('li[data-pm-identifier]')) {
      if (ids.has(li.dataset.pmIdentifier)) li.classList.add('jm120-sel');
    }
    target.scrollTop = top;
    if (!mock.length) list.textContent = '当前顺序组没有条目';
    $('#lk-hint').textContent =
      (conf ? '这里预览酒馆效果。聊天框旁的常用开关可切换条目，预览不改启用状态。' : '本次发布将使用原生列表。') +
      ' 仅展示当前顺序组，未加入顺序的条目不显示。';
    const quick=rows.filter(r=>r.quick&&!r.hidden);
    const qc = $('#lk-quick-count');
    if (qc) qc.textContent = (quick.length ? '已加 ' + quick.length + ' 条' : '未添加') + ' ▾';
    const qchips = $('#lk-quick-chips');
    if (qchips) {
      qchips.innerHTML = quick.map(r => `<button type="button" class="lk-gchip" data-unpin="${esc(r.id)}" title="移出常用开关">${esc(r.alias||names.get(r.id))} ×</button>`).join('');
    }
    $('#quickHint').textContent = quick.length
      ? '点上方芯片上的 × 可快速移出；在酒馆聊天框旁也能点「管理常用条目」增减。'
      : '勾选左侧条目后点「加入常用开关」，即可在聊天输入框旁一键开关（样式与列表完全同步）。';
    $('#lk-options').hidden = !look.publish;
    $('#lk-publish-info').textContent = look.publish
      ? '仅勾选的美化随预设分享。使用说明单独携带。接收者需允许酒馆助手运行预设脚本。'
      : '仅本机预览，不会改变酒馆显示。' + (carriesLook(w.data) ? '应用后移除发布的美化，公开使用说明仍随预设分享。' : '');
  }
  function scrollBox(box, el, center = false, smooth = false) {
    if (!box || !el) return;
    const br = box.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    let top = box.scrollTop;
    if (center) {
      top += (er.top - br.top) - (box.clientHeight - er.height) / 2;
    } else if (er.top < br.top) {
      top += er.top - br.top - 6;
    } else if (er.bottom > br.bottom) {
      top += er.bottom - br.bottom + 6;
    } else {
      return;
    }
    box.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  }
  function scrollPreviewTo(targetId) {
    if (!targetId) return;
    const prev = $('#lk-preview');
    if (!prev) return;
    for (const li of prev.querySelectorAll('li[data-pm-identifier]')) {
      li.classList.toggle('jm120-sel', ids.has(li.dataset.pmIdentifier));
    }
    const li = [...prev.querySelectorAll('li[data-pm-identifier]')].find((el) => el.dataset.pmIdentifier === targetId);
    if (!li) return;
    scrollBox(prev, li, true, true);
    li.classList.remove('jm120-flash');
    void li.offsetWidth;
    li.classList.add('jm120-flash');
    setTimeout(() => li.classList.remove('jm120-flash'), 800);
  }
  function left() {
    const query = $('#lk-search').value.trim().toLowerCase();
    filtered = rows.filter(
      (r) =>
        (!hiddenOnly || r.hidden) &&
        [names.get(r.id), r.alias, r.group, ...asList(r.mutex), ...asList(r.sync)].some((v) => v?.toLowerCase().includes(query)),
    );
    $('#lk-count').textContent = '已选 ' + ids.size + ' / ' + rows.length;
    const rowsEl = $('#lk-rows');
    rowsEl.classList.toggle('swipe-mode', swipeMode);
    rowsEl.innerHTML =
      filtered
        .map((r) => {
          const ms = asList(r.mutex);
          const ss = asList(r.sync);
          const isHd = !!r.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(r.id) || '').trim());
          const hTag = isHd ? '<small class="lk-tag-h" title="标题条">标</small>' : '';
          const mTag = ms.length ? '<small class="lk-tag-m" title="互斥组：' + esc(ms.join('、')) + '">斥:' + esc(ms[0]) + (ms.length > 1 ? '+' + (ms.length - 1) : '') + '</small>' : '';
          const sTag = ss.length ? '<small class="lk-tag-s" title="联动组：' + esc(ss.join('、')) + '">联:' + esc(ss[0]) + (ss.length > 1 ? '+' + (ss.length - 1) : '') + '</small>' : '';
          return `<div class="lk-item ${ids.has(r.id) ? 'active' : ''} ${focusId === r.id ? 'focused' : ''}" data-lid="${esc(r.id)}"><label class="lk-check-zone"><input type="checkbox" aria-label="选择 ${esc(names.get(r.id))}" ${ids.has(r.id) ? 'checked' : ''}></label><button type="button" title="${esc(names.get(r.id))}">${esc(names.get(r.id))}</button>${hTag}${mTag}${sTag}${r.off?.length ? '<small class="lk-tag-o">关' + r.off.length + '</small>' : ''}${r.hidden ? '<small>隐藏</small>' : !enabled.has(r.id) ? '<small>未用</small>' : ''}<span class="lk-drag" draggable="true" title="按住上下拖动调整顺序" aria-label="拖动排序">⋮⋮</span></div>`;
        })
        .join('') || '<small>没有匹配条目</small>';
  }
  const BRUSH_KEYS = ['fg', 'bg', 'bold', 'italic', 'glow', 'font', 'size', 'frame', 'orn', 'divider', 'bgAlpha', 'textAlpha', 'heading', 'hStyle', 'hAlign'];
  const hasVisualStyle = (row) => !!row && BRUSH_KEYS.some((k) => row[k] !== undefined && row[k] !== '' && row[k] !== false);
  const applyVisualStyle = (srcRow, targets) => {
    for (const t of targets) {
      for (const k of BRUSH_KEYS) {
        const v = srcRow[k];
        if (v !== undefined && v !== '' && v !== false) t[k] = v;
        else delete t[k];
      }
    }
  };
  let styleBrush = null;
  let brushMsg = '';
  function form() {
    const set = picked(),
      r = set[0];
    $('#lk-name').textContent =
      set.length > 1 ? '批量设置 · ' + set.length + ' 项' : r ? names.get(r.id) : '尚未选择条目';
    $('[data-look="reset"]').disabled = !r;
    const area = $('#lk-edit');
    if (!r) {
      area.textContent = '在左侧勾选条目可修改样式、分组与名字；开关联动与互斥可在下方统一配置。';
      return;
    }
    const mixed = (k) => set.some((x) => x[k] !== r[k]);
    const text = (k, t, n = 80) =>
      `<input data-prop="${k}" maxlength="${n}" aria-label="${t}" placeholder="${mixed(k) ? '多种' + t : t}" value="${esc(mixed(k) ? '' : r[k])}" ${k === 'group' ? 'list="lk-groups"' : k === 'mutex' ? 'list="lk-mutexes"' : k === 'sync' ? 'list="lk-syncs"' : ''}>`;
    const check = (k, t) =>
      `<label><input type="checkbox" data-prop="${k}" ${r[k] ? 'checked' : ''}>${t}</label>`;
    const color = (k, t, f) =>
      `<label class="lk-color"><input type="color" aria-label="${t}" data-prop="${k}" value="${esc(mixed(k) ? f : r[k] || f)}">${t}<button type="button" data-clear="${k}" title="恢复默认${t}">${mixed(k) ? '混合' : r[k] ? '×' : '默认'}</button></label>`;
    const curFont = mixed('font') ? '' : (r.font || '');
    const curSize = mixed('size') ? '' : (r.size || '');
    const curFrame = mixed('frame') ? '' : (r.frame || '');
    const curOrn = mixed('orn') ? '' : (r.orn || '');
    const isHeadingSel = set.some((x) => x.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(x.id) || '').trim()));
    const hasTypo = set.some((x) => x.font || x.size || x.frame || x.orn || x.italic || x.glow || x.divider);
    const styledRows = rows.filter((x) => hasVisualStyle(x) && !(set.length === 1 && x.id === r.id));
    const preferHeading = isHeadingSel;
    const sortedStyled = [...styledRows].sort((a, b) => {
      const aMatch = (!!a.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(a.id) || '').trim())) === preferHeading ? 0 : 1;
      const bMatch = (!!b.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(b.id) || '').trim())) === preferHeading ? 0 : 1;
      return aMatch - bMatch;
    });
    const defaultSrcId = (styleBrush && rows.some((x) => x.id === styleBrush.id) && !(set.length === 1 && styleBrush.id === r.id))
      ? styleBrush.id
      : (sortedStyled[0]?.id || '');
    const unstyledNormalCount = rows.filter((x) => !x.hidden && !x.heading && !/^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(x.id) || '').trim()) && !hasVisualStyle(x)).length;
    const brushHtml = `<div class="lk-box lk-brush-box">
      <div class="lk-box-head"><b>格式刷 · 一键同化样式</b><small>${esc(brushMsg || (styleBrush ? '已吸取「' + styleBrush.name + '」' : '直接照搬已有条目的配色/字形/边框'))}</small></div>
      ${sortedStyled.length ? `<div class="lk-brush-row">
        <select id="lk-clone-src" aria-label="选择要照搬样式的条目">${sortedStyled.map((x) => {
          const isH = !!x.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(x.id) || '').trim());
          return `<option value="${esc(x.id)}" ${x.id === defaultSrcId ? 'selected' : ''}>${isH ? '[标] ' : ''}${esc(rowLabel(x.id))}</option>`;
        }).join('')}</select>
        <button type="button" data-look="cloneToSel" class="soft" title="把所选参考条目的配色、字形、边框一键套给当前选中条目（不改原名与图标）">一键同化</button>
      </div>` : '<small class="lk-brush-empty">先美化任意一条后，即可在这里一键同化其他条目</small>'}
      <div class="lk-brush-acts">
        ${set.length === 1 ? '<button type="button" data-look="pickBrush" title="吸取当前条目的外观样式">吸取当前样式</button>' : ''}
        ${styleBrush ? `<button type="button" data-look="applyBrush" class="soft" title="把「${esc(styleBrush.name)}」的样式刷给当前选中的 ${set.length} 条">刷给所选 (${set.length})</button>` : ''}
        ${sortedStyled.length && unstyledNormalCount > 0 ? `<button type="button" data-look="cloneToUnstyled" title="把上方参考条目的样式套给全部还没美化的普通条目，不动已美化条目">同化全部未美化 (${unstyledNormalCount})</button>` : ''}
      </div>
    </div>`;
    area.innerHTML = brushHtml + `<div class="lk-box">
     <div class="lk-box-head"><b>名称与图标</b><small>${set.length === 1 ? '回车可确认改原名' : '批量设置图标'}</small></div>
     <div class="lk-pair">${text('icon', '图标', 16)}${set.length === 1 ? text('alias', '修改显示名字（仅酒馆显示）') : '<small>单选条目可改显示名字</small>'}</div>
     ${set.length === 1 ? `<div class="lk-rename-row"><input id="lk-realname" value="${esc(names.get(r.id) || '')}" placeholder="条目原名"><button type="button" data-look="applyRealName" title="直接修改预设中的条目正式名称">改原名</button></div>` : ''}
     <details class="lk-fold lk-subfold" data-fold="icons" ${openFolds.has('icons') ? 'open' : ''}><summary><span>可爱图标与自制贴图</span><small>${set.some((x) => x.iconImg) ? '已上传贴图' : set.some((x) => x.icon) ? esc(r.icon || '已设') : '48个 + 自制'} ▾</small></summary>
       <div class="lk-fold-body">
         <div class="lk-upload-row">
           <button type="button" data-look="uploadIcon" class="soft">＋ 上传自制小图标</button>
           ${set.some((x) => x.iconImg) ? `<img class="lk-ico-prev" src="${esc(r.iconImg || set.find((x) => x.iconImg)?.iconImg || '')}" alt=""><button type="button" data-clear="iconImg">清除贴图</button>` : '<small>支持 PNG/JPG/WebP/SVG，自动压成迷你图标</small>'}
         </div>
         ${iconGroups.map(([gname, arr]) => `<div class="lk-ico-group"><small>${gname}</small><div class="lk-icons">${arr.map((ic) => `<button type="button" data-qicon="${esc(ic)}" title="使用图标 ${ic}">${ic}</button>`).join('')}</div></div>`).join('')}
         <div class="lk-upload-row"><button type="button" data-clear="icon">清空文字图标</button></div>
       </div>
     </details>
   </div>
   <div class="lk-box">
     <div class="lk-box-head"><b>基础状态</b>${isHeadingSel ? '<button type="button" class="lk-jump-btn" data-rtab="cat">去调标题样式与归类 →</button>' : '<small>设为标题后可到「③ 标题与归类」统一编排</small>'}</div>
     <div class="lk-checks">${check('bold', '加粗')}${check('heading', '设为标题条')}${check('hidden', '在酒馆隐藏')}</div>
   </div>
   <div class="lk-box">
     <div class="lk-box-head"><b>配色</b><small>文字与底色</small></div>
     <div class="lk-pair">${color('fg', '文字', '#4aa88c')}${color('bg', '底色', '#4aa88c')}</div>
     <details class="lk-fold lk-subfold" data-fold="palette" ${openFolds.has('palette') ? 'open' : ''}><summary><span>精选配色</span><small>12 色 ▾</small></summary>
       <div class="lk-fold-body"><div class="lk-palette">${palette.map(([name, fg, bg], i) => `<button type="button" data-palette="${i}" style="background:${bg}26;border-color:${fg}70"><span style="background:${fg}"></span>${name}</button>`).join('')}</div></div>
     </details>
   </div>
   <details class="lk-fold" data-fold="typo" ${openFolds.has('typo') ? 'open' : ''}><summary><span>字形、边框与饰纹</span><small>${hasTypo ? '已设' : '字体/字号/边框/饰纹'} ▾</small></summary>
     <div class="lk-fold-body">
       <div class="lk-pair">
         <select data-prop="font" aria-label="字体风格">
           <option value="" ${curFont === '' ? 'selected' : ''}>字体：默认</option>
           <option value="serif" ${curFont === 'serif' ? 'selected' : ''}>宋体 · 书卷</option>
           <option value="kai" ${curFont === 'kai' ? 'selected' : ''}>楷体 · 古风</option>
           <option value="sans" ${curFont === 'sans' ? 'selected' : ''}>黑体 · 现代</option>
           <option value="mono" ${curFont === 'mono' ? 'selected' : ''}>等宽 · 极客</option>
         </select>
         <select data-prop="size" aria-label="字号大小">
           <option value="" ${curSize === '' ? 'selected' : ''}>字号：默认</option>
           <option value="sm" ${curSize === 'sm' ? 'selected' : ''}>偏小 (0.88x)</option>
           <option value="lg" ${curSize === 'lg' ? 'selected' : ''}>偏大 (1.08x)</option>
           <option value="xl" ${curSize === 'xl' ? 'selected' : ''}>醒目 (1.16x)</option>
         </select>
       </div>
       <div class="lk-pair">
         <select data-prop="frame" aria-label="花式边框">
           <option value="" ${curFrame === '' ? 'selected' : ''}>边框：默认</option>
           <option value="double" ${curFrame === 'double' ? 'selected' : ''}>双线卷轴</option>
           <option value="dashed" ${curFrame === 'dashed' ? 'selected' : ''}>虚线手账</option>
           <option value="pill" ${curFrame === 'pill' ? 'selected' : ''}>圆角胶囊</option>
           <option value="corner" ${curFrame === 'corner' ? 'selected' : ''}>角花书签</option>
           <option value="ribbon" ${curFrame === 'ribbon' ? 'selected' : ''}>丝带徽章</option>
         </select>
         <select data-prop="orn" aria-label="两侧饰纹">
           <option value="" ${curOrn === '' ? 'selected' : ''}>饰纹：无</option>
           <option value="star" ${curOrn === 'star' ? 'selected' : ''}>✦ 星芒 ✦</option>
           <option value="flower" ${curOrn === 'flower' ? 'selected' : ''}>❀ 花朵 ❀</option>
           <option value="moon" ${curOrn === 'moon' ? 'selected' : ''}>☾ 星月 ☽</option>
           <option value="quote" ${curOrn === 'quote' ? 'selected' : ''}>「 书名 」</option>
           <option value="dquote" ${curOrn === 'dquote' ? 'selected' : ''}>『 双括 』</option>
           <option value="bracket" ${curOrn === 'bracket' ? 'selected' : ''}>〔 卷括 〕</option>
           <option value="dot" ${curOrn === 'dot' ? 'selected' : ''}>· 素点 ·</option>
         </select>
       </div>
       <div class="lk-checks">${check('italic', '斜体')}${check('glow', '微光字')}${check('divider', '上分隔线')}</div>
     </div>
   </details>
   <div class="lk-help">透明度请在「① 整体风格」统一调节；使用说明请在正文前点「加批注」添加。</div>`;
    for (const det of area.querySelectorAll('details[data-fold]')) {
      det.addEventListener('toggle', () => {
        if (det.open) openFolds.add(det.dataset.fold);
        else openFolds.delete(det.dataset.fold);
      });
    }
    for (const el of area.querySelectorAll('[type=checkbox]')) el.indeterminate = mixed(el.dataset.prop);
  }
  let gcHead = '';
  let gcSearch = '';
  let gcStyle = 'indent';
  let gcFold = false;
  let gcTint = '';
  const gcSel = new Set();
  const isHeadingEntry = (r) => !!r.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(r.id) || '').trim());
  const cleanHeadName = (id) => (rowLabel(id).replace(/^[—\-=─━_\s]+|[—\-=─━_\s]+$/g, '').trim() || rowLabel(id)).slice(0, 40);
  const gStyleLabels = {
    plain: ['素雅无框', '保持条目原样，仅点击标题收起/展开'],
    indent: ['墨韵缩进', '叠加在原样式之上：轻缩进 + 左侧细竖线，层次分明'],
    paper: ['宣纸微匣', '叠加在原样式之上：柔和半透明卡匣包住整组'],
    gilt: ['鎏金卷边', '叠加在原样式之上：左侧柔光卷边，适配深色/古风'],
    float: ['星尘轻浮', '叠加在原样式之上：轻盈内收与柔和留白'],
  };
  function renderHeadingCenter() {
    const host = $('#lk-hc');
    if (!host) return;
    const headings = rows.filter((r) => !r.hidden && isHeadingEntry(r));
    const sample = headings[0] || {};
    const curHS = sample.hStyle || '';
    const curHA = sample.hAlign || '';
    const orderRows = rows.filter((r) => enabled.has(r.id) && !r.hidden);
    const firstPicked = [...ids].find((id) => enabled.has(id)) || '';
    const posOpts = [
      `<option value="__top">插入到：列表最顶部</option>`,
      ...orderRows.map((r) => `<option value="${esc(r.id)}" ${firstPicked === r.id ? 'selected' : ''}>在「${esc(rowLabel(r.id))}」之前</option>`),
      `<option value="__bottom">插入到：列表最底部</option>`,
    ].join('');
    host.innerHTML =
      `<div class="lk-box-head"><b>标题条管理与统一样式</b><small>共 ${headings.length} 个标题条</small></div>` +
      `<div class="lk-hc-create">
         <div class="lk-gbuilder-row">
           <input id="hc-new-name" placeholder="临时新建标题条名称（如：以下为文风选项）" maxlength="60">
           <button type="button" data-look="createHeading" class="soft">＋ 新建标题</button>
         </div>
         <select id="hc-new-pos" aria-label="新标题插入位置">${posOpts}</select>
       </div>` +
      (headings.length
        ? `<div class="lk-pair">
             <select id="hc-style" aria-label="标题样式">
               <option value="" ${curHS === '' ? 'selected' : ''}>样式：细线横幅</option>
               <option value="orn" ${curHS === 'orn' ? 'selected' : ''}>古风星纹 ✦</option>
               <option value="pill" ${curHS === 'pill' ? 'selected' : ''}>圆角徽章</option>
               <option value="ribbon" ${curHS === 'ribbon' ? 'selected' : ''}>丝带眉标</option>
               <option value="underline" ${curHS === 'underline' ? 'selected' : ''}>底线书签</option>
             </select>
             <select id="hc-align" aria-label="标题排列">
               <option value="" ${curHA === '' ? 'selected' : ''}>排列：居中</option>
               <option value="left" ${curHA === 'left' ? 'selected' : ''}>靠左对齐</option>
               <option value="right" ${curHA === 'right' ? 'selected' : ''}>靠右对齐</option>
             </select>
           </div>
           <div class="lk-upload-row">
             <button type="button" data-look="applyAllHeadingStyle" class="soft" title="将上方样式与排列一键套用到所有标题条">应用到全部标题条</button>
             <button type="button" data-look="selectHeadingsForLook" title="选中全部标题条并跳到「② 条目外观」统一改文字色、底色与字形">选中全部标题条去改色/字形</button>
           </div>`
        : `<div class="lk-help">可直接用上方「＋ 新建标题」插入新标题条，或在左侧选中已有分割线到「② 条目外观」勾选「设为标题条」。</div>`);
  }
  function loadGroupStyleByHead(hid) {
    const sample = rows.find((x) => x.gHead === hid);
    if (!sample) {
      gcStyle = 'indent';
      gcFold = false;
      gcTint = '';
      return;
    }
    gcStyle = gStyleLabels[sample.gStyle] ? sample.gStyle : 'indent';
    gcFold = !!sample.fold;
    gcTint = sample.tint || '';
  }
  function renderGcList() {
    const listEl = $('#gc-list');
    if (!listEl) return;
    const matched = rows.filter((r) => !isHeadingEntry(r) && !r.hidden && matchRow(r, gcSearch));
    listEl.innerHTML = matched.length
      ? matched
          .map((r) => {
            const on = gcSel.has(r.id);
            const gb = r.group ? `<small class="lk-tag-g">${esc(r.group)}</small>` : '';
            return `<label class="lk-pick-row ${on ? 'on' : ''}" data-gc-id="${esc(r.id)}"><input type="checkbox" ${on ? 'checked' : ''}><span>${esc(rowLabel(r.id))}</span>${gb}</label>`;
          })
          .join('')
      : '<div class="lk-help">没有匹配的非标题条目</div>';
  }
  function renderGcChips() {
    const chipsEl = $('#gc-chips');
    if (!chipsEl) return;
    chipsEl.innerHTML = gcSel.size
      ? [...gcSel]
          .map((id) => `<button type="button" class="lk-gchip" data-gc-unpick="${esc(id)}" title="取消勾选">${esc(rowLabel(id))} ×</button>`)
          .join('')
      : '<small class="lk-pick-empty">暂未勾选非标题条目（可点「一键勾标题下方」或在下方搜索多选）</small>';
    updateGcSubmit();
  }
  function updateGcSubmit() {
    const btnEl = $('#gc-submit');
    if (!btnEl) return;
    if (!gcHead) {
      btnEl.disabled = true;
      btnEl.textContent = '请先下拉选定一个标题条';
      return;
    }
    const nm = cleanHeadName(gcHead);
    const hasMembers = rows.some((r) => r.gHead === gcHead);
    if (gcSel.size) {
      btnEl.disabled = false;
      btnEl.textContent = `归入标题「${nm}」（已选 ${gcSel.size} 条）`;
    } else if (hasMembers) {
      btnEl.disabled = false;
      btnEl.textContent = `更新「${nm}」的装帧与初始折叠状态`;
    } else {
      btnEl.disabled = true;
      btnEl.textContent = `请勾选要归入「${nm}」的非标题条目`;
    }
  }
  function renderGroupsCenter() {
    renderHeadingCenter();
    const host = $('#lk-gc');
    if (!host) return;
    const headingRows = rows.filter((r) => !r.hidden && isHeadingEntry(r));
    if (gcHead && !headingRows.some((h) => h.id === gcHead)) gcHead = '';
    if (!gcHead && headingRows.length) {
      gcHead = headingRows[0].id;
      loadGroupStyleByHead(gcHead);
    }
    const groupMap = new Map();
    for (const r of rows) {
      if (r.group && !isHeadingEntry(r)) {
        const key = r.gHead || ('__legacy:' + r.group);
        const rec = groupMap.get(key) || { key, gHead: r.gHead || '', name: r.group, list: [] };
        rec.list.push(r);
        groupMap.set(key, rec);
      }
    }
    const cnt = $('#lk-gc-count');
    if (cnt) cnt.textContent = groupMap.size ? '已归类 ' + groupMap.size + ' 组' : '未建立';
    if (!headingRows.length) {
      host.innerHTML = '<div class="lk-help">归类分组基于已有标题条建立，点击标题即可持久收缩或展开同属性条目。请先在上方建立至少一个标题条。</div>';
      return;
    }
    const styleBtns = Object.entries(gStyleLabels)
      .map(([k, [t, tip]]) => `<button type="button" data-gc-style="${k}" class="${gcStyle === k ? 'on' : ''}" title="${esc(tip)}">${t}</button>`)
      .join('');
    const builderHtml =
      `<div class="lk-help">纯视觉整理与折叠，与互斥/联动无关。点击标题条即可收缩或展开，状态会持久记住直到再次点击。</div>` +
      `<div class="lk-gbuilder-row">
         <select id="gc-head-select" aria-label="选择作为归类分组头的标题条">
           ${headingRows.map((h) => `<option value="${esc(h.id)}" ${gcHead === h.id ? 'selected' : ''}>标题：${esc(cleanHeadName(h.id))}</option>`).join('')}
         </select>
         <button type="button" data-gc-under="${esc(gcHead)}" class="soft" title="自动勾选此标题条下方到下一个标题条之间的全部非标题条目">一键勾标题下方</button>
       </div>` +
      `<div class="lk-pick-box">
         <div class="lk-pick-bar">
           <b>选择要归入的非标题条目</b>
           <input type="search" id="gc-search" placeholder="搜索非标题条目…" value="${esc(gcSearch)}" autocomplete="off">
           <button type="button" data-gc-import="1" title="将左侧已勾选的非标题条目带入">带入左侧(${ids.size})</button>
           <button type="button" data-gc-clear="1">清空</button>
         </div>
         <div class="lk-off-chips" id="gc-chips"></div>
         <div class="lk-pick-list" id="gc-list"></div>
       </div>` +
      `<div class="lk-sublabel">归类装帧美化（叠加在原条目美化之上，保留原字体/配色/饰纹）</div>
       <div class="lk-styles">${styleBtns}</div>
       <div class="lk-pair">
         <label class="lk-check"><input type="checkbox" id="gc-fold" ${gcFold ? 'checked' : ''}><span>初始默认收起</span></label>
         <label class="lk-color"><input type="color" id="gc-tint" value="${gcTint || '#529d85'}"><span>装帧色</span><button type="button" data-gc-clrcolor="tint">${gcTint ? '×' : '随标题'}</button></label>
       </div>
       <div class="lk-rc-submit-row"><button type="button" id="gc-submit" data-look="gcApply" class="soft"></button></div>`;

    const cards = [...groupMap.values()]
      .map((rec) => {
        const sample = rec.list[0] || {};
        const stInfo = gStyleLabels[sample.gStyle] || gStyleLabels.plain;
        const meta = `${rec.list.length} 条 · ${stInfo[0]}${sample.fold ? ' · 初始收起' : ''}`;
        return (
          `<div class="lk-gcard"><div class="lk-gcard-head"><span class="lk-tag-g">归类</span><b>${esc(rec.name)}</b><small>${esc(meta)}</small><i></i>` +
          (rec.gHead ? `<button type="button" data-gc-edit-head="${esc(rec.gHead)}" title="切换上方到此标题继续增减成员或改装帧">编辑</button>` : '') +
          `<button type="button" data-gc-sel="${esc(rec.name)}" title="在左侧勾选组内全部成员">选中</button>` +
          `<button type="button" data-gc-del="${esc(rec.name)}" title="解散此归类分组（保留条目本身）">解散</button></div>` +
          `<div class="lk-off-chips">${rec.list.map((r) => `<button type="button" class="lk-gchip" data-gc-rem="${esc(r.id)}" title="移出此归类">${esc(rowLabel(r.id))} ×</button>`).join('')}</div></div>`
        );
      })
      .join('');

    const summaryBar = groupMap.size
      ? `<div class="lk-rc-summary"><b>已建立的归类分组</b><small>共 ${groupMap.size} 组（在中间预览或酒馆点标题条即可收缩/展开）</small></div>`
      : '';

    host.innerHTML = `<div class="lk-gbuilder">${builderHtml}</div>` + summaryBar + cards;
    renderGcChips();
    renderGcList();
  }

  let rbMode = 'mutex';
  let rbSceneMaster = '';
  let rbGroupName = '';
  const rbSelA = new Set();
  const rbSelB = new Set();
  let rbSearchA = '';
  let rbSearchB = '';
  let rbMutual = true;

  const setListProp = (r, k, arr) => {
    const clean = [...new Set(arr.map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean))];
    if (!clean.length) delete r[k];
    else if (clean.length === 1) r[k] = clean[0];
    else r[k] = clean;
  };
  const addGroupToRow = (r, k, gname) => setListProp(r, k, [...asList(r[k]), gname]);
  const removeGroupFromRow = (r, k, gname) => setListProp(r, k, asList(r[k]).filter((x) => x !== gname));
  const rowLabel = (id) => {
    const r = rows.find((x) => x.id === id);
    return r?.alias || names.get(id) || id;
  };
  const matchRow = (r, q) => {
    if (!q) return true;
    const s = q.trim().toLowerCase();
    return [names.get(r.id), r.alias, r.group, ...asList(r.mutex), ...asList(r.sync)].some((v) => v?.toLowerCase().includes(s));
  };

  function renderPickerList(side) {
    const q = side === 'a' ? rbSearchA : rbSearchB;
    const sel = side === 'a' ? rbSelA : rbSelB;
    const listEl = $('#rb-list-' + side);
    if (!listEl) return;
    const matched = rows.filter((r) => matchRow(r, q));
    listEl.innerHTML = matched.length
      ? matched
          .map((r) => {
            const on = sel.has(r.id);
            const ms = asList(r.mutex);
            const ss = asList(r.sync);
            const badges =
              (ms.length ? `<small class="lk-tag-m">斥:${esc(ms.join('/'))}</small>` : '') +
              (ss.length ? `<small class="lk-tag-s">联:${esc(ss.join('/'))}</small>` : '');
            return `<label class="lk-pick-row ${on ? 'on' : ''}" data-rb-side="${side}" data-rb-id="${esc(r.id)}"><input type="checkbox" ${on ? 'checked' : ''}><span>${esc(rowLabel(r.id))}</span>${badges}</label>`;
          })
          .join('')
      : '<div class="lk-help">没有匹配的条目</div>';
  }

  function renderPickerChips(side) {
    const sel = side === 'a' ? rbSelA : rbSelB;
    const chipsEl = $('#rb-chips-' + side);
    if (!chipsEl) return;
    chipsEl.innerHTML = sel.size
      ? [...sel]
          .map((id) => `<button type="button" class="lk-gchip" data-rb-unpick="${side}:${esc(id)}" title="取消勾选">${esc(rowLabel(id))} ×</button>`)
          .join('')
      : '<small class="lk-pick-empty">暂未勾选条目（可在下方搜索多选，或点「带入左侧已选」）</small>';
    updateRbSubmit();
  }

  function updateRbSubmit() {
    const btnEl = $('#rb-submit');
    if (!btnEl) return;
    if (rbMode === 'pair') {
      const a = rbSelA.size, b = rbSelB.size;
      btnEl.disabled = !a || !b;
      btnEl.classList.remove('lk-need-name');
      btnEl.textContent = rbMutual
        ? `应用双向互相（${a} ⇄ ${b}）`
        : `应用定向关闭（${a} → ${b}）`;
    } else if (rbMode === 'scene') {
      const mId = rbSceneMaster || $('#rb-scene-master')?.value || '';
      const cnt = [...rbSelA].filter((x) => x !== mId).length;
      btnEl.disabled = !mId || !cnt;
      btnEl.classList.remove('lk-need-name');
      btnEl.textContent = mId
        ? `保存一键方案「${rowLabel(mId)}」（含 ${cnt} 条）`
        : `请先选择总开关条目（已选 ${cnt} 条）`;
    } else {
      const nm = rbGroupName.trim();
      const label = rbMode === 'mutex' ? '互斥组' : '联动组';
      btnEl.disabled = !rbSelA.size;
      btnEl.classList.toggle('lk-need-name', !nm && rbSelA.size > 0);
      btnEl.textContent = !nm && rbSelA.size > 0
        ? `请先在上方填写${label}名再加入（已选 ${rbSelA.size} 条）`
        : `加入${label}${nm ? '「' + nm + '」' : ''}（已选 ${rbSelA.size} 条）`;
    }
  }

  function renderRulesCenter() {
    const host = $('#lk-rc');
    if (!host) return;
    const mutexMap = new Map();
    const syncMap = new Map();
    const offMap = new Map();
    const idxMap = new Map(rows.map((r, i) => [r.id, i]));
    for (const r of rows) {
      for (const mg of asList(r.mutex)) (mutexMap.get(mg) || mutexMap.set(mg, []).get(mg)).push(r);
      for (const sg of asList(r.sync)) (syncMap.get(sg) || syncMap.set(sg, []).get(sg)).push(r);
      if (r.off?.length) offMap.set(r.id, new Set(r.off));
    }
    const mutualBySrc = new Map();
    const oneWayBySrc = new Map();
    for (const [u, set] of offMap.entries()) {
      for (const v of set) {
        const isMutual = offMap.get(v)?.has(u);
        if (isMutual) {
          if ((idxMap.get(u) ?? 0) < (idxMap.get(v) ?? 0)) {
            (mutualBySrc.get(u) || mutualBySrc.set(u, []).get(u)).push(v);
          }
        } else {
          (oneWayBySrc.get(u) || oneWayBySrc.set(u, []).get(u)).push(v);
        }
      }
    }
    const sceneRows = rows.filter((r) => Array.isArray(r.scene) && r.scene.length > 0);
    const totalCards = mutexMap.size + syncMap.size + mutualBySrc.size + oneWayBySrc.size + sceneRows.length;
    const cnt = $('#lk-rc-count');
    if (cnt) cnt.textContent = (totalCards ? totalCards + ' 组规则' : '点击配置') + ' ▾';

    const existingNames = rbMode === 'mutex' ? [...mutexMap.keys()] : rbMode === 'sync' ? [...syncMap.keys()] : [];
    const pickerBox = (side, title) =>
      `<div class="lk-pick-box">
        <div class="lk-pick-bar">
          <b>${title}</b>
          <input type="search" id="rb-search-${side}" placeholder="搜索条目名称/别名/分组…" value="${esc(side === 'a' ? rbSearchA : rbSearchB)}" autocomplete="off">
          <button type="button" data-rb-import="${side}" title="将左侧已勾选的条目直接带入">带入左侧(${ids.size})</button>
          ${rbMode === 'scene' && side === 'a' ? '<button type="button" data-rb-import-enabled="a" title="一键带入当前预设里所有已开启的条目">带入已开启</button>' : ''}
          <button type="button" data-rb-clear="${side}">清空</button>
        </div>
        <div class="lk-off-chips" id="rb-chips-${side}"></div>
        <div class="lk-pick-list" id="rb-list-${side}"></div>
      </div>`;

    const builderHtml =
      (() => {
        if (rbMode === 'scene' && (!rbSceneMaster || !rows.some((x) => x.id === rbSceneMaster))) {
          const singleSel = ids.size === 1 ? [...ids][0] : '';
          rbSceneMaster = singleSel || sceneRows[0]?.id || rows.find((x) => /默认|开关|方案/.test(rowLabel(x.id)))?.id || rows[0]?.id || '';
        }
        return `<div class="lk-rc-tabs">
        <button type="button" data-rb-mode="mutex" class="${rbMode === 'mutex' ? 'on' : ''}">互斥组（单选）</button>
        <button type="button" data-rb-mode="sync" class="${rbMode === 'sync' ? 'on' : ''}">联动组（同开同关）</button>
        <button type="button" data-rb-mode="pair" class="${rbMode === 'pair' ? 'on' : ''}">1配多 / 双向互相</button>
        <button type="button" data-rb-mode="scene" class="${rbMode === 'scene' ? 'on' : ''}">一键方案（总开关）</button>
      </div>` +
      (rbMode === 'pair'
        ? `${pickerBox('a', 'A 侧（开启这些条目时）')}
           <label class="lk-mutual-toggle"><input type="checkbox" id="rb-mutual" ${rbMutual ? 'checked' : ''}><span>⇄ 双向互相（开 A 关 B，开 B 也自动关 A）</span></label>
           ${pickerBox('b', rbMutual ? 'B 侧（与 A 侧互相关闭）' : 'B 侧（被自动关闭的条目）')}`
        : rbMode === 'scene'
        ? `<div class="lk-scene-row">
             <label for="rb-scene-master">总开关条目</label>
             <select id="rb-scene-master">${rows.map((x) => `<option value="${esc(x.id)}" ${x.id === rbSceneMaster ? 'selected' : ''}>${esc(rowLabel(x.id))}</option>`).join('')}</select>
           </div>
           <div class="lk-help">开启总开关时：下方所选条目全部开启，其余未选条目自动关闭。之后再开其他条目或关掉其中某条时，仅总开关自动熄灭，不影响其他条目与互斥组。</div>
           ${pickerBox('a', '选择开启总开关时要保持开启的条目')}`
        : '');
      })() + (rbMode === 'pair' || rbMode === 'scene' ? '' : `<div class="lk-gbuilder-row">
             <input id="rb-gname" placeholder="${rbMode === 'mutex' ? '输入或点选互斥组名（支持同一条目属于多个组）' : '输入或点选联动组名（支持同一条目属于多个组）'}" maxlength="40" value="${esc(rbGroupName)}">
           </div>
           ${existingNames.length ? `<div class="lk-off-chips lk-existing-groups"><small>已有组：</small>${existingNames.map((n) => `<button type="button" class="lk-gchip ${rbGroupName === n ? 'on' : ''}" data-rb-usegroup="${esc(n)}">${esc(n)} (${(rbMode === 'mutex' ? mutexMap : syncMap).get(n).length})</button>`).join('')}</div>` : ''}
           ${pickerBox('a', rbMode === 'mutex' ? '选择要加入此互斥组的条目（可多选）' : '选择要加入此联动组的条目（可多选）')}`) +
      `<div class="lk-rc-submit-row"><button type="button" id="rb-submit" data-look="rbApply" class="soft"></button></div>`;

    const groupCards = (map, kind, titlePrefix, tagCls) =>
      [...map.entries()]
        .map(
          ([gname, list]) =>
            `<div class="lk-gcard"><div class="lk-gcard-head"><span class="${tagCls}">${titlePrefix}</span><b>${esc(gname)}</b><small>${list.length} 条</small><i></i><button type="button" data-rc-add="${kind}:${esc(gname)}" title="在上方继续往本组加条目">＋加人</button><button type="button" data-rc-sel="${kind}:${esc(gname)}" title="在左侧勾选本组全部条目">选中</button><button type="button" data-rc-delgrp="${kind}:${esc(gname)}" title="删除整个组">删整组</button></div>` +
            `<div class="lk-off-chips">${list.map((r) => `<button type="button" class="lk-gchip" data-rc-rem="${kind}::${esc(gname)}::${esc(r.id)}" title="仅从此组移除">${esc(rowLabel(r.id))} ×</button>`).join('')}</div></div>`,
        )
        .join('');

    const mutualCards = [...mutualBySrc.entries()]
      .map(
        ([u, vs]) =>
          `<div class="lk-gcard"><div class="lk-gcard-head"><span class="lk-tag-m">双向互相</span><b>${esc(rowLabel(u))} ⇄</b><i></i><button type="button" data-rc-addpair="1::${esc(u)}" title="继续为该条目添加更多双向互相对象">＋继续加</button><button type="button" data-rc-selids="${esc([u, ...vs].join(','))}">选中</button><button type="button" data-rc-delmut="${esc(u)}::${esc(vs.join(','))}">删整条</button></div>` +
          `<div class="lk-off-chips">${vs.map((v) => `<button type="button" class="lk-off-chip" data-rc-unmut="${esc(u)}::${esc(v)}" title="解除双向互相">${esc(rowLabel(v))} ×</button>`).join('')}</div></div>`,
      )
      .join('');

    const oneWayCards = [...oneWayBySrc.entries()]
      .map(
        ([u, vs]) =>
          `<div class="lk-gcard"><div class="lk-gcard-head"><span class="lk-tag-o">定向关闭</span><b>开「${esc(rowLabel(u))}」时关闭</b><i></i><button type="button" data-rc-addpair="0::${esc(u)}" title="继续为该条目添加更多自动关闭对象">＋继续加</button><button type="button" data-rc-selids="${esc([u, ...vs].join(','))}">选中</button><button type="button" data-rc-deloff="${esc(u)}::${esc(vs.join(','))}">删整条</button></div>` +
          `<div class="lk-off-chips">${vs.map((v) => `<button type="button" class="lk-off-chip" data-rc-unoff="${esc(u)}::${esc(v)}" title="移除此条关闭规则">${esc(rowLabel(v))} ×</button>`).join('')}</div></div>`,
      )
      .join('');

    const sceneCards = sceneRows
      .map(
        (r) =>
          `<div class="lk-gcard"><div class="lk-gcard-head"><span class="lk-tag-sc">一键方案</span><b>${esc(rowLabel(r.id))}</b><small>含 ${r.scene.length} 条</small><i></i><button type="button" data-rc-editscene="${esc(r.id)}" title="在上方编辑此方案包含的条目">编辑</button><button type="button" data-rc-selids="${esc([r.id, ...r.scene].join(','))}">选中</button><button type="button" data-rc-delscene="${esc(r.id)}" title="删除此一键方案">删方案</button></div>` +
          `<div class="lk-off-chips lk-scene-chips">${r.scene.map((sid) => `<button type="button" class="lk-gchip" data-rc-remscene="${esc(r.id)}::${esc(sid)}" title="从此方案移除">${esc(rowLabel(sid))} ×</button>`).join('')}</div></div>`,
      )
      .join('');

    const summaryBar = totalCards
      ? `<div class="lk-rc-summary"><b>已配置的规则</b><small>一键方案 ${sceneRows.length} · 互斥组 ${mutexMap.size} · 联动组 ${syncMap.size} · 互相/关闭 ${mutualBySrc.size + oneWayBySrc.size}</small></div>`
      : '<div class="lk-help">还没有规则。在上方搜索并多选条目即可创建一键方案、互斥组、联动组或 1 配多 / 双向互相规则。</div>';

    host.innerHTML =
      `<div class="lk-gbuilder">${builderHtml}</div>` +
      summaryBar +
      sceneCards +
      groupCards(mutexMap, 'mutex', '互斥', 'lk-tag-m') +
      groupCards(syncMap, 'sync', '联动', 'lk-tag-s') +
      mutualCards +
      oneWayCards;

    renderPickerChips('a');
    renderPickerList('a');
    if (rbMode === 'pair') {
      renderPickerChips('b');
      renderPickerList('b');
    }
    updateRbSubmit();
  }

  function refresh() {
    left();
    form();
    renderGroupsCenter();
    renderRulesCenter();
    renderQuickPicker();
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
        const srcG = found || set[0];
        for (const gk of ['fold', 'tint', 'gBg', 'gStyle', 'gAlign']) {
          if (srcG[gk] !== undefined && srcG[gk] !== '') r[gk] = srcG[gk];
          else delete r[gk];
        }
      } else if (k === 'group' && !v) {
        for (const gk of ['fold', 'tint', 'gBg', 'gStyle', 'gAlign']) delete r[gk];
      }
      r[k] = v;
    }
    if (['fold', 'tint', 'gBg', 'gStyle', 'gAlign'].includes(k)) {
      const groups = new Set(set.map((r) => r.group).filter(Boolean));
      for (const r of rows) if (groups.has(r.group)) r[k] = v;
    }
    left();
    preview();
  }
  const rowsEl = $('#lk-rows');
  function syncRowVisuals() {
    $('#lk-count').textContent = '已选 ' + ids.size + ' / ' + rows.length;
    for (const b of $('.look').querySelectorAll('[data-rb-import],[data-gc-import],[data-qk-import]')) b.textContent = '带入左侧(' + ids.size + ')';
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
    scrollPreviewTo(id);
    rowsEl.focus({ preventScroll: true });
  };
  $('#lk-preview').addEventListener('click', (e) => {
    if (e.target.closest('.prompt-manager-toggle-action,.jm120-pop,.jm120-g,.jm120-sep-fold')) return;
    const li = e.target.closest('li[data-pm-identifier]');
    if (!li) return;
    const id = li.dataset.pmIdentifier;
    if (e.shiftKey && anchorId && filtered.some((r) => r.id === anchorId)) {
      applyRange(anchorId, id, true);
      focusId = id;
    } else if (e.ctrlKey || e.metaKey) {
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
    if (rightTab === 'global') setRightTab('entry');
    for (const el of $('#lk-preview').querySelectorAll('li[data-pm-identifier]')) {
      el.classList.toggle('jm120-sel', ids.has(el.dataset.pmIdentifier));
    }
    scrollBox(rowsEl, rowsEl.querySelector(`[data-lid="${CSS.escape(id)}"]`));
  });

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
      scrollBox(rowsEl, rowsEl.querySelector(`[data-lid="${CSS.escape(nextId)}"]`));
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
    const rtab = e.target.closest('[data-rtab]');
    if (rtab) {
      setRightTab(rtab.dataset.rtab);
      return;
    }
    if (e.target.closest('[data-qk-import]')) {
      let added = false;
      for (const r of rows) {
        if (ids.has(r.id) && !r.hidden) { r.quick = true; added = true; }
      }
      if (added) { look.float = true; const cb = $('#look-float'); if (cb) cb.checked = true; }
      refresh();
      return;
    }
    const qicon = e.target.closest('[data-qicon]');
    if (qicon) {
      for (const r of picked()) {
        delete r.iconImg;
        r.icon = qicon.dataset.qicon;
      }
      refresh();
      return;
    }
    const gcUnderBtn = e.target.closest('[data-gc-under]');
    if (gcUnderBtn) {
      const hid = gcUnderBtn.dataset.gcUnder;
      const start = rows.findIndex((x) => x.id === hid);
      if (start >= 0) {
        for (let i = start + 1; i < rows.length; i++) {
          const x = rows[i];
          if (isHeadingEntry(x)) break;
          if (!x.hidden) gcSel.add(x.id);
        }
        renderGcChips();
        renderGcList();
      }
      return;
    }
    const gcStyleBtn = e.target.closest('[data-gc-style]');
    if (gcStyleBtn) {
      gcStyle = gcStyleBtn.dataset.gcStyle;
      for (const b of $('#lk-gc').querySelectorAll('[data-gc-style]')) b.classList.toggle('on', b === gcStyleBtn);
      return;
    }
    const gcClrCol = e.target.closest('[data-gc-clrcolor]');
    if (gcClrCol) {
      gcTint = '';
      renderGroupsCenter();
      return;
    }
    if (e.target.closest('[data-gc-import]')) {
      for (const id of ids) {
        const rr = rows.find((x) => x.id === id);
        if (rr && !rr.hidden && !isHeadingEntry(rr)) gcSel.add(id);
      }
      renderGcChips();
      renderGcList();
      return;
    }
    if (e.target.closest('[data-gc-clear]')) {
      gcSel.clear();
      renderGcChips();
      renderGcList();
      return;
    }
    const gcUnpick = e.target.closest('[data-gc-unpick]');
    if (gcUnpick) {
      gcSel.delete(gcUnpick.dataset.gcUnpick);
      renderGcChips();
      renderGcList();
      return;
    }
    const gcEditHead = e.target.closest('[data-gc-edit-head]');
    if (gcEditHead) {
      gcHead = gcEditHead.dataset.gcEditHead;
      loadGroupStyleByHead(gcHead);
      renderGroupsCenter();
      const selEl = $('#gc-head-select');
      scrollBox(selEl?.closest('.look section'), selEl, false, true);
      return;
    }
    const gcSelBtn = e.target.closest('[data-gc-sel]');
    if (gcSelBtn) {
      const gn = gcSelBtn.dataset.gcSel;
      ids.clear();
      for (const r of rows) if (r.group === gn) ids.add(r.id);
      refresh();
      scrollPreviewTo([...ids][0]);
      return;
    }
    const gcDel = e.target.closest('[data-gc-del]');
    if (gcDel) {
      const gn = gcDel.dataset.gcDel;
      for (const r of rows) {
        if (r.group === gn) {
          for (const gk of ['group', 'fold', 'tint', 'gBg', 'gStyle', 'gAlign', 'gHead']) delete r[gk];
        }
      }
      refresh();
      return;
    }
    const gcRem = e.target.closest('[data-gc-rem]');
    if (gcRem) {
      const r = rows.find((x) => x.id === gcRem.dataset.gcRem);
      if (r) {
        for (const gk of ['group', 'fold', 'tint', 'gBg', 'gStyle', 'gAlign', 'gHead']) delete r[gk];
        refresh();
      }
      return;
    }
    const modeBtn = e.target.closest('[data-rb-mode]');
    if (modeBtn) {
      rbMode = modeBtn.dataset.rbMode;
      renderRulesCenter();
      return;
    }
    const useGrp = e.target.closest('[data-rb-usegroup]');
    if (useGrp) {
      rbGroupName = useGrp.dataset.rbUsegroup;
      const inp = $('#rb-gname');
      if (inp) inp.value = rbGroupName;
      for (const b of $('#lk-rc').querySelectorAll('[data-rb-usegroup]')) b.classList.toggle('on', b.dataset.rbUsegroup === rbGroupName);
      updateRbSubmit();
      return;
    }
    const impEnBtn = e.target.closest('[data-rb-import-enabled]');
    if (impEnBtn) {
      const side = impEnBtn.dataset.rbImportEnabled;
      const sel = side === 'a' ? rbSelA : rbSelB;
      const mId = rbSceneMaster || $('#rb-scene-master')?.value || '';
      for (const r of rows) {
        if (r.id === mId) continue;
        if (enabled.get(r.id) && !isHeadingEntry(r)) sel.add(r.id);
      }
      renderPickerChips(side);
      renderPickerList(side);
      return;
    }
    const rcEditScene = e.target.closest('[data-rc-editscene]');
    if (rcEditScene) {
      const mid = rcEditScene.dataset.rcEditscene;
      const mr = rows.find((x) => x.id === mid);
      if (mr) {
        rbMode = 'scene';
        rbSceneMaster = mid;
        rbSelA.clear();
        for (const sid of mr.scene || []) rbSelA.add(sid);
        renderRulesCenter();
        const box = $('#rb-scene-master');
        scrollBox(box?.closest('.look section'), box, false, true);
      }
      return;
    }
    const rcDelScene = e.target.closest('[data-rc-delscene]');
    if (rcDelScene) {
      const mr = rows.find((x) => x.id === rcDelScene.dataset.rcDelscene);
      if (mr) { delete mr.scene; refresh(); }
      return;
    }
    const rcRemScene = e.target.closest('[data-rc-remscene]');
    if (rcRemScene) {
      const [mid, ...rest] = rcRemScene.dataset.rcRemscene.split('::');
      const sid = rest.join('::');
      const mr = rows.find((x) => x.id === mid);
      if (mr && Array.isArray(mr.scene)) {
        mr.scene = mr.scene.filter((x) => x !== sid);
        if (!mr.scene.length) delete mr.scene;
        refresh();
      }
      return;
    }
    const impBtn = e.target.closest('[data-rb-import]');
    if (impBtn) {
      const side = impBtn.dataset.rbImport;
      const sel = side === 'a' ? rbSelA : rbSelB;
      for (const id of ids) sel.add(id);
      renderPickerChips(side);
      renderPickerList(side);
      return;
    }
    const clrBtn = e.target.closest('[data-rb-clear]');
    if (clrBtn) {
      const side = clrBtn.dataset.rbClear;
      (side === 'a' ? rbSelA : rbSelB).clear();
      renderPickerChips(side);
      renderPickerList(side);
      return;
    }
    const unpick = e.target.closest('[data-rb-unpick]');
    if (unpick) {
      const [side, ...rest] = unpick.dataset.rbUnpick.split(':');
      const id = rest.join(':');
      (side === 'a' ? rbSelA : rbSelB).delete(id);
      renderPickerChips(side);
      renderPickerList(side);
      return;
    }
    const rcAdd = e.target.closest('[data-rc-add]');
    if (rcAdd) {
      const [kind, ...rest] = rcAdd.dataset.rcAdd.split(':');
      rbMode = kind;
      rbGroupName = rest.join(':');
      renderRulesCenter();
      const inp = $('#rb-search-a');
      scrollBox(inp?.closest('.look section'), inp, false, true);
      inp?.focus({ preventScroll: true });
      return;
    }
    const rcAddPair = e.target.closest('[data-rc-addpair]');
    if (rcAddPair) {
      const [mutFlag, ...rest] = rcAddPair.dataset.rcAddpair.split('::');
      const u = rest.join('::');
      rbMode = 'pair';
      rbMutual = mutFlag === '1';
      rbSelA.clear();
      rbSelA.add(u);
      rbSelB.clear();
      renderRulesCenter();
      const inp = $('#rb-search-b');
      scrollBox(inp?.closest('.look section'), inp, false, true);
      inp?.focus({ preventScroll: true });
      return;
    }
    const rcSel = e.target.closest('[data-rc-sel]');
    if (rcSel) {
      const [kind, ...rest] = rcSel.dataset.rcSel.split(':');
      const gname = rest.join(':');
      ids.clear();
      for (const r of rows) if (asList(r[kind]).includes(gname)) ids.add(r.id);
      refresh();
      scrollPreviewTo([...ids][0]);
      return;
    }
    const rcSelIds = e.target.closest('[data-rc-selids]');
    if (rcSelIds) {
      ids.clear();
      for (const id of rcSelIds.dataset.rcSelids.split(',').filter(Boolean)) ids.add(id);
      refresh();
      scrollPreviewTo([...ids][0]);
      return;
    }
    const rcRem = e.target.closest('[data-rc-rem]');
    if (rcRem) {
      const [kind, gname, rid] = rcRem.dataset.rcRem.split('::');
      const r = rows.find((x) => x.id === rid);
      if (r) { removeGroupFromRow(r, kind, gname); refresh(); }
      return;
    }
    const rcDelGrp = e.target.closest('[data-rc-delgrp]');
    if (rcDelGrp) {
      const [kind, ...rest] = rcDelGrp.dataset.rcDelgrp.split(':');
      const gname = rest.join(':');
      for (const r of rows) removeGroupFromRow(r, kind, gname);
      refresh();
      return;
    }
    const rcUnmut = e.target.closest('[data-rc-unmut]');
    if (rcUnmut) {
      const [u, v] = rcUnmut.dataset.rcUnmut.split('::');
      const ru = rows.find((x) => x.id === u), rv = rows.find((x) => x.id === v);
      if (ru?.off) { ru.off = ru.off.filter((x) => x !== v); if (!ru.off.length) delete ru.off; }
      if (rv?.off) { rv.off = rv.off.filter((x) => x !== u); if (!rv.off.length) delete rv.off; }
      refresh();
      return;
    }
    const rcDelMut = e.target.closest('[data-rc-delmut]');
    if (rcDelMut) {
      const [u, vsStr] = rcDelMut.dataset.rcDelmut.split('::');
      const vs = new Set(vsStr.split(',').filter(Boolean));
      const ru = rows.find((x) => x.id === u);
      if (ru?.off) { ru.off = ru.off.filter((x) => !vs.has(x)); if (!ru.off.length) delete ru.off; }
      for (const v of vs) {
        const rv = rows.find((x) => x.id === v);
        if (rv?.off) { rv.off = rv.off.filter((x) => x !== u); if (!rv.off.length) delete rv.off; }
      }
      refresh();
      return;
    }
    const rcUnoff = e.target.closest('[data-rc-unoff]');
    if (rcUnoff) {
      const [u, v] = rcUnoff.dataset.rcUnoff.split('::');
      const ru = rows.find((x) => x.id === u);
      if (ru?.off) { ru.off = ru.off.filter((x) => x !== v); if (!ru.off.length) delete ru.off; }
      refresh();
      return;
    }
    const rcDelOff = e.target.closest('[data-rc-deloff]');
    if (rcDelOff) {
      const [u, vsStr] = rcDelOff.dataset.rcDeloff.split('::');
      const vs = new Set(vsStr.split(',').filter(Boolean));
      const ru = rows.find((x) => x.id === u);
      if (ru?.off) { ru.off = ru.off.filter((x) => !vs.has(x)); if (!ru.off.length) delete ru.off; }
      refresh();
      return;
    }
    const styleBtn = e.target.closest('[data-look-style]');
    if (styleBtn) {
      look.style = styleBtn.dataset.lookStyle;
      for (const b of $('.look').querySelectorAll('[data-look-style]')) b.classList.toggle('on', b === styleBtn);
      preview();
      return;
    }
    const btnStyleEl = e.target.closest('[data-look-btn]');
    if (btnStyleEl) {
      look.btnStyle = btnStyleEl.dataset.lookBtn;
      for (const b of $('.look').querySelectorAll('[data-look-btn]')) b.classList.toggle('on', b === btnStyleEl);
      preview();
      return;
    }
    const layoutEl = e.target.closest('[data-look-layout]');
    if (layoutEl) {
      look.rowLayout = layoutEl.dataset.lookLayout;
      look.centerTitle = look.rowLayout === 'center' || look.rowLayout === 'flipCenter';
      for (const b of $('.look').querySelectorAll('[data-look-layout]')) b.classList.toggle('on', b === layoutEl);
      preview();
      return;
    }
    const unpinEl = e.target.closest('[data-unpin]');
    if (unpinEl) {
      const r = rows.find((x) => x.id === unpinEl.dataset.unpin);
      if (r) { delete r.quick; refresh(); }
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
    const isHeadingRow = (r) => !!r.heading || /^[—\-=─━_]{2,}.+[—\-=─━_]{2,}$/.test((names.get(r.id) || '').trim());
    if (a === 'allNormal') {
      ids.clear();
      for (const r of rows) if (!r.hidden && !isHeadingRow(r)) ids.add(r.id);
      setRightTab('entry');
      refresh();
      scrollPreviewTo([...ids][0]);
      return;
    }
    if (a === 'hideXmlTags') {
      let count = 0;
      for (const r of rows) {
        const nm = (names.get(r.id) || '').trim();
        if (/^<\/?[a-zA-Z0-9_\-\u4e00-\u9fa5]+>$/.test(nm)) {
          r.hidden = true;
          count++;
        }
      }
      if (count) refresh();
      return;
    }
    if (a === 'moveUp' || a === 'moveDown') {
      if (!ids.size) { toast?.('请先勾选要移动的条目'); return; }
      const dir = a === 'moveUp' ? -1 : 1;
      let moved = false;
      if (dir < 0) {
        for (let i = 1; i < rows.length; i++) {
          if (ids.has(rows[i].id) && !ids.has(rows[i - 1].id)) {
            [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]];
            moved = true;
          }
        }
      } else {
        for (let i = rows.length - 2; i >= 0; i--) {
          if (ids.has(rows[i].id) && !ids.has(rows[i + 1].id)) {
            [rows[i + 1], rows[i]] = [rows[i], rows[i + 1]];
            moved = true;
          }
        }
      }
      if (!moved) return;
      orderChanged = true;
      look.rows = rows;
      refresh();
      const firstId = rows.find((r) => ids.has(r.id))?.id;
      if (firstId) {
        scrollBox($('#lk-rows'), $('#lk-rows .lk-item[data-lid="' + CSS.escape(firstId) + '"]'));
        scrollPreviewTo(firstId);
      }
      return;
    }
    if (a === 'allHeadings') {
      ids.clear();
      for (const r of rows) if (isHeadingRow(r)) ids.add(r.id);
      refresh();
      scrollPreviewTo([...ids][0]);
      return;
    }
    if (a === 'pickBrush') {
      const cur = picked()[0];
      if (!cur) return;
      const props = {};
      for (const k of BRUSH_KEYS) {
        if (cur[k] !== undefined && cur[k] !== '' && cur[k] !== false) props[k] = cur[k];
      }
      styleBrush = { id: cur.id, name: rowLabel(cur.id), props };
      brushMsg = '已吸取「' + styleBrush.name + '」';
      form();
      return;
    }
    if (a === 'applyBrush') {
      if (!styleBrush) return;
      const targets = picked();
      if (!targets.length) return;
      applyVisualStyle(styleBrush.props, targets);
      brushMsg = '已刷给 ' + targets.length + ' 条 ✓';
      refresh();
      return;
    }
    if (a === 'cloneToSel') {
      const srcId = $('#lk-clone-src')?.value || '';
      const srcRow = rows.find((x) => x.id === srcId);
      const targets = picked();
      if (!srcRow || !targets.length) return;
      applyVisualStyle(srcRow, targets);
      brushMsg = '已同化 ' + targets.length + ' 条 ✓';
      refresh();
      return;
    }
    if (a === 'cloneToUnstyled') {
      const srcId = $('#lk-clone-src')?.value || '';
      const srcRow = rows.find((x) => x.id === srcId);
      if (!srcRow) return;
      const targets = rows.filter((x) => !x.hidden && !isHeadingRow(x) && !hasVisualStyle(x));
      if (!targets.length) return;
      const cleanSrc = { ...srcRow };
      delete cleanSrc.heading; delete cleanSrc.hStyle; delete cleanSrc.hAlign;
      applyVisualStyle(cleanSrc, targets);
      brushMsg = '已同化 ' + targets.length + ' 条未美化条目 ✓';
      refresh();
      return;
    }
    if (a === 'createHeading') {
      const inp = $('#hc-new-name');
      const title = (inp?.value || '').trim().slice(0, 60);
      if (!title) { inp?.focus({ preventScroll: true }); return; }
      const posVal = $('#hc-new-pos')?.value || '__top';
      const newId = uid();
      w.data.prompts.push({
        identifier: newId,
        name: title,
        system_prompt: false,
        marker: false,
        role: 'system',
        content: '',
        injection_position: 0,
        injection_depth: 4,
        injection_order: 100,
        forbid_overrides: false,
      });
      const ord = w.data.prompt_order[w.g].order;
      let ordIdx = 0;
      if (posVal === '__bottom') ordIdx = ord.length;
      else if (posVal !== '__top') {
        const foundOrd = ord.findIndex((e) => e.identifier === posVal);
        ordIdx = foundOrd >= 0 ? foundOrd : 0;
      }
      ord.splice(ordIdx, 0, { identifier: newId, enabled: false });
      const sampleH = rows.find((r) => !r.hidden && isHeadingEntry(r));
      const newRow = { id: newId, heading: true };
      if (sampleH) {
        for (const ck of ['hStyle', 'hAlign', 'fg', 'bg', 'font', 'size', 'bold', 'italic', 'glow', 'frame', 'orn', 'divider', 'bgAlpha', 'textAlpha']) {
          if (sampleH[ck] !== undefined && sampleH[ck] !== '') newRow[ck] = sampleH[ck];
        }
      }
      let rowIdx = 0;
      if (posVal === '__bottom') rowIdx = rows.length;
      else if (posVal !== '__top') {
        const foundRow = rows.findIndex((r) => r.id === posVal);
        rowIdx = foundRow >= 0 ? foundRow : 0;
      }
      rows.splice(rowIdx, 0, newRow);
      names.set(newId, title);
      enabled.set(newId, false);
      gcHead = newId;
      gcSel.clear();
      loadGroupStyleByHead(newId);
      refresh();
      scrollPreviewTo(newId);
      return;
    }
    if (a === 'applyAllHeadingStyle') {
      const hs = $('#hc-style')?.value || '';
      const ha = $('#hc-align')?.value || '';
      for (const r of rows) {
        if (!isHeadingRow(r)) continue;
        r.heading = true;
        if (hs) r.hStyle = hs; else delete r.hStyle;
        if (ha) r.hAlign = ha; else delete r.hAlign;
      }
      refresh();
      return;
    }
    if (a === 'selectHeadingsForLook') {
      ids.clear();
      for (const r of rows) if (!r.hidden && isHeadingRow(r)) ids.add(r.id);
      setRightTab('entry');
      refresh();
      scrollPreviewTo([...ids][0]);
      return;
    }
    if (a === 'swipe') {
      swipeMode = !swipeMode;
      e.target.classList.toggle('soft', swipeMode);
      e.target.textContent = swipeMode ? '滑动多选 ✓' : '滑动多选';
    }
    if (a === 'swapLayout') {
      const box = $('.look');
      const swapped = box.classList.toggle('lk-swap');
      e.target.classList.toggle('soft', swapped);
      e.target.textContent = swapped ? '⇄ 预览居中' : '⇄ 紧挨编辑';
      return;
    }
    if (a === 'hidden') {
      hiddenOnly = !hiddenOnly;
      e.target.classList.toggle('soft', hiddenOnly);
      e.target.textContent = hiddenOnly ? '显示全部' : '只看隐藏';
    }
    if (a === 'openGroupsCenter') {
      const det = $('.look details[data-gfold="groupsCenter"]');
      if (det) {
        det.open = true;
        for (const id of ids) gcSel.add(id);
        renderGroupsCenter();
        scrollBox(det.closest('.look section'), det, false, true);
        $('#gc-name')?.focus({ preventScroll: true });
      }
      return;
    }
    if (a === 'gcApply') {
      if (!gcHead) return;
      const nm = cleanHeadName(gcHead);
      const targets = new Set(gcSel);
      for (const r of rows) if (r.gHead === gcHead) targets.add(r.id);
      if (!targets.size) return;
      for (const r of rows) {
        if (!targets.has(r.id)) continue;
        if (r.id === gcHead || isHeadingEntry(r)) continue;
        r.group = nm;
        r.gHead = gcHead;
        r.gStyle = gcStyle || 'plain';
        delete r.gAlign;
        delete r.gBg;
        if (gcFold) r.fold = true; else delete r.fold;
        if (gcTint) r.tint = gcTint; else delete r.tint;
      }
      gcSel.clear();
      refresh();
      scrollPreviewTo(gcHead);
      return;
    }
    if (a === 'rbApply') {
      if (rbMode === 'scene') {
        const mid = rbSceneMaster || $('#rb-scene-master')?.value || '';
        const mr = rows.find((x) => x.id === mid);
        const list = [...rbSelA].filter((x) => x !== mid);
        if (!mr || !list.length) return;
        mr.scene = list;
        rbSelA.clear();
        refresh();
        return;
      }
      if (rbMode === 'pair') {
        if (!rbSelA.size || !rbSelB.size) return;
        for (const aid of rbSelA) {
          const ra = rows.find((x) => x.id === aid);
          if (!ra) continue;
          const addB = [...rbSelB].filter((b) => b !== aid);
          if (addB.length) ra.off = [...new Set([...(ra.off || []), ...addB])];
        }
        if (rbMutual) {
          for (const bid of rbSelB) {
            const rb = rows.find((x) => x.id === bid);
            if (!rb) continue;
            const addA = [...rbSelA].filter((a) => a !== bid);
            if (addA.length) rb.off = [...new Set([...(rb.off || []), ...addA])];
          }
        }
        rbSelA.clear();
        rbSelB.clear();
        refresh();
        return;
      }
      const gname = rbGroupName.trim();
      if (!rbSelA.size) return;
      if (!gname) {
        const inp = $('#rb-gname');
        if (inp) {
          inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inp.focus();
          inp.classList.remove('lk-pulse');
          void inp.offsetWidth;
          inp.classList.add('lk-pulse');
        }
        return;
      }
      for (const rid of rbSelA) {
        const r = rows.find((x) => x.id === rid);
        if (r) addGroupToRow(r, rbMode, gname);
      }
      rbSelA.clear();
      refresh();
      return;
    }
    if (a === 'applyRealName') {
      const set = picked();
      const nv = ($('#lk-realname')?.value || '').trim();
      if (set.length === 1 && nv) {
        const p = w.data.prompts.find((x) => x.identifier === set[0].id);
        if (p) {
          if(!changedNames.has(p.identifier))changedNames.set(p.identifier,p.name);
          p.name = nv;
          names.set(p.identifier, nv);
          refresh();
        }
      }
      return;
    }
    if (a === 'uploadBg') {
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
            const maxW = 540, maxH = 960;
            const scale = Math.min(1, maxW / img.width, maxH / img.height);
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(img.width * scale));
            cv.height = Math.max(1, Math.round(img.height * scale));
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            let dataUrl = cv.toDataURL('image/webp', 0.76);
            if (!dataUrl.startsWith('data:image/webp')) dataUrl = cv.toDataURL('image/jpeg', 0.76);
            look.bgImg = dataUrl;
            const urlInp = $('#look-bgUrl');
            if (urlInp) urlInp.value = '';
            preview();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      };
      inp.click();
      return;
    }
    if (a === 'clearBg') {
      look.bgImg = '';
      const urlInp = $('#look-bgUrl');
      if (urlInp) urlInp.value = '';
      preview();
      return;
    }
    if (a === 'uploadIcon') {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
      inp.onchange = () => {
        const file = inp.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const sz = 44;
            const cv = document.createElement('canvas');
            cv.width = sz;
            cv.height = sz;
            const cx = cv.getContext('2d');
            const scale = Math.min(sz / img.width, sz / img.height);
            const dw = img.width * scale, dh = img.height * scale;
            cx.drawImage(img, (sz - dw) / 2, (sz - dh) / 2, dw, dh);
            let dataUrl = cv.toDataURL('image/webp', 0.85);
            if (!dataUrl.startsWith('data:image/webp')) dataUrl = cv.toDataURL('image/png');
            for (const r of picked()) {
              r.iconImg = dataUrl;
              delete r.icon;
            }
            refresh();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      };
      inp.click();
      return;
    }
    if (a === 'saveScheme') {
      if (!schemes) return;
      const inp = $('#lk-scheme-name');
      const name = (inp?.value || '').trim() || `${w.name || '自定义'} · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
      try {
        const saved = schemes.save(name, snapshotLookScheme());
        if (inp) inp.value = '';
        renderLookSchemes(saved.id);
        toast(`已保存美化方案「${saved.name}」`);
      } catch (err) {
        toast(err.message || '保存失败');
      }
      return;
    }
    if (a === 'updateScheme') {
      if (!schemes) return;
      const id = $('#lk-scheme-pick')?.value;
      const item = schemes.list().find((x) => x.id === id);
      if (!item) return toast('请先选择一个要更新的方案');
      const saved = schemes.save(item.name, snapshotLookScheme());
      renderLookSchemes(saved.id);
      toast(`已用当前全部更改更新美化方案「${item.name}」`);
      return;
    }
    if (a === 'applyScheme') {
      const id = $('#lk-scheme-pick')?.value;
      const item = (schemes?.list?.() || []).find((x) => x.id === id);
      if (!item) return toast('请先选择一个已保存的方案');
      applyLookSchemeData(item.data);
      toast(`已套用美化方案「${item.name}」（满意后点右下角保存）`);
      return;
    }
    if (a === 'delScheme') {
      const btn = e.target;
      const id = $('#lk-scheme-pick')?.value;
      const item = (schemes?.list?.() || []).find((x) => x.id === id);
      if (!item) return toast('暂无可删除的方案');
      if (btn.dataset.ack !== id) {
        btn.dataset.ack = id;
        btn.classList.add('jm-btn-danger-ack');
        btn.textContent = '确认删除？';
        toast(`再次点击删除方案「${item.name}」`, 4000);
        setTimeout(() => {
          if (btn.dataset.ack === id) {
            btn.dataset.ack = '';
            btn.classList.remove('jm-btn-danger-ack');
            btn.textContent = '删除';
          }
        }, 4500);
        return;
      }
      btn.dataset.ack = '';
      btn.classList.remove('jm-btn-danger-ack');
      btn.textContent = '删除';
      schemes.remove(id);
      renderLookSchemes();
      toast(`已删除方案「${item.name}」`);
      return;
    }
    if (a === 'exportScheme') {
      const id = $('#lk-scheme-pick')?.value;
      const item = (schemes?.list?.() || []).find((x) => x.id === id);
      const payload = item
        ? { type: 'jiaomo-look-scheme', name: item.name, data: item.data }
        : { type: 'jiaomo-look-scheme', name: (w.name || '条目美化') + '-方案', data: snapshotLookScheme() };
      if (download) {
        download((payload.name || 'look-scheme') + '.json', JSON.stringify(payload, null, 2));
        toast(`已导出方案「${payload.name}」`);
      }
      return;
    }
    if (a === 'importScheme') {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = () => {
        const file = inp.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            const data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
            if (!data || typeof data !== 'object' || (!data.style && !Array.isArray(data.rows))) {
              throw Error('文件不是有效的校墨美化方案');
            }
            const nm = String(parsed?.name || file.name.replace(/\.json$/i, '') || '导入方案').trim();
            if (schemes) {
              const saved = schemes.save(nm, data);
              renderLookSchemes(saved.id);
            }
            applyLookSchemeData(data);
            toast(`已导入并套用方案「${nm}」`);
          } catch (err) {
            toast('导入失败：' + (err?.message || 'JSON 格式不正确'));
          }
        };
        reader.readAsText(file);
      };
      inp.click();
      return;
    }
    if (a === 'reset') for (const r of picked()) for (const k of Object.keys(r)) if (k !== 'id') delete r[k];
    refresh();
  };
  $('.look').onchange = (e) => {
    if (e.target.id === 'look-noteMode') { look.noteMode = e.target.value; preview(); return; }
    if (e.target.id === 'look-noteAlign') { look.noteAlign = e.target.value; preview(); return; }
    if (e.target.id === 'rb-scene-master') {
      rbSceneMaster = e.target.value;
      updateRbSubmit();
      return;
    }
    if (e.target.id === 'rb-mutual') {
      rbMutual = e.target.checked;
      renderRulesCenter();
      return;
    }
    const qkRow = e.target.closest?.('[data-qk-id]');
    if (qkRow) {
      const r = rows.find((x) => x.id === qkRow.dataset.qkId);
      if (r) {
        if (e.target.checked) {
          r.quick = true;
          look.float = true;
          const cb = $('#look-float');
          if (cb) cb.checked = true;
        } else {
          delete r.quick;
        }
        qkRow.classList.toggle('on', e.target.checked);
        preview();
        form();
      }
      return;
    }
    const gcRow = e.target.closest?.('[data-gc-id]');
    if (gcRow) {
      const rid = gcRow.dataset.gcId;
      if (e.target.checked) gcSel.add(rid);
      else gcSel.delete(rid);
      gcRow.classList.toggle('on', e.target.checked);
      renderGcChips();
      return;
    }
    if (e.target.id === 'gc-head-select') {
      gcHead = e.target.value;
      gcSel.clear();
      loadGroupStyleByHead(gcHead);
      renderGroupsCenter();
      scrollPreviewTo(gcHead);
      return;
    }
    if (e.target.id === 'hc-style' || e.target.id === 'hc-align') {
      const hs = $('#hc-style')?.value || '';
      const ha = $('#hc-align')?.value || '';
      for (const r of rows) {
        if (!isHeadingEntry(r)) continue;
        r.heading = true;
        if (hs) r.hStyle = hs; else delete r.hStyle;
        if (ha) r.hAlign = ha; else delete r.hAlign;
      }
      preview();
      return;
    }
    if (e.target.id === 'gc-fold') {
      gcFold = e.target.checked;
      return;
    }
    const pickRow = e.target.closest?.('.lk-pick-row');
    if (pickRow) {
      const side = pickRow.dataset.rbSide;
      const rid = pickRow.dataset.rbId;
      const sel = side === 'a' ? rbSelA : rbSelB;
      if (e.target.checked) sel.add(rid);
      else sel.delete(rid);
      pickRow.classList.toggle('on', e.target.checked);
      renderPickerChips(side);
      return;
    }
  };
  $('.look').oninput = (e) => {
    const el = e.target,
      k = el.dataset.prop;
    if (el.id === 'lk-search') return left();
    if (el.id === 'qk-search') {
      qkSearch = el.value;
      renderQuickPicker();
      return;
    }
    if (el.id === 'gc-search') {
      gcSearch = el.value;
      renderGcList();
      return;
    }
    if (el.id === 'gc-tint') {
      gcTint = el.value;
      const b = el.parentElement?.querySelector('button');
      if (b) b.textContent = '×';
      return;
    }
    if (el.id === 'rb-gname') {
      rbGroupName = el.value;
      updateRbSubmit();
      return;
    }
    if (el.id === 'rb-search-a') {
      rbSearchA = el.value;
      renderPickerList('a');
      return;
    }
    if (el.id === 'rb-search-b') {
      rbSearchB = el.value;
      renderPickerList('b');
      return;
    }
    if (k) {
      update(k, el.type === 'checkbox' ? el.checked : el.value);
      if (el.type === 'color') el.parentElement.querySelector('button').textContent = '×';
      return;
    }
    if (el.id === 'look-bgUrl') {
      const u = el.value.trim();
      if (!u || /^https?:\/\//i.test(u)) look.bgImg = u;
    } else if (el.id === 'look-bgDim') {
      look.bgDim = Math.max(0, Math.min(0.85, Number(el.value) / 100));
      const v = $('#look-bgDimVal');
      if (v) v.textContent = Math.round(look.bgDim * 100) + '%';
    } else if (el.id === 'look-bgAlpha') {
      look.bgAlpha = Math.max(0, Math.min(1, Number(el.value) / 100));
      const v = $('#look-bgAlphaVal');
      if (v) v.textContent = Math.round(look.bgAlpha * 100) + '%';
    } else if (el.id === 'look-textAlpha') {
      look.textAlpha = Math.max(0.2, Math.min(1, Number(el.value) / 100));
      const v = $('#look-textAlphaVal');
      if (v) v.textContent = Math.round(look.textAlpha * 100) + '%';
    } else if (el.id === 'lk-row-bga') {
      const val = Math.max(0, Math.min(1, Number(el.value) / 100));
      update('bgAlpha', val >= 1 ? undefined : Math.round(val * 100) / 100);
      const v = $('#lk-row-bga-val');
      if (v) v.textContent = Math.round(val * 100) + '%';
      return;
    } else if (el.id === 'lk-row-txta') {
      const val = Math.max(0.2, Math.min(1, Number(el.value) / 100));
      update('textAlpha', val >= 1 ? undefined : Math.round(val * 100) / 100);
      const v = $('#lk-row-txta-val');
      if (v) v.textContent = Math.round(val * 100) + '%';
      return;
    } else if (el.id === 'look-noteMode') {
      look.noteMode = el.value;
    } else if (el.id === 'look-noteAlign') {
      look.noteAlign = el.value;
    } else if (el.id.startsWith('look-share-')) look.share[el.id.slice(11)] = el.checked;
    else if (el.id.startsWith('look-')) look[el.id.slice(5)] = el.checked;
    preview();
  };
  $('.look').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const el = e.target;
    if (el.id === 'lk-realname') {
      e.preventDefault();
      e.stopPropagation();
      const set = picked();
      const nv = (el.value || '').trim();
      if (set.length === 1 && nv) {
        const p = w.data.prompts.find((x) => x.identifier === set[0].id);
        if (p) {
          if(!changedNames.has(p.identifier))changedNames.set(p.identifier,p.name);
          p.name = nv;
          names.set(p.identifier, nv);
          refresh();
          scrollPreviewTo(p.identifier);
        }
      }
      return;
    }
    if (el.id === 'hc-new-name') {
      e.preventDefault();
      e.stopPropagation();
      $('.look [data-look="createHeading"]')?.click();
      return;
    }
    if (el.id === 'gc-name') {
      e.preventDefault();
      e.stopPropagation();
      const submitBtn = $('#gc-submit');
      if (submitBtn && !submitBtn.disabled) submitBtn.click();
      return;
    }
    if (el.id === 'rb-gname') {
      e.preventDefault();
      e.stopPropagation();
      const submitBtn = $('#rb-submit');
      if (submitBtn && !submitBtn.disabled) submitBtn.click();
      return;
    }
    if (el.matches('input[data-prop]')) {
      e.preventDefault();
      e.stopPropagation();
      el.blur();
    }
  });
  {
    const rowsBox = $('#lk-rows');
    let dragIds = [];
    const clearDropMarks = () => {
      rowsBox.querySelectorAll('.lk-drop-above,.lk-drop-below').forEach((el) => el.classList.remove('lk-drop-above', 'lk-drop-below'));
    };
    rowsBox.addEventListener('dragstart', (ev) => {
      const handle = ev.target.closest?.('.lk-drag');
      const item = ev.target.closest?.('.lk-item');
      if (!handle || !item) { ev.preventDefault(); return; }
      const lid = item.dataset.lid;
      dragIds = ids.has(lid) && ids.size > 1 ? rows.filter((r) => ids.has(r.id)).map((r) => r.id) : [lid];
      ev.dataTransfer.effectAllowed = 'move';
      try { ev.dataTransfer.setData('text/plain', lid); } catch {}
    });
    rowsBox.addEventListener('dragover', (ev) => {
      if (!dragIds.length) return;
      const item = ev.target.closest?.('.lk-item');
      if (!item || dragIds.includes(item.dataset.lid)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'move';
      clearDropMarks();
      const rect = item.getBoundingClientRect();
      item.classList.add(ev.clientY < rect.top + rect.height / 2 ? 'lk-drop-above' : 'lk-drop-below');
    });
    rowsBox.addEventListener('dragleave', (ev) => {
      if (!rowsBox.contains(ev.relatedTarget)) clearDropMarks();
    });
    rowsBox.addEventListener('dragend', () => {
      dragIds = [];
      clearDropMarks();
    });
    rowsBox.addEventListener('drop', (ev) => {
      if (!dragIds.length) return;
      const item = ev.target.closest?.('.lk-item');
      clearDropMarks();
      if (!item || dragIds.includes(item.dataset.lid)) { dragIds = []; return; }
      ev.preventDefault();
      const targetId = item.dataset.lid;
      const rect = item.getBoundingClientRect();
      const placeAfter = ev.clientY >= rect.top + rect.height / 2;
      const movingSet = new Set(dragIds);
      const moving = rows.filter((r) => movingSet.has(r.id));
      const rest = rows.filter((r) => !movingSet.has(r.id));
      const tIdx = rest.findIndex((r) => r.id === targetId);
      if (tIdx < 0) { dragIds = []; return; }
      rest.splice(placeAfter ? tIdx + 1 : tIdx, 0, ...moving);
      rows.length = 0;
      rows.push(...rest);
      orderChanged = true;
      look.rows = rows;
      const firstMoved = dragIds[0];
      dragIds = [];
      refresh();
      if (firstMoved) scrollPreviewTo(firstMoved);
    });
  }

  $('#lk-edit').onchange = (e) => {
    if (e.target.dataset.pickFor) {
      const prop = e.target.dataset.pickFor;
      const val = e.target.value;
      if (val) {
        update(prop, val);
        form();
      }
      return;
    }

    if (e.target.tagName === 'SELECT' && e.target.dataset.prop) {
      update(e.target.dataset.prop, e.target.value);
      return;
    }
    if (e.target.dataset.prop === 'group')
      for (const el of $('#lk-edit').querySelectorAll('input[data-prop=fold],input[data-prop=tint]')) {
        const r = picked()[0];
        if (el.type === 'checkbox') el.checked = !!r.fold;
        else el.value = r.tint || '#529d85';
      }
  };
  refresh();
  scrollBox(rowsEl, $('#lk-rows .active'));
}
