import { LEVEL_RANK, type Level, type MissionPack } from '../mission/schema';
import { vitrinePack } from '../mission/vitrine';
import { actionLabel, getAction } from '../engine/actions';
import { betterOf, type ForkResult } from '../engine/fork';
import { TwinRuntime, type TwinContext, type TwinEvent } from '../core/runtime';
import { fmtClock, fmtDuration, fmtNumber, fmtTimeOfDay } from '../core/format';
import { drawFuture, drawSpark, drawTimeline, readPalette, type Palette } from './charts';
import { iconSvg, LEVEL_ICON, LEVEL_TEXT } from './icons';
import { Scene, esc } from './scene';
import { styles } from './styles';
import type { TwinView } from './view';

type ViewMode = '2d' | '3d';
const VIEW_KEY = 'et-si.view';

const SPEEDS = [1, 10, 60];
const GUIDE_KEY = 'et-si.guide';
const SLOW_RENDER_MS = 200;

function store(key: string, value?: string): string | null {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible : le guide repart simplement du début */
  }
  return null;
}

/**
 * <et-si-twin> : jumeau numérique « Et si ? ».
 * S'intègre dans n'importe quel site (React, Vue, PHP, HTML statique) via une simple balise.
 *
 * API pour le site hôte :
 *   el.on(fn)                    s'abonner aux événements (renvoie une fonction de désabonnement)
 *   el.getContext()              instantané lisible de la situation
 *   el.request('fork', [a, b])   ouvrir la comparaison de deux décisions
 *   el.request('action', id)     proposer une action : la met en évidence, l'utilisateur confirme lui-même
 *   el.highlight(target)         'led' | 'sensor:<id>' | 'cause:<id>'
 * Chaque événement est aussi publié en DOM : `twin-event` (detail = événement).
 */
export class EtSiTwin extends HTMLElement {
  private _pack: MissionPack = vitrinePack;
  private rt!: TwinRuntime;
  private scene!: TwinView;
  private viewMode: ViewMode = '2d';
  private viewToken = 0;
  private root: ShadowRoot;
  private raf = 0;
  private lastFrame = 0;
  private lastSlow = 0;
  private pal!: Palette;
  private sig: Record<string, string> = {};
  private guideIdx = -1;
  private forkOpen = false;
  private pausedBeforeFork = false;
  private scrubbing = false;
  private reduced = false;
  private unsub: (() => void) | null = null;
  /** Valeurs affichées dans le panneau « Mesures » : elles glissent vers la dernière lecture. */
  private shownMeas: Record<string, number | null> = {};
  private lastFast = 0;
  private slowShown = false;
  private alertIds = new Set<string>();

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  static get observedAttributes() {
    return ['seed'];
  }

  get pack() {
    return this._pack;
  }
  set pack(p: MissionPack) {
    this._pack = p;
    if (this.isConnected) this.mount();
  }

