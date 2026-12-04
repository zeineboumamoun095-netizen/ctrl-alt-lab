import type { Level, MissionPack } from '../mission/schema';
import { batteryFraction, type SimState } from '../engine/state';
import { fmtNumber } from '../core/format';
import { tr } from '../core/i18n';
import type { Palette } from './charts';
import { iconPath } from './icons';
import { esc } from './scene';
import type { TwinView } from './view';

/**
 * Vue 3D de secours, sans WebGL : le même objet (boîtier, plaque, capteurs, LED, antenne, vitrine du musée)
 * projeté en perspective et dessiné en Canvas 2D. Interactive : glisser pour tourner autour, molette pour zoomer.
 * Utilisée seulement quand le navigateur refuse de créer un contexte WebGL.
 */
type V3 = [number, number, number];
interface Poly { pts: V3[]; fill: string; stroke?: string; alpha?: number; shade?: boolean; after?: (pp: [number, number][]) => void }

const BODY = { x: 0.8, y: 2.4, z: 0.3 };
const FRONT = BODY.z;
const LED: V3 = [0, 2.05, FRONT];
const ANT_TIP: V3 = [0.72, 3.35, 0];
const SLOTS: V3[] = [[2.1, 0, 1.3], [0.2, 0, 2.1], [2.9, 0, -0.5]];

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, fill: string, stroke?: string): Poly[] {
  const p = (x: number, y: number, z: number): V3 => [x, y, z];
  return [
    { pts: [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], fill, stroke, shade: true },
    { pts: [p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0)], fill, stroke, shade: true },
    { pts: [p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)], fill, stroke, shade: true },
    { pts: [p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)], fill, stroke, shade: true },
    { pts: [p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)], fill, stroke, shade: true },
    { pts: [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)], fill, stroke, shade: true },
  ];
}

