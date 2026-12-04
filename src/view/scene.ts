import type { Level, MissionPack } from '../mission/schema';
import type { SimState } from '../engine/state';
import { batteryFraction } from '../engine/state';
import { fmtNumber } from '../core/format';
import { tr } from '../core/i18n';
import { iconPath } from './icons';
import { ambienceModel, ease, readAmbience, type AmbienceModel } from './ambience';
import type { TwinView } from './view';

const NS = 'http://www.w3.org/2000/svg';
const VB = { w: 640, h: 400 };
const BODY = { x: 255, y: 100, w: 130, h: 215 };
const TAG = { w: 168, h: 64 };
const ANT_TIP = { x: 378, y: 44 };
const SLOTS = [
  { x: 118, y: 342 },
  { x: 522, y: 342 },
  { x: 118, y: 62 },
  { x: 522, y: 62 },
  { x: 320, y: 368 },
];

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

interface TagRefs {
  g: SVGGElement;
  port: SVGCircleElement;
  val: SVGTextElement;
  note: SVGTextElement;
  decimals: number;
  shown: number | null;
}

/**
 * Représentation 2D de l'objet. Chaque animation correspond à une donnée réelle de la simulation :
 * LED = état, onde = émission radio effective (son rythme dépend de l'état), pointillés = paquet perdu,
 * étiquette barrée = capteur jugé suspect, émetteurs = perturbations actives.
 * Les réactions physiques (arcs, chaleur, eau, parasites, air, coupure) suivent ce que mesurent les capteurs.
 */
export class Scene implements TwinView {
  readonly svg: SVGSVGElement;
  private led!: SVGCircleElement;
  private halo!: SVGCircleElement;
  private battFill!: SVGRectElement;
  private battTxt!: SVGTextElement;
  private pulses!: SVGGElement;
  private waves!: SVGGElement;
  private emittersG!: SVGGElement;
  private arcs: { path: SVGPathElement; until: number }[] = [];
  private tags: Record<string, TagRefs> = {};
  private emitters = new Map<string, SVGGElement>();
  private lastLevel: Level | null = null;
  private model: AmbienceModel;
  private fx = { heat: 0, surge: 0, wet: 0, cool: 0 };
  private fxSig = '';
  private last = performance.now();
  private glitchUntil = 0;

  constructor(
    private pack: MissionPack,
    private onRemoveCause: (id: string) => void,
    private reduced = false,
  ) {
    this.model = ambienceModel(pack);
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('class', reduced ? 'scene' : 'scene boot');
    this.svg.setAttribute('viewBox', `0 0 ${VB.w} ${VB.h}`);
    this.svg.setAttribute('role', 'img');
    this.svg.setAttribute('aria-label', tr('v.aria2d', { n: pack.meta.objectName }));
    this.build();
    if (!reduced) setTimeout(() => this.svg.classList.remove('boot'), 1700);
  }

