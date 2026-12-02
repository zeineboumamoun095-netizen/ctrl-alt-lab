var vt = Object.defineProperty;
var gt = (a, i, t) => i in a ? vt(a, i, { enumerable: !0, configurable: !0, writable: !0, value: t }) : a[i] = t;
var g = (a, i, t) => gt(a, typeof i != "symbol" ? i + "" : i, t);
const q = { normal: 0, incident: 1, critical: 2 }, bt = {
  meta: {
    objectName: "Balise de démonstration",
    tagline: "Exemple neutre : à remplacer par le pack du sujet national",
    pitch: "Une balise qui surveille un local technique et permet de comparer deux décisions avant de les prendre."
  },
  sim: { dt: 0.5, defaultSpeed: 10, slowMotion: 0.1, forkHorizonS: 1800, seed: 2026 },
  world: {
    temp: {
      label: "Température",
      unit: "°C",
      initial: 22,
      rest: 22,
      tau: 600,
      couplings: [{ from: "current", k: 4e-3 }],
      min: -20,
      max: 120
    },
    hum: {
      label: "Humidité",
      unit: "%",
      initial: 45,
      rest: 45,
      tau: 900,
      couplings: [{ from: "temp", k: -6e-4 }],
      min: 0,
      max: 100
    },
    current: { label: "Courant", unit: "A", initial: 8, rest: 8, tau: 60, min: 0, max: 60 }
  },
  sensors: {
    temp: {
      measures: "temp",
      label: "Température",
      unit: "°C",
      decimals: 1,
      noise: 0.12,
      lagS: 8,
      plausibleRatePerS: 0.3,
      calmDelta: 0.8,
      peers: ["hum", "current"],
      pos: { x: 26, y: 34, side: "left" }
    },
    hum: {
      measures: "hum",
      label: "Humidité",
      unit: "%",
      decimals: 0,
      noise: 0.5,
      lagS: 15,
      plausibleRatePerS: 0.5,
      calmDelta: 2.5,
      peers: ["temp"],
      pos: { x: 26, y: 66, side: "left" }
    },
    current: {
      measures: "current",
      label: "Courant",
      unit: "A",
      decimals: 1,
      noise: 0.08,
      lagS: 1,
      plausibleRatePerS: 2,
      calmDelta: 0.6,
      peers: ["temp"],
      pos: { x: 74, y: 50, side: "right" }
    }
  },
  device: {
    id: "balise-01",
    batteryWh: 0.5,
    idleW: 2e-3,
    txCostJ: 0.12,
    txPeriodS: { normal: 30, incident: 10, critical: 2 },
    packetLoss: 0.04,
    rssi: { base: -88, noise: 3 }
  },
  causes: {
    overload: {
      label: "Surcharge",
      icon: "bolt",
      hint: "Trop d’équipements branchés : le courant grimpe et chauffe le local.",
      effects: [{ target: "current", rate: 0.25 }]
    },
    heat: {
      label: "Chaleur",
      icon: "heat",
      hint: "Un équipement voisin chauffe le local.",
      effects: [{ target: "temp", rate: 0.06 }]
    },
    leak: {
      label: "Fuite d’eau",
      icon: "water",
      hint: "De l’eau s’infiltre : l’humidité monte.",
      effects: [{ target: "hum", rate: 0.15 }]
    },
    fault: {
      label: "Panne capteur",
      icon: "wrench",
      hint: "Le capteur de température se dérègle brutalement. La balise s’en rendra-t-elle compte ?",
      fault: { sensor: "temp", kind: "spike", amount: 27 }
    }
  },
  actions: {
    cut: {
      label: "Couper l’alimentation",
      hint: "Supprime la surcharge et la chaleur des équipements, mais interrompt le service.",
      effects: [
        { kind: "removeCause", cause: "overload" },
        { kind: "set", target: "current", value: 0 },
        { kind: "rest", target: "current", value: 0 },
        { kind: "rate", target: "temp", rate: -0.02 }
      ],
      costs: [{ key: "service", perS: 1 }]
    },
    ventilate: {
      label: "Ventiler",
      hint: "Évacue la chaleur après 30 s de démarrage. Consomme de l’énergie, ne règle pas une surcharge.",
      delayS: 30,
      effects: [{ kind: "rate", target: "temp", rate: -0.05 }],
      costs: [{ key: "energy", perS: 800 / 3600 }]
    }
  },
  costs: {
    service: { label: "Service interrompu", unit: "s" },
    energy: { label: "Énergie consommée", unit: "Wh" }
  },
  rules: [
    {
      id: "overload",
      level: "incident",
      when: { kind: "threshold", sensor: "current", above: 16, hysteresis: 1, forS: 10 },
      title: "Surcharge électrique",
      message: "Le courant dépasse 16 A et continue de monter.",
      recommend: ["cut"],
      decisions: ["cut", "ventilate", "wait"]
    },
    {
      id: "breaker",
      level: "critical",
      when: { kind: "threshold", sensor: "current", above: 21.5, hysteresis: 1, forS: 30 },
      title: "Risque de disjonction",
      message: "Courant au-delà de 21,5 A depuis 30 s : risque d’échauffement des câbles.",
      recommend: ["cut"]
    },
    {
      id: "temp-rise",
      level: "incident",
      when: { kind: "slope", sensor: "temp", perMin: 2.5, forS: 10 },
      title: "La température monte vite",
      message: "Plus de 2,5 °C par minute : la situation va se dégrader.",
      recommend: ["ventilate"]
    },
    {
      id: "temp-high",
      level: "incident",
      when: { kind: "threshold", sensor: "temp", above: 35, hysteresis: 2, forS: 20 },
      title: "Température élevée",
      message: "Le local dépasse 35 °C.",
      recommend: ["ventilate", "cut"],
      decisions: ["ventilate", "cut", "wait"]
    },
    {
      id: "overheat",
      level: "critical",
      when: { kind: "threshold", sensor: "temp", above: 50, hysteresis: 3, forS: 10 },
      title: "Surchauffe",
      message: "Le local dépasse 50 °C : les équipements sont en danger.",
      recommend: ["cut", "ventilate"]
    },
    {
      id: "damp",
      level: "incident",
      when: { kind: "threshold", sensor: "hum", above: 75, hysteresis: 3, forS: 15 },
      title: "Humidité anormale",
      message: "L’humidité dépasse 75 % : présence d’eau probable.",
      recommend: ["cut"],
      decisions: ["cut", "wait"]
    },
    {
      id: "water-power",
      level: "critical",
      when: { kind: "threshold", sensor: "hum", above: 85, hysteresis: 3, forS: 10 },
      also: { sensor: "current", above: 1 },
      title: "Eau et courant",
      message: "Humidité au-delà de 85 % avec des équipements sous tension.",
      recommend: ["cut"]
    }
  ],
  kpis: [
    { id: "ttc", label: "Passage en critique", compute: "timeToCritical", unit: "", format: "duration", better: "higher" },
    { id: "tic", label: "Temps en état critique", compute: "timeInCritical", unit: "", format: "duration", better: "lower" },
    { id: "tmax", label: "Température maximale", compute: "max", of: "temp", unit: "°C", format: "number", decimals: 1, better: "lower" },
    { id: "svc", label: "Service interrompu", compute: "cost", of: "service", unit: "", format: "duration", better: "lower" },
    { id: "nrj", label: "Énergie consommée", compute: "cost", of: "energy", unit: "Wh", format: "number", decimals: 0, better: "lower" },
    { id: "bat", label: "Batterie de la balise", compute: "batteryEnd", unit: "%", format: "percent", decimals: 1, better: "higher" }
  ],
  guide: [
    { text: "Glisse « Surcharge » près de la balise (ou appuie simplement dessus).", until: "cause.added" },
    { text: "Observe : le courant grimpe et la balise émet plus souvent. Attends qu’elle te demande quoi faire…", until: "decision.requested" },
    { text: "Avant de choisir, compare : « Comparer deux futurs ».", until: "fork.opened" },
    { text: "Les deux futurs partent du même instant. Applique celui que tu préfères.", until: "fork.applied" },
    { text: "Bonus : glisse « Panne capteur ». La balise comprendra-t-elle que c’est son capteur qui ment ?", until: "sensor.suspect" },
    { text: "Fais glisser la frise du temps, en bas, pour revenir en arrière et rejouer une décision.", until: "manual" }
  ]
};
function D(a, i) {
  if (a.actions[i]) return a.actions[i];
  if (i === "wait")
    return { label: "Attendre", hint: "Ne rien faire pour l’instant et laisser la situation évoluer.", effects: [] };
  if (i.startsWith("recalibrate:")) {
    const t = i.slice(12), e = a.sensors[t];
    return e ? {
      label: `Recalibrer le capteur ${e.label.toLowerCase()}`,
      hint: "Remet le capteur à zéro. Si c’était une panne, les mesures redeviennent fiables.",
      effects: [{ kind: "repairSensor", sensor: t }]
    } : void 0;
  }
}
function C(a, i) {
  var t;
  return ((t = D(a, i)) == null ? void 0 : t.label) ?? i;
}
function U(a) {
  const i = a.rng = a.rng + 1831565813 | 0;
  let t = Math.imul(i ^ i >>> 15, 1 | i);
  return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function ct(a) {
  const i = Math.max(U(a), 1e-12), t = U(a);
  return Math.sqrt(-2 * Math.log(i)) * Math.cos(2 * Math.PI * t);
}
const dt = 60;
function wt(a) {
  if (a.length < 11) return null;
  const i = Math.min(a.length, dt + 1), t = a[a.length - i];
  return (a[a.length - 1] - t) / (i - 1) * 60;
}
function xt(a) {
  if (a.length < 2) return 0;
  const i = Math.min(a.length, dt + 1);
  return Math.abs(a[a.length - 1] - a[a.length - i]);
}
function et(a, i) {
  return i.above !== void 0 ? a > i.above : i.below !== void 0 ? a < i.below : !1;
}
function yt(a, i, t) {
  var r;
  const e = a.alerts[i.id];
  e.active = !0, e.since = a.t, e.pendingSince = null, t.push({ type: "alert.raised", t: a.t, id: i.id, level: i.level, title: i.title, message: i.message, recommend: i.recommend }), (r = i.decisions) != null && r.length && t.push({
    type: "decision.requested",
    t: a.t,
    alertId: i.id,
    title: i.title,
    message: i.message,
    options: i.decisions,
    recommended: i.recommend[0] ?? i.decisions[0]
  });
}
function it(a, i, t, e) {
  const r = a.alerts[i];
  r != null && r.active && (r.active = !1, r.pendingSince = null, e.push({ type: "alert.cleared", t: a.t, id: i, title: t }));
}
function kt(a, i, t) {
  var e, r, s, n;
  for (const o of i.rules) {
    const l = (e = a.alerts)[r = o.id] ?? (e[r] = { active: !1, since: 0, pendingSince: null }), p = a.sensors[o.when.sensor];
    if (!p) continue;
    const c = !o.also || et(((s = a.sensors[o.also.sensor]) == null ? void 0 : s.value) ?? NaN, o.also), d = o.also ? (n = a.sensors[o.also.sensor]) == null ? void 0 : n.suspect : !1;
    if (p.suspect || d) {
      it(a, o.id, o.title, t), l.pendingSince = null;
      continue;
    }
    let f, u, h;
    const b = o.when;
    if (b.kind === "threshold") {
      const m = p.value;
      f = et(m, b), u = b.above !== void 0 ? m < b.above - b.hysteresis : m > (b.below ?? 0) + b.hysteresis, h = b.forS;
    } else {
      const m = wt(p.hist);
      f = m !== null && m > b.perMin, u = m === null || m < b.perMin * 0.5, h = b.forS ?? 0;
    }
    l.active ? (u || !c) && it(a, o.id, o.title, t) : f && c ? (l.pendingSince ?? (l.pendingSince = a.t), a.t - l.pendingSince >= h && yt(a, o, t)) : l.pendingSince = null;
  }
}
function $t(a, i) {
  var e;
  let t = "normal";
  for (const r of i.rules)
    (e = a.alerts[r.id]) != null && e.active && q[r.level] > q[t] && (t = r.level);
  return t === "normal" && Object.values(a.sensors).some((r) => r.suspect) && (t = "incident"), t;
}
function st(a, i = a.sim.seed) {
  const t = {};
  for (const [s, n] of Object.entries(a.world)) t[s] = n.initial;
  const e = {};
  for (const [s, n] of Object.entries(a.sensors)) {
    const o = t[n.measures];
    e[s] = { value: o, lagged: o, bias: 0, fault: null, hist: [], suspect: !1, suspectReason: "", quietUntil: 0, commandedAt: -1e9 };
  }
  const r = {};
  for (const s of Object.keys(a.costs)) r[s] = 0;
  return {
    t: 0,
    rng: i >>> 0,
    nextHistT: 0,
    world: t,
    causes: [],
    applied: [],
    pending: [],
    sensors: e,
    energyJ: a.device.batteryWh * 3600,
    nextTxT: 0,
    seq: 0,
    lastMsg: null,
    alerts: {},
    level: "normal",
    costs: r,
    critTime: 0,
    firstCritT: null
  };
}
function H(a, i) {
  return Math.max(0, a.energyJ / (i.device.batteryWh * 3600));
}
function _(a) {
  return structuredClone(a);
}
const Mt = 120, Y = 15;
function St(a, i = -1 / 0, t = 1 / 0) {
  return Math.min(t, Math.max(i, a));
}
function Lt(a, i) {
  var r;
  const t = {}, e = {};
  for (const s of a.applied)
    for (const n of ((r = D(i, s)) == null ? void 0 : r.effects) ?? [])
      n.kind === "rest" && (t[n.target] = n.value), n.kind === "rate" && (e[n.target] = (e[n.target] ?? 0) + n.rate);
  return { rest: t, rate: e };
}
function Ct(a, i, t) {
  var n;
  const { rest: e, rate: r } = Lt(a, i);
  for (const o of a.causes)
    for (const l of ((n = i.causes[o]) == null ? void 0 : n.effects) ?? []) r[l.target] = (r[l.target] ?? 0) + l.rate;
  const s = {};
  for (const [o, l] of Object.entries(i.world)) {
    const p = a.world[o];
    let c = ((e[o] ?? l.rest) - p) / l.tau + (r[o] ?? 0);
    for (const d of l.couplings ?? [])
      c += d.k * Math.max(0, a.world[d.from] - i.world[d.from].rest);
    s[o] = St(p + c * t, l.min, l.max);
  }
  a.world = s;
}
function Tt(a, i, t, e) {
  for (const [r, s] of Object.entries(i.sensors)) {
    const n = a.sensors[r];
    n.lagged += (a.world[s.measures] - n.lagged) * Math.min(1, t / s.lagS), n.fault !== "stuck" && (n.value = n.lagged + n.bias + s.noise * ct(a));
  }
  if (!(a.t < a.nextHistT)) {
    a.nextHistT += 1;
    for (const [r, s] of Object.entries(i.sensors)) {
      const n = a.sensors[r];
      if (n.hist.push(n.value), n.hist.length > Mt && n.hist.shift(), n.suspect || a.t < n.quietUntil) continue;
      const o = n.hist;
      let l = "";
      if (s.noise > 0 && o.length >= Y && o.slice(-Y).every((h) => h === o[o.length - 1]))
        l = `valeur figée depuis ${Y} s alors qu’un capteur réel varie toujours un peu`;
      else if (o.length >= 3) {
        const h = Math.abs(o[o.length - 1] - o[o.length - 3]);
        h > s.plausibleRatePerS * 2 + 8 * s.noise && (l = `saut de ${h.toFixed(s.decimals)} ${s.unit} en 2 s, physiquement impossible`);
      }
      if (!l) continue;
      const p = (s.peers ?? []).every((h) => {
        const b = i.sensors[h];
        if (!b) return !0;
        const m = a.sensors[h];
        return xt(m.hist) < b.calmDelta || a.t - m.commandedAt <= 61;
      });
      n.suspect = !0, n.suspectReason = l, e.push({ type: "sensor.suspect", t: a.t, sensor: r, reason: l, peersCalm: p });
      const c = `suspect:${r}`, d = `Capteur ${s.label.toLowerCase()} suspect`, f = p ? `${l[0].toUpperCase()}${l.slice(1)}. Les autres capteurs sont calmes : panne capteur probable, pas un vrai danger.` : `${l[0].toUpperCase()}${l.slice(1)}. D’autres mesures bougent aussi : à vérifier sur place.`;
      a.alerts[c] = { active: !0, since: a.t, pendingSince: null };
      const u = [`recalibrate:${r}`, "wait"];
      e.push({ type: "alert.raised", t: a.t, id: c, level: "incident", title: d, message: f, recommend: u }), e.push({ type: "decision.requested", t: a.t, alertId: c, title: d, message: f, options: u, recommended: u[0] });
    }
  }
}
function At(a, i, t, e) {
  const r = i.device;
  if (a.energyJ = Math.max(0, a.energyJ - r.idleW * t), a.t < a.nextTxT || a.energyJ <= 0) return;
  if (a.energyJ = Math.max(0, a.energyJ - r.txCostJ), a.seq += 1, a.nextTxT = a.t + r.txPeriodS[a.level], U(a) < r.packetLoss) {
    e.push({ type: "packet.lost", t: a.t, seq: a.seq });
    return;
  }
  const s = {};
  for (const [n, o] of Object.entries(i.sensors)) {
    const l = 10 ** o.decimals;
    s[n] = Math.round(a.sensors[n].value * l) / l;
  }
  a.lastMsg = {
    device: r.id,
    ts: Math.round(a.t * 1e3),
    seq: a.seq,
    source: "sim",
    battery: Math.round(H(a, i) * 1e3) / 1e3,
    rssi: Math.round(r.rssi.base + r.rssi.noise * ct(a)),
    level: a.level,
    readings: s
  }, e.push({ type: "telemetry", t: a.t, msg: a.lastMsg });
}
function pt(a, i, t, e) {
  const r = D(i, t);
  if (!r) return;
  let s = !1;
  for (const n of r.effects)
    if (n.kind === "removeCause")
      a.causes.includes(n.cause) && (a.causes = a.causes.filter((o) => o !== n.cause), e.push({ type: "cause.removed", t: a.t, id: n.cause }));
    else if (n.kind === "set") {
      n.target in a.world && (a.world[n.target] = n.value);
      for (const [o, l] of Object.entries(i.sensors))
        l.measures === n.target && (a.sensors[o].quietUntil = a.t + 5 * l.lagS + 3, a.sensors[o].commandedAt = a.t, a.sensors[o].hist = []);
    } else if (n.kind === "repairSensor") {
      const o = a.sensors[n.sensor];
      if (o) {
        o.fault = null, o.bias = 0, o.suspect = !1, o.suspectReason = "", o.hist = [], o.value = o.lagged;
        const l = a.alerts[`suspect:${n.sensor}`];
        l != null && l.active && (l.active = !1, e.push({ type: "alert.cleared", t: a.t, id: `suspect:${n.sensor}`, title: `Capteur ${i.sensors[n.sensor].label.toLowerCase()} suspect` }));
      }
    } else
      s = !0;
  for (const n of r.costs ?? [])
    n.once && (a.costs[n.key] = (a.costs[n.key] ?? 0) + n.once), n.perS && (s = !0);
  s && !a.applied.includes(t) && (a.applied = [...a.applied, t]), e.push({ type: "action.applied", t: a.t, id: t });
}
function ut(a, i, t, e) {
  switch (t.type) {
    case "addCause": {
      const r = i.causes[t.id];
      if (!r) return;
      if (r.fault) {
        const s = a.sensors[r.fault.sensor];
        if (!s || s.fault) return;
        s.fault = r.fault.kind, r.fault.kind === "spike" && (s.bias = r.fault.amount ?? 0), e.push({ type: "sensor.fault", t: a.t, sensor: r.fault.sensor, kind: r.fault.kind }), e.push({ type: "cause.added", t: a.t, id: t.id });
        return;
      }
      if (a.causes.includes(t.id)) return;
      a.causes = [...a.causes, t.id], e.push({ type: "cause.added", t: a.t, id: t.id });
      return;
    }
    case "removeCause":
      if (!a.causes.includes(t.id)) return;
      a.causes = a.causes.filter((r) => r !== t.id), e.push({ type: "cause.removed", t: a.t, id: t.id });
      return;
    case "action": {
      const r = D(i, t.id);
      if (!r) return;
      r.delayS ? (a.pending = [...a.pending.filter((s) => s.action !== t.id), { action: t.id, at: a.t + r.delayS }], e.push({ type: "action.scheduled", t: a.t, id: t.id })) : pt(a, i, t.id, e);
      return;
    }
    case "cancelAction":
      if (!a.applied.includes(t.id) && !a.pending.some((r) => r.action === t.id)) return;
      a.applied = a.applied.filter((r) => r !== t.id), a.pending = a.pending.filter((r) => r.action !== t.id), e.push({ type: "action.cancelled", t: a.t, id: t.id });
      return;
  }
}
function ht(a, i, t) {
  var s;
  const e = i.sim.dt;
  if (a.t += e, a.pending.length) {
    const n = a.pending.filter((o) => o.at <= a.t);
    if (n.length) {
      a.pending = a.pending.filter((o) => o.at > a.t);
      for (const o of n) pt(a, i, o.action, t);
    }
  }
  Ct(a, i, e), Tt(a, i, e, t), kt(a, i, t);
  const r = $t(a, i);
  r !== a.level && (t.push({ type: "state.changed", t: a.t, from: a.level, to: r }), a.level = r, a.nextTxT = Math.min(a.nextTxT, a.t + i.device.txPeriodS[r])), At(a, i, e, t);
  for (const n of a.applied)
    for (const o of ((s = D(i, n)) == null ? void 0 : s.costs) ?? [])
      o.perS && (a.costs[o.key] = (a.costs[o.key] ?? 0) + o.perS * e);
  a.level === "critical" && (a.critTime += e, a.firstCritT ?? (a.firstCritT = a.t));
}
const zt = 180;
function at(a, i, t, e, r) {
  const s = _(a), n = [], o = s.t, l = { ...s.costs }, p = s.critTime;
  ut(s, i, { type: "action", id: t }, n);
  const c = { ...s.world };
  let d = s.level === "critical" ? 0 : null;
  const f = e / zt;
  let u = o;
  const h = [];
  for (; s.t < o + e - 1e-9; ) {
    s.t >= u && (h.push({ t: s.t - o, v: s.world[r], level: s.level }), u += f), ht(s, i, n), n.length = 0;
    for (const m in s.world) s.world[m] > c[m] && (c[m] = s.world[m]);
    d === null && s.level === "critical" && (d = s.t - o);
  }
  h.push({ t: s.t - o, v: s.world[r], level: s.level });
  const b = {};
  for (const m of i.kpis) b[m.id] = Et(m, s, i, { firstCrit: d, crit0: p, costs0: l, maxes: c });
  return { action: t, trace: h, kpis: b, finalLevel: s.level };
}
function Et(a, i, t, e) {
  switch (a.compute) {
    case "timeToCritical":
      return e.firstCrit;
    case "timeInCritical":
      return i.critTime - e.crit0;
    case "max":
      return a.of ? e.maxes[a.of] : null;
    case "cost":
      return a.of ? (i.costs[a.of] ?? 0) - (e.costs0[a.of] ?? 0) : null;
    case "batteryEnd":
      return H(i, t) * 100;
  }
}
function jt(a, i, t, e, r, s = i.sim.forkHorizonS) {
  return {
    t0: a.t,
    horizonS: s,
    focus: r,
    a: at(a, i, t, s, r),
    b: at(a, i, e, s, r)
  };
}
function qt(a, i, t) {
  const e = (o) => o === null ? a.compute === "timeToCritical" ? 1 / 0 : NaN : o, r = e(i), s = e(t);
  if (Number.isNaN(r) || Number.isNaN(s)) return "tie";
  const n = Math.max(Math.abs(r), Math.abs(s), 1) * 0.01;
  return r === s || Number.isFinite(r) && Number.isFinite(s) && Math.abs(r - s) < n ? "tie" : (a.better === "lower" ? r < s : r > s) ? "a" : "b";
}
const Dt = 10, Ot = 1500, Ft = 1500, It = 0.25;
class Nt {
  constructor(i, t = i.sim.seed) {
    g(this, "pack");
    g(this, "state");
    g(this, "speed");
    g(this, "paused", !1);
    g(this, "slowMo", !1);
    g(this, "log", []);
    g(this, "levelTrack", []);
    g(this, "series", {});
    g(this, "pendingDecision", null);
    g(this, "snapshots", []);
    g(this, "acc", 0);
    g(this, "listeners", /* @__PURE__ */ new Set());
    g(this, "alertInfo", /* @__PURE__ */ new Map());
    this.pack = i, this.speed = i.sim.defaultSpeed, this.state = st(i, t), this.resetTracks();
  }
  reset(i = this.pack.sim.seed) {
    this.state = st(this.pack, i), this.log = [], this.pendingDecision = null, this.slowMo = !1, this.alertInfo.clear(), this.resetTracks(), this.emit({ type: "rewound", t: 0 });
  }
  resetTracks() {
    this.levelTrack = [{ t: 0, level: this.state.level }], this.series = {};
    for (const i of Object.keys(this.pack.sensors)) this.series[i] = [];
    this.snapshots = [{ t: 0, state: _(this.state) }];
  }
  on(i) {
    return this.listeners.add(i), () => this.listeners.delete(i);
  }
  emit(i) {
    for (const t of this.listeners)
      try {
        t(i);
      } catch (e) {
        console.error("[et-si] écouteur en erreur", e);
      }
  }
  /** Avance l'horloge de `realDtS` secondes réelles. */
  advance(i) {
    if (this.paused) return;
    const t = this.slowMo ? this.pack.sim.slowMotion : 1;
    this.acc += Math.min(i, It) * this.speed * t;
    const e = this.pack.sim.dt, r = [];
    for (; this.acc >= e; )
      this.acc -= e, this.stepOnce(r);
    this.dispatch(r);
  }
  /**
   * Avance de `simS` secondes SIMULÉES, sans horloge réelle ni ralenti (agents IA, tests, serveur MCP).
   * S'arrête plus tôt si `stop()` devient vrai après un pas. Renvoie les événements produits.
   */
  runFor(i, t) {
    const e = [], r = this.state.t + i - 1e-9;
    for (; this.state.t < r; ) {
      const s = [];
      if (this.stepOnce(s), this.dispatch(s), e.push(...s), t != null && t()) break;
    }
    return e;
  }
  stepOnce(i) {
    ht(this.state, this.pack, i), this.state.t >= this.snapshots[this.snapshots.length - 1].t + Dt && (this.snapshots.push({ t: this.state.t, state: _(this.state) }), this.snapshots.length > Ot && this.snapshots.shift());
  }
  input(i) {
    const t = [];
    ut(this.state, this.pack, i, t), i.type === "action" && this.pendingDecision && (this.pendingDecision = null, this.slowMo = !1), this.dispatch(t);
  }
  dismissDecision() {
    if (!this.pendingDecision) return;
    const i = this.pendingDecision.alertId;
    this.pendingDecision = null, this.slowMo = !1, this.emit({ type: "decision.dismissed", t: this.state.t, alertId: i });
  }
  /** Calcule deux futurs à partir de l'instant présent, sans toucher à l'état présent. */
  compare(i, t) {
    const e = this.focusVariable();
    this.emit({ type: "fork.opened", t: this.state.t, a: i, b: t }), this.pushLog({ t: this.state.t, kind: "fork", text: `Comparaison : « ${C(this.pack, i)} » contre « ${C(this.pack, t)} »` });
    const r = jt(this.state, this.pack, i, t, e);
    return this.emit({ type: "fork.result", t: this.state.t, result: r }), r;
  }
  applyFuture(i) {
    this.input({ type: "action", id: i }), this.slowMo = !1, this.emit({ type: "fork.applied", t: this.state.t, action: i });
  }
  /** Grandeur à suivre dans les futurs : celle de la décision en cours, sinon la première du monde. */
  focusVariable() {
    var r, s;
    const i = (r = this.pendingDecision) == null ? void 0 : r.alertId;
    if (i != null && i.startsWith("suspect:")) return ((s = this.pack.sensors[i.slice(8)]) == null ? void 0 : s.measures) ?? Object.keys(this.pack.world)[0];
    const t = this.pack.rules.find((n) => n.id === i);
    if (t) return this.pack.sensors[t.when.sensor].measures;
    const e = this.pack.rules.find((n) => {
      var o;
      return (o = this.state.alerts[n.id]) == null ? void 0 : o.active;
    });
    return e ? this.pack.sensors[e.when.sensor].measures : Object.keys(this.pack.world)[0];
  }
  /** Revient à l'instantané le plus proche avant `t`. Ce qui suivait est effacé : on repart de là. */
  rewind(i) {
    let t = this.snapshots[0];
    for (const e of this.snapshots) e.t <= i && (t = e);
    this.snapshots = this.snapshots.filter((e) => e.t <= t.t), this.state = _(t.state), this.acc = 0, this.log = this.log.filter((e) => e.t <= t.t), this.levelTrack = this.levelTrack.filter((e) => e.t <= t.t), this.levelTrack.length || (this.levelTrack = [{ t: 0, level: "normal" }]);
    for (const e of Object.keys(this.series)) this.series[e] = this.series[e].filter((r) => r.t <= t.t);
    this.pendingDecision = null, this.slowMo = !1, this.pushLog({ t: t.t, kind: "state", text: `Retour dans le temps : reprise à ${Math.round(t.t)} s` }), this.emit({ type: "rewound", t: t.t });
  }
  get earliestT() {
    return this.snapshots[0].t;
  }
  getContext() {
    const i = this.state;
    return {
      t: i.t,
      level: i.level,
      objectName: this.pack.meta.objectName,
      alerts: Object.entries(i.alerts).filter(([, t]) => t.active).map(([t]) => ({ id: t, ...this.alertInfo.get(t) ?? { title: t, message: "", recommend: [] } })),
      suspectSensors: Object.entries(i.sensors).filter(([, t]) => t.suspect).map(([t, e]) => ({ id: t, reason: e.suspectReason })),
      causes: [...i.causes],
      actions: [...i.applied, ...i.pending.map((t) => t.action)],
      pendingDecision: this.pendingDecision,
      lastMessage: i.lastMsg,
      battery: H(i, this.pack)
    };
  }
  alertDetails(i) {
    return this.alertInfo.get(i);
  }
  pushLog(i) {
    this.log.push(i), this.log.length > 500 && this.log.shift();
  }
  dispatch(i) {
    var e, r, s;
    const t = this.pack;
    for (const n of i) {
      switch (n.type) {
        case "telemetry":
          for (const [o, l] of Object.entries(n.msg.readings)) {
            const p = this.series[o];
            p.push({ t: n.t, v: l }), p.length > Ft && p.shift();
          }
          break;
        case "state.changed":
          this.levelTrack.push({ t: n.t, level: n.to });
          break;
        case "alert.raised":
          this.alertInfo.set(n.id, { title: n.title, message: n.message, recommend: n.recommend }), this.pushLog({ t: n.t, kind: "alert", level: n.level, text: `${n.title} : ${n.message}` });
          break;
        case "alert.cleared":
          this.pushLog({ t: n.t, kind: "clear", text: `Fin d’alerte : ${n.title}` }), ((e = this.pendingDecision) == null ? void 0 : e.alertId) === n.id && (this.pendingDecision = null, this.slowMo = !1);
          break;
        case "decision.requested":
          this.pendingDecision = { alertId: n.alertId, title: n.title, message: n.message, options: n.options, recommended: n.recommended }, this.slowMo = !0, this.pushLog({ t: n.t, kind: "decision", text: `Décision demandée : ${n.title}` });
          break;
        case "cause.added":
          this.pushLog({ t: n.t, kind: "cause", text: `Perturbation : ${((r = t.causes[n.id]) == null ? void 0 : r.label) ?? n.id}` });
          break;
        case "cause.removed":
          this.pushLog({ t: n.t, kind: "cause", text: `Perturbation supprimée : ${((s = t.causes[n.id]) == null ? void 0 : s.label) ?? n.id}` });
          break;
        case "action.scheduled":
          this.pushLog({ t: n.t, kind: "action", text: `Action lancée : ${C(t, n.id)} (effet différé)` });
          break;
        case "action.applied":
          this.pushLog({ t: n.t, kind: "action", text: `Action : ${C(t, n.id)}` });
          break;
        case "action.cancelled":
          this.pushLog({ t: n.t, kind: "action", text: `Action arrêtée : ${C(t, n.id)}` });
          break;
      }
      this.emit(n);
    }
  }
}
function j(a) {
  if (a === null) return "jamais";
  const i = Math.round(a);
  if (i < 60) return `${i} s`;
  const t = Math.round(i / 60);
  if (t < 60) return `${t} min`;
  const e = Math.floor(t / 60), r = t % 60;
  return r ? `${e} h ${String(r).padStart(2, "0")}` : `${e} h`;
}
function O(a) {
  const i = Math.floor(a), t = Math.floor(i / 3600), e = Math.floor(i % 3600 / 60), r = i % 60;
  return `T+${String(t).padStart(2, "0")}:${String(e).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}
function P(a, i = 0) {
  return a.toLocaleString("fr-FR", { minimumFractionDigits: i, maximumFractionDigits: i });
}
function K(a) {
  const i = a.clientWidth, t = a.clientHeight;
  if (!i || !t) return null;
  const e = Math.min(window.devicePixelRatio || 1, 2);
  (a.width !== Math.round(i * e) || a.height !== Math.round(t * e)) && (a.width = Math.round(i * e), a.height = Math.round(t * e));
  const r = a.getContext("2d");
  return r ? (r.setTransform(e, 0, 0, e, 0, 0), r.clearRect(0, 0, i, t), { ctx: r, w: i, h: t }) : null;
}
function nt(a) {
  const i = getComputedStyle(a), t = (e) => i.getPropertyValue(e).trim();
  return {
    ink: t("--twin-ink"),
    muted: t("--twin-muted"),
    line: t("--twin-line"),
    surface: t("--twin-surface"),
    ok: t("--twin-ok"),
    warn: t("--twin-warn"),
    crit: t("--twin-crit"),
    accent: t("--twin-accent"),
    a: t("--twin-future-a"),
    b: t("--twin-future-b")
  };
}
function J(a, i) {
  return i === "critical" ? a.crit : i === "incident" ? a.warn : a.ok;
}
function Pt(a, i, t, e, r, s, n = null) {
  const o = K(a);
  if (!o) return;
  const { ctx: l, w: p, h: c } = o, d = t - e, f = i.filter((y) => y.t >= d);
  if (l.strokeStyle = s.line, l.lineWidth = 1, l.beginPath(), l.moveTo(0, c - 0.5), l.lineTo(p, c - 0.5), l.stroke(), f.length < 2) return;
  let u = 1 / 0, h = -1 / 0;
  for (const y of f)
    u = Math.min(u, y.v), h = Math.max(h, y.v);
  const b = Math.max((h - u) * 0.15, 0.5);
  u -= b, h += b;
  const m = (y) => (y - d) / e * p, M = (y) => c - 3 - (y - u) / (h - u) * (c - 6);
  l.strokeStyle = r, l.lineWidth = 1.75, l.lineJoin = "round", l.beginPath(), f.forEach((y, L) => L ? l.lineTo(m(y.t), M(y.v)) : l.moveTo(m(y.t), M(y.v))), l.stroke();
  const x = f[f.length - 1];
  l.fillStyle = r, l.beginPath(), l.arc(m(x.t), M(x.v), 2.5, 0, Math.PI * 2), l.fill(), n !== null && (l.globalAlpha = 0.18 + 0.22 * n, l.beginPath(), l.arc(m(x.t), M(x.v), 4 + 3 * n, 0, Math.PI * 2), l.fill(), l.globalAlpha = 1);
}
function rt(a, i, t, e, r, s, n, o, l) {
  const p = K(a);
  if (!p) return;
  const { ctx: c, w: d, h: f } = p, u = 40, h = 20, b = 8, m = 8, M = d - u - m, x = f - b - h, y = (v) => u + v / t * M, L = (v) => b + x - (v - e.min) / (e.max - e.min) * x;
  c.font = "11px ui-monospace, Consolas, monospace", c.fillStyle = o.muted, c.strokeStyle = o.line, c.lineWidth = 1, c.textBaseline = "middle", c.textAlign = "right";
  for (let v = 0; v <= 3; v++) {
    const k = e.min + (e.max - e.min) * v / 3, $ = Math.round(L(k)) + 0.5;
    c.beginPath(), c.moveTo(u, $), c.lineTo(d - m, $), c.stroke(), c.fillText(`${Math.round(k)}${s.length <= 2 ? s : ""}`, u - 6, $);
  }
  c.textAlign = "center", c.textBaseline = "top";
  for (let v = 0; v <= 3; v++) {
    const k = t * v / 3;
    c.fillText(v === 0 ? "maintenant" : `+${l(k)}`, Math.min(Math.max(y(k), u + 30), d - m - 22), f - h + 5);
  }
  c.setLineDash([4, 4]);
  for (const v of r)
    v.v < e.min || v.v > e.max || (c.strokeStyle = J(o, v.level), c.lineWidth = 1.5, c.globalAlpha = 0.9, c.beginPath(), c.moveTo(u, L(v.v)), c.lineTo(d - m, L(v.v)), c.stroke());
  c.setLineDash([]), c.globalAlpha = 1;
  const T = t * n;
  c.lineWidth = 2.5, c.lineJoin = "round", c.lineCap = "round";
  for (let v = 1; v < i.length; v++) {
    const k = i[v - 1], $ = i[v];
    if (k.t > T) break;
    c.strokeStyle = J(o, $.level), c.beginPath(), c.moveTo(y(k.t), L(k.v)), c.lineTo(y(Math.min($.t, T)), L($.t <= T ? $.v : k.v + ($.v - k.v) * (T - k.t) / ($.t - k.t))), c.stroke();
  }
}
function Rt(a, i, t, e, r, s) {
  const n = K(a);
  if (!n) return;
  const { ctx: o, w: l, h: p } = n, c = Math.max(r - e, 1), d = (u) => (u - e) / c * l, f = p / 2 - 5;
  o.fillStyle = s.line, o.fillRect(0, f, l, 10);
  for (let u = 0; u < i.length; u++) {
    const h = Math.max(i[u].t, e), b = u + 1 < i.length ? i[u + 1].t : r;
    b < e || (o.fillStyle = J(s, i[u].level), o.globalAlpha = i[u].level === "normal" ? 0.45 : 0.9, o.fillRect(d(h), f, Math.max(d(b) - d(h), 1), 10));
  }
  o.globalAlpha = 1;
  for (const u of t) {
    if (u.t < e) continue;
    const h = d(u.t);
    u.kind === "decision" || u.kind === "fork" ? (o.fillStyle = u.kind === "fork" ? s.accent : s.warn, o.beginPath(), o.moveTo(h, f - 10), o.lineTo(h + 5, f - 5), o.lineTo(h, f), o.lineTo(h - 5, f - 5), o.closePath(), o.fill()) : (u.kind === "action" || u.kind === "cause") && (o.fillStyle = u.kind === "action" ? s.ink : s.muted, o.fillRect(h - 1, f + 12, 2, 8));
  }
}
const ft = {
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8z",
  heat: "M12 3c1 3 4 4.5 4 8.5A4 4 0 0 1 8 11.5C8 9 9.5 8 10 6c1 1.5 1.2 2.5 2 3 .2-2-.4-4 0-6zM8 21h8",
  water: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6z",
  wind: "M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7",
  power: "M12 3v8M7.1 6.6a7 7 0 1 0 9.8 0",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z",
  check: "M5 12.5 10 17l9-10",
  alert: "M12 4 2.5 20h19L12 4zM12 10v4M12 17h.01",
  critical: "M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7L8.5 3zM12 8v5M12 16h.01",
  play: "M7 5v14l11-7L7 5z",
  pause: "M8 5v14M16 5v14",
  fork: "M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 1 6 6M18 3v6a6 6 0 0 1-6 6M6 21v0M4 21h4M16 3h4M4 3h4",
  close: "M6 6l12 12M18 6 6 18",
  reset: "M4 12a8 8 0 1 0 2.3-5.6M4 4v5h5",
  question: "M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01",
  signal: "M5 18a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0M11 12a2 2 0 0 1 2 0"
};
function S(a, i = 18, t) {
  const e = ft[a] ?? "M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0";
  return `<svg ${t ? `role="img" aria-label="${t}"` : 'aria-hidden="true"'} width="${i}" height="${i}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${e}"/></svg>`;
}
function Bt(a) {
  return ft[a] ?? "M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0";
}
const W = { normal: "check", incident: "alert", critical: "critical" }, V = { normal: "Normal", incident: "Incident", critical: "Critique" }, _t = { bolt: "surge", heat: "heat", water: "wet" };
function Ht(a) {
  var s, n, o;
  const i = {};
  for (const l of Object.values(a.causes)) {
    const p = _t[l.icon], c = (n = (s = l.effects) == null ? void 0 : s[0]) == null ? void 0 : n.target;
    if (!p || !c || i[p]) continue;
    const d = (o = Object.entries(a.sensors).find(([, m]) => m.measures === c)) == null ? void 0 : o[0], f = a.world[c];
    if (!d || !f) continue;
    const u = a.rules.filter((m) => m.when.kind === "threshold" && m.when.sensor === d && m.when.above !== void 0).map((m) => ({ v: m.when.above, crit: m.level === "critical" })), h = u.filter((m) => m.crit).map((m) => m.v), b = h.length ? Math.min(...h) : u.length ? Math.max(...u.map((m) => m.v)) * 1.3 : f.max ?? f.rest * 2;
    i[p] = { sensor: d, rest: f.rest, span: Math.max(b - f.rest, 1e-6) };
  }
  const t = i.heat ? a.sensors[i.heat.sensor].measures : null, e = [], r = [];
  for (const [l, p] of Object.entries(a.actions))
    p.effects.some((c) => c.kind === "set" && c.value === 0) ? r.push(l) : p.effects.some((c) => c.kind === "rate" && c.rate < 0 && (!t || c.target === t)) && e.push({ id: l, delayS: p.delayS ?? 0 });
  return { channels: i, coolActions: e, offActions: r };
}
const ot = (a) => a < 0 ? 0 : a > 1 ? 1 : a;
function Yt(a, i) {
  const t = (n) => {
    const o = a.channels[n];
    if (!o) return 0;
    const l = i.sensors[o.sensor];
    return !l || l.suspect ? 0 : ot((l.value - o.rest) / o.span);
  };
  let e = 0, r = null;
  for (const [n, o] of Object.entries(i.sensors)) {
    if (!o.fault) continue;
    const l = o.suspect ? 0.35 : 1;
    l > e && (e = l, r = n);
  }
  let s = 0;
  for (const n of a.coolActions)
    if (i.applied.includes(n.id)) s = 1;
    else {
      const o = i.pending.find((l) => l.action === n.id);
      o && n.delayS > 0 && (s = Math.max(s, 0.35 * ot(1 - (o.at - i.t) / n.delayS)));
    }
  return {
    level: i.level,
    surge: t("surge"),
    heat: t("heat"),
    wet: t("wet"),
    glitch: e,
    glitchSensor: r,
    cooling: s,
    powerOff: a.offActions.some((n) => i.applied.includes(n))
  };
}
function F(a, i, t, e = 4) {
  return a + (i - a) * (1 - Math.exp(-t * e));
}
const I = "http://www.w3.org/2000/svg", B = { w: 640, h: 400 }, z = { x: 255, y: 100, w: 130, h: 215 }, A = { w: 168, h: 64 }, E = { x: 378, y: 44 }, X = [
  { x: 118, y: 342 },
  { x: 522, y: 342 },
  { x: 118, y: 62 },
  { x: 522, y: 62 },
  { x: 320, y: 368 }
];
function w(a) {
  return a.replace(/[&<>"']/g, (i) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[i]);
}
class Wt {
  constructor(i, t, e = !1) {
    g(this, "svg");
    g(this, "led");
    g(this, "halo");
    g(this, "battFill");
    g(this, "battTxt");
    g(this, "pulses");
    g(this, "waves");
    g(this, "emittersG");
    g(this, "arcs", []);
    g(this, "tags", {});
    g(this, "emitters", /* @__PURE__ */ new Map());
    g(this, "lastLevel", null);
    g(this, "model");
    g(this, "fx", { heat: 0, surge: 0, wet: 0, cool: 0 });
    g(this, "fxSig", "");
    g(this, "last", performance.now());
    g(this, "glitchUntil", 0);
    this.pack = i, this.onRemoveCause = t, this.reduced = e, this.model = Ht(i), this.svg = document.createElementNS(I, "svg"), this.svg.setAttribute("class", e ? "scene" : "scene boot"), this.svg.setAttribute("viewBox", `0 0 ${B.w} ${B.h}`), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", `Jumeau numérique : ${i.meta.objectName}`), this.build(), e || setTimeout(() => this.svg.classList.remove("boot"), 1700);
  }
  build() {
    const i = this.pack, t = z, e = this.layoutTags();
    let r = "", s = "", n = "";
    for (const [d, f] of Object.entries(i.sensors)) {
      const u = t.x + f.pos.x / 100 * t.w, h = t.y + f.pos.y / 100 * t.h, b = e[d], m = f.pos.side === "left", M = m ? 24 : B.w - 24 - A.w, x = m ? M + A.w : M, y = m ? x + 22 : x - 22;
      s += `<path class="leader" data-leader="${d}" d="M${u} ${h} H${y} L${y} ${b + A.h / 2} H${x}" fill="none"/>`, n += `<circle class="port-halo" cx="${u}" cy="${h}" r="13"/><circle class="port" data-port="${d}" cx="${u}" cy="${h}" r="7"/>`, r += `
        <g class="tag" data-tag="${d}" transform="translate(${M} ${b})">
          <rect width="${A.w}" height="${A.h}" rx="12"/>
          <text class="lab" x="12" y="19">${w(f.label)}</text>
          <text x="12" y="49"><tspan class="val">—</tspan><tspan class="unit" dx="5">${w(f.unit)}</tspan></text>
          <text class="note" x="${A.w - 10}" y="19" text-anchor="end"></text>
        </g>`;
    }
    const o = t.x + t.w / 2, l = [150, 185, 220, 255, 290, 325].map((d, f) => {
      const u = d < t.y + t.h / 2 ? -1 : 1, h = 28 + Math.abs(d - (t.y + t.h / 2)) * -0.08;
      return `<path class="air" style="animation-delay:${-f * 0.37}s" d="M10 ${d} C200 ${d}, 220 ${d + u * h}, ${o} ${d + u * h} S440 ${d}, 630 ${d}"/>`;
    }).join(""), p = Array.from({ length: 9 }, (d, f) => {
      const u = t.x - 40 + f * 37 % (t.w + 80);
      return `<line class="drop" style="animation-delay:${-(f * 0.53) % 1.1}s" x1="${u}" y1="0" x2="${u}" y2="9"/>`;
    }).join("");
    this.svg.innerHTML = `
      <defs>
        <linearGradient id="bodyShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stop-color="white" stop-opacity=".07"/>
          <stop offset="1" stop-color="black" stop-opacity=".18"/>
        </linearGradient>
        <linearGradient id="wetSheen" x1="0" x2="1" y1="0" y2="1">
          <stop offset=".1" stop-color="white" stop-opacity="0"/>
          <stop offset=".45" stop-color="white" stop-opacity=".5"/>
          <stop offset=".55" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="heatHaze"><stop offset="0" stop-color="var(--twin-crit)" stop-opacity=".55"/><stop offset="1" stop-color="var(--twin-crit)" stop-opacity="0"/></radialGradient>
        <clipPath id="bodyClip"><rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="30"/></clipPath>
        <filter id="heatWarp" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.015 0.07" numOctaves="1" seed="3">
            ${this.reduced ? "" : '<animate attributeName="baseFrequency" dur="2.6s" values="0.015 0.07;0.02 0.1;0.015 0.07" repeatCount="indefinite"/>'}
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" scale="10"/>
        </filter>
      </defs>
      <ellipse class="shadow2d" cx="${o}" cy="${t.y + t.h + 14}" rx="92" ry="10"/>
      <ellipse class="puddle" cx="${o}" cy="${t.y + t.h + 16}" rx="120" ry="13"/>
      <g class="waves"></g>
      <g class="emitters"></g>
      <g class="airflow" aria-hidden="true">${l}</g>
      <g class="device">
        <g class="device-inner">
          <g class="heatfx" filter="url(#heatWarp)">
            <ellipse cx="${o}" cy="${t.y - 10}" rx="70" ry="46" fill="url(#heatHaze)"/>
            <path class="hw" d="M${o - 30} ${t.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-.6s" d="M${o} ${t.y - 10} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-1.2s" d="M${o + 30} ${t.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
          </g>
          <line class="antenna" x1="${t.x + t.w - 26}" y1="${t.y + 4}" x2="${E.x}" y2="${E.y}"/>
          <circle class="ant-tip" cx="${E.x}" cy="${E.y}" r="4.5"/>
          <g class="pulses"></g>
          <rect class="body" x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="30"/>
          <rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="30" fill="url(#bodyShade)" pointer-events="none"/>
          <g clip-path="url(#bodyClip)" pointer-events="none">
            <rect class="sheen" x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" fill="url(#wetSheen)"/>
            <rect class="current" x="${t.x}" y="${t.y + t.h}" width="${t.w}" height="3"/>
            <rect class="current" style="animation-delay:-.45s" x="${t.x}" y="${t.y + t.h}" width="${t.w}" height="3"/>
          </g>
          <rect class="plate" x="${t.x + 16}" y="${t.y + 58}" width="${t.w - 32}" height="${t.h - 112}" rx="16"/>
          <circle class="halo" cx="${o}" cy="${t.y + 30}" r="26"/>
          <circle class="led led-normal" data-target="led" cx="${o}" cy="${t.y + 30}" r="11"/>
          <text class="devname" x="${o}" y="${t.y + t.h - 34}" text-anchor="middle">${w(i.device.id.toUpperCase())}</text>
          <rect class="batt-frame" x="${t.x + 34}" y="${t.y + t.h - 24}" width="44" height="11" rx="3"/>
          <rect x="${t.x + 78}" y="${t.y + t.h - 21}" width="3" height="5" fill="var(--twin-muted)"/>
          <rect class="batt-fill" x="${t.x + 36}" y="${t.y + t.h - 22}" width="40" height="7" rx="1.5"/>
          <text class="batt-txt" x="${t.x + 88}" y="${t.y + t.h - 14.5}">100%</text>
          ${s}
          ${n}
          <g class="arcs"><path/><path/><path/></g>
        </g>
        <rect class="scan2d" x="${t.x - 20}" y="${t.y + t.h}" width="${t.w + 40}" height="2"/>
      </g>
      <g class="rain" aria-hidden="true">${p}</g>
      ${r}
    `;
    const c = (d) => this.svg.querySelector(d);
    this.led = c(".led"), this.halo = c(".halo"), this.battFill = c(".batt-fill"), this.battTxt = c(".batt-txt"), this.pulses = c(".pulses"), this.waves = c(".waves"), this.emittersG = c(".emitters"), this.arcs = [...this.svg.querySelectorAll(".arcs path")].map((d) => ({ path: d, until: 0 }));
    for (const [d, f] of Object.entries(i.sensors)) {
      const u = c(`[data-tag="${d}"]`);
      this.tags[d] = {
        g: u,
        port: c(`[data-port="${d}"]`),
        val: u.querySelector(".val"),
        note: u.querySelector(".note"),
        decimals: f.decimals,
        shown: null
      };
    }
  }
  /** Place les étiquettes de chaque côté sans chevauchement. */
  layoutTags() {
    const i = {};
    for (const t of ["left", "right"]) {
      const e = Object.entries(this.pack.sensors).filter(([, s]) => s.pos.side === t).map(([s, n]) => ({ k: s, y: z.y + n.pos.y / 100 * z.h - A.h / 2 })).sort((s, n) => s.y - n.y);
      let r = -1 / 0;
      for (const s of e) {
        const n = Math.max(s.y, r + A.h + 10, 96);
        i[s.k] = Math.min(n, B.h - A.h - 70), r = i[s.k];
      }
    }
    return i;
  }
  update(i, t) {
    var p;
    const e = performance.now(), r = Math.min((e - this.last) / 1e3, 0.1);
    if (this.last = e, i.level !== this.lastLevel) {
      const c = this.lastLevel;
      this.led.setAttribute("class", `led led-${i.level}`), this.halo.setAttribute("fill", `var(--twin-${i.level === "normal" ? "ok" : i.level === "incident" ? "warn" : "crit"})`), this.lastLevel = i.level, c && !this.reduced && this.wave(i.level === "normal" ? "ok" : i.level === "incident" ? "warn" : "crit", i.level === "normal");
    }
    const s = Yt(this.model, i), n = this.reduced ? 100 : 1;
    this.fx.heat = F(this.fx.heat, s.heat, r, 2.5 * n), this.fx.surge = F(this.fx.surge, s.surge, r, 4 * n), this.fx.wet = F(this.fx.wet, s.wet, r, 2 * n), this.fx.cool = F(this.fx.cool, s.cooling, r, 1.6 * n);
    const o = Object.values(this.fx).map((c) => c.toFixed(2)).join() + (s.powerOff ? "o" : "");
    if (o !== this.fxSig) {
      this.fxSig = o;
      for (const [c, d] of Object.entries(this.fx)) this.svg.style.setProperty(`--${c}`, d.toFixed(3));
      this.svg.classList.toggle("off", s.powerOff);
    }
    this.reduced || (this.zap(e, r, s.surge), s.glitch > 0 && e > this.glitchUntil && Math.random() < 0.02 + 0.05 * s.glitch && (this.glitchUntil = e + 80 + Math.random() * 160), this.svg.classList.toggle("glitching", e < this.glitchUntil));
    const l = H(i, this.pack);
    this.battFill.setAttribute("width", String(Math.max(0, 40 * l))), this.battFill.setAttribute("class", `batt-fill${l < 0.2 ? " low" : ""}`), this.battTxt.textContent = `${P(l * 100, l < 0.995 ? 1 : 0)}%`;
    for (const [c, d] of Object.entries(this.tags)) {
      const f = i.sensors[c], u = (p = i.lastMsg) == null ? void 0 : p.readings[c];
      u === void 0 ? (d.shown = null, d.val.textContent = "—") : (d.shown = d.shown === null || this.reduced ? u : F(d.shown, u, r, 7), Math.abs(d.shown - u) < 0.5 * 10 ** -d.decimals && (d.shown = u), d.val.textContent = P(d.shown, d.decimals));
      const h = t[c], b = `${f.suspect ? "suspect" : h === "critical" ? "crit" : h === "incident" ? "warn" : ""}${s.glitchSensor === c ? " glitch" : ""}`;
      d.g.dataset.cls !== b && (d.g.dataset.cls = b, d.g.setAttribute("class", `tag ${b}`), d.port.setAttribute("class", `port ${b}`), d.note.textContent = f.suspect ? "SUSPECT ?" : "");
    }
    this.syncEmitters(i.causes);
  }
  /** Surcharge : décharges électriques brèves autour du boîtier, plus fréquentes quand le courant monte. */
  zap(i, t, e) {
    for (const h of this.arcs) h.until && i > h.until && (h.until = 0, h.path.removeAttribute("class"));
    if (e < 0.04 || Math.random() > t * (1.5 + 14 * e)) return;
    const r = this.arcs.find((h) => !h.until);
    if (!r) return;
    const s = z, n = Math.random() < 0.5, o = n ? s.x : s.x + s.w, l = s.y + 30 + Math.random() * (s.h - 60), p = [...this.emitters.values()].find((h) => h.dataset.kind === "bolt");
    let c = o + (n ? -1 : 1) * (30 + Math.random() * 40), d = l + (Math.random() - 0.5) * 60;
    if (p && Math.random() < 0.5) {
      const h = X[Number(p.dataset.slot)];
      c = h.x, d = h.y - 20;
    }
    let f = `M${o} ${l}`;
    const u = 7;
    for (let h = 1; h <= u; h++) {
      const b = h / u, m = h === u ? 0 : (Math.random() - 0.5) * 22 * Math.sin(Math.PI * b);
      f += ` L${(o + (c - o) * b + m).toFixed(1)} ${(l + (d - l) * b + m).toFixed(1)}`;
    }
    r.path.setAttribute("d", f), r.path.setAttribute("class", "on"), r.until = i + 70 + Math.random() * 90;
  }
  /** Onde au sol lors d'un changement d'état ; double et verte au retour à la normale. */
  wave(i, t) {
    const e = z.x + z.w / 2, r = z.y + z.h + 14;
    for (const s of t ? [0, 0.22] : [0]) {
      const n = document.createElementNS(I, "ellipse");
      n.setAttribute("class", `wave wave-${i}`), n.setAttribute("cx", String(e)), n.setAttribute("cy", String(r)), n.setAttribute("rx", "60"), n.setAttribute("ry", "9"), n.style.animationDelay = `${s}s`, this.waves.appendChild(n), setTimeout(() => n.remove(), 1600 + s * 1e3);
    }
    t && this.flash(this.svg.querySelector(".device"));
  }
  syncEmitters(i) {
    for (const [t, e] of this.emitters)
      i.includes(t) || (e.remove(), this.emitters.delete(t));
    i.forEach((t) => {
      if (this.emitters.has(t)) return;
      const e = this.pack.causes[t];
      if (!e) return;
      const r = new Set([...this.emitters.values()].map((c) => Number(c.dataset.slot))), s = X.findIndex((c, d) => !r.has(d)), { x: n, y: o } = X[s < 0 ? 0 : s], l = document.createElementNS(I, "g");
      l.setAttribute("class", "emitter"), l.dataset.slot = String(s < 0 ? 0 : s), l.dataset.kind = e.icon, l.dataset.target = `cause:${t}`, l.setAttribute("tabindex", "0"), l.setAttribute("role", "button"), l.setAttribute("aria-label", `Retirer la perturbation « ${e.label} »`), l.style.transformOrigin = `${n}px ${o}px`, l.innerHTML = `
        <circle class="landing" cx="${n}" cy="${o}" r="24"/>
        ${this.fxSvg(e.icon, n, o)}
        <circle class="disc" cx="${n}" cy="${o}" r="24"/>
        <g class="glyph" transform="translate(${n - 12} ${o - 12})"><path d="${Bt(e.icon)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
        <text class="elab" x="${n}" y="${o + 42}" text-anchor="middle">${w(e.label)}</text>
        <text class="erm" x="${n}" y="${o + 56}" text-anchor="middle">toucher pour retirer</text>`;
      const p = () => this.onRemoveCause(t);
      l.addEventListener("click", p), l.addEventListener("keydown", (c) => {
        (c.key === "Enter" || c.key === " ") && (c.preventDefault(), p());
      }), this.emittersG.appendChild(l), this.emitters.set(t, l), this.flash(l);
    });
  }
  /** Particules liées à la nature de la perturbation. */
  fxSvg(i, t, e) {
    const r = [0, 0.6, 1.2];
    return i === "heat" ? r.map((s, n) => `<path class="fx fx-heat" style="animation-delay:${s}s" d="M${t - 14 + n * 14} ${e - 30} q5 -6 0 -12 q-5 -6 0 -12"/>`).join("") : i === "water" ? r.map((s, n) => `<circle class="fx fx-water" style="animation-delay:${s}s" cx="${t - 12 + n * 12}" cy="${e + 34}" r="2.6"/>`).join("") : i === "bolt" ? r.map((s, n) => `<path class="fx fx-bolt" style="animation-delay:${s / 2}s" d="M${t + 30} ${e - 18 + n * 14} l6 4 -5 3 6 4"/>`).join("") : `<circle class="fx fx-generic" cx="${t}" cy="${e - 34}" r="4"/>`;
  }
  /** Onde radio : une par émission réelle de l'objet. Pointillés rouges si le paquet est perdu. */
  pulse(i, t) {
    var r;
    if (t) return;
    for (const s of [0, 0.17]) {
      const n = document.createElementNS(I, "circle");
      n.setAttribute("class", `pulse${i ? " lost" : ""}${s ? " echo" : ""}`), n.setAttribute("cx", String(E.x)), n.setAttribute("cy", String(E.y)), n.setAttribute("r", "10"), n.style.animationDelay = `${s}s`, this.pulses.appendChild(n), setTimeout(() => n.remove(), 1500 + s * 1e3);
    }
    const e = this.svg.querySelector(".ant-tip");
    if (e == null || e.classList.remove("tx"), (r = e == null ? void 0 : e.getBBox) == null || r.call(e), e == null || e.classList.add("tx", ...i ? ["lost"] : []), !i) for (const s of Object.values(this.tags)) this.blink(s.port);
    if (i) {
      const s = document.createElementNS(I, "text");
      s.setAttribute("class", "lost-x"), s.setAttribute("x", String(E.x + 16)), s.setAttribute("y", String(E.y - 10)), s.textContent = "paquet perdu", this.pulses.appendChild(s), setTimeout(() => s.remove(), 1500);
    }
  }
  blink(i) {
    var t;
    i.classList.remove("read"), (t = i.getBBox) == null || t.call(i), i.classList.add("read");
  }
  /** Met en évidence un élément (pour le guide ou le site hôte) : `led`, `sensor:<id>`, `cause:<id>`. */
  highlight(i) {
    var e;
    let t = null;
    i === "led" ? t = this.led : i.startsWith("sensor:") ? t = ((e = this.tags[i.slice(7)]) == null ? void 0 : e.g) ?? null : i.startsWith("cause:") && (t = this.emitters.get(i.slice(6)) ?? null), t && this.flash(t);
  }
  flash(i) {
    var t;
    i.classList.remove("flash"), (t = i.getBBox) == null || t.call(i), i.classList.add("flash"), setTimeout(() => i.classList.remove("flash"), 900);
  }
  setSlow(i) {
    this.svg.classList.toggle("slowmo", i);
  }
  get el() {
    return this.svg;
  }
  dispose() {
    this.svg.remove();
  }
  reset() {
    for (const i of this.emitters.values()) i.remove();
    this.emitters.clear(), this.pulses.innerHTML = "", this.waves.innerHTML = "", this.lastLevel = null;
  }
}
const Vt = (
  /* css */
  `
:host {
  --twin-bg: #0b0f14;
  --twin-surface: #121821;
  --twin-surface-2: #18212c;
  --twin-line: #243042;
  --twin-ink: #e6edf5;
  --twin-muted: #8d9aab;
  --twin-accent: #8b7bff;
  --twin-accent-ink: #0b0f14;
  --twin-ok: #34d399;
  --twin-warn: #fbbf24;
  --twin-crit: #f87171;
  --twin-future-a: #60a5fa;
  --twin-future-b: #f472b6;
  --twin-dim: rgb(0 0 0 / .38);
  --twin-radius: 16px;
  --twin-font: ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --twin-mono: ui-monospace, "Cascadia Code", "SF Mono", Consolas, "Liberation Mono", monospace;
  display: block;
  container-type: inline-size;
  color: var(--twin-ink);
  font-family: var(--twin-font);
  font-size: 15px;
  line-height: 1.45;
}
@media (prefers-color-scheme: light) {
  :host(:not([theme="dark"])) {
    --twin-bg: #f3f5f8;
    --twin-surface: #ffffff;
    --twin-surface-2: #eef1f5;
    --twin-line: #d5dce6;
    --twin-ink: #111821;
    --twin-muted: #5a6778;
    --twin-accent: #5b4ee0;
    --twin-accent-ink: #ffffff;
    --twin-ok: #059669;
    --twin-warn: #b45309;
    --twin-crit: #dc2626;
    --twin-future-a: #2563eb;
    --twin-future-b: #db2777;
    --twin-dim: rgb(17 24 33 / .10);
  }
}
:host([theme="light"]) {
  --twin-bg: #f3f5f8; --twin-surface: #ffffff; --twin-surface-2: #eef1f5; --twin-line: #d5dce6;
  --twin-ink: #111821; --twin-muted: #5a6778; --twin-accent: #5b4ee0; --twin-accent-ink: #ffffff;
  --twin-ok: #059669; --twin-warn: #b45309; --twin-crit: #dc2626; --twin-future-a: #2563eb; --twin-future-b: #db2777;
  --twin-dim: rgb(17 24 33 / .10);
}

* { box-sizing: border-box; }
button, select { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--twin-accent); outline-offset: 2px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.app {
  position: relative;
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr) 320px;
  grid-template-areas: "head head head" "pal stage side" "time time time";
  gap: 12px;
  padding: 12px;
  background: var(--twin-bg);
  border-radius: calc(var(--twin-radius) + 6px);
  border: 1px solid var(--twin-line);
}

/* ---------- En-tête ---------- */
.head { grid-area: head; display: flex; flex-wrap: nowrap; align-items: center; gap: 10px 14px; padding: 4px 6px; }
.head > * { flex: none; }
.brand { display: flex; align-items: center; gap: 10px; margin-right: auto; min-width: 0; flex: 1 1 auto !important; }
.brand > div:last-child { min-width: 0; }
.mark {
  width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex: none;
  background: var(--twin-accent); color: var(--twin-accent-ink);
}
.brand h2 { margin: 0; font-size: 18px; letter-spacing: -0.01em; }
.brand p { margin: 0; color: var(--twin-muted); font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px 5px 9px; border-radius: 999px;
  font-weight: 650; font-size: 13.5px; border: 1px solid currentColor; background: color-mix(in srgb, currentColor 12%, transparent);
}
.lvl-normal { color: var(--twin-ok); }
.lvl-incident { color: var(--twin-warn); }
.lvl-critical { color: var(--twin-crit); }
.sim-badge {
  font-family: var(--twin-mono); font-size: 11.5px; font-weight: 700; letter-spacing: 0.12em;
  padding: 4px 8px; border-radius: 6px; border: 1px dashed var(--twin-muted); color: var(--twin-muted);
}
.clock { font-family: var(--twin-mono); font-size: 13px; color: var(--twin-muted); min-width: 92px; }
.clock b { color: var(--twin-ink); font-weight: 600; }
.speed { display: inline-flex; border: 1px solid var(--twin-line); border-radius: 10px; overflow: hidden; }
.speed button {
  background: transparent; border: 0; padding: 6px 10px; font-size: 13px; color: var(--twin-muted);
  display: inline-flex; align-items: center; gap: 4px; min-height: 34px;
}
.speed button + button { border-left: 1px solid var(--twin-line); }
.speed button[aria-pressed="true"] { background: var(--twin-surface-2); color: var(--twin-ink); font-weight: 650; }
.ghost {
  background: transparent; border: 1px solid var(--twin-line); border-radius: 10px; padding: 6px 10px;
  color: var(--twin-muted); display: inline-flex; align-items: center; gap: 6px; min-height: 34px; font-size: 13px;
}
.ghost:hover { color: var(--twin-ink); border-color: var(--twin-muted); }

/* ---------- Palette des perturbations ---------- */
.palette { grid-area: pal; display: flex; flex-direction: column; gap: 8px; }
.palette h3, .side h3, .timeline h3 {
  margin: 2px 2px 4px; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.09em; color: var(--twin-muted); font-weight: 650;
}
.cause {
  display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px 10px;
  border-radius: 14px; border: 1px solid var(--twin-line); background: var(--twin-surface);
  font-size: 12.5px; font-weight: 600; text-align: center; touch-action: none; user-select: none;
  transition: border-color .15s, transform .15s;
}
.cause:hover { border-color: var(--twin-accent); transform: translateY(-1px); }
.cause[aria-pressed="true"] { border-color: var(--twin-accent); background: color-mix(in srgb, var(--twin-accent) 14%, var(--twin-surface)); }
.cause .ic {
  width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
  background: var(--twin-surface-2); color: var(--twin-accent);
}
.drag-ghost {
  position: fixed; z-index: 9999; pointer-events: none; padding: 8px 12px; border-radius: 999px;
  background: var(--twin-accent); color: var(--twin-accent-ink); font-weight: 650; font-size: 13px;
  display: flex; gap: 6px; align-items: center; transform: translate(-50%, -50%); box-shadow: 0 8px 24px rgb(0 0 0 / .35);
}

/* ---------- Scène ---------- */
.stage {
  grid-area: stage; position: relative; border-radius: var(--twin-radius); overflow: hidden;
  display: flex; flex-direction: column;
  border: 1px solid var(--twin-line);
  background:
    radial-gradient(ellipse 60% 55% at 50% 52%, color-mix(in srgb, var(--twin-accent) 10%, transparent), transparent 70%),
    radial-gradient(circle, color-mix(in srgb, var(--twin-muted) 22%, transparent) 1px, transparent 1.2px) 0 0 / 22px 22px,
    var(--twin-surface);
  transition: box-shadow .2s, border-color .2s;
}
.stage.drop { border-color: var(--twin-accent); box-shadow: inset 0 0 0 2px var(--twin-accent); }
.stage.slow::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 40%, var(--twin-dim));
}
.view {
  position: relative; width: 100%; aspect-ratio: 16 / 10; max-height: min(540px, 56vh); flex: none;
}
.view > svg.scene { display: block; width: 100%; height: 100%; }
.vswitch {
  position: absolute; z-index: 3; right: 10px; top: 10px; display: inline-flex; overflow: hidden;
  border: 1px solid var(--twin-line); border-radius: 10px; background: var(--twin-surface);
}
.vswitch button {
  background: transparent; border: 0; padding: 6px 12px; min-height: 34px; font: 650 12.5px var(--twin-mono); color: var(--twin-muted);
}
.vswitch button + button { border-left: 1px solid var(--twin-line); }
.vswitch button[aria-pressed="true"] { background: var(--twin-accent); color: var(--twin-accent-ink); }
.vswitch button:disabled { opacity: .4; cursor: not-allowed; }
.view.loading::after {
  content: "Chargement de la 3D…"; position: absolute; left: 12px; bottom: 14px; z-index: 3;
  font: 600 12px var(--twin-mono); color: var(--twin-muted);
}

