import { LEVEL_RANK, type Level, type MissionPack } from '../mission/schema';
import { vitrinePack } from '../mission/vitrine';
import { actionLabel, getAction } from '../engine/actions';
import { betterOf, type ForkResult } from '../engine/fork';
import { TwinRuntime, type TwinContext, type TwinEvent } from '../core/runtime';
import { fmtClock, fmtDuration, fmtNumber, fmtTimeOfDay } from '../core/format';
import { drawFuture, drawSpark, drawTimeline, readPalette, type Palette } from './charts';
import { iconSvg, LEVEL_ICON } from './icons';
import { Scene, esc } from './scene';
import { styles } from './styles';
import type { TwinView } from './view';
import { Sound } from './sound';
import { isRtl, setLang, tr } from '../core/i18n';
import { localizePack } from '../mission/localize';
import '../mission/vitrine.i18n';

const lvlText = (l: Level | 'recover') => tr(`lvl.${l}`);

type ViewMode = '2d' | '3d';
/** Clé renouvelée : un ancien choix « 2D » mémorisé n'empêche plus la 3D de s'ouvrir par défaut. */
const VIEW_KEY = 'et-si.view.v2';

const SPEEDS = [1, 10, 60];
const GUIDE_KEY = 'et-si.guide';
const SLOW_RENDER_MS = 200;
const SOUND_KEY = 'et-si.sound';
/** Durée d'affichage de l'état « Récupération » après le retour au calme (ms réelles). */
const RECOVER_MS = 7000;
/** L'objet sonne tant que le risque dure : souvent en danger, de temps en temps en vigilance (ms réelles). */
const ALARM_EVERY_MS: Partial<Record<Level, number>> = { critical: 2200, incident: 9000 };
/** Élément du composant mis en évidence par une étape du guide. */
const GUIDE_TARGETS: Record<string, string> = {
  overshoot: '#overshootBtn',
  measures: '#measCard',
  compare: '[data-compare]',
  timeline: '.timeline',
  speed: '.speed',
};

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
 *   el.request('overshoot')      « Simuler un dépassement » (si le pack le prévoit)
 *   el.highlight(target)         'led' | 'sensor:<id>' | 'cause:<id>'
 * Attributs : lang="fr|en|ar" (langue, arabe de droite à gauche), theme="light|dark" (relit la palette).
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
  private sound = new Sound(store(SOUND_KEY) === 'off');
  /** Fin de l'état « Récupération » affiché après une alerte (horloge réelle). */
  private recoverUntil = 0;
  /** Prochain signal sonore de l'alarme (horloge réelle). */
  private nextBeep = 0;
  private unlockOnPage: (() => void) | null = null;
  /** Écouteurs posés une seule fois sur la racine (le contenu, lui, peut être reconstruit). */
  private rootBound = false;
  /** Dernière comparaison affichée : redessinée si la langue ou le thème change pendant qu'elle est ouverte. */
  private lastFork: ForkResult | null = null;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  static get observedAttributes() {
    return ['seed', 'lang', 'theme'];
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
    this.sound.dispose();
    if (this.unlockOnPage) {
      removeEventListener('pointerdown', this.unlockOnPage, { capture: true });
      removeEventListener('keydown', this.unlockOnPage, { capture: true });
      this.unlockOnPage = null;
    }
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    if (!this.isConnected || old === value) return;
    if (name === 'seed') this.mount();
    else if (this.rt) this.refresh(name === 'theme');
  }

  /** Langue de l'attribut lang (ou de la page) : appliquée au moteur et aux textes du pack. */
  private applyLang() {
    const lang = setLang(this.getAttribute('lang') ?? document.documentElement.lang);
    localizePack(this._pack, lang);
  }

  /**
   * Changement de langue ou de thème : l'interface et la vue sont reconstruites, la simulation continue
   * sans interruption (même état, même historique, même guide).
   */
  private refresh(theme: boolean) {
    if (!theme) this.applyLang();
    const forkWas = this.forkOpen ? this.lastFork : null;
    this.sig = {};
    this.shownMeas = {};
    this.render();
    this.setGuide(this.guideIdx);
    if (forkWas) this.renderFork(forkWas, true);
    void this.rebuildView();
  }

  /** Nouvelle vue du même mode, sans transition (libellés et couleurs à jour). */
  private async rebuildView() {
    const token = ++this.viewToken;
    let next: TwinView;
    if (this.viewMode === '3d') {
      const v = await this.make3D(token);
      if (!v) return;
      next = v;
    } else {
      next = this.make2D();
    }
    const old = this.scene;
    this.scene = next;
    this.$('#view').prepend(next.el);
    this.slowShown = false;
    old.dispose();
    this.renderViewSwitch();
  }

  // ---------------------------------------------------------------- API publique

  on(fn: (e: TwinEvent) => void) {
    return this.rt.on(fn);
  }

  getContext(): TwinContext {
    return this.rt.getContext();
  }

  request(kind: 'fork' | 'action' | 'overshoot', arg?: string | [string, string]) {
    if (kind === 'overshoot') {
      this.sound.unlock();
      if (this.forkOpen) this.closeFork(false);
      this.rt.overshoot();
      this.renderControls();
      return;
    }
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
    this.applyLang();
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
    // 3D par défaut sur tous les écrans (la 2D reste disponible, et prend le relais si WebGL manque).
    const pref = store(VIEW_KEY) as ViewMode | null;
    const want: ViewMode = pref ?? '3d';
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

    const dir = isRtl() ? 'rtl' : 'ltr';
    this.root.innerHTML = `
      <style>${styles}</style>
      <div class="app" part="app" dir="${dir}">
        <header class="head">
          <div class="brand">
            <div class="mark">${iconSvg('fork', 22)}</div>
            <div><h2>${tr('brand')}</h2><p>${esc(p.meta.objectName)} · ${esc(p.meta.tagline)}</p></div>
          </div>
          <span class="pill lvl-normal" id="level" role="status" aria-label="${tr('levelAria')}"></span>
          <span class="sim-badge" title="${tr('simTitle')}">${tr('sim')}</span>
          <span class="clock" id="clock" aria-label="${tr('clockAria')}"></span>
          <div class="speed" role="group" aria-label="${tr('speedAria')}">
            <button id="play"></button>
            ${SPEEDS.map((s) => `<button data-speed="${s}" aria-pressed="false" aria-label="${tr('speedX', { n: s })}">×${s}</button>`).join('')}
          </div>
          <button class="ghost icon-only" id="soundBtn"></button>
          <button class="ghost" id="guideBtn" title="${tr('guideTitle')}">${iconSvg('question', 16)}<span class="bl">${tr('guide')}</span></button>
          <button class="ghost" id="resetBtn">${iconSvg('reset', 16)}<span class="bl">${tr('reset')}</span></button>
        </header>

        <section class="palette" aria-label="${tr('paletteAria')}">
          <h3>${tr('perturb')}</h3>
          ${chips}
          ${
            p.overshoot
              ? `<h3 class="ov-h">${tr('testThreshold')}</h3>
          <button class="overshoot" id="overshootBtn" title="${esc(p.overshoot.hint)}">
            <span class="ic">${iconSvg('critical', 20)}</span>${tr('overshoot')}
            <small>${esc(p.overshoot.label)}</small>
          </button>`
              : ''
          }
        </section>

        <section class="stage" id="stage" aria-label="${tr('stageAria')}">
          <div class="guide" id="guide" hidden></div>
          <div class="view" id="view" data-loading="${tr('loading3d')}">
            <div class="vswitch" role="group" aria-label="${tr('viewAria')}">
              <button data-view="2d" aria-pressed="false">2D</button><button data-view="3d" aria-pressed="false">3D</button>
            </div>
          </div>
          <div class="decision" id="decision" role="dialog" aria-labelledby="dTitle" hidden></div>
        </section>

        <aside class="side">
          <div class="card"><h3>${tr('situation')}</h3><div class="alerts" id="alerts"></div></div>
          <div class="card"><h3>${tr('act')}</h3><div class="actions" id="actions"></div></div>
          <div class="card" id="measCard">
            <h3>${tr('measures')}</h3>
            ${meas}
            <details class="raw" id="rawBox"><summary>${tr('raw')}</summary><pre id="raw"></pre></details>
          </div>
          <div class="card"><h3>${tr('log')}</h3><ul class="log" id="log"></ul></div>
        </aside>

        <section class="timeline" aria-label="${tr('timeline')}">
          <div class="top"><h3>${tr('timeline')}</h3><span>${tr('timelineHint')}</span></div>
          <div class="track">
            <canvas aria-hidden="true"></canvas>
            <div class="cursor"><b></b></div>
            <input type="range" id="scrub" min="0" max="1" step="1" value="1" aria-label="${tr('scrubAria')}">
          </div>
        </section>

        <div class="fork" id="fork" role="dialog" aria-modal="true" aria-labelledby="fTitle" hidden></div>
        <div class="sr" aria-live="polite" id="live"></div>
        <div class="sr" aria-live="assertive" id="liveA"></div>
      </div>`;

    this.$('#view').prepend(this.scene.el);
    this.pal = readPalette(this);
    this.bindControls();
    if (!this.rootBound) {
      this.rootBound = true;
      this.bindRoot();
      this.bindMicro();
    }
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

  /**
   * Vue 3D : WebGL (Three.js) si le navigateur l'accepte ; sinon le même objet en 3D dessiné en Canvas 2D,
   * toujours interactif. La raison exacte du refus de WebGL est affichée dans la scène et dans la console.
   */
  private async make3D(token: number): Promise<TwinView | null> {
    const host = this.$('#view');
    const remove = (id: string) => this.rt.input({ type: 'removeCause', id });
    try {
      const { Scene3D } = await import('./scene3d');
      if (token !== this.viewToken) return null;
      const v = new Scene3D(this._pack, remove, readPalette(this), this.reduced);
      delete host.dataset.failed;
      return v;
    } catch (err) {
      if (token !== this.viewToken) return null;
      const reason = err instanceof Error ? err.message : String(err);
      console.warn('[et-si] WebGL refusé par le navigateur, 3D dessinée en Canvas 2D :', err);
      const { Scene3DLite } = await import('./scene3d-lite');
      if (token !== this.viewToken) return null;
      host.dataset.failed = '1';
      host.dataset.nogl = tr('no3dLite', { r: reason });
      this.announce(host.dataset.nogl, false);
      return new Scene3DLite(this._pack, remove, readPalette(this), this.reduced, reason);
    }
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
      const v = await this.make3D(token);
      if (!v) return;
      next = v;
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
      // Un échec de WebGL peut être passager (mémoire, GPU) : le bouton reste cliquable et chaque clic retente la 3D.
      if (b.dataset.view === '3d') b.title = host.dataset.failed === '1' ? tr('webglNA') : '';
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
    this.root.querySelector('#overshootBtn')?.addEventListener('click', () => this.request('overshoot'));
    this.$('#soundBtn').addEventListener('click', () => {
      this.sound.muted = !this.sound.muted;
      store(SOUND_KEY, this.sound.muted ? 'off' : 'on');
      this.renderSound();
      if (!this.sound.muted) this.sound.play('recover');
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
      const t = e.target as HTMLElement;
      if (t.closest('[data-guide-skip]')) {
        store(GUIDE_KEY, 'done');
        this.setGuide(-1);
      } else if (t.closest('[data-guide-next]')) {
        this.setGuide(this.guideIdx + 1);
      }
    });
  }

  /** Écouteurs de la racine : posés une seule fois, ils survivent aux reconstructions de l'interface. */
  private bindRoot() {
    // Le son n'est permis qu'après un geste : le premier clic dans le composant l'active.
    this.root.addEventListener('pointerdown', () => this.sound.unlock(), { capture: true });
    this.root.addEventListener('keydown', () => this.sound.unlock(), { capture: true });
    // Un clic n'importe où sur la page (ex. le bouton du site hôte) suffit aussi à autoriser le son.
    if (!this.unlockOnPage) {
      this.unlockOnPage = () => this.sound.unlock();
      addEventListener('pointerdown', this.unlockOnPage, { capture: true, passive: true });
      addEventListener('keydown', this.unlockOnPage, { capture: true, passive: true });
    }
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
        this.announce(tr('ann.alert', { lvl: lvlText(e.level), t: e.title, m: e.message }), e.level === 'critical');
        break;
      case 'cause.added':
        this.inject(e.id);
        break;
      case 'overshoot': {
        this.announce(tr('ann.overshoot', { label: this._pack.overshoot?.label ?? '' }), true);
        if (this.reduced) break;
        const st = this.$('#stage');
        st.classList.remove('impact');
        void st.offsetWidth;
        st.classList.add('impact');
        break;
      }
      case 'action.auto':
        this.sound.play('reflex');
        this.announce(tr('ann.reflex', { a: actionLabel(this._pack, e.id) }), true);
        break;
      case 'state.changed': {
        // Montée en risque : l'alarme sonne tout de suite, puis se répète (voir alarm()). Retour au calme : accord montant.
        if (e.to === 'normal') this.sound.play('recover');
        else this.nextBeep = 0;
        this.recoverUntil = e.to === 'normal' ? performance.now() + RECOVER_MS : 0;
        if (this.reduced) break;
        const st = this.$('#stage');
        st.classList.remove('recover', 'alarm');
        void st.offsetWidth;
        st.classList.add(e.to === 'normal' ? 'recover' : 'alarm');
        break;
      }
      case 'decision.requested':
        this.sig.decision = '';
        this.announce(tr('ann.decision', { t: e.title }), false);
        break;
      case 'rewound':
        this.recoverUntil = 0;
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
      this.focusGuideTarget();
      return;
    }
    this.guideIdx = i;
    const step = steps[i];
    const last = step.until === 'manual';
    const dots = steps.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('');
    g.hidden = false;
    g.innerHTML = `
      <div class="g-meta"><span class="g-k">${tr('g.k')}</span><span class="g-dots" aria-label="${tr('g.step', { i: i + 1, n: steps.length })}">${dots}</span></div>
      <p class="g-text">${esc(step.text)}</p>
      <div class="g-act">
        ${step.until === 'next' ? `<button class="g-next" data-guide-next>${tr('g.next')}${iconSvg('next', 14)}</button>` : ''}
        <button class="g-skip" data-guide-skip>${last ? tr('g.done') : tr('g.skip')}</button>
      </div>`;
    if (!this.reduced) {
      g.classList.remove('g-in');
      void g.offsetWidth;
      g.classList.add('g-in');
    }
    this.focusGuideTarget();
  }

  /** Met en évidence l'élément que l'étape du guide demande d'utiliser (il peut apparaître plus tard). */
  private focusGuideTarget() {
    const target = this.guideIdx >= 0 ? this._pack.guide[this.guideIdx]?.target : undefined;
    const sel = target ? (target.startsWith('cause:') ? `[data-cause="${CSS.escape(target.slice(6))}"]` : GUIDE_TARGETS[target]) : undefined;
    const el = sel ? this.root.querySelector(sel) : null;
    this.root.querySelectorAll('.g-focus').forEach((x) => x !== el && x.classList.remove('g-focus'));
    el?.classList.add('g-focus');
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
    this.renderSound();
    this.alarm();
    if (this.guideIdx >= 0) this.focusGuideTarget();
  }

  /** Tant que l'objet est en vigilance ou en danger, il sonne à intervalles réguliers (sauf en pause). */
  private alarm() {
    const level = this.rt.state.level;
    const every = ALARM_EVERY_MS[level];
    const now = performance.now();
    if (!every || this.rt.paused || this.forkOpen) {
      if (!every) this.nextBeep = 0;
      return;
    }
    if (now < this.nextBeep) return;
    this.nextBeep = now + every;
    this.sound.play(level === 'critical' ? 'danger' : 'vigilance');
    this.scene.beep?.(level, this.reduced);
  }

  private renderSound() {
    const muted = this.sound.muted;
    if (!this.changed('sound', String(muted))) return;
    const b = this.$('#soundBtn');
    b.innerHTML = iconSvg(muted ? 'mute' : 'sound', 16);
    b.setAttribute('aria-label', muted ? tr('soundOffAria') : tr('soundOnAria'));
    b.setAttribute('aria-pressed', String(!muted));
    b.title = muted ? tr('soundOffTitle') : tr('soundOnTitle');
  }

  /** Titre et message d'une alerte dans la langue courante (les règles du pack sont traduites ; les autres gardent leur texte). */
  private alertText(id: string, title: string, message: string) {
    const r = this._pack.rules.find((x) => x.id === id);
    return r ? { title: r.title, message: r.message } : { title, message };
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
    play.setAttribute('aria-label', paused ? tr('play') : tr('pause'));
    this.root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) =>
      b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === this.rt.speed)),
    );
  }

  private renderLevel() {
    const l = this.rt.state.level;
    // Après une alerte, l'objet signale son retour au calme avant de redevenir « Normal ».
    const recovering = l === 'normal' && performance.now() < this.recoverUntil;
    const shown = recovering ? 'recover' : l;
    this.$('#stage').dataset.phase = shown;
    if (!this.changed('level', shown)) return;
    const el = this.$('#level');
    el.className = `pill lvl-${shown}${this.reduced || !this.sig.levelSeen ? '' : ' pop'}`;
    el.innerHTML = recovering ? `${iconSvg('reset', 16)}${lvlText('recover')}` : `${iconSvg(LEVEL_ICON[l], 16)}${lvlText(l)}`;
    this.sig.levelSeen = '1';
    this.dispatchEvent(new CustomEvent('twin-phase', { detail: shown, bubbles: true, composed: true }));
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
      .map((a) => ({ ...a, ...this.alertText(a.id, a.title, a.message), level: levelOf(a.id) }))
      .sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
    const sig = list.map((a) => a.id).join() + '|' + [...applied].join();
    if (!this.changed('alerts', sig)) return;
    const box = this.$('#alerts');
    if (!list.length) {
      box.innerHTML = `<div class="calm">${iconSvg('check', 18)}${tr('calm')}</div>`;
      return;
    }
    const seen = this.alertIds;
    this.alertIds = new Set(list.map((a) => a.id));
    box.innerHTML = list
      .map((a) => {
        const reco = a.recommend.find((r) => !applied.has(r));
        return `<div class="alert lvl-${a.level}${seen.has(a.id) ? '' : ' fresh'}">
          ${iconSvg(LEVEL_ICON[a.level], 18, lvlText(a.level))}
          <div><div class="t">${esc(a.title)}</div><div class="m">${esc(a.message)}</div></div>
          ${reco ? `<div class="act"><button class="btn reco" data-act="${esc(reco)}">${esc(tr('advised', { a: actionLabel(this._pack, reco) }))}</button></div>` : ''}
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
        const state = on ? tr('running') : pending ? tr('starting') : '';
        return `<div class="action">
          <button class="btn" data-act="${id}" title="${esc(a.hint)}" ${on || pending ? 'disabled' : ''}>${esc(a.label)}</button>
          ${state ? `<span class="state">${state}</span><button class="ghost" data-cancel="${id}">${tr('stop')}</button>` : ''}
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
    if (box.open) this.$('#raw').textContent = s.lastMsg ? JSON.stringify(s.lastMsg, null, 2) : tr('noMsg');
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
    const txt = this.alertText(d.alertId, d.title, d.message);
    const opts = d.options;
    const a = d.recommended;
    const b = opts.includes('wait') && a !== 'wait' ? 'wait' : (opts.find((o) => o !== a) ?? a);
    const select = (name: string, sel: string) =>
      `<select id="${name}" class="${name === 'optA' ? 'a' : 'b'}" aria-label="${name === 'optA' ? tr('d.optA') : tr('d.optB')}">${opts
        .map((o) => `<option value="${esc(o)}" ${o === sel ? 'selected' : ''}>${esc(actionLabel(p, o))}</option>`)
        .join('')}</select>`;
    box.innerHTML = `
      <div class="eyebrow">${tr('d.eyebrow')}</div>
      <h4 id="dTitle">${esc(txt.title)}</h4>
      <p>${esc(txt.message)}</p>
      <div class="advice">${tr('d.advice')} <b>${esc(actionLabel(p, a))}</b>. ${esc(getAction(p, a)?.hint ?? '')}</div>
      <div class="compare">${select('optA', a)}<span class="vs">${tr('d.vs')}</span>${select('optB', b)}</div>
      <button class="primary" data-compare>${iconSvg('fork', 18)}${tr('d.compare')}</button>
      <div class="row" style="margin-top:10px">
        ${opts.map((o) => `<button class="btn${o === a ? ' reco' : ''}" data-choose="${esc(o)}">${esc(actionLabel(p, o))}</button>`).join('')}
        <button class="link" data-later>${tr('d.later')}</button>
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
    this.lastFork = result;
    this.$('#decision').hidden = true;
    this.renderFork(result);
  }

  private renderFork(r: ForkResult, instant = false) {
    const still = this.reduced || instant;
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
      if (k.compute === 'timeToCritical') return v === null ? tr('k.never') : tr('k.after', { d: fmtDuration(v) });
      if (v === null) return '—';
      if (k.format === 'duration') return v < 0.5 ? tr('k.none') : fmtDuration(v);
      if (k.format === 'percent') return `${fmtNumber(v, k.decimals ?? 0)} %`;
      return `${fmtNumber(v, k.decimals ?? 0)}${k.unit ? ` ${k.unit}` : ''}`;
    };
    const rows = p.kpis
      .map((k, i) => {
        const va = r.a.kpis[k.id];
        const vb = r.b.kpis[k.id];
        const best = betterOf(k, va, vb);
        const cell = (v: number | null, side: 'a' | 'b') =>
          `<td class="v${best === side ? ' best' : ''}">${fmtKpi(k.id, v)}${best === side ? `<span class="sr"> ${tr('f.best')}</span>` : ''}</td>`;
        return `<tr class="reveal" style="animation-delay:${still ? 0 : 1.7 + i * 0.09}s"><th scope="row">${esc(k.label)}</th>${cell(va, 'a')}${cell(vb, 'b')}</tr>`;
      })
      .join('');
    const la = actionLabel(p, r.a.action);
    const lb = actionLabel(p, r.b.action);
    const pill = (l: Level) => `<span class="pill lvl-${l}">${iconSvg(LEVEL_ICON[l], 14)}${lvlText(l)}</span>`;

    const split = still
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
          <h3 id="fTitle" tabindex="-1">${tr('f.title', { t: this.clk(r.t0) })}</h3>
          <p>${esc(tr('f.sub', { v: wv.label, d: fmtDuration(r.horizonS) }))}</p>
        </div>
        <button class="ghost" data-fork-close>${iconSvg('close', 16)}${tr('f.back')}</button>
      </div>
      <div class="futures">
        <div class="future fa">
          <div class="fh"><div><small>${tr('f.a')}</small><h4>${esc(la)}</h4></div>${pill(r.a.finalLevel)}</div>
          <canvas id="cA" role="img" aria-label="${esc(tr('f.aria', { v: wv.label, a: la }))}"></canvas>
        </div>
        <div class="future fb">
          <div class="fh"><div><small>${tr('f.b')}</small><h4>${esc(lb)}</h4></div>${pill(r.b.finalLevel)}</div>
          <canvas id="cB" role="img" aria-label="${esc(tr('f.aria', { v: wv.label, a: lb }))}"></canvas>
        </div>
      </div>
      <table class="kpis">
        <thead><tr><th scope="col">${tr('f.bilan', { d: fmtDuration(r.horizonS) })}</th><th scope="col" class="ca">A · ${esc(la)}</th><th scope="col" class="cb">B · ${esc(lb)}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="fork-foot">${tr('f.foot')}</p>
      <div class="fork-actions">
        <button class="primary pa" data-apply="${esc(r.a.action)}">${esc(tr('f.applyA', { a: la }))}</button>
        <button class="primary pb" data-apply="${esc(r.b.action)}">${esc(tr('f.applyB', { a: lb }))}</button>
      </div>`;
    box.hidden = false;
    this.$<HTMLElement>('#fTitle').focus({ preventScroll: true });

    const cA = this.$<HTMLCanvasElement>('#cA');
    const cB = this.$<HTMLCanvasElement>('#cB');
    const draw = (prog: number) => {
      drawFuture(cA, r.a.trace, r.horizonS, range, thresholds, wv.unit, prog, this.pal, fmtDuration);
      drawFuture(cB, r.b.trace, r.horizonS, range, thresholds, wv.unit, prog, this.pal, fmtDuration);
    };
    if (still) {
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
