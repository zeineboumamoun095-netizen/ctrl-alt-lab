import type { Level } from '../mission/schema';
import { tr } from '../core/i18n';

/** Prépare un canvas net sur écran haute densité et renvoie son contexte en coordonnées CSS. */
export function prepCanvas(c: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (!w || !h) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export interface Palette {
  ink: string;
  muted: string;
  line: string;
  ok: string;
  warn: string;
  crit: string;
  accent: string;
  a: string;
  b: string;
  surface: string;
}

export function readPalette(el: Element): Palette {
  const cs = getComputedStyle(el);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    ink: v('--twin-ink'), muted: v('--twin-muted'), line: v('--twin-line'), surface: v('--twin-surface'),
    ok: v('--twin-ok'), warn: v('--twin-warn'), crit: v('--twin-crit'),
    accent: v('--twin-accent'), a: v('--twin-future-a'), b: v('--twin-future-b'),
  };
}

export function levelColor(p: Palette, l: Level) {
  return l === 'critical' ? p.crit : l === 'incident' ? p.warn : p.ok;
}

/** Petite courbe des mesures reçues (fenêtre glissante). */
export function drawSpark(c: HTMLCanvasElement, pts: { t: number; v: number }[], now: number, windowS: number, color: string, p: Palette, pulse: number | null = null) {
  const r = prepCanvas(c);
  if (!r) return;
  const { ctx, w, h } = r;
  const from = now - windowS;
  const vis = pts.filter((q) => q.t >= from);
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h - 0.5);
  ctx.lineTo(w, h - 0.5);
  ctx.stroke();
  if (vis.length < 2) return;
  let min = Infinity;
  let max = -Infinity;
  for (const q of vis) {
    min = Math.min(min, q.v);
    max = Math.max(max, q.v);
  }
  const pad = Math.max((max - min) * 0.15, 0.5);
  min -= pad;
  max += pad;
  const x = (t: number) => ((t - from) / windowS) * w;
  const y = (v: number) => h - 3 - ((v - min) / (max - min)) * (h - 6);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  vis.forEach((q, i) => (i ? ctx.lineTo(x(q.t), y(q.v)) : ctx.moveTo(x(q.t), y(q.v))));
  ctx.stroke();
  const last = vis[vis.length - 1];
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x(last.t), y(last.v), 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Tête de la courbe : un halo qui respire, signe que la mesure est vivante.
  if (pulse !== null) {
    ctx.globalAlpha = 0.18 + 0.22 * pulse;
    ctx.beginPath();
    ctx.arc(x(last.t), y(last.v), 4 + 3 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/**
 * Courbe d'un futur : la ligne est colorée selon l'état (normal / incident / critique) à chaque instant,
 * avec les seuils des règles en pointillés. `progress` (0–1) anime l'avancée du futur.
 */
export function drawFuture(
  c: HTMLCanvasElement,
  trace: { t: number; v: number; level: Level }[],
  horizonS: number,
  range: { min: number; max: number },
  thresholds: { v: number; level: Level }[],
  unit: string,
  progress: number,
  p: Palette,
  fmtT: (s: number) => string,
) {
  const r = prepCanvas(c);
  if (!r) return;
  const { ctx, w, h } = r;
  const L = 40;
  const B = 20;
  const T = 8;
  const R = 8;
  const pw = w - L - R;
  const ph = h - T - B;
  const x = (t: number) => L + (t / horizonS) * pw;
  const y = (v: number) => T + ph - ((v - range.min) / (range.max - range.min)) * ph;

  ctx.font = '11px ui-monospace, Consolas, monospace';
  ctx.fillStyle = p.muted;
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {
    const v = range.min + ((range.max - range.min) * i) / 3;
    const yy = Math.round(y(v)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(L, yy);
    ctx.lineTo(w - R, yy);
    ctx.stroke();
    ctx.fillText(`${Math.round(v)}${unit.length <= 2 ? unit : ''}`, L - 6, yy);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i <= 3; i++) {
    const t = (horizonS * i) / 3;
    ctx.fillText(i === 0 ? tr('now') : `+${fmtT(t)}`, Math.min(Math.max(x(t), L + 30), w - R - 22), h - B + 5);
  }

  ctx.setLineDash([4, 4]);
  for (const th of thresholds) {
    if (th.v < range.min || th.v > range.max) continue;
    ctx.strokeStyle = levelColor(p, th.level);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(L, y(th.v));
    ctx.lineTo(w - R, y(th.v));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const until = horizonS * progress;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1];
    const b = trace[i];
    if (a.t > until) break;
    ctx.strokeStyle = levelColor(p, b.level);
    ctx.beginPath();
    ctx.moveTo(x(a.t), y(a.v));
    ctx.lineTo(x(Math.min(b.t, until)), y(b.t <= until ? b.v : a.v + ((b.v - a.v) * (until - a.t)) / (b.t - a.t)));
    ctx.stroke();
  }
}

/** Frise : bande colorée par état + repères d'événements. */
export function drawTimeline(
  c: HTMLCanvasElement,
  track: { t: number; level: Level }[],
  marks: { t: number; kind: string }[],
  from: number,
  to: number,
  p: Palette,
) {
  const r = prepCanvas(c);
  if (!r) return;
  const { ctx, w, h } = r;
  const span = Math.max(to - from, 1);
  const x = (t: number) => ((t - from) / span) * w;
  const bandY = h / 2 - 5;
  ctx.fillStyle = p.line;
  ctx.fillRect(0, bandY, w, 10);
  for (let i = 0; i < track.length; i++) {
    const s = Math.max(track[i].t, from);
    const e = i + 1 < track.length ? track[i + 1].t : to;
    if (e < from) continue;
    ctx.fillStyle = levelColor(p, track[i].level);
    ctx.globalAlpha = track[i].level === 'normal' ? 0.45 : 0.9;
    ctx.fillRect(x(s), bandY, Math.max(x(e) - x(s), 1), 10);
  }
  ctx.globalAlpha = 1;
  for (const m of marks) {
    if (m.t < from) continue;
    const xx = x(m.t);
    if (m.kind === 'decision' || m.kind === 'fork') {
      ctx.fillStyle = m.kind === 'fork' ? p.accent : p.warn;
      ctx.beginPath();
      ctx.moveTo(xx, bandY - 10);
      ctx.lineTo(xx + 5, bandY - 5);
      ctx.lineTo(xx, bandY);
      ctx.lineTo(xx - 5, bandY - 5);
      ctx.closePath();
      ctx.fill();
    } else if (m.kind === 'action' || m.kind === 'cause') {
      ctx.fillStyle = m.kind === 'action' ? p.ink : p.muted;
      ctx.fillRect(xx - 1, bandY + 12, 2, 8);
    }
  }
}