/* ---------- Vue 3D ---------- */
.v3d { position: absolute; inset: 0; overflow: hidden; }
.v3d canvas { display: block; width: 100%; height: 100%; cursor: grab; touch-action: none; }
.v3d canvas:active { cursor: grabbing; }
.v3d-lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.v3d-lines path { fill: none; stroke: var(--twin-muted); stroke-width: 1.25; opacity: .55; }
.v3d-lines path.behind { stroke-dasharray: 3 4; opacity: .25; }
.v3d-overlay { position: absolute; inset: 0; pointer-events: none; }
.v3d-overlay > * { position: absolute; left: 0; top: 0; will-change: transform; }
.tag3d {
  width: clamp(118px, 24%, 172px); padding: 7px 10px 8px; border-radius: 12px;
  display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0 6px;
  background: color-mix(in srgb, var(--twin-surface) 88%, transparent); border: 1.5px solid var(--twin-line);
  backdrop-filter: blur(4px);
}
.tag3d .lab { color: var(--twin-muted); font-size: 12px; font-weight: 600; }
.tag3d .note { color: var(--twin-warn); font-size: 10.5px; font-weight: 700; }
.tag3d .v { grid-column: 1 / -1; }
.tag3d b { font: 700 22px var(--twin-mono); }
.tag3d .unit { color: var(--twin-muted); font-size: 13px; margin-left: 5px; }
.tag3d.warn { border-color: var(--twin-warn); } .tag3d.warn b { color: var(--twin-warn); }
.tag3d.crit { border-color: var(--twin-crit); } .tag3d.crit b { color: var(--twin-crit); }
.tag3d.suspect { border-color: var(--twin-warn); border-style: dashed; }
.tag3d.suspect b { color: var(--twin-muted); text-decoration: line-through; }
.elab3d {
  pointer-events: auto; display: flex; flex-direction: column; align-items: center; gap: 0;
  background: color-mix(in srgb, var(--twin-surface) 80%, transparent); border: 1px solid var(--twin-line);
  border-radius: 8px; padding: 3px 8px; font-size: 12px; font-weight: 650; line-height: 1.25;
}
.elab3d small { color: var(--twin-muted); font-weight: 500; font-size: 10.5px; }
.elab3d:hover { border-color: var(--twin-accent); }
.batt3d { font: 600 11px var(--twin-mono); color: var(--twin-muted); white-space: nowrap; }
.lost3d { font: 700 12px var(--twin-mono); color: var(--twin-crit); animation: fade 1.4s forwards; white-space: nowrap; }
.tag3d.flash, .elab3d.flash { animation: flashbox .9s ease-out; }
@keyframes flashbox { from { box-shadow: 0 0 0 4px var(--twin-accent); } }
.guide {
  position: relative; z-index: 3; margin: 12px 12px 0; display: flex; align-items: center; gap: 10px;
  padding: 9px 10px 9px 14px; border-radius: 12px; font-size: 13.5px;
  background: color-mix(in srgb, var(--twin-surface) 88%, transparent); border: 1px solid var(--twin-line);
  backdrop-filter: blur(6px);
}
.guide b { color: var(--twin-accent); font-family: var(--twin-mono); font-size: 12px; white-space: nowrap; }
.guide span { flex: 1; }
.guide button { background: transparent; border: 0; color: var(--twin-muted); font-size: 12.5px; padding: 4px 6px; }

