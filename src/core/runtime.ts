import type { Level, MissionPack } from '../mission/schema';
import { actionLabel } from '../engine/actions';
import { fork, type ForkResult } from '../engine/fork';
import { applyInput, step } from '../engine/step';
import { batteryFraction, cloneState, createState, type SimEvent, type SimInput, type SimState, type Telemetry } from '../engine/state';

/** Événements publiés par le jumeau. Contrat stable pour le site hôte. */
export type TwinEvent =
  | SimEvent
  | { type: 'fork.opened'; t: number; a: string; b: string }
  | { type: 'fork.result'; t: number; result: ForkResult }
  | { type: 'fork.applied'; t: number; action: string }
  | { type: 'decision.dismissed'; t: number; alertId: string }
  | { type: 'rewound'; t: number };

export interface LogEntry {
  t: number;
  kind: 'alert' | 'clear' | 'decision' | 'action' | 'cause' | 'suspect' | 'state' | 'fork' | 'auto' | 'overshoot';
  level?: Level;
  text: string;
}

export interface PendingDecision {
  alertId: string;
  title: string;
  message: string;
  options: string[];
  recommended: string;
}

/** Instantané lisible de la situation, pour le site hôte ou tout autre consommateur. */
export interface TwinContext {
  t: number;
  level: Level;
  objectName: string;
  alerts: { id: string; title: string; message: string; recommend: string[] }[];
  suspectSensors: { id: string; reason: string }[];
  causes: string[];
  actions: string[];
  pendingDecision: PendingDecision | null;
  lastMessage: Telemetry | null;
  battery: number;
}

interface Snapshot {
  t: number;
  state: SimState;
}

const SNAPSHOT_EVERY_S = 10;
const SNAPSHOT_MAX = 1500;
const SERIES_MAX = 1500;
const MAX_REAL_DT = 0.25;

export class TwinRuntime {
  readonly pack: MissionPack;
  state: SimState;
  speed: number;
  paused = false;
  slowMo = false;
  log: LogEntry[] = [];
  levelTrack: { t: number; level: Level }[] = [];
  series: Record<string, { t: number; v: number }[]> = {};
  pendingDecision: PendingDecision | null = null;
  private snapshots: Snapshot[] = [];
  private acc = 0;
  private listeners = new Set<(e: TwinEvent) => void>();
  private alertInfo = new Map<string, { title: string; message: string; recommend: string[] }>();

  constructor(pack: MissionPack, seed = pack.sim.seed) {
    this.pack = pack;
    this.speed = pack.sim.defaultSpeed;
    this.state = createState(pack, seed);
    this.resetTracks();
  }

  reset(seed = this.pack.sim.seed) {
    this.state = createState(this.pack, seed);
    this.log = [];
    this.pendingDecision = null;
    this.slowMo = false;
    this.alertInfo.clear();
    this.resetTracks();
    this.emit({ type: 'rewound', t: 0 });
  }

  private resetTracks() {
    this.levelTrack = [{ t: 0, level: this.state.level }];
    this.series = {};
    for (const k of Object.keys(this.pack.sensors)) this.series[k] = [];
    this.snapshots = [{ t: 0, state: cloneState(this.state) }];
  }

