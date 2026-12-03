import { profileAt, timeOfDay, type MissionPack } from '../mission/schema';
import { getAction } from './actions';
import { gauss, rand } from './rng';
import { changeOverMinute, computeLevel, evaluateRules } from './rules';
import { batteryFraction, type SimEvent, type SimInput, type SimState } from './state';

/*
 * Le moteur est DÉTERMINISTE : aucune horloge, aucun Math.random(), aucun accès au DOM.
 * Même état + mêmes entrées ⇒ même résultat. C'est ce qui permet de cloner l'état pour
 * faire avancer deux futurs, de rejouer le passé et de tester le moteur.
 * Pour la performance, `step` modifie l'état qu'on lui donne : on clone avant si besoin.
 */

const HIST_MAX = 120;
const FROZEN_SAMPLES = 15;

function clamp(v: number, min = -Infinity, max = Infinity) {
  return Math.min(max, Math.max(min, v));
}

/** Équilibres et vitesses modifiés par les actions en cours. */
function actionModifiers(s: SimState, pack: MissionPack) {
  const rest: Record<string, number> = {};
  const rate: Record<string, number> = {};
  for (const id of s.applied) {
    for (const e of getAction(pack, id)?.effects ?? []) {
      if (e.kind === 'rest') rest[e.target] = e.value;
      if (e.kind === 'rate') rate[e.target] = (rate[e.target] ?? 0) + e.rate;
    }
  }
  return { rest, rate };
}

function stepWorld(s: SimState, pack: MissionPack, dt: number) {
  const { rest, rate } = actionModifiers(s, pack);
  for (const c of s.causes) {
    for (const e of pack.causes[c]?.effects ?? []) rate[e.target] = (rate[e.target] ?? 0) + e.rate;
  }
  const tod = timeOfDay(pack, s.t);
  const prevTod = timeOfDay(pack, s.t - dt);
  const next: Record<string, number> = {};
  for (const [k, def] of Object.entries(pack.world)) {
    const x = s.world[k];
    // Équilibre du moment : action en cours, sinon cycle quotidien, sinon valeur nominale.
    let eq = rest[k] ?? (def.profile ? profileAt(def.profile, tod) : def.rest);
    if (def.wander) {
      // Ornstein-Uhlenbeck : l'écart revient vers 0 en `tauS`, son écart type stationnaire vaut `sigma`.
      const w = def.wander;
      const cur = s.wander[k] ?? 0;
      s.wander[k] = cur - (cur / w.tauS) * dt + w.sigma * Math.sqrt((2 * dt) / w.tauS) * gauss(s);
      eq += s.wander[k] * (w.relative ? Math.max(0, eq) / (def.rest || 1) : 1);
    }
    let d = (eq - x) / def.tau + (rate[k] ?? 0);
    for (const c of def.couplings ?? []) {
      // Par défaut, seul l'excès de la grandeur source au-dessus de son équilibre nominal a une influence.
      d += c.k * (c.raw ? s.world[c.from] : Math.max(0, s.world[c.from] - pack.world[c.from].rest));
    }
    let v = clamp(x + d * dt, def.min, def.max);
    const r = def.dailyReset;
    if (r && (prevTod < tod ? prevTod < r.atS && r.atS <= tod : r.atS > prevTod || r.atS <= tod)) v = r.value;
    next[k] = v;
  }
  s.world = next;
}

function stepSensors(s: SimState, pack: MissionPack, dt: number, ev: SimEvent[]) {
  for (const [k, def] of Object.entries(pack.sensors)) {
    const st = s.sensors[k];
    st.lagged += (s.world[def.measures] - st.lagged) * Math.min(1, dt / def.lagS);
    if (st.fault !== 'stuck') st.value = clamp(st.lagged + st.bias + def.noise * gauss(s), def.min, def.max);
  }

  if (s.t < s.nextHistT) return;
  s.nextHistT += 1;

  for (const [k, def] of Object.entries(pack.sensors)) {
    const st = s.sensors[k];
    st.hist.push(st.value);
    if (st.hist.length > HIST_MAX) st.hist.shift();
    if (st.suspect || s.t < st.quietUntil) continue;

    const h = st.hist;
    let reason = '';
    // Une lecture plaquée sur sa borne physique (0 lx dans le noir) est normale, pas un capteur figé.
    const atBound = h.length > 0 && (h[h.length - 1] === def.min || h[h.length - 1] === def.max);
    if (def.noise > 0 && !atBound && h.length >= FROZEN_SAMPLES && h.slice(-FROZEN_SAMPLES).every((v) => v === h[h.length - 1])) {
      reason = `valeur figée depuis ${FROZEN_SAMPLES} s alors qu’un capteur réel varie toujours un peu`;
    } else if (h.length >= 3) {
      const jump = Math.abs(h[h.length - 1] - h[h.length - 3]);
      if (jump > def.plausibleRatePerS * 2 + 8 * def.noise) {
        reason = `saut de ${jump.toFixed(def.decimals)} ${def.unit} en 2 s, physiquement impossible`;
      }
    }
    if (!reason) continue;

    // Un voisin est « calme » s'il bouge peu, ou si son changement récent a été commandé par l'objet lui-même.
    const peersCalm = (def.peers ?? []).every((p) => {
      const pd = pack.sensors[p];
      if (!pd) return true;
      const ps = s.sensors[p];
      return changeOverMinute(ps.hist) < pd.calmDelta || s.t - ps.commandedAt <= 61;
    });
    st.suspect = true;
    st.suspectReason = reason;
    ev.push({ type: 'sensor.suspect', t: s.t, sensor: k, reason, peersCalm });

    const id = `suspect:${k}`;
    const title = `Capteur ${def.label.toLowerCase()} suspect`;
    const message = peersCalm
      ? `${reason[0].toUpperCase()}${reason.slice(1)}. Les autres capteurs sont calmes : panne capteur probable, pas un vrai danger.`
      : `${reason[0].toUpperCase()}${reason.slice(1)}. D’autres mesures bougent aussi : à vérifier sur place.`;
    s.alerts[id] = { active: true, since: s.t, pendingSince: null };
    const options = [`recalibrate:${k}`, 'wait'];
    ev.push({ type: 'alert.raised', t: s.t, id, level: 'incident', title, message, recommend: options });
    ev.push({ type: 'decision.requested', t: s.t, alertId: id, title, message, options, recommended: options[0] });
  }
}

