/**
 * Session d'un agent IA sur le jumeau : la même `TwinRuntime` que celle du site,
 * pilotée en temps simulé au lieu de l'horloge réelle. Aucune dépendance à MCP ici :
 * ce module se teste seul (tests/mcp-session.test.ts) et peut servir à d'autres transports.
 */
import { TwinRuntime, type TwinEvent } from '../src/core/runtime';
import { actionLabel, getAction } from '../src/engine/actions';
import { betterOf } from '../src/engine/fork';
import { fmtClock, fmtDuration, fmtNumber } from '../src/core/format';
import type { KpiDef, Level, MissionPack } from '../src/mission/schema';

/** Erreur « métier » : renvoyée telle quelle à l'IA pour qu'elle corrige son appel. */
export class SessionError extends Error {}

const LEVEL_FR: Record<Level, string> = { normal: 'normal', incident: 'incident', critical: 'critique' };
const MAX_ADVANCE_S = 4 * 3600;

export class TwinSession {
  readonly pack: MissionPack;
  runtime: TwinRuntime;

  constructor(pack: MissionPack, seed?: number) {
    this.pack = pack;
    this.runtime = new TwinRuntime(pack, seed);
  }

  /** Ce que sait faire l'objet : à appeler en premier. */
  describe() {
    const p = this.pack;
    return {
      objet: p.meta.objectName,
      resume: p.meta.pitch,
      donnees: 'SIMULÉES (source: "sim") : aucun objet réel n’est piloté.',
      capteurs: Object.entries(p.sensors).map(([id, s]) => ({ id, nom: s.label, unite: s.unit })),
      perturbations: Object.entries(p.causes).map(([id, c]) => ({ id, nom: c.label, effet: c.hint })),
      actions: this.actionIds().map((id) => ({ id, nom: actionLabel(p, id), effet: getAction(p, id)?.hint ?? '', delai_s: getAction(p, id)?.delayS ?? 0 })),
      regles: p.rules.map((r) => ({ id: r.id, niveau: LEVEL_FR[r.level], titre: r.title, condition: r.message })),
      criteres_de_bilan: p.kpis.map((k) => ({ id: k.id, nom: k.label, meilleur: k.better === 'lower' ? 'plus bas' : 'plus haut' })),
      horizon_comparaison_s: p.sim.forkHorizonS,
    };
  }

  /** Instantané lisible de la situation présente. */
  status() {
    const rt = this.runtime;
    const s = rt.state;
    const ctx = rt.getContext();
    const d = rt.pendingDecision;
    return {
      temps: fmtClock(s.t),
      t_s: s.t,
      niveau: LEVEL_FR[s.level],
      mesures: Object.entries(this.pack.sensors).map(([id, def]) => ({
        id,
        nom: def.label,
        valeur: round(s.sensors[id].value, def.decimals),
        unite: def.unit,
        ...(s.sensors[id].suspect ? { suspect: true, raison: s.sensors[id].suspectReason } : {}),
      })),
      alertes: ctx.alerts.map((a) => ({
        id: a.id,
        titre: a.title,
        message: a.message,
        conseil: a.recommend.map((id) => ({ id, nom: actionLabel(this.pack, id) })),
      })),
      decision_en_attente: d
        ? {
            titre: d.title,
            message: d.message,
            options: d.options.map((id) => ({ id, nom: actionLabel(this.pack, id) })),
            recommandee: d.recommended,
          }
        : null,
      perturbations_actives: s.causes.map((id) => ({ id, nom: this.pack.causes[id]?.label ?? id })),
      actions_en_cours: s.applied.map((id) => ({ id, nom: actionLabel(this.pack, id) })),
      actions_differees: s.pending.map((p) => ({ id: p.action, nom: actionLabel(this.pack, p.action), dans_s: round(p.at - s.t, 0) })),
      batterie_pct: round(ctx.battery * 100, 1),
      couts: Object.entries(this.pack.costs).map(([id, c]) => ({ id, nom: c.label, valeur: round(s.costs[id] ?? 0, 1), unite: c.unit })),
    };
  }