/* Éléments SVG de la scène */
.body { fill: var(--twin-surface-2); stroke: var(--twin-line); stroke-width: 2; }
.plate { fill: var(--twin-surface); stroke: var(--twin-line); }
.antenna { stroke: var(--twin-muted); stroke-width: 3; stroke-linecap: round; }
.led { transition: fill .3s; }
.led-normal { fill: var(--twin-ok); animation: breathe 4s ease-in-out infinite; }
.led-incident { fill: var(--twin-warn); animation: blink 1s steps(2, jump-none) infinite; }
.led-critical { fill: var(--twin-crit); animation: blink .35s steps(2, jump-none) infinite; }
@keyframes breathe { 50% { opacity: .45; } }
@keyframes blink { 50% { opacity: .2; } }
.halo { opacity: .22; filter: blur(14px); }
.port { fill: var(--twin-surface); stroke: var(--twin-muted); stroke-width: 2; }
.port.warn { stroke: var(--twin-warn); } .port.crit { stroke: var(--twin-crit); } .port.suspect { stroke: var(--twin-warn); stroke-dasharray: 3 2; }
.leader { stroke: var(--twin-line); stroke-width: 1.5; }
.tag rect { fill: var(--twin-surface); stroke: var(--twin-line); stroke-width: 1.5; }
.tag.warn rect { stroke: var(--twin-warn); } .tag.crit rect { stroke: var(--twin-crit); }
.tag.suspect rect { stroke: var(--twin-warn); stroke-dasharray: 5 4; }
.tag .lab { fill: var(--twin-muted); font-size: 12px; font-weight: 600; }
.tag .val { fill: var(--twin-ink); font: 700 24px var(--twin-mono); }
.tag.warn .val { fill: var(--twin-warn); } .tag.crit .val { fill: var(--twin-crit); }
.tag.suspect .val { fill: var(--twin-muted); text-decoration: line-through; }
.tag .unit { fill: var(--twin-muted); font-size: 13px; }
.tag .note { fill: var(--twin-warn); font-size: 11px; font-weight: 700; }
.devname { fill: var(--twin-muted); font: 600 10.5px var(--twin-mono); letter-spacing: .08em; }
.batt-frame { fill: none; stroke: var(--twin-muted); stroke-width: 1.5; }
.batt-fill { fill: var(--twin-ok); }
.batt-fill.low { fill: var(--twin-crit); }
.batt-txt { fill: var(--twin-muted); font: 600 10.5px var(--twin-mono); }
.pulse { fill: none; stroke: var(--twin-accent); stroke-width: 2; animation: pulse 1.4s ease-out forwards; transform-box: fill-box; transform-origin: center; }
.pulse.lost { stroke: var(--twin-crit); stroke-dasharray: 4 4; }
@keyframes pulse { from { transform: scale(.2); opacity: .9; } to { transform: scale(3.2); opacity: 0; } }
.lost-x { fill: var(--twin-crit); font: 700 12px var(--twin-mono); animation: fade 1.4s forwards; }
@keyframes fade { to { opacity: 0; } }
.emitter { cursor: pointer; }
.emitter .disc { fill: var(--twin-surface); stroke: var(--twin-accent); stroke-width: 2; }
.emitter .glyph { color: var(--twin-accent); }
.emitter .elab { fill: var(--twin-ink); font-size: 12px; font-weight: 650; }
.emitter .erm { fill: var(--twin-muted); font-size: 10.5px; }
.emitter:hover .disc, .emitter:focus-visible .disc { stroke-width: 3; }
.fx { fill: none; stroke: var(--twin-accent); stroke-width: 2; stroke-linecap: round; opacity: 0; }
.fx-heat { animation: rise 1.8s ease-in infinite; }
.fx-water { fill: var(--twin-accent); stroke: none; animation: drop 1.4s ease-in infinite; }
.fx-bolt { animation: flicker 0.9s steps(3, jump-none) infinite; }
.fx-generic { animation: rise 2s ease-in infinite; }
@keyframes rise { 0% { transform: translateY(8px); opacity: 0; } 30% { opacity: .9; } 100% { transform: translateY(-26px); opacity: 0; } }
@keyframes drop { 0% { transform: translateY(-14px); opacity: 0; } 30% { opacity: .9; } 100% { transform: translateY(20px); opacity: 0; } }
@keyframes flicker { 0%, 100% { opacity: 0; } 50% { opacity: 1; } }
.flash { animation: flash .8s ease-out; }
@keyframes flash { from { filter: drop-shadow(0 0 10px var(--twin-accent)); } }

