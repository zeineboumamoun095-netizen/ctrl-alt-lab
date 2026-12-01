import type { Level, MissionPack } from '../mission/schema';
import type { SimState } from '../engine/state';
import { batteryFraction } from '../engine/state';
import { fmtNumber } from '../core/format';
import { iconPath } from './icons';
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
}

/**
 * Représentation 2D de l'objet. Chaque animation correspond à une donnée réelle de la simulation :
 * LED = état, onde = émission radio effective (son rythme dépend de l'état), pointillés = paquet perdu,
 * étiquette barrée = capteur jugé suspect, émetteurs = perturbations actives.
 */
export class Scene implements TwinView {
  readonly svg: SVGSVGElement;
  private led!: SVGCircleElement;
  private halo!: SVGCircleElement;
  private battFill!: SVGRectElement;
  private battTxt!: SVGTextElement;
  private pulses!: SVGGElement;
  private emittersG!: SVGGElement;
  private tags: Record<string, TagRefs> = {};
  private emitters = new Map<string, SVGGElement>();
  private lastLevel: Level | null = null;

  constructor(
    private pack: MissionPack,
    private onRemoveCause: (id: string) => void,
  ) {
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('class', 'scene');
    this.svg.setAttribute('viewBox', `0 0 ${VB.w} ${VB.h}`);
    this.svg.setAttribute('role', 'img');
    this.svg.setAttribute('aria-label', `Jumeau numérique : ${pack.meta.objectName}`);
    this.build();
  }

