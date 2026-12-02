import type { Level, MissionPack } from '../mission/schema';
import type { SimState } from '../engine/state';

/**
 * Ambiance visuelle de l'objet, dérivée de l'état de la simulation.
 * Fidèle au principe du jumeau : on ne lit que ce que MESURENT les capteurs (jamais la vérité cachée),
 * et on ignore un capteur que l'objet juge suspect. Toutes les intensités vont de 0 à 1.
 */
export interface Ambience {
  level: Level;
  /** Surcharge électrique (icône « bolt »). */
  surge: number;
  /** Chaleur (icône « heat »). */
  heat: number;
  /** Humidité / eau (icône « water »). */
  wet: number;
  /** Capteur en panne : 1 tant que l'objet est dupé, plus faible une fois la panne soupçonnée. */
  glitch: number;
  glitchSensor: string | null;
  /** Ventilation : monte progressivement pendant le démarrage, 1 quand elle tourne. */
  cooling: number;
  /** Alimentation coupée : le local s'éteint. */
  powerOff: boolean;
}

interface Channel {
  sensor: string;
  rest: number;
  span: number;
}

export interface AmbienceModel {
  channels: Partial<Record<'surge' | 'heat' | 'wet', Channel>>;
  coolActions: { id: string; delayS: number }[];
  offActions: string[];
}

const ICON_CHANNEL: Record<string, 'surge' | 'heat' | 'wet'> = { bolt: 'surge', heat: 'heat', water: 'wet' };

/** Analyse le pack une fois : quelle grandeur nourrit quel effet, quelles actions refroidissent ou coupent. */
export function ambienceModel(pack: MissionPack): AmbienceModel {
  const channels: AmbienceModel['channels'] = {};
  for (const c of Object.values(pack.causes)) {
    const ch = ICON_CHANNEL[c.icon];
    const target = c.effects?.[0]?.target;
    if (!ch || !target || channels[ch]) continue;
    const sensor = Object.entries(pack.sensors).find(([, s]) => s.measures === target)?.[0];
    const w = pack.world[target];
    if (!sensor || !w) continue;
    // Échelle : du repos au seuil critique (ou, à défaut, au plus haut seuil connu) pour cette grandeur.
    const ths = pack.rules
      .filter((r) => r.when.kind === 'threshold' && r.when.sensor === sensor && r.when.above !== undefined)
      .map((r) => ({ v: (r.when as { above: number }).above, crit: r.level === 'critical' }));
    const crit = ths.filter((t) => t.crit).map((t) => t.v);
    const top = crit.length ? Math.min(...crit) : ths.length ? Math.max(...ths.map((t) => t.v)) * 1.3 : (w.max ?? w.rest * 2);
    channels[ch] = { sensor, rest: w.rest, span: Math.max(top - w.rest, 1e-6) };
  }
  const heatVar = channels.heat ? pack.sensors[channels.heat.sensor].measures : null;
  const coolActions: AmbienceModel['coolActions'] = [];
  const offActions: string[] = [];
  for (const [id, a] of Object.entries(pack.actions)) {
    if (a.effects.some((e) => e.kind === 'set' && e.value === 0)) offActions.push(id);
    else if (a.effects.some((e) => e.kind === 'rate' && e.rate < 0 && (!heatVar || e.target === heatVar))) coolActions.push({ id, delayS: a.delayS ?? 0 });
  }
  return { channels, coolActions, offActions };
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function readAmbience(m: AmbienceModel, s: SimState): Ambience {
  const ch = (k: 'surge' | 'heat' | 'wet') => {
    const c = m.channels[k];
    if (!c) return 0;
    const st = s.sensors[c.sensor];
    if (!st || st.suspect) return 0;
    return clamp01((st.value - c.rest) / c.span);
  };
  let glitch = 0;
  let glitchSensor: string | null = null;
  for (const [k, st] of Object.entries(s.sensors)) {
    if (!st.fault) continue;
    const g = st.suspect ? 0.35 : 1;
    if (g > glitch) {
      glitch = g;
      glitchSensor = k;
    }
  }
  let cooling = 0;
  for (const c of m.coolActions) {
    if (s.applied.includes(c.id)) cooling = 1;
    else {
      const p = s.pending.find((x) => x.action === c.id);
      if (p && c.delayS > 0) cooling = Math.max(cooling, 0.35 * clamp01(1 - (p.at - s.t) / c.delayS));
    }
  }
  return {
    level: s.level,
    surge: ch('surge'),
    heat: ch('heat'),
    wet: ch('wet'),
    glitch,
    glitchSensor,
    cooling,
    powerOff: m.offActions.some((id) => s.applied.includes(id)),
  };
}

/** Lissage exponentiel indépendant de la cadence d'images. */
export function ease(cur: number, target: number, dt: number, rate = 4): number {
  return cur + (target - cur) * (1 - Math.exp(-dt * rate));
}