function stepDevice(s: SimState, pack: MissionPack, dt: number, ev: SimEvent[]) {
  const dev = pack.device;
  s.energyJ = Math.max(0, s.energyJ - dev.idleW * dt);
  if (s.t < s.nextTxT || s.energyJ <= 0) return;

  s.energyJ = Math.max(0, s.energyJ - dev.txCostJ);
  s.seq += 1;
  s.nextTxT = s.t + dev.txPeriodS[s.level];

  if (rand(s) < dev.packetLoss) {
    ev.push({ type: 'packet.lost', t: s.t, seq: s.seq });
    return;
  }
  const readings: Record<string, number> = {};
  for (const [k, def] of Object.entries(pack.sensors)) {
    const f = 10 ** def.decimals;
    readings[k] = Math.round(s.sensors[k].value * f) / f;
  }
  s.lastMsg = {
    device: dev.id,
    ts: Math.round(s.t * 1000),
    seq: s.seq,
    source: 'sim',
    battery: Math.round(batteryFraction(s, pack) * 1000) / 1000,
    rssi: Math.round(dev.rssi.base + dev.rssi.noise * gauss(s)),
    level: s.level,
    readings,
  };
  ev.push({ type: 'telemetry', t: s.t, msg: s.lastMsg });
}

function activateAction(s: SimState, pack: MissionPack, id: string, ev: SimEvent[]) {
  const def = getAction(pack, id);
  if (!def) return;
  let persistent = false;
  for (const e of def.effects) {
    if (e.kind === 'removeCause') {
      if (s.causes.includes(e.cause)) {
        s.causes = s.causes.filter((c) => c !== e.cause);
        ev.push({ type: 'cause.removed', t: s.t, id: e.cause });
      }
    } else if (e.kind === 'set') {
      if (e.target in s.world) s.world[e.target] = e.value;
      for (const [k, def] of Object.entries(pack.sensors)) {
        if (def.measures !== e.target) continue;
        s.sensors[k].quietUntil = s.t + 5 * def.lagS + 3;
        s.sensors[k].commandedAt = s.t;
        s.sensors[k].hist = [];
      }
    } else if (e.kind === 'repairSensor') {
      const st = s.sensors[e.sensor];
      if (st) {
        st.fault = null;
        st.bias = 0;
        st.suspect = false;
        st.suspectReason = '';
        st.hist = [];
        st.value = st.lagged;
        const alert = s.alerts[`suspect:${e.sensor}`];
        if (alert?.active) {
          alert.active = false;
          ev.push({ type: 'alert.cleared', t: s.t, id: `suspect:${e.sensor}`, title: `Capteur ${pack.sensors[e.sensor].label.toLowerCase()} suspect` });
        }
      }
    } else {
      persistent = true;
    }
  }
  for (const c of def.costs ?? []) {
    if (c.once) s.costs[c.key] = (s.costs[c.key] ?? 0) + c.once;
    if (c.perS) persistent = true;
  }
  if (persistent && !s.applied.includes(id)) s.applied = [...s.applied, id];
  ev.push({ type: 'action.applied', t: s.t, id });
}