  private build() {
    const p = this.pack;
    const b = BODY;
    const tagLayout = this.layoutTags();

    let tagsSvg = '';
    for (const [k, def] of Object.entries(p.sensors)) {
      const px = b.x + (def.pos.x / 100) * b.w;
      const py = b.y + (def.pos.y / 100) * b.h;
      const ty = tagLayout[k];
      const left = def.pos.side === 'left';
      const tx = left ? 24 : VB.w - 24 - TAG.w;
      const edge = left ? tx + TAG.w : tx;
      const mid = left ? edge + 22 : edge - 22;
      tagsSvg += `
        <path class="leader" d="M${px} ${py} H${mid} L${mid} ${ty + TAG.h / 2} H${edge}" fill="none"/>
        <circle class="port" data-port="${k}" cx="${px}" cy="${py}" r="7"/>
        <g class="tag" data-tag="${k}" transform="translate(${tx} ${ty})">
          <rect width="${TAG.w}" height="${TAG.h}" rx="12"/>
          <text class="lab" x="12" y="19">${esc(def.label)}</text>
          <text x="12" y="49"><tspan class="val">—</tspan><tspan class="unit" dx="5">${esc(def.unit)}</tspan></text>
          <text class="note" x="${TAG.w - 10}" y="19" text-anchor="end"></text>
        </g>`;
    }

    this.svg.innerHTML = `
      <defs>
        <linearGradient id="bodyShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="white" stop-opacity=".07"/>
          <stop offset="1" stop-color="black" stop-opacity=".18"/>
        </linearGradient>
      </defs>
      <ellipse cx="${b.x + b.w / 2}" cy="${b.y + b.h + 14}" rx="92" ry="10" fill="currentColor" opacity=".12"/>
      <g class="emitters"></g>
      <line class="antenna" x1="${b.x + b.w - 26}" y1="${b.y + 4}" x2="${ANT_TIP.x}" y2="${ANT_TIP.y}"/>
      <circle cx="${ANT_TIP.x}" cy="${ANT_TIP.y}" r="4.5" fill="var(--twin-muted)"/>
      <g class="pulses"></g>
      <rect class="body" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="30"/>
      <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="30" fill="url(#bodyShade)" pointer-events="none"/>
      <rect class="plate" x="${b.x + 16}" y="${b.y + 58}" width="${b.w - 32}" height="${b.h - 112}" rx="16"/>
      <circle class="halo" cx="${b.x + b.w / 2}" cy="${b.y + 30}" r="26"/>
      <circle class="led led-normal" data-target="led" cx="${b.x + b.w / 2}" cy="${b.y + 30}" r="11"/>
      <text class="devname" x="${b.x + b.w / 2}" y="${b.y + b.h - 34}" text-anchor="middle">${esc(p.device.id.toUpperCase())}</text>
      <rect class="batt-frame" x="${b.x + 34}" y="${b.y + b.h - 24}" width="44" height="11" rx="3"/>
      <rect x="${b.x + 78}" y="${b.y + b.h - 21}" width="3" height="5" fill="var(--twin-muted)"/>
      <rect class="batt-fill" x="${b.x + 36}" y="${b.y + b.h - 22}" width="40" height="7" rx="1.5"/>
      <text class="batt-txt" x="${b.x + 88}" y="${b.y + b.h - 14.5}">100%</text>
      ${tagsSvg}
    `;

    const q = <T extends Element>(sel: string) => this.svg.querySelector(sel) as T;
    this.led = q('.led');
    this.halo = q('.halo');
    this.battFill = q('.batt-fill');
    this.battTxt = q('.batt-txt');
    this.pulses = q('.pulses');
    this.emittersG = q('.emitters');
    for (const [k, def] of Object.entries(p.sensors)) {
      const g = q<SVGGElement>(`[data-tag="${k}"]`);
      this.tags[k] = {
        g,
        port: q(`[data-port="${k}"]`),
        val: g.querySelector('.val') as SVGTextElement,
        note: g.querySelector('.note') as SVGTextElement,
        decimals: def.decimals,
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
    if (s.level !== this.lastLevel) {
      this.led.setAttribute('class', `led led-${s.level}`);
      this.halo.setAttribute('fill', `var(--twin-${s.level === 'normal' ? 'ok' : s.level === 'incident' ? 'warn' : 'crit'})`);
      this.lastLevel = s.level;
    }

    const bat = batteryFraction(s, this.pack);
    this.battFill.setAttribute('width', String(Math.max(0, 40 * bat)));
    this.battFill.setAttribute('class', `batt-fill${bat < 0.2 ? ' low' : ''}`);
    this.battTxt.textContent = `${fmtNumber(bat * 100, bat < 0.995 ? 1 : 0)}%`;

    for (const [k, ref] of Object.entries(this.tags)) {
      const st = s.sensors[k];
      const reading = s.lastMsg?.readings[k];
      ref.val.textContent = reading === undefined ? '—' : fmtNumber(reading, ref.decimals);
      const lvl = sensorLevel[k];
      const cls = st.suspect ? 'suspect' : lvl === 'critical' ? 'crit' : lvl === 'incident' ? 'warn' : '';
      ref.g.setAttribute('class', `tag ${cls}`);
      ref.port.setAttribute('class', `port ${cls}`);
      ref.note.textContent = st.suspect ? 'SUSPECT ?' : '';
    }

    this.syncEmitters(s.causes);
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
      g.dataset.slot = String(slot);
      g.dataset.target = `cause:${id}`;
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `Retirer la perturbation « ${def.label} »`);
      g.innerHTML = `
        ${this.fx(def.icon, x, y)}
        <circle class="disc" cx="${x}" cy="${y}" r="24"/>
        <g class="glyph" transform="translate(${x - 12} ${y - 12})"><path d="${iconPath(def.icon)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
        <text class="elab" x="${x}" y="${y + 42}" text-anchor="middle">${esc(def.label)}</text>
        <text class="erm" x="${x}" y="${y + 56}" text-anchor="middle">toucher pour retirer</text>`;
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
  private fx(icon: string, x: number, y: number): string {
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
  pulse(lost: boolean, reduced: boolean) {
    if (reduced) return;
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('class', `pulse${lost ? ' lost' : ''}`);
    c.setAttribute('cx', String(ANT_TIP.x));
    c.setAttribute('cy', String(ANT_TIP.y));
    c.setAttribute('r', '10');
    this.pulses.appendChild(c);
    if (lost) {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('class', 'lost-x');
      t.setAttribute('x', String(ANT_TIP.x + 16));
      t.setAttribute('y', String(ANT_TIP.y - 10));
      t.textContent = 'paquet perdu';
      this.pulses.appendChild(t);
      setTimeout(() => t.remove(), 1500);
    }
    setTimeout(() => c.remove(), 1500);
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
    this.lastLevel = null;
  }
}
