import { LEVEL_RANK, type Level, type MissionPack, type RuleDef } from '../mission/schema';
import type { SimEvent, SimState } from './state';

const HIST_WINDOW = 60;

/** Pente (unité / min) sur la dernière minute d'historique, ou null si pas assez de données. */
export function slopePerMin(hist: number[]): number | null {
  if (hist.length < 11) return null;
  const k = Math.min(hist.length, HIST_WINDOW + 1);
  const first = hist[hist.length - k];
  const last = hist[hist.length - 1];
  return ((last - first) / (k - 1)) * 60;
}

/** Variation absolue sur la dernière minute. */
export function changeOverMinute(hist: number[]): number {
  if (hist.length < 2) return 0;
  const k = Math.min(hist.length, HIST_WINDOW + 1);
  return Math.abs(hist[hist.length - 1] - hist[hist.length - k]);
}

function compare(v: number, c: { above?: number; below?: number }): boolean {
  if (c.above !== undefined) return v > c.above;
  if (c.below !== undefined) return v < c.below;
  return false;
}

function raise(s: SimState, rule: RuleDef, ev: SimEvent[]) {
  const st = s.alerts[rule.id];
  st.active = true;
  st.since = s.t;
  st.pendingSince = null;
  st.autoDone = false;
  ev.push({ type: 'alert.raised', t: s.t, id: rule.id, level: rule.level, title: rule.title, message: rule.message, recommend: rule.recommend });
  if (rule.decisions?.length) {
    ev.push({
      type: 'decision.requested', t: s.t, alertId: rule.id, title: rule.title, message: rule.message,
      options: rule.decisions, recommended: rule.recommend[0] ?? rule.decisions[0],
    });
  }
}

function clear(s: SimState, id: string, title: string, ev: SimEvent[]) {
  const st = s.alerts[id];
  if (!st?.active) return;
  st.active = false;
  st.pendingSince = null;
  ev.push({ type: 'alert.cleared', t: s.t, id, title });
}

/**
 * Évalue les règles du pack : seuil avec hystérésis et durée minimale, pente, condition ET.
 * Une règle portant sur un capteur jugé suspect est neutralisée : pas de fausse alerte critique
 * à cause d'un capteur qui ment.
 */
export function evaluateRules(s: SimState, pack: MissionPack, ev: SimEvent[]) {
  for (const rule of pack.rules) {
    const st = (s.alerts[rule.id] ??= { active: false, since: 0, pendingSince: null });
    const sensor = s.sensors[rule.when.sensor];
    if (!sensor) continue;

    const alsoOk = !rule.also || compare(s.sensors[rule.also.sensor]?.value ?? NaN, rule.also);
    const alsoSuspect = rule.also ? s.sensors[rule.also.sensor]?.suspect : false;

    if (sensor.suspect || alsoSuspect) {
      clear(s, rule.id, rule.title, ev);
      st.pendingSince = null;
      continue;
    }

    let on: boolean;
    let off: boolean;
    let forS: number;
    const w = rule.when;
    if (w.kind === 'threshold') {
      const v = sensor.value;
      on = compare(v, w);
      off = w.above !== undefined ? v < w.above - w.hysteresis : v > (w.below ?? 0) + w.hysteresis;
      forS = s.t <= s.forceRulesUntil ? 0 : w.forS;
    } else {
      const sl = slopePerMin(sensor.hist);
      on = sl !== null && sl > w.perMin;
      off = sl === null || sl < w.perMin * 0.5;
      forS = w.forS ?? 0;
    }

    if (!st.active) {
      if (on && alsoOk) {
        st.pendingSince ??= s.t;
        if (s.t - st.pendingSince >= forS) raise(s, rule, ev);
      } else {
        st.pendingSince = null;
      }
    } else if (off || !alsoOk) {
      clear(s, rule.id, rule.title, ev);
    }
  }
}

/** Niveau global = alerte active la plus grave (un capteur suspect compte comme incident). */
export function computeLevel(s: SimState, pack: MissionPack): Level {
  let level: Level = 'normal';
  for (const rule of pack.rules) {
    if (s.alerts[rule.id]?.active && LEVEL_RANK[rule.level] > LEVEL_RANK[level]) level = rule.level;
  }
  if (level === 'normal' && Object.values(s.sensors).some((x) => x.suspect)) level = 'incident';
  return level;
}
