import type { KpiDef, Level, MissionPack } from '../mission/schema';
import { applyInput, step } from './step';
import { batteryFraction, cloneState, type SimEvent, type SimState } from './state';

export interface FutureTrace {
  t: number;
  /** Vraie valeur de la grandeur suivie (le futur simulé connaît la vérité). */
  v: number;
  level: Level;
}

export interface FutureOutcome {
  action: string;
  trace: FutureTrace[];
  /** null = « jamais » (pour timeToCritical). */
  kpis: Record<string, number | null>;
  finalLevel: Level;
}

export interface ForkResult {
  t0: number;
  horizonS: number;
  focus: string;
  a: FutureOutcome;
  b: FutureOutcome;
}

const TRACE_POINTS = 180;

/**
 * Fait avancer une copie de l'état avec une décision donnée, sans affichage.
 * Les deux futurs partent du MÊME état exact, hasard compris : seule la décision diffère.
 */
export function runFuture(s0: SimState, pack: MissionPack, action: string, horizonS: number, focus: string): FutureOutcome {
  const s = cloneState(s0);
  const sink: SimEvent[] = [];
  const t0 = s.t;
  const costs0 = { ...s.costs };
  const crit0 = s.critTime;

  applyInput(s, pack, { type: 'action', id: action }, sink);

  const maxes: Record<string, number> = { ...s.world };
  let firstCrit: number | null = s.level === 'critical' ? 0 : null;
  const every = horizonS / TRACE_POINTS;
  let nextSample = t0;
  const trace: FutureTrace[] = [];

  while (s.t < t0 + horizonS - 1e-9) {
    if (s.t >= nextSample) {
      trace.push({ t: s.t - t0, v: s.world[focus], level: s.level });
      nextSample += every;
    }
    step(s, pack, sink);
    sink.length = 0;
    for (const k in s.world) if (s.world[k] > maxes[k]) maxes[k] = s.world[k];
    if (firstCrit === null && s.level === 'critical') firstCrit = s.t - t0;
  }
  trace.push({ t: s.t - t0, v: s.world[focus], level: s.level });

  const kpis: Record<string, number | null> = {};
  for (const k of pack.kpis) kpis[k.id] = computeKpi(k, s, pack, { firstCrit, crit0, costs0, maxes });

  return { action, trace, kpis, finalLevel: s.level };
}

function computeKpi(
  k: KpiDef,
  s: SimState,
  pack: MissionPack,
  ctx: { firstCrit: number | null; crit0: number; costs0: Record<string, number>; maxes: Record<string, number> },
): number | null {
  switch (k.compute) {
    case 'timeToCritical':
      return ctx.firstCrit;
    case 'timeInCritical':
      return s.critTime - ctx.crit0;
    case 'max':
      return k.of ? ctx.maxes[k.of] : null;
    case 'cost':
      return k.of ? (s.costs[k.of] ?? 0) - (ctx.costs0[k.of] ?? 0) : null;
    case 'batteryEnd':
      return batteryFraction(s, pack) * 100;
  }
}

export function fork(s: SimState, pack: MissionPack, a: string, b: string, focus: string, horizonS = pack.sim.forkHorizonS): ForkResult {
  return {
    t0: s.t,
    horizonS,
    focus,
    a: runFuture(s, pack, a, horizonS, focus),
    b: runFuture(s, pack, b, horizonS, focus),
  };
}

/** Quel futur est meilleur sur ce critère (pas un verdict global : c'est à l'utilisateur de trancher). */
export function betterOf(k: KpiDef, a: number | null, b: number | null): 'a' | 'b' | 'tie' {
  // Pour timeToCritical, null = « jamais » = le meilleur résultat possible.
  const norm = (v: number | null) => (v === null ? (k.compute === 'timeToCritical' ? Infinity : NaN) : v);
  const x = norm(a);
  const y = norm(b);
  if (Number.isNaN(x) || Number.isNaN(y)) return 'tie';
  const eps = Math.max(Math.abs(x), Math.abs(y), 1) * 0.01;
  if (x === y || (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < eps)) return 'tie';
  return (k.better === 'lower' ? x < y : x > y) ? 'a' : 'b';
}