/** Applique une entrée utilisateur (déterministe). */
export function applyInput(s: SimState, pack: MissionPack, input: SimInput, ev: SimEvent[]) {
  switch (input.type) {
    case 'addCause': {
      const def = pack.causes[input.id];
      if (!def) return;
      if (def.fault) {
        const st = s.sensors[def.fault.sensor];
        if (!st || st.fault) return;
        st.fault = def.fault.kind;
        if (def.fault.kind === 'spike') st.bias = def.fault.amount ?? 0;
        ev.push({ type: 'sensor.fault', t: s.t, sensor: def.fault.sensor, kind: def.fault.kind });
        ev.push({ type: 'cause.added', t: s.t, id: input.id });
        return;
      }
      if (s.causes.includes(input.id)) return;
      s.causes = [...s.causes, input.id];
      ev.push({ type: 'cause.added', t: s.t, id: input.id });
      return;
    }
    case 'removeCause':
      if (!s.causes.includes(input.id)) return;
      s.causes = s.causes.filter((c) => c !== input.id);
      ev.push({ type: 'cause.removed', t: s.t, id: input.id });
      return;
    case 'action': {
      const def = getAction(pack, input.id);
      if (!def) return;
      if (def.delayS) {
        s.pending = [...s.pending.filter((p) => p.action !== input.id), { action: input.id, at: s.t + def.delayS }];
        ev.push({ type: 'action.scheduled', t: s.t, id: input.id });
      } else {
        activateAction(s, pack, input.id, ev);
      }
      return;
    }
    case 'overshoot': {
      const o = pack.overshoot;
      if (!o) return;
      for (const [k, v] of Object.entries(o.set)) {
        if (!(k in s.world)) continue;
        s.world[k] = v;
        for (const [sk, def] of Object.entries(pack.sensors)) {
          if (def.measures !== k) continue;
          const st = s.sensors[sk];
          // Le capteur lit aussitôt la nouvelle valeur ; ce saut voulu ne doit pas le faire passer pour menteur.
          st.lagged = v;
          if (st.fault !== 'stuck') st.value = v + st.bias;
          st.hist = [];
          st.quietUntil = s.t + 5 * def.lagS + 3;
        }
      }
      for (const c of o.causes ?? []) {
        if (pack.causes[c] && !s.causes.includes(c)) {
          s.causes = [...s.causes, c];
          ev.push({ type: 'cause.added', t: s.t, id: c });
        }
      }
      // Réaction immédiate : les seuils dépassés déclenchent sans attendre leur durée minimale.
      s.forceRulesUntil = s.t + 1;
      ev.push({ type: 'overshoot', t: s.t });
      return;
    }
    case 'cancelAction':
      if (!s.applied.includes(input.id) && !s.pending.some((p) => p.action === input.id)) return;
      s.applied = s.applied.filter((a) => a !== input.id);
      s.pending = s.pending.filter((p) => p.action !== input.id);
      ev.push({ type: 'action.cancelled', t: s.t, id: input.id });
      return;
  }
}

/** Réflexes de l'objet : une alerte restée sans réponse humaine déclenche l'action prévue par la règle. */
function runReflexes(s: SimState, pack: MissionPack, ev: SimEvent[]) {
  for (const rule of pack.rules) {
    if (!rule.auto) continue;
    const st = s.alerts[rule.id];
    if (!st?.active || st.autoDone || s.t - st.since < rule.auto.afterS) continue;
    st.autoDone = true;
    const human = [...(rule.decisions ?? []), ...rule.recommend].filter((a) => a !== 'wait');
    if (human.some((a) => s.applied.includes(a) || s.pending.some((p) => p.action === a))) continue;
    ev.push({ type: 'action.auto', t: s.t, id: rule.auto.action, rule: rule.id, afterS: rule.auto.afterS });
    applyInput(s, pack, { type: 'action', id: rule.auto.action }, ev);
  }
}

/** Avance la simulation d'un pas `pack.sim.dt`. Les événements produits sont ajoutés à `ev`. */
export function step(s: SimState, pack: MissionPack, ev: SimEvent[]) {
  const dt = pack.sim.dt;
  s.t += dt;

  if (s.pending.length) {
    const due = s.pending.filter((p) => p.at <= s.t);
    if (due.length) {
      s.pending = s.pending.filter((p) => p.at > s.t);
      for (const p of due) activateAction(s, pack, p.action, ev);
    }
  }

  stepWorld(s, pack, dt);
  stepSensors(s, pack, dt, ev);
  evaluateRules(s, pack, ev);
  runReflexes(s, pack, ev);

  const level = computeLevel(s, pack);
  if (level !== s.level) {
    ev.push({ type: 'state.changed', t: s.t, from: s.level, to: level });
    s.level = level;
    // L'objet réagit tout de suite : un changement d'état part par radio sans attendre la prochaine émission prévue.
    s.nextTxT = Math.min(s.nextTxT, s.t);
  }

  stepDevice(s, pack, dt, ev);

  for (const id of s.applied) {
    for (const c of getAction(pack, id)?.costs ?? []) {
      if (c.perS) s.costs[c.key] = (s.costs[c.key] ?? 0) + c.perS * dt;
    }
  }
  if (s.level === 'critical') {
    s.critTime += dt;
    s.firstCritT ??= s.t;
  }
}