/* ---------- Carte de décision (moment de bascule) ---------- */
.decision {
  position: relative; z-index: 4; align-self: center; margin: 4px 12px 14px;
  width: min(620px, calc(100% - 24px)); padding: 16px 16px 14px; border-radius: 16px;
  background: var(--twin-surface); border: 1px solid var(--twin-warn);
  box-shadow: 0 18px 50px rgb(0 0 0 / .35); animation: up .35s ease-out;
}
@keyframes up { from { transform: translateY(16px); opacity: 0; } }
.decision .eyebrow { font: 600 11.5px var(--twin-mono); color: var(--twin-warn); letter-spacing: .06em; text-transform: uppercase; }
.decision h4 { margin: 4px 0 2px; font-size: 18px; }
.decision p { margin: 0 0 10px; color: var(--twin-muted); font-size: 14px; }
.decision .advice { font-size: 13.5px; margin-bottom: 12px; }
.decision .advice b { color: var(--twin-ink); }
.compare {
  display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center;
  padding: 10px; border-radius: 12px; background: var(--twin-surface-2); margin-bottom: 10px;
}
.compare select {
  width: 100%; padding: 8px 10px; border-radius: 10px; background: var(--twin-surface); border: 1px solid var(--twin-line); min-height: 40px;
}
.compare .vs { font: 700 12px var(--twin-mono); color: var(--twin-muted); }
.compare .a { border-left: 4px solid var(--twin-future-a); }
.compare .b { border-left: 4px solid var(--twin-future-b); }
.primary {
  width: 100%; display: inline-flex; justify-content: center; align-items: center; gap: 8px;
  padding: 12px 16px; border: 0; border-radius: 12px; font-weight: 700; font-size: 15.5px; min-height: 48px;
  background: var(--twin-accent); color: var(--twin-accent-ink);
}
.primary:hover { filter: brightness(1.08); }
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.btn {
  padding: 8px 12px; border-radius: 10px; border: 1px solid var(--twin-line); background: var(--twin-surface-2);
  font-size: 13.5px; font-weight: 600; min-height: 38px;
}
.btn:hover { border-color: var(--twin-muted); }
.btn.reco { border-color: var(--twin-accent); }
.link { background: none; border: 0; color: var(--twin-muted); font-size: 13px; text-decoration: underline; padding: 6px; margin-left: auto; }