  private build() {
    const p = this.pack;
    const b = BODY;
    const tagLayout = this.layoutTags();

    let tagsSvg = '';
    let leaders = '';
    let ports = '';
    for (const [k, def] of Object.entries(p.sensors)) {
      const px = b.x + (def.pos.x / 100) * b.w;
      const py = b.y + (def.pos.y / 100) * b.h;
      const ty = tagLayout[k];
      const left = def.pos.side === 'left';
      const tx = left ? 24 : VB.w - 24 - TAG.w;
      const edge = left ? tx + TAG.w : tx;
      const mid = left ? edge + 22 : edge - 22;
      leaders += `<path class="leader" data-leader="${k}" d="M${px} ${py} H${mid} L${mid} ${ty + TAG.h / 2} H${edge}" fill="none"/>`;
      ports += `<circle class="port-halo" cx="${px}" cy="${py}" r="13"/><circle class="port" data-port="${k}" cx="${px}" cy="${py}" r="7"/>`;
      tagsSvg += `
        <g class="tag" data-tag="${k}" transform="translate(${tx} ${ty})">
          <rect width="${TAG.w}" height="${TAG.h}" rx="12"/>
          <text class="lab" x="12" y="19">${esc(def.label)}</text>
          <text x="12" y="49"><tspan class="val">—</tspan><tspan class="unit" dx="5">${esc(def.unit)}</tspan></text>
          <text class="note" x="${TAG.w - 10}" y="19" text-anchor="end"></text>
        </g>`;
    }

    const cx = b.x + b.w / 2;
    // Filets d'air : ils contournent le boîtier par le haut ou par le bas.
    const air = [150, 185, 220, 255, 290, 325]
      .map((y, i) => {
        const bend = y < b.y + b.h / 2 ? -1 : 1;
        const d = 28 + Math.abs(y - (b.y + b.h / 2)) * -0.08;
        return `<path class="air" style="animation-delay:${-i * 0.37}s" d="M10 ${y} C200 ${y}, 220 ${y + bend * d}, ${cx} ${y + bend * d} S440 ${y}, 630 ${y}"/>`;
      })
      .join('');
    const drops = Array.from({ length: 9 }, (_, i) => {
      const x = b.x - 40 + ((i * 37) % (b.w + 80));
      return `<line class="drop" style="animation-delay:${-(i * 0.53) % 1.1}s" x1="${x}" y1="0" x2="${x}" y2="9"/>`;
    }).join('');

    this.svg.innerHTML = `
      <defs>
        <linearGradient id="bodyShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="white" stop-opacity=".07"/>
          <stop offset="1" stop-color="black" stop-opacity=".18"/>
        </linearGradient>
        <linearGradient id="wetSheen" x1="0" x2="1" y1="0" y2="1">
          <stop offset=".1" stop-color="white" stop-opacity="0"/>
          <stop offset=".45" stop-color="white" stop-opacity=".5"/>
          <stop offset=".55" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="heatHaze"><stop offset="0" stop-color="var(--twin-crit)" stop-opacity=".55"/><stop offset="1" stop-color="var(--twin-crit)" stop-opacity="0"/></radialGradient>
        <clipPath id="bodyClip"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="30"/></clipPath>
        <filter id="heatWarp" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.015 0.07" numOctaves="1" seed="3">
            ${this.reduced ? '' : '<animate attributeName="baseFrequency" dur="2.6s" values="0.015 0.07;0.02 0.1;0.015 0.07" repeatCount="indefinite"/>'}
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" scale="10"/>
        </filter>
      </defs>
      <ellipse class="shadow2d" cx="${cx}" cy="${b.y + b.h + 14}" rx="92" ry="10"/>
      <ellipse class="puddle" cx="${cx}" cy="${b.y + b.h + 16}" rx="120" ry="13"/>
      <g class="waves"></g>
      <g class="emitters"></g>
      <g class="airflow" aria-hidden="true">${air}</g>
      <g class="device">
        <g class="device-inner">
          <g class="heatfx" filter="url(#heatWarp)">
            <ellipse cx="${cx}" cy="${b.y - 10}" rx="70" ry="46" fill="url(#heatHaze)"/>
            <path class="hw" d="M${cx - 30} ${b.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-.6s" d="M${cx} ${b.y - 10} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-1.2s" d="M${cx + 30} ${b.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
          </g>
          <line class="antenna" x1="${b.x + b.w - 26}" y1="${b.y + 4}" x2="${ANT_TIP.x}" y2="${ANT_TIP.y}"/>
          <circle class="ant-tip" cx="${ANT_TIP.x}" cy="${ANT_TIP.y}" r="4.5"/>
          <g class="pulses"></g>
          <rect class="body" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="30"/>
          <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="30" fill="url(#bodyShade)" pointer-events="none"/>
          <g clip-path="url(#bodyClip)" pointer-events="none">
            <rect class="sheen" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="url(#wetSheen)"/>
            <rect class="current" x="${b.x}" y="${b.y + b.h}" width="${b.w}" height="3"/>
            <rect class="current" style="animation-delay:-.45s" x="${b.x}" y="${b.y + b.h}" width="${b.w}" height="3"/>
          </g>
          <rect class="plate" x="${b.x + 16}" y="${b.y + 58}" width="${b.w - 32}" height="${b.h - 112}" rx="16"/>
          <circle class="halo" cx="${cx}" cy="${b.y + 30}" r="26"/>
          <circle class="led led-normal" data-target="led" cx="${cx}" cy="${b.y + 30}" r="11"/>
          <text class="devname" x="${cx}" y="${b.y + b.h - 34}" text-anchor="middle">${esc(p.device.id.toUpperCase())}</text>
          <rect class="batt-frame" x="${b.x + 34}" y="${b.y + b.h - 24}" width="44" height="11" rx="3"/>
          <rect x="${b.x + 78}" y="${b.y + b.h - 21}" width="3" height="5" fill="var(--twin-muted)"/>
          <rect class="batt-fill" x="${b.x + 36}" y="${b.y + b.h - 22}" width="40" height="7" rx="1.5"/>
          <text class="batt-txt" x="${b.x + 88}" y="${b.y + b.h - 14.5}">100%</text>
          ${leaders}
          ${ports}
          <g class="arcs"><path/><path/><path/></g>
        </g>
        <rect class="scan2d" x="${b.x - 20}" y="${b.y + b.h}" width="${b.w + 40}" height="2"/>
      </g>
      <g class="rain" aria-hidden="true">${drops}</g>
      ${tagsSvg}
    `;

    const q = <T extends Element>(sel: string) => this.svg.querySelector(sel) as T;
    this.led = q('.led');
    this.halo = q('.halo');
    this.battFill = q('.batt-fill');
    this.battTxt = q('.batt-txt');
    this.pulses = q('.pulses');
    this.waves = q('.waves');
    this.emittersG = q('.emitters');
    this.arcs = [...this.svg.querySelectorAll<SVGPathElement>('.arcs path')].map((path) => ({ path, until: 0 }));
    for (const [k, def] of Object.entries(p.sensors)) {
      const g = q<SVGGElement>(`[data-tag="${k}"]`);
      this.tags[k] = {
        g,
        port: q(`[data-port="${k}"]`),
        val: g.querySelector('.val') as SVGTextElement,
        note: g.querySelector('.note') as SVGTextElement,
        decimals: def.decimals,
        shown: null,
      };
    }
  }