  addCause(id: string) {
    if (!this.pack.causes[id]) throw new SessionError(`Perturbation inconnue « ${id} ». Valeurs possibles : ${Object.keys(this.pack.causes).join(', ')}.`);
    const ev = this.capture(() => this.runtime.input({ type: 'addCause', id }));
    if (!ev.length) throw new SessionError(`« ${this.pack.causes[id].label} » est déjà en place.`);
    return { fait: `Perturbation posée : ${this.pack.causes[id].label}`, evenements: this.narrate(ev) };
  }

  removeCause(id: string) {
    if (!this.pack.causes[id]) throw new SessionError(`Perturbation inconnue « ${id} ». Valeurs possibles : ${Object.keys(this.pack.causes).join(', ')}.`);
    if (this.pack.causes[id].fault) throw new SessionError(`Une panne capteur ne se retire pas : il faut l’action « recalibrate:${this.pack.causes[id].fault!.sensor} ».`);
    const ev = this.capture(() => this.runtime.input({ type: 'removeCause', id }));
    if (!ev.length) throw new SessionError(`« ${this.pack.causes[id].label} » n’est pas active.`);
    return { fait: `Perturbation retirée : ${this.pack.causes[id].label}`, evenements: this.narrate(ev) };
  }

  applyAction(id: string) {
    this.checkAction(id);
    const ev = this.capture(() => this.runtime.input({ type: 'action', id }));
    return { fait: `Action lancée : ${actionLabel(this.pack, id)}`, evenements: this.narrate(ev) };
  }

  cancelAction(id: string) {
    this.checkAction(id);
    const ev = this.capture(() => this.runtime.input({ type: 'cancelAction', id }));
    if (!ev.length) throw new SessionError(`« ${actionLabel(this.pack, id)} » n’est pas en cours.`);
    return { fait: `Action arrêtée : ${actionLabel(this.pack, id)}`, evenements: this.narrate(ev) };
  }

  /** Avance le temps simulé ; s'arrête dès que l'objet demande une décision (si demandé). */
  advance(seconds: number, stopOnDecision = true) {
    if (!(seconds > 0) || seconds > MAX_ADVANCE_S) throw new SessionError(`Durée entre 1 et ${MAX_ADVANCE_S} secondes simulées.`);
    const rt = this.runtime;
    const t0 = rt.state.t;
    const hadDecision = rt.pendingDecision !== null;
    const ev = rt.runFor(seconds, () => stopOnDecision && !hadDecision && rt.pendingDecision !== null);
    const lost = ev.filter((e) => e.type === 'packet.lost').length;
    const sent = ev.filter((e) => e.type === 'telemetry').length;
    const stopped = rt.state.t < t0 + seconds - 1e-6;
    return {
      avance_s: round(rt.state.t - t0, 1),
      ...(stopped ? { arret_anticipe: 'L’objet demande une décision : voir decision_en_attente.' } : {}),
      radio: `${sent} messages reçus, ${lost} perdus`,
      evenements: this.narrate(ev),
      etat: this.status(),
    };
  }

  /** Compare deux décisions sur deux copies du présent. Ne modifie pas la simulation. */
  compare(a: string, b: string) {
    this.checkAction(a);
    this.checkAction(b);
    if (a === b) throw new SessionError('Choisir deux actions différentes.');
    const r = this.runtime.compare(a, b);
    const focusDef = this.pack.world[r.focus];
    const bilan = this.pack.kpis.map((k) => {
      const win = betterOf(k, r.a.kpis[k.id], r.b.kpis[k.id]);
      return {
        critere: k.label,
        A: fmtKpi(k, r.a.kpis[k.id]),
        B: fmtKpi(k, r.b.kpis[k.id]),
        meilleur: win === 'tie' ? 'égalité' : win.toUpperCase(),
      };
    });
    const wins = { A: bilan.filter((x) => x.meilleur === 'A').length, B: bilan.filter((x) => x.meilleur === 'B').length };
    return {
      depart: fmtClock(r.t0),
      horizon: fmtDuration(r.horizonS),
      A: { action: a, nom: actionLabel(this.pack, a), niveau_final: LEVEL_FR[r.a.finalLevel] },
      B: { action: b, nom: actionLabel(this.pack, b), niveau_final: LEVEL_FR[r.b.finalLevel] },
      grandeur_suivie: focusDef ? `${focusDef.label} (${focusDef.unit})` : r.focus,
      bilan,
      score: wins,
      note: 'Aucune action n’a été appliquée. Le choix revient à l’utilisateur : appeler appliquer_action pour trancher.',
    };
  }