/* ---------- Panneau latéral ---------- */
.side { grid-area: side; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.card { background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 12px; }
.alerts { display: flex; flex-direction: column; gap: 8px; }
.alert { display: grid; grid-template-columns: 20px 1fr; gap: 8px; font-size: 13.5px; }
.alert .t { font-weight: 650; }
.alert .m { color: var(--twin-muted); font-size: 12.5px; }
.alert .act { grid-column: 2; margin-top: 4px; }
.calm { display: flex; gap: 8px; align-items: center; color: var(--twin-muted); font-size: 13.5px; }
.calm svg { color: var(--twin-ok); }
.actions { display: flex; flex-direction: column; gap: 6px; }
.action { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
.action .btn { flex: 1; text-align: left; }
.action .state { font-size: 11.5px; font-family: var(--twin-mono); color: var(--twin-accent); }
.meas { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: end; }
.meas + .meas { margin-top: 8px; }
.meas .n { font-size: 12.5px; color: var(--twin-muted); }
.meas .v { font: 650 14px var(--twin-mono); text-align: right; }
.meas canvas { grid-column: 1 / -1; width: 100%; height: 34px; display: block; }
details.raw { margin-top: 10px; font-size: 12.5px; }
details.raw summary { cursor: pointer; color: var(--twin-muted); }
details.raw pre {
  margin: 8px 0 0; padding: 10px; border-radius: 10px; background: var(--twin-surface-2); font: 11.5px/1.5 var(--twin-mono);
  overflow-x: auto; white-space: pre;
}
.log { list-style: none; margin: 0; padding: 0; max-height: 190px; overflow-y: auto; font-size: 12.5px; }
.log li { display: grid; grid-template-columns: 64px 1fr; gap: 6px; padding: 4px 0; border-bottom: 1px solid var(--twin-line); }
.log li:last-child { border-bottom: 0; }
.log time { font-family: var(--twin-mono); color: var(--twin-muted); font-size: 11.5px; }
.log .k-alert.l-critical { color: var(--twin-crit); } .log .k-alert.l-incident, .log .k-suspect { color: var(--twin-warn); }
.log .k-fork { color: var(--twin-accent); }

/* ---------- Frise du temps ---------- */
.timeline { grid-area: time; background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 10px 12px 8px; }
.timeline .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 6px; }
.timeline .top span { font-size: 12.5px; color: var(--twin-muted); }
.track { position: relative; height: 34px; border-radius: 6px; }
.track:focus-within { outline: 2px solid var(--twin-accent); outline-offset: 3px; }
.track canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.track input[type="range"] {
  position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize;
}
.track .cursor {
  position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--twin-ink); pointer-events: none; display: none;
}
.track .cursor b {
  position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); font: 600 11px var(--twin-mono);
  background: var(--twin-ink); color: var(--twin-bg); padding: 2px 6px; border-radius: 6px; white-space: nowrap;
}

/* ---------- Futurs parallèles ---------- */
.fork {
  position: absolute; z-index: 10; inset: 0; overflow-y: auto; padding: 18px;
  background: color-mix(in srgb, var(--twin-bg) 94%, transparent); backdrop-filter: blur(4px);
  border-radius: calc(var(--twin-radius) + 6px); animation: fadein .25s ease-out;
}
@keyframes fadein { from { opacity: 0; } }
.fork-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.fork-head h3 { margin: 0; font-size: 22px; letter-spacing: -0.01em; }
.fork-head p { margin: 2px 0 0; color: var(--twin-muted); font-size: 13.5px; }
.fork-head .ghost { margin-left: auto; }
.futures { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.future { background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 12px; border-top: 4px solid var(--fc); }
.future.fa { --fc: var(--twin-future-a); } .future.fb { --fc: var(--twin-future-b); }
.future .fh { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.future .fh small { font: 700 11.5px var(--twin-mono); color: var(--fc); letter-spacing: .08em; }
.future .fh h4 { margin: 0; font-size: 16px; }
.future canvas { width: 100%; height: 170px; display: block; }
.future .pill { font-size: 12px; padding: 3px 9px 3px 7px; }
.kpis { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14px; background: var(--twin-surface); border-radius: var(--twin-radius); overflow: hidden; }
.kpis th, .kpis td { padding: 9px 12px; border-bottom: 1px solid var(--twin-line); text-align: left; }
.kpis thead th { font-size: 12px; color: var(--twin-muted); font-weight: 650; }
.kpis thead th.ca { color: var(--twin-future-a); } .kpis thead th.cb { color: var(--twin-future-b); }
.kpis td.v { font-family: var(--twin-mono); font-weight: 600; }
.kpis td.best::after { content: "●"; margin-left: 8px; font-size: 10px; vertical-align: 2px; color: var(--twin-accent); }
.kpis tbody tr:last-child td { border-bottom: 0; }
.kpis .reveal { animation: fadein .5s ease-out both; }
.fork-foot { margin: 12px 0; color: var(--twin-muted); font-size: 13px; }
.fork-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.fork-actions .primary.pa { background: var(--twin-future-a); }
.fork-actions .primary.pb { background: var(--twin-future-b); }

/* Bifurcation : la ligne du présent se divise en deux futurs, puis les panneaux en sortent. */
.split {
  position: absolute; inset: 0; z-index: 2; pointer-events: none; overflow: hidden;
  animation: splitout .45s ease-in 1.05s forwards;
}
.split svg { position: absolute; left: 0; top: 18%; width: 100%; height: 64%; overflow: visible; }
.split path {
  fill: none; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1;
}
.split .trunk {
  stroke: var(--twin-ink); filter: drop-shadow(0 0 6px var(--twin-accent));
  animation: draw .38s cubic-bezier(.4, 0, .2, 1) forwards;
}
.split .br { animation: draw .55s cubic-bezier(.2, .7, .2, 1) .36s forwards; }
.split .ba { stroke: var(--twin-future-a); filter: drop-shadow(0 0 8px var(--twin-future-a)); }
.split .bb { stroke: var(--twin-future-b); filter: drop-shadow(0 0 8px var(--twin-future-b)); }
.split .node {
  position: absolute; left: 42.5%; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%;
  background: var(--twin-ink); box-shadow: 0 0 0 0 var(--twin-accent); opacity: 0; transform: scale(0);
  animation: node .7s cubic-bezier(.2, 1.4, .4, 1) .32s forwards;
}
.split .lbl {
  position: absolute; right: 4%; font: 800 28px var(--twin-mono); opacity: 0; transform: translateX(-14px);
  animation: lbl .4s ease-out .8s forwards;
}
.split .la { top: calc(18% + 64% * .225 - 40px); color: var(--twin-future-a); }
.split .lb { top: calc(18% + 64% * .775 + 6px); color: var(--twin-future-b); }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes node {
  0% { opacity: 1; transform: scale(0); }
  45% { opacity: 1; transform: scale(1.5); box-shadow: 0 0 0 0 var(--twin-accent); }
  100% { opacity: 1; transform: scale(1); box-shadow: 0 0 0 26px transparent; }
}
@keyframes lbl { to { opacity: 1; transform: none; } }
@keyframes splitout { to { opacity: 0; visibility: hidden; } }

.split ~ .fork-head { animation: emerge .45s ease-out .95s both; }
.split ~ .futures .future { animation: emerge-a .6s cubic-bezier(.2, .8, .2, 1) 1s both; }
.split ~ .futures .future.fb { animation-name: emerge-b; animation-delay: 1.08s; }
.split ~ .kpis, .split ~ .fork-foot, .split ~ .fork-actions { animation: emerge .5s ease-out 1.5s both; }
@keyframes emerge { from { opacity: 0; transform: translateY(8px); } }
@keyframes emerge-a {
  from { opacity: 0; transform: translateY(-26px) scale(.96); clip-path: inset(0 0 100% 0 round var(--twin-radius)); }
  to { clip-path: inset(0 0 0 0 round var(--twin-radius)); }
}
@keyframes emerge-b {
  from { opacity: 0; transform: translateY(26px) scale(.96); clip-path: inset(100% 0 0 0 round var(--twin-radius)); }
  to { clip-path: inset(0 0 0 0 round var(--twin-radius)); }
}

/* =====================================================================
   Laboratoire vivant : animations
   ===================================================================== */

/* Ouverture : les zones du laboratoire s'allument l'une après l'autre. */
.app.intro > .head, .app.intro > .palette, .app.intro > .stage, .app.intro > .side > .card, .app.intro > .timeline {
  animation: rise-in .7s cubic-bezier(.2, .8, .2, 1) both;
}
.app.intro > .head { animation-delay: .05s; }
.app.intro > .palette { animation-delay: .25s; }
.app.intro > .stage { animation: stage-on .9s cubic-bezier(.2, .8, .2, 1) .1s both; }
.app.intro > .side > .card:nth-child(1) { animation-delay: .35s; }
.app.intro > .side > .card:nth-child(2) { animation-delay: .43s; }
.app.intro > .side > .card:nth-child(3) { animation-delay: .51s; }
.app.intro > .side > .card:nth-child(4) { animation-delay: .59s; }
.app.intro > .timeline { animation-delay: .6s; }
.app.intro .cause { animation: rise-in .5s cubic-bezier(.2, .8, .2, 1) both; }
.app.intro .cause:nth-of-type(1) { animation-delay: .35s; } .app.intro .cause:nth-of-type(2) { animation-delay: .42s; }
.app.intro .cause:nth-of-type(3) { animation-delay: .49s; } .app.intro .cause:nth-of-type(4) { animation-delay: .56s; }
@keyframes rise-in { from { opacity: 0; transform: translateY(10px); } }
@keyframes stage-on {
  0% { opacity: 0; clip-path: inset(49% 0 49% 0 round var(--twin-radius)); }
  45% { opacity: 1; clip-path: inset(49% 0 49% 0 round var(--twin-radius)); }
  100% { clip-path: inset(0 0 0 0 round var(--twin-radius)); }
}

/* Logo : un reflet passe lentement, comme sur un instrument. */
.mark { position: relative; overflow: hidden; }
.mark::after {
  content: ""; position: absolute; inset: -40%;
  background: linear-gradient(115deg, transparent 40%, rgb(255 255 255 / .45) 50%, transparent 60%);
  transform: translateX(-70%); animation: sheen 7s ease-in-out 2s infinite;
}
@keyframes sheen { 0%, 80% { transform: translateX(-70%); } 100% { transform: translateX(70%); } }

/* Boutons : légère élévation, reflet au survol, onde au clic. */
.btn, .primary, .ghost, .cause, .speed button, .vswitch button {
  position: relative; overflow: hidden; isolation: isolate;
  transition: transform .18s cubic-bezier(.2, .8, .2, 1), border-color .18s, background-color .18s, box-shadow .25s, color .18s, filter .18s;
}
.btn:hover:not(:disabled), .primary:hover, .ghost:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px -8px color-mix(in srgb, var(--twin-accent) 70%, transparent);
}
.btn:active:not(:disabled), .primary:active, .ghost:active, .cause:active, .speed button:active, .vswitch button:active { transform: translateY(0) scale(.97); }
.primary::before, .btn::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, var(--twin-ink) 14%, transparent) 50%, transparent 65%);
  transform: translateX(-100%); transition: transform .6s ease;
}
.primary:hover::before, .btn:hover:not(:disabled)::before { transform: translateX(100%); }
.btn:disabled { opacity: .55; cursor: default; }
.ripple {
  position: absolute; border-radius: 50%; pointer-events: none; z-index: 0;
  background: radial-gradient(circle, color-mix(in srgb, currentColor 35%, transparent) 0 30%, transparent 62%);
  transform: scale(0); animation: ripple .6s ease-out forwards;
}
@keyframes ripple { to { transform: scale(1); opacity: 0; } }
.decision .primary { animation: call 2.4s ease-in-out .6s infinite; }
@keyframes call {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--twin-accent) 55%, transparent); }
  50% { box-shadow: 0 0 0 7px transparent; }
}