  /** Place les étiquettes de chaque côté sans chevauchement. */
  private layoutTags(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const side of ['left', 'right'] as const) {
      const items = Object.entries(this.pack.sensors)
        .filter(([, d]) => d.pos.side === side)
        .map(([k, d]) => ({ k, y: BODY.y + (d.pos.y / 100) * BODY.h - TAG.h / 2 }))
        .sort((a, b) => a.y - b.y);
      let prev = -Infinity;
      for (const it of items) {
        const y = Math.max(it.y, prev + TAG.h + 10, 96);
        out[it.k] = Math.min(y, VB.h - TAG.h - 70);
        prev = out[it.k];
      }
    }
    return out;
  }

  update(s: SimState, sensorLevel: Record<string, Level | null>) {
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;

    if (s.level !== this.lastLevel) {
      const prev = this.lastLevel;
      this.led.setAttribute('class', `led led-${s.level}`);
      this.halo.setAttribute('fill', `var(--twin-${s.level === 'normal' ? 'ok' : s.level === 'incident' ? 'warn' : 'crit'})`);
      this.lastLevel = s.level;
      if (prev && !this.reduced) this.wave(s.level === 'normal' ? 'ok' : s.level === 'incident' ? 'warn' : 'crit', s.level === 'normal');
    }

    // Ambiance : intensités lissées, publiées en variables CSS (--heat, --surge, --wet, --cool).
    const a = readAmbience(this.model, s);
    const r = this.reduced ? 100 : 1;
    this.fx.heat = ease(this.fx.heat, a.heat, dt, 2.5 * r);
    this.fx.surge = ease(this.fx.surge, a.surge, dt, 4 * r);
    this.fx.wet = ease(this.fx.wet, a.wet, dt, 2 * r);
    this.fx.cool = ease(this.fx.cool, a.cooling, dt, 1.6 * r);
    const sig = Object.values(this.fx).map((v) => v.toFixed(2)).join() + (a.powerOff ? 'o' : '');
    if (sig !== this.fxSig) {
      this.fxSig = sig;
      for (const [k, v] of Object.entries(this.fx)) this.svg.style.setProperty(`--${k}`, v.toFixed(3));
      this.svg.classList.toggle('off', a.powerOff);
    }
    if (!this.reduced) {
      this.zap(now, dt, a.surge);
      if (a.glitch > 0 && now > this.glitchUntil && Math.random() < 0.02 + 0.05 * a.glitch) this.glitchUntil = now + 80 + Math.random() * 160;
      this.svg.classList.toggle('glitching', now < this.glitchUntil);
    }

    const bat = batteryFraction(s, this.pack);
    this.battFill.setAttribute('width', String(Math.max(0, 40 * bat)));
    this.battFill.setAttribute('class', `batt-fill${bat < 0.2 ? ' low' : ''}`);
    this.battTxt.textContent = `${fmtNumber(bat * 100, bat < 0.995 ? 1 : 0)}%`;

    for (const [k, ref] of Object.entries(this.tags)) {
      const st = s.sensors[k];
      const reading = s.lastMsg?.readings[k];
      if (reading === undefined) {
        ref.shown = null;
        ref.val.textContent = '—';
      } else {
        ref.shown = ref.shown === null || this.reduced ? reading : ease(ref.shown, reading, dt, 7);
        if (Math.abs(ref.shown - reading) < 0.5 * 10 ** -ref.decimals) ref.shown = reading;
        ref.val.textContent = fmtNumber(ref.shown, ref.decimals);
      }
      const lvl = sensorLevel[k];
      const cls = `${st.suspect ? 'suspect' : lvl === 'critical' ? 'crit' : lvl === 'incident' ? 'warn' : ''}${a.glitchSensor === k ? ' glitch' : ''}`;
      if (ref.g.dataset.cls !== cls) {
        ref.g.dataset.cls = cls;
        ref.g.setAttribute('class', `tag ${cls}`);
        ref.port.setAttribute('class', `port ${cls}`);
        ref.note.textContent = st.suspect ? tr('v.suspect') : '';
      }
    }

    this.syncEmitters(s.causes);
  }

  /** Surcharge : décharges électriques brèves autour du boîtier, plus fréquentes quand le courant monte. */
  private zap(now: number, dt: number, surge: number) {
    for (const a of this.arcs) if (a.until && now > a.until) {
      a.until = 0;
      a.path.removeAttribute('class');
    }
    if (surge < 0.04 || Math.random() > dt * (1.5 + 14 * surge)) return;
    const arc = this.arcs.find((a) => !a.until);
    if (!arc) return;
    const b = BODY;
    const left = Math.random() < 0.5;
    const x0 = left ? b.x : b.x + b.w;
    const y0 = b.y + 30 + Math.random() * (b.h - 60);
    const em = [...this.emitters.values()].find((g) => g.dataset.kind === 'bolt');
    let x1 = x0 + (left ? -1 : 1) * (30 + Math.random() * 40);
    let y1 = y0 + (Math.random() - 0.5) * 60;
    if (em && Math.random() < 0.5) {
      const slot = SLOTS[Number(em.dataset.slot)];
      x1 = slot.x;
      y1 = slot.y - 20;
    }
    let d = `M${x0} ${y0}`;
    const n = 7;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const j = i === n ? 0 : (Math.random() - 0.5) * 22 * Math.sin(Math.PI * u);
      d += ` L${(x0 + (x1 - x0) * u + j).toFixed(1)} ${(y0 + (y1 - y0) * u + j).toFixed(1)}`;
    }
    arc.path.setAttribute('d', d);
    arc.path.setAttribute('class', 'on');
    arc.until = now + 70 + Math.random() * 90;
  }

  /** Onde au sol lors d'un changement d'état ; double et verte au retour à la normale. */
  private wave(kind: 'ok' | 'warn' | 'crit', recover: boolean) {
    const cx = BODY.x + BODY.w / 2;
    const cy = BODY.y + BODY.h + 14;
    for (const delay of recover ? [0, 0.22] : [0]) {
      const e = document.createElementNS(NS, 'ellipse');
      e.setAttribute('class', `wave wave-${kind}`);
      e.setAttribute('cx', String(cx));
      e.setAttribute('cy', String(cy));
      e.setAttribute('rx', '60');
      e.setAttribute('ry', '9');
      e.style.animationDelay = `${delay}s`;
      this.waves.appendChild(e);
      setTimeout(() => e.remove(), 1600 + delay * 1000);
    }
    if (recover) this.flash(this.svg.querySelector('.device')!);
  }

  private syncEmitters(causes: string[]) {
    for (const [id, g] of this.emitters) {
      if (!causes.includes(id)) {
        g.remove();
        this.emitters.delete(id);
      }
    }
    causes.forEach((id) => {
      if (this.emitters.has(id)) return;
      const def = this.pack.causes[id];
      if (!def) return;
      const used = new Set([...this.emitters.values()].map((g) => Number(g.dataset.slot)));
      const slot = SLOTS.findIndex((_, i) => !used.has(i));
      const { x, y } = SLOTS[slot < 0 ? 0 : slot];
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'emitter');
      g.dataset.slot = String(slot < 0 ? 0 : slot);
      g.dataset.kind = def.icon;
      g.dataset.target = `cause:${id}`;
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', tr('v.remove', { l: def.label }));
      g.style.transformOrigin = `${x}px ${y}px`;
      g.innerHTML = `
        <circle class="landing" cx="${x}" cy="${y}" r="24"/>
        ${this.fxSvg(def.icon, x, y)}
        <circle class="disc" cx="${x}" cy="${y}" r="24"/>
        <g class="glyph" transform="translate(${x - 12} ${y - 12})"><path d="${iconPath(def.icon)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
        <text class="elab" x="${x}" y="${y + 42}" text-anchor="middle">${esc(def.label)}</text>
        <text class="erm" x="${x}" y="${y + 56}" text-anchor="middle">${tr('v.tapRemove')}</text>`;
      const remove = () => this.onRemoveCause(id);
      g.addEventListener('click', remove);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          remove();
        }
      });
      this.emittersG.appendChild(g);
      this.emitters.set(id, g);
      this.flash(g);
    });
  }

  /** Particules liées à la nature de la perturbation. */
  private fxSvg(icon: string, x: number, y: number): string {
    const d = [0, 0.6, 1.2];
    if (icon === 'heat') {
      return d.map((dl, i) => `<path class="fx fx-heat" style="animation-delay:${dl}s" d="M${x - 14 + i * 14} ${y - 30} q5 -6 0 -12 q-5 -6 0 -12"/>`).join('');
    }
    if (icon === 'water') {
      return d.map((dl, i) => `<circle class="fx fx-water" style="animation-delay:${dl}s" cx="${x - 12 + i * 12}" cy="${y + 34}" r="2.6"/>`).join('');
    }
    if (icon === 'bolt') {
      return d.map((dl, i) => `<path class="fx fx-bolt" style="animation-delay:${dl / 2}s" d="M${x + 30} ${y - 18 + i * 14} l6 4 -5 3 6 4"/>`).join('');
    }
    return `<circle class="fx fx-generic" cx="${x}" cy="${y - 34}" r="4"/>`;
  }

  /** Onde radio : une par émission réelle de l'objet. Pointillés rouges si le paquet est perdu. */
  /** Alarme sonore : des ondes partent de la LED (le haut-parleur de l'objet). */
  beep(level: Level, reduced: boolean) {
    const kind = level === 'critical' ? 'crit' : 'warn';
    if (reduced) return;
    const cx = Number(this.led.getAttribute('cx'));
    const cy = Number(this.led.getAttribute('cy'));
    for (const delay of [0, 0.15, 0.3]) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', `beep beep-${kind}`);
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', '16');
      c.style.animationDelay = `${delay}s`;
      this.pulses.appendChild(c);
      setTimeout(() => c.remove(), 1100 + delay * 1000);
    }
  }

  pulse(lost: boolean, reduced: boolean) {
    if (reduced) return;
    for (const delay of [0, 0.17]) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', `pulse${lost ? ' lost' : ''}${delay ? ' echo' : ''}`);
      c.setAttribute('cx', String(ANT_TIP.x));
      c.setAttribute('cy', String(ANT_TIP.y));
      c.setAttribute('r', '10');
      c.style.animationDelay = `${delay}s`;
      this.pulses.appendChild(c);
      setTimeout(() => c.remove(), 1500 + delay * 1000);
    }
    const tip = this.svg.querySelector('.ant-tip');
    tip?.classList.remove('tx');
    void (tip as SVGGraphicsElement | null)?.getBBox?.();
    tip?.classList.add('tx', ...(lost ? ['lost'] : []));
    if (!lost) for (const r of Object.values(this.tags)) this.blink(r.port);
    if (lost) {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('class', 'lost-x');
      t.setAttribute('x', String(ANT_TIP.x + 16));
      t.setAttribute('y', String(ANT_TIP.y - 10));
      t.textContent = tr('v.lost');
      this.pulses.appendChild(t);
      setTimeout(() => t.remove(), 1500);
    }
  }

  private blink(el: Element) {
    el.classList.remove('read');
    void (el as SVGGraphicsElement).getBBox?.();
    el.classList.add('read');
  }

  /** Met en évidence un élément (pour le guide ou le site hôte) : `led`, `sensor:<id>`, `cause:<id>`. */
  highlight(target: string) {
    let el: Element | null = null;
    if (target === 'led') el = this.led;
    else if (target.startsWith('sensor:')) el = this.tags[target.slice(7)]?.g ?? null;
    else if (target.startsWith('cause:')) el = this.emitters.get(target.slice(6)) ?? null;
    if (el) this.flash(el);
  }

  private flash(el: Element) {
    el.classList.remove('flash');
    void (el as SVGGraphicsElement).getBBox?.();
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 900);
  }

  setSlow(slow: boolean) {
    this.svg.classList.toggle('slowmo', slow);
  }

  get el() {
    return this.svg;
  }

  dispose() {
    this.svg.remove();
  }

  reset() {
    for (const g of this.emitters.values()) g.remove();
    this.emitters.clear();
    this.pulses.innerHTML = '';
    this.waves.innerHTML = '';
    this.lastLevel = null;
  }
}