  rewind(t: number) {
    const rt = this.runtime;
    if (t < 0 || t > rt.state.t) throw new SessionError(`Instant entre 0 et ${Math.floor(rt.state.t)} s.`);
    rt.rewind(t);
    return { fait: `Retour à ${fmtClock(rt.state.t)} (instantané le plus proche).`, etat: this.status() };
  }

  reset(seed?: number) {
    this.runtime = new TwinRuntime(this.pack, seed);
    return { fait: `Nouvelle simulation${seed !== undefined ? ` (graine ${seed})` : ''}.`, etat: this.status() };
  }

  /** Journal lisible des derniers événements notables. */
  journal(limit = 30) {
    return this.runtime.log.slice(-limit).map((l) => `${fmtClock(l.t)}  ${l.text}`);
  }

  private actionIds() {
    return [...Object.keys(this.pack.actions), 'wait', ...Object.keys(this.pack.sensors).map((s) => `recalibrate:${s}`)];
  }

  private checkAction(id: string) {
    if (!getAction(this.pack, id)) throw new SessionError(`Action inconnue « ${id} ». Valeurs possibles : ${this.actionIds().join(', ')}.`);
  }

  private capture(fn: () => void): TwinEvent[] {
    const ev: TwinEvent[] = [];
    const off = this.runtime.on((e) => ev.push(e));
    try {
      fn();
    } finally {
      off();
    }
    return ev;
  }

  /** Événements en phrases, sans la télémétrie brute. */
  private narrate(ev: TwinEvent[]): string[] {
    const p = this.pack;
    const out: string[] = [];
    for (const e of ev) {
      const at = fmtClock(e.t);
      switch (e.type) {
        case 'state.changed': out.push(`${at}  Niveau : ${LEVEL_FR[e.from]} → ${LEVEL_FR[e.to]}`); break;
        case 'alert.raised': out.push(`${at}  ALERTE ${LEVEL_FR[e.level]} : ${e.title}. ${e.message}`); break;
        case 'alert.cleared': out.push(`${at}  Fin d’alerte : ${e.title}`); break;
        case 'sensor.suspect': out.push(`${at}  Capteur ${p.sensors[e.sensor]?.label ?? e.sensor} jugé suspect : ${e.reason}${e.peersCalm ? ' (ses voisins sont calmes : probablement une panne capteur, pas un vrai danger)' : ''}`); break;
        case 'sensor.fault': out.push(`${at}  Panne injectée sur le capteur ${p.sensors[e.sensor]?.label ?? e.sensor}`); break;
        case 'decision.requested': out.push(`${at}  DÉCISION DEMANDÉE : ${e.title}. Options : ${e.options.map((o) => `${o} (${actionLabel(p, o)})`).join(', ')}. Recommandée : ${e.recommended}`); break;
        case 'cause.added': out.push(`${at}  Perturbation : ${p.causes[e.id]?.label ?? e.id}`); break;
        case 'cause.removed': out.push(`${at}  Perturbation supprimée : ${p.causes[e.id]?.label ?? e.id}`); break;
        case 'action.scheduled': out.push(`${at}  Action lancée (effet différé) : ${actionLabel(p, e.id)}`); break;
        case 'action.applied': out.push(`${at}  Action effective : ${actionLabel(p, e.id)}`); break;
        case 'action.cancelled': out.push(`${at}  Action arrêtée : ${actionLabel(p, e.id)}`); break;
        default: break;
      }
    }
    return out;
  }
}

function round(v: number, decimals: number) {
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

function fmtKpi(k: KpiDef, v: number | null): string {
  if (k.format === 'duration') return fmtDuration(v);
  if (v === null) return '—';
  if (k.format === 'percent') return `${fmtNumber(v, k.decimals ?? 0)} %`;
  return `${fmtNumber(v, k.decimals ?? 0)}${k.unit ? ` ${k.unit}` : ''}`;
}