/* Pastilles de perturbation : l'icône s'anime, la pastille active vibre de son énergie. */
.cause .ic { transition: transform .35s cubic-bezier(.3, 1.6, .5, 1), background-color .2s, color .2s, box-shadow .3s; }
.cause:hover .ic { transform: scale(1.1) rotate(-6deg); }
.cause[aria-pressed="true"] .ic {
  background: var(--twin-accent); color: var(--twin-accent-ink);
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--twin-accent) 60%, transparent); animation: live 1.8s ease-out infinite;
}
@keyframes live { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--twin-accent) 55%, transparent); } 100% { box-shadow: 0 0 0 10px transparent; } }
.orb {
  position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; width: 30px; height: 30px; border-radius: 50%;
  display: grid; place-items: center; color: var(--twin-accent-ink); background: var(--twin-accent);
  box-shadow: 0 0 18px 4px color-mix(in srgb, var(--twin-accent) 65%, transparent), 0 0 46px 10px color-mix(in srgb, var(--twin-accent) 25%, transparent);
}

/* Scène : la bordure et la lumière ambiante prennent la couleur de l'état, en douceur. */
.stage { --lvl: var(--twin-ok); transition: box-shadow .8s ease, border-color .8s ease; }
.stage[data-level="incident"] { --lvl: var(--twin-warn); border-color: color-mix(in srgb, var(--twin-warn) 45%, var(--twin-line)); }
.stage[data-level="critical"] {
  --lvl: var(--twin-crit); border-color: color-mix(in srgb, var(--twin-crit) 60%, var(--twin-line));
  animation: crit-breath 1.6s ease-in-out infinite;
}
@keyframes crit-breath {
  50% { box-shadow: inset 0 0 60px -20px color-mix(in srgb, var(--twin-crit) 45%, transparent); }
}
.stage::before {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 0; opacity: 0;
  background: radial-gradient(ellipse 70% 60% at 50% 60%, color-mix(in srgb, var(--lvl) 16%, transparent), transparent 70%);
  transition: opacity .8s;
}
.stage[data-level="incident"]::before, .stage[data-level="critical"]::before { opacity: 1; }
.stage.impact .view { animation: impact .5s ease-out; }
@keyframes impact { 0% { filter: brightness(1.35); } 100% { filter: none; } }
.stage.recover::after, .stage.alarm::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2; border-radius: inherit;
}
.stage.recover::after {
  background: radial-gradient(circle at 50% 62%, transparent 0, color-mix(in srgb, var(--twin-ok) 30%, transparent) 10%, transparent 22%) 50% 62% / 0 0 no-repeat;
  animation: heal 1.4s cubic-bezier(.2, .7, .2, 1) forwards;
}
@keyframes heal { 0% { background-size: 0% 0%; opacity: 1; } 100% { background-size: 900% 900%; opacity: 0; } }
.stage.alarm::after { box-shadow: inset 0 0 0 2px var(--lvl); animation: alarm .9s ease-out forwards; }
@keyframes alarm { 0% { opacity: 1; } 100% { opacity: 0; } }
/* Moment de bascule : un voile de « temps ralenti » balaie la scène. */
.stage.slow .view::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2;
  background: repeating-linear-gradient(0deg, transparent 0 3px, color-mix(in srgb, var(--twin-accent) 6%, transparent) 3px 4px);
  animation: slowmo 3s linear infinite; mix-blend-mode: screen;
}
@keyframes slowmo { from { background-position: 0 0; } to { background-position: 0 120px; } }
.app:has(.stage.slow) .clock b { color: var(--twin-warn); }

/* Bascule 2D / 3D : l'ancienne vue se dissout, la nouvelle se matérialise par balayage. */
.view.swapping > .view-leave {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  animation: view-out .6s cubic-bezier(.4, 0, .6, 1) forwards;
}
.view > .view-enter { animation: view-in .65s cubic-bezier(.2, .8, .2, 1) both; }
@keyframes view-out { to { opacity: 0; transform: scale(.94); filter: blur(10px); } }
@keyframes view-in {
  from { opacity: 0; transform: scale(1.04); filter: blur(8px) brightness(1.6); clip-path: inset(0 0 100% 0); }
  to { clip-path: inset(0 0 0 0); }
}
.view.loading::before {
  content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; z-index: 3;
  background: linear-gradient(90deg, transparent, var(--twin-accent), transparent);
  animation: loadbar 1s linear infinite;
}
@keyframes loadbar { from { transform: translateX(-100%); } to { transform: translateX(100%); } }

/* Vue 3D : étiquettes qui apparaissent après la mise sous tension, parasites en cas de panne capteur. */
.v3d .v3d-overlay, .v3d .v3d-lines { transition: opacity .6s ease .1s; }
.v3d.booting .v3d-overlay, .v3d.booting .v3d-lines { opacity: 0; }
.v3d.glitching canvas {
  animation: glitch-shift .16s steps(2, jump-none) infinite;
  filter: drop-shadow(3px 0 0 color-mix(in srgb, var(--twin-crit) 70%, transparent)) drop-shadow(-3px 0 0 color-mix(in srgb, var(--twin-future-a) 70%, transparent));
}
@keyframes glitch-shift {
  0% { transform: translate(-3px, 0); clip-path: inset(12% 0 58% 0); }
  50% { transform: translate(4px, 1px); clip-path: inset(46% 0 22% 0); }
  100% { transform: none; clip-path: none; }
}
.tag3d { transition: border-color .4s, box-shadow .4s; }
.tag3d.warn { box-shadow: 0 0 18px -6px var(--twin-warn); }
.tag3d.crit { box-shadow: 0 0 22px -4px var(--twin-crit); }
.tag3d.glitch b, .tag.glitch .val { animation: glitch-text .5s steps(3, jump-none) infinite; }
@keyframes glitch-text {
  0% { text-shadow: 2px 0 var(--twin-crit), -2px 0 var(--twin-future-a); transform: translateX(0); }
  33% { text-shadow: -2px 0 var(--twin-crit), 2px 0 var(--twin-future-a); transform: translateX(1px); opacity: .7; }
  66% { text-shadow: none; transform: translateX(-1px); }
}
.tag3d.glitch b { display: inline-block; }
.v3d-lines path { transition: stroke .4s; }
.v3d-lines path.glitch { stroke: var(--twin-warn); stroke-dasharray: 2 5; animation: dash 0.4s linear infinite; }
@keyframes dash { to { stroke-dashoffset: -14; } }

/* Vue 2D : mise sous tension, lévitation, réactions physiques (variables --heat, --surge, --wet, --cool). */
.scene { --heat: 0; --surge: 0; --wet: 0; --cool: 0; }
.scene .device { animation: float2d 6s ease-in-out infinite; }
.scene .shadow2d { fill: currentColor; opacity: .14; transform-box: fill-box; transform-origin: center; animation: shadow2d 6s ease-in-out infinite; }
@keyframes float2d { 50% { transform: translateY(-5px); } }
@keyframes shadow2d { 50% { transform: scaleX(.9); opacity: .09; } }
.scene.boot .device-inner { animation: materialize 1.4s cubic-bezier(.4, 0, .2, 1) .15s both; }
.scene.boot .scan2d { animation: scan2d 1.4s cubic-bezier(.4, 0, .2, 1) .15s both; }
.scan2d { fill: var(--twin-accent); opacity: 0; filter: drop-shadow(0 0 6px var(--twin-accent)); }
@keyframes materialize { from { clip-path: inset(79% 0 0 0) view-box; } to { clip-path: inset(0 0 0 0) view-box; } }
@keyframes scan2d { 0% { transform: translateY(0); opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(-300px); opacity: 0; } }
.scene .body { transition: fill 1.6s ease, filter .6s; filter: drop-shadow(0 0 calc(var(--heat) * 16px) color-mix(in srgb, var(--twin-crit) calc(var(--heat) * 90%), transparent)); }
.scene .heatfx { opacity: var(--heat); }
.scene .hw { fill: none; stroke: var(--twin-crit); stroke-width: 2.5; stroke-linecap: round; opacity: 0; animation: rise 1.8s ease-in infinite; }
.scene .sheen { opacity: calc(var(--wet) * .35); }
.scene .puddle { fill: var(--twin-future-a); opacity: calc(var(--wet) * .3); transform-box: fill-box; transform-origin: center; transform: scale(calc(.5 + var(--wet) * .5)); }
.scene .rain { opacity: var(--wet); }
.scene .drop { stroke: var(--twin-future-a); stroke-width: 2; stroke-linecap: round; animation: rain 1.1s linear infinite; }
@keyframes rain { 0% { transform: translateY(40px); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateY(320px); opacity: .2; } }
.scene .current { fill: var(--twin-accent); opacity: calc(var(--surge) * .9); filter: drop-shadow(0 0 4px var(--twin-accent)); animation: current 0.9s linear infinite; }
@keyframes current { to { transform: translateY(-215px); } }
.scene .arcs path { fill: none; stroke: color-mix(in srgb, var(--twin-accent) 55%, white); stroke-width: 2; stroke-linejoin: bevel; opacity: 0; filter: drop-shadow(0 0 4px var(--twin-accent)); }
.scene .arcs path.on { opacity: 1; }
.scene .airflow { opacity: var(--cool); }
.scene .air { fill: none; stroke: var(--twin-future-a); stroke-width: 1.6; stroke-linecap: round; stroke-dasharray: 46 380; animation: air 1.8s linear infinite; }
@keyframes air { from { stroke-dashoffset: 426; } to { stroke-dashoffset: 0; } }
.scene.off .body { fill: color-mix(in srgb, var(--twin-surface-2) 55%, black); }
.scene.off .plate, .scene.off .devname, .scene.off .emitters, .scene.off .leader { opacity: .45; transition: opacity 1.6s; }
.scene .plate, .scene .devname, .scene .emitters, .scene .leader { transition: opacity 1.6s; }
.scene.glitching .device-inner {
  transform: translateX(4px); filter: drop-shadow(-3px 0 var(--twin-crit)) drop-shadow(3px 0 var(--twin-future-a));
}
.scene.glitching .leader { stroke-dasharray: 2 5; }
.scene.slowmo .device, .scene.slowmo .shadow2d, .scene.slowmo .fx, .scene.slowmo .drop, .scene.slowmo .air, .scene.slowmo .current { animation-duration: 18s, 18s; }
.scene .port-halo { fill: var(--twin-ok); opacity: .12; filter: blur(3px); animation: breathe 3.2s ease-in-out infinite; }
.scene .port { transition: stroke .4s; }
.scene .port.read { animation: read .7s ease-out; }
@keyframes read { from { filter: drop-shadow(0 0 6px var(--twin-accent)); stroke: var(--twin-accent); } }
.scene .ant-tip { fill: var(--twin-muted); }
.scene .ant-tip.tx { animation: tx .6s ease-out; }
@keyframes tx { from { fill: var(--twin-accent); filter: drop-shadow(0 0 6px var(--twin-accent)); } }
.scene .ant-tip.tx.lost { animation-name: txlost; }
@keyframes txlost { from { fill: var(--twin-crit); } }
.pulse.echo { stroke-width: 1.2; opacity: .5; }
.scene .wave { fill: none; stroke-width: 2; transform-box: fill-box; transform-origin: center; animation: wave2d 1.3s cubic-bezier(.2, .7, .2, 1) both; }
.scene .wave-ok { stroke: var(--twin-ok); } .scene .wave-warn { stroke: var(--twin-warn); } .scene .wave-crit { stroke: var(--twin-crit); }
@keyframes wave2d { from { transform: scale(.4); opacity: .9; } to { transform: scale(4); opacity: 0; } }
.scene .emitter { transform-box: view-box; }
.scene .emitter.flash { animation: land .55s cubic-bezier(.3, 1.6, .5, 1); }
@keyframes land { from { transform: scale(.2); opacity: 0; } }
.scene .landing { fill: none; stroke: var(--twin-accent); stroke-width: 2; opacity: 0; transform-box: fill-box; transform-origin: center; }
.scene .emitter.flash .landing { animation: wave2d .8s ease-out; }
.scene .device.flash { animation: float2d 6s ease-in-out infinite, healglow 1.2s ease-out; }
@keyframes healglow { from { filter: drop-shadow(0 0 14px var(--twin-ok)); } }