  connectedCallback() {
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mount();
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.raf);
    this.unsub?.();
    this.scene?.dispose();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.mount();
  }

  // ---------------------------------------------------------------- API publique

  on(fn: (e: TwinEvent) => void) {
    return this.rt.on(fn);
  }

  getContext(): TwinContext {
    return this.rt.getContext();
  }

  request(kind: 'fork' | 'action', arg: string | [string, string]) {
    if (kind === 'fork' && Array.isArray(arg)) this.openFork(arg[0], arg[1]);
    if (kind === 'action' && typeof arg === 'string') {
      const btn = this.root.querySelector<HTMLButtonElement>(`[data-act="${CSS.escape(arg)}"]`);
      btn?.focus();
      btn?.classList.add('reco');
    }
  }

  highlight(target: string) {
    this.scene.highlight(target);
  }

  // ---------------------------------------------------------------- Montage

  private mount() {
    cancelAnimationFrame(this.raf);
    this.unsub?.();
    this.scene?.dispose();
    const seedAttr = Number(this.getAttribute('seed'));
    this.rt = new TwinRuntime(this._pack, Number.isFinite(seedAttr) && this.hasAttribute('seed') ? seedAttr : undefined);
    this.scene = this.make2D();
    this.viewMode = '2d';
    this.sig = {};
    this.shownMeas = {};
    this.alertIds = new Set();
    this.slowShown = false;
    this.forkOpen = false;
    this.render();
    if (!this.reduced) {
      const app = this.$('.app');
      app.classList.add('intro');
      setTimeout(() => app.classList.remove('intro'), 1800);
    }
    this.unsub = this.rt.on((e) => this.onEvent(e));
    const saved = store(GUIDE_KEY);
    this.setGuide(saved === 'done' ? -1 : 0);
    // 3D par défaut sur grand écran ; 2D sur téléphone et si l'utilisateur préfère réduire les animations.
    const pref = store(VIEW_KEY) as ViewMode | null;
    const want: ViewMode = pref ?? (!this.reduced && this.clientWidth >= 760 ? '3d' : '2d');
    if (want === '3d') void this.setView('3d');
    else this.renderViewSwitch();
    this.lastFrame = performance.now();
    const loop = (now: number) => {
      this.rt.advance((now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.renderFast();
      if (now - this.lastSlow > SLOW_RENDER_MS) {
        this.lastSlow = now;
        this.renderSlow();
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Heure affichée : heure du musée si le pack en a une, sinon temps écoulé (T+). */
  private clk(t: number, short = false): string {
    const start = this._pack.sim.clockStartS;
    if (start === undefined) return short ? fmtClock(t).slice(2) : fmtClock(t);
    return fmtTimeOfDay(start + t, !short);
  }

  private $<T extends Element = HTMLElement>(sel: string): T {
    return this.root.querySelector(sel) as T;
  }

  private render() {
    const p = this._pack;
    const chips = Object.entries(p.causes)
      .map(
        ([id, c]) => `
        <button class="cause" data-cause="${id}" aria-pressed="false" title="${esc(c.hint)}">
          <span class="ic">${iconSvg(c.icon, 20)}</span>${esc(c.label)}
        </button>`,
      )
      .join('');
    const meas = Object.entries(p.sensors)
      .map(
        ([id, s]) => `
        <div class="meas" data-meas="${id}">
          <span class="n">${esc(s.label)}</span><span class="v">— ${esc(s.unit)}</span>
          <canvas aria-hidden="true"></canvas>
        </div>`,
      )
      .join('');

    this.root.innerHTML = `
      <style>${styles}</style>
      <div class="app" part="app">
        <header class="head">
          <div class="brand">
            <div class="mark">${iconSvg('fork', 22)}</div>
            <div><h2>Et si ?</h2><p>${esc(p.meta.objectName)} · ${esc(p.meta.tagline)}</p></div>
          </div>
          <span class="pill lvl-normal" id="level" role="status" aria-label="État de l’objet"></span>
          <span class="sim-badge" title="Toutes les mesures affichées sont simulées : aucun matériel n’est connecté.">SIMULÉ</span>
          <span class="clock" id="clock" aria-label="Temps simulé"></span>
          <div class="speed" role="group" aria-label="Vitesse de la simulation">
            <button id="play"></button>
            ${SPEEDS.map((s) => `<button data-speed="${s}" aria-pressed="false" aria-label="Vitesse fois ${s}">×${s}</button>`).join('')}
          </div>
          <button class="ghost" id="guideBtn">${iconSvg('question', 16)}Guide</button>
          <button class="ghost" id="resetBtn">${iconSvg('reset', 16)}Recommencer</button>
        </header>

        <section class="palette" aria-label="Perturbations à poser dans la scène">
          <h3>Perturber</h3>
          ${chips}
          ${
            p.overshoot
              ? `<h3 class="ov-h">Tester le seuil</h3>
          <button class="overshoot" id="overshootBtn" title="${esc(p.overshoot.hint)}">
            <span class="ic">${iconSvg('critical', 20)}</span>Simuler un dépassement
            <small>${esc(p.overshoot.label)}</small>
          </button>`
              : ''
          }
        </section>

        <section class="stage" id="stage" aria-label="Scène du jumeau numérique">
          <div class="guide" id="guide" hidden></div>
          <div class="view" id="view">
            <div class="vswitch" role="group" aria-label="Représentation de l’objet">
              <button data-view="2d" aria-pressed="false">2D</button><button data-view="3d" aria-pressed="false">3D</button>
            </div>
          </div>
          <div class="decision" id="decision" role="dialog" aria-labelledby="dTitle" hidden></div>
        </section>

        <aside class="side">
          <div class="card"><h3>Situation</h3><div class="alerts" id="alerts"></div></div>
          <div class="card"><h3>Agir</h3><div class="actions" id="actions"></div></div>
          <div class="card">
            <h3>Mesures reçues par radio</h3>
            ${meas}
            <details class="raw" id="rawBox"><summary>Dernier message radio (format MQTT)</summary><pre id="raw"></pre></details>
          </div>
          <div class="card"><h3>Journal</h3><ul class="log" id="log"></ul></div>
        </aside>

        <section class="timeline" aria-label="Frise du temps">
          <div class="top"><h3>Frise du temps</h3><span>Fais glisser pour revenir en arrière et rejouer une décision</span></div>
          <div class="track">
            <canvas aria-hidden="true"></canvas>
            <div class="cursor"><b></b></div>
            <input type="range" id="scrub" min="0" max="1" step="1" value="1" aria-label="Remonter le temps">
          </div>
        </section>

        <div class="fork" id="fork" role="dialog" aria-modal="true" aria-labelledby="fTitle" hidden></div>
        <div class="sr" aria-live="polite" id="live"></div>
        <div class="sr" aria-live="assertive" id="liveA"></div>
      </div>`;

    this.$('#view').prepend(this.scene.el);
    this.pal = readPalette(this);
    this.bindControls();
    this.bindMicro();
    this.renderSlow();
    this.renderFast();
  }

  // ---------------------------------------------------------------- Vue 2D / 3D

  private make2D(): TwinView {
    return new Scene(this._pack, (id) => this.rt.input({ type: 'removeCause', id }), this.reduced);
  }

  /** Remplace la vue avec une transition : l'ancienne se dissout, la nouvelle se matérialise. */
  private swapView(next: TwinView) {
    const host = this.$('#view');
    const old = this.scene;
    this.scene = next;
    host.prepend(next.el);
    this.slowShown = false;
    if (this.reduced || !old) {
      old?.dispose();
      return;
    }
    const oldEl = old.el as HTMLElement;
    oldEl.classList.add('view-leave');
    (next.el as HTMLElement).classList.add('view-enter');
    host.classList.add('swapping');
    setTimeout(() => {
      old.dispose();
      (next.el as HTMLElement).classList.remove('view-enter');
      host.classList.remove('swapping');
    }, 650);
  }

  /** Bascule de représentation. La 3D (Three.js) n'est téléchargée qu'au premier passage en 3D. */
  private async setView(mode: ViewMode) {
    const token = ++this.viewToken;
    const host = this.$('#view');
    if (mode === this.viewMode && this.scene) {
      // Retour à la vue courante pendant un chargement de la 3D : le chargement est abandonné.
      host.classList.remove('loading');
      this.renderViewSwitch();
      return;
    }
    let next: TwinView;
    if (mode === '3d') {
      host.classList.add('loading');
      try {
        const { Scene3D } = await import('./scene3d');
        if (token !== this.viewToken) return;
        next = new Scene3D(this._pack, (id) => this.rt.input({ type: 'removeCause', id }), readPalette(this), this.reduced);
      } catch (err) {
        console.warn('[et-si] 3D indisponible, retour à la 2D', err);
        host.classList.remove('loading');
        host.dataset.failed = '1';
        this.announce('La vue 3D n’est pas disponible sur cet appareil : affichage en 2D.', false);
        if (this.viewMode === '2d') {
          this.renderViewSwitch();
          return;
        }
        mode = '2d';
        next = this.make2D();
      }
      host.classList.remove('loading');
    } else {
      next = this.make2D();
    }
    this.swapView(next);
    this.viewMode = mode;
    this.renderViewSwitch();
  }

  private renderViewSwitch() {
    const host = this.$('#view');
    host.dataset.mode = this.viewMode;
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.view === this.viewMode));
      if (b.dataset.view === '3d' && host.dataset.failed === '1') {
        b.disabled = true;
        b.title = 'WebGL indisponible sur cet appareil';
      }
    });
  }

  // ---------------------------------------------------------------- Contrôles

  private bindControls() {
    this.$('#play').addEventListener('click', () => {
      if (this.forkOpen) return;
      this.rt.paused = !this.rt.paused;
      this.renderControls();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
      b.addEventListener('click', () => {
        this.rt.speed = Number(b.dataset.speed);
        this.renderControls();
      }),
    );
    this.$('#resetBtn').addEventListener('click', () => {
      this.closeFork(false);
      this.rt.reset();
      this.scene.reset();
      this.sig = {};
    });
    this.$('#guideBtn').addEventListener('click', () => this.setGuide(0));
    this.root.querySelector('#overshootBtn')?.addEventListener('click', () => {
      if (this.forkOpen) this.closeFork(false);
      this.rt.overshoot();
      this.renderControls();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.addEventListener('click', () => {
        const mode = b.dataset.view as ViewMode;
        store(VIEW_KEY, mode);
        void this.setView(mode);
      }),
    );

    this.root.querySelectorAll<HTMLButtonElement>('[data-cause]').forEach((chip) => this.bindChip(chip));

    const scrub = this.$<HTMLInputElement>('#scrub');
    const cursor = this.$('.track .cursor');
    const showCursor = () => {
      const min = Number(scrub.min);
      const max = Number(scrub.max);
      const v = Number(scrub.value);
      cursor.style.display = 'block';
      cursor.style.left = `${((v - min) / Math.max(max - min, 1)) * 100}%`;
      cursor.querySelector('b')!.textContent = this.clk(v);
    };
    scrub.addEventListener('pointerdown', () => (this.scrubbing = true));
    scrub.addEventListener('focus', () => (this.scrubbing = true));
    scrub.addEventListener('input', showCursor);
    scrub.addEventListener('change', () => {
      const v = Number(scrub.value);
      cursor.style.display = 'none';
      this.scrubbing = false;
      if (v < this.rt.state.t - 1) this.rt.rewind(v);
    });
    scrub.addEventListener('blur', () => {
      this.scrubbing = false;
      cursor.style.display = 'none';
    });

    this.$('#alerts').addEventListener('click', (e) => this.onActionClick(e));
    this.$('#actions').addEventListener('click', (e) => this.onActionClick(e));
    this.$('#decision').addEventListener('click', (e) => this.onDecisionClick(e));
    this.$('#fork').addEventListener('click', (e) => this.onForkClick(e));
    this.$('#guide').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-guide-skip]')) {
        store(GUIDE_KEY, 'done');
        this.setGuide(-1);
      }
    });
    this.root.addEventListener('keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (ke.key !== 'Escape') return;
      if (this.forkOpen) this.closeFork(true);
      else if (this.rt.pendingDecision) this.rt.dismissDecision();
    });
  }

  /** Micro-interactions : onde lumineuse qui part du point de clic sur chaque bouton. */
  private bindMicro() {
    if (this.reduced) return;
    this.root.addEventListener('pointerdown', (e) => {
      const pe = e as PointerEvent;
      const b = (pe.target as HTMLElement).closest<HTMLElement>('button, select');
      if (!b || (b as HTMLButtonElement).disabled || b.tagName === 'SELECT' || b.classList.contains('elab3d')) return;
      const r = b.getBoundingClientRect();
      const d = Math.hypot(r.width, r.height) * 2;
      const s = document.createElement('span');
      s.className = 'ripple';
      s.style.cssText = `width:${d}px;height:${d}px;left:${pe.clientX - r.left - d / 2}px;top:${pe.clientY - r.top - d / 2}px`;
      b.appendChild(s);
      setTimeout(() => s.remove(), 650);
    });
  }

  /** Injection : une perturbation s'envole de sa pastille et plonge dans la scène. */
  private inject(id: string) {
    if (this.reduced) return;
    const chip = this.$(`[data-cause="${CSS.escape(id)}"] .ic`);
    const stage = this.$('#view');
    if (!chip || !stage) return;
    const app = this.$('.app').getBoundingClientRect();
    const a = chip.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - app.left;
    const y0 = a.top + a.height / 2 - app.top;
    const x1 = b.left + b.width / 2 - app.left;
    const y1 = b.top + b.height * 0.62 - app.top;
    const orb = document.createElement('div');
    orb.className = 'orb';
    orb.innerHTML = iconSvg(this._pack.causes[id]?.icon ?? 'bolt', 16);
    this.$('.app').appendChild(orb);
    const mx = (x0 + x1) / 2;
    const my = Math.min(y0, y1) - 70;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const x = (1 - u) ** 2 * x0 + 2 * (1 - u) * u * mx + u * u * x1;
      const y = (1 - u) ** 2 * y0 + 2 * (1 - u) * u * my + u * u * y1;
      const sc = u < 0.85 ? 1 + 0.25 * Math.sin(u * Math.PI) : 1.2 - (u - 0.85) * 7;
      frames.push({ transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${Math.max(0.1, sc)})`, opacity: u > 0.9 ? 0 : 1 });
    }
    orb.animate(frames, { duration: 620, easing: 'cubic-bezier(.45,0,.25,1)' }).onfinish = () => {
      orb.remove();
      const st = this.$('#stage');
      st.classList.remove('impact');
      void st.offsetWidth;
      st.classList.add('impact');
    };
  }

  /** Perturbation : glisser-déposer dans la scène, ou simple clic / Entrée (alternative accessible). */
  private bindChip(chip: HTMLButtonElement) {
    const id = chip.dataset.cause!;
    let start: { x: number; y: number } | null = null;
    let ghost: HTMLElement | null = null;
    let dragged = false;
    const stage = this.$('#stage');
    const overStage = (x: number, y: number) => {
      const r = stage.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };

    chip.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY };
      dragged = false;
      chip.setPointerCapture(e.pointerId);
    });
    chip.addEventListener('pointermove', (e) => {
      if (!start) return;
      if (!dragged && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
        dragged = true;
        ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.innerHTML = `${iconSvg(this._pack.causes[id].icon, 16)}${esc(this._pack.causes[id].label)}`;
        this.$('.app').appendChild(ghost);
      }
      if (ghost) {
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
        stage.classList.toggle('drop', overStage(e.clientX, e.clientY));
      }
    });
    const end = (e: PointerEvent, cancelled: boolean) => {
      if (dragged && !cancelled && overStage(e.clientX, e.clientY)) this.toggleCause(id, true);
      ghost?.remove();
      ghost = null;
      stage.classList.remove('drop');
      start = null;
    };
    chip.addEventListener('pointerup', (e) => end(e, false));
    chip.addEventListener('pointercancel', (e) => end(e, true));
    chip.addEventListener('click', () => {
      if (dragged) {
        dragged = false;
        return;
      }
      this.toggleCause(id);
    });
  }

  private toggleCause(id: string, forceAdd = false) {
    const def = this._pack.causes[id];
    if (!def) return;
    if (!def.fault && !forceAdd && this.rt.state.causes.includes(id)) {
      this.rt.input({ type: 'removeCause', id });
    } else {
      this.rt.input({ type: 'addCause', id });
    }
  }

  private onActionClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t.dataset.act) this.rt.input({ type: 'action', id: t.dataset.act });
    if (t.dataset.cancel) this.rt.input({ type: 'cancelAction', id: t.dataset.cancel });
  }

  // ---------------------------------------------------------------- Événements du jumeau

  private onEvent(e: TwinEvent) {
    this.dispatchEvent(new CustomEvent('twin-event', { detail: e, bubbles: true, composed: true }));
    switch (e.type) {
      case 'telemetry':
        this.scene.pulse(false, this.reduced);
        break;
      case 'packet.lost':
        this.scene.pulse(true, this.reduced);
        break;
      case 'alert.raised':
        this.announce(`${e.level === 'critical' ? 'Critique' : 'Incident'} : ${e.title}. ${e.message}`, e.level === 'critical');
        break;
      case 'cause.added':
        this.inject(e.id);
        break;
      case 'overshoot': {
        this.announce(`Dépassement simulé : ${this._pack.overshoot?.label ?? ''}.`, true);
        if (this.reduced) break;
        const st = this.$('#stage');
        st.classList.remove('impact');
        void st.offsetWidth;
        st.classList.add('impact');
        break;
      }
      case 'action.auto':
        this.announce(`Réflexe automatique de l’objet : ${actionLabel(this._pack, e.id)}.`, true);
        break;
      case 'state.changed': {
        if (this.reduced) break;
        const st = this.$('#stage');
        st.classList.remove('recover', 'alarm');
        void st.offsetWidth;
        st.classList.add(e.to === 'normal' ? 'recover' : 'alarm');
        break;
      }
      case 'decision.requested':
        this.sig.decision = '';
        this.announce(`Décision à prendre : ${e.title}. Le temps ralentit.`, false);
        break;
      case 'rewound':
        this.$('#decision').hidden = true;
        this.scene.reset();
        this.sig = {};
        break;
    }
    if (this.guideIdx >= 0) {
      const step = this._pack.guide[this.guideIdx];
      if (step && step.until === e.type) this.setGuide(this.guideIdx + 1);
    }
  }

  private announce(text: string, assertive: boolean) {
    const el = this.$(assertive ? '#liveA' : '#live');
    el.textContent = '';
    requestAnimationFrame(() => (el.textContent = text));
  }

  private setGuide(i: number) {
    const g = this.$('#guide');
    const steps = this._pack.guide;
    if (i < 0 || i >= steps.length) {
      this.guideIdx = -1;
      g.hidden = true;
      if (i >= steps.length) store(GUIDE_KEY, 'done');
      return;
    }
    this.guideIdx = i;
    const last = steps[i].until === 'manual';
    g.hidden = false;
    g.innerHTML = `<b>${i + 1}/${steps.length}</b><span>${esc(steps[i].text)}</span><button data-guide-skip>${last ? 'Terminer' : 'Passer le guide'}</button>`;
  }

  // ---------------------------------------------------------------- Rendu

  private sensorLevels(): Record<string, Level | null> {
    const out: Record<string, Level | null> = {};
    for (const k of Object.keys(this._pack.sensors)) out[k] = null;
    for (const r of this._pack.rules) {
      if (!this.rt.state.alerts[r.id]?.active) continue;
      for (const k of [r.when.sensor, r.also?.sensor]) {
        if (k && (!out[k] || LEVEL_RANK[r.level] > LEVEL_RANK[out[k]!])) out[k] = r.level;
      }
    }
    return out;
  }

  private renderFast() {
    const s = this.rt.state;
    const now = performance.now();
    const dt = Math.min((now - (this.lastFast || now)) / 1000, 0.1);
    this.lastFast = now;
    this.$('#clock').innerHTML = `<b>${this.clk(s.t)}</b>`;
    const stage = this.$('#stage');
    stage.classList.toggle('slow', this.rt.slowMo);
    stage.dataset.level = s.level;
    if (this.slowShown !== this.rt.slowMo) {
      this.slowShown = this.rt.slowMo;
      this.scene.setSlow?.(this.rt.slowMo);
    }
    this.scene.update(s, this.sensorLevels());
    // Mesures : le chiffre « roule » vers la nouvelle lecture.
    for (const [id, def] of Object.entries(this._pack.sensors)) {
      const v = s.lastMsg?.readings[id];
      const row = this.$(`[data-meas="${id}"] .v`);
      if (!row) continue;
      if (v === undefined) {
        this.shownMeas[id] = null;
        row.textContent = `— ${def.unit}`;
        continue;
      }
      const cur = this.shownMeas[id];
      let next = cur === null || cur === undefined || this.reduced ? v : cur + (v - cur) * (1 - Math.exp(-dt * 7));
      if (Math.abs(next - v) < 0.5 * 10 ** -def.decimals) next = v;
      if (cur !== undefined && cur !== null && Math.abs(v - cur) >= 10 ** -def.decimals && row.dataset.trend !== (v > cur ? 'up' : 'down')) {
        row.dataset.trend = v > cur ? 'up' : 'down';
      }
      if (next === v) delete row.dataset.trend;
      this.shownMeas[id] = next;
      row.textContent = `${fmtNumber(next, def.decimals)} ${def.unit}`;
    }
  }

  private renderSlow() {
    this.renderControls();
    this.renderLevel();
    this.renderAlerts();
    this.renderActions();
    this.renderMeasures();
    this.renderLog();
    this.renderTimeline();
    this.renderDecision();
    this.renderChips();
  }

  private changed(key: string, sig: string) {
    if (this.sig[key] === sig) return false;
    this.sig[key] = sig;
    return true;
  }

  private renderControls() {
    const play = this.$('#play');
    const paused = this.rt.paused;
    play.innerHTML = iconSvg(paused ? 'play' : 'pause', 16);
    play.setAttribute('aria-label', paused ? 'Reprendre' : 'Pause');
    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
      b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === this.rt.speed)),
    );
  }

  private renderLevel() {
    const l = this.rt.state.level;
    if (!this.changed('level', l)) return;
    const el = this.$('#level');
    el.className = `pill lvl-${l}${this.reduced || !this.sig.levelSeen ? '' : ' pop'}`;
    el.innerHTML = `${iconSvg(LEVEL_ICON[l], 16)}${LEVEL_TEXT[l]}`;
    this.sig.levelSeen = '1';
  }

  private renderChips() {
    const causes = this.rt.state.causes;
    if (!this.changed('chips', causes.join())) return;
    this.root.querySelectorAll<HTMLButtonElement>('[data-cause]').forEach((c) => {
      const on = causes.includes(c.dataset.cause!);
      c.setAttribute('aria-pressed', String(on));
    });
  }

  private renderAlerts() {
    const ctx = this.rt.getContext();
    const applied = new Set(ctx.actions);
    const levelOf = (id: string): Level =>
      id.startsWith('suspect:') ? 'incident' : (this._pack.rules.find((r) => r.id === id)?.level ?? 'incident');
    const list = ctx.alerts
      .map((a) => ({ ...a, level: levelOf(a.id) }))
      .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
    const sig = list.map((a) => a.id).join() + '|' + [...applied].join();
    if (!this.changed('alerts', sig)) return;
    const box = this.$('#alerts');
    if (!list.length) {
      box.innerHTML = `<div class="calm">${iconSvg('check', 18)}Tout est normal. Perturbe l’environnement pour voir l’objet réagir.</div>`;
      return;
    }
    const seen = this.alertIds;
    this.alertIds = new Set(list.map((a) => a.id));
    box.innerHTML = list
      .map((a) => {
        const reco = a.recommend.find((r) => !applied.has(r));
        return `<div class="alert lvl-${a.level}${seen.has(a.id) ? '' : ' fresh'}">
          ${iconSvg(LEVEL_ICON[a.level], 18, LEVEL_TEXT[a.level])}
          <div><div class="t">${esc(a.title)}</div><div class="m">${esc(a.message)}</div></div>
          ${reco ? `<div class="act"><button class="btn reco" data-act="${esc(reco)}">Conseillé : ${esc(actionLabel(this._pack, reco))}</button></div>` : ''}
        </div>`;
      })
      .join('');
  }

  private renderActions() {
    const s = this.rt.state;
    const sig = s.applied.join() + '|' + s.pending.map((p) => p.action).join();
    if (!this.changed('actions', sig)) return;
    this.$('#actions').innerHTML = Object.entries(this._pack.actions)
      .map(([id, a]) => {
        const on = s.applied.includes(id);
        const pending = s.pending.some((p) => p.action === id);
        const state = on ? 'en cours' : pending ? 'démarrage…' : '';
        return `<div class="action">
          <button class="btn" data-act="${id}" title="${esc(a.hint)}" ${on || pending ? 'disabled' : ''}>${esc(a.label)}</button>
          ${state ? `<span class="state">${state}</span><button class="ghost" data-cancel="${id}">Arrêter</button>` : ''}
        </div>`;
      })
      .join('');
  }

  private renderMeasures() {
    const s = this.rt.state;
    const beat = this.reduced ? null : 0.5 + 0.5 * Math.sin(performance.now() / 380);
    for (const id of Object.keys(this._pack.sensors)) {
      const row = this.$(`[data-meas="${id}"]`);
      const color = s.sensors[id].suspect ? this.pal.warn : this.pal.accent;
      drawSpark(row.querySelector('canvas')!, this.rt.series[id], s.t, 600, color, this.pal, beat);
    }
    const box = this.$<HTMLDetailsElement>('#rawBox');
    if (box.open) this.$('#raw').textContent = s.lastMsg ? JSON.stringify(s.lastMsg, null, 2) : 'Aucun message reçu pour l’instant.';
  }

  private renderLog() {
    const log = this.rt.log;
    const lastT = log.length ? log[log.length - 1].t : -1;
    const prevLen = Number(this.sig.log?.split('|')[0] ?? log.length);
    if (!this.changed('log', `${log.length}|${lastT}`)) return;
    const fresh = Math.max(0, Math.min(log.length - prevLen, 40));
    this.$('#log').innerHTML = log
      .slice(-40)
      .reverse()
      .map((l, i) => `<li${i < fresh ? ' class="fresh"' : ''}><time>${this.clk(l.t, true)}</time><span class="k-${l.kind}${l.level ? ` l-${l.level}` : ''}">${esc(l.text)}</span></li>`)
      .join('');
  }

  private renderTimeline() {
    const s = this.rt.state;
    const from = this.rt.earliestT;
    const to = Math.max(s.t, from + 60);
    const scrub = this.$<HTMLInputElement>('#scrub');
    if (!this.scrubbing) {
      scrub.min = String(Math.floor(from));
      scrub.max = String(Math.ceil(to));
      scrub.value = String(Math.floor(s.t));
      scrub.setAttribute('aria-valuetext', this.clk(s.t));
    }
    const marks = this.rt.log.map((l) => ({ t: l.t, kind: l.kind }));
    drawTimeline(this.$<HTMLCanvasElement>('.track canvas'), this.rt.levelTrack, marks, from, to, this.pal);
  }

  // ---------------------------------------------------------------- Moment de bascule

  private renderDecision() {
    const d = this.rt.pendingDecision;
    const box = this.$('#decision');
    if (!d || this.forkOpen) {
      if (!box.hidden) box.hidden = true;
      if (!d) this.sig.decision = '';
      return;
    }
    if (!this.changed('decision', d.alertId) && !box.hidden) return;
    const p = this._pack;
    const opts = d.options;
    const a = d.recommended;
    const b = opts.includes('wait') && a !== 'wait' ? 'wait' : (opts.find((o) => o !== a) ?? a);
    const select = (name: string, sel: string) =>
      `<select id="${name}" class="${name === 'optA' ? 'a' : 'b'}" aria-label="${name === 'optA' ? 'Décision du futur A' : 'Décision du futur B'}">${opts
        .map((o) => `<option value="${esc(o)}" ${o === sel ? 'selected' : ''}>${esc(actionLabel(p, o))}</option>`)
        .join('')}</select>`;
    box.innerHTML = `
      <div class="eyebrow">Moment de bascule · le temps ralentit</div>
      <h4 id="dTitle">${esc(d.title)}</h4>
      <p>${esc(d.message)}</p>
      <div class="advice">Conseil de l’objet : <b>${esc(actionLabel(p, a))}</b>. ${esc(getAction(p, a)?.hint ?? '')}</div>
      <div class="compare">${select('optA', a)}<span class="vs">CONTRE</span>${select('optB', b)}</div>
      <button class="primary" data-compare>${iconSvg('fork', 18)}Et si… ? Comparer deux futurs</button>
      <div class="row" style="margin-top:10px">
        ${opts.map((o) => `<button class="btn${o === a ? ' reco' : ''}" data-choose="${esc(o)}">${esc(actionLabel(p, o))}</button>`).join('')}
        <button class="link" data-later>Plus tard</button>
      </div>`;
    const wasHidden = box.hidden;
    box.hidden = false;
    if (wasHidden) {
      this.$<HTMLButtonElement>('[data-compare]').focus({ preventScroll: true });
      box.scrollIntoView({ block: 'nearest', behavior: this.reduced ? 'auto' : 'smooth' });
    }
  }

  private onDecisionClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t.dataset.compare !== undefined) {
      this.openFork(this.$<HTMLSelectElement>('#optA').value, this.$<HTMLSelectElement>('#optB').value);
    } else if (t.dataset.choose) {
      this.rt.input({ type: 'action', id: t.dataset.choose });
    } else if (t.dataset.later !== undefined) {
      this.rt.dismissDecision();
    }
  }

  // ---------------------------------------------------------------- Futurs parallèles

  private openFork(a: string, b: string) {
    if (this.forkOpen) return;
    this.forkOpen = true;
    this.pausedBeforeFork = this.rt.paused;
    this.rt.paused = true;
    const result = this.rt.compare(a, b);
    this.$('#decision').hidden = true;
    this.renderFork(result);
  }

  private renderFork(r: ForkResult) {
    const p = this._pack;
    const box = this.$('#fork');
    const wv = p.world[r.focus];
    const thresholds = p.rules
      .filter((x) => x.when.kind === 'threshold' && p.sensors[x.when.sensor].measures === r.focus)
      .map((x) => ({ v: (x.when.kind === 'threshold' ? (x.when.above ?? x.when.below) : 0) ?? 0, level: x.level as Level }));
    let min = Infinity;
    let max = -Infinity;
    for (const q of [...r.a.trace, ...r.b.trace]) {
      min = Math.min(min, q.v);
      max = Math.max(max, q.v);
    }
    for (const th of thresholds) {
      if (th.v <= max * 1.35 + 1) max = Math.max(max, th.v);
    }
    const pad = Math.max((max - min) * 0.1, 1);
    const range = {
      min: Math.max(Math.floor(min - pad), wv.min ?? -Infinity),
      max: Math.min(Math.ceil(max + pad), wv.max ?? Infinity),
    };

    const fmtKpi = (id: string, v: number | null) => {
      const k = p.kpis.find((x) => x.id === id)!;
      if (k.compute === 'timeToCritical') return v === null ? 'jamais' : `après ${fmtDuration(v)}`;
      if (v === null) return '—';
      if (k.format === 'duration') return v < 0.5 ? 'aucun' : fmtDuration(v);
      if (k.format === 'percent') return `${fmtNumber(v, k.decimals ?? 0)} %`;
      return `${fmtNumber(v, k.decimals ?? 0)}${k.unit ? ` ${k.unit}` : ''}`;
    };
    const rows = p.kpis
      .map((k, i) => {
        const va = r.a.kpis[k.id];
        const vb = r.b.kpis[k.id];
        const best = betterOf(k, va, vb);
        const cell = (v: number | null, side: 'a' | 'b') =>
          `<td class="v${best === side ? ' best' : ''}">${fmtKpi(k.id, v)}${best === side ? '<span class="sr"> (meilleur sur ce critère)</span>' : ''}</td>`;
        return `<tr class="reveal" style="animation-delay:${this.reduced ? 0 : 1.7 + i * 0.09}s"><th scope="row">${esc(k.label)}</th>${cell(va, 'a')}${cell(vb, 'b')}</tr>`;
      })
      .join('');
    const la = actionLabel(p, r.a.action);
    const lb = actionLabel(p, r.b.action);
    const pill = (l: Level) => `<span class="pill lvl-${l}">${iconSvg(LEVEL_ICON[l], 14)}${LEVEL_TEXT[l]}</span>`;

    const split = this.reduced
      ? ''
      : `<div class="split" aria-hidden="true">
          <svg viewBox="0 0 400 200" preserveAspectRatio="none">
            <path class="trunk" pathLength="1" vector-effect="non-scaling-stroke" d="M0 100 L170 100"/>
            <path class="br ba" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 45 400 45"/>
            <path class="br bb" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 155 400 155"/>
          </svg>
          <i class="node"></i>
          <b class="lbl la">A</b><b class="lbl lb">B</b>
        </div>`;

    box.innerHTML = `${split}
      <div class="fork-head">
        <div>
          <h3 id="fTitle" tabindex="-1">Et si… ? Deux futurs à partir de ${this.clk(r.t0)}</h3>
          <p>${esc(wv.label)} sur les ${fmtDuration(r.horizonS)} à venir. Le présent est en pause.</p>
        </div>
        <button class="ghost" data-fork-close>${iconSvg('close', 16)}Revenir</button>
      </div>
      <div class="futures">
        <div class="future fa">
          <div class="fh"><div><small>FUTUR A</small><h4>${esc(la)}</h4></div>${pill(r.a.finalLevel)}</div>
          <canvas id="cA" role="img" aria-label="Évolution de ${esc(wv.label)} si : ${esc(la)}"></canvas>
        </div>
        <div class="future fb">
          <div class="fh"><div><small>FUTUR B</small><h4>${esc(lb)}</h4></div>${pill(r.b.finalLevel)}</div>
          <canvas id="cB" role="img" aria-label="Évolution de ${esc(wv.label)} si : ${esc(lb)}"></canvas>
        </div>
      </div>
      <table class="kpis">
        <thead><tr><th scope="col">Bilan sur ${fmtDuration(r.horizonS)}</th><th scope="col" class="ca">A · ${esc(la)}</th><th scope="col" class="cb">B · ${esc(lb)}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="fork-foot">Mêmes conditions de départ, même hasard : seule la décision change. ● = meilleur sur ce critère. Pas de verdict automatique : chaque option a un coût, à toi de trancher.</p>
      <div class="fork-actions">
        <button class="primary pa" data-apply="${esc(r.a.action)}">Appliquer A : ${esc(la)}</button>
        <button class="primary pb" data-apply="${esc(r.b.action)}">Appliquer B : ${esc(lb)}</button>
      </div>`;
    box.hidden = false;
    this.$<HTMLElement>('#fTitle').focus({ preventScroll: true });

    const cA = this.$<HTMLCanvasElement>('#cA');
    const cB = this.$<HTMLCanvasElement>('#cB');
    const draw = (prog: number) => {
      drawFuture(cA, r.a.trace, r.horizonS, range, thresholds, wv.unit, prog, this.pal, fmtDuration);
      drawFuture(cB, r.b.trace, r.horizonS, range, thresholds, wv.unit, prog, this.pal, fmtDuration);
    };
    if (this.reduced) {
      draw(1);
      return;
    }
    // Les courbes commencent à se tracer quand la bifurcation a fini de se dessiner.
    draw(0);
    const t0 = performance.now() + 750;
    const anim = (now: number) => {
      if (!this.forkOpen) return;
      const k = Math.min(1, Math.max(0, (now - t0) / 1400));
      draw(1 - (1 - k) ** 2);
      if (k < 1) requestAnimationFrame(anim);
    };
    requestAnimationFrame(anim);
  }

  private onForkClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t.dataset.apply) {
      this.closeFork(false);
      this.rt.applyFuture(t.dataset.apply);
    } else if (t.dataset.forkClose !== undefined) {
      this.closeFork(true);
    }
  }

  private closeFork(backToDecision: boolean) {
    if (!this.forkOpen) return;
    this.forkOpen = false;
    this.rt.paused = this.pausedBeforeFork;
    this.$('#fork').hidden = true;
    this.sig.decision = '';
    if (backToDecision) {
      this.renderDecision();
      this.$<HTMLButtonElement>('[data-compare]')?.focus({ preventScroll: true });
    }
  }
}

if (!customElements.get('et-si-twin')) customElements.define('et-si-twin', EtSiTwin);
