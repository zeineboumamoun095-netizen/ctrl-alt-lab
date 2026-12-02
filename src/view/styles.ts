/**
 * Styles du composant (Shadow DOM). Toutes les couleurs passent par des propriétés --twin-* :
 * le site hôte les redéfinit sur la balise <et-si-twin> pour appliquer son identité.
 */
export const styles = /* css */ `
:host {
  --twin-bg: #0b0f14;
  --twin-surface: #121821;
  --twin-surface-2: #18212c;
  --twin-line: #243042;
  --twin-ink: #e6edf5;
  --twin-muted: #8d9aab;
  --twin-accent: #8b7bff;
  --twin-accent-ink: #0b0f14;
  --twin-ok: #34d399;
  --twin-warn: #fbbf24;
  --twin-crit: #f87171;
  --twin-future-a: #60a5fa;
  --twin-future-b: #f472b6;
  --twin-dim: rgb(0 0 0 / .38);
  --twin-radius: 16px;
  --twin-font: ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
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
    --twin-bg: #f3f5f8;
    --twin-surface: #ffffff;
    --twin-surface-2: #eef1f5;
    --twin-line: #d5dce6;
    --twin-ink: #111821;
    --twin-muted: #5a6778;
    --twin-accent: #5b4ee0;
    --twin-accent-ink: #ffffff;
    --twin-ok: #059669;
    --twin-warn: #b45309;
    --twin-crit: #dc2626;
    --twin-future-a: #2563eb;
    --twin-future-b: #db2777;
    --twin-dim: rgb(17 24 33 / .10);
  }
}
:host([theme="light"]) {
  --twin-bg: #f3f5f8; --twin-surface: #ffffff; --twin-surface-2: #eef1f5; --twin-line: #d5dce6;
  --twin-ink: #111821; --twin-muted: #5a6778; --twin-accent: #5b4ee0; --twin-accent-ink: #ffffff;
  --twin-ok: #059669; --twin-warn: #b45309; --twin-crit: #dc2626; --twin-future-a: #2563eb; --twin-future-b: #db2777;
  --twin-dim: rgb(17 24 33 / .10);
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
.brand { display: flex; align-items: center; gap: 10px; margin-right: auto; min-width: 0; flex: 1 1 auto !important; }
.brand > div:last-child { min-width: 0; }
.mark {
  width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex: none;
  background: var(--twin-accent); color: var(--twin-accent-ink);
}
.brand h2 { margin: 0; font-size: 18px; letter-spacing: -0.01em; }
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
.speed button + button { border-left: 1px solid var(--twin-line); }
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
    radial-gradient(ellipse 60% 55% at 50% 52%, color-mix(in srgb, var(--twin-accent) 10%, transparent), transparent 70%),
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
.vswitch button + button { border-left: 1px solid var(--twin-line); }
.vswitch button[aria-pressed="true"] { background: var(--twin-accent); color: var(--twin-accent-ink); }
.vswitch button:disabled { opacity: .4; cursor: not-allowed; }
.view.loading::after {
  content: "Chargement de la 3D…"; position: absolute; left: 12px; bottom: 14px; z-index: 3;
  font: 600 12px var(--twin-mono); color: var(--twin-muted);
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
  position: relative; z-index: 3; margin: 12px 12px 0; display: flex; align-items: center; gap: 10px;
  padding: 9px 10px 9px 14px; border-radius: 12px; font-size: 13.5px;
  background: color-mix(in srgb, var(--twin-surface) 88%, transparent); border: 1px solid var(--twin-line);
  backdrop-filter: blur(6px);
}
.guide b { color: var(--twin-accent); font-family: var(--twin-mono); font-size: 12px; white-space: nowrap; }
.guide span { flex: 1; }
.guide button { background: transparent; border: 0; color: var(--twin-muted); font-size: 12.5px; padding: 4px 6px; }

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
.compare .a { border-left: 4px solid var(--twin-future-a); }
.compare .b { border-left: 4px solid var(--twin-future-b); }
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
.link { background: none; border: 0; color: var(--twin-muted); font-size: 13px; text-decoration: underline; padding: 6px; margin-left: auto; }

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
.action .btn { flex: 1; text-align: left; }
.action .state { font-size: 11.5px; font-family: var(--twin-mono); color: var(--twin-accent); }
.meas { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: end; }
.meas + .meas { margin-top: 8px; }
.meas .n { font-size: 12.5px; color: var(--twin-muted); }
.meas .v { font: 650 14px var(--twin-mono); text-align: right; }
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
.fork-head .ghost { margin-left: auto; }
.futures { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.future { background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 12px; border-top: 4px solid var(--fc); }
.future.fa { --fc: var(--twin-future-a); } .future.fb { --fc: var(--twin-future-b); }
.future .fh { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.future .fh small { font: 700 11.5px var(--twin-mono); color: var(--fc); letter-spacing: .08em; }
.future .fh h4 { margin: 0; font-size: 16px; }
.future canvas { width: 100%; height: 170px; display: block; }
.future .pill { font-size: 12px; padding: 3px 9px 3px 7px; }
.kpis { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14px; background: var(--twin-surface); border-radius: var(--twin-radius); overflow: hidden; }
.kpis th, .kpis td { padding: 9px 12px; border-bottom: 1px solid var(--twin-line); text-align: left; }
.kpis thead th { font-size: 12px; color: var(--twin-muted); font-weight: 650; }
.kpis thead th.ca { color: var(--twin-future-a); } .kpis thead th.cb { color: var(--twin-future-b); }
.kpis td.v { font-family: var(--twin-mono); font-weight: 600; }
.kpis td.best::after { content: "●"; margin-left: 8px; font-size: 10px; vertical-align: 2px; color: var(--twin-accent); }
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
  .futures, .fork-actions { grid-template-columns: minmax(0, 1fr); }
  .compare { grid-template-columns: 1fr; }
  .compare .vs { text-align: center; }
  .brand p { white-space: normal; }
}
@container (max-width: 520px) {
  .app { padding: 8px; gap: 10px; }
  .clock { display: none; }
  .guide { margin: 8px 8px 0; }
  .decision { width: auto; align-self: stretch; margin: 0 8px 8px; padding: 12px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .fx { opacity: .7; }
}
`;
