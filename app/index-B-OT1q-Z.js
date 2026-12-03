var xe = Object.defineProperty;
var ye = (i, s, e) => s in i ? xe(i, s, { enumerable: !0, configurable: !0, writable: !0, value: e }) : i[s] = e;
var b = (i, s, e) => ye(i, typeof s != "symbol" ? s + "" : s, e);
const D = { normal: 0, incident: 1, critical: 2 };
function se(i, s) {
  return (((i.sim.clockStartS ?? 0) + s) % 86400 + 86400) % 86400;
}
const ae = /* @__PURE__ */ new WeakMap();
function ke(i, s) {
  if (!i.length) return 0;
  let e = ae.get(i);
  if (!e) {
    const t = [...i].sort((r, o) => r[0] - o[0]), a = t[0], n = t[t.length - 1];
    e = [[n[0] - 86400, n[1]], ...t, [a[0] + 86400, a[1]]], ae.set(i, e);
  }
  for (let t = 1; t < e.length; t++) {
    const [a, n] = e[t];
    if (s <= a) {
      const [r, o] = e[t - 1];
      return a === r ? n : o + (n - o) * (s - r) / (a - r);
    }
  }
  return e[e.length - 1][1];
}
const S = 3600, $e = {
  meta: {
    objectName: "Gardien de vitrine",
    tagline: "Balise de conservation · salle 3, vitrine 07",
    pitch: "Il manque au musée un gardien qui voit ce que l’œil ne voit pas : la dose de lumière, la chaleur et l’air sec qui abîment lentement une pièce fragile. Le Gardien de vitrine les mesure en continu, alerte au bon moment et fait comparer deux décisions avant de choisir."
  },
  // Départ à 10 h 30, musée ouvert de 10 h à 18 h. ×10 par défaut : une heure de musée défile en 6 minutes.
  sim: { dt: 0.5, defaultSpeed: 10, slowMotion: 0.1, forkHorizonS: 3600, seed: 2026, clockStartS: 10.5 * S },
  world: {
    lux: {
      label: "Éclairement sur la pièce",
      unit: "lx",
      initial: 50,
      rest: 50,
      tau: 240,
      min: 0,
      max: 2e3,
      // Spots allumés de 9 h 45 à 18 h, à 50 lx, plus un peu de jour par la verrière en début d'après-midi.
      profile: [
        [0, 0],
        [9.6 * S, 0],
        [9.75 * S, 50],
        [11 * S, 51],
        [13.5 * S, 54],
        [16 * S, 51],
        [17.9 * S, 50],
        [18 * S, 0]
      ],
      // Passages nuageux : quelques lx de fluctuation lente, seulement quand la salle est éclairée.
      wander: { sigma: 2.2, tauS: 150, relative: !0 }
    },
    temp: {
      label: "Température dans la vitrine",
      unit: "°C",
      initial: 20.3,
      rest: 20.5,
      tau: 1800,
      min: -10,
      max: 60,
      // Chauffage la journée, chaleur des visiteurs l'après-midi.
      profile: [[0, 19.7], [7 * S, 19.5], [10 * S, 20.2], [15.5 * S, 21.2], [19 * S, 20.6], [23 * S, 19.9]],
      // Le soleil sur la vitrine la réchauffe (excès de lumière au-dessus de 50 lx).
      couplings: [{ from: "lux", k: 11e-6 }],
      wander: { sigma: 0.08, tauS: 900 }
    },
    hum: {
      label: "Humidité relative",
      unit: "%",
      initial: 50.4,
      rest: 50,
      tau: 1800,
      min: 0,
      max: 100,
      profile: [[0, 49.6], [10 * S, 50], [15 * S, 51.6], [19 * S, 50.8]],
      // Vitrine fermée : quand l'air se réchauffe, son humidité relative baisse (~ −2,5 % par °C).
      couplings: [{ from: "temp", k: -7e-4 }],
      wander: { sigma: 0.3, tauS: 1200 }
    },
    dose: {
      // Dose de lumière reçue depuis le matin (lx·h) : la grandeur qui compte vraiment pour le papier.
      label: "Dose de lumière du jour",
      unit: "lx·h",
      initial: 37,
      rest: 0,
      tau: 1e12,
      min: 0,
      couplings: [{ from: "lux", k: 1 / 3600, raw: !0 }],
      dailyReset: { atS: 6 * S, value: 0 }
    }
  },
  sensors: {
    lux: {
      measures: "lux",
      label: "Lumière",
      unit: "lx",
      decimals: 0,
      min: 0,
      noise: 1.2,
      lagS: 2,
      plausibleRatePerS: 3,
      calmDelta: 15,
      peers: ["temp", "hum"],
      pos: { x: 74, y: 30, side: "right" }
    },
    dose: {
      measures: "dose",
      label: "Dose du jour",
      unit: "lx·h",
      decimals: 0,
      min: 0,
      noise: 0,
      lagS: 1,
      plausibleRatePerS: 1e3,
      calmDelta: 10,
      pos: { x: 74, y: 70, side: "right" }
    },
    temp: {
      measures: "temp",
      label: "Température",
      unit: "°C",
      decimals: 1,
      noise: 0.04,
      lagS: 30,
      plausibleRatePerS: 0.05,
      calmDelta: 0.4,
      peers: ["hum"],
      pos: { x: 26, y: 34, side: "left" }
    },
    hum: {
      measures: "hum",
      label: "Humidité",
      unit: "%",
      decimals: 1,
      noise: 0.15,
      lagS: 60,
      plausibleRatePerS: 0.05,
      calmDelta: 1.2,
      peers: ["temp"],
      pos: { x: 26, y: 68, side: "left" }
    }
  },
  // Balise LoRa sur pile : une mesure par minute en temps normal, toutes les 5 s en critique.
  device: {
    id: "gardien-v07",
    batteryWh: 4.5,
    idleW: 25e-5,
    txCostJ: 0.06,
    txPeriodS: { normal: 60, incident: 15, critical: 5 },
    packetLoss: 0.03,
    rssi: { base: -102, noise: 3 }
  },
  causes: {
    sun: {
      label: "Rayon de soleil",
      icon: "sun",
      hint: "Le soleil tourne : un rayon passe par la verrière et glisse lentement vers la vitrine.",
      effects: [{ target: "lux", rate: 0.9 }]
    },
    crowd: {
      label: "Groupe scolaire",
      icon: "users",
      hint: "Trente élèves se pressent autour de la vitrine : leur respiration humidifie et réchauffe l’air.",
      effects: [{ target: "hum", rate: 8e-3 }, { target: "temp", rate: 4e-4 }]
    },
    fault: {
      label: "Panne du luxmètre",
      icon: "wrench",
      hint: "Le capteur de lumière se dérègle et ajoute 190 lx. Le Gardien comprendra-t-il que la pièce n’est pas vraiment éclairée ?",
      fault: { sensor: "lux", kind: "spike", amount: 190 }
    }
  },
  actions: {
    blind: {
      label: "Fermer le store de la verrière",
      hint: "Coupe le soleil pour toute la salle, mais le store motorisé met 3 minutes à descendre, et la salle passe dans la pénombre.",
      delayS: 180,
      effects: [{ kind: "removeCause", cause: "sun" }],
      costs: [{ key: "gloom", perS: 1 }]
    },
    cover: {
      label: "Fermer le volet de la vitrine",
      hint: "Immédiat : plus aucune lumière sur la pièce. Mais plus personne ne la voit.",
      effects: [
        { kind: "set", target: "lux", value: 0 },
        { kind: "rest", target: "lux", value: 0 },
        { kind: "rate", target: "lux", rate: -1 }
      ],
      costs: [{ key: "hidden", perS: 1 }]
    },
    dim: {
      label: "Baisser les spots à 20 lx",
      hint: "Immédiat, et la pièce reste visible, mais on la lit mal. N’arrête pas le soleil.",
      effects: [{ kind: "rest", target: "lux", value: 20 }],
      costs: [{ key: "gloom", perS: 1 }]
    },
    limit: {
      label: "Limiter l’accès à la salle",
      hint: "Le groupe sort et les entrées sont filtrées : l’air se stabilise, mais des visiteurs attendent dehors.",
      effects: [{ kind: "removeCause", cause: "crowd" }],
      costs: [{ key: "queue", perS: 1 }]
    }
  },
  costs: {
    hidden: { label: "Pièce cachée au public", unit: "s" },
    gloom: { label: "Visite dans la pénombre", unit: "s" },
    queue: { label: "Visiteurs en attente", unit: "s" }
  },
  rules: [
    {
      id: "lux-rise",
      level: "incident",
      when: { kind: "slope", sensor: "lux", perMin: 40, forS: 10 },
      title: "La lumière monte vite",
      message: "Plus de 40 lx par minute : un rayon de soleil approche de la pièce.",
      recommend: ["blind"]
    },
    {
      id: "lux-high",
      level: "incident",
      when: { kind: "threshold", sensor: "lux", above: 120, hysteresis: 10, forS: 30 },
      title: "Trop de lumière sur la pièce",
      message: "Plus de 120 lx sur un papier prévu pour 50 lx : la décoloration s’accélère.",
      recommend: ["blind"],
      decisions: ["blind", "cover", "dim", "wait"]
    },
    {
      id: "sun-direct",
      level: "critical",
      when: { kind: "threshold", sensor: "lux", above: 250, hysteresis: 15, forS: 20 },
      title: "Soleil direct sur la pièce",
      message: "Plus de 250 lx, cinq fois la limite : chaque minute laisse une trace irréversible. Sans réponse dans 3 min, le Gardien fermera lui-même le volet.",
      recommend: ["cover", "blind"],
      decisions: ["cover", "blind", "dim", "wait"],
      auto: { action: "cover", afterS: 180 }
    },
    {
      id: "dose-budget",
      level: "incident",
      when: { kind: "threshold", sensor: "dose", above: 500, hysteresis: 5, forS: 0 },
      title: "Budget lumière du jour dépassé",
      message: "La pièce a reçu plus de 500 lx·h aujourd’hui : au-delà, elle vieillit plus vite que prévu.",
      recommend: ["cover", "dim"]
    },
    {
      id: "warm",
      level: "incident",
      when: { kind: "threshold", sensor: "temp", above: 24, hysteresis: 0.5, forS: 60 },
      title: "Vitrine trop chaude",
      message: "Plus de 24 °C dans la vitrine : le papier se dessèche.",
      recommend: ["blind", "cover"]
    },
    {
      id: "dry",
      level: "incident",
      when: { kind: "threshold", sensor: "hum", below: 42, hysteresis: 1, forS: 60 },
      title: "Air trop sec dans la vitrine",
      message: "Moins de 42 % d’humidité : le papier se rétracte et peut gondoler.",
      recommend: ["blind"]
    },
    {
      id: "damp",
      level: "incident",
      when: { kind: "threshold", sensor: "hum", above: 57, hysteresis: 1, forS: 60 },
      title: "Air trop humide",
      message: "Plus de 57 % d’humidité : risque de moisissures et de taches.",
      recommend: ["limit"],
      decisions: ["limit", "wait"]
    },
    {
      id: "damp-crit",
      level: "critical",
      when: { kind: "threshold", sensor: "hum", above: 62, hysteresis: 1, forS: 60 },
      title: "Humidité dangereuse",
      message: "Plus de 62 % : les moisissures peuvent se développer en quelques jours.",
      recommend: ["limit"]
    }
  ],
  kpis: [
    { id: "ttc", label: "Passage en critique", compute: "timeToCritical", unit: "", format: "duration", better: "higher" },
    { id: "tic", label: "Temps en état critique", compute: "timeInCritical", unit: "", format: "duration", better: "lower" },
    { id: "dose", label: "Dose de lumière reçue (jour)", compute: "max", of: "dose", unit: "lx·h", format: "number", decimals: 0, better: "lower" },
    { id: "luxmax", label: "Éclairement maximal", compute: "max", of: "lux", unit: "lx", format: "number", decimals: 0, better: "lower" },
    { id: "hidden", label: "Pièce cachée au public", compute: "cost", of: "hidden", unit: "", format: "duration", better: "lower" },
    { id: "gloom", label: "Visite dans la pénombre", compute: "cost", of: "gloom", unit: "", format: "duration", better: "lower" },
    { id: "queue", label: "Visiteurs en attente", compute: "cost", of: "queue", unit: "", format: "duration", better: "lower" },
    { id: "bat", label: "Pile du Gardien", compute: "batteryEnd", unit: "%", format: "percent", decimals: 2, better: "higher" }
  ],
  guide: [
    { text: "Pose « Rayon de soleil » près de la vitrine (ou appuie dessus). Pressé ? « Simuler un dépassement » franchit le seuil tout de suite.", until: "cause.added" },
    { text: "Le rayon glisse vers la pièce : la lumière monte et le Gardien émet plus souvent. Attends qu’il te demande quoi faire…", until: "decision.requested" },
    { text: "Volet, store ou spots ? Avant de choisir, compare : « Comparer deux futurs ».", until: "fork.opened" },
    { text: "Même instant, même hasard : seule la décision change. Regarde la dose reçue et le temps où la pièce est cachée, puis applique un futur.", until: "fork.applied" },
    { text: "Bonus : pose « Panne du luxmètre ». Le Gardien comprendra-t-il que c’est son capteur qui ment ?", until: "sensor.suspect" },
    { text: "Fais glisser la frise du temps, en bas, pour revenir en arrière et rejouer une décision.", until: "manual" }
  ],
  overshoot: {
    label: "soleil direct, 340 lx sur la pièce",
    hint: "Amène tout de suite 340 lx sur la pièce (seuil critique : 250 lx) pour voir le Gardien réagir.",
    set: { lux: 340 },
    causes: ["sun"]
  }
};
function P(i, s) {
  if (i.actions[s]) return i.actions[s];
  if (s === "wait")
    return { label: "Attendre", hint: "Ne rien faire pour l’instant et laisser la situation évoluer.", effects: [] };
  if (s.startsWith("recalibrate:")) {
    const e = s.slice(12), t = i.sensors[e];
    return t ? {
      label: `Recalibrer le capteur ${t.label.toLowerCase()}`,
      hint: "Remet le capteur à zéro. Si c’était une panne, les mesures redeviennent fiables.",
      effects: [{ kind: "repairSensor", sensor: e }]
    } : void 0;
  }
}
function C(i, s) {
  var e;
  return ((e = P(i, s)) == null ? void 0 : e.label) ?? s;
}
function U(i) {
  const s = i.rng = i.rng + 1831565813 | 0;
  let e = Math.imul(s ^ s >>> 15, 1 | s);
  return e = e + Math.imul(e ^ e >>> 7, 61 | e) ^ e, ((e ^ e >>> 14) >>> 0) / 4294967296;
}
function K(i) {
  const s = Math.max(U(i), 1e-12), e = U(i);
  return Math.sqrt(-2 * Math.log(s)) * Math.cos(2 * Math.PI * e);
}
const fe = 60;
function Me(i) {
  if (i.length < 11) return null;
  const s = Math.min(i.length, fe + 1), e = i[i.length - s];
  return (i[i.length - 1] - e) / (s - 1) * 60;
}
function Se(i) {
  if (i.length < 2) return 0;
  const s = Math.min(i.length, fe + 1);
  return Math.abs(i[i.length - 1] - i[i.length - s]);
}
function ne(i, s) {
  return s.above !== void 0 ? i > s.above : s.below !== void 0 ? i < s.below : !1;
}
function Le(i, s, e) {
  var a;
  const t = i.alerts[s.id];
  t.active = !0, t.since = i.t, t.pendingSince = null, t.autoDone = !1, e.push({ type: "alert.raised", t: i.t, id: s.id, level: s.level, title: s.title, message: s.message, recommend: s.recommend }), (a = s.decisions) != null && a.length && e.push({
    type: "decision.requested",
    t: i.t,
    alertId: s.id,
    title: s.title,
    message: s.message,
    options: s.decisions,
    recommended: s.recommend[0] ?? s.decisions[0]
  });
}
function re(i, s, e, t) {
  const a = i.alerts[s];
  a != null && a.active && (a.active = !1, a.pendingSince = null, t.push({ type: "alert.cleared", t: i.t, id: s, title: e }));
}
function Ce(i, s, e) {
  var t, a, n, r;
  for (const o of s.rules) {
    const c = (t = i.alerts)[a = o.id] ?? (t[a] = { active: !1, since: 0, pendingSince: null }), u = i.sensors[o.when.sensor];
    if (!u) continue;
    const l = !o.also || ne(((n = i.sensors[o.also.sensor]) == null ? void 0 : n.value) ?? NaN, o.also), d = o.also ? (r = i.sensors[o.also.sensor]) == null ? void 0 : r.suspect : !1;
    if (u.suspect || d) {
      re(i, o.id, o.title, e), c.pendingSince = null;
      continue;
    }
    let h, p, f;
    const v = o.when;
    if (v.kind === "threshold") {
      const m = u.value;
      h = ne(m, v), p = v.above !== void 0 ? m < v.above - v.hysteresis : m > (v.below ?? 0) + v.hysteresis, f = i.t <= i.forceRulesUntil ? 0 : v.forS;
    } else {
      const m = Me(u.hist);
      h = m !== null && m > v.perMin, p = m === null || m < v.perMin * 0.5, f = v.forS ?? 0;
    }
    c.active ? (p || !l) && re(i, o.id, o.title, e) : h && l ? (c.pendingSince ?? (c.pendingSince = i.t), i.t - c.pendingSince >= f && Le(i, o, e)) : c.pendingSince = null;
  }
}
function Te(i, s) {
  var t;
  let e = "normal";
  for (const a of s.rules)
    (t = i.alerts[a.id]) != null && t.active && D[a.level] > D[e] && (e = a.level);
  return e === "normal" && Object.values(i.sensors).some((a) => a.suspect) && (e = "incident"), e;
}
function oe(i, s = i.sim.seed) {
  const e = {};
  for (const [r, o] of Object.entries(i.world)) e[r] = o.initial;
  const t = {};
  for (const [r, o] of Object.entries(i.world)) o.wander && (t[r] = 0);
  const a = {};
  for (const [r, o] of Object.entries(i.sensors)) {
    const c = e[o.measures];
    a[r] = { value: c, lagged: c, bias: 0, fault: null, hist: [], suspect: !1, suspectReason: "", quietUntil: 0, commandedAt: -1e9 };
  }
  const n = {};
  for (const r of Object.keys(i.costs)) n[r] = 0;
  return {
    t: 0,
    rng: s >>> 0,
    nextHistT: 0,
    world: e,
    wander: t,
    forceRulesUntil: -1,
    causes: [],
    applied: [],
    pending: [],
    sensors: a,
    energyJ: i.device.batteryWh * 3600,
    nextTxT: 0,
    seq: 0,
    lastMsg: null,
    alerts: {},
    level: "normal",
    costs: n,
    critTime: 0,
    firstCritT: null
  };
}
function H(i, s) {
  return Math.max(0, i.energyJ / (s.device.batteryWh * 3600));
}
function _(i) {
  return structuredClone(i);
}
const Ae = 120, V = 15;
function me(i, s = -1 / 0, e = 1 / 0) {
  return Math.min(e, Math.max(s, i));
}
function qe(i, s) {
  var a;
  const e = {}, t = {};
  for (const n of i.applied)
    for (const r of ((a = P(s, n)) == null ? void 0 : a.effects) ?? [])
      r.kind === "rest" && (e[r.target] = r.value), r.kind === "rate" && (t[r.target] = (t[r.target] ?? 0) + r.rate);
  return { rest: e, rate: t };
}
function ze(i, s, e) {
  var c;
  const { rest: t, rate: a } = qe(i, s);
  for (const u of i.causes)
    for (const l of ((c = s.causes[u]) == null ? void 0 : c.effects) ?? []) a[l.target] = (a[l.target] ?? 0) + l.rate;
  const n = se(s, i.t), r = se(s, i.t - e), o = {};
  for (const [u, l] of Object.entries(s.world)) {
    const d = i.world[u];
    let h = t[u] ?? (l.profile ? ke(l.profile, n) : l.rest);
    if (l.wander) {
      const m = l.wander, y = i.wander[u] ?? 0;
      i.wander[u] = y - y / m.tauS * e + m.sigma * Math.sqrt(2 * e / m.tauS) * K(i), h += i.wander[u] * (m.relative ? Math.max(0, h) / (l.rest || 1) : 1);
    }
    let p = (h - d) / l.tau + (a[u] ?? 0);
    for (const m of l.couplings ?? [])
      p += m.k * (m.raw ? i.world[m.from] : Math.max(0, i.world[m.from] - s.world[m.from].rest));
    let f = me(d + p * e, l.min, l.max);
    const v = l.dailyReset;
    v && (r < n ? r < v.atS && v.atS <= n : v.atS > r || v.atS <= n) && (f = v.value), o[u] = f;
  }
  i.world = o;
}
function je(i, s, e, t) {
  for (const [a, n] of Object.entries(s.sensors)) {
    const r = i.sensors[a];
    r.lagged += (i.world[n.measures] - r.lagged) * Math.min(1, e / n.lagS), r.fault !== "stuck" && (r.value = me(r.lagged + r.bias + n.noise * K(i), n.min, n.max));
  }
  if (!(i.t < i.nextHistT)) {
    i.nextHistT += 1;
    for (const [a, n] of Object.entries(s.sensors)) {
      const r = i.sensors[a];
      if (r.hist.push(r.value), r.hist.length > Ae && r.hist.shift(), r.suspect || i.t < r.quietUntil) continue;
      const o = r.hist;
      let c = "";
      const u = o.length > 0 && (o[o.length - 1] === n.min || o[o.length - 1] === n.max);
      if (n.noise > 0 && !u && o.length >= V && o.slice(-V).every((v) => v === o[o.length - 1]))
        c = `valeur figée depuis ${V} s alors qu’un capteur réel varie toujours un peu`;
      else if (o.length >= 3) {
        const v = Math.abs(o[o.length - 1] - o[o.length - 3]);
        v > n.plausibleRatePerS * 2 + 8 * n.noise && (c = `saut de ${v.toFixed(n.decimals)} ${n.unit} en 2 s, physiquement impossible`);
      }
      if (!c) continue;
      const l = (n.peers ?? []).every((v) => {
        const m = s.sensors[v];
        if (!m) return !0;
        const y = i.sensors[v];
        return Se(y.hist) < m.calmDelta || i.t - y.commandedAt <= 61;
      });
      r.suspect = !0, r.suspectReason = c, t.push({ type: "sensor.suspect", t: i.t, sensor: a, reason: c, peersCalm: l });
      const d = `suspect:${a}`, h = `Capteur ${n.label.toLowerCase()} suspect`, p = l ? `${c[0].toUpperCase()}${c.slice(1)}. Les autres capteurs sont calmes : panne capteur probable, pas un vrai danger.` : `${c[0].toUpperCase()}${c.slice(1)}. D’autres mesures bougent aussi : à vérifier sur place.`;
      i.alerts[d] = { active: !0, since: i.t, pendingSince: null };
      const f = [`recalibrate:${a}`, "wait"];
      t.push({ type: "alert.raised", t: i.t, id: d, level: "incident", title: h, message: p, recommend: f }), t.push({ type: "decision.requested", t: i.t, alertId: d, title: h, message: p, options: f, recommended: f[0] });
    }
  }
}
function Ee(i, s, e, t) {
  const a = s.device;
  if (i.energyJ = Math.max(0, i.energyJ - a.idleW * e), i.t < i.nextTxT || i.energyJ <= 0) return;
  if (i.energyJ = Math.max(0, i.energyJ - a.txCostJ), i.seq += 1, i.nextTxT = i.t + a.txPeriodS[i.level], U(i) < a.packetLoss) {
    t.push({ type: "packet.lost", t: i.t, seq: i.seq });
    return;
  }
  const n = {};
  for (const [r, o] of Object.entries(s.sensors)) {
    const c = 10 ** o.decimals;
    n[r] = Math.round(i.sensors[r].value * c) / c;
  }
  i.lastMsg = {
    device: a.id,
    ts: Math.round(i.t * 1e3),
    seq: i.seq,
    source: "sim",
    battery: Math.round(H(i, s) * 1e3) / 1e3,
    rssi: Math.round(a.rssi.base + a.rssi.noise * K(i)),
    level: i.level,
    readings: n
  }, t.push({ type: "telemetry", t: i.t, msg: i.lastMsg });
}
function ve(i, s, e, t) {
  const a = P(s, e);
  if (!a) return;
  let n = !1;
  for (const r of a.effects)
    if (r.kind === "removeCause")
      i.causes.includes(r.cause) && (i.causes = i.causes.filter((o) => o !== r.cause), t.push({ type: "cause.removed", t: i.t, id: r.cause }));
    else if (r.kind === "set") {
      r.target in i.world && (i.world[r.target] = r.value);
      for (const [o, c] of Object.entries(s.sensors))
        c.measures === r.target && (i.sensors[o].quietUntil = i.t + 5 * c.lagS + 3, i.sensors[o].commandedAt = i.t, i.sensors[o].hist = []);
    } else if (r.kind === "repairSensor") {
      const o = i.sensors[r.sensor];
      if (o) {
        o.fault = null, o.bias = 0, o.suspect = !1, o.suspectReason = "", o.hist = [], o.value = o.lagged;
        const c = i.alerts[`suspect:${r.sensor}`];
        c != null && c.active && (c.active = !1, t.push({ type: "alert.cleared", t: i.t, id: `suspect:${r.sensor}`, title: `Capteur ${s.sensors[r.sensor].label.toLowerCase()} suspect` }));
      }
    } else
      n = !0;
  for (const r of a.costs ?? [])
    r.once && (i.costs[r.key] = (i.costs[r.key] ?? 0) + r.once), r.perS && (n = !0);
  n && !i.applied.includes(e) && (i.applied = [...i.applied, e]), t.push({ type: "action.applied", t: i.t, id: e });
}
function Q(i, s, e, t) {
  switch (e.type) {
    case "addCause": {
      const a = s.causes[e.id];
      if (!a) return;
      if (a.fault) {
        const n = i.sensors[a.fault.sensor];
        if (!n || n.fault) return;
        n.fault = a.fault.kind, a.fault.kind === "spike" && (n.bias = a.fault.amount ?? 0), t.push({ type: "sensor.fault", t: i.t, sensor: a.fault.sensor, kind: a.fault.kind }), t.push({ type: "cause.added", t: i.t, id: e.id });
        return;
      }
      if (i.causes.includes(e.id)) return;
      i.causes = [...i.causes, e.id], t.push({ type: "cause.added", t: i.t, id: e.id });
      return;
    }
    case "removeCause":
      if (!i.causes.includes(e.id)) return;
      i.causes = i.causes.filter((a) => a !== e.id), t.push({ type: "cause.removed", t: i.t, id: e.id });
      return;
    case "action": {
      const a = P(s, e.id);
      if (!a) return;
      a.delayS ? (i.pending = [...i.pending.filter((n) => n.action !== e.id), { action: e.id, at: i.t + a.delayS }], t.push({ type: "action.scheduled", t: i.t, id: e.id })) : ve(i, s, e.id, t);
      return;
    }
    case "overshoot": {
      const a = s.overshoot;
      if (!a) return;
      for (const [n, r] of Object.entries(a.set))
        if (n in i.world) {
          i.world[n] = r;
          for (const [o, c] of Object.entries(s.sensors)) {
            if (c.measures !== n) continue;
            const u = i.sensors[o];
            u.lagged = r, u.fault !== "stuck" && (u.value = r + u.bias), u.hist = [], u.quietUntil = i.t + 5 * c.lagS + 3;
          }
        }
      for (const n of a.causes ?? [])
        s.causes[n] && !i.causes.includes(n) && (i.causes = [...i.causes, n], t.push({ type: "cause.added", t: i.t, id: n }));
      i.forceRulesUntil = i.t + 1, t.push({ type: "overshoot", t: i.t });
      return;
    }
    case "cancelAction":
      if (!i.applied.includes(e.id) && !i.pending.some((a) => a.action === e.id)) return;
      i.applied = i.applied.filter((a) => a !== e.id), i.pending = i.pending.filter((a) => a.action !== e.id), t.push({ type: "action.cancelled", t: i.t, id: e.id });
      return;
  }
}
function De(i, s, e) {
  for (const t of s.rules) {
    if (!t.auto) continue;
    const a = i.alerts[t.id];
    !(a != null && a.active) || a.autoDone || i.t - a.since < t.auto.afterS || (a.autoDone = !0, [...t.decisions ?? [], ...t.recommend].filter((r) => r !== "wait").some((r) => i.applied.includes(r) || i.pending.some((o) => o.action === r))) || (e.push({ type: "action.auto", t: i.t, id: t.auto.action, rule: t.id, afterS: t.auto.afterS }), Q(i, s, { type: "action", id: t.auto.action }, e));
  }
}
function ge(i, s, e) {
  var n;
  const t = s.sim.dt;
  if (i.t += t, i.pending.length) {
    const r = i.pending.filter((o) => o.at <= i.t);
    if (r.length) {
      i.pending = i.pending.filter((o) => o.at > i.t);
      for (const o of r) ve(i, s, o.action, e);
    }
  }
  ze(i, s, t), je(i, s, t, e), Ce(i, s, e), De(i, s, e);
  const a = Te(i, s);
  a !== i.level && (e.push({ type: "state.changed", t: i.t, from: i.level, to: a }), i.level = a, i.nextTxT = Math.min(i.nextTxT, i.t)), Ee(i, s, t, e);
  for (const r of i.applied)
    for (const o of ((n = P(s, r)) == null ? void 0 : n.costs) ?? [])
      o.perS && (i.costs[o.key] = (i.costs[o.key] ?? 0) + o.perS * t);
  i.level === "critical" && (i.critTime += t, i.firstCritT ?? (i.firstCritT = i.t));
}
const Pe = 180;
function le(i, s, e, t, a) {
  const n = _(i), r = [], o = n.t, c = { ...n.costs }, u = n.critTime;
  Q(n, s, { type: "action", id: e }, r);
  const l = { ...n.world };
  let d = n.level === "critical" ? 0 : null;
  const h = t / Pe;
  let p = o;
  const f = [];
  for (; n.t < o + t - 1e-9; ) {
    n.t >= p && (f.push({ t: n.t - o, v: n.world[a], level: n.level }), p += h), ge(n, s, r), r.length = 0;
    for (const m in n.world) n.world[m] > l[m] && (l[m] = n.world[m]);
    d === null && n.level === "critical" && (d = n.t - o);
  }
  f.push({ t: n.t - o, v: n.world[a], level: n.level });
  const v = {};
  for (const m of s.kpis) v[m.id] = Oe(m, n, s, { firstCrit: d, crit0: u, costs0: c, maxes: l });
  return { action: e, trace: f, kpis: v, finalLevel: n.level };
}
function Oe(i, s, e, t) {
  switch (i.compute) {
    case "timeToCritical":
      return t.firstCrit;
    case "timeInCritical":
      return s.critTime - t.crit0;
    case "max":
      return i.of ? t.maxes[i.of] : null;
    case "cost":
      return i.of ? (s.costs[i.of] ?? 0) - (t.costs0[i.of] ?? 0) : null;
    case "batteryEnd":
      return H(s, e) * 100;
  }
}
function Fe(i, s, e, t, a, n = s.sim.forkHorizonS) {
  return {
    t0: i.t,
    horizonS: n,
    focus: a,
    a: le(i, s, e, n, a),
    b: le(i, s, t, n, a)
  };
}
function Ie(i, s, e) {
  const t = (o) => o === null ? i.compute === "timeToCritical" ? 1 / 0 : NaN : o, a = t(s), n = t(e);
  if (Number.isNaN(a) || Number.isNaN(n)) return "tie";
  const r = Math.max(Math.abs(a), Math.abs(n), 1) * 0.01;
  return a === n || Number.isFinite(a) && Number.isFinite(n) && Math.abs(a - n) < r ? "tie" : (i.better === "lower" ? a < n : a > n) ? "a" : "b";
}
const Re = 10, Ne = 1500, Be = 1500, _e = 0.25;
class He {
  constructor(s, e = s.sim.seed) {
    b(this, "pack");
    b(this, "state");
    b(this, "speed");
    b(this, "paused", !1);
    b(this, "slowMo", !1);
    b(this, "log", []);
    b(this, "levelTrack", []);
    b(this, "series", {});
    b(this, "pendingDecision", null);
    b(this, "snapshots", []);
    b(this, "acc", 0);
    b(this, "listeners", /* @__PURE__ */ new Set());
    b(this, "alertInfo", /* @__PURE__ */ new Map());
    this.pack = s, this.speed = s.sim.defaultSpeed, this.state = oe(s, e), this.resetTracks();
  }
  reset(s = this.pack.sim.seed) {
    this.state = oe(this.pack, s), this.log = [], this.pendingDecision = null, this.slowMo = !1, this.alertInfo.clear(), this.resetTracks(), this.emit({ type: "rewound", t: 0 });
  }
  resetTracks() {
    this.levelTrack = [{ t: 0, level: this.state.level }], this.series = {};
    for (const s of Object.keys(this.pack.sensors)) this.series[s] = [];
    this.snapshots = [{ t: 0, state: _(this.state) }];
  }
  on(s) {
    return this.listeners.add(s), () => this.listeners.delete(s);
  }
  emit(s) {
    for (const e of this.listeners)
      try {
        e(s);
      } catch (t) {
        console.error("[et-si] écouteur en erreur", t);
      }
  }
  /** Avance l'horloge de `realDtS` secondes réelles. */
  advance(s) {
    if (this.paused) return;
    const e = this.slowMo ? this.pack.sim.slowMotion : 1;
    this.acc += Math.min(s, _e) * this.speed * e;
    const t = this.pack.sim.dt, a = [];
    for (; this.acc >= t; )
      this.acc -= t, ge(this.state, this.pack, a), this.state.t >= this.snapshots[this.snapshots.length - 1].t + Re && (this.snapshots.push({ t: this.state.t, state: _(this.state) }), this.snapshots.length > Ne && this.snapshots.shift());
    this.dispatch(a);
  }
  input(s) {
    const e = [];
    Q(this.state, this.pack, s, e), s.type === "action" && this.pendingDecision && (this.pendingDecision = null, this.slowMo = !1), this.dispatch(e);
  }
  /** Bouton « Simuler un dépassement » : le seuil est franchi tout de suite, l'objet réagit aussitôt. */
  overshoot() {
    this.pack.overshoot && (this.paused = !1, this.input({ type: "overshoot" }));
  }
  dismissDecision() {
    if (!this.pendingDecision) return;
    const s = this.pendingDecision.alertId;
    this.pendingDecision = null, this.slowMo = !1, this.emit({ type: "decision.dismissed", t: this.state.t, alertId: s });
  }
  /** Calcule deux futurs à partir de l'instant présent, sans toucher à l'état présent. */
  compare(s, e) {
    const t = this.focusVariable();
    this.emit({ type: "fork.opened", t: this.state.t, a: s, b: e }), this.pushLog({ t: this.state.t, kind: "fork", text: `Comparaison : « ${C(this.pack, s)} » contre « ${C(this.pack, e)} »` });
    const a = Fe(this.state, this.pack, s, e, t);
    return this.emit({ type: "fork.result", t: this.state.t, result: a }), a;
  }
  applyFuture(s) {
    this.input({ type: "action", id: s }), this.slowMo = !1, this.emit({ type: "fork.applied", t: this.state.t, action: s });
  }
  /** Grandeur à suivre dans les futurs : celle de la décision en cours, sinon la première du monde. */
  focusVariable() {
    var a, n;
    const s = (a = this.pendingDecision) == null ? void 0 : a.alertId;
    if (s != null && s.startsWith("suspect:")) return ((n = this.pack.sensors[s.slice(8)]) == null ? void 0 : n.measures) ?? Object.keys(this.pack.world)[0];
    const e = this.pack.rules.find((r) => r.id === s);
    if (e) return this.pack.sensors[e.when.sensor].measures;
    const t = this.pack.rules.find((r) => {
      var o;
      return (o = this.state.alerts[r.id]) == null ? void 0 : o.active;
    });
    return t ? this.pack.sensors[t.when.sensor].measures : Object.keys(this.pack.world)[0];
  }
  /** Revient à l'instantané le plus proche avant `t`. Ce qui suivait est effacé : on repart de là. */
  rewind(s) {
    let e = this.snapshots[0];
    for (const t of this.snapshots) t.t <= s && (e = t);
    this.snapshots = this.snapshots.filter((t) => t.t <= e.t), this.state = _(e.state), this.acc = 0, this.log = this.log.filter((t) => t.t <= e.t), this.levelTrack = this.levelTrack.filter((t) => t.t <= e.t), this.levelTrack.length || (this.levelTrack = [{ t: 0, level: "normal" }]);
    for (const t of Object.keys(this.series)) this.series[t] = this.series[t].filter((a) => a.t <= e.t);
    this.pendingDecision = null, this.slowMo = !1, this.pushLog({ t: e.t, kind: "state", text: `Retour dans le temps : reprise à ${Math.round(e.t)} s` }), this.emit({ type: "rewound", t: e.t });
  }
  get earliestT() {
    return this.snapshots[0].t;
  }
  getContext() {
    const s = this.state;
    return {
      t: s.t,
      level: s.level,
      objectName: this.pack.meta.objectName,
      alerts: Object.entries(s.alerts).filter(([, e]) => e.active).map(([e]) => ({ id: e, ...this.alertInfo.get(e) ?? { title: e, message: "", recommend: [] } })),
      suspectSensors: Object.entries(s.sensors).filter(([, e]) => e.suspect).map(([e, t]) => ({ id: e, reason: t.suspectReason })),
      causes: [...s.causes],
      actions: [...s.applied, ...s.pending.map((e) => e.action)],
      pendingDecision: this.pendingDecision,
      lastMessage: s.lastMsg,
      battery: H(s, this.pack)
    };
  }
  alertDetails(s) {
    return this.alertInfo.get(s);
  }
  pushLog(s) {
    this.log.push(s), this.log.length > 500 && this.log.shift();
  }
  dispatch(s) {
    var t, a, n, r;
    const e = this.pack;
    for (const o of s) {
      switch (o.type) {
        case "telemetry":
          for (const [c, u] of Object.entries(o.msg.readings)) {
            const l = this.series[c];
            l.push({ t: o.t, v: u }), l.length > Be && l.shift();
          }
          break;
        case "state.changed":
          this.levelTrack.push({ t: o.t, level: o.to });
          break;
        case "alert.raised":
          this.alertInfo.set(o.id, { title: o.title, message: o.message, recommend: o.recommend }), this.pushLog({ t: o.t, kind: "alert", level: o.level, text: `${o.title} : ${o.message}` });
          break;
        case "alert.cleared":
          this.pushLog({ t: o.t, kind: "clear", text: `Fin d’alerte : ${o.title}` }), ((t = this.pendingDecision) == null ? void 0 : t.alertId) === o.id && (this.pendingDecision = null, this.slowMo = !1);
          break;
        case "decision.requested":
          this.pendingDecision = { alertId: o.alertId, title: o.title, message: o.message, options: o.options, recommended: o.recommended }, this.slowMo = !0, this.pushLog({ t: o.t, kind: "decision", text: `Décision demandée : ${o.title}` });
          break;
        case "cause.added":
          this.pushLog({ t: o.t, kind: "cause", text: `Perturbation : ${((a = e.causes[o.id]) == null ? void 0 : a.label) ?? o.id}` });
          break;
        case "cause.removed":
          this.pushLog({ t: o.t, kind: "cause", text: `Perturbation supprimée : ${((n = e.causes[o.id]) == null ? void 0 : n.label) ?? o.id}` });
          break;
        case "action.scheduled":
          this.pushLog({ t: o.t, kind: "action", text: `Action lancée : ${C(e, o.id)} (effet différé)` });
          break;
        case "action.applied":
          this.pushLog({ t: o.t, kind: "action", text: `Action : ${C(e, o.id)}` });
          break;
        case "action.cancelled":
          this.pushLog({ t: o.t, kind: "action", text: `Action arrêtée : ${C(e, o.id)}` });
          break;
        case "action.auto":
          this.pushLog({ t: o.t, kind: "auto", level: "critical", text: `Réflexe automatique : ${C(e, o.id)} (aucune réponse depuis ${Math.round(o.afterS / 60)} min)` }), this.pendingDecision = null, this.slowMo = !1;
          break;
        case "overshoot":
          this.pushLog({ t: o.t, kind: "overshoot", level: "critical", text: `Dépassement simulé : ${((r = e.overshoot) == null ? void 0 : r.label) ?? ""}` });
          break;
      }
      this.emit(o);
    }
  }
}
function E(i) {
  if (i === null) return "jamais";
  const s = Math.round(i);
  if (s < 60) return `${s} s`;
  const e = Math.round(s / 60);
  if (e < 60) return `${e} min`;
  const t = Math.floor(e / 60), a = e % 60;
  return a ? `${t} h ${String(a).padStart(2, "0")}` : `${t} h`;
}
function ce(i) {
  const s = Math.floor(i), e = Math.floor(s / 3600), t = Math.floor(s % 3600 / 60), a = s % 60;
  return `T+${String(e).padStart(2, "0")}:${String(t).padStart(2, "0")}:${String(a).padStart(2, "0")}`;
}
function R(i, s = 0) {
  return i.toLocaleString("fr-FR", { minimumFractionDigits: s, maximumFractionDigits: s });
}
function Ve(i, s = !0) {
  const e = Math.floor(i), t = Math.floor(e / 86400), a = (e % 86400 + 86400) % 86400, n = String(Math.floor(a / 3600)).padStart(2, "0"), r = String(Math.floor(a % 3600 / 60)).padStart(2, "0"), o = String(a % 60).padStart(2, "0"), c = s ? `${n}:${r}:${o}` : `${n}:${r}`;
  return t > 0 && s ? `J+${t} ${c}` : c;
}
function Z(i) {
  const s = i.clientWidth, e = i.clientHeight;
  if (!s || !e) return null;
  const t = Math.min(window.devicePixelRatio || 1, 2);
  (i.width !== Math.round(s * t) || i.height !== Math.round(e * t)) && (i.width = Math.round(s * t), i.height = Math.round(e * t));
  const a = i.getContext("2d");
  return a ? (a.setTransform(t, 0, 0, t, 0, 0), a.clearRect(0, 0, s, e), { ctx: a, w: s, h: e }) : null;
}
function de(i) {
  const s = getComputedStyle(i), e = (t) => s.getPropertyValue(t).trim();
  return {
    ink: e("--twin-ink"),
    muted: e("--twin-muted"),
    line: e("--twin-line"),
    surface: e("--twin-surface"),
    ok: e("--twin-ok"),
    warn: e("--twin-warn"),
    crit: e("--twin-crit"),
    accent: e("--twin-accent"),
    a: e("--twin-future-a"),
    b: e("--twin-future-b")
  };
}
function J(i, s) {
  return s === "critical" ? i.crit : s === "incident" ? i.warn : i.ok;
}
function We(i, s, e, t, a, n, r = null) {
  const o = Z(i);
  if (!o) return;
  const { ctx: c, w: u, h: l } = o, d = e - t, h = s.filter((k) => k.t >= d);
  if (c.strokeStyle = n.line, c.lineWidth = 1, c.beginPath(), c.moveTo(0, l - 0.5), c.lineTo(u, l - 0.5), c.stroke(), h.length < 2) return;
  let p = 1 / 0, f = -1 / 0;
  for (const k of h)
    p = Math.min(p, k.v), f = Math.max(f, k.v);
  const v = Math.max((f - p) * 0.15, 0.5);
  p -= v, f += v;
  const m = (k) => (k - d) / t * u, y = (k) => l - 3 - (k - p) / (f - p) * (l - 6);
  c.strokeStyle = a, c.lineWidth = 1.75, c.lineJoin = "round", c.beginPath(), h.forEach((k, T) => T ? c.lineTo(m(k.t), y(k.v)) : c.moveTo(m(k.t), y(k.v))), c.stroke();
  const x = h[h.length - 1];
  c.fillStyle = a, c.beginPath(), c.arc(m(x.t), y(x.v), 2.5, 0, Math.PI * 2), c.fill(), r !== null && (c.globalAlpha = 0.18 + 0.22 * r, c.beginPath(), c.arc(m(x.t), y(x.v), 4 + 3 * r, 0, Math.PI * 2), c.fill(), c.globalAlpha = 1);
}
function ue(i, s, e, t, a, n, r, o, c) {
  const u = Z(i);
  if (!u) return;
  const { ctx: l, w: d, h } = u, p = 40, f = 20, v = 8, m = 8, y = d - p - m, x = h - v - f, k = (g) => p + g / e * y, T = (g) => v + x - (g - t.min) / (t.max - t.min) * x;
  l.font = "11px ui-monospace, Consolas, monospace", l.fillStyle = o.muted, l.strokeStyle = o.line, l.lineWidth = 1, l.textBaseline = "middle", l.textAlign = "right";
  for (let g = 0; g <= 3; g++) {
    const $ = t.min + (t.max - t.min) * g / 3, M = Math.round(T($)) + 0.5;
    l.beginPath(), l.moveTo(p, M), l.lineTo(d - m, M), l.stroke(), l.fillText(`${Math.round($)}${n.length <= 2 ? n : ""}`, p - 6, M);
  }
  l.textAlign = "center", l.textBaseline = "top";
  for (let g = 0; g <= 3; g++) {
    const $ = e * g / 3;
    l.fillText(g === 0 ? "maintenant" : `+${c($)}`, Math.min(Math.max(k($), p + 30), d - m - 22), h - f + 5);
  }
  l.setLineDash([4, 4]);
  for (const g of a)
    g.v < t.min || g.v > t.max || (l.strokeStyle = J(o, g.level), l.lineWidth = 1.5, l.globalAlpha = 0.9, l.beginPath(), l.moveTo(p, T(g.v)), l.lineTo(d - m, T(g.v)), l.stroke());
  l.setLineDash([]), l.globalAlpha = 1;
  const A = e * r;
  l.lineWidth = 2.5, l.lineJoin = "round", l.lineCap = "round";
  for (let g = 1; g < s.length; g++) {
    const $ = s[g - 1], M = s[g];
    if ($.t > A) break;
    l.strokeStyle = J(o, M.level), l.beginPath(), l.moveTo(k($.t), T($.v)), l.lineTo(k(Math.min(M.t, A)), T(M.t <= A ? M.v : $.v + (M.v - $.v) * (A - $.t) / (M.t - $.t))), l.stroke();
  }
}
function Ye(i, s, e, t, a, n) {
  const r = Z(i);
  if (!r) return;
  const { ctx: o, w: c, h: u } = r, l = Math.max(a - t, 1), d = (p) => (p - t) / l * c, h = u / 2 - 5;
  o.fillStyle = n.line, o.fillRect(0, h, c, 10);
  for (let p = 0; p < s.length; p++) {
    const f = Math.max(s[p].t, t), v = p + 1 < s.length ? s[p + 1].t : a;
    v < t || (o.fillStyle = J(n, s[p].level), o.globalAlpha = s[p].level === "normal" ? 0.45 : 0.9, o.fillRect(d(f), h, Math.max(d(v) - d(f), 1), 10));
  }
  o.globalAlpha = 1;
  for (const p of e) {
    if (p.t < t) continue;
    const f = d(p.t);
    p.kind === "decision" || p.kind === "fork" ? (o.fillStyle = p.kind === "fork" ? n.accent : n.warn, o.beginPath(), o.moveTo(f, h - 10), o.lineTo(f + 5, h - 5), o.lineTo(f, h), o.lineTo(f - 5, h - 5), o.closePath(), o.fill()) : (p.kind === "action" || p.kind === "cause") && (o.fillStyle = p.kind === "action" ? n.ink : n.muted, o.fillRect(f - 1, h + 12, 2, 8));
  }
}
const be = {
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
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14a6.5 6.5 0 0 1 3 6",
  signal: "M5 18a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0M11 12a2 2 0 0 1 2 0"
};
function L(i, s = 18, e) {
  const t = be[i] ?? "M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0";
  return `<svg ${e ? `role="img" aria-label="${e}"` : 'aria-hidden="true"'} width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t}"/></svg>`;
}
function Ge(i) {
  return be[i] ?? "M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0";
}
const W = { normal: "check", incident: "alert", critical: "critical" }, Y = { normal: "Normal", incident: "Incident", critical: "Critique" }, Xe = { bolt: "surge", heat: "heat", water: "wet" };
function Ue(i) {
  var n, r, o;
  const s = {};
  for (const c of Object.values(i.causes)) {
    const u = Xe[c.icon], l = (r = (n = c.effects) == null ? void 0 : n[0]) == null ? void 0 : r.target;
    if (!u || !l || s[u]) continue;
    const d = (o = Object.entries(i.sensors).find(([, m]) => m.measures === l)) == null ? void 0 : o[0], h = i.world[l];
    if (!d || !h) continue;
    const p = i.rules.filter((m) => m.when.kind === "threshold" && m.when.sensor === d && m.when.above !== void 0).map((m) => ({ v: m.when.above, crit: m.level === "critical" })), f = p.filter((m) => m.crit).map((m) => m.v), v = f.length ? Math.min(...f) : p.length ? Math.max(...p.map((m) => m.v)) * 1.3 : h.max ?? h.rest * 2;
    s[u] = { sensor: d, rest: h.rest, span: Math.max(v - h.rest, 1e-6) };
  }
  const e = s.heat ? i.sensors[s.heat.sensor].measures : null, t = [], a = [];
  for (const [c, u] of Object.entries(i.actions))
    u.effects.some((l) => l.kind === "set" && l.value === 0) ? a.push(c) : u.effects.some((l) => l.kind === "rate" && l.rate < 0 && (!e || l.target === e)) && t.push({ id: c, delayS: u.delayS ?? 0 });
  return { channels: s, coolActions: t, offActions: a };
}
const pe = (i) => i < 0 ? 0 : i > 1 ? 1 : i;
function Je(i, s) {
  const e = (r) => {
    const o = i.channels[r];
    if (!o) return 0;
    const c = s.sensors[o.sensor];
    return !c || c.suspect ? 0 : pe((c.value - o.rest) / o.span);
  };
  let t = 0, a = null;
  for (const [r, o] of Object.entries(s.sensors)) {
    if (!o.fault) continue;
    const c = o.suspect ? 0.35 : 1;
    c > t && (t = c, a = r);
  }
  let n = 0;
  for (const r of i.coolActions)
    if (s.applied.includes(r.id)) n = 1;
    else {
      const o = s.pending.find((c) => c.action === r.id);
      o && r.delayS > 0 && (n = Math.max(n, 0.35 * pe(1 - (o.at - s.t) / r.delayS)));
    }
  return {
    level: s.level,
    surge: e("surge"),
    heat: e("heat"),
    wet: e("wet"),
    glitch: t,
    glitchSensor: a,
    cooling: n,
    powerOff: i.offActions.some((r) => s.applied.includes(r))
  };
}
function O(i, s, e, t = 4) {
  return i + (s - i) * (1 - Math.exp(-e * t));
}
const F = "http://www.w3.org/2000/svg", B = { w: 640, h: 400 }, z = { x: 255, y: 100, w: 130, h: 215 }, q = { w: 168, h: 64 }, j = { x: 378, y: 44 }, G = [
  { x: 118, y: 342 },
  { x: 522, y: 342 },
  { x: 118, y: 62 },
  { x: 522, y: 62 },
  { x: 320, y: 368 }
];
function w(i) {
  return i.replace(/[&<>"']/g, (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]);
}
class Ke {
  constructor(s, e, t = !1) {
    b(this, "svg");
    b(this, "led");
    b(this, "halo");
    b(this, "battFill");
    b(this, "battTxt");
    b(this, "pulses");
    b(this, "waves");
    b(this, "emittersG");
    b(this, "arcs", []);
    b(this, "tags", {});
    b(this, "emitters", /* @__PURE__ */ new Map());
    b(this, "lastLevel", null);
    b(this, "model");
    b(this, "fx", { heat: 0, surge: 0, wet: 0, cool: 0 });
    b(this, "fxSig", "");
    b(this, "last", performance.now());
    b(this, "glitchUntil", 0);
    this.pack = s, this.onRemoveCause = e, this.reduced = t, this.model = Ue(s), this.svg = document.createElementNS(F, "svg"), this.svg.setAttribute("class", t ? "scene" : "scene boot"), this.svg.setAttribute("viewBox", `0 0 ${B.w} ${B.h}`), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", `Jumeau numérique : ${s.meta.objectName}`), this.build(), t || setTimeout(() => this.svg.classList.remove("boot"), 1700);
  }
  build() {
    const s = this.pack, e = z, t = this.layoutTags();
    let a = "", n = "", r = "";
    for (const [d, h] of Object.entries(s.sensors)) {
      const p = e.x + h.pos.x / 100 * e.w, f = e.y + h.pos.y / 100 * e.h, v = t[d], m = h.pos.side === "left", y = m ? 24 : B.w - 24 - q.w, x = m ? y + q.w : y, k = m ? x + 22 : x - 22;
      n += `<path class="leader" data-leader="${d}" d="M${p} ${f} H${k} L${k} ${v + q.h / 2} H${x}" fill="none"/>`, r += `<circle class="port-halo" cx="${p}" cy="${f}" r="13"/><circle class="port" data-port="${d}" cx="${p}" cy="${f}" r="7"/>`, a += `
        <g class="tag" data-tag="${d}" transform="translate(${y} ${v})">
          <rect width="${q.w}" height="${q.h}" rx="12"/>
          <text class="lab" x="12" y="19">${w(h.label)}</text>
          <text x="12" y="49"><tspan class="val">—</tspan><tspan class="unit" dx="5">${w(h.unit)}</tspan></text>
          <text class="note" x="${q.w - 10}" y="19" text-anchor="end"></text>
        </g>`;
    }
    const o = e.x + e.w / 2, c = [150, 185, 220, 255, 290, 325].map((d, h) => {
      const p = d < e.y + e.h / 2 ? -1 : 1, f = 28 + Math.abs(d - (e.y + e.h / 2)) * -0.08;
      return `<path class="air" style="animation-delay:${-h * 0.37}s" d="M10 ${d} C200 ${d}, 220 ${d + p * f}, ${o} ${d + p * f} S440 ${d}, 630 ${d}"/>`;
    }).join(""), u = Array.from({ length: 9 }, (d, h) => {
      const p = e.x - 40 + h * 37 % (e.w + 80);
      return `<line class="drop" style="animation-delay:${-(h * 0.53) % 1.1}s" x1="${p}" y1="0" x2="${p}" y2="9"/>`;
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
        <clipPath id="bodyClip"><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="30"/></clipPath>
        <filter id="heatWarp" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.015 0.07" numOctaves="1" seed="3">
            ${this.reduced ? "" : '<animate attributeName="baseFrequency" dur="2.6s" values="0.015 0.07;0.02 0.1;0.015 0.07" repeatCount="indefinite"/>'}
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" scale="10"/>
        </filter>
      </defs>
      <ellipse class="shadow2d" cx="${o}" cy="${e.y + e.h + 14}" rx="92" ry="10"/>
      <ellipse class="puddle" cx="${o}" cy="${e.y + e.h + 16}" rx="120" ry="13"/>
      <g class="waves"></g>
      <g class="emitters"></g>
      <g class="airflow" aria-hidden="true">${c}</g>
      <g class="device">
        <g class="device-inner">
          <g class="heatfx" filter="url(#heatWarp)">
            <ellipse cx="${o}" cy="${e.y - 10}" rx="70" ry="46" fill="url(#heatHaze)"/>
            <path class="hw" d="M${o - 30} ${e.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-.6s" d="M${o} ${e.y - 10} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-1.2s" d="M${o + 30} ${e.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
          </g>
          <line class="antenna" x1="${e.x + e.w - 26}" y1="${e.y + 4}" x2="${j.x}" y2="${j.y}"/>
          <circle class="ant-tip" cx="${j.x}" cy="${j.y}" r="4.5"/>
          <g class="pulses"></g>
          <rect class="body" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="30"/>
          <rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="30" fill="url(#bodyShade)" pointer-events="none"/>
          <g clip-path="url(#bodyClip)" pointer-events="none">
            <rect class="sheen" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="url(#wetSheen)"/>
            <rect class="current" x="${e.x}" y="${e.y + e.h}" width="${e.w}" height="3"/>
            <rect class="current" style="animation-delay:-.45s" x="${e.x}" y="${e.y + e.h}" width="${e.w}" height="3"/>
          </g>
          <rect class="plate" x="${e.x + 16}" y="${e.y + 58}" width="${e.w - 32}" height="${e.h - 112}" rx="16"/>
          <circle class="halo" cx="${o}" cy="${e.y + 30}" r="26"/>
          <circle class="led led-normal" data-target="led" cx="${o}" cy="${e.y + 30}" r="11"/>
          <text class="devname" x="${o}" y="${e.y + e.h - 34}" text-anchor="middle">${w(s.device.id.toUpperCase())}</text>
          <rect class="batt-frame" x="${e.x + 34}" y="${e.y + e.h - 24}" width="44" height="11" rx="3"/>
          <rect x="${e.x + 78}" y="${e.y + e.h - 21}" width="3" height="5" fill="var(--twin-muted)"/>
          <rect class="batt-fill" x="${e.x + 36}" y="${e.y + e.h - 22}" width="40" height="7" rx="1.5"/>
          <text class="batt-txt" x="${e.x + 88}" y="${e.y + e.h - 14.5}">100%</text>
          ${n}
          ${r}
          <g class="arcs"><path/><path/><path/></g>
        </g>
        <rect class="scan2d" x="${e.x - 20}" y="${e.y + e.h}" width="${e.w + 40}" height="2"/>
      </g>
      <g class="rain" aria-hidden="true">${u}</g>
      ${a}
    `;
    const l = (d) => this.svg.querySelector(d);
    this.led = l(".led"), this.halo = l(".halo"), this.battFill = l(".batt-fill"), this.battTxt = l(".batt-txt"), this.pulses = l(".pulses"), this.waves = l(".waves"), this.emittersG = l(".emitters"), this.arcs = [...this.svg.querySelectorAll(".arcs path")].map((d) => ({ path: d, until: 0 }));
    for (const [d, h] of Object.entries(s.sensors)) {
      const p = l(`[data-tag="${d}"]`);
      this.tags[d] = {
        g: p,
        port: l(`[data-port="${d}"]`),
        val: p.querySelector(".val"),
        note: p.querySelector(".note"),
        decimals: h.decimals,
        shown: null
      };
    }
  }
  /** Place les étiquettes de chaque côté sans chevauchement. */
  layoutTags() {
    const s = {};
    for (const e of ["left", "right"]) {
      const t = Object.entries(this.pack.sensors).filter(([, n]) => n.pos.side === e).map(([n, r]) => ({ k: n, y: z.y + r.pos.y / 100 * z.h - q.h / 2 })).sort((n, r) => n.y - r.y);
      let a = -1 / 0;
      for (const n of t) {
        const r = Math.max(n.y, a + q.h + 10, 96);
        s[n.k] = Math.min(r, B.h - q.h - 70), a = s[n.k];
      }
    }
    return s;
  }
  update(s, e) {
    var u;
    const t = performance.now(), a = Math.min((t - this.last) / 1e3, 0.1);
    if (this.last = t, s.level !== this.lastLevel) {
      const l = this.lastLevel;
      this.led.setAttribute("class", `led led-${s.level}`), this.halo.setAttribute("fill", `var(--twin-${s.level === "normal" ? "ok" : s.level === "incident" ? "warn" : "crit"})`), this.lastLevel = s.level, l && !this.reduced && this.wave(s.level === "normal" ? "ok" : s.level === "incident" ? "warn" : "crit", s.level === "normal");
    }
    const n = Je(this.model, s), r = this.reduced ? 100 : 1;
    this.fx.heat = O(this.fx.heat, n.heat, a, 2.5 * r), this.fx.surge = O(this.fx.surge, n.surge, a, 4 * r), this.fx.wet = O(this.fx.wet, n.wet, a, 2 * r), this.fx.cool = O(this.fx.cool, n.cooling, a, 1.6 * r);
    const o = Object.values(this.fx).map((l) => l.toFixed(2)).join() + (n.powerOff ? "o" : "");
    if (o !== this.fxSig) {
      this.fxSig = o;
      for (const [l, d] of Object.entries(this.fx)) this.svg.style.setProperty(`--${l}`, d.toFixed(3));
      this.svg.classList.toggle("off", n.powerOff);
    }
    this.reduced || (this.zap(t, a, n.surge), n.glitch > 0 && t > this.glitchUntil && Math.random() < 0.02 + 0.05 * n.glitch && (this.glitchUntil = t + 80 + Math.random() * 160), this.svg.classList.toggle("glitching", t < this.glitchUntil));
    const c = H(s, this.pack);
    this.battFill.setAttribute("width", String(Math.max(0, 40 * c))), this.battFill.setAttribute("class", `batt-fill${c < 0.2 ? " low" : ""}`), this.battTxt.textContent = `${R(c * 100, c < 0.995 ? 1 : 0)}%`;
    for (const [l, d] of Object.entries(this.tags)) {
      const h = s.sensors[l], p = (u = s.lastMsg) == null ? void 0 : u.readings[l];
      p === void 0 ? (d.shown = null, d.val.textContent = "—") : (d.shown = d.shown === null || this.reduced ? p : O(d.shown, p, a, 7), Math.abs(d.shown - p) < 0.5 * 10 ** -d.decimals && (d.shown = p), d.val.textContent = R(d.shown, d.decimals));
      const f = e[l], v = `${h.suspect ? "suspect" : f === "critical" ? "crit" : f === "incident" ? "warn" : ""}${n.glitchSensor === l ? " glitch" : ""}`;
      d.g.dataset.cls !== v && (d.g.dataset.cls = v, d.g.setAttribute("class", `tag ${v}`), d.port.setAttribute("class", `port ${v}`), d.note.textContent = h.suspect ? "SUSPECT ?" : "");
    }
    this.syncEmitters(s.causes);
  }
  /** Surcharge : décharges électriques brèves autour du boîtier, plus fréquentes quand le courant monte. */
  zap(s, e, t) {
    for (const f of this.arcs) f.until && s > f.until && (f.until = 0, f.path.removeAttribute("class"));
    if (t < 0.04 || Math.random() > e * (1.5 + 14 * t)) return;
    const a = this.arcs.find((f) => !f.until);
    if (!a) return;
    const n = z, r = Math.random() < 0.5, o = r ? n.x : n.x + n.w, c = n.y + 30 + Math.random() * (n.h - 60), u = [...this.emitters.values()].find((f) => f.dataset.kind === "bolt");
    let l = o + (r ? -1 : 1) * (30 + Math.random() * 40), d = c + (Math.random() - 0.5) * 60;
    if (u && Math.random() < 0.5) {
      const f = G[Number(u.dataset.slot)];
      l = f.x, d = f.y - 20;
    }
    let h = `M${o} ${c}`;
    const p = 7;
    for (let f = 1; f <= p; f++) {
      const v = f / p, m = f === p ? 0 : (Math.random() - 0.5) * 22 * Math.sin(Math.PI * v);
      h += ` L${(o + (l - o) * v + m).toFixed(1)} ${(c + (d - c) * v + m).toFixed(1)}`;
    }
    a.path.setAttribute("d", h), a.path.setAttribute("class", "on"), a.until = s + 70 + Math.random() * 90;
  }
  /** Onde au sol lors d'un changement d'état ; double et verte au retour à la normale. */
  wave(s, e) {
    const t = z.x + z.w / 2, a = z.y + z.h + 14;
    for (const n of e ? [0, 0.22] : [0]) {
      const r = document.createElementNS(F, "ellipse");
      r.setAttribute("class", `wave wave-${s}`), r.setAttribute("cx", String(t)), r.setAttribute("cy", String(a)), r.setAttribute("rx", "60"), r.setAttribute("ry", "9"), r.style.animationDelay = `${n}s`, this.waves.appendChild(r), setTimeout(() => r.remove(), 1600 + n * 1e3);
    }
    e && this.flash(this.svg.querySelector(".device"));
  }
  syncEmitters(s) {
    for (const [e, t] of this.emitters)
      s.includes(e) || (t.remove(), this.emitters.delete(e));
    s.forEach((e) => {
      if (this.emitters.has(e)) return;
      const t = this.pack.causes[e];
      if (!t) return;
      const a = new Set([...this.emitters.values()].map((l) => Number(l.dataset.slot))), n = G.findIndex((l, d) => !a.has(d)), { x: r, y: o } = G[n < 0 ? 0 : n], c = document.createElementNS(F, "g");
      c.setAttribute("class", "emitter"), c.dataset.slot = String(n < 0 ? 0 : n), c.dataset.kind = t.icon, c.dataset.target = `cause:${e}`, c.setAttribute("tabindex", "0"), c.setAttribute("role", "button"), c.setAttribute("aria-label", `Retirer la perturbation « ${t.label} »`), c.style.transformOrigin = `${r}px ${o}px`, c.innerHTML = `
        <circle class="landing" cx="${r}" cy="${o}" r="24"/>
        ${this.fxSvg(t.icon, r, o)}
        <circle class="disc" cx="${r}" cy="${o}" r="24"/>
        <g class="glyph" transform="translate(${r - 12} ${o - 12})"><path d="${Ge(t.icon)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
        <text class="elab" x="${r}" y="${o + 42}" text-anchor="middle">${w(t.label)}</text>
        <text class="erm" x="${r}" y="${o + 56}" text-anchor="middle">toucher pour retirer</text>`;
      const u = () => this.onRemoveCause(e);
      c.addEventListener("click", u), c.addEventListener("keydown", (l) => {
        (l.key === "Enter" || l.key === " ") && (l.preventDefault(), u());
      }), this.emittersG.appendChild(c), this.emitters.set(e, c), this.flash(c);
    });
  }
  /** Particules liées à la nature de la perturbation. */
  fxSvg(s, e, t) {
    const a = [0, 0.6, 1.2];
    return s === "heat" ? a.map((n, r) => `<path class="fx fx-heat" style="animation-delay:${n}s" d="M${e - 14 + r * 14} ${t - 30} q5 -6 0 -12 q-5 -6 0 -12"/>`).join("") : s === "water" ? a.map((n, r) => `<circle class="fx fx-water" style="animation-delay:${n}s" cx="${e - 12 + r * 12}" cy="${t + 34}" r="2.6"/>`).join("") : s === "bolt" ? a.map((n, r) => `<path class="fx fx-bolt" style="animation-delay:${n / 2}s" d="M${e + 30} ${t - 18 + r * 14} l6 4 -5 3 6 4"/>`).join("") : `<circle class="fx fx-generic" cx="${e}" cy="${t - 34}" r="4"/>`;
  }
  /** Onde radio : une par émission réelle de l'objet. Pointillés rouges si le paquet est perdu. */
  pulse(s, e) {
    var a;
    if (e) return;
    for (const n of [0, 0.17]) {
      const r = document.createElementNS(F, "circle");
      r.setAttribute("class", `pulse${s ? " lost" : ""}${n ? " echo" : ""}`), r.setAttribute("cx", String(j.x)), r.setAttribute("cy", String(j.y)), r.setAttribute("r", "10"), r.style.animationDelay = `${n}s`, this.pulses.appendChild(r), setTimeout(() => r.remove(), 1500 + n * 1e3);
    }
    const t = this.svg.querySelector(".ant-tip");
    if (t == null || t.classList.remove("tx"), (a = t == null ? void 0 : t.getBBox) == null || a.call(t), t == null || t.classList.add("tx", ...s ? ["lost"] : []), !s) for (const n of Object.values(this.tags)) this.blink(n.port);
    if (s) {
      const n = document.createElementNS(F, "text");
      n.setAttribute("class", "lost-x"), n.setAttribute("x", String(j.x + 16)), n.setAttribute("y", String(j.y - 10)), n.textContent = "paquet perdu", this.pulses.appendChild(n), setTimeout(() => n.remove(), 1500);
    }
  }
  blink(s) {
    var e;
    s.classList.remove("read"), (e = s.getBBox) == null || e.call(s), s.classList.add("read");
  }
  /** Met en évidence un élément (pour le guide ou le site hôte) : `led`, `sensor:<id>`, `cause:<id>`. */
  highlight(s) {
    var t;
    let e = null;
    s === "led" ? e = this.led : s.startsWith("sensor:") ? e = ((t = this.tags[s.slice(7)]) == null ? void 0 : t.g) ?? null : s.startsWith("cause:") && (e = this.emitters.get(s.slice(6)) ?? null), e && this.flash(e);
  }
  flash(s) {
    var e;
    s.classList.remove("flash"), (e = s.getBBox) == null || e.call(s), s.classList.add("flash"), setTimeout(() => s.classList.remove("flash"), 900);
  }
  setSlow(s) {
    this.svg.classList.toggle("slowmo", s);
  }
  get el() {
    return this.svg;
  }
  dispose() {
    this.svg.remove();
  }
  reset() {
    for (const s of this.emitters.values()) s.remove();
    this.emitters.clear(), this.pulses.innerHTML = "", this.waves.innerHTML = "", this.lastLevel = null;
  }
}
const Qe = (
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
.palette .ov-h { margin-top: 10px; }
.overshoot {
  display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 6px 10px;
  border-radius: 14px; border: 1px solid color-mix(in srgb, var(--twin-crit) 55%, var(--twin-line));
  background: color-mix(in srgb, var(--twin-crit) 10%, var(--twin-surface)); color: var(--twin-ink);
  font-size: 12.5px; font-weight: 700; text-align: center; transition: border-color .15s, transform .15s, background-color .15s;
}
.overshoot small { font-weight: 500; font-size: 11px; color: var(--twin-muted); line-height: 1.3; }
.overshoot .ic {
  width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
  background: color-mix(in srgb, var(--twin-crit) 18%, var(--twin-surface-2)); color: var(--twin-crit);
}
.overshoot:hover { border-color: var(--twin-crit); background: color-mix(in srgb, var(--twin-crit) 18%, var(--twin-surface)); transform: translateY(-1px); }
.log .k-auto, .log .k-overshoot { color: var(--twin-crit); font-weight: 600; }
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
  .overshoot { flex: 1 1 100%; flex-direction: row; justify-content: center; gap: 8px; }
  .overshoot small { display: none; }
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
), he = "et-si.view", Ze = [1, 10, 60], X = "et-si.guide", et = 200;
function I(i, s) {
  try {
    if (s === void 0) return localStorage.getItem(i);
    localStorage.setItem(i, s);
  } catch {
  }
  return null;
}
class tt extends HTMLElement {
  constructor() {
    super();
    b(this, "_pack", $e);
    b(this, "rt");
    b(this, "scene");
    b(this, "viewMode", "2d");
    b(this, "viewToken", 0);
    b(this, "root");
    b(this, "raf", 0);
    b(this, "lastFrame", 0);
    b(this, "lastSlow", 0);
    b(this, "pal");
    b(this, "sig", {});
    b(this, "guideIdx", -1);
    b(this, "forkOpen", !1);
    b(this, "pausedBeforeFork", !1);
    b(this, "scrubbing", !1);
    b(this, "reduced", !1);
    b(this, "unsub", null);
    /** Valeurs affichées dans le panneau « Mesures » : elles glissent vers la dernière lecture. */
    b(this, "shownMeas", {});
    b(this, "lastFast", 0);
    b(this, "slowShown", !1);
    b(this, "alertIds", /* @__PURE__ */ new Set());
    this.root = this.attachShadow({ mode: "open" });
  }
  static get observedAttributes() {
    return ["seed"];
  }
  get pack() {
    return this._pack;
  }
  set pack(e) {
    this._pack = e, this.isConnected && this.mount();
  }
  connectedCallback() {
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, this.mount();
  }
  disconnectedCallback() {
    var e, t;
    cancelAnimationFrame(this.raf), (e = this.unsub) == null || e.call(this), (t = this.scene) == null || t.dispose();
  }
  attributeChangedCallback() {
    this.isConnected && this.mount();
  }
  // ---------------------------------------------------------------- API publique
  on(e) {
    return this.rt.on(e);
  }
  getContext() {
    return this.rt.getContext();
  }
  request(e, t) {
    if (e === "fork" && Array.isArray(t) && this.openFork(t[0], t[1]), e === "action" && typeof t == "string") {
      const a = this.root.querySelector(`[data-act="${CSS.escape(t)}"]`);
      a == null || a.focus(), a == null || a.classList.add("reco");
    }
  }
  highlight(e) {
    this.scene.highlight(e);
  }
  // ---------------------------------------------------------------- Montage
  mount() {
    var o, c;
    cancelAnimationFrame(this.raf), (o = this.unsub) == null || o.call(this), (c = this.scene) == null || c.dispose();
    const e = Number(this.getAttribute("seed"));
    if (this.rt = new He(this._pack, Number.isFinite(e) && this.hasAttribute("seed") ? e : void 0), this.scene = this.make2D(), this.viewMode = "2d", this.sig = {}, this.shownMeas = {}, this.alertIds = /* @__PURE__ */ new Set(), this.slowShown = !1, this.forkOpen = !1, this.render(), !this.reduced) {
      const u = this.$(".app");
      u.classList.add("intro"), setTimeout(() => u.classList.remove("intro"), 1800);
    }
    this.unsub = this.rt.on((u) => this.onEvent(u));
    const t = I(X);
    this.setGuide(t === "done" ? -1 : 0), (I(he) ?? (!this.reduced && this.clientWidth >= 760 ? "3d" : "2d")) === "3d" ? this.setView("3d") : this.renderViewSwitch(), this.lastFrame = performance.now();
    const r = (u) => {
      this.rt.advance((u - this.lastFrame) / 1e3), this.lastFrame = u, this.renderFast(), u - this.lastSlow > et && (this.lastSlow = u, this.renderSlow()), this.raf = requestAnimationFrame(r);
    };
    this.raf = requestAnimationFrame(r);
  }
  /** Heure affichée : heure du musée si le pack en a une, sinon temps écoulé (T+). */
  clk(e, t = !1) {
    const a = this._pack.sim.clockStartS;
    return a === void 0 ? t ? ce(e).slice(2) : ce(e) : Ve(a + e, !t);
  }
  $(e) {
    return this.root.querySelector(e);
  }
  render() {
    const e = this._pack, t = Object.entries(e.causes).map(
      ([n, r]) => `
        <button class="cause" data-cause="${n}" aria-pressed="false" title="${w(r.hint)}">
          <span class="ic">${L(r.icon, 20)}</span>${w(r.label)}
        </button>`
    ).join(""), a = Object.entries(e.sensors).map(
      ([n, r]) => `
        <div class="meas" data-meas="${n}">
          <span class="n">${w(r.label)}</span><span class="v">— ${w(r.unit)}</span>
          <canvas aria-hidden="true"></canvas>
        </div>`
    ).join("");
    this.root.innerHTML = `
      <style>${Qe}</style>
      <div class="app" part="app">
        <header class="head">
          <div class="brand">
            <div class="mark">${L("fork", 22)}</div>
            <div><h2>Et si ?</h2><p>${w(e.meta.objectName)} · ${w(e.meta.tagline)}</p></div>
          </div>
          <span class="pill lvl-normal" id="level" role="status" aria-label="État de l’objet"></span>
          <span class="sim-badge" title="Toutes les mesures affichées sont simulées : aucun matériel n’est connecté.">SIMULÉ</span>
          <span class="clock" id="clock" aria-label="Temps simulé"></span>
          <div class="speed" role="group" aria-label="Vitesse de la simulation">
            <button id="play"></button>
            ${Ze.map((n) => `<button data-speed="${n}" aria-pressed="false" aria-label="Vitesse fois ${n}">×${n}</button>`).join("")}
          </div>
          <button class="ghost" id="guideBtn">${L("question", 16)}Guide</button>
          <button class="ghost" id="resetBtn">${L("reset", 16)}Recommencer</button>
        </header>

        <section class="palette" aria-label="Perturbations à poser dans la scène">
          <h3>Perturber</h3>
          ${t}
          ${e.overshoot ? `<h3 class="ov-h">Tester le seuil</h3>
          <button class="overshoot" id="overshootBtn" title="${w(e.overshoot.hint)}">
            <span class="ic">${L("critical", 20)}</span>Simuler un dépassement
            <small>${w(e.overshoot.label)}</small>
          </button>` : ""}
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
            ${a}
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
      </div>`, this.$("#view").prepend(this.scene.el), this.pal = de(this), this.bindControls(), this.bindMicro(), this.renderSlow(), this.renderFast();
  }
  // ---------------------------------------------------------------- Vue 2D / 3D
  make2D() {
    return new Ke(this._pack, (e) => this.rt.input({ type: "removeCause", id: e }), this.reduced);
  }
  /** Remplace la vue avec une transition : l'ancienne se dissout, la nouvelle se matérialise. */
  swapView(e) {
    const t = this.$("#view"), a = this.scene;
    if (this.scene = e, t.prepend(e.el), this.slowShown = !1, this.reduced || !a) {
      a == null || a.dispose();
      return;
    }
    a.el.classList.add("view-leave"), e.el.classList.add("view-enter"), t.classList.add("swapping"), setTimeout(() => {
      a.dispose(), e.el.classList.remove("view-enter"), t.classList.remove("swapping");
    }, 650);
  }
  /** Bascule de représentation. La 3D (Three.js) n'est téléchargée qu'au premier passage en 3D. */
  async setView(e) {
    const t = ++this.viewToken, a = this.$("#view");
    if (e === this.viewMode && this.scene) {
      a.classList.remove("loading"), this.renderViewSwitch();
      return;
    }
    let n;
    if (e === "3d") {
      a.classList.add("loading");
      try {
        const { Scene3D: r } = await import("./scene3d-D9uvsEtR.js");
        if (t !== this.viewToken) return;
        n = new r(this._pack, (o) => this.rt.input({ type: "removeCause", id: o }), de(this), this.reduced);
      } catch (r) {
        if (console.warn("[et-si] 3D indisponible, retour à la 2D", r), a.classList.remove("loading"), a.dataset.failed = "1", this.announce("La vue 3D n’est pas disponible sur cet appareil : affichage en 2D.", !1), this.viewMode === "2d") {
          this.renderViewSwitch();
          return;
        }
        e = "2d", n = this.make2D();
      }
      a.classList.remove("loading");
    } else
      n = this.make2D();
    this.swapView(n), this.viewMode = e, this.renderViewSwitch();
  }
  renderViewSwitch() {
    const e = this.$("#view");
    e.dataset.mode = this.viewMode, this.root.querySelectorAll("[data-view]").forEach((t) => {
      t.setAttribute("aria-pressed", String(t.dataset.view === this.viewMode)), t.dataset.view === "3d" && e.dataset.failed === "1" && (t.disabled = !0, t.title = "WebGL indisponible sur cet appareil");
    });
  }
  // ---------------------------------------------------------------- Contrôles
  bindControls() {
    var n;
    this.$("#play").addEventListener("click", () => {
      this.forkOpen || (this.rt.paused = !this.rt.paused, this.renderControls());
    }), this.root.querySelectorAll("[data-speed]").forEach(
      (r) => r.addEventListener("click", () => {
        this.rt.speed = Number(r.dataset.speed), this.renderControls();
      })
    ), this.$("#resetBtn").addEventListener("click", () => {
      this.closeFork(!1), this.rt.reset(), this.scene.reset(), this.sig = {};
    }), this.$("#guideBtn").addEventListener("click", () => this.setGuide(0)), (n = this.root.querySelector("#overshootBtn")) == null || n.addEventListener("click", () => {
      this.forkOpen && this.closeFork(!1), this.rt.overshoot(), this.renderControls();
    }), this.root.querySelectorAll("[data-view]").forEach(
      (r) => r.addEventListener("click", () => {
        const o = r.dataset.view;
        I(he, o), this.setView(o);
      })
    ), this.root.querySelectorAll("[data-cause]").forEach((r) => this.bindChip(r));
    const e = this.$("#scrub"), t = this.$(".track .cursor"), a = () => {
      const r = Number(e.min), o = Number(e.max), c = Number(e.value);
      t.style.display = "block", t.style.left = `${(c - r) / Math.max(o - r, 1) * 100}%`, t.querySelector("b").textContent = this.clk(c);
    };
    e.addEventListener("pointerdown", () => this.scrubbing = !0), e.addEventListener("focus", () => this.scrubbing = !0), e.addEventListener("input", a), e.addEventListener("change", () => {
      const r = Number(e.value);
      t.style.display = "none", this.scrubbing = !1, r < this.rt.state.t - 1 && this.rt.rewind(r);
    }), e.addEventListener("blur", () => {
      this.scrubbing = !1, t.style.display = "none";
    }), this.$("#alerts").addEventListener("click", (r) => this.onActionClick(r)), this.$("#actions").addEventListener("click", (r) => this.onActionClick(r)), this.$("#decision").addEventListener("click", (r) => this.onDecisionClick(r)), this.$("#fork").addEventListener("click", (r) => this.onForkClick(r)), this.$("#guide").addEventListener("click", (r) => {
      r.target.closest("[data-guide-skip]") && (I(X, "done"), this.setGuide(-1));
    }), this.root.addEventListener("keydown", (r) => {
      r.key === "Escape" && (this.forkOpen ? this.closeFork(!0) : this.rt.pendingDecision && this.rt.dismissDecision());
    });
  }
  /** Micro-interactions : onde lumineuse qui part du point de clic sur chaque bouton. */
  bindMicro() {
    this.reduced || this.root.addEventListener("pointerdown", (e) => {
      const t = e, a = t.target.closest("button, select");
      if (!a || a.disabled || a.tagName === "SELECT" || a.classList.contains("elab3d")) return;
      const n = a.getBoundingClientRect(), r = Math.hypot(n.width, n.height) * 2, o = document.createElement("span");
      o.className = "ripple", o.style.cssText = `width:${r}px;height:${r}px;left:${t.clientX - n.left - r / 2}px;top:${t.clientY - n.top - r / 2}px`, a.appendChild(o), setTimeout(() => o.remove(), 650);
    });
  }
  /** Injection : une perturbation s'envole de sa pastille et plonge dans la scène. */
  inject(e) {
    var m;
    if (this.reduced) return;
    const t = this.$(`[data-cause="${CSS.escape(e)}"] .ic`), a = this.$("#view");
    if (!t || !a) return;
    const n = this.$(".app").getBoundingClientRect(), r = t.getBoundingClientRect(), o = a.getBoundingClientRect(), c = r.left + r.width / 2 - n.left, u = r.top + r.height / 2 - n.top, l = o.left + o.width / 2 - n.left, d = o.top + o.height * 0.62 - n.top, h = document.createElement("div");
    h.className = "orb", h.innerHTML = L(((m = this._pack.causes[e]) == null ? void 0 : m.icon) ?? "bolt", 16), this.$(".app").appendChild(h);
    const p = (c + l) / 2, f = Math.min(u, d) - 70, v = [];
    for (let y = 0; y <= 12; y++) {
      const x = y / 12, k = (1 - x) ** 2 * c + 2 * (1 - x) * x * p + x * x * l, T = (1 - x) ** 2 * u + 2 * (1 - x) * x * f + x * x * d, A = x < 0.85 ? 1 + 0.25 * Math.sin(x * Math.PI) : 1.2 - (x - 0.85) * 7;
      v.push({ transform: `translate(${k}px, ${T}px) translate(-50%, -50%) scale(${Math.max(0.1, A)})`, opacity: x > 0.9 ? 0 : 1 });
    }
    h.animate(v, { duration: 620, easing: "cubic-bezier(.45,0,.25,1)" }).onfinish = () => {
      h.remove();
      const y = this.$("#stage");
      y.classList.remove("impact"), y.offsetWidth, y.classList.add("impact");
    };
  }
  /** Perturbation : glisser-déposer dans la scène, ou simple clic / Entrée (alternative accessible). */
  bindChip(e) {
    const t = e.dataset.cause;
    let a = null, n = null, r = !1;
    const o = this.$("#stage"), c = (l, d) => {
      const h = o.getBoundingClientRect();
      return l >= h.left && l <= h.right && d >= h.top && d <= h.bottom;
    };
    e.addEventListener("pointerdown", (l) => {
      a = { x: l.clientX, y: l.clientY }, r = !1, e.setPointerCapture(l.pointerId);
    }), e.addEventListener("pointermove", (l) => {
      a && (!r && Math.hypot(l.clientX - a.x, l.clientY - a.y) > 6 && (r = !0, n = document.createElement("div"), n.className = "drag-ghost", n.innerHTML = `${L(this._pack.causes[t].icon, 16)}${w(this._pack.causes[t].label)}`, this.$(".app").appendChild(n)), n && (n.style.left = `${l.clientX}px`, n.style.top = `${l.clientY}px`, o.classList.toggle("drop", c(l.clientX, l.clientY))));
    });
    const u = (l, d) => {
      r && !d && c(l.clientX, l.clientY) && this.toggleCause(t, !0), n == null || n.remove(), n = null, o.classList.remove("drop"), a = null;
    };
    e.addEventListener("pointerup", (l) => u(l, !1)), e.addEventListener("pointercancel", (l) => u(l, !0)), e.addEventListener("click", () => {
      if (r) {
        r = !1;
        return;
      }
      this.toggleCause(t);
    });
  }
  toggleCause(e, t = !1) {
    const a = this._pack.causes[e];
    a && (!a.fault && !t && this.rt.state.causes.includes(e) ? this.rt.input({ type: "removeCause", id: e }) : this.rt.input({ type: "addCause", id: e }));
  }
  onActionClick(e) {
    const t = e.target.closest("button");
    t && (t.dataset.act && this.rt.input({ type: "action", id: t.dataset.act }), t.dataset.cancel && this.rt.input({ type: "cancelAction", id: t.dataset.cancel }));
  }
  // ---------------------------------------------------------------- Événements du jumeau
  onEvent(e) {
    var t;
    switch (this.dispatchEvent(new CustomEvent("twin-event", { detail: e, bubbles: !0, composed: !0 })), e.type) {
      case "telemetry":
        this.scene.pulse(!1, this.reduced);
        break;
      case "packet.lost":
        this.scene.pulse(!0, this.reduced);
        break;
      case "alert.raised":
        this.announce(`${e.level === "critical" ? "Critique" : "Incident"} : ${e.title}. ${e.message}`, e.level === "critical");
        break;
      case "cause.added":
        this.inject(e.id);
        break;
      case "overshoot": {
        if (this.announce(`Dépassement simulé : ${((t = this._pack.overshoot) == null ? void 0 : t.label) ?? ""}.`, !0), this.reduced) break;
        const a = this.$("#stage");
        a.classList.remove("impact"), a.offsetWidth, a.classList.add("impact");
        break;
      }
      case "action.auto":
        this.announce(`Réflexe automatique de l’objet : ${C(this._pack, e.id)}.`, !0);
        break;
      case "state.changed": {
        if (this.reduced) break;
        const a = this.$("#stage");
        a.classList.remove("recover", "alarm"), a.offsetWidth, a.classList.add(e.to === "normal" ? "recover" : "alarm");
        break;
      }
      case "decision.requested":
        this.sig.decision = "", this.announce(`Décision à prendre : ${e.title}. Le temps ralentit.`, !1);
        break;
      case "rewound":
        this.$("#decision").hidden = !0, this.scene.reset(), this.sig = {};
        break;
    }
    if (this.guideIdx >= 0) {
      const a = this._pack.guide[this.guideIdx];
      a && a.until === e.type && this.setGuide(this.guideIdx + 1);
    }
  }
  announce(e, t) {
    const a = this.$(t ? "#liveA" : "#live");
    a.textContent = "", requestAnimationFrame(() => a.textContent = e);
  }
  setGuide(e) {
    const t = this.$("#guide"), a = this._pack.guide;
    if (e < 0 || e >= a.length) {
      this.guideIdx = -1, t.hidden = !0, e >= a.length && I(X, "done");
      return;
    }
    this.guideIdx = e;
    const n = a[e].until === "manual";
    t.hidden = !1, t.innerHTML = `<b>${e + 1}/${a.length}</b><span>${w(a[e].text)}</span><button data-guide-skip>${n ? "Terminer" : "Passer le guide"}</button>`;
  }
  // ---------------------------------------------------------------- Rendu
  sensorLevels() {
    var t, a;
    const e = {};
    for (const n of Object.keys(this._pack.sensors)) e[n] = null;
    for (const n of this._pack.rules)
      if ((t = this.rt.state.alerts[n.id]) != null && t.active)
        for (const r of [n.when.sensor, (a = n.also) == null ? void 0 : a.sensor])
          r && (!e[r] || D[n.level] > D[e[r]]) && (e[r] = n.level);
    return e;
  }
  renderFast() {
    var r, o, c;
    const e = this.rt.state, t = performance.now(), a = Math.min((t - (this.lastFast || t)) / 1e3, 0.1);
    this.lastFast = t, this.$("#clock").innerHTML = `<b>${this.clk(e.t)}</b>`;
    const n = this.$("#stage");
    n.classList.toggle("slow", this.rt.slowMo), n.dataset.level = e.level, this.slowShown !== this.rt.slowMo && (this.slowShown = this.rt.slowMo, (o = (r = this.scene).setSlow) == null || o.call(r, this.rt.slowMo)), this.scene.update(e, this.sensorLevels());
    for (const [u, l] of Object.entries(this._pack.sensors)) {
      const d = (c = e.lastMsg) == null ? void 0 : c.readings[u], h = this.$(`[data-meas="${u}"] .v`);
      if (!h) continue;
      if (d === void 0) {
        this.shownMeas[u] = null, h.textContent = `— ${l.unit}`;
        continue;
      }
      const p = this.shownMeas[u];
      let f = p == null || this.reduced ? d : p + (d - p) * (1 - Math.exp(-a * 7));
      Math.abs(f - d) < 0.5 * 10 ** -l.decimals && (f = d), p != null && Math.abs(d - p) >= 10 ** -l.decimals && h.dataset.trend !== (d > p ? "up" : "down") && (h.dataset.trend = d > p ? "up" : "down"), f === d && delete h.dataset.trend, this.shownMeas[u] = f, h.textContent = `${R(f, l.decimals)} ${l.unit}`;
    }
  }
  renderSlow() {
    this.renderControls(), this.renderLevel(), this.renderAlerts(), this.renderActions(), this.renderMeasures(), this.renderLog(), this.renderTimeline(), this.renderDecision(), this.renderChips();
  }
  changed(e, t) {
    return this.sig[e] === t ? !1 : (this.sig[e] = t, !0);
  }
  renderControls() {
    const e = this.$("#play"), t = this.rt.paused;
    e.innerHTML = L(t ? "play" : "pause", 16), e.setAttribute("aria-label", t ? "Reprendre" : "Pause"), this.root.querySelectorAll("[data-speed]").forEach(
      (a) => a.setAttribute("aria-pressed", String(Number(a.dataset.speed) === this.rt.speed))
    );
  }
  renderLevel() {
    const e = this.rt.state.level;
    if (!this.changed("level", e)) return;
    const t = this.$("#level");
    t.className = `pill lvl-${e}${this.reduced || !this.sig.levelSeen ? "" : " pop"}`, t.innerHTML = `${L(W[e], 16)}${Y[e]}`, this.sig.levelSeen = "1";
  }
  renderChips() {
    const e = this.rt.state.causes;
    this.changed("chips", e.join()) && this.root.querySelectorAll("[data-cause]").forEach((t) => {
      const a = e.includes(t.dataset.cause);
      t.setAttribute("aria-pressed", String(a));
    });
  }
  renderAlerts() {
    const e = this.rt.getContext(), t = new Set(e.actions), a = (u) => {
      var l;
      return u.startsWith("suspect:") ? "incident" : ((l = this._pack.rules.find((d) => d.id === u)) == null ? void 0 : l.level) ?? "incident";
    }, n = e.alerts.map((u) => ({ ...u, level: a(u.id) })).sort((u, l) => D[l.level] - D[u.level]), r = n.map((u) => u.id).join() + "|" + [...t].join();
    if (!this.changed("alerts", r)) return;
    const o = this.$("#alerts");
    if (!n.length) {
      o.innerHTML = `<div class="calm">${L("check", 18)}Tout est normal. Perturbe l’environnement pour voir l’objet réagir.</div>`;
      return;
    }
    const c = this.alertIds;
    this.alertIds = new Set(n.map((u) => u.id)), o.innerHTML = n.map((u) => {
      const l = u.recommend.find((d) => !t.has(d));
      return `<div class="alert lvl-${u.level}${c.has(u.id) ? "" : " fresh"}">
          ${L(W[u.level], 18, Y[u.level])}
          <div><div class="t">${w(u.title)}</div><div class="m">${w(u.message)}</div></div>
          ${l ? `<div class="act"><button class="btn reco" data-act="${w(l)}">Conseillé : ${w(C(this._pack, l))}</button></div>` : ""}
        </div>`;
    }).join("");
  }
  renderActions() {
    const e = this.rt.state, t = e.applied.join() + "|" + e.pending.map((a) => a.action).join();
    this.changed("actions", t) && (this.$("#actions").innerHTML = Object.entries(this._pack.actions).map(([a, n]) => {
      const r = e.applied.includes(a), o = e.pending.some((u) => u.action === a), c = r ? "en cours" : o ? "démarrage…" : "";
      return `<div class="action">
          <button class="btn" data-act="${a}" title="${w(n.hint)}" ${r || o ? "disabled" : ""}>${w(n.label)}</button>
          ${c ? `<span class="state">${c}</span><button class="ghost" data-cancel="${a}">Arrêter</button>` : ""}
        </div>`;
    }).join(""));
  }
  renderMeasures() {
    const e = this.rt.state, t = this.reduced ? null : 0.5 + 0.5 * Math.sin(performance.now() / 380);
    for (const n of Object.keys(this._pack.sensors)) {
      const r = this.$(`[data-meas="${n}"]`), o = e.sensors[n].suspect ? this.pal.warn : this.pal.accent;
      We(r.querySelector("canvas"), this.rt.series[n], e.t, 600, o, this.pal, t);
    }
    this.$("#rawBox").open && (this.$("#raw").textContent = e.lastMsg ? JSON.stringify(e.lastMsg, null, 2) : "Aucun message reçu pour l’instant.");
  }
  renderLog() {
    var r;
    const e = this.rt.log, t = e.length ? e[e.length - 1].t : -1, a = Number(((r = this.sig.log) == null ? void 0 : r.split("|")[0]) ?? e.length);
    if (!this.changed("log", `${e.length}|${t}`)) return;
    const n = Math.max(0, Math.min(e.length - a, 40));
    this.$("#log").innerHTML = e.slice(-40).reverse().map((o, c) => `<li${c < n ? ' class="fresh"' : ""}><time>${this.clk(o.t, !0)}</time><span class="k-${o.kind}${o.level ? ` l-${o.level}` : ""}">${w(o.text)}</span></li>`).join("");
  }
  renderTimeline() {
    const e = this.rt.state, t = this.rt.earliestT, a = Math.max(e.t, t + 60), n = this.$("#scrub");
    this.scrubbing || (n.min = String(Math.floor(t)), n.max = String(Math.ceil(a)), n.value = String(Math.floor(e.t)), n.setAttribute("aria-valuetext", this.clk(e.t)));
    const r = this.rt.log.map((o) => ({ t: o.t, kind: o.kind }));
    Ye(this.$(".track canvas"), this.rt.levelTrack, r, t, a, this.pal);
  }
  // ---------------------------------------------------------------- Moment de bascule
  renderDecision() {
    var l;
    const e = this.rt.pendingDecision, t = this.$("#decision");
    if (!e || this.forkOpen) {
      t.hidden || (t.hidden = !0), e || (this.sig.decision = "");
      return;
    }
    if (!this.changed("decision", e.alertId) && !t.hidden) return;
    const a = this._pack, n = e.options, r = e.recommended, o = n.includes("wait") && r !== "wait" ? "wait" : n.find((d) => d !== r) ?? r, c = (d, h) => `<select id="${d}" class="${d === "optA" ? "a" : "b"}" aria-label="${d === "optA" ? "Décision du futur A" : "Décision du futur B"}">${n.map((p) => `<option value="${w(p)}" ${p === h ? "selected" : ""}>${w(C(a, p))}</option>`).join("")}</select>`;
    t.innerHTML = `
      <div class="eyebrow">Moment de bascule · le temps ralentit</div>
      <h4 id="dTitle">${w(e.title)}</h4>
      <p>${w(e.message)}</p>
      <div class="advice">Conseil de l’objet : <b>${w(C(a, r))}</b>. ${w(((l = P(a, r)) == null ? void 0 : l.hint) ?? "")}</div>
      <div class="compare">${c("optA", r)}<span class="vs">CONTRE</span>${c("optB", o)}</div>
      <button class="primary" data-compare>${L("fork", 18)}Et si… ? Comparer deux futurs</button>
      <div class="row" style="margin-top:10px">
        ${n.map((d) => `<button class="btn${d === r ? " reco" : ""}" data-choose="${w(d)}">${w(C(a, d))}</button>`).join("")}
        <button class="link" data-later>Plus tard</button>
      </div>`;
    const u = t.hidden;
    t.hidden = !1, u && (this.$("[data-compare]").focus({ preventScroll: !0 }), t.scrollIntoView({ block: "nearest", behavior: this.reduced ? "auto" : "smooth" }));
  }
  onDecisionClick(e) {
    const t = e.target.closest("button");
    t && (t.dataset.compare !== void 0 ? this.openFork(this.$("#optA").value, this.$("#optB").value) : t.dataset.choose ? this.rt.input({ type: "action", id: t.dataset.choose }) : t.dataset.later !== void 0 && this.rt.dismissDecision());
  }
  // ---------------------------------------------------------------- Futurs parallèles
  openFork(e, t) {
    if (this.forkOpen) return;
    this.forkOpen = !0, this.pausedBeforeFork = this.rt.paused, this.rt.paused = !0;
    const a = this.rt.compare(e, t);
    this.$("#decision").hidden = !0, this.renderFork(a);
  }
  renderFork(e) {
    const t = this._pack, a = this.$("#fork"), n = t.world[e.focus], r = t.rules.filter((g) => g.when.kind === "threshold" && t.sensors[g.when.sensor].measures === e.focus).map((g) => ({ v: (g.when.kind === "threshold" ? g.when.above ?? g.when.below : 0) ?? 0, level: g.level }));
    let o = 1 / 0, c = -1 / 0;
    for (const g of [...e.a.trace, ...e.b.trace])
      o = Math.min(o, g.v), c = Math.max(c, g.v);
    for (const g of r)
      g.v <= c * 1.35 + 1 && (c = Math.max(c, g.v));
    const u = Math.max((c - o) * 0.1, 1), l = {
      min: Math.max(Math.floor(o - u), n.min ?? -1 / 0),
      max: Math.min(Math.ceil(c + u), n.max ?? 1 / 0)
    }, d = (g, $) => {
      const M = t.kpis.find((N) => N.id === g);
      return M.compute === "timeToCritical" ? $ === null ? "jamais" : `après ${E($)}` : $ === null ? "—" : M.format === "duration" ? $ < 0.5 ? "aucun" : E($) : M.format === "percent" ? `${R($, M.decimals ?? 0)} %` : `${R($, M.decimals ?? 0)}${M.unit ? ` ${M.unit}` : ""}`;
    }, h = t.kpis.map((g, $) => {
      const M = e.a.kpis[g.id], N = e.b.kpis[g.id], ee = Ie(g, M, N), te = (we, ie) => `<td class="v${ee === ie ? " best" : ""}">${d(g.id, we)}${ee === ie ? '<span class="sr"> (meilleur sur ce critère)</span>' : ""}</td>`;
      return `<tr class="reveal" style="animation-delay:${this.reduced ? 0 : 1.7 + $ * 0.09}s"><th scope="row">${w(g.label)}</th>${te(M, "a")}${te(N, "b")}</tr>`;
    }).join(""), p = C(t, e.a.action), f = C(t, e.b.action), v = (g) => `<span class="pill lvl-${g}">${L(W[g], 14)}${Y[g]}</span>`, m = this.reduced ? "" : `<div class="split" aria-hidden="true">
          <svg viewBox="0 0 400 200" preserveAspectRatio="none">
            <path class="trunk" pathLength="1" vector-effect="non-scaling-stroke" d="M0 100 L170 100"/>
            <path class="br ba" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 45 400 45"/>
            <path class="br bb" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 155 400 155"/>
          </svg>
          <i class="node"></i>
          <b class="lbl la">A</b><b class="lbl lb">B</b>
        </div>`;
    a.innerHTML = `${m}
      <div class="fork-head">
        <div>
          <h3 id="fTitle" tabindex="-1">Et si… ? Deux futurs à partir de ${this.clk(e.t0)}</h3>
          <p>${w(n.label)} sur les ${E(e.horizonS)} à venir. Le présent est en pause.</p>
        </div>
        <button class="ghost" data-fork-close>${L("close", 16)}Revenir</button>
      </div>
      <div class="futures">
        <div class="future fa">
          <div class="fh"><div><small>FUTUR A</small><h4>${w(p)}</h4></div>${v(e.a.finalLevel)}</div>
          <canvas id="cA" role="img" aria-label="Évolution de ${w(n.label)} si : ${w(p)}"></canvas>
        </div>
        <div class="future fb">
          <div class="fh"><div><small>FUTUR B</small><h4>${w(f)}</h4></div>${v(e.b.finalLevel)}</div>
          <canvas id="cB" role="img" aria-label="Évolution de ${w(n.label)} si : ${w(f)}"></canvas>
        </div>
      </div>
      <table class="kpis">
        <thead><tr><th scope="col">Bilan sur ${E(e.horizonS)}</th><th scope="col" class="ca">A · ${w(p)}</th><th scope="col" class="cb">B · ${w(f)}</th></tr></thead>
        <tbody>${h}</tbody>
      </table>
      <p class="fork-foot">Mêmes conditions de départ, même hasard : seule la décision change. ● = meilleur sur ce critère. Pas de verdict automatique : chaque option a un coût, à toi de trancher.</p>
      <div class="fork-actions">
        <button class="primary pa" data-apply="${w(e.a.action)}">Appliquer A : ${w(p)}</button>
        <button class="primary pb" data-apply="${w(e.b.action)}">Appliquer B : ${w(f)}</button>
      </div>`, a.hidden = !1, this.$("#fTitle").focus({ preventScroll: !0 });
    const y = this.$("#cA"), x = this.$("#cB"), k = (g) => {
      ue(y, e.a.trace, e.horizonS, l, r, n.unit, g, this.pal, E), ue(x, e.b.trace, e.horizonS, l, r, n.unit, g, this.pal, E);
    };
    if (this.reduced) {
      k(1);
      return;
    }
    k(0);
    const T = performance.now() + 750, A = (g) => {
      if (!this.forkOpen) return;
      const $ = Math.min(1, Math.max(0, (g - T) / 1400));
      k(1 - (1 - $) ** 2), $ < 1 && requestAnimationFrame(A);
    };
    requestAnimationFrame(A);
  }
  onForkClick(e) {
    const t = e.target.closest("button");
    t && (t.dataset.apply ? (this.closeFork(!1), this.rt.applyFuture(t.dataset.apply)) : t.dataset.forkClose !== void 0 && this.closeFork(!0));
  }
  closeFork(e) {
    var t;
    this.forkOpen && (this.forkOpen = !1, this.rt.paused = this.pausedBeforeFork, this.$("#fork").hidden = !0, this.sig.decision = "", e && (this.renderDecision(), (t = this.$("[data-compare]")) == null || t.focus({ preventScroll: !0 })));
  }
}
customElements.get("et-si-twin") || customElements.define("et-si-twin", tt);
const st = {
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
export {
  tt as E,
  He as T,
  Ue as a,
  O as b,
  H as c,
  w as e,
  R as f,
  Ge as i,
  st as n,
  Je as r,
  $e as v
};