/* Panneau latéral : alertes et journal glissent en place, les chiffres indiquent leur tendance. */
.alert.fresh { animation: slide-in .45s cubic-bezier(.2, .8, .2, 1) both; }
.alert.fresh.lvl-critical { animation: slide-in .45s cubic-bezier(.2, .8, .2, 1) both, shake .4s ease .45s; }
@keyframes slide-in { from { opacity: 0; transform: translateX(14px); } }
@keyframes shake { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
.log li.fresh { animation: log-in .5s ease-out both; }
@keyframes log-in { from { opacity: .35; transform: translateY(-6px); background: color-mix(in srgb, var(--twin-accent) 18%, transparent); } }
.meas .v { transition: color .4s; }
.meas .v[data-trend="up"] { color: var(--twin-warn); }
.meas .v[data-trend="down"] { color: var(--twin-future-a); }
.meas .v[data-trend]::after { font-size: 9px; margin-left: 4px; vertical-align: 2px; }
.meas .v[data-trend="up"]::after { content: "▲"; }
.meas .v[data-trend="down"]::after { content: "▼"; }
.pill { transition: color .5s, background-color .5s, border-color .5s; }
.pill.pop { animation: pop .5s cubic-bezier(.3, 1.6, .5, 1); }
@keyframes pop { 0% { transform: scale(.85); } 100% { transform: none; } }
.pill.lvl-critical { animation: pop .5s cubic-bezier(.3, 1.6, .5, 1), glowpill 1.4s ease-in-out .5s infinite; }
@keyframes glowpill { 50% { box-shadow: 0 0 14px -2px var(--twin-crit); } }
.action .state { animation: breathe 1.6s ease-in-out infinite; }

/* ---------- Responsive ---------- */
@container (max-width: 1100px) {
  .head { flex-wrap: wrap; }
  .brand { flex-basis: 100% !important; }
}
@container (max-width: 920px) {
  .app { grid-template-columns: minmax(0, 1fr); grid-template-areas: "head" "stage" "pal" "side" "time"; }
  .palette { flex-direction: row; flex-wrap: wrap; }
  .palette h3 { width: 100%; }
  .cause { flex: 1 1 90px; }
  .futures, .fork-actions { grid-template-columns: minmax(0, 1fr); }
  .compare { grid-template-columns: 1fr; }
  .compare .vs { text-align: center; }
  .brand p { white-space: normal; }
}
@container (max-width: 520px) {
  .app { padding: 8px; gap: 10px; }
  .clock { display: none; }
  .guide { margin: 8px 8px 0; }
  .decision { width: auto; align-self: stretch; margin: 0 8px 8px; padding: 12px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .fx { opacity: .7; }
  .ripple, .orb, .scan2d, .scene .rain, .scene .current, .scene .hw { display: none; }
  .scene .airflow { opacity: calc(var(--cool) * .6); }
  .scene .airflow .air { display: inline; stroke-dasharray: none; }
}
`
), lt = "et-si.view", Xt = [1, 10, 60], G = "et-si.guide", Gt = 200;
function N(a, i) {
  try {
    if (i === void 0) return localStorage.getItem(a);
    localStorage.setItem(a, i);
  } catch {
  }
  return null;
}
class Ut extends HTMLElement {
  constructor() {
    super();
    g(this, "_pack", bt);
    g(this, "rt");
    g(this, "scene");
    g(this, "viewMode", "2d");
    g(this, "viewToken", 0);
    g(this, "root");
    g(this, "raf", 0);
    g(this, "lastFrame", 0);
    g(this, "lastSlow", 0);
    g(this, "pal");
    g(this, "sig", {});
    g(this, "guideIdx", -1);
    g(this, "forkOpen", !1);
    g(this, "pausedBeforeFork", !1);
    g(this, "scrubbing", !1);
    g(this, "reduced", !1);
    g(this, "unsub", null);
    /** Valeurs affichées dans le panneau « Mesures » : elles glissent vers la dernière lecture. */
    g(this, "shownMeas", {});
    g(this, "lastFast", 0);
    g(this, "slowShown", !1);
    g(this, "alertIds", /* @__PURE__ */ new Set());
    this.root = this.attachShadow({ mode: "open" });
  }
  static get observedAttributes() {
    return ["seed"];
  }
  get pack() {
    return this._pack;
  }
  set pack(t) {
    this._pack = t, this.isConnected && this.mount();
  }
  connectedCallback() {
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, this.mount();
  }
  disconnectedCallback() {
    var t, e;
    cancelAnimationFrame(this.raf), (t = this.unsub) == null || t.call(this), (e = this.scene) == null || e.dispose();
  }
  attributeChangedCallback() {
    this.isConnected && this.mount();
  }
  // ---------------------------------------------------------------- API publique
  on(t) {
    return this.rt.on(t);
  }
  getContext() {
    return this.rt.getContext();
  }
  request(t, e) {
    if (t === "fork" && Array.isArray(e) && this.openFork(e[0], e[1]), t === "action" && typeof e == "string") {
      const r = this.root.querySelector(`[data-act="${CSS.escape(e)}"]`);
      r == null || r.focus(), r == null || r.classList.add("reco");
    }
  }
  highlight(t) {
    this.scene.highlight(t);
  }
  // ---------------------------------------------------------------- Montage
  mount() {
    var o, l;
    cancelAnimationFrame(this.raf), (o = this.unsub) == null || o.call(this), (l = this.scene) == null || l.dispose();
    const t = Number(this.getAttribute("seed"));
    if (this.rt = new Nt(this._pack, Number.isFinite(t) && this.hasAttribute("seed") ? t : void 0), this.scene = this.make2D(), this.viewMode = "2d", this.sig = {}, this.shownMeas = {}, this.alertIds = /* @__PURE__ */ new Set(), this.slowShown = !1, this.forkOpen = !1, this.render(), !this.reduced) {
      const p = this.$(".app");
      p.classList.add("intro"), setTimeout(() => p.classList.remove("intro"), 1800);
    }
    this.unsub = this.rt.on((p) => this.onEvent(p));
    const e = N(G);
    this.setGuide(e === "done" ? -1 : 0), (N(lt) ?? (!this.reduced && this.clientWidth >= 760 ? "3d" : "2d")) === "3d" ? this.setView("3d") : this.renderViewSwitch(), this.lastFrame = performance.now();
    const n = (p) => {
      this.rt.advance((p - this.lastFrame) / 1e3), this.lastFrame = p, this.renderFast(), p - this.lastSlow > Gt && (this.lastSlow = p, this.renderSlow()), this.raf = requestAnimationFrame(n);
    };
    this.raf = requestAnimationFrame(n);
  }
  $(t) {
    return this.root.querySelector(t);
  }
  render() {
    const t = this._pack, e = Object.entries(t.causes).map(
      ([s, n]) => `
        <button class="cause" data-cause="${s}" aria-pressed="false" title="${w(n.hint)}">
          <span class="ic">${S(n.icon, 20)}</span>${w(n.label)}
        </button>`
    ).join(""), r = Object.entries(t.sensors).map(
      ([s, n]) => `
        <div class="meas" data-meas="${s}">
          <span class="n">${w(n.label)}</span><span class="v">— ${w(n.unit)}</span>
          <canvas aria-hidden="true"></canvas>
        </div>`
    ).join("");
    this.root.innerHTML = `
      <style>${Vt}</style>
      <div class="app" part="app">
        <header class="head">
          <div class="brand">
            <div class="mark">${S("fork", 22)}</div>
            <div><h2>Et si ?</h2><p>${w(t.meta.objectName)} · ${w(t.meta.tagline)}</p></div>
          </div>
          <span class="pill lvl-normal" id="level" role="status" aria-label="État de l’objet"></span>
          <span class="sim-badge" title="Toutes les mesures affichées sont simulées : aucun matériel n’est connecté.">SIMULÉ</span>
          <span class="clock" id="clock" aria-label="Temps simulé"></span>
          <div class="speed" role="group" aria-label="Vitesse de la simulation">
            <button id="play"></button>
            ${Xt.map((s) => `<button data-speed="${s}" aria-pressed="false" aria-label="Vitesse fois ${s}">×${s}</button>`).join("")}
          </div>
          <button class="ghost" id="guideBtn">${S("question", 16)}Guide</button>
          <button class="ghost" id="resetBtn">${S("reset", 16)}Recommencer</button>
        </header>

        <section class="palette" aria-label="Perturbations à poser dans la scène">
          <h3>Perturber</h3>
          ${e}
        </section>

        <section class="stage" id="stage" aria-label="Scène du jumeau numérique">
          <div class="guide" id="guide" hidden></div>
          <div class="view" id="view">
            <div class="vswitch" role="group" aria-label="Représentation de l’objet">
              <button data-view="2d" aria-pressed="false">2D</button><button data-view="3d" aria-pressed="false">3D</button>
            </div>
          </div>
          <div class="decision" id="decision" role="dialog" aria-labelledby="dTitle" hidden></div>
        </section>

        <aside class="side">
          <div class="card"><h3>Situation</h3><div class="alerts" id="alerts"></div></div>
          <div class="card"><h3>Agir</h3><div class="actions" id="actions"></div></div>
          <div class="card">
            <h3>Mesures reçues par radio</h3>
            ${r}
            <details class="raw" id="rawBox"><summary>Dernier message radio (format MQTT)</summary><pre id="raw"></pre></details>
          </div>
          <div class="card"><h3>Journal</h3><ul class="log" id="log"></ul></div>
        </aside>

        <section class="timeline" aria-label="Frise du temps">
          <div class="top"><h3>Frise du temps</h3><span>Fais glisser pour revenir en arrière et rejouer une décision</span></div>
          <div class="track">
            <canvas aria-hidden="true"></canvas>
            <div class="cursor"><b></b></div>
            <input type="range" id="scrub" min="0" max="1" step="1" value="1" aria-label="Remonter le temps">
          </div>
        </section>

        <div class="fork" id="fork" role="dialog" aria-modal="true" aria-labelledby="fTitle" hidden></div>
        <div class="sr" aria-live="polite" id="live"></div>
        <div class="sr" aria-live="assertive" id="liveA"></div>
      </div>`, this.$("#view").prepend(this.scene.el), this.pal = nt(this), this.bindControls(), this.bindMicro(), this.renderSlow(), this.renderFast();
  }
  // ---------------------------------------------------------------- Vue 2D / 3D
  make2D() {
    return new Wt(this._pack, (t) => this.rt.input({ type: "removeCause", id: t }), this.reduced);
  }
  /** Remplace la vue avec une transition : l'ancienne se dissout, la nouvelle se matérialise. */
  swapView(t) {
    const e = this.$("#view"), r = this.scene;
    if (this.scene = t, e.prepend(t.el), this.slowShown = !1, this.reduced || !r) {
      r == null || r.dispose();
      return;
    }
    r.el.classList.add("view-leave"), t.el.classList.add("view-enter"), e.classList.add("swapping"), setTimeout(() => {
      r.dispose(), t.el.classList.remove("view-enter"), e.classList.remove("swapping");
    }, 650);
  }
  /** Bascule de représentation. La 3D (Three.js) n'est téléchargée qu'au premier passage en 3D. */
  async setView(t) {
    const e = ++this.viewToken, r = this.$("#view");
    if (t === this.viewMode && this.scene) {
      r.classList.remove("loading"), this.renderViewSwitch();
      return;
    }
    let s;
    if (t === "3d") {
      r.classList.add("loading");
      try {
        const { Scene3D: n } = await import("./scene3d-CmSFVpY2.js");
        if (e !== this.viewToken) return;
        s = new n(this._pack, (o) => this.rt.input({ type: "removeCause", id: o }), nt(this), this.reduced);
      } catch (n) {
        if (console.warn("[et-si] 3D indisponible, retour à la 2D", n), r.classList.remove("loading"), r.dataset.failed = "1", this.announce("La vue 3D n’est pas disponible sur cet appareil : affichage en 2D.", !1), this.viewMode === "2d") {
          this.renderViewSwitch();
          return;
        }
        t = "2d", s = this.make2D();
      }
      r.classList.remove("loading");
    } else
      s = this.make2D();
    this.swapView(s), this.viewMode = t, this.renderViewSwitch();
  }
  renderViewSwitch() {
    const t = this.$("#view");
    t.dataset.mode = this.viewMode, this.root.querySelectorAll("[data-view]").forEach((e) => {
      e.setAttribute("aria-pressed", String(e.dataset.view === this.viewMode)), e.dataset.view === "3d" && t.dataset.failed === "1" && (e.disabled = !0, e.title = "WebGL indisponible sur cet appareil");
    });
  }
  // ---------------------------------------------------------------- Contrôles
  bindControls() {
    this.$("#play").addEventListener("click", () => {
      this.forkOpen || (this.rt.paused = !this.rt.paused, this.renderControls());
    }), this.root.querySelectorAll("[data-speed]").forEach(
      (s) => s.addEventListener("click", () => {
        this.rt.speed = Number(s.dataset.speed), this.renderControls();
      })
    ), this.$("#resetBtn").addEventListener("click", () => {
      this.closeFork(!1), this.rt.reset(), this.scene.reset(), this.sig = {};
    }), this.$("#guideBtn").addEventListener("click", () => this.setGuide(0)), this.root.querySelectorAll("[data-view]").forEach(
      (s) => s.addEventListener("click", () => {
        const n = s.dataset.view;
        N(lt, n), this.setView(n);
      })
    ), this.root.querySelectorAll("[data-cause]").forEach((s) => this.bindChip(s));
    const t = this.$("#scrub"), e = this.$(".track .cursor"), r = () => {
      const s = Number(t.min), n = Number(t.max), o = Number(t.value);
      e.style.display = "block", e.style.left = `${(o - s) / Math.max(n - s, 1) * 100}%`, e.querySelector("b").textContent = O(o);
    };
    t.addEventListener("pointerdown", () => this.scrubbing = !0), t.addEventListener("focus", () => this.scrubbing = !0), t.addEventListener("input", r), t.addEventListener("change", () => {
      const s = Number(t.value);
      e.style.display = "none", this.scrubbing = !1, s < this.rt.state.t - 1 && this.rt.rewind(s);
    }), t.addEventListener("blur", () => {
      this.scrubbing = !1, e.style.display = "none";
    }), this.$("#alerts").addEventListener("click", (s) => this.onActionClick(s)), this.$("#actions").addEventListener("click", (s) => this.onActionClick(s)), this.$("#decision").addEventListener("click", (s) => this.onDecisionClick(s)), this.$("#fork").addEventListener("click", (s) => this.onForkClick(s)), this.$("#guide").addEventListener("click", (s) => {
      s.target.closest("[data-guide-skip]") && (N(G, "done"), this.setGuide(-1));
    }), this.root.addEventListener("keydown", (s) => {
      s.key === "Escape" && (this.forkOpen ? this.closeFork(!0) : this.rt.pendingDecision && this.rt.dismissDecision());
    });
  }
  /** Micro-interactions : onde lumineuse qui part du point de clic sur chaque bouton. */
  bindMicro() {
    this.reduced || this.root.addEventListener("pointerdown", (t) => {
      const e = t, r = e.target.closest("button, select");
      if (!r || r.disabled || r.tagName === "SELECT" || r.classList.contains("elab3d")) return;
      const s = r.getBoundingClientRect(), n = Math.hypot(s.width, s.height) * 2, o = document.createElement("span");
      o.className = "ripple", o.style.cssText = `width:${n}px;height:${n}px;left:${e.clientX - s.left - n / 2}px;top:${e.clientY - s.top - n / 2}px`, r.appendChild(o), setTimeout(() => o.remove(), 650);
    });
  }
  /** Injection : une perturbation s'envole de sa pastille et plonge dans la scène. */
  inject(t) {
    var m;
    if (this.reduced) return;
    const e = this.$(`[data-cause="${CSS.escape(t)}"] .ic`), r = this.$("#view");
    if (!e || !r) return;
    const s = this.$(".app").getBoundingClientRect(), n = e.getBoundingClientRect(), o = r.getBoundingClientRect(), l = n.left + n.width / 2 - s.left, p = n.top + n.height / 2 - s.top, c = o.left + o.width / 2 - s.left, d = o.top + o.height * 0.62 - s.top, f = document.createElement("div");
    f.className = "orb", f.innerHTML = S(((m = this._pack.causes[t]) == null ? void 0 : m.icon) ?? "bolt", 16), this.$(".app").appendChild(f);
    const u = (l + c) / 2, h = Math.min(p, d) - 70, b = [];
    for (let M = 0; M <= 12; M++) {
      const x = M / 12, y = (1 - x) ** 2 * l + 2 * (1 - x) * x * u + x * x * c, L = (1 - x) ** 2 * p + 2 * (1 - x) * x * h + x * x * d, T = x < 0.85 ? 1 + 0.25 * Math.sin(x * Math.PI) : 1.2 - (x - 0.85) * 7;
      b.push({ transform: `translate(${y}px, ${L}px) translate(-50%, -50%) scale(${Math.max(0.1, T)})`, opacity: x > 0.9 ? 0 : 1 });
    }
    f.animate(b, { duration: 620, easing: "cubic-bezier(.45,0,.25,1)" }).onfinish = () => {
      f.remove();
      const M = this.$("#stage");
      M.classList.remove("impact"), M.offsetWidth, M.classList.add("impact");
    };
  }
  /** Perturbation : glisser-déposer dans la scène, ou simple clic / Entrée (alternative accessible). */
  bindChip(t) {
    const e = t.dataset.cause;
    let r = null, s = null, n = !1;
    const o = this.$("#stage"), l = (c, d) => {
      const f = o.getBoundingClientRect();
      return c >= f.left && c <= f.right && d >= f.top && d <= f.bottom;
    };
    t.addEventListener("pointerdown", (c) => {
      r = { x: c.clientX, y: c.clientY }, n = !1, t.setPointerCapture(c.pointerId);
    }), t.addEventListener("pointermove", (c) => {
      r && (!n && Math.hypot(c.clientX - r.x, c.clientY - r.y) > 6 && (n = !0, s = document.createElement("div"), s.className = "drag-ghost", s.innerHTML = `${S(this._pack.causes[e].icon, 16)}${w(this._pack.causes[e].label)}`, this.$(".app").appendChild(s)), s && (s.style.left = `${c.clientX}px`, s.style.top = `${c.clientY}px`, o.classList.toggle("drop", l(c.clientX, c.clientY))));
    });
    const p = (c, d) => {
      n && !d && l(c.clientX, c.clientY) && this.toggleCause(e, !0), s == null || s.remove(), s = null, o.classList.remove("drop"), r = null;
    };
    t.addEventListener("pointerup", (c) => p(c, !1)), t.addEventListener("pointercancel", (c) => p(c, !0)), t.addEventListener("click", () => {
      if (n) {
        n = !1;
        return;
      }
      this.toggleCause(e);
    });
  }
  toggleCause(t, e = !1) {
    const r = this._pack.causes[t];
    r && (!r.fault && !e && this.rt.state.causes.includes(t) ? this.rt.input({ type: "removeCause", id: t }) : this.rt.input({ type: "addCause", id: t }));
  }
  onActionClick(t) {
    const e = t.target.closest("button");
    e && (e.dataset.act && this.rt.input({ type: "action", id: e.dataset.act }), e.dataset.cancel && this.rt.input({ type: "cancelAction", id: e.dataset.cancel }));
  }
  // ---------------------------------------------------------------- Événements du jumeau
  onEvent(t) {
    switch (this.dispatchEvent(new CustomEvent("twin-event", { detail: t, bubbles: !0, composed: !0 })), t.type) {
      case "telemetry":
        this.scene.pulse(!1, this.reduced);
        break;
      case "packet.lost":
        this.scene.pulse(!0, this.reduced);
        break;
      case "alert.raised":
        this.announce(`${t.level === "critical" ? "Critique" : "Incident"} : ${t.title}. ${t.message}`, t.level === "critical");
        break;
      case "cause.added":
        this.inject(t.id);
        break;
      case "state.changed": {
        if (this.reduced) break;
        const e = this.$("#stage");
        e.classList.remove("recover", "alarm"), e.offsetWidth, e.classList.add(t.to === "normal" ? "recover" : "alarm");
        break;
      }
      case "decision.requested":
        this.sig.decision = "", this.announce(`Décision à prendre : ${t.title}. Le temps ralentit.`, !1);
        break;
      case "rewound":
        this.$("#decision").hidden = !0, this.scene.reset(), this.sig = {};
        break;
    }
    if (this.guideIdx >= 0) {
      const e = this._pack.guide[this.guideIdx];
      e && e.until === t.type && this.setGuide(this.guideIdx + 1);
    }
  }
  announce(t, e) {
    const r = this.$(e ? "#liveA" : "#live");
    r.textContent = "", requestAnimationFrame(() => r.textContent = t);
  }
  setGuide(t) {
    const e = this.$("#guide"), r = this._pack.guide;
    if (t < 0 || t >= r.length) {
      this.guideIdx = -1, e.hidden = !0, t >= r.length && N(G, "done");
      return;
    }
    this.guideIdx = t;
    const s = r[t].until === "manual";
    e.hidden = !1, e.innerHTML = `<b>${t + 1}/${r.length}</b><span>${w(r[t].text)}</span><button data-guide-skip>${s ? "Terminer" : "Passer le guide"}</button>`;
  }
  // ---------------------------------------------------------------- Rendu
  sensorLevels() {
    var e, r;
    const t = {};
    for (const s of Object.keys(this._pack.sensors)) t[s] = null;
    for (const s of this._pack.rules)
      if ((e = this.rt.state.alerts[s.id]) != null && e.active)
        for (const n of [s.when.sensor, (r = s.also) == null ? void 0 : r.sensor])
          n && (!t[n] || q[s.level] > q[t[n]]) && (t[n] = s.level);
    return t;
  }
  renderFast() {
    var n, o, l;
    const t = this.rt.state, e = performance.now(), r = Math.min((e - (this.lastFast || e)) / 1e3, 0.1);
    this.lastFast = e, this.$("#clock").innerHTML = `<b>${O(t.t)}</b>`;
    const s = this.$("#stage");
    s.classList.toggle("slow", this.rt.slowMo), s.dataset.level = t.level, this.slowShown !== this.rt.slowMo && (this.slowShown = this.rt.slowMo, (o = (n = this.scene).setSlow) == null || o.call(n, this.rt.slowMo)), this.scene.update(t, this.sensorLevels());
    for (const [p, c] of Object.entries(this._pack.sensors)) {
      const d = (l = t.lastMsg) == null ? void 0 : l.readings[p], f = this.$(`[data-meas="${p}"] .v`);
      if (!f) continue;
      if (d === void 0) {
        this.shownMeas[p] = null, f.textContent = `— ${c.unit}`;
        continue;
      }
      const u = this.shownMeas[p];
      let h = u == null || this.reduced ? d : u + (d - u) * (1 - Math.exp(-r * 7));
      Math.abs(h - d) < 0.5 * 10 ** -c.decimals && (h = d), u != null && Math.abs(d - u) >= 10 ** -c.decimals && f.dataset.trend !== (d > u ? "up" : "down") && (f.dataset.trend = d > u ? "up" : "down"), h === d && delete f.dataset.trend, this.shownMeas[p] = h, f.textContent = `${P(h, c.decimals)} ${c.unit}`;
    }
  }
  renderSlow() {
    this.renderControls(), this.renderLevel(), this.renderAlerts(), this.renderActions(), this.renderMeasures(), this.renderLog(), this.renderTimeline(), this.renderDecision(), this.renderChips();
  }
  changed(t, e) {
    return this.sig[t] === e ? !1 : (this.sig[t] = e, !0);
  }
  renderControls() {
    const t = this.$("#play"), e = this.rt.paused;
    t.innerHTML = S(e ? "play" : "pause", 16), t.setAttribute("aria-label", e ? "Reprendre" : "Pause"), this.root.querySelectorAll("[data-speed]").forEach(
      (r) => r.setAttribute("aria-pressed", String(Number(r.dataset.speed) === this.rt.speed))
    );
  }
  renderLevel() {
    const t = this.rt.state.level;
    if (!this.changed("level", t)) return;
    const e = this.$("#level");
    e.className = `pill lvl-${t}${this.reduced || !this.sig.levelSeen ? "" : " pop"}`, e.innerHTML = `${S(W[t], 16)}${V[t]}`, this.sig.levelSeen = "1";
  }
  renderChips() {
    const t = this.rt.state.causes;
    this.changed("chips", t.join()) && this.root.querySelectorAll("[data-cause]").forEach((e) => {
      const r = t.includes(e.dataset.cause);
      e.setAttribute("aria-pressed", String(r));
    });
  }
  renderAlerts() {
    const t = this.rt.getContext(), e = new Set(t.actions), r = (p) => {
      var c;
      return p.startsWith("suspect:") ? "incident" : ((c = this._pack.rules.find((d) => d.id === p)) == null ? void 0 : c.level) ?? "incident";
    }, s = t.alerts.map((p) => ({ ...p, level: r(p.id) })).sort((p, c) => q[c.level] - q[p.level]), n = s.map((p) => p.id).join() + "|" + [...e].join();
    if (!this.changed("alerts", n)) return;
    const o = this.$("#alerts");
    if (!s.length) {
      o.innerHTML = `<div class="calm">${S("check", 18)}Tout est normal. Perturbe l’environnement pour voir l’objet réagir.</div>`;
      return;
    }
    const l = this.alertIds;
    this.alertIds = new Set(s.map((p) => p.id)), o.innerHTML = s.map((p) => {
      const c = p.recommend.find((d) => !e.has(d));
      return `<div class="alert lvl-${p.level}${l.has(p.id) ? "" : " fresh"}">
          ${S(W[p.level], 18, V[p.level])}
          <div><div class="t">${w(p.title)}</div><div class="m">${w(p.message)}</div></div>
          ${c ? `<div class="act"><button class="btn reco" data-act="${w(c)}">Conseillé : ${w(C(this._pack, c))}</button></div>` : ""}
        </div>`;
    }).join("");
  }
  renderActions() {
    const t = this.rt.state, e = t.applied.join() + "|" + t.pending.map((r) => r.action).join();
    this.changed("actions", e) && (this.$("#actions").innerHTML = Object.entries(this._pack.actions).map(([r, s]) => {
      const n = t.applied.includes(r), o = t.pending.some((p) => p.action === r), l = n ? "en cours" : o ? "démarrage…" : "";
      return `<div class="action">
          <button class="btn" data-act="${r}" title="${w(s.hint)}" ${n || o ? "disabled" : ""}>${w(s.label)}</button>
          ${l ? `<span class="state">${l}</span><button class="ghost" data-cancel="${r}">Arrêter</button>` : ""}
        </div>`;
    }).join(""));
  }
  renderMeasures() {
    const t = this.rt.state, e = this.reduced ? null : 0.5 + 0.5 * Math.sin(performance.now() / 380);
    for (const s of Object.keys(this._pack.sensors)) {
      const n = this.$(`[data-meas="${s}"]`), o = t.sensors[s].suspect ? this.pal.warn : this.pal.accent;
      Pt(n.querySelector("canvas"), this.rt.series[s], t.t, 600, o, this.pal, e);
    }
    this.$("#rawBox").open && (this.$("#raw").textContent = t.lastMsg ? JSON.stringify(t.lastMsg, null, 2) : "Aucun message reçu pour l’instant.");
  }
  renderLog() {
    var n;
    const t = this.rt.log, e = t.length ? t[t.length - 1].t : -1, r = Number(((n = this.sig.log) == null ? void 0 : n.split("|")[0]) ?? t.length);
    if (!this.changed("log", `${t.length}|${e}`)) return;
    const s = Math.max(0, Math.min(t.length - r, 40));
    this.$("#log").innerHTML = t.slice(-40).reverse().map((o, l) => `<li${l < s ? ' class="fresh"' : ""}><time>${O(o.t).slice(2)}</time><span class="k-${o.kind}${o.level ? ` l-${o.level}` : ""}">${w(o.text)}</span></li>`).join("");
  }
  renderTimeline() {
    const t = this.rt.state, e = this.rt.earliestT, r = Math.max(t.t, e + 60), s = this.$("#scrub");
    this.scrubbing || (s.min = String(Math.floor(e)), s.max = String(Math.ceil(r)), s.value = String(Math.floor(t.t)), s.setAttribute("aria-valuetext", O(t.t)));
    const n = this.rt.log.map((o) => ({ t: o.t, kind: o.kind }));
    Rt(this.$(".track canvas"), this.rt.levelTrack, n, e, r, this.pal);
  }
  // ---------------------------------------------------------------- Moment de bascule
  renderDecision() {
    var c;
    const t = this.rt.pendingDecision, e = this.$("#decision");
    if (!t || this.forkOpen) {
      e.hidden || (e.hidden = !0), t || (this.sig.decision = "");
      return;
    }
    if (!this.changed("decision", t.alertId) && !e.hidden) return;
    const r = this._pack, s = t.options, n = t.recommended, o = s.includes("wait") && n !== "wait" ? "wait" : s.find((d) => d !== n) ?? n, l = (d, f) => `<select id="${d}" class="${d === "optA" ? "a" : "b"}" aria-label="${d === "optA" ? "Décision du futur A" : "Décision du futur B"}">${s.map((u) => `<option value="${w(u)}" ${u === f ? "selected" : ""}>${w(C(r, u))}</option>`).join("")}</select>`;
    e.innerHTML = `
      <div class="eyebrow">Moment de bascule · le temps ralentit</div>
      <h4 id="dTitle">${w(t.title)}</h4>
      <p>${w(t.message)}</p>
      <div class="advice">Conseil de l’objet : <b>${w(C(r, n))}</b>. ${w(((c = D(r, n)) == null ? void 0 : c.hint) ?? "")}</div>
      <div class="compare">${l("optA", n)}<span class="vs">CONTRE</span>${l("optB", o)}</div>
      <button class="primary" data-compare>${S("fork", 18)}Et si… ? Comparer deux futurs</button>
      <div class="row" style="margin-top:10px">
        ${s.map((d) => `<button class="btn${d === n ? " reco" : ""}" data-choose="${w(d)}">${w(C(r, d))}</button>`).join("")}
        <button class="link" data-later>Plus tard</button>
      </div>`;
    const p = e.hidden;
    e.hidden = !1, p && (this.$("[data-compare]").focus({ preventScroll: !0 }), e.scrollIntoView({ block: "nearest", behavior: this.reduced ? "auto" : "smooth" }));
  }
  onDecisionClick(t) {
    const e = t.target.closest("button");
    e && (e.dataset.compare !== void 0 ? this.openFork(this.$("#optA").value, this.$("#optB").value) : e.dataset.choose ? this.rt.input({ type: "action", id: e.dataset.choose }) : e.dataset.later !== void 0 && this.rt.dismissDecision());
  }
  // ---------------------------------------------------------------- Futurs parallèles
  openFork(t, e) {
    if (this.forkOpen) return;
    this.forkOpen = !0, this.pausedBeforeFork = this.rt.paused, this.rt.paused = !0;
    const r = this.rt.compare(t, e);
    this.$("#decision").hidden = !0, this.renderFork(r);
  }
  renderFork(t) {
    const e = this._pack, r = this.$("#fork"), s = e.world[t.focus], n = e.rules.filter((v) => v.when.kind === "threshold" && e.sensors[v.when.sensor].measures === t.focus).map((v) => ({ v: (v.when.kind === "threshold" ? v.when.above ?? v.when.below : 0) ?? 0, level: v.level }));
    let o = 1 / 0, l = -1 / 0;
    for (const v of [...t.a.trace, ...t.b.trace])
      o = Math.min(o, v.v), l = Math.max(l, v.v);
    for (const v of n)
      v.v <= l * 1.35 + 1 && (l = Math.max(l, v.v));
    const p = Math.max((l - o) * 0.1, 1), c = {
      min: Math.max(Math.floor(o - p), s.min ?? -1 / 0),
      max: Math.min(Math.ceil(l + p), s.max ?? 1 / 0)
    }, d = (v, k) => {
      const $ = e.kpis.find((R) => R.id === v);
      return $.compute === "timeToCritical" ? k === null ? "jamais" : `après ${j(k)}` : k === null ? "—" : $.format === "duration" ? k < 0.5 ? "aucun" : j(k) : $.format === "percent" ? `${P(k, $.decimals ?? 0)} %` : `${P(k, $.decimals ?? 0)}${$.unit ? ` ${$.unit}` : ""}`;
    }, f = e.kpis.map((v, k) => {
      const $ = t.a.kpis[v.id], R = t.b.kpis[v.id], Q = qt(v, $, R), Z = (mt, tt) => `<td class="v${Q === tt ? " best" : ""}">${d(v.id, mt)}${Q === tt ? '<span class="sr"> (meilleur sur ce critère)</span>' : ""}</td>`;
      return `<tr class="reveal" style="animation-delay:${this.reduced ? 0 : 1.7 + k * 0.09}s"><th scope="row">${w(v.label)}</th>${Z($, "a")}${Z(R, "b")}</tr>`;
    }).join(""), u = C(e, t.a.action), h = C(e, t.b.action), b = (v) => `<span class="pill lvl-${v}">${S(W[v], 14)}${V[v]}</span>`, m = this.reduced ? "" : `<div class="split" aria-hidden="true">
          <svg viewBox="0 0 400 200" preserveAspectRatio="none">
            <path class="trunk" pathLength="1" vector-effect="non-scaling-stroke" d="M0 100 L170 100"/>
            <path class="br ba" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 45 400 45"/>
            <path class="br bb" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 155 400 155"/>
          </svg>
          <i class="node"></i>
          <b class="lbl la">A</b><b class="lbl lb">B</b>
        </div>`;
    r.innerHTML = `${m}
      <div class="fork-head">
        <div>
          <h3 id="fTitle" tabindex="-1">Et si… ? Deux futurs à partir de ${O(t.t0)}</h3>
          <p>${w(s.label)} sur les ${j(t.horizonS)} à venir. Le présent est en pause.</p>
        </div>
        <button class="ghost" data-fork-close>${S("close", 16)}Revenir</button>
      </div>
      <div class="futures">
        <div class="future fa">
          <div class="fh"><div><small>FUTUR A</small><h4>${w(u)}</h4></div>${b(t.a.finalLevel)}</div>
          <canvas id="cA" role="img" aria-label="Évolution de ${w(s.label)} si : ${w(u)}"></canvas>
        </div>
        <div class="future fb">
          <div class="fh"><div><small>FUTUR B</small><h4>${w(h)}</h4></div>${b(t.b.finalLevel)}</div>
          <canvas id="cB" role="img" aria-label="Évolution de ${w(s.label)} si : ${w(h)}"></canvas>
        </div>
      </div>
      <table class="kpis">
        <thead><tr><th scope="col">Bilan sur ${j(t.horizonS)}</th><th scope="col" class="ca">A · ${w(u)}</th><th scope="col" class="cb">B · ${w(h)}</th></tr></thead>
        <tbody>${f}</tbody>
      </table>
      <p class="fork-foot">Mêmes conditions de départ, même hasard : seule la décision change. ● = meilleur sur ce critère. Pas de verdict automatique : chaque option a un coût, à toi de trancher.</p>
      <div class="fork-actions">
        <button class="primary pa" data-apply="${w(t.a.action)}">Appliquer A : ${w(u)}</button>
        <button class="primary pb" data-apply="${w(t.b.action)}">Appliquer B : ${w(h)}</button>
      </div>`, r.hidden = !1, this.$("#fTitle").focus({ preventScroll: !0 });
    const M = this.$("#cA"), x = this.$("#cB"), y = (v) => {
      rt(M, t.a.trace, t.horizonS, c, n, s.unit, v, this.pal, j), rt(x, t.b.trace, t.horizonS, c, n, s.unit, v, this.pal, j);
    };
    if (this.reduced) {
      y(1);
      return;
    }
    y(0);
    const L = performance.now() + 750, T = (v) => {
      if (!this.forkOpen) return;
      const k = Math.min(1, Math.max(0, (v - L) / 1400));
      y(1 - (1 - k) ** 2), k < 1 && requestAnimationFrame(T);
    };
    requestAnimationFrame(T);
  }
  onForkClick(t) {
    const e = t.target.closest("button");
    e && (e.dataset.apply ? (this.closeFork(!1), this.rt.applyFuture(e.dataset.apply)) : e.dataset.forkClose !== void 0 && this.closeFork(!0));
  }
  closeFork(t) {
    var e;
    this.forkOpen && (this.forkOpen = !1, this.rt.paused = this.pausedBeforeFork, this.$("#fork").hidden = !0, this.sig.decision = "", t && (this.renderDecision(), (e = this.$("[data-compare]")) == null || e.focus({ preventScroll: !0 })));
  }
}
customElements.get("et-si-twin") || customElements.define("et-si-twin", Ut);
export {
  Ut as E,
  Nt as T,
  Ht as a,
  F as b,
  H as c,
  w as e,
  P as f,
  Bt as i,
  bt as n,
  Yt as r
};