function shadeHex(hex: string, k: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

interface Port { tag: HTMLElement; val: HTMLElement; note: HTMLElement; at: V3; side: 'left' | 'right'; y: number; shown: number | null; decimals: number }

export class Scene3DLite implements TwinView {
  readonly el: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private overlay: HTMLDivElement;
  private ro: ResizeObserver;
  private w = 0;
  private h = 0;
  private yaw = -0.5;
  private pitch = 0.26;
  private dist = 10;
  private lastUser = -1e9;
  private drag: { x: number; y: number; yaw: number; pitch: number } | null = null;
  private ports: Record<string, Port> = {};
  private emitters = new Map<string, { btn: HTMLButtonElement; slot: number; icon: string }>();
  private rings: { born: number; color: string; from: V3; lost?: boolean; dur: number }[] = [];
  private battTxt: HTMLElement;
  private last = performance.now();
  private clock = 0;
  private slow = false;
  private ledFlashUntil = 0;
  private museum: boolean;
  private luxKey: string | null;
  private lux = 0;

  constructor(
    private pack: MissionPack,
    private onRemoveCause: (id: string) => void,
    private pal: Palette,
    private reduced: boolean,
    reason = '',
  ) {
    const c2d = document.createElement('canvas').getContext('2d');
    if (!c2d) throw new Error('Canvas 2D indisponible');
    this.museum = pack.meta.setting === 'museum';
    this.luxKey = Object.keys(pack.sensors).find((k) => pack.sensors[k].unit === 'lx') ?? null;
    this.el = document.createElement('div');
    this.el.className = 'v3d v3d-lite';
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', tr('v.aria3d', { n: pack.meta.objectName }));
    if (reason) this.el.dataset.reason = reason;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    this.overlay = document.createElement('div');
    this.overlay.className = 'v3d-overlay';
    this.el.append(this.canvas, this.overlay);

    for (const [id, def] of Object.entries(pack.sensors)) {
      const side = def.pos?.side === 'left' ? 'left' : 'right';
      const y = def.pos?.y ?? 50;
      const tag = document.createElement('div');
      tag.className = 'tag3d';
      tag.innerHTML = `<span class="lab">${esc(def.label)}</span><span class="note"></span><span class="v"><b>—</b><span class="unit">${esc(def.unit)}</span></span>`;
      this.overlay.appendChild(tag);
      const at: V3 = [side === 'left' ? -0.3 : 0.3, y < 50 ? 1.45 : 0.85, FRONT];
      this.ports[id] = { tag, val: tag.querySelector('b')!, note: tag.querySelector('.note')!, at, side, y, shown: null, decimals: def.decimals };
    }
    this.battTxt = document.createElement('span');
    this.battTxt.className = 'batt3d';
    this.overlay.appendChild(this.battTxt);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      this.yaw = this.drag.yaw + (e.clientX - this.drag.x) * 0.008;
      this.pitch = Math.max(-0.05, Math.min(0.75, this.drag.pitch + (e.clientY - this.drag.y) * 0.005));
      this.lastUser = performance.now();
    });
    const end = () => (this.drag = null);
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.dist = Math.max(6.5, Math.min(15, this.dist + Math.sign(e.deltaY) * 0.6));
      this.lastUser = performance.now();
    }, { passive: false });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
  }

  private resize() {
    const r = this.el.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ------------------------------------------------------------ Projection

  private view(p: V3): V3 {
    const tx = this.museum ? -0.75 : 0;
    const x = p[0] - tx, y = p[1] - 1.3, z = p[2];
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const x1 = cy * x + sy * z, z1 = -sy * x + cy * z;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    return [x1, cp * y - sp * z1, sp * y + cp * z1];
  }

  private proj(p: V3): [number, number, number] {
    const v = this.view(p);
    const f = Math.min(this.w, this.h * 1.45) * 1.05;
    const s = f / Math.max(0.5, this.dist - v[2]);
    return [this.w / 2 + v[0] * s, this.h * 0.56 - v[1] * s, v[2]];
  }

  // ------------------------------------------------------------ TwinView

  update(s: SimState, sensorLevel: Record<string, Level | null>) {
    if (!this.w) this.resize();
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.clock += dt * (this.slow ? 0.15 : 1);
    if (!this.reduced && !this.drag && now - this.lastUser > 3000) this.yaw += Math.sin(this.clock * 0.25) * dt * 0.06;
    const lr = this.luxKey ? s.lastMsg?.readings[this.luxKey] : undefined;
    if (typeof lr === 'number') this.lux += (Math.min(1, lr / 300) - this.lux) * Math.min(1, dt * 3);
    this.syncEmitters(s.causes);
    this.draw(s, sensorLevel, now);
    this.updateTags(s, sensorLevel, dt);
    const bat = batteryFraction(s, this.pack);
    this.battTxt.textContent = `${fmtNumber(bat * 100, bat < 0.995 ? 1 : 0)} %`;
  }

  private levelColor(l: Level | null | undefined) {
    const p = this.pal;
    return l === 'critical' ? p.crit : l === 'incident' ? p.warn : p.ok;
  }

  private draw(s: SimState, sensorLevel: Record<string, Level | null>, now: number) {
    const g = this.ctx;
    const p = this.pal;
    g.clearRect(0, 0, this.w, this.h);
    const lvlCol = this.levelColor(s.level);

    // Sol : anneaux et lueur de l'état.
    const c0 = this.proj([0, 0, 0]);
    const glow = g.createRadialGradient(c0[0], c0[1], 4, c0[0], c0[1], Math.min(this.w, this.h) * 0.45);
    glow.addColorStop(0, `${lvlCol}44`);
    glow.addColorStop(1, `${lvlCol}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, this.w, this.h);
    g.strokeStyle = p.line;
    g.lineWidth = 1;
    for (const r of [1.6, 2.6, 3.6]) {
      g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const q = this.proj([Math.cos(a) * r, 0, Math.sin(a) * r]);
        i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      }
      g.stroke();
    }
    // Ombre de l'objet.
    const sh = this.proj([0, 0, 0]);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.beginPath();
    g.ellipse(sh[0], sh[1], Math.abs(this.proj([1.1, 0, 0])[0] - sh[0]) + 10, 10, 0, 0, Math.PI * 2);
    g.fill();

    const polys: Poly[] = [];
    const body = this.museum ? '#d8d0bf' : '#9aa7b6';
    const brass = this.museum ? '#c9a96a' : p.accent;
    if (this.museum) {
      polys.push(...box(-3.2, -2.1, 0, 1.15, -1.3, -0.2, '#3b3a3a'));
      polys.push({ pts: [[-3.2, 1.15, -0.2], [-2.1, 1.15, -0.2], [-2.1, 1.19, -0.2], [-3.2, 1.19, -0.2]], fill: brass, shade: true });
      // Tirage sur pupitre incliné.
      polys.push({ pts: [[-2.95, 1.2, -0.55], [-2.35, 1.2, -0.55], [-2.35, 1.6, -0.85], [-2.95, 1.6, -0.85]], fill: '#efe8d8', shade: true, after: (pp) => {
        g.fillStyle = '#c9b48e';
        const [a, b, c, d] = pp;
        g.beginPath();
        g.moveTo(a[0] + (d[0] - a[0]) * 0.15 + (b[0] - a[0]) * 0.12, a[1] + (d[1] - a[1]) * 0.15);
        g.lineTo(b[0] + (c[0] - b[0]) * 0.15 - (b[0] - a[0]) * 0.12, b[1] + (c[1] - b[1]) * 0.15);
        g.lineTo(c[0] - (c[0] - d[0]) * 0.12, c[1] + (b[1] - c[1]) * 0.15);
        g.lineTo(d[0] + (c[0] - d[0]) * 0.12, d[1] + (a[1] - d[1]) * 0.15);
        g.closePath();
        g.fill();
      } });
    }
    // Socle laiton, boîtier, antenne.
    polys.push(...box(-0.92, 0.92, -0.08, 0.02, -0.42, 0.42, brass));
    const bodyPolys = box(-BODY.x, BODY.x, 0.02, BODY.y, -BODY.z, BODY.z, body);
    bodyPolys[0].after = (pp) => this.drawFront(pp, s, sensorLevel, now, brass);
    polys.push(...bodyPolys);

    // Peintre : du plus loin au plus proche, faces arrière ignorées.
    const items = polys
      .map((poly) => {
        const vs = poly.pts.map((q) => this.view(q));
        const pp = poly.pts.map((q) => this.proj(q));
        const area = pp.reduce((acc, a, i) => { const b = pp[(i + 1) % pp.length]; return acc + (a[0] * b[1] - b[0] * a[1]); }, 0);
        const depth = vs.reduce((acc, v) => acc + v[2], 0) / vs.length;
        // Normale (vue) pour l'ombrage : lumière venant du haut à gauche, vers la caméra.
        const [a, b, c] = vs;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const len = Math.hypot(n[0], n[1], n[2]) || 1;
        const light = (-0.35 * n[0] + 0.75 * n[1] + 0.55 * n[2]) / len;
        return { poly, pp, area, depth, light };
      })
      .filter((x) => x.area < 0)
      .sort((x, y) => x.depth - y.depth);
    for (const it of items) {
      g.beginPath();
      it.pp.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.globalAlpha = it.poly.alpha ?? 1;
      g.fillStyle = it.poly.shade ? shadeHex(it.poly.fill, 0.62 + 0.45 * Math.max(0, it.light)) : it.poly.fill;
      g.fill();
      g.strokeStyle = it.poly.stroke ?? 'rgba(0,0,0,.12)';
      g.stroke();
      g.globalAlpha = 1;
      it.poly.after?.(it.pp.map((q) => [q[0], q[1]]));
    }

    if (this.museum) this.drawMuseumLight(g);

    // Antenne.
    const a0 = this.proj([0.5, BODY.y, 0]);
    const a1 = this.proj(ANT_TIP);
    g.strokeStyle = p.muted;
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(a0[0], a0[1]);
    g.lineTo(a1[0], a1[1]);
    g.stroke();
    g.fillStyle = p.accent;
    g.beginPath();
    g.arc(a1[0], a1[1], 5, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 1;

    this.drawEmitters(g, now);
    this.drawRings(g, now);
  }

  /** Face avant : plaque cerclée, ports des capteurs, LED d'état, nom, batterie. */
  private drawFront(pp: [number, number][], s: SimState, sensorLevel: Record<string, Level | null>, now: number, brass: string) {
    const g = this.ctx;
    const quad = (x0: number, x1: number, y0: number, y1: number, fill: string, stroke?: string) => {
      const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => this.proj([x, y, FRONT + 0.001]));
      g.beginPath();
      q.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = 3;
        g.stroke();
        g.lineWidth = 1;
      }
    };
    void pp;
    quad(-0.56, 0.56, 0.5, 1.8, '#1b2330', brass);
    const scale = (p: V3) => {
      const a = this.proj(p);
      const b = this.proj([p[0] + 0.1, p[1], p[2]]);
      return { x: a[0], y: a[1], r: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    };
    for (const [id, port] of Object.entries(this.ports)) {
      const st = s.sensors[id];
      const col = st?.suspect ? this.pal.warn : this.levelColor(sensorLevel[id]);
      const q = scale(port.at);
      g.fillStyle = `${col}33`;
      g.beginPath();
      g.arc(q.x, q.y, q.r * 1.9, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(q.x, q.y, q.r * 0.95, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1;
    }
    // LED : couleur de l'état, clignote en alerte.
    const led = scale(LED);
    const lvl = s.level;
    const blink = this.reduced || lvl === 'normal' ? 1 : Math.sin(now / (lvl === 'critical' ? 90 : 250)) > -0.2 ? 1 : 0.3;
    const flash = now < this.ledFlashUntil ? 1.6 : 1;
    const col = this.levelColor(lvl);
    const halo = this.ctx.createRadialGradient(led.x, led.y, 1, led.x, led.y, led.r * 5 * flash);
    halo.addColorStop(0, `${col}aa`);
    halo.addColorStop(1, `${col}00`);
    g.globalAlpha = blink;
    g.fillStyle = halo;
    g.beginPath();
    g.arc(led.x, led.y, led.r * 5 * flash, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.arc(led.x, led.y, led.r * 1.1, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    // Nom de l'appareil et batterie.
    const nm = this.proj([0, 0.3, FRONT]);
    g.fillStyle = this.museum ? '#3a332a' : this.pal.ink;
    g.font = `600 ${Math.max(9, led.r * 0.9)}px ui-monospace, Consolas, monospace`;
    g.textAlign = 'center';
    g.fillText(this.pack.device.id.toUpperCase(), nm[0], nm[1]);
    const bt = this.proj([0, 0.12, FRONT]);
    this.place(this.battTxt, bt[0] - 18, bt[1] - 2);
  }

  private drawMuseumLight(g: CanvasRenderingContext2D) {
    const k = this.lux;
    const top = this.proj([-2.65, 4.6, -0.75]);
    const l = this.proj([-3.15, 1.2, -0.75]);
    const r = this.proj([-2.15, 1.2, -0.75]);
    const warm = k > 0.6 ? '255, 197, 77' : '255, 230, 191';
    const grad = g.createLinearGradient(top[0], top[1], top[0], l[1]);
    grad.addColorStop(0, `rgba(${warm}, ${0.05 + 0.45 * k})`);
    grad.addColorStop(1, `rgba(${warm}, ${0.02 + 0.22 * k})`);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(top[0] - 4, top[1]);
    g.lineTo(top[0] + 4, top[1]);
    g.lineTo(r[0], r[1]);
    g.lineTo(l[0], l[1]);
    g.closePath();
    g.fill();
    // Cloche de verre (arêtes laiton).
    g.strokeStyle = 'rgba(201,169,106,.75)';
    g.fillStyle = 'rgba(200,225,255,.08)';
    for (const face of box(-3.15, -2.15, 1.19, 1.95, -1.25, -0.25, '#ffffff')) {
      const pp = face.pts.map((q) => this.proj(q));
      g.beginPath();
      pp.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  private drawEmitters(g: CanvasRenderingContext2D, now: number) {
    for (const [, em] of this.emitters) {
      const q = this.proj(SLOTS[em.slot % SLOTS.length]);
      const pulse = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(now / 300 + em.slot);
      g.fillStyle = `${this.pal.accent}${Math.round(30 + 40 * pulse).toString(16).padStart(2, '0')}`;
      g.beginPath();
      g.ellipse(q[0], q[1], 34, 12, 0, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.translate(q[0] - 14, q[1] - 46 - 4 * pulse);
      g.scale(28 / 24, 28 / 24);
      g.strokeStyle = this.pal.accent;
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke(new Path2D(iconPath(em.icon)));
      g.restore();
      this.place(em.btn, q[0] - em.btn.offsetWidth / 2, q[1] + 14);
    }
  }

  private drawRings(g: CanvasRenderingContext2D, now: number) {
    this.rings = this.rings.filter((r) => now - r.born < r.dur);
    for (const r of this.rings) {
      const u = (now - r.born) / r.dur;
      if (u < 0) continue;
      const q = this.proj(r.from);
      g.strokeStyle = r.color;
      g.globalAlpha = 0.9 * (1 - u);
      g.lineWidth = 2.5;
      g.setLineDash(r.lost ? [5, 5] : []);
      g.beginPath();
      g.arc(q[0], q[1], 8 + u * 70, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
    g.lineWidth = 1;
  }

  private place(el: HTMLElement, x: number, y: number) {
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  /** Étiquettes HTML des capteurs, reliées à leur port par un trait. */
  private updateTags(s: SimState, sensorLevel: Record<string, Level | null>, dt: number) {
    const g = this.ctx;
    for (const [id, ref] of Object.entries(this.ports)) {
      const st = s.sensors[id];
      const reading = s.lastMsg?.readings[id];
      if (reading === undefined) {
        ref.shown = null;
        ref.val.textContent = '—';
      } else {
        ref.shown = ref.shown === null || this.reduced ? reading : ref.shown + (reading - ref.shown) * (1 - Math.exp(-dt * 7));
        if (Math.abs(ref.shown - reading) < 0.5 * 10 ** -ref.decimals) ref.shown = reading;
        ref.val.textContent = fmtNumber(ref.shown, ref.decimals);
      }
      const lvl = sensorLevel[id];
      const cls = st?.suspect ? 'suspect' : lvl === 'critical' ? 'crit' : lvl === 'incident' ? 'warn' : '';
      if (ref.tag.dataset.state !== cls) {
        ref.tag.dataset.state = cls;
        ref.tag.className = `tag3d ${cls}`;
        ref.note.textContent = st?.suspect ? tr('v.suspect') : '';
      }
      const tw = ref.tag.offsetWidth || 150;
      const th = ref.tag.offsetHeight || 56;
      const x = ref.side === 'left' ? 12 : this.w - tw - 12;
      const y = Math.min(this.h - th - 8, Math.max(8, (ref.y / 100) * this.h - th / 2));
      this.place(ref.tag, x, y);
      const port = this.proj(ref.at);
      g.strokeStyle = this.pal.muted;
      g.globalAlpha = 0.55;
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(ref.side === 'left' ? x + tw : x, y + th / 2);
      g.lineTo(port[0], port[1]);
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  private syncEmitters(causes: string[]) {
    for (const [id, em] of this.emitters) {
      if (!causes.includes(id)) {
        em.btn.remove();
        this.emitters.delete(id);
      }
    }
    causes.forEach((id) => {
      if (this.emitters.has(id)) return;
      const def = this.pack.causes[id];
      if (!def) return;
      const used = new Set([...this.emitters.values()].map((e) => e.slot));
      let slot = 0;
      while (used.has(slot)) slot++;
      const btn = document.createElement('button');
      btn.className = 'elab3d';
      btn.setAttribute('aria-label', tr('v.remove', { l: def.label }));
      btn.innerHTML = `${esc(def.label)}<small>${esc(tr('v.removeShort'))}</small>`;
      btn.addEventListener('click', () => this.onRemoveCause(id));
      this.overlay.appendChild(btn);
      this.emitters.set(id, { btn, slot, icon: def.icon });
    });
  }

  pulse(lost: boolean, reduced: boolean) {
    if (reduced) return;
    const now = performance.now();
    this.rings.push({ born: now, color: lost ? this.pal.crit : this.pal.accent, from: ANT_TIP, lost, dur: 1300 });
  }

  beep(level: Level, reduced: boolean) {
    this.ledFlashUntil = performance.now() + 400;
    if (reduced) return;
    const now = performance.now();
    const color = level === 'critical' ? this.pal.crit : this.pal.warn;
    for (const d of [0, 150, 300]) this.rings.push({ born: now + d, color, from: LED, dur: 900 });
  }

  highlight(target: string) {
    let el: HTMLElement | null = null;
    if (target === 'led') this.ledFlashUntil = performance.now() + 900;
    else if (target.startsWith('sensor:')) el = this.ports[target.slice(7)]?.tag ?? null;
    else if (target.startsWith('cause:')) el = this.emitters.get(target.slice(6))?.btn ?? null;
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el!.classList.remove('flash'), 900);
  }

  setSlow(slow: boolean) {
    this.slow = slow;
  }

  reset() {
    this.syncEmitters([]);
    this.rings = [];
  }

  dispose() {
    this.ro.disconnect();
    this.el.remove();
  }
}