  on(fn: (e: TwinEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: TwinEvent) {
    for (const fn of this.listeners) {
      try {
        fn(e);
      } catch (err) {
        console.error('[et-si] écouteur en erreur', err);
      }
    }
  }

  /** Avance l'horloge de `realDtS` secondes réelles. */
  advance(realDtS: number) {
    if (this.paused) return;
    const factor = this.slowMo ? this.pack.sim.slowMotion : 1;
    this.acc += Math.min(realDtS, MAX_REAL_DT) * this.speed * factor;
    const dt = this.pack.sim.dt;
    const ev: SimEvent[] = [];
    while (this.acc >= dt) {
      this.acc -= dt;
      step(this.state, this.pack, ev);
      if (this.state.t >= this.snapshots[this.snapshots.length - 1].t + SNAPSHOT_EVERY_S) {
        this.snapshots.push({ t: this.state.t, state: cloneState(this.state) });
        if (this.snapshots.length > SNAPSHOT_MAX) this.snapshots.shift();
      }
    }
    this.dispatch(ev);
  }

  input(i: SimInput) {
    const ev: SimEvent[] = [];
    applyInput(this.state, this.pack, i, ev);
    if (i.type === 'action' && this.pendingDecision) {
      this.pendingDecision = null;
      this.slowMo = false;
    }
    this.dispatch(ev);
  }

  /** Bouton « Simuler un dépassement » : le seuil est franchi tout de suite, l'objet réagit aussitôt. */
  overshoot() {
    if (!this.pack.overshoot) return;
    this.paused = false;
    this.input({ type: 'overshoot' });
  }

  dismissDecision() {
    if (!this.pendingDecision) return;
    const alertId = this.pendingDecision.alertId;
    this.pendingDecision = null;
    this.slowMo = false;
    this.emit({ type: 'decision.dismissed', t: this.state.t, alertId });
  }

  /** Calcule deux futurs à partir de l'instant présent, sans toucher à l'état présent. */
  compare(a: string, b: string): ForkResult {
    const focus = this.focusVariable();
    this.emit({ type: 'fork.opened', t: this.state.t, a, b });
    this.pushLog({ t: this.state.t, kind: 'fork', text: `Comparaison : « ${actionLabel(this.pack, a)} » contre « ${actionLabel(this.pack, b)} »` });
    const result = fork(this.state, this.pack, a, b, focus);
    this.emit({ type: 'fork.result', t: this.state.t, result });
    return result;
  }

  applyFuture(action: string) {
    this.input({ type: 'action', id: action });
    this.slowMo = false;
    this.emit({ type: 'fork.applied', t: this.state.t, action });
  }

  /** Grandeur à suivre dans les futurs : celle de la décision en cours, sinon la première du monde. */
  focusVariable(): string {
    const id = this.pendingDecision?.alertId;
    if (id?.startsWith('suspect:')) return this.pack.sensors[id.slice(8)]?.measures ?? Object.keys(this.pack.world)[0];
    const rule = this.pack.rules.find((r) => r.id === id);
    if (rule) return this.pack.sensors[rule.when.sensor].measures;
    const active = this.pack.rules.find((r) => this.state.alerts[r.id]?.active);
    if (active) return this.pack.sensors[active.when.sensor].measures;
    return Object.keys(this.pack.world)[0];
  }

  /** Revient à l'instantané le plus proche avant `t`. Ce qui suivait est effacé : on repart de là. */
  rewind(t: number) {
    let snap = this.snapshots[0];
    for (const s of this.snapshots) if (s.t <= t) snap = s;
    this.snapshots = this.snapshots.filter((s) => s.t <= snap.t);
    this.state = cloneState(snap.state);
    this.acc = 0;
    this.log = this.log.filter((l) => l.t <= snap.t);
    this.levelTrack = this.levelTrack.filter((l) => l.t <= snap.t);
    if (!this.levelTrack.length) this.levelTrack = [{ t: 0, level: 'normal' }];
    for (const k of Object.keys(this.series)) this.series[k] = this.series[k].filter((p) => p.t <= snap.t);
    this.pendingDecision = null;
    this.slowMo = false;
    this.pushLog({ t: snap.t, kind: 'state', text: `Retour dans le temps : reprise à ${Math.round(snap.t)} s` });
    this.emit({ type: 'rewound', t: snap.t });
  }

  get earliestT() {
    return this.snapshots[0].t;
  }

  getContext(): TwinContext {
    const s = this.state;
    return {
      t: s.t,
      level: s.level,
      objectName: this.pack.meta.objectName,
      alerts: Object.entries(s.alerts)
        .filter(([, a]) => a.active)
        .map(([id]) => ({ id, ...(this.alertInfo.get(id) ?? { title: id, message: '', recommend: [] }) })),
      suspectSensors: Object.entries(s.sensors)
        .filter(([, x]) => x.suspect)
        .map(([id, x]) => ({ id, reason: x.suspectReason })),
      causes: [...s.causes],
      actions: [...s.applied, ...s.pending.map((p) => p.action)],
      pendingDecision: this.pendingDecision,
      lastMessage: s.lastMsg,
      battery: batteryFraction(s, this.pack),
    };
  }

  alertDetails(id: string) {
    return this.alertInfo.get(id);
  }

  private pushLog(l: LogEntry) {
    this.log.push(l);
    if (this.log.length > 500) this.log.shift();
  }

  private dispatch(ev: SimEvent[]) {
    const p = this.pack;
    for (const e of ev) {
      switch (e.type) {
        case 'telemetry':
          for (const [k, v] of Object.entries(e.msg.readings)) {
            const arr = this.series[k];
            arr.push({ t: e.t, v });
            if (arr.length > SERIES_MAX) arr.shift();
          }
          break;
        case 'state.changed':
          this.levelTrack.push({ t: e.t, level: e.to });
          break;
        case 'alert.raised':
          this.alertInfo.set(e.id, { title: e.title, message: e.message, recommend: e.recommend });
          this.pushLog({ t: e.t, kind: 'alert', level: e.level, text: `${e.title} : ${e.message}` });
          break;
        case 'alert.cleared':
          this.pushLog({ t: e.t, kind: 'clear', text: `Fin d’alerte : ${e.title}` });
          if (this.pendingDecision?.alertId === e.id) {
            this.pendingDecision = null;
            this.slowMo = false;
          }
          break;
        case 'decision.requested':
          this.pendingDecision = { alertId: e.alertId, title: e.title, message: e.message, options: e.options, recommended: e.recommended };
          this.slowMo = true;
          this.pushLog({ t: e.t, kind: 'decision', text: `Décision demandée : ${e.title}` });
          break;
        case 'cause.added':
          this.pushLog({ t: e.t, kind: 'cause', text: `Perturbation : ${p.causes[e.id]?.label ?? e.id}` });
          break;
        case 'cause.removed':
          this.pushLog({ t: e.t, kind: 'cause', text: `Perturbation supprimée : ${p.causes[e.id]?.label ?? e.id}` });
          break;
        case 'action.scheduled':
          this.pushLog({ t: e.t, kind: 'action', text: `Action lancée : ${actionLabel(p, e.id)} (effet différé)` });
          break;
        case 'action.applied':
          this.pushLog({ t: e.t, kind: 'action', text: `Action : ${actionLabel(p, e.id)}` });
          break;
        case 'action.cancelled':
          this.pushLog({ t: e.t, kind: 'action', text: `Action arrêtée : ${actionLabel(p, e.id)}` });
          break;
        case 'action.auto':
          this.pushLog({ t: e.t, kind: 'auto', level: 'critical', text: `Réflexe automatique : ${actionLabel(p, e.id)} (aucune réponse depuis ${Math.round(e.afterS / 60)} min)` });
          this.pendingDecision = null;
          this.slowMo = false;
          break;
        case 'overshoot':
          this.pushLog({ t: e.t, kind: 'overshoot', level: 'critical', text: `Dépassement simulé : ${p.overshoot?.label ?? ''}` });
          break;
        default:
          break;
      }
      this.emit(e);
    }
  }
}
