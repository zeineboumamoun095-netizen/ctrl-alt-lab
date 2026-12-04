/**
 * Styles du composant (Shadow DOM). Toutes les couleurs passent par des propriétés --twin-* :
 * le site hôte les redéfinit sur la balise <et-si-twin> pour appliquer son identité.
 */
export const styles = /* css */ `
:host {
  --twin-bg: #0a1220;
  --twin-surface: #101b2d;
  --twin-surface-2: #16243a;
  --twin-line: #1f3049;
  --twin-ink: #e7eef8;
  --twin-muted: #8ea2bd;
  --twin-accent: #38bdf8;
  --twin-accent-ink: #04121f;
  --twin-ok: #34d399;
  --twin-warn: #fbbf24;
  --twin-crit: #f87171;
  --twin-future-a: #38bdf8;
  --twin-future-b: #a78bfa;
  --twin-dim: rgb(0 0 0 / .38);
  --twin-shadow: 0 1px 2px rgb(0 0 0 / .25), 0 10px 30px -14px rgb(0 0 0 / .55);
  --twin-radius: 16px;
  --twin-font: ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --twin-serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  --twin-recover: #7dd3fc;
  --twin-mono: ui-monospace, "Cascadia Code", "SF Mono", Consolas, "Liberation Mono", monospace;
  display: block;
  container-type: inline-size;
  color: var(--twin-ink);
  font-family: var(--twin-font);
  font-size: 15px;
  line-height: 1.45;
}
@media (prefers-color-scheme: light) {
  :host(:not([theme="dark"])) {
    --twin-bg: #f4f9fd;
    --twin-surface: #ffffff;
    --twin-surface-2: #eff6fc;
    --twin-line: #e1ebf4;
    --twin-ink: #0f1e33;
    --twin-muted: #5b6b82;
    --twin-accent: #0284c7;
    --twin-accent-ink: #ffffff;
    --twin-ok: #059669;
    --twin-warn: #b45309;
    --twin-crit: #dc2626;
    --twin-future-a: #0284c7;
    --twin-future-b: #7c3aed;
    --twin-dim: rgb(15 30 51 / .08);
    --twin-shadow: 0 1px 2px rgb(15 30 51 / .04), 0 10px 30px -16px rgb(2 132 199 / .28);
  }
}
:host([theme="light"]) {
  --twin-bg: #f4f9fd; --twin-surface: #ffffff; --twin-surface-2: #eff6fc; --twin-line: #e1ebf4;
  --twin-ink: #0f1e33; --twin-muted: #5b6b82; --twin-accent: #0284c7; --twin-accent-ink: #ffffff;
  --twin-ok: #059669; --twin-warn: #b45309; --twin-crit: #dc2626; --twin-future-a: #0284c7; --twin-future-b: #7c3aed;
  --twin-dim: rgb(15 30 51 / .08);
  --twin-shadow: 0 1px 2px rgb(15 30 51 / .04), 0 10px 30px -16px rgb(2 132 199 / .28);
}

* { box-sizing: border-box; }
button, select { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--twin-accent); outline-offset: 2px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.app {
  position: relative;
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr) 320px;
  grid-template-areas: "head head head" "pal stage side" "time time time";
  gap: 12px;
  padding: 12px;
  background: var(--twin-bg);
  border-radius: calc(var(--twin-radius) + 6px);
  border: 1px solid var(--twin-line);
}

/* ---------- En-tête ---------- */
.head { grid-area: head; display: flex; flex-wrap: nowrap; align-items: center; gap: 10px 14px; padding: 4px 6px; }
.head > * { flex: none; }
.brand { display: flex; align-items: center; gap: 10px; margin-inline-end: auto; min-width: 0; flex: 1 1 auto !important; }
.brand > div:last-child { min-width: 0; }
.mark {
  width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex: none;
  background: var(--twin-accent); color: var(--twin-accent-ink);
}
.brand h2 { margin: 0; font: italic 500 21px/1.1 var(--twin-serif); letter-spacing: 0; }
.icon-only { padding: 6px 8px; }
.icon-only[aria-pressed="true"] { color: var(--twin-ink); }
.lvl-recover { color: var(--twin-recover); }
.brand p { margin: 0; color: var(--twin-muted); font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px 5px 9px; border-radius: 999px;
  font-weight: 650; font-size: 13.5px; border: 1px solid currentColor; background: color-mix(in srgb, currentColor 12%, transparent);
}
.lvl-normal { color: var(--twin-ok); }
.lvl-incident { color: var(--twin-warn); }
.lvl-critical { color: var(--twin-crit); }
.sim-badge {
  font-family: var(--twin-mono); font-size: 11.5px; font-weight: 700; letter-spacing: 0.12em;
  padding: 4px 8px; border-radius: 6px; border: 1px dashed var(--twin-muted); color: var(--twin-muted);
}
.clock { font-family: var(--twin-mono); font-size: 13px; color: var(--twin-muted); min-width: 92px; }
.clock b { color: var(--twin-ink); font-weight: 600; }
.speed { display: inline-flex; border: 1px solid var(--twin-line); border-radius: 10px; overflow: hidden; }
.speed button {
  background: transparent; border: 0; padding: 6px 10px; font-size: 13px; color: var(--twin-muted);
  display: inline-flex; align-items: center; gap: 4px; min-height: 34px;
}
.speed button + button { border-inline-start: 1px solid var(--twin-line); }
.speed button[aria-pressed="true"] { background: var(--twin-surface-2); color: var(--twin-ink); font-weight: 650; }
.ghost {
  background: transparent; border: 1px solid var(--twin-line); border-radius: 10px; padding: 6px 10px;
  color: var(--twin-muted); display: inline-flex; align-items: center; gap: 6px; min-height: 34px; font-size: 13px;
}
.ghost:hover { color: var(--twin-ink); border-color: var(--twin-muted); }

/* ---------- Palette des perturbations ---------- */
.palette { grid-area: pal; display: flex; flex-direction: column; gap: 8px; }
.palette h3, .side h3, .timeline h3 {
  margin: 2px 2px 4px; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.09em; color: var(--twin-muted); font-weight: 650;
}
.cause {
  display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px 10px;
  border-radius: 14px; border: 1px solid var(--twin-line); background: var(--twin-surface);
  font-size: 12.5px; font-weight: 600; text-align: center; touch-action: none; user-select: none;
  transition: border-color .15s, transform .15s;
}
.cause:hover { border-color: var(--twin-accent); transform: translateY(-1px); }
.cause[aria-pressed="true"] { border-color: var(--twin-accent); background: color-mix(in srgb, var(--twin-accent) 14%, var(--twin-surface)); }
.cause .ic {
  width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
  background: var(--twin-surface-2); color: var(--twin-accent);
}
.palette .ov-h { margin-top: 10px; }
.overshoot {
  display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 6px 10px;
  border-radius: 14px; border: 1px solid color-mix(in srgb, var(--twin-crit) 55%, var(--twin-line));
  background: color-mix(in srgb, var(--twin-crit) 10%, var(--twin-surface)); color: var(--twin-ink);
  font-size: 12.5px; font-weight: 700; text-align: center; transition: border-color .15s, transform .15s, background-color .15s;
}
.overshoot small { font-weight: 500; font-size: 11px; color: var(--twin-muted); line-height: 1.3; }
.overshoot .ic {
  width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
  background: color-mix(in srgb, var(--twin-crit) 18%, var(--twin-surface-2)); color: var(--twin-crit);
}
.overshoot:hover { border-color: var(--twin-crit); background: color-mix(in srgb, var(--twin-crit) 18%, var(--twin-surface)); transform: translateY(-1px); }
.log .k-auto, .log .k-overshoot { color: var(--twin-crit); font-weight: 600; }
.drag-ghost {
  position: fixed; z-index: 9999; pointer-events: none; padding: 8px 12px; border-radius: 999px;
  background: var(--twin-accent); color: var(--twin-accent-ink); font-weight: 650; font-size: 13px;
  display: flex; gap: 6px; align-items: center; transform: translate(-50%, -50%); box-shadow: 0 8px 24px rgb(0 0 0 / .35);
}

/* ---------- Scène ---------- */
.stage {
  grid-area: stage; position: relative; border-radius: var(--twin-radius); overflow: hidden;
  display: flex; flex-direction: column;
  border: 1px solid var(--twin-line);
  background:
    radial-gradient(ellipse 60% 55% at 50% 52%, color-mix(in srgb, var(--twin-accent) calc(8% + var(--twin-ambient, 0) * 26%), transparent), transparent 70%),
    radial-gradient(circle, color-mix(in srgb, var(--twin-muted) 22%, transparent) 1px, transparent 1.2px) 0 0 / 22px 22px,
    var(--twin-surface);
  transition: box-shadow .2s, border-color .2s;
}
.stage.drop { border-color: var(--twin-accent); box-shadow: inset 0 0 0 2px var(--twin-accent); }
.stage.slow::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 40%, var(--twin-dim));
}
.view {
  position: relative; width: 100%; aspect-ratio: 16 / 10; max-height: min(540px, 56vh); flex: none;
}
.view > svg.scene { display: block; width: 100%; height: 100%; }
.vswitch {
  position: absolute; z-index: 3; right: 10px; top: 10px; display: inline-flex; overflow: hidden;
  border: 1px solid var(--twin-line); border-radius: 10px; background: var(--twin-surface);
}
.vswitch button {
  background: transparent; border: 0; padding: 6px 12px; min-height: 34px; font: 650 12.5px var(--twin-mono); color: var(--twin-muted);
}
.vswitch button + button { border-inline-start: 1px solid var(--twin-line); }
.vswitch button[aria-pressed="true"] { background: var(--twin-accent); color: var(--twin-accent-ink); }
.vswitch button:disabled { opacity: .4; cursor: not-allowed; }
.view.loading::after {
  content: attr(data-loading); position: absolute; left: 12px; bottom: 14px; z-index: 3;
  font: 600 12px var(--twin-mono); color: var(--twin-muted);
}
.view[data-failed="1"]:not(.loading)::after {
  content: attr(data-nogl); position: absolute; left: 12px; right: 12px; bottom: 14px; z-index: 3;
  font: 600 12px var(--twin-font); color: var(--twin-warn);
}

/* ---------- Vue 3D ---------- */
.v3d { position: absolute; inset: 0; overflow: hidden; }
.v3d canvas { display: block; width: 100%; height: 100%; cursor: grab; touch-action: none; }
.v3d canvas:active { cursor: grabbing; }
.v3d-lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.v3d-lines path { fill: none; stroke: var(--twin-muted); stroke-width: 1.25; opacity: .55; }
.v3d-lines path.behind { stroke-dasharray: 3 4; opacity: .25; }
.v3d-overlay { position: absolute; inset: 0; pointer-events: none; }
.v3d-overlay > * { position: absolute; left: 0; top: 0; will-change: transform; }
.tag3d {
  width: clamp(118px, 24%, 172px); padding: 7px 10px 8px; border-radius: 12px;
  display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0 6px;
  background: color-mix(in srgb, var(--twin-surface) 88%, transparent); border: 1.5px solid var(--twin-line);
  backdrop-filter: blur(4px);
}
.tag3d .lab { color: var(--twin-muted); font-size: 12px; font-weight: 600; }
.tag3d .note { color: var(--twin-warn); font-size: 10.5px; font-weight: 700; }
.tag3d .v { grid-column: 1 / -1; }
.tag3d b { font: 700 22px var(--twin-mono); }
.tag3d .unit { color: var(--twin-muted); font-size: 13px; margin-left: 5px; }
.tag3d.warn { border-color: var(--twin-warn); } .tag3d.warn b { color: var(--twin-warn); }
.tag3d.crit { border-color: var(--twin-crit); } .tag3d.crit b { color: var(--twin-crit); }
.tag3d.suspect { border-color: var(--twin-warn); border-style: dashed; }
.tag3d.suspect b { color: var(--twin-muted); text-decoration: line-through; }
.elab3d {
  pointer-events: auto; display: flex; flex-direction: column; align-items: center; gap: 0;
  background: color-mix(in srgb, var(--twin-surface) 80%, transparent); border: 1px solid var(--twin-line);
  border-radius: 8px; padding: 3px 8px; font-size: 12px; font-weight: 650; line-height: 1.25;
}
.elab3d small { color: var(--twin-muted); font-weight: 500; font-size: 10.5px; }
.elab3d:hover { border-color: var(--twin-accent); }
.batt3d { font: 600 11px var(--twin-mono); color: var(--twin-muted); white-space: nowrap; }
.lost3d { font: 700 12px var(--twin-mono); color: var(--twin-crit); animation: fade 1.4s forwards; white-space: nowrap; }
.tag3d.flash, .elab3d.flash { animation: flashbox .9s ease-out; }
@keyframes flashbox { from { box-shadow: 0 0 0 4px var(--twin-accent); } }
.guide {
  position: relative; z-index: 3; margin: 12px 12px 0; display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center; gap: 6px 16px; padding-block: 10px; padding-inline: 16px 10px; border-start-start-radius: 4px; border-end-start-radius: 4px; border-start-end-radius: 14px; border-end-end-radius: 14px; font-size: 13.5px;
  background: color-mix(in srgb, var(--twin-surface) 86%, transparent); border: 1px solid var(--twin-line);
  border-inline-start: 3px solid var(--twin-accent); backdrop-filter: blur(8px);
}
.guide[hidden] { display: none; }
.guide.g-in { animation: guide-in .55s cubic-bezier(.2, .8, .2, 1) both; }
.guide.g-in .g-text { animation: guide-text .6s cubic-bezier(.2, .8, .2, 1) .08s both; }
@keyframes guide-in { from { opacity: .4; transform: translateY(-6px); } }
@keyframes guide-text { from { opacity: 0; transform: translateX(-8px); filter: blur(3px); } }
.g-meta { display: flex; flex-direction: column; gap: 5px; }
.g-k { font: 600 10.5px var(--twin-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--twin-accent); white-space: nowrap; }
.g-dots { display: flex; gap: 4px; }
.g-dots i { width: 14px; height: 3px; border-radius: 2px; background: var(--twin-line); transition: background-color .4s, width .4s; }
.g-dots i.done { background: color-mix(in srgb, var(--twin-accent) 55%, var(--twin-line)); }
.g-dots i.now { background: var(--twin-accent); width: 24px; }
.g-text { margin: 0; line-height: 1.4; }
.g-act { display: flex; gap: 4px; align-items: center; }
.guide button { background: transparent; border: 0; color: var(--twin-muted); font-size: 12.5px; padding: 5px 8px; border-radius: 8px; }
.guide .g-next {
  display: inline-flex; align-items: center; gap: 6px; color: var(--twin-accent-ink); background: var(--twin-accent); font-weight: 650;
}
.guide .g-skip:hover { color: var(--twin-ink); }
/* L'élément à utiliser à cette étape du guide. */
.g-focus { position: relative; z-index: 2; animation: g-focus 1.8s ease-in-out infinite; }
@keyframes g-focus {
  0%, 100% { box-shadow: 0 0 0 1px var(--twin-accent), 0 0 0 0 color-mix(in srgb, var(--twin-accent) 45%, transparent); }
  50% { box-shadow: 0 0 0 1px var(--twin-accent), 0 0 0 8px color-mix(in srgb, var(--twin-accent) 0%, transparent); }
}

/* Éléments SVG de la scène */
.body { fill: var(--twin-surface-2); stroke: var(--twin-line); stroke-width: 2; }
.plate { fill: var(--twin-surface); stroke: var(--twin-line); }
.antenna { stroke: var(--twin-muted); stroke-width: 3; stroke-linecap: round; }
.led { transition: fill .3s; }
.led-normal { fill: var(--twin-ok); animation: breathe 4s ease-in-out infinite; }
.led-incident { fill: var(--twin-warn); animation: blink 1s steps(2, jump-none) infinite; }
.led-critical { fill: var(--twin-crit); animation: blink .35s steps(2, jump-none) infinite; }
@keyframes breathe { 50% { opacity: .45; } }
@keyframes blink { 50% { opacity: .2; } }
.halo { opacity: .22; filter: blur(14px); }
.port { fill: var(--twin-surface); stroke: var(--twin-muted); stroke-width: 2; }
.port.warn { stroke: var(--twin-warn); } .port.crit { stroke: var(--twin-crit); } .port.suspect { stroke: var(--twin-warn); stroke-dasharray: 3 2; }
.leader { stroke: var(--twin-line); stroke-width: 1.5; }
.tag rect { fill: var(--twin-surface); stroke: var(--twin-line); stroke-width: 1.5; }
.tag.warn rect { stroke: var(--twin-warn); } .tag.crit rect { stroke: var(--twin-crit); }
.tag.suspect rect { stroke: var(--twin-warn); stroke-dasharray: 5 4; }
.tag .lab { fill: var(--twin-muted); font-size: 12px; font-weight: 600; }
.tag .val { fill: var(--twin-ink); font: 700 24px var(--twin-mono); }
.tag.warn .val { fill: var(--twin-warn); } .tag.crit .val { fill: var(--twin-crit); }
.tag.suspect .val { fill: var(--twin-muted); text-decoration: line-through; }
.tag .unit { fill: var(--twin-muted); font-size: 13px; }
.tag .note { fill: var(--twin-warn); font-size: 11px; font-weight: 700; }
.devname { fill: var(--twin-muted); font: 600 10.5px var(--twin-mono); letter-spacing: .08em; }
.batt-frame { fill: none; stroke: var(--twin-muted); stroke-width: 1.5; }
.batt-fill { fill: var(--twin-ok); }
.batt-fill.low { fill: var(--twin-crit); }
.batt-txt { fill: var(--twin-muted); font: 600 10.5px var(--twin-mono); }
.pulse { fill: none; stroke: var(--twin-accent); stroke-width: 2; animation: pulse 1.4s ease-out forwards; transform-box: fill-box; transform-origin: center; }
.pulse.lost { stroke: var(--twin-crit); stroke-dasharray: 4 4; }
@keyframes pulse { from { transform: scale(.2); opacity: .9; } to { transform: scale(3.2); opacity: 0; } }
/* Alarme sonore : ondes qui partent de la LED. */
.beep { fill: none; stroke-width: 2.5; animation: beep 1s cubic-bezier(.2, .7, .3, 1) both; transform-box: fill-box; transform-origin: center; }
.beep-crit { stroke: var(--twin-crit); } .beep-warn { stroke: var(--twin-warn); }
@keyframes beep { from { transform: scale(.6); opacity: .95; } to { transform: scale(4.2); opacity: 0; } }
.lost-x { fill: var(--twin-crit); font: 700 12px var(--twin-mono); animation: fade 1.4s forwards; }
@keyframes fade { to { opacity: 0; } }
.emitter { cursor: pointer; }
.emitter .disc { fill: var(--twin-surface); stroke: var(--twin-accent); stroke-width: 2; }
.emitter .glyph { color: var(--twin-accent); }
.emitter .elab { fill: var(--twin-ink); font-size: 12px; font-weight: 650; }
.emitter .erm { fill: var(--twin-muted); font-size: 10.5px; }
.emitter:hover .disc, .emitter:focus-visible .disc { stroke-width: 3; }
.fx { fill: none; stroke: var(--twin-accent); stroke-width: 2; stroke-linecap: round; opacity: 0; }
.fx-heat { animation: rise 1.8s ease-in infinite; }
.fx-water { fill: var(--twin-accent); stroke: none; animation: drop 1.4s ease-in infinite; }
.fx-bolt { animation: flicker 0.9s steps(3, jump-none) infinite; }
.fx-generic { animation: rise 2s ease-in infinite; }
@keyframes rise { 0% { transform: translateY(8px); opacity: 0; } 30% { opacity: .9; } 100% { transform: translateY(-26px); opacity: 0; } }
@keyframes drop { 0% { transform: translateY(-14px); opacity: 0; } 30% { opacity: .9; } 100% { transform: translateY(20px); opacity: 0; } }
@keyframes flicker { 0%, 100% { opacity: 0; } 50% { opacity: 1; } }
.flash { animation: flash .8s ease-out; }
@keyframes flash { from { filter: drop-shadow(0 0 10px var(--twin-accent)); } }

/* ---------- Carte de décision (moment de bascule) ---------- */
.decision {
  position: relative; z-index: 4; align-self: center; margin: 4px 12px 14px;
  width: min(620px, calc(100% - 24px)); padding: 16px 16px 14px; border-radius: 16px;
  background: var(--twin-surface); border: 1px solid var(--twin-warn);
  box-shadow: 0 18px 50px rgb(0 0 0 / .35); animation: up .35s ease-out;
}
@keyframes up { from { transform: translateY(16px); opacity: 0; } }
.decision .eyebrow { font: 600 11.5px var(--twin-mono); color: var(--twin-warn); letter-spacing: .06em; text-transform: uppercase; }
.decision h4 { margin: 4px 0 2px; font-size: 18px; }
.decision p { margin: 0 0 10px; color: var(--twin-muted); font-size: 14px; }
.decision .advice { font-size: 13.5px; margin-bottom: 12px; }
.decision .advice b { color: var(--twin-ink); }
.compare {
  display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center;
  padding: 10px; border-radius: 12px; background: var(--twin-surface-2); margin-bottom: 10px;
}
.compare select {
  width: 100%; padding: 8px 10px; border-radius: 10px; background: var(--twin-surface); border: 1px solid var(--twin-line); min-height: 40px;
}
.compare .vs { font: 700 12px var(--twin-mono); color: var(--twin-muted); }
.compare .a { border-inline-start: 4px solid var(--twin-future-a); }
.compare .b { border-inline-start: 4px solid var(--twin-future-b); }
.primary {
  width: 100%; display: inline-flex; justify-content: center; align-items: center; gap: 8px;
  padding: 12px 16px; border: 0; border-radius: 12px; font-weight: 700; font-size: 15.5px; min-height: 48px;
  background: var(--twin-accent); color: var(--twin-accent-ink);
}
.primary:hover { filter: brightness(1.08); }
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.btn {
  padding: 8px 12px; border-radius: 10px; border: 1px solid var(--twin-line); background: var(--twin-surface-2);
  font-size: 13.5px; font-weight: 600; min-height: 38px;
}
.btn:hover { border-color: var(--twin-muted); }
.btn.reco { border-color: var(--twin-accent); }
.link { background: none; border: 0; color: var(--twin-muted); font-size: 13px; text-decoration: underline; padding: 6px; margin-inline-start: auto; }

/* ---------- Panneau latéral ---------- */
.side { grid-area: side; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.card { background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 12px; }
.alerts { display: flex; flex-direction: column; gap: 8px; }
.alert { display: grid; grid-template-columns: 20px 1fr; gap: 8px; font-size: 13.5px; }
.alert .t { font-weight: 650; }
.alert .m { color: var(--twin-muted); font-size: 12.5px; }
.alert .act { grid-column: 2; margin-top: 4px; }
.calm { display: flex; gap: 8px; align-items: center; color: var(--twin-muted); font-size: 13.5px; }
.calm svg { color: var(--twin-ok); }
.actions { display: flex; flex-direction: column; gap: 6px; }
.action { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
.action .btn { flex: 1; text-align: start; }
.action .state { font-size: 11.5px; font-family: var(--twin-mono); color: var(--twin-accent); }
.meas { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: end; }
.meas + .meas { margin-top: 8px; }
.meas .n { font-size: 12.5px; color: var(--twin-muted); }
.meas .v { font: 650 14px var(--twin-mono); text-align: end; direction: ltr; unicode-bidi: isolate; }
.meas canvas { grid-column: 1 / -1; width: 100%; height: 34px; display: block; }
details.raw { margin-top: 10px; font-size: 12.5px; }
details.raw summary { cursor: pointer; color: var(--twin-muted); }
details.raw pre {
  margin: 8px 0 0; padding: 10px; border-radius: 10px; background: var(--twin-surface-2); font: 11.5px/1.5 var(--twin-mono);
  overflow-x: auto; white-space: pre;
}
.log { list-style: none; margin: 0; padding: 0; max-height: 190px; overflow-y: auto; font-size: 12.5px; }
.log li { display: grid; grid-template-columns: 64px 1fr; gap: 6px; padding: 4px 0; border-bottom: 1px solid var(--twin-line); }
.log li:last-child { border-bottom: 0; }
.log time { font-family: var(--twin-mono); color: var(--twin-muted); font-size: 11.5px; }
.log .k-alert.l-critical { color: var(--twin-crit); } .log .k-alert.l-incident, .log .k-suspect { color: var(--twin-warn); }
.log .k-fork { color: var(--twin-accent); }

/* ---------- Frise du temps ---------- */
.timeline { grid-area: time; background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 10px 12px 8px; }
.timeline .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 6px; }
.timeline .top span { font-size: 12.5px; color: var(--twin-muted); }
.track { position: relative; height: 34px; border-radius: 6px; }
.track:focus-within { outline: 2px solid var(--twin-accent); outline-offset: 3px; }
.track canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.track input[type="range"] {
  position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize;
}
.track .cursor {
  position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--twin-ink); pointer-events: none; display: none;
}
.track .cursor b {
  position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); font: 600 11px var(--twin-mono);
  background: var(--twin-ink); color: var(--twin-bg); padding: 2px 6px; border-radius: 6px; white-space: nowrap;
}

/* ---------- Futurs parallèles ---------- */
.fork {
  position: absolute; z-index: 10; inset: 0; overflow-y: auto; padding: 18px;
  background: color-mix(in srgb, var(--twin-bg) 94%, transparent); backdrop-filter: blur(4px);
  border-radius: calc(var(--twin-radius) + 6px); animation: fadein .25s ease-out;
}
@keyframes fadein { from { opacity: 0; } }
.fork-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.fork-head h3 { margin: 0; font-size: 22px; letter-spacing: -0.01em; }
.fork-head p { margin: 2px 0 0; color: var(--twin-muted); font-size: 13.5px; }
.fork-head .ghost { margin-inline-start: auto; }
.futures { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.future { background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 12px; border-top: 4px solid var(--fc); }
.future.fa { --fc: var(--twin-future-a); } .future.fb { --fc: var(--twin-future-b); }
.future .fh { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.future .fh small { font: 700 11.5px var(--twin-mono); color: var(--fc); letter-spacing: .08em; }
.future .fh h4 { margin: 0; font-size: 16px; }
.future canvas { width: 100%; height: 170px; display: block; }
.future .pill { font-size: 12px; padding: 3px 9px 3px 7px; }
.kpis { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14px; background: var(--twin-surface); border-radius: var(--twin-radius); overflow: hidden; }
.kpis th, .kpis td { padding: 9px 12px; border-bottom: 1px solid var(--twin-line); text-align: start; }
.kpis thead th { font-size: 12px; color: var(--twin-muted); font-weight: 650; }
.kpis thead th.ca { color: var(--twin-future-a); } .kpis thead th.cb { color: var(--twin-future-b); }
.kpis td.v { font-family: var(--twin-mono); font-weight: 600; }
.kpis td.best::after { content: "●"; margin-inline-start: 8px; font-size: 10px; vertical-align: 2px; color: var(--twin-accent); }
.kpis tbody tr:last-child td { border-bottom: 0; }
.kpis .reveal { animation: fadein .5s ease-out both; }
.fork-foot { margin: 12px 0; color: var(--twin-muted); font-size: 13px; }
.fork-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.fork-actions .primary.pa { background: var(--twin-future-a); }
.fork-actions .primary.pb { background: var(--twin-future-b); }

/* Bifurcation : la ligne du présent se divise en deux futurs, puis les panneaux en sortent. */
.split {
  position: absolute; inset: 0; z-index: 2; pointer-events: none; overflow: hidden;
  animation: splitout .45s ease-in 1.05s forwards;
}
.split svg { position: absolute; left: 0; top: 18%; width: 100%; height: 64%; overflow: visible; }
.split path {
  fill: none; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1;
}
.split .trunk {
  stroke: var(--twin-ink); filter: drop-shadow(0 0 6px var(--twin-accent));
  animation: draw .38s cubic-bezier(.4, 0, .2, 1) forwards;
}
.split .br { animation: draw .55s cubic-bezier(.2, .7, .2, 1) .36s forwards; }
.split .ba { stroke: var(--twin-future-a); filter: drop-shadow(0 0 8px var(--twin-future-a)); }
.split .bb { stroke: var(--twin-future-b); filter: drop-shadow(0 0 8px var(--twin-future-b)); }
.split .node {
  position: absolute; left: 42.5%; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%;
  background: var(--twin-ink); box-shadow: 0 0 0 0 var(--twin-accent); opacity: 0; transform: scale(0);
  animation: node .7s cubic-bezier(.2, 1.4, .4, 1) .32s forwards;
}
.split .lbl {
  position: absolute; right: 4%; font: 800 28px var(--twin-mono); opacity: 0; transform: translateX(-14px);
  animation: lbl .4s ease-out .8s forwards;
}
.split .la { top: calc(18% + 64% * .225 - 40px); color: var(--twin-future-a); }
.split .lb { top: calc(18% + 64% * .775 + 6px); color: var(--twin-future-b); }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes node {
  0% { opacity: 1; transform: scale(0); }
  45% { opacity: 1; transform: scale(1.5); box-shadow: 0 0 0 0 var(--twin-accent); }
  100% { opacity: 1; transform: scale(1); box-shadow: 0 0 0 26px transparent; }
}
@keyframes lbl { to { opacity: 1; transform: none; } }
@keyframes splitout { to { opacity: 0; visibility: hidden; } }

.split ~ .fork-head { animation: emerge .45s ease-out .95s both; }
.split ~ .futures .future { animation: emerge-a .6s cubic-bezier(.2, .8, .2, 1) 1s both; }
.split ~ .futures .future.fb { animation-name: emerge-b; animation-delay: 1.08s; }
.split ~ .kpis, .split ~ .fork-foot, .split ~ .fork-actions { animation: emerge .5s ease-out 1.5s both; }
@keyframes emerge { from { opacity: 0; transform: translateY(8px); } }
@keyframes emerge-a {
  from { opacity: 0; transform: translateY(-26px) scale(.96); clip-path: inset(0 0 100% 0 round var(--twin-radius)); }
  to { clip-path: inset(0 0 0 0 round var(--twin-radius)); }
}
@keyframes emerge-b {
  from { opacity: 0; transform: translateY(26px) scale(.96); clip-path: inset(100% 0 0 0 round var(--twin-radius)); }
  to { clip-path: inset(0 0 0 0 round var(--twin-radius)); }
}

/* =====================================================================
   Laboratoire vivant : animations
   ===================================================================== */

/* Ouverture : les zones du laboratoire s'allument l'une après l'autre. */
.app.intro > .head, .app.intro > .palette, .app.intro > .stage, .app.intro > .side > .card, .app.intro > .timeline {
  animation: rise-in .7s cubic-bezier(.2, .8, .2, 1) both;
}
.app.intro > .head { animation-delay: .05s; }
.app.intro > .palette { animation-delay: .25s; }
.app.intro > .stage { animation: stage-on .9s cubic-bezier(.2, .8, .2, 1) .1s both; }
.app.intro > .side > .card:nth-child(1) { animation-delay: .35s; }
.app.intro > .side > .card:nth-child(2) { animation-delay: .43s; }
.app.intro > .side > .card:nth-child(3) { animation-delay: .51s; }
.app.intro > .side > .card:nth-child(4) { animation-delay: .59s; }
.app.intro > .timeline { animation-delay: .6s; }
.app.intro .cause { animation: rise-in .5s cubic-bezier(.2, .8, .2, 1) both; }
.app.intro .cause:nth-of-type(1) { animation-delay: .35s; } .app.intro .cause:nth-of-type(2) { animation-delay: .42s; }
.app.intro .cause:nth-of-type(3) { animation-delay: .49s; } .app.intro .cause:nth-of-type(4) { animation-delay: .56s; }
@keyframes rise-in { from { opacity: 0; transform: translateY(10px); } }
@keyframes stage-on {
  0% { opacity: 0; clip-path: inset(49% 0 49% 0 round var(--twin-radius)); }
  45% { opacity: 1; clip-path: inset(49% 0 49% 0 round var(--twin-radius)); }
  100% { clip-path: inset(0 0 0 0 round var(--twin-radius)); }
}

/* Logo : un reflet passe lentement, comme sur un instrument. */
.mark { position: relative; overflow: hidden; }
.mark::after {
  content: ""; position: absolute; inset: -40%;
  background: linear-gradient(115deg, transparent 40%, rgb(255 255 255 / .45) 50%, transparent 60%);
  transform: translateX(-70%); animation: sheen 7s ease-in-out 2s infinite;
}
@keyframes sheen { 0%, 80% { transform: translateX(-70%); } 100% { transform: translateX(70%); } }

/* Boutons : légère élévation, reflet au survol, onde au clic. */
.btn, .primary, .ghost, .cause, .speed button, .vswitch button {
  position: relative; overflow: hidden; isolation: isolate;
  transition: transform .18s cubic-bezier(.2, .8, .2, 1), border-color .18s, background-color .18s, box-shadow .25s, color .18s, filter .18s;
}
.btn:hover:not(:disabled), .primary:hover, .ghost:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px -8px color-mix(in srgb, var(--twin-accent) 70%, transparent);
}
.btn:active:not(:disabled), .primary:active, .ghost:active, .cause:active, .speed button:active, .vswitch button:active { transform: translateY(0) scale(.97); }
.primary::before, .btn::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, var(--twin-ink) 14%, transparent) 50%, transparent 65%);
  transform: translateX(-100%); transition: transform .6s ease;
}
.primary:hover::before, .btn:hover:not(:disabled)::before { transform: translateX(100%); }
.btn:disabled { opacity: .55; cursor: default; }
.ripple {
  position: absolute; border-radius: 50%; pointer-events: none; z-index: 0;
  background: radial-gradient(circle, color-mix(in srgb, currentColor 35%, transparent) 0 30%, transparent 62%);
  transform: scale(0); animation: ripple .6s ease-out forwards;
}
@keyframes ripple { to { transform: scale(1); opacity: 0; } }
.decision .primary { animation: call 2.4s ease-in-out .6s infinite; }
@keyframes call {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--twin-accent) 55%, transparent); }
  50% { box-shadow: 0 0 0 7px transparent; }
}

/* Pastilles de perturbation : l'icône s'anime, la pastille active vibre de son énergie. */
.cause .ic { transition: transform .35s cubic-bezier(.3, 1.6, .5, 1), background-color .2s, color .2s, box-shadow .3s; }
.cause:hover .ic { transform: scale(1.1) rotate(-6deg); }
.cause[aria-pressed="true"] .ic {
  background: var(--twin-accent); color: var(--twin-accent-ink);
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--twin-accent) 60%, transparent); animation: live 1.8s ease-out infinite;
}
@keyframes live { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--twin-accent) 55%, transparent); } 100% { box-shadow: 0 0 0 10px transparent; } }
.orb {
  position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; width: 30px; height: 30px; border-radius: 50%;
  display: grid; place-items: center; color: var(--twin-accent-ink); background: var(--twin-accent);
  box-shadow: 0 0 18px 4px color-mix(in srgb, var(--twin-accent) 65%, transparent), 0 0 46px 10px color-mix(in srgb, var(--twin-accent) 25%, transparent);
}

/* Scène : la bordure et la lumière ambiante prennent la couleur de l'état, en douceur. */
.stage { --lvl: var(--twin-ok); transition: box-shadow .8s ease, border-color .8s ease; }
.stage[data-level="incident"] { --lvl: var(--twin-warn); border-color: color-mix(in srgb, var(--twin-warn) 45%, var(--twin-line)); }
.stage[data-level="critical"] {
  --lvl: var(--twin-crit); border-color: color-mix(in srgb, var(--twin-crit) 60%, var(--twin-line));
  animation: crit-breath 1.6s ease-in-out infinite;
}
@keyframes crit-breath {
  50% { box-shadow: inset 0 0 60px -20px color-mix(in srgb, var(--twin-crit) 45%, transparent); }
}
.stage::before {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 0; opacity: 0;
  background: radial-gradient(ellipse 70% 60% at 50% 60%, color-mix(in srgb, var(--lvl) 16%, transparent), transparent 70%);
  transition: opacity .8s;
}
.stage[data-level="incident"]::before, .stage[data-level="critical"]::before { opacity: 1; }
.stage[data-phase="recover"] { --lvl: var(--twin-recover); border-color: color-mix(in srgb, var(--twin-recover) 45%, var(--twin-line)); }
.stage[data-phase="recover"]::before { opacity: .6; }
#dTitle, #fTitle { font-family: var(--twin-serif); font-weight: 500; letter-spacing: 0; }
#dTitle { font-size: 21px; }
/* « Simuler un dépassement » : toujours repérable, sans crier tant que tout va bien. */
.overshoot .ic { position: relative; }
.overshoot .ic::after {
  content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 1px solid var(--twin-crit);
  opacity: 0; animation: ov-ring 2.8s ease-out infinite;
}
@keyframes ov-ring { 0% { opacity: .7; transform: scale(.85); } 70%, 100% { opacity: 0; transform: scale(1.45); } }
.app:has(.stage[data-level="critical"]) .overshoot .ic::after { animation: none; }
.stage.impact .view { animation: impact .5s ease-out; }
@keyframes impact { 0% { filter: brightness(1.35); } 100% { filter: none; } }
.stage.recover::after, .stage.alarm::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2; border-radius: inherit;
}
.stage.recover::after {
  background: radial-gradient(circle at 50% 62%, transparent 0, color-mix(in srgb, var(--twin-ok) 30%, transparent) 10%, transparent 22%) 50% 62% / 0 0 no-repeat;
  animation: heal 1.4s cubic-bezier(.2, .7, .2, 1) forwards;
}
@keyframes heal { 0% { background-size: 0% 0%; opacity: 1; } 100% { background-size: 900% 900%; opacity: 0; } }
.stage.alarm::after { box-shadow: inset 0 0 0 2px var(--lvl); animation: alarm .9s ease-out forwards; }
@keyframes alarm { 0% { opacity: 1; } 100% { opacity: 0; } }
/* Moment de bascule : un voile de « temps ralenti » balaie la scène. */
.stage.slow .view::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2;
  background: repeating-linear-gradient(0deg, transparent 0 3px, color-mix(in srgb, var(--twin-accent) 6%, transparent) 3px 4px);
  animation: slowmo 3s linear infinite; mix-blend-mode: screen;
}
@keyframes slowmo { from { background-position: 0 0; } to { background-position: 0 120px; } }
.app:has(.stage.slow) .clock b { color: var(--twin-warn); }

/* Bascule 2D / 3D : l'ancienne vue se dissout, la nouvelle se matérialise par balayage. */
.view.swapping > .view-leave {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  animation: view-out .6s cubic-bezier(.4, 0, .6, 1) forwards;
}
.view > .view-enter { animation: view-in .65s cubic-bezier(.2, .8, .2, 1) both; }
@keyframes view-out { to { opacity: 0; transform: scale(.94); filter: blur(10px); } }
@keyframes view-in {
  from { opacity: 0; transform: scale(1.04); filter: blur(8px) brightness(1.6); clip-path: inset(0 0 100% 0); }
  to { clip-path: inset(0 0 0 0); }
}
.view.loading::before {
  content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; z-index: 3;
  background: linear-gradient(90deg, transparent, var(--twin-accent), transparent);
  animation: loadbar 1s linear infinite;
}
@keyframes loadbar { from { transform: translateX(-100%); } to { transform: translateX(100%); } }

/* Vue 3D : étiquettes qui apparaissent après la mise sous tension, parasites en cas de panne capteur. */
.v3d .v3d-overlay, .v3d .v3d-lines { transition: opacity .6s ease .1s; }
.v3d.booting .v3d-overlay, .v3d.booting .v3d-lines { opacity: 0; }
.v3d.glitching canvas {
  animation: glitch-shift .16s steps(2, jump-none) infinite;
  filter: drop-shadow(3px 0 0 color-mix(in srgb, var(--twin-crit) 70%, transparent)) drop-shadow(-3px 0 0 color-mix(in srgb, var(--twin-future-a) 70%, transparent));
}
@keyframes glitch-shift {
  0% { transform: translate(-3px, 0); clip-path: inset(12% 0 58% 0); }
  50% { transform: translate(4px, 1px); clip-path: inset(46% 0 22% 0); }
  100% { transform: none; clip-path: none; }
}
.tag3d { transition: border-color .4s, box-shadow .4s; }
.tag3d.warn { box-shadow: 0 0 18px -6px var(--twin-warn); }
.tag3d.crit { box-shadow: 0 0 22px -4px var(--twin-crit); }
.tag3d.glitch b, .tag.glitch .val { animation: glitch-text .5s steps(3, jump-none) infinite; }
@keyframes glitch-text {
  0% { text-shadow: 2px 0 var(--twin-crit), -2px 0 var(--twin-future-a); transform: translateX(0); }
  33% { text-shadow: -2px 0 var(--twin-crit), 2px 0 var(--twin-future-a); transform: translateX(1px); opacity: .7; }
  66% { text-shadow: none; transform: translateX(-1px); }
}
.tag3d.glitch b { display: inline-block; }
.v3d-lines path { transition: stroke .4s; }
.v3d-lines path.glitch { stroke: var(--twin-warn); stroke-dasharray: 2 5; animation: dash 0.4s linear infinite; }
@keyframes dash { to { stroke-dashoffset: -14; } }

/* Vue 2D : mise sous tension, lévitation, réactions physiques (variables --heat, --surge, --wet, --cool). */
.scene { --heat: 0; --surge: 0; --wet: 0; --cool: 0; }
.scene .device { animation: float2d 6s ease-in-out infinite; }
.scene .shadow2d { fill: currentColor; opacity: .14; transform-box: fill-box; transform-origin: center; animation: shadow2d 6s ease-in-out infinite; }
@keyframes float2d { 50% { transform: translateY(-5px); } }
@keyframes shadow2d { 50% { transform: scaleX(.9); opacity: .09; } }
.scene.boot .device-inner { animation: materialize 1.4s cubic-bezier(.4, 0, .2, 1) .15s both; }
.scene.boot .scan2d { animation: scan2d 1.4s cubic-bezier(.4, 0, .2, 1) .15s both; }
.scan2d { fill: var(--twin-accent); opacity: 0; filter: drop-shadow(0 0 6px var(--twin-accent)); }
@keyframes materialize { from { clip-path: inset(79% 0 0 0) view-box; } to { clip-path: inset(0 0 0 0) view-box; } }
@keyframes scan2d { 0% { transform: translateY(0); opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(-300px); opacity: 0; } }
.scene .body { transition: fill 1.6s ease, filter .6s; filter: drop-shadow(0 0 calc(var(--heat) * 16px) color-mix(in srgb, var(--twin-crit) calc(var(--heat) * 90%), transparent)); }
.scene .heatfx { opacity: var(--heat); }
.scene .hw { fill: none; stroke: var(--twin-crit); stroke-width: 2.5; stroke-linecap: round; opacity: 0; animation: rise 1.8s ease-in infinite; }
.scene .sheen { opacity: calc(var(--wet) * .35); }
.scene .puddle { fill: var(--twin-future-a); opacity: calc(var(--wet) * .3); transform-box: fill-box; transform-origin: center; transform: scale(calc(.5 + var(--wet) * .5)); }
.scene .rain { opacity: var(--wet); }
.scene .drop { stroke: var(--twin-future-a); stroke-width: 2; stroke-linecap: round; animation: rain 1.1s linear infinite; }
@keyframes rain { 0% { transform: translateY(40px); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(320px); opacity: .2; } }
.scene .current { fill: var(--twin-accent); opacity: calc(var(--surge) * .9); filter: drop-shadow(0 0 4px var(--twin-accent)); animation: current 0.9s linear infinite; }
@keyframes current { to { transform: translateY(-215px); } }
.scene .arcs path { fill: none; stroke: color-mix(in srgb, var(--twin-accent) 55%, white); stroke-width: 2; stroke-linejoin: bevel; opacity: 0; filter: drop-shadow(0 0 4px var(--twin-accent)); }
.scene .arcs path.on { opacity: 1; }
.scene .airflow { opacity: var(--cool); }
.scene .air { fill: none; stroke: var(--twin-future-a); stroke-width: 1.6; stroke-linecap: round; stroke-dasharray: 46 380; animation: air 1.8s linear infinite; }
@keyframes air { from { stroke-dashoffset: 426; } to { stroke-dashoffset: 0; } }
.scene.off .body { fill: color-mix(in srgb, var(--twin-surface-2) 55%, black); }
.scene.off .plate, .scene.off .devname, .scene.off .emitters, .scene.off .leader { opacity: .45; transition: opacity 1.6s; }
.scene .plate, .scene .devname, .scene .emitters, .scene .leader { transition: opacity 1.6s; }
.scene.glitching .device-inner {
  transform: translateX(4px); filter: drop-shadow(-3px 0 var(--twin-crit)) drop-shadow(3px 0 var(--twin-future-a));
}
.scene.glitching .leader { stroke-dasharray: 2 5; }
.scene.slowmo .device, .scene.slowmo .shadow2d, .scene.slowmo .fx, .scene.slowmo .drop, .scene.slowmo .air, .scene.slowmo .current { animation-duration: 18s, 18s; }
.scene .port-halo { fill: var(--twin-ok); opacity: .12; filter: blur(3px); animation: breathe 3.2s ease-in-out infinite; }
.scene .port { transition: stroke .4s; }
.scene .port.read { animation: read .7s ease-out; }
@keyframes read { from { filter: drop-shadow(0 0 6px var(--twin-accent)); stroke: var(--twin-accent); } }
.scene .ant-tip { fill: var(--twin-muted); }
.scene .ant-tip.tx { animation: tx .6s ease-out; }
@keyframes tx { from { fill: var(--twin-accent); filter: drop-shadow(0 0 6px var(--twin-accent)); } }
.scene .ant-tip.tx.lost { animation-name: txlost; }
@keyframes txlost { from { fill: var(--twin-crit); } }
.pulse.echo { stroke-width: 1.2; opacity: .5; }
.scene .wave { fill: none; stroke-width: 2; transform-box: fill-box; transform-origin: center; animation: wave2d 1.3s cubic-bezier(.2, .7, .2, 1) both; }
.scene .wave-ok { stroke: var(--twin-ok); } .scene .wave-warn { stroke: var(--twin-warn); } .scene .wave-crit { stroke: var(--twin-crit); }
@keyframes wave2d { from { transform: scale(.4); opacity: .9; } to { transform: scale(4); opacity: 0; } }
.scene .emitter { transform-box: view-box; }
.scene .emitter.flash { animation: land .55s cubic-bezier(.3, 1.6, .5, 1); }
@keyframes land { from { transform: scale(.2); opacity: 0; } }
.scene .landing { fill: none; stroke: var(--twin-accent); stroke-width: 2; opacity: 0; transform-box: fill-box; transform-origin: center; }
.scene .emitter.flash .landing { animation: wave2d .8s ease-out; }
.scene .device.flash { animation: float2d 6s ease-in-out infinite, healglow 1.2s ease-out; }
@keyframes healglow { from { filter: drop-shadow(0 0 14px var(--twin-ok)); } }

/* Panneau latéral : alertes et journal glissent en place, les chiffres indiquent leur tendance. */
.alert.fresh { animation: slide-in .45s cubic-bezier(.2, .8, .2, 1) both; }
.alert.fresh.lvl-critical { animation: slide-in .45s cubic-bezier(.2, .8, .2, 1) both, shake .4s ease .45s; }
@keyframes slide-in { from { opacity: 0; transform: translateX(14px); } }
@keyframes shake { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
.log li.fresh { animation: log-in .5s ease-out both; }
@keyframes log-in { from { opacity: .35; transform: translateY(-6px); background: color-mix(in srgb, var(--twin-accent) 18%, transparent); } }
.meas .v { transition: color .4s; }
.meas .v[data-trend="up"] { color: var(--twin-warn); }
.meas .v[data-trend="down"] { color: var(--twin-future-a); }
.meas .v[data-trend]::after { font-size: 9px; margin-inline-start: 4px; vertical-align: 2px; }
.meas .v[data-trend="up"]::after { content: "▲"; }
.meas .v[data-trend="down"]::after { content: "▼"; }
.pill { transition: color .5s, background-color .5s, border-color .5s; }
.pill.pop { animation: pop .5s cubic-bezier(.3, 1.6, .5, 1); }
@keyframes pop { 0% { transform: scale(.85); } 100% { transform: none; } }
.pill.lvl-critical { animation: pop .5s cubic-bezier(.3, 1.6, .5, 1), glowpill 1.4s ease-in-out .5s infinite; }
@keyframes glowpill { 50% { box-shadow: 0 0 14px -2px var(--twin-crit); } }
.action .state { animation: breathe 1.6s ease-in-out infinite; }

/* ---------- Responsive ---------- */
@container (max-width: 1100px) {
  .head { flex-wrap: wrap; }
  .brand { flex-basis: 100% !important; }
}
@container (max-width: 920px) {
  .app { grid-template-columns: minmax(0, 1fr); grid-template-areas: "head" "stage" "pal" "side" "time"; }
  .palette { flex-direction: row; flex-wrap: wrap; }
  .palette h3 { width: 100%; }
  .cause { flex: 1 1 90px; }
  .overshoot { flex: 1 1 100%; flex-direction: row; justify-content: center; gap: 8px; }
  .overshoot small { display: none; }
  .futures, .fork-actions { grid-template-columns: minmax(0, 1fr); }
  .compare { grid-template-columns: 1fr; }
  .compare .vs { text-align: center; }
  .brand p { white-space: normal; }
}
@container (max-width: 700px) {
  .guide { grid-template-columns: minmax(0, 1fr) auto; }
  .g-meta { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: space-between; }
}
@container (max-width: 520px) {
  .app { padding: 8px; gap: 10px; }
  .clock { display: none; }
  .guide { margin: 8px 8px 0; }
  .decision { width: auto; align-self: stretch; margin: 0 8px 8px; padding: 12px; }
}


/* =====================================================================
   Finition « minimal » : fond clair, cartes blanches, bleu ciel, RTL
   ===================================================================== */
.app {
  border: 0; padding: 14px; gap: 14px;
  background:
    radial-gradient(120% 60% at 50% -10%, color-mix(in srgb, var(--twin-accent) 9%, transparent), transparent 60%),
    var(--twin-bg);
  box-shadow: var(--twin-shadow);
}
.card, .timeline, .stage, .future, .kpis, .decision {
  border-color: var(--twin-line); box-shadow: var(--twin-shadow);
}
.card { padding: 14px 16px; transition: box-shadow .3s ease, transform .3s ease; }
.card:hover { box-shadow: 0 1px 2px rgb(15 30 51 / .05), 0 16px 36px -18px color-mix(in srgb, var(--twin-accent) 45%, transparent); }
.palette h3, .side h3, .timeline h3 { letter-spacing: .06em; font-size: 11px; }
.head { padding: 2px 4px 4px; }
.mark { background: linear-gradient(140deg, color-mix(in srgb, var(--twin-accent) 75%, white), var(--twin-accent)); border-radius: 12px; }
.brand h2 { font-style: normal; font-weight: 700; letter-spacing: -.01em; }
.pill { border-color: color-mix(in srgb, currentColor 35%, transparent); }
.sim-badge { border-style: solid; border-color: var(--twin-line); background: var(--twin-surface); border-radius: 999px; padding: 4px 10px; letter-spacing: .1em; }
.speed, .vswitch { border-radius: 999px; background: var(--twin-surface); box-shadow: 0 1px 2px rgb(15 30 51 / .05); }
.speed button[aria-pressed="true"] { background: color-mix(in srgb, var(--twin-accent) 14%, var(--twin-surface)); color: var(--twin-accent); }
.ghost { border-radius: 999px; background: var(--twin-surface); padding-inline: 12px; }
.ghost:hover { color: var(--twin-accent); border-color: color-mix(in srgb, var(--twin-accent) 45%, var(--twin-line)); }
.cause { border-radius: 16px; box-shadow: 0 1px 2px rgb(15 30 51 / .05); }
.cause:hover { box-shadow: 0 10px 24px -14px color-mix(in srgb, var(--twin-accent) 60%, transparent); }
.cause .ic { background: color-mix(in srgb, var(--twin-accent) 10%, var(--twin-surface)); }
.btn { border-radius: 12px; background: var(--twin-surface); }
.btn:hover:not(:disabled) { border-color: color-mix(in srgb, var(--twin-accent) 45%, var(--twin-line)); }
.btn.reco { background: color-mix(in srgb, var(--twin-accent) 8%, var(--twin-surface)); color: var(--twin-accent); }
.primary { border-radius: 14px; background: linear-gradient(135deg, color-mix(in srgb, var(--twin-accent) 80%, white), var(--twin-accent)); }
.fork-actions .primary.pa { background: var(--twin-future-a); }
.fork-actions .primary.pb { background: var(--twin-future-b); }
.stage {
  background:
    radial-gradient(ellipse 60% 55% at 50% 52%, color-mix(in srgb, var(--twin-accent) calc(6% + var(--twin-ambient, 0) * 22%), transparent), transparent 70%),
    radial-gradient(circle, color-mix(in srgb, var(--twin-muted) 16%, transparent) 1px, transparent 1.2px) 0 0 / 24px 24px,
    linear-gradient(180deg, var(--twin-surface), color-mix(in srgb, var(--twin-accent) 4%, var(--twin-surface)));
}
.guide { box-shadow: var(--twin-shadow); }
.compare { border-radius: 14px; }
.alert { padding: 10px; border-radius: 12px; background: color-mix(in srgb, currentColor 0%, var(--twin-surface-2)); }
.alert.lvl-incident, .alert.lvl-critical { background: color-mix(in srgb, currentColor 7%, var(--twin-surface)); }
.alert .t, .alert .m { color: var(--twin-ink); } .alert .m { color: var(--twin-muted); }
.log li { border-bottom-color: color-mix(in srgb, var(--twin-line) 70%, transparent); }
.fork { background: color-mix(in srgb, var(--twin-bg) 96%, transparent); }

/* Le temps, les mesures et la scène restent de gauche à droite, quelle que soit la langue. */
.view, .track, .clock, .speed, .log time, .future canvas, .split, .tag3d, .meas canvas { direction: ltr; }
.log time { unicode-bidi: isolate; }
[dir="rtl"] .alert.fresh { animation-name: slide-in-rtl; }
@keyframes slide-in-rtl { from { opacity: 0; transform: translateX(-14px); } }
[dir="rtl"] .guide.g-in .g-text { animation-name: guide-text-rtl; }
@keyframes guide-text-rtl { from { opacity: 0; transform: translateX(8px); filter: blur(3px); } }
[dir="rtl"] .guide .g-next svg { transform: scaleX(-1); }
[dir="rtl"] { --twin-font: "Segoe UI", "Noto Sans Arabic", Tahoma, system-ui, sans-serif; }
[dir="rtl"] .palette h3, [dir="rtl"] .side h3, [dir="rtl"] .timeline h3, [dir="rtl"] .g-k, [dir="rtl"] .decision .eyebrow { letter-spacing: 0; text-transform: none; font-size: 12.5px; }
/* L'arabe est une écriture liée : jamais de police à chasse fixe ni d'espacement entre les lettres. */
[dir="rtl"] .g-k, [dir="rtl"] .sim-badge, [dir="rtl"] .decision .eyebrow, [dir="rtl"] .compare .vs, [dir="rtl"] .future .fh small,
[dir="rtl"] .action .state, [dir="rtl"] .view.loading::after { font-family: var(--twin-font); letter-spacing: 0; }
/* Valeurs mixtes (« 53 lx·h », « بعد 3 د ») : le sens suit le premier caractère, pour que l'unité reste à sa place. */
.kpis td.v, .alert .m, .decision p { unicode-bidi: plaintext; }
[dir="rtl"] .kpis td.v { font-family: var(--twin-font); font-variant-numeric: tabular-nums; }
[dir="rtl"] .app { font-family: var(--twin-font); }
@container (max-width: 520px) { .head .bl { display: none; } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .fx { opacity: .7; }
  .ripple, .orb, .scan2d, .scene .rain, .scene .current, .scene .hw { display: none; }
  .scene .airflow { opacity: calc(var(--cool) * .6); }
  .scene .airflow .air { display: inline; stroke-dasharray: none; }
}
`;
