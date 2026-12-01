import type { Level, MissionPack } from '../mission/schema';

export interface SensorState {
  /** Dernière lecture du capteur (ce que voit l'objet, pas la vérité). */
  value: number;
  /** Réponse lente du capteur vers la vraie valeur. */
  lagged: number;
  bias: number;
  /** Panne réelle (vérité cachée, jamais affichée telle quelle). */
  fault: null | 'stuck' | 'spike';
  /** Historique échantillonné à 1 Hz (120 s max). */
  hist: number[];
  /** Diagnostic de l'objet : il pense que ce capteur ment. */
  suspect: boolean;
  suspectReason: string;
  /**
   * Jusqu'à cet instant, un saut brutal est ATTENDU (l'objet vient lui-même de commander
   * un changement instantané, ex. coupure) : pas de soupçon de panne.
   */
  quietUntil: number;
  /** Dernier changement instantané commandé par l'objet sur la grandeur mesurée. */
  commandedAt: number;
}

export interface AlertState {
  active: boolean;
  since: number;
  pendingSince: number | null;
}

/** Message radio, au format d'un vrai objet connecté (MQTT/JSON). `source: "sim"` est obligatoire. */
export interface Telemetry {
  device: string;
  ts: number;
  seq: number;
  source: 'sim';
  battery: number;
  rssi: number;
  level: Level;
  readings: Record<string, number>;
}

export interface SimState {
  /** Temps simulé (s). */
  t: number;
  rng: number;
  nextHistT: number;
  world: Record<string, number>;
  /** Causes actives (perturbations posées par l'utilisateur). */
  causes: string[];
  /** Actions en cours (effets continus et coûts par seconde). */
  applied: string[];
  pending: { action: string; at: number }[];
  sensors: Record<string, SensorState>;
  energyJ: number;
  nextTxT: number;
  seq: number;
  lastMsg: Telemetry | null;
  alerts: Record<string, AlertState>;
  level: Level;
  costs: Record<string, number>;
  critTime: number;
  firstCritT: number | null;
}

export type SimEvent =
  | { type: 'state.changed'; t: number; from: Level; to: Level }
  | { type: 'alert.raised'; t: number; id: string; level: Exclude<Level, 'normal'>; title: string; message: string; recommend: string[] }
  | { type: 'alert.cleared'; t: number; id: string; title: string }
  | { type: 'sensor.suspect'; t: number; sensor: string; reason: string; peersCalm: boolean }
  | { type: 'decision.requested'; t: number; alertId: string; title: string; message: string; options: string[]; recommended: string }
  | { type: 'telemetry'; t: number; msg: Telemetry }
  | { type: 'packet.lost'; t: number; seq: number }
  | { type: 'cause.added' | 'cause.removed'; t: number; id: string }
  | { type: 'action.scheduled' | 'action.applied' | 'action.cancelled'; t: number; id: string }
  | { type: 'sensor.fault'; t: number; sensor: string; kind: 'stuck' | 'spike' };

export type SimInput =
  | { type: 'addCause'; id: string }
  | { type: 'removeCause'; id: string }
  | { type: 'action'; id: string }
  | { type: 'cancelAction'; id: string };

export function createState(pack: MissionPack, seed = pack.sim.seed): SimState {
  const world: Record<string, number> = {};
  for (const [k, def] of Object.entries(pack.world)) world[k] = def.initial;

  const sensors: Record<string, SensorState> = {};
  for (const [k, def] of Object.entries(pack.sensors)) {
    const v = world[def.measures];
    sensors[k] = { value: v, lagged: v, bias: 0, fault: null, hist: [], suspect: false, suspectReason: '', quietUntil: 0, commandedAt: -1e9 };
  }

  const costs: Record<string, number> = {};
  for (const k of Object.keys(pack.costs)) costs[k] = 0;

  return {
    t: 0,
    rng: seed >>> 0,
    nextHistT: 0,
    world,
    causes: [],
    applied: [],
    pending: [],
    sensors,
    energyJ: pack.device.batteryWh * 3600,
    nextTxT: 0,
    seq: 0,
    lastMsg: null,
    alerts: {},
    level: 'normal',
    costs,
    critTime: 0,
    firstCritT: null,
  };
}

export function batteryFraction(s: SimState, pack: MissionPack): number {
  return Math.max(0, s.energyJ / (pack.device.batteryWh * 3600));
}

export function cloneState(s: SimState): SimState {
  return structuredClone(s);
}
