var qe = Object.defineProperty;
var je = (i, s, e) => s in i ? qe(i, s, { enumerable: !0, configurable: !0, writable: !0, value: e }) : i[s] = e;
var b = (i, s, e) => je(i, typeof s != "symbol" ? s + "" : s, e);
const I = { normal: 0, incident: 1, critical: 2 };
function ue(i, s) {
  return (((i.sim.clockStartS ?? 0) + s) % 86400 + 86400) % 86400;
}
const pe = /* @__PURE__ */ new WeakMap();
function ze(i, s) {
  if (!i.length) return 0;
  let e = pe.get(i);
  if (!e) {
    const t = [...i].sort((o, r) => o[0] - r[0]), a = t[0], n = t[t.length - 1];
    e = [[n[0] - 86400, n[1]], ...t, [a[0] + 86400, a[1]]], pe.set(i, e);
  }
  for (let t = 1; t < e.length; t++) {
    const [a, n] = e[t];
    if (s <= a) {
      const [o, r] = e[t - 1];
      return a === o ? n : r + (n - r) * (s - o) / (a - o);
    }
  }
  return e[e.length - 1][1];
}
const M = 3600, ke = {
  meta: {
    objectName: "Gardien de vitrine",
    setting: "museum",
    tagline: "Balise de conservation · salle 3, vitrine 07",
    pitch: "Il manque au musée un gardien qui voit ce que l’œil ne voit pas : la dose de lumière, la chaleur et l’air sec qui abîment lentement une pièce fragile. Le Gardien de vitrine les mesure en continu, alerte au bon moment et fait comparer deux décisions avant de choisir."
  },
  // Départ à 10 h 30, musée ouvert de 10 h à 18 h. ×10 par défaut : une heure de musée défile en 6 minutes.
  sim: { dt: 0.5, defaultSpeed: 10, slowMotion: 0.1, forkHorizonS: 3600, seed: 2026, clockStartS: 10.5 * M },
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
        [9.6 * M, 0],
        [9.75 * M, 50],
        [11 * M, 51],
        [13.5 * M, 54],
        [16 * M, 51],
        [17.9 * M, 50],
        [18 * M, 0]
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
      profile: [[0, 19.7], [7 * M, 19.5], [10 * M, 20.2], [15.5 * M, 21.2], [19 * M, 20.6], [23 * M, 19.9]],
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
      profile: [[0, 49.6], [10 * M, 50], [15 * M, 51.6], [19 * M, 50.8]],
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
      dailyReset: { atS: 6 * M, value: 0 }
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
    { text: "Le Gardien veille sur la vitrine 07. Ses quatre mesures arrivent par radio, ici, toutes les minutes.", until: "next", target: "measures" },
    { text: "Déclenche un danger : « Simuler un dépassement » envoie 340 lx d’un coup sur la pièce.", until: "cause.added", target: "overshoot" },
    { text: "Le Gardien s’alarme : lumière rouge, signal sonore, une émission toutes les 5 s. Il va te demander quoi faire…", until: "decision.requested" },
    { text: "Volet, store ou spots ? Avant de choisir, compare : « Comparer deux futurs ».", until: "fork.opened", target: "compare" },
    { text: "Même instant, même hasard : seule la décision change. Applique un futur. Sans réponse 3 min, le Gardien ferme lui-même le volet.", until: "fork.applied" },
    { text: "Bonus : « Panne du luxmètre ». Le Gardien comprendra-t-il que c’est son capteur qui ment ?", until: "sensor.suspect", target: "cause:fault" },
    { text: "Fais glisser la frise pour remonter le temps et rejouer une autre décision.", until: "manual", target: "timeline" }
  ],
  overshoot: {
    label: "soleil direct, 340 lx sur la pièce",
    hint: "Amène tout de suite 340 lx sur la pièce (seuil critique : 250 lx) pour voir le Gardien réagir.",
    set: { lux: 340 },
    causes: ["sun"]
  }
}, Ee = ["fr", "en", "ar"];
let V = "fr";
function Oe(i) {
  return V = Ee.includes(i ?? "") ? i : "fr", V;
}
function Pe(i = V) {
  return i === "ar";
}
function Re() {
  return V === "en" ? "en-US" : "fr-FR";
}
const $e = {
  // Niveaux
  "lvl.normal": "Normal",
  "lvl.incident": "Vigilance",
  "lvl.critical": "Danger",
  "lvl.recover": "Récupération",
  // En-tête du composant
  brand: "Et si ?",
  levelAria: "État de l’objet",
  sim: "SIMULÉ",
  simTitle: "Toutes les mesures affichées sont simulées : aucun matériel n’est connecté.",
  clockAria: "Temps simulé",
  speedAria: "Vitesse de la simulation",
  speedX: "Vitesse fois {n}",
  guide: "Guide",
  guideTitle: "Comment tester, pas à pas",
  reset: "Recommencer",
  play: "Reprendre",
  pause: "Pause",
  soundOnAria: "Couper le son des alertes",
  soundOffAria: "Activer le son des alertes",
  soundOnTitle: "Son des alertes activé",
  soundOffTitle: "Son des alertes coupé",
  // Palette
  paletteAria: "Perturbations à poser dans la scène",
  perturb: "Perturber",
  testThreshold: "Tester le seuil",
  overshoot: "Simuler un dépassement",
  // Scène
  stageAria: "Scène du jumeau numérique",
  viewAria: "Représentation de l’objet",
  loading3d: "Chargement de la 3D…",
  webglNA: "WebGL indisponible sur cet appareil",
  no3d: "La vue 3D n’est pas disponible sur cet appareil : affichage en 2D.",
  no3dLite: "WebGL refusé par ce navigateur ({r}) : 3D simplifiée, sans accélération graphique.",
  // Colonne latérale
  situation: "Situation",
  act: "Agir",
  measures: "Mesures reçues par radio",
  raw: "Dernier message radio (format MQTT)",
  noMsg: "Aucun message reçu pour l’instant.",
  log: "Journal",
  calm: "Tout est normal. Perturbe l’environnement pour voir l’objet réagir.",
  advised: "Conseillé : {a}",
  running: "en cours",
  starting: "démarrage…",
  stop: "Arrêter",
  // Frise
  timeline: "Frise du temps",
  timelineHint: "Fais glisser pour revenir en arrière et rejouer une décision",
  scrubAria: "Remonter le temps",
  // Annonces
  "ann.overshoot": "Dépassement simulé : {label}.",
  "ann.reflex": "Réflexe automatique de l’objet : {a}.",
  "ann.decision": "Décision à prendre : {t}. Le temps ralentit.",
  "ann.alert": "{lvl} : {t}. {m}",
  // Guide
  "g.k": "Comment tester",
  "g.step": "Étape {i} sur {n}",
  "g.next": "Suivant",
  "g.skip": "Passer",
  "g.done": "Terminer",
  // Décision
  "d.eyebrow": "Moment de bascule · le temps ralentit",
  "d.advice": "Conseil de l’objet :",
  "d.vs": "CONTRE",
  "d.optA": "Décision du futur A",
  "d.optB": "Décision du futur B",
  "d.compare": "Et si… ? Comparer deux futurs",
  "d.later": "Plus tard",
  // Futurs
  "f.title": "Et si… ? Deux futurs à partir de {t}",
  "f.sub": "{v} sur les {d} à venir. Le présent est en pause.",
  "f.back": "Revenir",
  "f.a": "FUTUR A",
  "f.b": "FUTUR B",
  "f.aria": "Évolution de {v} si : {a}",
  "f.bilan": "Bilan sur {d}",
  "f.best": "(meilleur sur ce critère)",
  "f.foot": "Mêmes conditions de départ, même hasard : seule la décision change. ● = meilleur sur ce critère. Pas de verdict automatique : chaque option a un coût, à toi de trancher.",
  "f.applyA": "Appliquer A : {a}",
  "f.applyB": "Appliquer B : {a}",
  "k.never": "jamais",
  "k.after": "après {d}",
  "k.none": "aucun",
  // Formats
  "u.s": "s",
  "u.min": "min",
  "u.h": "h",
  day: "J+",
  now: "maintenant",
  // Vues
  "v.aria2d": "Jumeau numérique : {n}",
  "v.aria3d": "Jumeau numérique en 3D : {n}. Fais glisser pour tourner autour.",
  "v.remove": "Retirer la perturbation « {l} »",
  "v.tapRemove": "toucher pour retirer",
  "v.removeShort": "retirer",
  "v.suspect": "SUSPECT ?",
  "v.lost": "paquet perdu",
  "v.print": "Tirage original · vitrine 07",
  // Moteur
  "e.wait": "Attendre",
  "e.waitHint": "Ne rien faire pour l’instant et laisser la situation évoluer.",
  "e.recal": "Recalibrer le capteur {s}",
  "e.recalHint": "Remet le capteur à zéro. Si c’était une panne, les mesures redeviennent fiables.",
  "e.suspect": "Capteur {s} suspect",
  "e.frozen": "Valeur figée depuis {n} s alors qu’un capteur réel varie toujours un peu",
  "e.jump": "Saut de {v} {u} en 2 s, physiquement impossible",
  "e.peersCalm": "{r}. Les autres capteurs sont calmes : panne capteur probable, pas un vrai danger.",
  "e.peersMove": "{r}. D’autres mesures bougent aussi : à vérifier sur place.",
  // Journal
  "l.alert": "{t} : {m}",
  "l.clear": "Fin d’alerte : {t}",
  "l.decision": "Décision demandée : {t}",
  "l.cause": "Perturbation : {c}",
  "l.causeOff": "Perturbation supprimée : {c}",
  "l.scheduled": "Action lancée : {a} (effet différé)",
  "l.action": "Action : {a}",
  "l.cancel": "Action arrêtée : {a}",
  "l.auto": "Réflexe automatique : {a} (aucune réponse depuis {n} min)",
  "l.overshoot": "Dépassement simulé : {c}",
  "l.rewind": "Retour dans le temps : reprise à {n} s"
}, Be = {
  "lvl.normal": "Normal",
  "lvl.incident": "Watch",
  "lvl.critical": "Danger",
  "lvl.recover": "Recovering",
  brand: "What if?",
  levelAria: "Device status",
  sim: "SIMULATED",
  simTitle: "Every reading shown is simulated: no hardware is connected.",
  clockAria: "Simulated time",
  speedAria: "Simulation speed",
  speedX: "Speed times {n}",
  guide: "Guide",
  guideTitle: "How to test it, step by step",
  reset: "Restart",
  play: "Resume",
  pause: "Pause",
  soundOnAria: "Mute alert sounds",
  soundOffAria: "Turn alert sounds on",
  soundOnTitle: "Alert sounds on",
  soundOffTitle: "Alert sounds muted",
  paletteAria: "Disturbances to drop into the scene",
  perturb: "Disturb",
  testThreshold: "Test the threshold",
  overshoot: "Simulate an overshoot",
  stageAria: "Digital twin scene",
  viewAria: "Device view",
  loading3d: "Loading 3D…",
  webglNA: "WebGL is not available on this device",
  no3d: "The 3D view is not available on this device: showing 2D.",
  no3dLite: "WebGL refused by this browser ({r}): simplified 3D, without graphics acceleration.",
  situation: "Situation",
  act: "Act",
  measures: "Readings received by radio",
  raw: "Last radio message (MQTT format)",
  noMsg: "No message received yet.",
  log: "Log",
  calm: "All is normal. Disturb the environment to see the device react.",
  advised: "Advised: {a}",
  running: "running",
  starting: "starting…",
  stop: "Stop",
  timeline: "Timeline",
  timelineHint: "Drag to go back in time and replay a decision",
  scrubAria: "Go back in time",
  "ann.overshoot": "Simulated overshoot: {label}.",
  "ann.reflex": "Automatic reflex of the device: {a}.",
  "ann.decision": "Decision needed: {t}. Time slows down.",
  "ann.alert": "{lvl}: {t}. {m}",
  "g.k": "How to test",
  "g.step": "Step {i} of {n}",
  "g.next": "Next",
  "g.skip": "Skip",
  "g.done": "Finish",
  "d.eyebrow": "Tipping point · time slows down",
  "d.advice": "The device advises:",
  "d.vs": "VERSUS",
  "d.optA": "Decision for future A",
  "d.optB": "Decision for future B",
  "d.compare": "What if…? Compare two futures",
  "d.later": "Later",
  "f.title": "What if…? Two futures from {t}",
  "f.sub": "{v} over the next {d}. The present is paused.",
  "f.back": "Back",
  "f.a": "FUTURE A",
  "f.b": "FUTURE B",
  "f.aria": "{v} over time if: {a}",
  "f.bilan": "Outcome over {d}",
  "f.best": "(best on this criterion)",
  "f.foot": "Same starting point, same randomness: only the decision changes. ● = best on this criterion. No automatic verdict: every option has a cost, the call is yours.",
  "f.applyA": "Apply A: {a}",
  "f.applyB": "Apply B: {a}",
  "k.never": "never",
  "k.after": "after {d}",
  "k.none": "none",
  "u.s": "s",
  "u.min": "min",
  "u.h": "h",
  day: "D+",
  now: "now",
  "v.aria2d": "Digital twin: {n}",
  "v.aria3d": "3D digital twin: {n}. Drag to orbit around it.",
  "v.remove": "Remove the disturbance “{l}”",
  "v.tapRemove": "tap to remove",
  "v.removeShort": "remove",
  "v.suspect": "SUSPECT?",
  "v.lost": "packet lost",
  "v.print": "Original print · case 07",
  "e.wait": "Wait",
  "e.waitHint": "Do nothing for now and let the situation evolve.",
  "e.recal": "Recalibrate the {s} sensor",
  "e.recalHint": "Resets the sensor. If it was a fault, readings become reliable again.",
  "e.suspect": "Suspect {s} sensor",
  "e.frozen": "Value frozen for {n} s, while a real sensor always varies a little",
  "e.jump": "Jump of {v} {u} in 2 s, physically impossible",
  "e.peersCalm": "{r}. The other sensors are calm: probably a sensor fault, not a real danger.",
  "e.peersMove": "{r}. Other readings are moving too: check on site.",
  "l.alert": "{t}: {m}",
  "l.clear": "Alert over: {t}",
  "l.decision": "Decision requested: {t}",
  "l.cause": "Disturbance: {c}",
  "l.causeOff": "Disturbance removed: {c}",
  "l.scheduled": "Action started: {a} (delayed effect)",
  "l.action": "Action: {a}",
  "l.cancel": "Action stopped: {a}",
  "l.auto": "Automatic reflex: {a} (no answer for {n} min)",
  "l.overshoot": "Simulated overshoot: {c}",
  "l.rewind": "Back in time: resuming at {n} s"
}, Ie = {
  "lvl.normal": "عادي",
  "lvl.incident": "يقظة",
  "lvl.critical": "خطر",
  "lvl.recover": "تعافٍ",
  brand: "ماذا لو؟",
  levelAria: "حالة الجهاز",
  sim: "محاكاة",
  simTitle: "كل القياسات المعروضة محاكاة: لا يوجد أي جهاز حقيقي متصل.",
  clockAria: "الزمن المحاكى",
  speedAria: "سرعة المحاكاة",
  speedX: "السرعة ×{n}",
  guide: "الدليل",
  guideTitle: "طريقة التجربة خطوة بخطوة",
  reset: "إعادة البدء",
  play: "استئناف",
  pause: "إيقاف مؤقت",
  soundOnAria: "كتم صوت التنبيهات",
  soundOffAria: "تشغيل صوت التنبيهات",
  soundOnTitle: "صوت التنبيهات مفعّل",
  soundOffTitle: "صوت التنبيهات مكتوم",
  paletteAria: "اضطرابات يمكن إضافتها إلى المشهد",
  perturb: "اضطرابات",
  testThreshold: "اختبار العتبة",
  overshoot: "محاكاة تجاوز العتبة",
  stageAria: "مشهد التوأم الرقمي",
  viewAria: "طريقة عرض الجهاز",
  loading3d: "جارٍ تحميل العرض ثلاثي الأبعاد…",
  webglNA: "تقنية WebGL غير متاحة على هذا الجهاز",
  no3d: "العرض ثلاثي الأبعاد غير متاح على هذا الجهاز: يُعرض المشهد ثنائي الأبعاد.",
  no3dLite: "رفض هذا المتصفح تقنية WebGL ‏({r}): عرض ثلاثي الأبعاد مبسّط دون تسريع رسومي.",
  situation: "الوضع",
  act: "التصرف",
  measures: "القياسات المستقبَلة لاسلكيًا",
  raw: "آخر رسالة لاسلكية (بصيغة MQTT)",
  noMsg: "لم تصل أي رسالة بعد.",
  log: "السجل",
  calm: "كل شيء عادي. أضف اضطرابًا إلى البيئة لترى كيف يتفاعل الجهاز.",
  advised: "المقترح: {a}",
  running: "قيد التنفيذ",
  starting: "جارٍ البدء…",
  stop: "إيقاف",
  timeline: "الخط الزمني",
  timelineHint: "اسحب للعودة بالزمن وإعادة تجربة قرار",
  scrubAria: "العودة بالزمن",
  "ann.overshoot": "تجاوز محاكى: {label}.",
  "ann.reflex": "ردّ فعل تلقائي من الجهاز: {a}.",
  "ann.decision": "قرار مطلوب: {t}. الزمن يتباطأ.",
  "ann.alert": "{lvl}: {t}. {m}",
  "g.k": "طريقة التجربة",
  "g.step": "الخطوة {i} من {n}",
  "g.next": "التالي",
  "g.skip": "تخطٍّ",
  "g.done": "إنهاء",
  "d.eyebrow": "لحظة الحسم · الزمن يتباطأ",
  "d.advice": "نصيحة الجهاز:",
  "d.vs": "مقابل",
  "d.optA": "قرار المستقبل أ",
  "d.optB": "قرار المستقبل ب",
  "d.compare": "ماذا لو…؟ قارن بين مستقبلين",
  "d.later": "لاحقًا",
  "f.title": "ماذا لو…؟ مستقبلان انطلاقًا من {t}",
  "f.sub": "{v} خلال {d} القادمة. الحاضر متوقف مؤقتًا.",
  "f.back": "رجوع",
  "f.a": "المستقبل أ",
  "f.b": "المستقبل ب",
  "f.aria": "تطور {v} في حال: {a}",
  "f.bilan": "الحصيلة خلال {d}",
  "f.best": "(الأفضل في هذا المعيار)",
  "f.foot": "نفس ظروف البداية ونفس العشوائية: القرار وحده يتغير. ● = الأفضل في هذا المعيار. لا حكم تلقائي: لكل خيار ثمن، والقرار لك.",
  "f.applyA": "تطبيق أ: {a}",
  "f.applyB": "تطبيق ب: {a}",
  "k.never": "أبدًا",
  "k.after": "بعد {d}",
  "k.none": "لا شيء",
  "u.s": "ث",
  "u.min": "د",
  "u.h": "س",
  day: "ي+",
  now: "الآن",
  "v.aria2d": "التوأم الرقمي: {n}",
  "v.aria3d": "التوأم الرقمي ثلاثي الأبعاد: {n}. اسحب للدوران حوله.",
  "v.remove": "إزالة الاضطراب «{l}»",
  "v.tapRemove": "المس للإزالة",
  "v.removeShort": "إزالة",
  "v.suspect": "مشبوه؟",
  "v.lost": "حزمة مفقودة",
  "v.print": "طبعة أصلية · الخزانة 07",
  "e.wait": "الانتظار",
  "e.waitHint": "عدم فعل أي شيء الآن وترك الوضع يتطور.",
  "e.recal": "إعادة معايرة مستشعر {s}",
  "e.recalHint": "يعيد ضبط المستشعر. إن كان عطلًا، تعود القياسات موثوقة.",
  "e.suspect": "مستشعر {s} مشبوه",
  "e.frozen": "قيمة ثابتة منذ {n} ث، بينما يتغير المستشعر الحقيقي دائمًا قليلًا",
  "e.jump": "قفزة بمقدار {v} {u} في ثانيتين، وهذا مستحيل فيزيائيًا",
  "e.peersCalm": "{r}. المستشعرات الأخرى هادئة: على الأرجح عطل في المستشعر وليس خطرًا حقيقيًا.",
  "e.peersMove": "{r}. قياسات أخرى تتحرك أيضًا: يجب التحقق في المكان.",
  "l.alert": "{t}: {m}",
  "l.clear": "انتهاء التنبيه: {t}",
  "l.decision": "قرار مطلوب: {t}",
  "l.cause": "اضطراب: {c}",
  "l.causeOff": "إزالة اضطراب: {c}",
  "l.scheduled": "بدء إجراء: {a} (أثر مؤجل)",
  "l.action": "إجراء: {a}",
  "l.cancel": "إيقاف إجراء: {a}",
  "l.auto": "ردّ فعل تلقائي: {a} (لا ردّ منذ {n} د)",
  "l.overshoot": "تجاوز محاكى: {c}",
  "l.rewind": "عودة بالزمن: الاستئناف عند {n} ث"
}, Ne = { fr: $e, en: Be, ar: Ie };
function p(i, s) {
  let e = Ne[V][i] ?? $e[i] ?? i;
  if (s) for (const [t, a] of Object.entries(s)) e = e.split(`{${t}}`).join(String(a));
  return e;
}
function N(i, s) {
  if (i.actions[s]) return i.actions[s];
  if (s === "wait")
    return { label: p("e.wait"), hint: p("e.waitHint"), effects: [] };
  if (s.startsWith("recalibrate:")) {
    const e = s.slice(12), t = i.sensors[e];
    return t ? {
      label: p("e.recal", { s: t.label.toLowerCase() }),
      hint: p("e.recalHint"),
      effects: [{ kind: "repairSensor", sensor: e }]
    } : void 0;
  }
}
function L(i, s) {
  var e;
  return ((e = N(i, s)) == null ? void 0 : e.label) ?? s;
}
function se(i) {
  const s = i.rng = i.rng + 1831565813 | 0;
  let e = Math.imul(s ^ s >>> 15, 1 | s);
  return e = e + Math.imul(e ^ e >>> 7, 61 | e) ^ e, ((e ^ e >>> 14) >>> 0) / 4294967296;
}
function ne(i) {
  const s = Math.max(se(i), 1e-12), e = se(i);
  return Math.sqrt(-2 * Math.log(s)) * Math.cos(2 * Math.PI * e);
}
const Se = 60;
function Fe(i) {
  if (i.length < 11) return null;
  const s = Math.min(i.length, Se + 1), e = i[i.length - s];
  return (i[i.length - 1] - e) / (s - 1) * 60;
}
function He(i) {
  if (i.length < 2) return 0;
  const s = Math.min(i.length, Se + 1);
  return Math.abs(i[i.length - 1] - i[i.length - s]);
}
function he(i, s) {
  return s.above !== void 0 ? i > s.above : s.below !== void 0 ? i < s.below : !1;
}
function Ge(i, s, e) {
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
function fe(i, s, e, t) {
  const a = i.alerts[s];
  a != null && a.active && (a.active = !1, a.pendingSince = null, t.push({ type: "alert.cleared", t: i.t, id: s, title: e }));
}
function _e(i, s, e) {
  var t, a, n, o;
  for (const r of s.rules) {
    const c = (t = i.alerts)[a = r.id] ?? (t[a] = { active: !1, since: 0, pendingSince: null }), d = i.sensors[r.when.sensor];
    if (!d) continue;
    const l = !r.also || he(((n = i.sensors[r.also.sensor]) == null ? void 0 : n.value) ?? NaN, r.also), u = r.also ? (o = i.sensors[r.also.sensor]) == null ? void 0 : o.suspect : !1;
    if (d.suspect || u) {
      fe(i, r.id, r.title, e), c.pendingSince = null;
      continue;
    }
    let f, h, m;
    const v = r.when;
    if (v.kind === "threshold") {
      const g = d.value;
      f = he(g, v), h = v.above !== void 0 ? g < v.above - v.hysteresis : g > (v.below ?? 0) + v.hysteresis, m = i.t <= i.forceRulesUntil ? 0 : v.forS;
    } else {
      const g = Fe(d.hist);
      f = g !== null && g > v.perMin, h = g === null || g < v.perMin * 0.5, m = v.forS ?? 0;
    }
    c.active ? (h || !l) && fe(i, r.id, r.title, e) : f && l ? (c.pendingSince ?? (c.pendingSince = i.t), i.t - c.pendingSince >= m && Ge(i, r, e)) : c.pendingSince = null;
  }
}
function We(i, s) {
  var t;
  let e = "normal";
  for (const a of s.rules)
    (t = i.alerts[a.id]) != null && t.active && I[a.level] > I[e] && (e = a.level);
  return e === "normal" && Object.values(i.sensors).some((a) => a.suspect) && (e = "incident"), e;
}
function me(i, s = i.sim.seed) {
  const e = {};
  for (const [o, r] of Object.entries(i.world)) e[o] = r.initial;
  const t = {};
  for (const [o, r] of Object.entries(i.world)) r.wander && (t[o] = 0);
  const a = {};
  for (const [o, r] of Object.entries(i.sensors)) {
    const c = e[r.measures];
    a[o] = { value: c, lagged: c, bias: 0, fault: null, hist: [], suspect: !1, suspectReason: "", quietUntil: 0, commandedAt: -1e9 };
  }
  const n = {};
  for (const o of Object.keys(i.costs)) n[o] = 0;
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
function K(i, s) {
  return Math.max(0, i.energyJ / (s.device.batteryWh * 3600));
}
function J(i) {
  return structuredClone(i);
}
const Ve = 120, Q = 15;
function Me(i, s = -1 / 0, e = 1 / 0) {
  return Math.min(e, Math.max(s, i));
}
function Ue(i, s) {
  var a;
  const e = {}, t = {};
  for (const n of i.applied)
    for (const o of ((a = N(s, n)) == null ? void 0 : a.effects) ?? [])
      o.kind === "rest" && (e[o.target] = o.value), o.kind === "rate" && (t[o.target] = (t[o.target] ?? 0) + o.rate);
  return { rest: e, rate: t };
}
function Xe(i, s, e) {
  var c;
  const { rest: t, rate: a } = Ue(i, s);
  for (const d of i.causes)
    for (const l of ((c = s.causes[d]) == null ? void 0 : c.effects) ?? []) a[l.target] = (a[l.target] ?? 0) + l.rate;
  const n = ue(s, i.t), o = ue(s, i.t - e), r = {};
  for (const [d, l] of Object.entries(s.world)) {
    const u = i.world[d];
    let f = t[d] ?? (l.profile ? ze(l.profile, n) : l.rest);
    if (l.wander) {
      const g = l.wander, k = i.wander[d] ?? 0;
      i.wander[d] = k - k / g.tauS * e + g.sigma * Math.sqrt(2 * e / g.tauS) * ne(i), f += i.wander[d] * (g.relative ? Math.max(0, f) / (l.rest || 1) : 1);
    }
    let h = (f - u) / l.tau + (a[d] ?? 0);
    for (const g of l.couplings ?? [])
      h += g.k * (g.raw ? i.world[g.from] : Math.max(0, i.world[g.from] - s.world[g.from].rest));
    let m = Me(u + h * e, l.min, l.max);
    const v = l.dailyReset;
    v && (o < n ? o < v.atS && v.atS <= n : v.atS > o || v.atS <= n) && (m = v.value), r[d] = m;
  }
  i.world = r;
}
function Ye(i, s, e, t) {
  for (const [a, n] of Object.entries(s.sensors)) {
    const o = i.sensors[a];
    o.lagged += (i.world[n.measures] - o.lagged) * Math.min(1, e / n.lagS), o.fault !== "stuck" && (o.value = Me(o.lagged + o.bias + n.noise * ne(i), n.min, n.max));
  }
  if (!(i.t < i.nextHistT)) {
    i.nextHistT += 1;
    for (const [a, n] of Object.entries(s.sensors)) {
      const o = i.sensors[a];
      if (o.hist.push(o.value), o.hist.length > Ve && o.hist.shift(), o.suspect || i.t < o.quietUntil) continue;
      const r = o.hist;
      let c = "";
      const d = r.length > 0 && (r[r.length - 1] === n.min || r[r.length - 1] === n.max);
      if (n.noise > 0 && !d && r.length >= Q && r.slice(-Q).every((v) => v === r[r.length - 1]))
        c = p("e.frozen", { n: Q });
      else if (r.length >= 3) {
        const v = Math.abs(r[r.length - 1] - r[r.length - 3]);
        v > n.plausibleRatePerS * 2 + 8 * n.noise && (c = p("e.jump", { v: v.toFixed(n.decimals), u: n.unit }));
      }
      if (!c) continue;
      const l = (n.peers ?? []).every((v) => {
        const g = s.sensors[v];
        if (!g) return !0;
        const k = i.sensors[v];
        return He(k.hist) < g.calmDelta || i.t - k.commandedAt <= 61;
      });
      o.suspect = !0, o.suspectReason = c, t.push({ type: "sensor.suspect", t: i.t, sensor: a, reason: c, peersCalm: l });
      const u = `suspect:${a}`, f = p("e.suspect", { s: n.label.toLowerCase() }), h = l ? p("e.peersCalm", { r: c }) : p("e.peersMove", { r: c });
      i.alerts[u] = { active: !0, since: i.t, pendingSince: null };
      const m = [`recalibrate:${a}`, "wait"];
      t.push({ type: "alert.raised", t: i.t, id: u, level: "incident", title: f, message: h, recommend: m }), t.push({ type: "decision.requested", t: i.t, alertId: u, title: f, message: h, options: m, recommended: m[0] });
    }
  }
}
function Je(i, s, e, t) {
  const a = s.device;
  if (i.energyJ = Math.max(0, i.energyJ - a.idleW * e), i.t < i.nextTxT || i.energyJ <= 0) return;
  if (i.energyJ = Math.max(0, i.energyJ - a.txCostJ), i.seq += 1, i.nextTxT = i.t + a.txPeriodS[i.level], se(i) < a.packetLoss) {
    t.push({ type: "packet.lost", t: i.t, seq: i.seq });
    return;
  }
  const n = {};
  for (const [o, r] of Object.entries(s.sensors)) {
    const c = 10 ** r.decimals;
    n[o] = Math.round(i.sensors[o].value * c) / c;
  }
  i.lastMsg = {
    device: a.id,
    ts: Math.round(i.t * 1e3),
    seq: i.seq,
    source: "sim",
    battery: Math.round(K(i, s) * 1e3) / 1e3,
    rssi: Math.round(a.rssi.base + a.rssi.noise * ne(i)),
    level: i.level,
    readings: n
  }, t.push({ type: "telemetry", t: i.t, msg: i.lastMsg });
}
function Ae(i, s, e, t) {
  const a = N(s, e);
  if (!a) return;
  let n = !1;
  for (const o of a.effects)
    if (o.kind === "removeCause")
      i.causes.includes(o.cause) && (i.causes = i.causes.filter((r) => r !== o.cause), t.push({ type: "cause.removed", t: i.t, id: o.cause }));
    else if (o.kind === "set") {
      o.target in i.world && (i.world[o.target] = o.value);
      for (const [r, c] of Object.entries(s.sensors))
        c.measures === o.target && (i.sensors[r].quietUntil = i.t + 5 * c.lagS + 3, i.sensors[r].commandedAt = i.t, i.sensors[r].hist = []);
    } else if (o.kind === "repairSensor") {
      const r = i.sensors[o.sensor];
      if (r) {
        r.fault = null, r.bias = 0, r.suspect = !1, r.suspectReason = "", r.hist = [], r.value = r.lagged;
        const c = i.alerts[`suspect:${o.sensor}`];
        c != null && c.active && (c.active = !1, t.push({ type: "alert.cleared", t: i.t, id: `suspect:${o.sensor}`, title: `Capteur ${s.sensors[o.sensor].label.toLowerCase()} suspect` }));
      }
    } else
      n = !0;
  for (const o of a.costs ?? [])
    o.once && (i.costs[o.key] = (i.costs[o.key] ?? 0) + o.once), o.perS && (n = !0);
  n && !i.applied.includes(e) && (i.applied = [...i.applied, e]), t.push({ type: "action.applied", t: i.t, id: e });
}
function re(i, s, e, t) {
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
      const a = N(s, e.id);
      if (!a) return;
      a.delayS ? (i.pending = [...i.pending.filter((n) => n.action !== e.id), { action: e.id, at: i.t + a.delayS }], t.push({ type: "action.scheduled", t: i.t, id: e.id })) : Ae(i, s, e.id, t);
      return;
    }
    case "overshoot": {
      const a = s.overshoot;
      if (!a) return;
      for (const [n, o] of Object.entries(a.set))
        if (n in i.world) {
          i.world[n] = o;
          for (const [r, c] of Object.entries(s.sensors)) {
            if (c.measures !== n) continue;
            const d = i.sensors[r];
            d.lagged = o, d.fault !== "stuck" && (d.value = o + d.bias), d.hist = [], d.quietUntil = i.t + 5 * c.lagS + 3;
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
function Ke(i, s, e) {
  for (const t of s.rules) {
    if (!t.auto) continue;
    const a = i.alerts[t.id];
    !(a != null && a.active) || a.autoDone || i.t - a.since < t.auto.afterS || (a.autoDone = !0, [...t.decisions ?? [], ...t.recommend].filter((o) => o !== "wait").some((o) => i.applied.includes(o) || i.pending.some((r) => r.action === o))) || (e.push({ type: "action.auto", t: i.t, id: t.auto.action, rule: t.id, afterS: t.auto.afterS }), re(i, s, { type: "action", id: t.auto.action }, e));
  }
}
function Te(i, s, e) {
  var n;
  const t = s.sim.dt;
  if (i.t += t, i.pending.length) {
    const o = i.pending.filter((r) => r.at <= i.t);
    if (o.length) {
      i.pending = i.pending.filter((r) => r.at > i.t);
      for (const r of o) Ae(i, s, r.action, e);
    }
  }
  Xe(i, s, t), Ye(i, s, t, e), _e(i, s, e), Ke(i, s, e);
  const a = We(i, s);
  a !== i.level && (e.push({ type: "state.changed", t: i.t, from: i.level, to: a }), i.level = a, i.nextTxT = Math.min(i.nextTxT, i.t)), Je(i, s, t, e);
  for (const o of i.applied)
    for (const r of ((n = N(s, o)) == null ? void 0 : n.costs) ?? [])
      r.perS && (i.costs[r.key] = (i.costs[r.key] ?? 0) + r.perS * t);
  i.level === "critical" && (i.critTime += t, i.firstCritT ?? (i.firstCritT = i.t));
}
const Qe = 180;
function ge(i, s, e, t, a) {
  const n = J(i), o = [], r = n.t, c = { ...n.costs }, d = n.critTime;
  re(n, s, { type: "action", id: e }, o);
  const l = { ...n.world };
  let u = n.level === "critical" ? 0 : null;
  const f = t / Qe;
  let h = r;
  const m = [];
  for (; n.t < r + t - 1e-9; ) {
    n.t >= h && (m.push({ t: n.t - r, v: n.world[a], level: n.level }), h += f), Te(n, s, o), o.length = 0;
    for (const g in n.world) n.world[g] > l[g] && (l[g] = n.world[g]);
    u === null && n.level === "critical" && (u = n.t - r);
  }
  m.push({ t: n.t - r, v: n.world[a], level: n.level });
  const v = {};
  for (const g of s.kpis) v[g.id] = Ze(g, n, s, { firstCrit: u, crit0: d, costs0: c, maxes: l });
  return { action: e, trace: m, kpis: v, finalLevel: n.level };
}
function Ze(i, s, e, t) {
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
      return K(s, e) * 100;
  }
}
function et(i, s, e, t, a, n = s.sim.forkHorizonS) {
  return {
    t0: i.t,
    horizonS: n,
    focus: a,
    a: ge(i, s, e, n, a),
    b: ge(i, s, t, n, a)
  };
}
function tt(i, s, e) {
  const t = (r) => r === null ? i.compute === "timeToCritical" ? 1 / 0 : NaN : r, a = t(s), n = t(e);
  if (Number.isNaN(a) || Number.isNaN(n)) return "tie";
  const o = Math.max(Math.abs(a), Math.abs(n), 1) * 0.01;
  return a === n || Number.isFinite(a) && Number.isFinite(n) && Math.abs(a - n) < o ? "tie" : (i.better === "lower" ? a < n : a > n) ? "a" : "b";
}
const it = 10, st = 1500, at = 1500, nt = 0.25;
class rt {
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
    this.pack = s, this.speed = s.sim.defaultSpeed, this.state = me(s, e), this.resetTracks();
  }
  reset(s = this.pack.sim.seed) {
    this.state = me(this.pack, s), this.log = [], this.pendingDecision = null, this.slowMo = !1, this.alertInfo.clear(), this.resetTracks(), this.emit({ type: "rewound", t: 0 });
  }
  resetTracks() {
    this.levelTrack = [{ t: 0, level: this.state.level }], this.series = {};
    for (const s of Object.keys(this.pack.sensors)) this.series[s] = [];
    this.snapshots = [{ t: 0, state: J(this.state) }];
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
    this.acc += Math.min(s, nt) * this.speed * e;
    const t = this.pack.sim.dt, a = [];
    for (; this.acc >= t; )
      this.acc -= t, Te(this.state, this.pack, a), this.state.t >= this.snapshots[this.snapshots.length - 1].t + it && (this.snapshots.push({ t: this.state.t, state: J(this.state) }), this.snapshots.length > st && this.snapshots.shift());
    this.dispatch(a);
  }
  input(s) {
    const e = [];
    re(this.state, this.pack, s, e), s.type === "action" && this.pendingDecision && (this.pendingDecision = null, this.slowMo = !1), this.dispatch(e);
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
    this.emit({ type: "fork.opened", t: this.state.t, a: s, b: e }), this.pushLog({ t: this.state.t, kind: "fork", text: `Comparaison : « ${L(this.pack, s)} » contre « ${L(this.pack, e)} »` });
    const a = et(this.state, this.pack, s, e, t);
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
    const e = this.pack.rules.find((o) => o.id === s);
    if (e) return this.pack.sensors[e.when.sensor].measures;
    const t = this.pack.rules.find((o) => {
      var r;
      return (r = this.state.alerts[o.id]) == null ? void 0 : r.active;
    });
    return t ? this.pack.sensors[t.when.sensor].measures : Object.keys(this.pack.world)[0];
  }
  /** Revient à l'instantané le plus proche avant `t`. Ce qui suivait est effacé : on repart de là. */
  rewind(s) {
    let e = this.snapshots[0];
    for (const t of this.snapshots) t.t <= s && (e = t);
    this.snapshots = this.snapshots.filter((t) => t.t <= e.t), this.state = J(e.state), this.acc = 0, this.log = this.log.filter((t) => t.t <= e.t), this.levelTrack = this.levelTrack.filter((t) => t.t <= e.t), this.levelTrack.length || (this.levelTrack = [{ t: 0, level: "normal" }]);
    for (const t of Object.keys(this.series)) this.series[t] = this.series[t].filter((a) => a.t <= e.t);
    this.pendingDecision = null, this.slowMo = !1, this.pushLog({ t: e.t, kind: "state", text: p("l.rewind", { n: Math.round(e.t) }) }), this.emit({ type: "rewound", t: e.t });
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
      battery: K(s, this.pack)
    };
  }
  alertDetails(s) {
    return this.alertInfo.get(s);
  }
  pushLog(s) {
    this.log.push(s), this.log.length > 500 && this.log.shift();
  }
  dispatch(s) {
    var t, a, n, o;
    const e = this.pack;
    for (const r of s) {
      switch (r.type) {
        case "telemetry":
          for (const [c, d] of Object.entries(r.msg.readings)) {
            const l = this.series[c];
            l.push({ t: r.t, v: d }), l.length > at && l.shift();
          }
          break;
        case "state.changed":
          this.levelTrack.push({ t: r.t, level: r.to });
          break;
        case "alert.raised":
          this.alertInfo.set(r.id, { title: r.title, message: r.message, recommend: r.recommend }), this.pushLog({ t: r.t, kind: "alert", level: r.level, text: p("l.alert", { t: r.title, m: r.message }) });
          break;
        case "alert.cleared":
          this.pushLog({ t: r.t, kind: "clear", text: p("l.clear", { t: r.title }) }), ((t = this.pendingDecision) == null ? void 0 : t.alertId) === r.id && (this.pendingDecision = null, this.slowMo = !1);
          break;
        case "decision.requested":
          this.pendingDecision = { alertId: r.alertId, title: r.title, message: r.message, options: r.options, recommended: r.recommended }, this.slowMo = !0, this.pushLog({ t: r.t, kind: "decision", text: p("l.decision", { t: r.title }) });
          break;
        case "cause.added":
          this.pushLog({ t: r.t, kind: "cause", text: p("l.cause", { c: ((a = e.causes[r.id]) == null ? void 0 : a.label) ?? r.id }) });
          break;
        case "cause.removed":
          this.pushLog({ t: r.t, kind: "cause", text: p("l.causeOff", { c: ((n = e.causes[r.id]) == null ? void 0 : n.label) ?? r.id }) });
          break;
        case "action.scheduled":
          this.pushLog({ t: r.t, kind: "action", text: p("l.scheduled", { a: L(e, r.id) }) });
          break;
        case "action.applied":
          this.pushLog({ t: r.t, kind: "action", text: p("l.action", { a: L(e, r.id) }) });
          break;
        case "action.cancelled":
          this.pushLog({ t: r.t, kind: "action", text: p("l.cancel", { a: L(e, r.id) }) });
          break;
        case "action.auto":
          this.pushLog({ t: r.t, kind: "auto", level: "critical", text: p("l.auto", { a: L(e, r.id), n: Math.round(r.afterS / 60) }) }), this.pendingDecision = null, this.slowMo = !1;
          break;
        case "overshoot":
          this.pushLog({ t: r.t, kind: "overshoot", level: "critical", text: p("l.overshoot", { c: ((o = e.overshoot) == null ? void 0 : o.label) ?? "" }) });
          break;
      }
      this.emit(r);
    }
  }
}
function R(i) {
  if (i === null) return p("k.never");
  const s = Math.round(i);
  if (s < 60) return `${s} ${p("u.s")}`;
  const e = Math.round(s / 60);
  if (e < 60) return `${e} ${p("u.min")}`;
  const t = Math.floor(e / 60), a = e % 60;
  return a ? `${t} ${p("u.h")} ${String(a).padStart(2, "0")}` : `${t} ${p("u.h")}`;
}
function ve(i) {
  const s = Math.floor(i), e = Math.floor(s / 3600), t = Math.floor(s % 3600 / 60), a = s % 60;
  return `T+${String(e).padStart(2, "0")}:${String(t).padStart(2, "0")}:${String(a).padStart(2, "0")}`;
}
function W(i, s = 0) {
  return i.toLocaleString(Re(), { minimumFractionDigits: s, maximumFractionDigits: s });
}
function ot(i, s = !0) {
  const e = Math.floor(i), t = Math.floor(e / 86400), a = (e % 86400 + 86400) % 86400, n = String(Math.floor(a / 3600)).padStart(2, "0"), o = String(Math.floor(a % 3600 / 60)).padStart(2, "0"), r = String(a % 60).padStart(2, "0"), c = s ? `${n}:${o}:${r}` : `${n}:${o}`;
  return t > 0 && s ? `${p("day")}${t} ${c}` : c;
}
function oe(i) {
  const s = i.clientWidth, e = i.clientHeight;
  if (!s || !e) return null;
  const t = Math.min(window.devicePixelRatio || 1, 2);
  (i.width !== Math.round(s * t) || i.height !== Math.round(e * t)) && (i.width = Math.round(s * t), i.height = Math.round(e * t));
  const a = i.getContext("2d");
  return a ? (a.setTransform(t, 0, 0, t, 0, 0), a.clearRect(0, 0, s, e), { ctx: a, w: s, h: e }) : null;
}
function Z(i) {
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
function ae(i, s) {
  return s === "critical" ? i.crit : s === "incident" ? i.warn : i.ok;
}
function lt(i, s, e, t, a, n, o = null) {
  const r = oe(i);
  if (!r) return;
  const { ctx: c, w: d, h: l } = r, u = e - t, f = s.filter((S) => S.t >= u);
  if (c.strokeStyle = n.line, c.lineWidth = 1, c.beginPath(), c.moveTo(0, l - 0.5), c.lineTo(d, l - 0.5), c.stroke(), f.length < 2) return;
  let h = 1 / 0, m = -1 / 0;
  for (const S of f)
    h = Math.min(h, S.v), m = Math.max(m, S.v);
  const v = Math.max((m - h) * 0.15, 0.5);
  h -= v, m += v;
  const g = (S) => (S - u) / t * d, k = (S) => l - 3 - (S - h) / (m - h) * (l - 6);
  c.strokeStyle = a, c.lineWidth = 1.75, c.lineJoin = "round", c.beginPath(), f.forEach((S, D) => D ? c.lineTo(g(S.t), k(S.v)) : c.moveTo(g(S.t), k(S.v))), c.stroke();
  const y = f[f.length - 1];
  c.fillStyle = a, c.beginPath(), c.arc(g(y.t), k(y.v), 2.5, 0, Math.PI * 2), c.fill(), o !== null && (c.globalAlpha = 0.18 + 0.22 * o, c.beginPath(), c.arc(g(y.t), k(y.v), 4 + 3 * o, 0, Math.PI * 2), c.fill(), c.globalAlpha = 1);
}
function be(i, s, e, t, a, n, o, r, c) {
  const d = oe(i);
  if (!d) return;
  const { ctx: l, w: u, h: f } = d, h = 40, m = 20, v = 8, g = 8, k = u - h - g, y = f - v - m, S = ($) => h + $ / e * k, D = ($) => v + y - ($ - t.min) / (t.max - t.min) * y;
  l.font = "11px ui-monospace, Consolas, monospace", l.fillStyle = r.muted, l.strokeStyle = r.line, l.lineWidth = 1, l.textBaseline = "middle", l.textAlign = "right";
  for (let $ = 0; $ <= 3; $++) {
    const T = t.min + (t.max - t.min) * $ / 3, w = Math.round(D(T)) + 0.5;
    l.beginPath(), l.moveTo(h, w), l.lineTo(u - g, w), l.stroke(), l.fillText(`${Math.round(T)}${n.length <= 2 ? n : ""}`, h - 6, w);
  }
  l.textAlign = "center", l.textBaseline = "top";
  for (let $ = 0; $ <= 3; $++) {
    const T = e * $ / 3;
    l.fillText($ === 0 ? p("now") : `+${c(T)}`, Math.min(Math.max(S(T), h + 30), u - g - 22), f - m + 5);
  }
  l.setLineDash([4, 4]);
  for (const $ of a)
    $.v < t.min || $.v > t.max || (l.strokeStyle = ae(r, $.level), l.lineWidth = 1.5, l.globalAlpha = 0.9, l.beginPath(), l.moveTo(h, D($.v)), l.lineTo(u - g, D($.v)), l.stroke());
  l.setLineDash([]), l.globalAlpha = 1;
  const q = e * o;
  l.lineWidth = 2.5, l.lineJoin = "round", l.lineCap = "round";
  for (let $ = 1; $ < s.length; $++) {
    const T = s[$ - 1], w = s[$];
    if (T.t > q) break;
    l.strokeStyle = ae(r, w.level), l.beginPath(), l.moveTo(S(T.t), D(T.v)), l.lineTo(S(Math.min(w.t, q)), D(w.t <= q ? w.v : T.v + (w.v - T.v) * (q - T.t) / (w.t - T.t))), l.stroke();
  }
}
function ct(i, s, e, t, a, n) {
  const o = oe(i);
  if (!o) return;
  const { ctx: r, w: c, h: d } = o, l = Math.max(a - t, 1), u = (h) => (h - t) / l * c, f = d / 2 - 5;
  r.fillStyle = n.line, r.fillRect(0, f, c, 10);
  for (let h = 0; h < s.length; h++) {
    const m = Math.max(s[h].t, t), v = h + 1 < s.length ? s[h + 1].t : a;
    v < t || (r.fillStyle = ae(n, s[h].level), r.globalAlpha = s[h].level === "normal" ? 0.45 : 0.9, r.fillRect(u(m), f, Math.max(u(v) - u(m), 1), 10));
  }
  r.globalAlpha = 1;
  for (const h of e) {
    if (h.t < t) continue;
    const m = u(h.t);
    h.kind === "decision" || h.kind === "fork" ? (r.fillStyle = h.kind === "fork" ? n.accent : n.warn, r.beginPath(), r.moveTo(m, f - 10), r.lineTo(m + 5, f - 5), r.lineTo(m, f), r.lineTo(m - 5, f - 5), r.closePath(), r.fill()) : (h.kind === "action" || h.kind === "cause") && (r.fillStyle = h.kind === "action" ? n.ink : n.muted, r.fillRect(m - 1, f + 12, 2, 8));
  }
}
const Le = {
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
  sound: "M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
  mute: "M4 9v6h4l5 4V5L8 9H4zM17 9l5 6M22 9l-5 6",
  next: "M5 12h14M13 6l6 6-6 6",
  signal: "M5 18a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0M11 12a2 2 0 0 1 2 0"
};
function A(i, s = 18, e) {
  const t = Le[i] ?? "M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0";
  return `<svg ${e ? `role="img" aria-label="${e}"` : 'aria-hidden="true"'} width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t}"/></svg>`;
}
function dt(i) {
  return Le[i] ?? "M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0";
}
const ee = { normal: "check", incident: "alert", critical: "critical" }, ut = { bolt: "surge", heat: "heat", water: "wet" };
function pt(i) {
  var n, o, r;
  const s = {};
  for (const c of Object.values(i.causes)) {
    const d = ut[c.icon], l = (o = (n = c.effects) == null ? void 0 : n[0]) == null ? void 0 : o.target;
    if (!d || !l || s[d]) continue;
    const u = (r = Object.entries(i.sensors).find(([, g]) => g.measures === l)) == null ? void 0 : r[0], f = i.world[l];
    if (!u || !f) continue;
    const h = i.rules.filter((g) => g.when.kind === "threshold" && g.when.sensor === u && g.when.above !== void 0).map((g) => ({ v: g.when.above, crit: g.level === "critical" })), m = h.filter((g) => g.crit).map((g) => g.v), v = m.length ? Math.min(...m) : h.length ? Math.max(...h.map((g) => g.v)) * 1.3 : f.max ?? f.rest * 2;
    s[d] = { sensor: u, rest: f.rest, span: Math.max(v - f.rest, 1e-6) };
  }
  const e = s.heat ? i.sensors[s.heat.sensor].measures : null, t = [], a = [];
  for (const [c, d] of Object.entries(i.actions))
    d.effects.some((l) => l.kind === "set" && l.value === 0) ? a.push(c) : d.effects.some((l) => l.kind === "rate" && l.rate < 0 && (!e || l.target === e)) && t.push({ id: c, delayS: d.delayS ?? 0 });
  return { channels: s, coolActions: t, offActions: a };
}
const we = (i) => i < 0 ? 0 : i > 1 ? 1 : i;
function ht(i, s) {
  const e = (o) => {
    const r = i.channels[o];
    if (!r) return 0;
    const c = s.sensors[r.sensor];
    return !c || c.suspect ? 0 : we((c.value - r.rest) / r.span);
  };
  let t = 0, a = null;
  for (const [o, r] of Object.entries(s.sensors)) {
    if (!r.fault) continue;
    const c = r.suspect ? 0.35 : 1;
    c > t && (t = c, a = o);
  }
  let n = 0;
  for (const o of i.coolActions)
    if (s.applied.includes(o.id)) n = 1;
    else {
      const r = s.pending.find((c) => c.action === o.id);
      r && o.delayS > 0 && (n = Math.max(n, 0.35 * we(1 - (r.at - s.t) / o.delayS)));
    }
  return {
    level: s.level,
    surge: e("surge"),
    heat: e("heat"),
    wet: e("wet"),
    glitch: t,
    glitchSensor: a,
    cooling: n,
    powerOff: i.offActions.some((o) => s.applied.includes(o))
  };
}
function F(i, s, e, t = 4) {
  return i + (s - i) * (1 - Math.exp(-e * t));
}
const B = "http://www.w3.org/2000/svg", X = { w: 640, h: 400 }, E = { x: 255, y: 100, w: 130, h: 215 }, z = { w: 168, h: 64 }, O = { x: 378, y: 44 }, te = [
  { x: 118, y: 342 },
  { x: 522, y: 342 },
  { x: 118, y: 62 },
  { x: 522, y: 62 },
  { x: 320, y: 368 }
];
function x(i) {
  return i.replace(/[&<>"']/g, (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]);
}
class ft {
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
    this.pack = s, this.onRemoveCause = e, this.reduced = t, this.model = pt(s), this.svg = document.createElementNS(B, "svg"), this.svg.setAttribute("class", t ? "scene" : "scene boot"), this.svg.setAttribute("viewBox", `0 0 ${X.w} ${X.h}`), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", p("v.aria2d", { n: s.meta.objectName })), this.build(), t || setTimeout(() => this.svg.classList.remove("boot"), 1700);
  }
  build() {
    const s = this.pack, e = E, t = this.layoutTags();
    let a = "", n = "", o = "";
    for (const [u, f] of Object.entries(s.sensors)) {
      const h = e.x + f.pos.x / 100 * e.w, m = e.y + f.pos.y / 100 * e.h, v = t[u], g = f.pos.side === "left", k = g ? 24 : X.w - 24 - z.w, y = g ? k + z.w : k, S = g ? y + 22 : y - 22;
      n += `<path class="leader" data-leader="${u}" d="M${h} ${m} H${S} L${S} ${v + z.h / 2} H${y}" fill="none"/>`, o += `<circle class="port-halo" cx="${h}" cy="${m}" r="13"/><circle class="port" data-port="${u}" cx="${h}" cy="${m}" r="7"/>`, a += `
        <g class="tag" data-tag="${u}" transform="translate(${k} ${v})">
          <rect width="${z.w}" height="${z.h}" rx="12"/>
          <text class="lab" x="12" y="19">${x(f.label)}</text>
          <text x="12" y="49"><tspan class="val">—</tspan><tspan class="unit" dx="5">${x(f.unit)}</tspan></text>
          <text class="note" x="${z.w - 10}" y="19" text-anchor="end"></text>
        </g>`;
    }
    const r = e.x + e.w / 2, c = [150, 185, 220, 255, 290, 325].map((u, f) => {
      const h = u < e.y + e.h / 2 ? -1 : 1, m = 28 + Math.abs(u - (e.y + e.h / 2)) * -0.08;
      return `<path class="air" style="animation-delay:${-f * 0.37}s" d="M10 ${u} C200 ${u}, 220 ${u + h * m}, ${r} ${u + h * m} S440 ${u}, 630 ${u}"/>`;
    }).join(""), d = Array.from({ length: 9 }, (u, f) => {
      const h = e.x - 40 + f * 37 % (e.w + 80);
      return `<line class="drop" style="animation-delay:${-(f * 0.53) % 1.1}s" x1="${h}" y1="0" x2="${h}" y2="9"/>`;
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
      <ellipse class="shadow2d" cx="${r}" cy="${e.y + e.h + 14}" rx="92" ry="10"/>
      <ellipse class="puddle" cx="${r}" cy="${e.y + e.h + 16}" rx="120" ry="13"/>
      <g class="waves"></g>
      <g class="emitters"></g>
      <g class="airflow" aria-hidden="true">${c}</g>
      <g class="device">
        <g class="device-inner">
          <g class="heatfx" filter="url(#heatWarp)">
            <ellipse cx="${r}" cy="${e.y - 10}" rx="70" ry="46" fill="url(#heatHaze)"/>
            <path class="hw" d="M${r - 30} ${e.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-.6s" d="M${r} ${e.y - 10} q8 -12 0 -24 q-8 -12 0 -24"/>
            <path class="hw" style="animation-delay:-1.2s" d="M${r + 30} ${e.y - 6} q8 -12 0 -24 q-8 -12 0 -24"/>
          </g>
          <line class="antenna" x1="${e.x + e.w - 26}" y1="${e.y + 4}" x2="${O.x}" y2="${O.y}"/>
          <circle class="ant-tip" cx="${O.x}" cy="${O.y}" r="4.5"/>
          <g class="pulses"></g>
          <rect class="body" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="30"/>
          <rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="30" fill="url(#bodyShade)" pointer-events="none"/>
          <g clip-path="url(#bodyClip)" pointer-events="none">
            <rect class="sheen" x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="url(#wetSheen)"/>
            <rect class="current" x="${e.x}" y="${e.y + e.h}" width="${e.w}" height="3"/>
            <rect class="current" style="animation-delay:-.45s" x="${e.x}" y="${e.y + e.h}" width="${e.w}" height="3"/>
          </g>
          <rect class="plate" x="${e.x + 16}" y="${e.y + 58}" width="${e.w - 32}" height="${e.h - 112}" rx="16"/>
          <circle class="halo" cx="${r}" cy="${e.y + 30}" r="26"/>
          <circle class="led led-normal" data-target="led" cx="${r}" cy="${e.y + 30}" r="11"/>
          <text class="devname" x="${r}" y="${e.y + e.h - 34}" text-anchor="middle">${x(s.device.id.toUpperCase())}</text>
          <rect class="batt-frame" x="${e.x + 34}" y="${e.y + e.h - 24}" width="44" height="11" rx="3"/>
          <rect x="${e.x + 78}" y="${e.y + e.h - 21}" width="3" height="5" fill="var(--twin-muted)"/>
          <rect class="batt-fill" x="${e.x + 36}" y="${e.y + e.h - 22}" width="40" height="7" rx="1.5"/>
          <text class="batt-txt" x="${e.x + 88}" y="${e.y + e.h - 14.5}">100%</text>
          ${n}
          ${o}
          <g class="arcs"><path/><path/><path/></g>
        </g>
        <rect class="scan2d" x="${e.x - 20}" y="${e.y + e.h}" width="${e.w + 40}" height="2"/>
      </g>
      <g class="rain" aria-hidden="true">${d}</g>
      ${a}
    `;
    const l = (u) => this.svg.querySelector(u);
    this.led = l(".led"), this.halo = l(".halo"), this.battFill = l(".batt-fill"), this.battTxt = l(".batt-txt"), this.pulses = l(".pulses"), this.waves = l(".waves"), this.emittersG = l(".emitters"), this.arcs = [...this.svg.querySelectorAll(".arcs path")].map((u) => ({ path: u, until: 0 }));
    for (const [u, f] of Object.entries(s.sensors)) {
      const h = l(`[data-tag="${u}"]`);
      this.tags[u] = {
        g: h,
        port: l(`[data-port="${u}"]`),
        val: h.querySelector(".val"),
        note: h.querySelector(".note"),
        decimals: f.decimals,
        shown: null
      };
    }
  }
  /** Place les étiquettes de chaque côté sans chevauchement. */
  layoutTags() {
    const s = {};
    for (const e of ["left", "right"]) {
      const t = Object.entries(this.pack.sensors).filter(([, n]) => n.pos.side === e).map(([n, o]) => ({ k: n, y: E.y + o.pos.y / 100 * E.h - z.h / 2 })).sort((n, o) => n.y - o.y);
      let a = -1 / 0;
      for (const n of t) {
        const o = Math.max(n.y, a + z.h + 10, 96);
        s[n.k] = Math.min(o, X.h - z.h - 70), a = s[n.k];
      }
    }
    return s;
  }
  update(s, e) {
    var d;
    const t = performance.now(), a = Math.min((t - this.last) / 1e3, 0.1);
    if (this.last = t, s.level !== this.lastLevel) {
      const l = this.lastLevel;
      this.led.setAttribute("class", `led led-${s.level}`), this.halo.setAttribute("fill", `var(--twin-${s.level === "normal" ? "ok" : s.level === "incident" ? "warn" : "crit"})`), this.lastLevel = s.level, l && !this.reduced && this.wave(s.level === "normal" ? "ok" : s.level === "incident" ? "warn" : "crit", s.level === "normal");
    }
    const n = ht(this.model, s), o = this.reduced ? 100 : 1;
    this.fx.heat = F(this.fx.heat, n.heat, a, 2.5 * o), this.fx.surge = F(this.fx.surge, n.surge, a, 4 * o), this.fx.wet = F(this.fx.wet, n.wet, a, 2 * o), this.fx.cool = F(this.fx.cool, n.cooling, a, 1.6 * o);
    const r = Object.values(this.fx).map((l) => l.toFixed(2)).join() + (n.powerOff ? "o" : "");
    if (r !== this.fxSig) {
      this.fxSig = r;
      for (const [l, u] of Object.entries(this.fx)) this.svg.style.setProperty(`--${l}`, u.toFixed(3));
      this.svg.classList.toggle("off", n.powerOff);
    }
    this.reduced || (this.zap(t, a, n.surge), n.glitch > 0 && t > this.glitchUntil && Math.random() < 0.02 + 0.05 * n.glitch && (this.glitchUntil = t + 80 + Math.random() * 160), this.svg.classList.toggle("glitching", t < this.glitchUntil));
    const c = K(s, this.pack);
    this.battFill.setAttribute("width", String(Math.max(0, 40 * c))), this.battFill.setAttribute("class", `batt-fill${c < 0.2 ? " low" : ""}`), this.battTxt.textContent = `${W(c * 100, c < 0.995 ? 1 : 0)}%`;
    for (const [l, u] of Object.entries(this.tags)) {
      const f = s.sensors[l], h = (d = s.lastMsg) == null ? void 0 : d.readings[l];
      h === void 0 ? (u.shown = null, u.val.textContent = "—") : (u.shown = u.shown === null || this.reduced ? h : F(u.shown, h, a, 7), Math.abs(u.shown - h) < 0.5 * 10 ** -u.decimals && (u.shown = h), u.val.textContent = W(u.shown, u.decimals));
      const m = e[l], v = `${f.suspect ? "suspect" : m === "critical" ? "crit" : m === "incident" ? "warn" : ""}${n.glitchSensor === l ? " glitch" : ""}`;
      u.g.dataset.cls !== v && (u.g.dataset.cls = v, u.g.setAttribute("class", `tag ${v}`), u.port.setAttribute("class", `port ${v}`), u.note.textContent = f.suspect ? p("v.suspect") : "");
    }
    this.syncEmitters(s.causes);
  }
  /** Surcharge : décharges électriques brèves autour du boîtier, plus fréquentes quand le courant monte. */
  zap(s, e, t) {
    for (const m of this.arcs) m.until && s > m.until && (m.until = 0, m.path.removeAttribute("class"));
    if (t < 0.04 || Math.random() > e * (1.5 + 14 * t)) return;
    const a = this.arcs.find((m) => !m.until);
    if (!a) return;
    const n = E, o = Math.random() < 0.5, r = o ? n.x : n.x + n.w, c = n.y + 30 + Math.random() * (n.h - 60), d = [...this.emitters.values()].find((m) => m.dataset.kind === "bolt");
    let l = r + (o ? -1 : 1) * (30 + Math.random() * 40), u = c + (Math.random() - 0.5) * 60;
    if (d && Math.random() < 0.5) {
      const m = te[Number(d.dataset.slot)];
      l = m.x, u = m.y - 20;
    }
    let f = `M${r} ${c}`;
    const h = 7;
    for (let m = 1; m <= h; m++) {
      const v = m / h, g = m === h ? 0 : (Math.random() - 0.5) * 22 * Math.sin(Math.PI * v);
      f += ` L${(r + (l - r) * v + g).toFixed(1)} ${(c + (u - c) * v + g).toFixed(1)}`;
    }
    a.path.setAttribute("d", f), a.path.setAttribute("class", "on"), a.until = s + 70 + Math.random() * 90;
  }
  /** Onde au sol lors d'un changement d'état ; double et verte au retour à la normale. */
  wave(s, e) {
    const t = E.x + E.w / 2, a = E.y + E.h + 14;
    for (const n of e ? [0, 0.22] : [0]) {
      const o = document.createElementNS(B, "ellipse");
      o.setAttribute("class", `wave wave-${s}`), o.setAttribute("cx", String(t)), o.setAttribute("cy", String(a)), o.setAttribute("rx", "60"), o.setAttribute("ry", "9"), o.style.animationDelay = `${n}s`, this.waves.appendChild(o), setTimeout(() => o.remove(), 1600 + n * 1e3);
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
      const a = new Set([...this.emitters.values()].map((l) => Number(l.dataset.slot))), n = te.findIndex((l, u) => !a.has(u)), { x: o, y: r } = te[n < 0 ? 0 : n], c = document.createElementNS(B, "g");
      c.setAttribute("class", "emitter"), c.dataset.slot = String(n < 0 ? 0 : n), c.dataset.kind = t.icon, c.dataset.target = `cause:${e}`, c.setAttribute("tabindex", "0"), c.setAttribute("role", "button"), c.setAttribute("aria-label", p("v.remove", { l: t.label })), c.style.transformOrigin = `${o}px ${r}px`, c.innerHTML = `
        <circle class="landing" cx="${o}" cy="${r}" r="24"/>
        ${this.fxSvg(t.icon, o, r)}
        <circle class="disc" cx="${o}" cy="${r}" r="24"/>
        <g class="glyph" transform="translate(${o - 12} ${r - 12})"><path d="${dt(t.icon)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
        <text class="elab" x="${o}" y="${r + 42}" text-anchor="middle">${x(t.label)}</text>
        <text class="erm" x="${o}" y="${r + 56}" text-anchor="middle">${p("v.tapRemove")}</text>`;
      const d = () => this.onRemoveCause(e);
      c.addEventListener("click", d), c.addEventListener("keydown", (l) => {
        (l.key === "Enter" || l.key === " ") && (l.preventDefault(), d());
      }), this.emittersG.appendChild(c), this.emitters.set(e, c), this.flash(c);
    });
  }
  /** Particules liées à la nature de la perturbation. */
  fxSvg(s, e, t) {
    const a = [0, 0.6, 1.2];
    return s === "heat" ? a.map((n, o) => `<path class="fx fx-heat" style="animation-delay:${n}s" d="M${e - 14 + o * 14} ${t - 30} q5 -6 0 -12 q-5 -6 0 -12"/>`).join("") : s === "water" ? a.map((n, o) => `<circle class="fx fx-water" style="animation-delay:${n}s" cx="${e - 12 + o * 12}" cy="${t + 34}" r="2.6"/>`).join("") : s === "bolt" ? a.map((n, o) => `<path class="fx fx-bolt" style="animation-delay:${n / 2}s" d="M${e + 30} ${t - 18 + o * 14} l6 4 -5 3 6 4"/>`).join("") : `<circle class="fx fx-generic" cx="${e}" cy="${t - 34}" r="4"/>`;
  }
  /** Onde radio : une par émission réelle de l'objet. Pointillés rouges si le paquet est perdu. */
  /** Alarme sonore : des ondes partent de la LED (le haut-parleur de l'objet). */
  beep(s, e) {
    const t = s === "critical" ? "crit" : "warn";
    if (e) return;
    const a = Number(this.led.getAttribute("cx")), n = Number(this.led.getAttribute("cy"));
    for (const o of [0, 0.15, 0.3]) {
      const r = document.createElementNS(B, "circle");
      r.setAttribute("class", `beep beep-${t}`), r.setAttribute("cx", String(a)), r.setAttribute("cy", String(n)), r.setAttribute("r", "16"), r.style.animationDelay = `${o}s`, this.pulses.appendChild(r), setTimeout(() => r.remove(), 1100 + o * 1e3);
    }
  }
  pulse(s, e) {
    var a;
    if (e) return;
    for (const n of [0, 0.17]) {
      const o = document.createElementNS(B, "circle");
      o.setAttribute("class", `pulse${s ? " lost" : ""}${n ? " echo" : ""}`), o.setAttribute("cx", String(O.x)), o.setAttribute("cy", String(O.y)), o.setAttribute("r", "10"), o.style.animationDelay = `${n}s`, this.pulses.appendChild(o), setTimeout(() => o.remove(), 1500 + n * 1e3);
    }
    const t = this.svg.querySelector(".ant-tip");
    if (t == null || t.classList.remove("tx"), (a = t == null ? void 0 : t.getBBox) == null || a.call(t), t == null || t.classList.add("tx", ...s ? ["lost"] : []), !s) for (const n of Object.values(this.tags)) this.blink(n.port);
    if (s) {
      const n = document.createElementNS(B, "text");
      n.setAttribute("class", "lost-x"), n.setAttribute("x", String(O.x + 16)), n.setAttribute("y", String(O.y - 10)), n.textContent = p("v.lost"), this.pulses.appendChild(n), setTimeout(() => n.remove(), 1500);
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
const mt = (
  /* css */
  `
:host {
  --twin-bg: #0a1220;
  --twin-surface: #101b2d;
  --twin-surface-2: #16243a;
  --twin-line: #1f3049;
  --twin-ink: #e7eef8;
  --twin-muted: #8ea2bd;
  --twin-accent: #38bdf8;
  --twin-accent-ink: #04121f;
  --twin-ok: #34d399;
  --twin-warn: #fbbf24;
  --twin-crit: #f87171;
  --twin-future-a: #38bdf8;
  --twin-future-b: #a78bfa;
  --twin-dim: rgb(0 0 0 / .38);
  --twin-shadow: 0 1px 2px rgb(0 0 0 / .25), 0 10px 30px -14px rgb(0 0 0 / .55);
  --twin-radius: 16px;
  --twin-font: ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --twin-serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  --twin-recover: #7dd3fc;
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
    --twin-bg: #f4f9fd;
    --twin-surface: #ffffff;
    --twin-surface-2: #eff6fc;
    --twin-line: #e1ebf4;
    --twin-ink: #0f1e33;
    --twin-muted: #5b6b82;
    --twin-accent: #0284c7;
    --twin-accent-ink: #ffffff;
    --twin-ok: #059669;
    --twin-warn: #b45309;
    --twin-crit: #dc2626;
    --twin-future-a: #0284c7;
    --twin-future-b: #7c3aed;
    --twin-dim: rgb(15 30 51 / .08);
    --twin-shadow: 0 1px 2px rgb(15 30 51 / .04), 0 10px 30px -16px rgb(2 132 199 / .28);
  }
}
:host([theme="light"]) {
  --twin-bg: #f4f9fd; --twin-surface: #ffffff; --twin-surface-2: #eff6fc; --twin-line: #e1ebf4;
  --twin-ink: #0f1e33; --twin-muted: #5b6b82; --twin-accent: #0284c7; --twin-accent-ink: #ffffff;
  --twin-ok: #059669; --twin-warn: #b45309; --twin-crit: #dc2626; --twin-future-a: #0284c7; --twin-future-b: #7c3aed;
  --twin-dim: rgb(15 30 51 / .08);
  --twin-shadow: 0 1px 2px rgb(15 30 51 / .04), 0 10px 30px -16px rgb(2 132 199 / .28);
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
.brand { display: flex; align-items: center; gap: 10px; margin-inline-end: auto; min-width: 0; flex: 1 1 auto !important; }
.brand > div:last-child { min-width: 0; }
.mark {
  width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex: none;
  background: var(--twin-accent); color: var(--twin-accent-ink);
}
.brand h2 { margin: 0; font: italic 500 21px/1.1 var(--twin-serif); letter-spacing: 0; }
.icon-only { padding: 6px 8px; }
.icon-only[aria-pressed="true"] { color: var(--twin-ink); }
.lvl-recover { color: var(--twin-recover); }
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
.speed button + button { border-inline-start: 1px solid var(--twin-line); }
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
    radial-gradient(ellipse 60% 55% at 50% 52%, color-mix(in srgb, var(--twin-accent) calc(8% + var(--twin-ambient, 0) * 26%), transparent), transparent 70%),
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
.vswitch button + button { border-inline-start: 1px solid var(--twin-line); }
.vswitch button[aria-pressed="true"] { background: var(--twin-accent); color: var(--twin-accent-ink); }
.vswitch button:disabled { opacity: .4; cursor: not-allowed; }
.view.loading::after {
  content: attr(data-loading); position: absolute; left: 12px; bottom: 14px; z-index: 3;
  font: 600 12px var(--twin-mono); color: var(--twin-muted);
}
.view[data-failed="1"]:not(.loading)::after {
  content: attr(data-nogl); position: absolute; left: 12px; right: 12px; bottom: 14px; z-index: 3;
  font: 600 12px var(--twin-font); color: var(--twin-warn);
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
  position: relative; z-index: 3; margin: 12px 12px 0; display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center; gap: 6px 16px; padding-block: 10px; padding-inline: 16px 10px; border-start-start-radius: 4px; border-end-start-radius: 4px; border-start-end-radius: 14px; border-end-end-radius: 14px; font-size: 13.5px;
  background: color-mix(in srgb, var(--twin-surface) 86%, transparent); border: 1px solid var(--twin-line);
  border-inline-start: 3px solid var(--twin-accent); backdrop-filter: blur(8px);
}
.guide[hidden] { display: none; }
.guide.g-in { animation: guide-in .55s cubic-bezier(.2, .8, .2, 1) both; }
.guide.g-in .g-text { animation: guide-text .6s cubic-bezier(.2, .8, .2, 1) .08s both; }
@keyframes guide-in { from { opacity: .4; transform: translateY(-6px); } }
@keyframes guide-text { from { opacity: 0; transform: translateX(-8px); filter: blur(3px); } }
.g-meta { display: flex; flex-direction: column; gap: 5px; }
.g-k { font: 600 10.5px var(--twin-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--twin-accent); white-space: nowrap; }
.g-dots { display: flex; gap: 4px; }
.g-dots i { width: 14px; height: 3px; border-radius: 2px; background: var(--twin-line); transition: background-color .4s, width .4s; }
.g-dots i.done { background: color-mix(in srgb, var(--twin-accent) 55%, var(--twin-line)); }
.g-dots i.now { background: var(--twin-accent); width: 24px; }
.g-text { margin: 0; line-height: 1.4; }
.g-act { display: flex; gap: 4px; align-items: center; }
.guide button { background: transparent; border: 0; color: var(--twin-muted); font-size: 12.5px; padding: 5px 8px; border-radius: 8px; }
.guide .g-next {
  display: inline-flex; align-items: center; gap: 6px; color: var(--twin-accent-ink); background: var(--twin-accent); font-weight: 650;
}
.guide .g-skip:hover { color: var(--twin-ink); }
/* L'élément à utiliser à cette étape du guide. */
.g-focus { position: relative; z-index: 2; animation: g-focus 1.8s ease-in-out infinite; }
@keyframes g-focus {
  0%, 100% { box-shadow: 0 0 0 1px var(--twin-accent), 0 0 0 0 color-mix(in srgb, var(--twin-accent) 45%, transparent); }
  50% { box-shadow: 0 0 0 1px var(--twin-accent), 0 0 0 8px color-mix(in srgb, var(--twin-accent) 0%, transparent); }
}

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
/* Alarme sonore : ondes qui partent de la LED. */
.beep { fill: none; stroke-width: 2.5; animation: beep 1s cubic-bezier(.2, .7, .3, 1) both; transform-box: fill-box; transform-origin: center; }
.beep-crit { stroke: var(--twin-crit); } .beep-warn { stroke: var(--twin-warn); }
@keyframes beep { from { transform: scale(.6); opacity: .95; } to { transform: scale(4.2); opacity: 0; } }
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
.compare .a { border-inline-start: 4px solid var(--twin-future-a); }
.compare .b { border-inline-start: 4px solid var(--twin-future-b); }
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
.link { background: none; border: 0; color: var(--twin-muted); font-size: 13px; text-decoration: underline; padding: 6px; margin-inline-start: auto; }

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
.action .btn { flex: 1; text-align: start; }
.action .state { font-size: 11.5px; font-family: var(--twin-mono); color: var(--twin-accent); }
.meas { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: end; }
.meas + .meas { margin-top: 8px; }
.meas .n { font-size: 12.5px; color: var(--twin-muted); }
.meas .v { font: 650 14px var(--twin-mono); text-align: end; direction: ltr; unicode-bidi: isolate; }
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
.fork-head .ghost { margin-inline-start: auto; }
.futures { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.future { background: var(--twin-surface); border: 1px solid var(--twin-line); border-radius: var(--twin-radius); padding: 12px; border-top: 4px solid var(--fc); }
.future.fa { --fc: var(--twin-future-a); } .future.fb { --fc: var(--twin-future-b); }
.future .fh { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.future .fh small { font: 700 11.5px var(--twin-mono); color: var(--fc); letter-spacing: .08em; }
.future .fh h4 { margin: 0; font-size: 16px; }
.future canvas { width: 100%; height: 170px; display: block; }
.future .pill { font-size: 12px; padding: 3px 9px 3px 7px; }
.kpis { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14px; background: var(--twin-surface); border-radius: var(--twin-radius); overflow: hidden; }
.kpis th, .kpis td { padding: 9px 12px; border-bottom: 1px solid var(--twin-line); text-align: start; }
.kpis thead th { font-size: 12px; color: var(--twin-muted); font-weight: 650; }
.kpis thead th.ca { color: var(--twin-future-a); } .kpis thead th.cb { color: var(--twin-future-b); }
.kpis td.v { font-family: var(--twin-mono); font-weight: 600; }
.kpis td.best::after { content: "●"; margin-inline-start: 8px; font-size: 10px; vertical-align: 2px; color: var(--twin-accent); }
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
.stage[data-phase="recover"] { --lvl: var(--twin-recover); border-color: color-mix(in srgb, var(--twin-recover) 45%, var(--twin-line)); }
.stage[data-phase="recover"]::before { opacity: .6; }
#dTitle, #fTitle { font-family: var(--twin-serif); font-weight: 500; letter-spacing: 0; }
#dTitle { font-size: 21px; }
/* « Simuler un dépassement » : toujours repérable, sans crier tant que tout va bien. */
.overshoot .ic { position: relative; }
.overshoot .ic::after {
  content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 1px solid var(--twin-crit);
  opacity: 0; animation: ov-ring 2.8s ease-out infinite;
}
@keyframes ov-ring { 0% { opacity: .7; transform: scale(.85); } 70%, 100% { opacity: 0; transform: scale(1.45); } }
.app:has(.stage[data-level="critical"]) .overshoot .ic::after { animation: none; }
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
.meas .v[data-trend]::after { font-size: 9px; margin-inline-start: 4px; vertical-align: 2px; }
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
@container (max-width: 700px) {
  .guide { grid-template-columns: minmax(0, 1fr) auto; }
  .g-meta { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: space-between; }
}
@container (max-width: 520px) {
  .app { padding: 8px; gap: 10px; }
  .clock { display: none; }
  .guide { margin: 8px 8px 0; }
  .decision { width: auto; align-self: stretch; margin: 0 8px 8px; padding: 12px; }
}


/* =====================================================================
   Finition « minimal » : fond clair, cartes blanches, bleu ciel, RTL
   ===================================================================== */
.app {
  border: 0; padding: 14px; gap: 14px;
  background:
    radial-gradient(120% 60% at 50% -10%, color-mix(in srgb, var(--twin-accent) 9%, transparent), transparent 60%),
    var(--twin-bg);
  box-shadow: var(--twin-shadow);
}
.card, .timeline, .stage, .future, .kpis, .decision {
  border-color: var(--twin-line); box-shadow: var(--twin-shadow);
}
.card { padding: 14px 16px; transition: box-shadow .3s ease, transform .3s ease; }
.card:hover { box-shadow: 0 1px 2px rgb(15 30 51 / .05), 0 16px 36px -18px color-mix(in srgb, var(--twin-accent) 45%, transparent); }
.palette h3, .side h3, .timeline h3 { letter-spacing: .06em; font-size: 11px; }
.head { padding: 2px 4px 4px; }
.mark { background: linear-gradient(140deg, color-mix(in srgb, var(--twin-accent) 75%, white), var(--twin-accent)); border-radius: 12px; }
.brand h2 { font-style: normal; font-weight: 700; letter-spacing: -.01em; }
.pill { border-color: color-mix(in srgb, currentColor 35%, transparent); }
.sim-badge { border-style: solid; border-color: var(--twin-line); background: var(--twin-surface); border-radius: 999px; padding: 4px 10px; letter-spacing: .1em; }
.speed, .vswitch { border-radius: 999px; background: var(--twin-surface); box-shadow: 0 1px 2px rgb(15 30 51 / .05); }
.speed button[aria-pressed="true"] { background: color-mix(in srgb, var(--twin-accent) 14%, var(--twin-surface)); color: var(--twin-accent); }
.ghost { border-radius: 999px; background: var(--twin-surface); padding-inline: 12px; }
.ghost:hover { color: var(--twin-accent); border-color: color-mix(in srgb, var(--twin-accent) 45%, var(--twin-line)); }
.cause { border-radius: 16px; box-shadow: 0 1px 2px rgb(15 30 51 / .05); }
.cause:hover { box-shadow: 0 10px 24px -14px color-mix(in srgb, var(--twin-accent) 60%, transparent); }
.cause .ic { background: color-mix(in srgb, var(--twin-accent) 10%, var(--twin-surface)); }
.btn { border-radius: 12px; background: var(--twin-surface); }
.btn:hover:not(:disabled) { border-color: color-mix(in srgb, var(--twin-accent) 45%, var(--twin-line)); }
.btn.reco { background: color-mix(in srgb, var(--twin-accent) 8%, var(--twin-surface)); color: var(--twin-accent); }
.primary { border-radius: 14px; background: linear-gradient(135deg, color-mix(in srgb, var(--twin-accent) 80%, white), var(--twin-accent)); }
.fork-actions .primary.pa { background: var(--twin-future-a); }
.fork-actions .primary.pb { background: var(--twin-future-b); }
.stage {
  background:
    radial-gradient(ellipse 60% 55% at 50% 52%, color-mix(in srgb, var(--twin-accent) calc(6% + var(--twin-ambient, 0) * 22%), transparent), transparent 70%),
    radial-gradient(circle, color-mix(in srgb, var(--twin-muted) 16%, transparent) 1px, transparent 1.2px) 0 0 / 24px 24px,
    linear-gradient(180deg, var(--twin-surface), color-mix(in srgb, var(--twin-accent) 4%, var(--twin-surface)));
}
.guide { box-shadow: var(--twin-shadow); }
.compare { border-radius: 14px; }
.alert { padding: 10px; border-radius: 12px; background: color-mix(in srgb, currentColor 0%, var(--twin-surface-2)); }
.alert.lvl-incident, .alert.lvl-critical { background: color-mix(in srgb, currentColor 7%, var(--twin-surface)); }
.alert .t, .alert .m { color: var(--twin-ink); } .alert .m { color: var(--twin-muted); }
.log li { border-bottom-color: color-mix(in srgb, var(--twin-line) 70%, transparent); }
.fork { background: color-mix(in srgb, var(--twin-bg) 96%, transparent); }

/* Le temps, les mesures et la scène restent de gauche à droite, quelle que soit la langue. */
.view, .track, .clock, .speed, .log time, .future canvas, .split, .tag3d, .meas canvas { direction: ltr; }
.log time { unicode-bidi: isolate; }
[dir="rtl"] .alert.fresh { animation-name: slide-in-rtl; }
@keyframes slide-in-rtl { from { opacity: 0; transform: translateX(-14px); } }
[dir="rtl"] .guide.g-in .g-text { animation-name: guide-text-rtl; }
@keyframes guide-text-rtl { from { opacity: 0; transform: translateX(8px); filter: blur(3px); } }
[dir="rtl"] .guide .g-next svg { transform: scaleX(-1); }
[dir="rtl"] { --twin-font: "Segoe UI", "Noto Sans Arabic", Tahoma, system-ui, sans-serif; }
[dir="rtl"] .palette h3, [dir="rtl"] .side h3, [dir="rtl"] .timeline h3, [dir="rtl"] .g-k, [dir="rtl"] .decision .eyebrow { letter-spacing: 0; text-transform: none; font-size: 12.5px; }
/* L'arabe est une écriture liée : jamais de police à chasse fixe ni d'espacement entre les lettres. */
[dir="rtl"] .g-k, [dir="rtl"] .sim-badge, [dir="rtl"] .decision .eyebrow, [dir="rtl"] .compare .vs, [dir="rtl"] .future .fh small,
[dir="rtl"] .action .state, [dir="rtl"] .view.loading::after { font-family: var(--twin-font); letter-spacing: 0; }
/* Valeurs mixtes (« 53 lx·h », « بعد 3 د ») : le sens suit le premier caractère, pour que l'unité reste à sa place. */
.kpis td.v, .alert .m, .decision p { unicode-bidi: plaintext; }
[dir="rtl"] .kpis td.v { font-family: var(--twin-font); font-variant-numeric: tabular-nums; }
[dir="rtl"] .app { font-family: var(--twin-font); }
@container (max-width: 520px) { .head .bl { display: none; } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .fx { opacity: .7; }
  .ripple, .orb, .scan2d, .scene .rain, .scene .current, .scene .hw { display: none; }
  .scene .airflow { opacity: calc(var(--cool) * .6); }
  .scene .airflow .air { display: inline; stroke-dasharray: none; }
}
`
), gt = {
  // Deux notes descendantes, douces : « attention ».
  vigilance: [
    { f: 880, at: 0, dur: 0.22, type: "sine", gain: 0.16 },
    { f: 660, at: 0.2, dur: 0.32, type: "sine", gain: 0.14 }
  ],
  // Trois impulsions rapprochées, plus tendues : « danger ».
  danger: [0, 0.18, 0.36].flatMap((i) => [
    { f: 988, at: i, dur: 0.12, type: "triangle", gain: 0.2 },
    { f: 1480, at: i, dur: 0.12, type: "sine", gain: 0.06 }
  ]),
  // Accord montant : retour au calme.
  recover: [
    { f: 523, at: 0, dur: 0.5, type: "sine", gain: 0.1 },
    { f: 659, at: 0.12, dur: 0.5, type: "sine", gain: 0.09 },
    { f: 784, at: 0.24, dur: 0.6, type: "sine", gain: 0.08 }
  ],
  // Clic mécanique grave : le volet se ferme tout seul.
  reflex: [
    { f: 196, at: 0, dur: 0.18, type: "square", gain: 0.06 },
    { f: 147, at: 0.16, dur: 0.3, type: "square", gain: 0.05 }
  ]
};
class vt {
  constructor(s) {
    b(this, "ctx", null);
    b(this, "muted");
    this.muted = s;
  }
  /** À appeler depuis un geste de l'utilisateur (clic, touche). */
  unlock() {
    if (this.ctx) {
      this.ctx.state === "suspended" && this.ctx.resume();
      return;
    }
    const s = window.AudioContext ?? window.webkitAudioContext;
    if (s)
      try {
        this.ctx = new s();
      } catch {
        this.ctx = null;
      }
  }
  play(s) {
    const e = this.ctx;
    if (!(this.muted || !e || e.state === "closed")) {
      if (e.state !== "running") {
        e.resume().then(() => this.schedule(e, s), () => {
        });
        return;
      }
      this.schedule(e, s);
    }
  }
  schedule(s, e) {
    const t = s.currentTime + 0.02;
    for (const a of gt[e]) {
      const n = s.createOscillator(), o = s.createGain();
      n.type = a.type, n.frequency.value = a.f, o.gain.setValueAtTime(0, t + a.at), o.gain.linearRampToValueAtTime(a.gain, t + a.at + 0.015), o.gain.exponentialRampToValueAtTime(1e-4, t + a.at + a.dur), n.connect(o).connect(s.destination), n.start(t + a.at), n.stop(t + a.at + a.dur + 0.05);
    }
  }
  dispose() {
    var s;
    (s = this.ctx) == null || s.close(), this.ctx = null;
  }
}
const Ce = /* @__PURE__ */ new WeakMap(), Y = /* @__PURE__ */ new WeakMap();
function bt(i, s) {
  Ce.set(i, s);
}
function H(i, s) {
  return Object.fromEntries(Object.entries(i).map(([e, t]) => [e, s ? { label: t.label, hint: t.hint } : { label: t.label }]));
}
function wt(i) {
  return {
    meta: { objectName: i.meta.objectName, tagline: i.meta.tagline, pitch: i.meta.pitch },
    world: H(i.world, !1),
    sensors: H(i.sensors, !1),
    causes: H(i.causes, !0),
    actions: H(i.actions, !0),
    costs: H(i.costs ?? {}, !1),
    rules: Object.fromEntries(i.rules.map((s) => [s.id, { title: s.title, message: s.message }])),
    kpis: Object.fromEntries(i.kpis.map((s) => [s.id, { label: s.label }])),
    guide: i.guide.map((s) => s.text),
    overshoot: i.overshoot ? { label: i.overshoot.label, hint: i.overshoot.hint } : void 0
  };
}
function G(i, s) {
  if (s)
    for (const [e, t] of Object.entries(s)) i[e] && Object.assign(i[e], t);
}
function xt(i, s) {
  var a, n, o;
  const e = Ce.get(i);
  if (!e && !Y.has(i)) return;
  Y.has(i) || Y.set(i, wt(i));
  const t = Y.get(i);
  for (const r of s === "fr" ? [t] : [t, e == null ? void 0 : e[s]])
    if (r) {
      Object.assign(i.meta, r.meta ?? {}), G(i.world, r.world), G(i.sensors, r.sensors), G(i.causes, r.causes), G(i.actions, r.actions), G(i.costs ?? {}, r.costs);
      for (const c of i.rules) (a = r.rules) != null && a[c.id] && Object.assign(c, r.rules[c.id]);
      for (const c of i.kpis) (n = r.kpis) != null && n[c.id] && Object.assign(c, r.kpis[c.id]);
      (o = r.guide) == null || o.forEach((c, d) => i.guide[d] && (i.guide[d].text = c)), i.overshoot && r.overshoot && Object.assign(i.overshoot, r.overshoot);
    }
}
bt(ke, {
  en: {
    meta: {
      objectName: "Display-Case Guardian",
      tagline: "Conservation beacon · room 3, case 07",
      pitch: "The museum lacks a guardian that sees what the eye cannot: the light dose, the heat and the dry air that slowly damage a fragile piece. The Display-Case Guardian measures them continuously, alerts at the right moment and lets you compare two decisions before choosing."
    },
    world: {
      lux: { label: "Illuminance on the piece" },
      temp: { label: "Temperature in the case" },
      hum: { label: "Relative humidity" },
      dose: { label: "Daily light dose" }
    },
    sensors: {
      lux: { label: "Light" },
      dose: { label: "Daily dose" },
      temp: { label: "Temperature" },
      hum: { label: "Humidity" }
    },
    causes: {
      sun: { label: "Sunbeam", hint: "The sun moves: a beam comes through the skylight and slowly slides toward the case." },
      crowd: { label: "School group", hint: "Thirty pupils crowd around the case: their breath makes the air damper and warmer." },
      fault: { label: "Light meter fault", hint: "The light sensor drifts and adds 190 lx. Will the Guardian realise the piece is not really lit?" }
    },
    actions: {
      blind: { label: "Close the skylight blind", hint: "Cuts the sun for the whole room, but the motorised blind takes 3 minutes to come down, and the room goes dim." },
      cover: { label: "Close the case shutter", hint: "Immediate: no more light on the piece. But nobody can see it any more." },
      dim: { label: "Dim the spotlights to 20 lx", hint: "Immediate, and the piece stays visible but hard to read. Does not stop the sun." },
      limit: { label: "Restrict access to the room", hint: "The group leaves and entries are filtered: the air settles, but visitors wait outside." }
    },
    costs: {
      hidden: { label: "Piece hidden from the public" },
      gloom: { label: "Visit in dim light" },
      queue: { label: "Visitors waiting" }
    },
    rules: {
      "lux-rise": { title: "Light is rising fast", message: "More than 40 lx per minute: a sunbeam is approaching the piece." },
      "lux-high": { title: "Too much light on the piece", message: "More than 120 lx on paper meant for 50 lx: fading speeds up." },
      "sun-direct": { title: "Direct sun on the piece", message: "More than 250 lx, five times the limit: every minute leaves an irreversible mark. Without an answer within 3 min, the Guardian will close the shutter itself." },
      "dose-budget": { title: "Daily light budget exceeded", message: "The piece has received more than 500 lx·h today: beyond that, it ages faster than planned." },
      warm: { title: "Case too warm", message: "Above 24 °C in the case: the paper dries out." },
      dry: { title: "Air too dry in the case", message: "Below 42 % humidity: the paper shrinks and may cockle." },
      damp: { title: "Air too humid", message: "Above 57 % humidity: risk of mould and stains." },
      "damp-crit": { title: "Dangerous humidity", message: "Above 62 %: mould can grow within a few days." }
    },
    kpis: {
      ttc: { label: "Turns critical" },
      tic: { label: "Time in critical state" },
      dose: { label: "Light dose received (day)" },
      luxmax: { label: "Peak illuminance" },
      hidden: { label: "Piece hidden from the public" },
      gloom: { label: "Visit in dim light" },
      queue: { label: "Visitors waiting" },
      bat: { label: "Guardian battery" }
    },
    guide: [
      "The Guardian watches over case 07. Its four readings arrive here by radio, every minute.",
      "Trigger a danger: “Simulate an overshoot” sends 340 lx onto the piece at once.",
      "The Guardian raises the alarm: red light, sound signal, one message every 5 s. It will ask you what to do…",
      "Shutter, blind or spotlights? Before choosing, compare: “Compare two futures”.",
      "Same moment, same randomness: only the decision changes. Apply a future. Without an answer for 3 min, the Guardian closes the shutter itself.",
      "Bonus: “Light meter fault”. Will the Guardian realise its own sensor is lying?",
      "Drag the timeline to go back in time and replay another decision."
    ],
    overshoot: {
      label: "direct sun, 340 lx on the piece",
      hint: "Brings 340 lx onto the piece at once (critical threshold: 250 lx) to see the Guardian react."
    }
  },
  ar: {
    meta: {
      objectName: "حارس خزانة العرض",
      tagline: "منارة صون · القاعة 3، الخزانة 07",
      pitch: "ينقص المتحفَ حارسٌ يرى ما لا تراه العين: جرعة الضوء والحرارة والهواء الجاف التي تُتلف القطعة الهشة ببطء. يقيسها حارس خزانة العرض باستمرار، وينبّه في الوقت المناسب، ويتيح المقارنة بين قرارين قبل الاختيار."
    },
    world: {
      lux: { label: "شدة الإضاءة على القطعة" },
      temp: { label: "الحرارة داخل الخزانة" },
      hum: { label: "الرطوبة النسبية" },
      dose: { label: "جرعة الضوء اليومية" }
    },
    sensors: {
      lux: { label: "الضوء" },
      dose: { label: "جرعة اليوم" },
      temp: { label: "الحرارة" },
      hum: { label: "الرطوبة" }
    },
    causes: {
      sun: { label: "شعاع شمس", hint: "الشمس تدور: شعاع يعبر السقف الزجاجي وينزلق ببطء نحو الخزانة." },
      crowd: { label: "مجموعة مدرسية", hint: "ثلاثون تلميذًا يتزاحمون حول الخزانة: أنفاسهم ترفع رطوبة الهواء وحرارته." },
      fault: { label: "عطل مقياس الضوء", hint: "مستشعر الضوء يختل ويضيف 190 لكس. هل سيدرك الحارس أن القطعة ليست مضاءة فعلًا؟" }
    },
    actions: {
      blind: { label: "إغلاق ستارة السقف الزجاجي", hint: "يحجب الشمس عن القاعة كلها، لكن الستارة الآلية تحتاج 3 دقائق لتنزل، وتصبح القاعة شبه مظلمة." },
      cover: { label: "إغلاق مصراع الخزانة", hint: "فوري: لا ضوء على القطعة بعد الآن. لكن لا أحد يستطيع رؤيتها." },
      dim: { label: "خفض الأضواء إلى 20 لكس", hint: "فوري، وتبقى القطعة مرئية لكن قراءتها صعبة. لا يوقف الشمس." },
      limit: { label: "تقييد الدخول إلى القاعة", hint: "تخرج المجموعة ويُنظَّم الدخول: يستقر الهواء، لكن الزوار ينتظرون في الخارج." }
    },
    costs: {
      hidden: { label: "القطعة محجوبة عن الجمهور" },
      gloom: { label: "زيارة في إضاءة خافتة" },
      queue: { label: "زوار في الانتظار" }
    },
    rules: {
      "lux-rise": { title: "الضوء يرتفع بسرعة", message: "أكثر من 40 لكس في الدقيقة: شعاع شمس يقترب من القطعة." },
      "lux-high": { title: "ضوء زائد على القطعة", message: "أكثر من 120 لكس على ورق مُعدّ لـ 50 لكس: يتسارع بهتان الألوان." },
      "sun-direct": { title: "شمس مباشرة على القطعة", message: "أكثر من 250 لكس، أي خمسة أضعاف الحد: كل دقيقة تترك أثرًا لا رجعة فيه. إن لم يأتِ ردّ خلال 3 دقائق، سيغلق الحارس المصراع بنفسه." },
      "dose-budget": { title: "تجاوز ميزانية الضوء اليومية", message: "تلقت القطعة أكثر من 500 لكس·ساعة اليوم: بعد ذلك تشيخ أسرع من المتوقع." },
      warm: { title: "الخزانة دافئة جدًا", message: "أكثر من 24 °م داخل الخزانة: الورق يجف." },
      dry: { title: "هواء جاف جدًا في الخزانة", message: "رطوبة أقل من 42 %: الورق ينكمش وقد يتموّج." },
      damp: { title: "هواء رطب جدًا", message: "رطوبة أكثر من 57 %: خطر العفن والبقع." },
      "damp-crit": { title: "رطوبة خطيرة", message: "أكثر من 62 %: قد ينمو العفن خلال أيام قليلة." }
    },
    kpis: {
      ttc: { label: "الوصول إلى الحالة الحرجة" },
      tic: { label: "المدة في الحالة الحرجة" },
      dose: { label: "جرعة الضوء المتلقاة (اليوم)" },
      luxmax: { label: "أقصى شدة إضاءة" },
      hidden: { label: "القطعة محجوبة عن الجمهور" },
      gloom: { label: "زيارة في إضاءة خافتة" },
      queue: { label: "زوار في الانتظار" },
      bat: { label: "بطارية الحارس" }
    },
    guide: [
      "يحرس الحارس الخزانة 07. تصل قياساته الأربعة إلى هنا لاسلكيًا كل دقيقة.",
      "أطلق خطرًا: «محاكاة تجاوز العتبة» يرسل 340 لكس دفعة واحدة على القطعة.",
      "الحارس يطلق الإنذار: ضوء أحمر، إشارة صوتية، رسالة كل 5 ثوانٍ. سيسألك ماذا تفعل…",
      "المصراع أم الستارة أم الأضواء؟ قبل الاختيار، قارن: «قارن بين مستقبلين».",
      "نفس اللحظة ونفس العشوائية: القرار وحده يتغير. طبّق أحد المستقبلين. إن لم تردّ خلال 3 دقائق، يغلق الحارس المصراع بنفسه.",
      "إضافة: «عطل مقياس الضوء». هل سيدرك الحارس أن مستشعره هو الذي يكذب؟",
      "اسحب الخط الزمني للعودة بالزمن وتجربة قرار آخر."
    ],
    overshoot: {
      label: "شمس مباشرة، 340 لكس على القطعة",
      hint: "يرسل فورًا 340 لكس على القطعة (العتبة الحرجة: 250 لكس) لترى كيف يتفاعل الحارس."
    }
  }
});
const _ = (i) => p(`lvl.${i}`), xe = "et-si.view.v2", yt = [1, 10, 60], ie = "et-si.guide", kt = 200, ye = "et-si.sound", $t = 7e3, St = { critical: 2200, incident: 9e3 }, Mt = {
  overshoot: "#overshootBtn",
  measures: "#measCard",
  compare: "[data-compare]",
  timeline: ".timeline",
  speed: ".speed"
};
function P(i, s) {
  try {
    if (s === void 0) return localStorage.getItem(i);
    localStorage.setItem(i, s);
  } catch {
  }
  return null;
}
class At extends HTMLElement {
  constructor() {
    super();
    b(this, "_pack", ke);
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
    b(this, "sound", new vt(P(ye) === "off"));
    /** Fin de l'état « Récupération » affiché après une alerte (horloge réelle). */
    b(this, "recoverUntil", 0);
    /** Prochain signal sonore de l'alarme (horloge réelle). */
    b(this, "nextBeep", 0);
    b(this, "unlockOnPage", null);
    /** Écouteurs posés une seule fois sur la racine (le contenu, lui, peut être reconstruit). */
    b(this, "rootBound", !1);
    /** Dernière comparaison affichée : redessinée si la langue ou le thème change pendant qu'elle est ouverte. */
    b(this, "lastFork", null);
    this.root = this.attachShadow({ mode: "open" });
  }
  static get observedAttributes() {
    return ["seed", "lang", "theme"];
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
    cancelAnimationFrame(this.raf), (e = this.unsub) == null || e.call(this), (t = this.scene) == null || t.dispose(), this.sound.dispose(), this.unlockOnPage && (removeEventListener("pointerdown", this.unlockOnPage, { capture: !0 }), removeEventListener("keydown", this.unlockOnPage, { capture: !0 }), this.unlockOnPage = null);
  }
  attributeChangedCallback(e, t, a) {
    !this.isConnected || t === a || (e === "seed" ? this.mount() : this.rt && this.refresh(e === "theme"));
  }
  /** Langue de l'attribut lang (ou de la page) : appliquée au moteur et aux textes du pack. */
  applyLang() {
    const e = Oe(this.getAttribute("lang") ?? document.documentElement.lang);
    xt(this._pack, e);
  }
  /**
   * Changement de langue ou de thème : l'interface et la vue sont reconstruites, la simulation continue
   * sans interruption (même état, même historique, même guide).
   */
  refresh(e) {
    e || this.applyLang();
    const t = this.forkOpen ? this.lastFork : null;
    this.sig = {}, this.shownMeas = {}, this.render(), this.setGuide(this.guideIdx), t && this.renderFork(t, !0), this.rebuildView();
  }
  /** Nouvelle vue du même mode, sans transition (libellés et couleurs à jour). */
  async rebuildView() {
    const e = ++this.viewToken;
    let t;
    if (this.viewMode === "3d") {
      const n = await this.make3D(e);
      if (!n) return;
      t = n;
    } else
      t = this.make2D();
    const a = this.scene;
    this.scene = t, this.$("#view").prepend(t.el), this.slowShown = !1, a.dispose(), this.renderViewSwitch();
  }
  // ---------------------------------------------------------------- API publique
  on(e) {
    return this.rt.on(e);
  }
  getContext() {
    return this.rt.getContext();
  }
  request(e, t) {
    if (e === "overshoot") {
      this.sound.unlock(), this.forkOpen && this.closeFork(!1), this.rt.overshoot(), this.renderControls();
      return;
    }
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
    var r, c;
    cancelAnimationFrame(this.raf), (r = this.unsub) == null || r.call(this), (c = this.scene) == null || c.dispose(), this.applyLang();
    const e = Number(this.getAttribute("seed"));
    if (this.rt = new rt(this._pack, Number.isFinite(e) && this.hasAttribute("seed") ? e : void 0), this.scene = this.make2D(), this.viewMode = "2d", this.sig = {}, this.shownMeas = {}, this.alertIds = /* @__PURE__ */ new Set(), this.slowShown = !1, this.forkOpen = !1, this.render(), !this.reduced) {
      const d = this.$(".app");
      d.classList.add("intro"), setTimeout(() => d.classList.remove("intro"), 1800);
    }
    this.unsub = this.rt.on((d) => this.onEvent(d));
    const t = P(ie);
    this.setGuide(t === "done" ? -1 : 0), (P(xe) ?? "3d") === "3d" ? this.setView("3d") : this.renderViewSwitch(), this.lastFrame = performance.now();
    const o = (d) => {
      this.rt.advance((d - this.lastFrame) / 1e3), this.lastFrame = d, this.renderFast(), d - this.lastSlow > kt && (this.lastSlow = d, this.renderSlow()), this.raf = requestAnimationFrame(o);
    };
    this.raf = requestAnimationFrame(o);
  }
  /** Heure affichée : heure du musée si le pack en a une, sinon temps écoulé (T+). */
  clk(e, t = !1) {
    const a = this._pack.sim.clockStartS;
    return a === void 0 ? t ? ve(e).slice(2) : ve(e) : ot(a + e, !t);
  }
  $(e) {
    return this.root.querySelector(e);
  }
  render() {
    const e = this._pack, t = Object.entries(e.causes).map(
      ([o, r]) => `
        <button class="cause" data-cause="${o}" aria-pressed="false" title="${x(r.hint)}">
          <span class="ic">${A(r.icon, 20)}</span>${x(r.label)}
        </button>`
    ).join(""), a = Object.entries(e.sensors).map(
      ([o, r]) => `
        <div class="meas" data-meas="${o}">
          <span class="n">${x(r.label)}</span><span class="v">— ${x(r.unit)}</span>
          <canvas aria-hidden="true"></canvas>
        </div>`
    ).join(""), n = Pe() ? "rtl" : "ltr";
    this.root.innerHTML = `
      <style>${mt}</style>
      <div class="app" part="app" dir="${n}">
        <header class="head">
          <div class="brand">
            <div class="mark">${A("fork", 22)}</div>
            <div><h2>${p("brand")}</h2><p>${x(e.meta.objectName)} · ${x(e.meta.tagline)}</p></div>
          </div>
          <span class="pill lvl-normal" id="level" role="status" aria-label="${p("levelAria")}"></span>
          <span class="sim-badge" title="${p("simTitle")}">${p("sim")}</span>
          <span class="clock" id="clock" aria-label="${p("clockAria")}"></span>
          <div class="speed" role="group" aria-label="${p("speedAria")}">
            <button id="play"></button>
            ${yt.map((o) => `<button data-speed="${o}" aria-pressed="false" aria-label="${p("speedX", { n: o })}">×${o}</button>`).join("")}
          </div>
          <button class="ghost icon-only" id="soundBtn"></button>
          <button class="ghost" id="guideBtn" title="${p("guideTitle")}">${A("question", 16)}<span class="bl">${p("guide")}</span></button>
          <button class="ghost" id="resetBtn">${A("reset", 16)}<span class="bl">${p("reset")}</span></button>
        </header>

        <section class="palette" aria-label="${p("paletteAria")}">
          <h3>${p("perturb")}</h3>
          ${t}
          ${e.overshoot ? `<h3 class="ov-h">${p("testThreshold")}</h3>
          <button class="overshoot" id="overshootBtn" title="${x(e.overshoot.hint)}">
            <span class="ic">${A("critical", 20)}</span>${p("overshoot")}
            <small>${x(e.overshoot.label)}</small>
          </button>` : ""}
        </section>

        <section class="stage" id="stage" aria-label="${p("stageAria")}">
          <div class="guide" id="guide" hidden></div>
          <div class="view" id="view" data-loading="${p("loading3d")}">
            <div class="vswitch" role="group" aria-label="${p("viewAria")}">
              <button data-view="2d" aria-pressed="false">2D</button><button data-view="3d" aria-pressed="false">3D</button>
            </div>
          </div>
          <div class="decision" id="decision" role="dialog" aria-labelledby="dTitle" hidden></div>
        </section>

        <aside class="side">
          <div class="card"><h3>${p("situation")}</h3><div class="alerts" id="alerts"></div></div>
          <div class="card"><h3>${p("act")}</h3><div class="actions" id="actions"></div></div>
          <div class="card" id="measCard">
            <h3>${p("measures")}</h3>
            ${a}
            <details class="raw" id="rawBox"><summary>${p("raw")}</summary><pre id="raw"></pre></details>
          </div>
          <div class="card"><h3>${p("log")}</h3><ul class="log" id="log"></ul></div>
        </aside>

        <section class="timeline" aria-label="${p("timeline")}">
          <div class="top"><h3>${p("timeline")}</h3><span>${p("timelineHint")}</span></div>
          <div class="track">
            <canvas aria-hidden="true"></canvas>
            <div class="cursor"><b></b></div>
            <input type="range" id="scrub" min="0" max="1" step="1" value="1" aria-label="${p("scrubAria")}">
          </div>
        </section>

        <div class="fork" id="fork" role="dialog" aria-modal="true" aria-labelledby="fTitle" hidden></div>
        <div class="sr" aria-live="polite" id="live"></div>
        <div class="sr" aria-live="assertive" id="liveA"></div>
      </div>`, this.$("#view").prepend(this.scene.el), this.pal = Z(this), this.bindControls(), this.rootBound || (this.rootBound = !0, this.bindRoot(), this.bindMicro()), this.renderSlow(), this.renderFast();
  }
  // ---------------------------------------------------------------- Vue 2D / 3D
  make2D() {
    return new ft(this._pack, (e) => this.rt.input({ type: "removeCause", id: e }), this.reduced);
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
  /**
   * Vue 3D : WebGL (Three.js) si le navigateur l'accepte ; sinon le même objet en 3D dessiné en Canvas 2D,
   * toujours interactif. La raison exacte du refus de WebGL est affichée dans la scène et dans la console.
   */
  async make3D(e) {
    const t = this.$("#view"), a = (n) => this.rt.input({ type: "removeCause", id: n });
    try {
      const { Scene3D: n } = await import("./scene3d-C-Gw7Swo.js");
      if (e !== this.viewToken) return null;
      const o = new n(this._pack, a, Z(this), this.reduced);
      return delete t.dataset.failed, o;
    } catch (n) {
      if (e !== this.viewToken) return null;
      const o = n instanceof Error ? n.message : String(n);
      console.warn("[et-si] WebGL refusé par le navigateur, 3D dessinée en Canvas 2D :", n);
      const { Scene3DLite: r } = await import("./scene3d-lite-4XYksacL.js");
      return e !== this.viewToken ? null : (t.dataset.failed = "1", t.dataset.nogl = p("no3dLite", { r: o }), this.announce(t.dataset.nogl, !1), new r(this._pack, a, Z(this), this.reduced, o));
    }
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
      const o = await this.make3D(t);
      if (!o) return;
      n = o, a.classList.remove("loading");
    } else
      n = this.make2D();
    this.swapView(n), this.viewMode = e, this.renderViewSwitch();
  }
  renderViewSwitch() {
    const e = this.$("#view");
    e.dataset.mode = this.viewMode, this.root.querySelectorAll("[data-view]").forEach((t) => {
      t.setAttribute("aria-pressed", String(t.dataset.view === this.viewMode)), t.dataset.view === "3d" && (t.title = e.dataset.failed === "1" ? p("webglNA") : "");
    });
  }
  // ---------------------------------------------------------------- Contrôles
  bindControls() {
    var n;
    this.$("#play").addEventListener("click", () => {
      this.forkOpen || (this.rt.paused = !this.rt.paused, this.renderControls());
    }), this.root.querySelectorAll("[data-speed]").forEach(
      (o) => o.addEventListener("click", () => {
        this.rt.speed = Number(o.dataset.speed), this.renderControls();
      })
    ), this.$("#resetBtn").addEventListener("click", () => {
      this.closeFork(!1), this.rt.reset(), this.scene.reset(), this.sig = {};
    }), this.$("#guideBtn").addEventListener("click", () => this.setGuide(0)), (n = this.root.querySelector("#overshootBtn")) == null || n.addEventListener("click", () => this.request("overshoot")), this.$("#soundBtn").addEventListener("click", () => {
      this.sound.muted = !this.sound.muted, P(ye, this.sound.muted ? "off" : "on"), this.renderSound(), this.sound.muted || this.sound.play("recover");
    }), this.root.querySelectorAll("[data-view]").forEach(
      (o) => o.addEventListener("click", () => {
        const r = o.dataset.view;
        P(xe, r), this.setView(r);
      })
    ), this.root.querySelectorAll("[data-cause]").forEach((o) => this.bindChip(o));
    const e = this.$("#scrub"), t = this.$(".track .cursor"), a = () => {
      const o = Number(e.min), r = Number(e.max), c = Number(e.value);
      t.style.display = "block", t.style.left = `${(c - o) / Math.max(r - o, 1) * 100}%`, t.querySelector("b").textContent = this.clk(c);
    };
    e.addEventListener("pointerdown", () => this.scrubbing = !0), e.addEventListener("focus", () => this.scrubbing = !0), e.addEventListener("input", a), e.addEventListener("change", () => {
      const o = Number(e.value);
      t.style.display = "none", this.scrubbing = !1, o < this.rt.state.t - 1 && this.rt.rewind(o);
    }), e.addEventListener("blur", () => {
      this.scrubbing = !1, t.style.display = "none";
    }), this.$("#alerts").addEventListener("click", (o) => this.onActionClick(o)), this.$("#actions").addEventListener("click", (o) => this.onActionClick(o)), this.$("#decision").addEventListener("click", (o) => this.onDecisionClick(o)), this.$("#fork").addEventListener("click", (o) => this.onForkClick(o)), this.$("#guide").addEventListener("click", (o) => {
      const r = o.target;
      r.closest("[data-guide-skip]") ? (P(ie, "done"), this.setGuide(-1)) : r.closest("[data-guide-next]") && this.setGuide(this.guideIdx + 1);
    });
  }
  /** Écouteurs de la racine : posés une seule fois, ils survivent aux reconstructions de l'interface. */
  bindRoot() {
    this.root.addEventListener("pointerdown", () => this.sound.unlock(), { capture: !0 }), this.root.addEventListener("keydown", () => this.sound.unlock(), { capture: !0 }), this.unlockOnPage || (this.unlockOnPage = () => this.sound.unlock(), addEventListener("pointerdown", this.unlockOnPage, { capture: !0, passive: !0 }), addEventListener("keydown", this.unlockOnPage, { capture: !0, passive: !0 })), this.root.addEventListener("keydown", (e) => {
      e.key === "Escape" && (this.forkOpen ? this.closeFork(!0) : this.rt.pendingDecision && this.rt.dismissDecision());
    });
  }
  /** Micro-interactions : onde lumineuse qui part du point de clic sur chaque bouton. */
  bindMicro() {
    this.reduced || this.root.addEventListener("pointerdown", (e) => {
      const t = e, a = t.target.closest("button, select");
      if (!a || a.disabled || a.tagName === "SELECT" || a.classList.contains("elab3d")) return;
      const n = a.getBoundingClientRect(), o = Math.hypot(n.width, n.height) * 2, r = document.createElement("span");
      r.className = "ripple", r.style.cssText = `width:${o}px;height:${o}px;left:${t.clientX - n.left - o / 2}px;top:${t.clientY - n.top - o / 2}px`, a.appendChild(r), setTimeout(() => r.remove(), 650);
    });
  }
  /** Injection : une perturbation s'envole de sa pastille et plonge dans la scène. */
  inject(e) {
    var g;
    if (this.reduced) return;
    const t = this.$(`[data-cause="${CSS.escape(e)}"] .ic`), a = this.$("#view");
    if (!t || !a) return;
    const n = this.$(".app").getBoundingClientRect(), o = t.getBoundingClientRect(), r = a.getBoundingClientRect(), c = o.left + o.width / 2 - n.left, d = o.top + o.height / 2 - n.top, l = r.left + r.width / 2 - n.left, u = r.top + r.height * 0.62 - n.top, f = document.createElement("div");
    f.className = "orb", f.innerHTML = A(((g = this._pack.causes[e]) == null ? void 0 : g.icon) ?? "bolt", 16), this.$(".app").appendChild(f);
    const h = (c + l) / 2, m = Math.min(d, u) - 70, v = [];
    for (let k = 0; k <= 12; k++) {
      const y = k / 12, S = (1 - y) ** 2 * c + 2 * (1 - y) * y * h + y * y * l, D = (1 - y) ** 2 * d + 2 * (1 - y) * y * m + y * y * u, q = y < 0.85 ? 1 + 0.25 * Math.sin(y * Math.PI) : 1.2 - (y - 0.85) * 7;
      v.push({ transform: `translate(${S}px, ${D}px) translate(-50%, -50%) scale(${Math.max(0.1, q)})`, opacity: y > 0.9 ? 0 : 1 });
    }
    f.animate(v, { duration: 620, easing: "cubic-bezier(.45,0,.25,1)" }).onfinish = () => {
      f.remove();
      const k = this.$("#stage");
      k.classList.remove("impact"), k.offsetWidth, k.classList.add("impact");
    };
  }
  /** Perturbation : glisser-déposer dans la scène, ou simple clic / Entrée (alternative accessible). */
  bindChip(e) {
    const t = e.dataset.cause;
    let a = null, n = null, o = !1;
    const r = this.$("#stage"), c = (l, u) => {
      const f = r.getBoundingClientRect();
      return l >= f.left && l <= f.right && u >= f.top && u <= f.bottom;
    };
    e.addEventListener("pointerdown", (l) => {
      a = { x: l.clientX, y: l.clientY }, o = !1, e.setPointerCapture(l.pointerId);
    }), e.addEventListener("pointermove", (l) => {
      a && (!o && Math.hypot(l.clientX - a.x, l.clientY - a.y) > 6 && (o = !0, n = document.createElement("div"), n.className = "drag-ghost", n.innerHTML = `${A(this._pack.causes[t].icon, 16)}${x(this._pack.causes[t].label)}`, this.$(".app").appendChild(n)), n && (n.style.left = `${l.clientX}px`, n.style.top = `${l.clientY}px`, r.classList.toggle("drop", c(l.clientX, l.clientY))));
    });
    const d = (l, u) => {
      o && !u && c(l.clientX, l.clientY) && this.toggleCause(t, !0), n == null || n.remove(), n = null, r.classList.remove("drop"), a = null;
    };
    e.addEventListener("pointerup", (l) => d(l, !1)), e.addEventListener("pointercancel", (l) => d(l, !0)), e.addEventListener("click", () => {
      if (o) {
        o = !1;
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
        this.announce(p("ann.alert", { lvl: _(e.level), t: e.title, m: e.message }), e.level === "critical");
        break;
      case "cause.added":
        this.inject(e.id);
        break;
      case "overshoot": {
        if (this.announce(p("ann.overshoot", { label: ((t = this._pack.overshoot) == null ? void 0 : t.label) ?? "" }), !0), this.reduced) break;
        const a = this.$("#stage");
        a.classList.remove("impact"), a.offsetWidth, a.classList.add("impact");
        break;
      }
      case "action.auto":
        this.sound.play("reflex"), this.announce(p("ann.reflex", { a: L(this._pack, e.id) }), !0);
        break;
      case "state.changed": {
        if (e.to === "normal" ? this.sound.play("recover") : this.nextBeep = 0, this.recoverUntil = e.to === "normal" ? performance.now() + $t : 0, this.reduced) break;
        const a = this.$("#stage");
        a.classList.remove("recover", "alarm"), a.offsetWidth, a.classList.add(e.to === "normal" ? "recover" : "alarm");
        break;
      }
      case "decision.requested":
        this.sig.decision = "", this.announce(p("ann.decision", { t: e.title }), !1);
        break;
      case "rewound":
        this.recoverUntil = 0, this.$("#decision").hidden = !0, this.scene.reset(), this.sig = {};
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
      this.guideIdx = -1, t.hidden = !0, e >= a.length && P(ie, "done"), this.focusGuideTarget();
      return;
    }
    this.guideIdx = e;
    const n = a[e], o = n.until === "manual", r = a.map((c, d) => `<i class="${d < e ? "done" : d === e ? "now" : ""}"></i>`).join("");
    t.hidden = !1, t.innerHTML = `
      <div class="g-meta"><span class="g-k">${p("g.k")}</span><span class="g-dots" aria-label="${p("g.step", { i: e + 1, n: a.length })}">${r}</span></div>
      <p class="g-text">${x(n.text)}</p>
      <div class="g-act">
        ${n.until === "next" ? `<button class="g-next" data-guide-next>${p("g.next")}${A("next", 14)}</button>` : ""}
        <button class="g-skip" data-guide-skip>${p(o ? "g.done" : "g.skip")}</button>
      </div>`, this.reduced || (t.classList.remove("g-in"), t.offsetWidth, t.classList.add("g-in")), this.focusGuideTarget();
  }
  /** Met en évidence l'élément que l'étape du guide demande d'utiliser (il peut apparaître plus tard). */
  focusGuideTarget() {
    var n;
    const e = this.guideIdx >= 0 ? (n = this._pack.guide[this.guideIdx]) == null ? void 0 : n.target : void 0, t = e ? e.startsWith("cause:") ? `[data-cause="${CSS.escape(e.slice(6))}"]` : Mt[e] : void 0, a = t ? this.root.querySelector(t) : null;
    this.root.querySelectorAll(".g-focus").forEach((o) => o !== a && o.classList.remove("g-focus")), a == null || a.classList.add("g-focus");
  }
  // ---------------------------------------------------------------- Rendu
  sensorLevels() {
    var t, a;
    const e = {};
    for (const n of Object.keys(this._pack.sensors)) e[n] = null;
    for (const n of this._pack.rules)
      if ((t = this.rt.state.alerts[n.id]) != null && t.active)
        for (const o of [n.when.sensor, (a = n.also) == null ? void 0 : a.sensor])
          o && (!e[o] || I[n.level] > I[e[o]]) && (e[o] = n.level);
    return e;
  }
  renderFast() {
    var o, r, c;
    const e = this.rt.state, t = performance.now(), a = Math.min((t - (this.lastFast || t)) / 1e3, 0.1);
    this.lastFast = t, this.$("#clock").innerHTML = `<b>${this.clk(e.t)}</b>`;
    const n = this.$("#stage");
    n.classList.toggle("slow", this.rt.slowMo), n.dataset.level = e.level, this.slowShown !== this.rt.slowMo && (this.slowShown = this.rt.slowMo, (r = (o = this.scene).setSlow) == null || r.call(o, this.rt.slowMo)), this.scene.update(e, this.sensorLevels());
    for (const [d, l] of Object.entries(this._pack.sensors)) {
      const u = (c = e.lastMsg) == null ? void 0 : c.readings[d], f = this.$(`[data-meas="${d}"] .v`);
      if (!f) continue;
      if (u === void 0) {
        this.shownMeas[d] = null, f.textContent = `— ${l.unit}`;
        continue;
      }
      const h = this.shownMeas[d];
      let m = h == null || this.reduced ? u : h + (u - h) * (1 - Math.exp(-a * 7));
      Math.abs(m - u) < 0.5 * 10 ** -l.decimals && (m = u), h != null && Math.abs(u - h) >= 10 ** -l.decimals && f.dataset.trend !== (u > h ? "up" : "down") && (f.dataset.trend = u > h ? "up" : "down"), m === u && delete f.dataset.trend, this.shownMeas[d] = m, f.textContent = `${W(m, l.decimals)} ${l.unit}`;
    }
  }
  renderSlow() {
    this.renderControls(), this.renderLevel(), this.renderAlerts(), this.renderActions(), this.renderMeasures(), this.renderLog(), this.renderTimeline(), this.renderDecision(), this.renderChips(), this.renderSound(), this.alarm(), this.guideIdx >= 0 && this.focusGuideTarget();
  }
  /** Tant que l'objet est en vigilance ou en danger, il sonne à intervalles réguliers (sauf en pause). */
  alarm() {
    var n, o;
    const e = this.rt.state.level, t = St[e], a = performance.now();
    if (!t || this.rt.paused || this.forkOpen) {
      t || (this.nextBeep = 0);
      return;
    }
    a < this.nextBeep || (this.nextBeep = a + t, this.sound.play(e === "critical" ? "danger" : "vigilance"), (o = (n = this.scene).beep) == null || o.call(n, e, this.reduced));
  }
  renderSound() {
    const e = this.sound.muted;
    if (!this.changed("sound", String(e))) return;
    const t = this.$("#soundBtn");
    t.innerHTML = A(e ? "mute" : "sound", 16), t.setAttribute("aria-label", p(e ? "soundOffAria" : "soundOnAria")), t.setAttribute("aria-pressed", String(!e)), t.title = p(e ? "soundOffTitle" : "soundOnTitle");
  }
  /** Titre et message d'une alerte dans la langue courante (les règles du pack sont traduites ; les autres gardent leur texte). */
  alertText(e, t, a) {
    const n = this._pack.rules.find((o) => o.id === e);
    return n ? { title: n.title, message: n.message } : { title: t, message: a };
  }
  changed(e, t) {
    return this.sig[e] === t ? !1 : (this.sig[e] = t, !0);
  }
  renderControls() {
    const e = this.$("#play"), t = this.rt.paused;
    e.innerHTML = A(t ? "play" : "pause", 16), e.setAttribute("aria-label", p(t ? "play" : "pause")), this.root.querySelectorAll("[data-speed]").forEach(
      (a) => a.setAttribute("aria-pressed", String(Number(a.dataset.speed) === this.rt.speed))
    );
  }
  renderLevel() {
    const e = this.rt.state.level, t = e === "normal" && performance.now() < this.recoverUntil, a = t ? "recover" : e;
    if (this.$("#stage").dataset.phase = a, !this.changed("level", a)) return;
    const n = this.$("#level");
    n.className = `pill lvl-${a}${this.reduced || !this.sig.levelSeen ? "" : " pop"}`, n.innerHTML = t ? `${A("reset", 16)}${_("recover")}` : `${A(ee[e], 16)}${_(e)}`, this.sig.levelSeen = "1", this.dispatchEvent(new CustomEvent("twin-phase", { detail: a, bubbles: !0, composed: !0 }));
  }
  renderChips() {
    const e = this.rt.state.causes;
    this.changed("chips", e.join()) && this.root.querySelectorAll("[data-cause]").forEach((t) => {
      const a = e.includes(t.dataset.cause);
      t.setAttribute("aria-pressed", String(a));
    });
  }
  renderAlerts() {
    const e = this.rt.getContext(), t = new Set(e.actions), a = (d) => {
      var l;
      return d.startsWith("suspect:") ? "incident" : ((l = this._pack.rules.find((u) => u.id === d)) == null ? void 0 : l.level) ?? "incident";
    }, n = e.alerts.map((d) => ({ ...d, ...this.alertText(d.id, d.title, d.message), level: a(d.id) })).sort((d, l) => I[l.level] - I[d.level]), o = n.map((d) => d.id).join() + "|" + [...t].join();
    if (!this.changed("alerts", o)) return;
    const r = this.$("#alerts");
    if (!n.length) {
      r.innerHTML = `<div class="calm">${A("check", 18)}${p("calm")}</div>`;
      return;
    }
    const c = this.alertIds;
    this.alertIds = new Set(n.map((d) => d.id)), r.innerHTML = n.map((d) => {
      const l = d.recommend.find((u) => !t.has(u));
      return `<div class="alert lvl-${d.level}${c.has(d.id) ? "" : " fresh"}">
          ${A(ee[d.level], 18, _(d.level))}
          <div><div class="t">${x(d.title)}</div><div class="m">${x(d.message)}</div></div>
          ${l ? `<div class="act"><button class="btn reco" data-act="${x(l)}">${x(p("advised", { a: L(this._pack, l) }))}</button></div>` : ""}
        </div>`;
    }).join("");
  }
  renderActions() {
    const e = this.rt.state, t = e.applied.join() + "|" + e.pending.map((a) => a.action).join();
    this.changed("actions", t) && (this.$("#actions").innerHTML = Object.entries(this._pack.actions).map(([a, n]) => {
      const o = e.applied.includes(a), r = e.pending.some((d) => d.action === a), c = o ? p("running") : r ? p("starting") : "";
      return `<div class="action">
          <button class="btn" data-act="${a}" title="${x(n.hint)}" ${o || r ? "disabled" : ""}>${x(n.label)}</button>
          ${c ? `<span class="state">${c}</span><button class="ghost" data-cancel="${a}">${p("stop")}</button>` : ""}
        </div>`;
    }).join(""));
  }
  renderMeasures() {
    const e = this.rt.state, t = this.reduced ? null : 0.5 + 0.5 * Math.sin(performance.now() / 380);
    for (const n of Object.keys(this._pack.sensors)) {
      const o = this.$(`[data-meas="${n}"]`), r = e.sensors[n].suspect ? this.pal.warn : this.pal.accent;
      lt(o.querySelector("canvas"), this.rt.series[n], e.t, 600, r, this.pal, t);
    }
    this.$("#rawBox").open && (this.$("#raw").textContent = e.lastMsg ? JSON.stringify(e.lastMsg, null, 2) : p("noMsg"));
  }
  renderLog() {
    var o;
    const e = this.rt.log, t = e.length ? e[e.length - 1].t : -1, a = Number(((o = this.sig.log) == null ? void 0 : o.split("|")[0]) ?? e.length);
    if (!this.changed("log", `${e.length}|${t}`)) return;
    const n = Math.max(0, Math.min(e.length - a, 40));
    this.$("#log").innerHTML = e.slice(-40).reverse().map((r, c) => `<li${c < n ? ' class="fresh"' : ""}><time>${this.clk(r.t, !0)}</time><span class="k-${r.kind}${r.level ? ` l-${r.level}` : ""}">${x(r.text)}</span></li>`).join("");
  }
  renderTimeline() {
    const e = this.rt.state, t = this.rt.earliestT, a = Math.max(e.t, t + 60), n = this.$("#scrub");
    this.scrubbing || (n.min = String(Math.floor(t)), n.max = String(Math.ceil(a)), n.value = String(Math.floor(e.t)), n.setAttribute("aria-valuetext", this.clk(e.t)));
    const o = this.rt.log.map((r) => ({ t: r.t, kind: r.kind }));
    ct(this.$(".track canvas"), this.rt.levelTrack, o, t, a, this.pal);
  }
  // ---------------------------------------------------------------- Moment de bascule
  renderDecision() {
    var u;
    const e = this.rt.pendingDecision, t = this.$("#decision");
    if (!e || this.forkOpen) {
      t.hidden || (t.hidden = !0), e || (this.sig.decision = "");
      return;
    }
    if (!this.changed("decision", e.alertId) && !t.hidden) return;
    const a = this._pack, n = this.alertText(e.alertId, e.title, e.message), o = e.options, r = e.recommended, c = o.includes("wait") && r !== "wait" ? "wait" : o.find((f) => f !== r) ?? r, d = (f, h) => `<select id="${f}" class="${f === "optA" ? "a" : "b"}" aria-label="${p(f === "optA" ? "d.optA" : "d.optB")}">${o.map((m) => `<option value="${x(m)}" ${m === h ? "selected" : ""}>${x(L(a, m))}</option>`).join("")}</select>`;
    t.innerHTML = `
      <div class="eyebrow">${p("d.eyebrow")}</div>
      <h4 id="dTitle">${x(n.title)}</h4>
      <p>${x(n.message)}</p>
      <div class="advice">${p("d.advice")} <b>${x(L(a, r))}</b>. ${x(((u = N(a, r)) == null ? void 0 : u.hint) ?? "")}</div>
      <div class="compare">${d("optA", r)}<span class="vs">${p("d.vs")}</span>${d("optB", c)}</div>
      <button class="primary" data-compare>${A("fork", 18)}${p("d.compare")}</button>
      <div class="row" style="margin-top:10px">
        ${o.map((f) => `<button class="btn${f === r ? " reco" : ""}" data-choose="${x(f)}">${x(L(a, f))}</button>`).join("")}
        <button class="link" data-later>${p("d.later")}</button>
      </div>`;
    const l = t.hidden;
    t.hidden = !1, l && (this.$("[data-compare]").focus({ preventScroll: !0 }), t.scrollIntoView({ block: "nearest", behavior: this.reduced ? "auto" : "smooth" }));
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
    this.lastFork = a, this.$("#decision").hidden = !0, this.renderFork(a);
  }
  renderFork(e, t = !1) {
    const a = this.reduced || t, n = this._pack, o = this.$("#fork"), r = n.world[e.focus], c = n.rules.filter((w) => w.when.kind === "threshold" && n.sensors[w.when.sensor].measures === e.focus).map((w) => ({ v: (w.when.kind === "threshold" ? w.when.above ?? w.when.below : 0) ?? 0, level: w.level }));
    let d = 1 / 0, l = -1 / 0;
    for (const w of [...e.a.trace, ...e.b.trace])
      d = Math.min(d, w.v), l = Math.max(l, w.v);
    for (const w of c)
      w.v <= l * 1.35 + 1 && (l = Math.max(l, w.v));
    const u = Math.max((l - d) * 0.1, 1), f = {
      min: Math.max(Math.floor(d - u), r.min ?? -1 / 0),
      max: Math.min(Math.ceil(l + u), r.max ?? 1 / 0)
    }, h = (w, C) => {
      const j = n.kpis.find((U) => U.id === w);
      return j.compute === "timeToCritical" ? C === null ? p("k.never") : p("k.after", { d: R(C) }) : C === null ? "—" : j.format === "duration" ? C < 0.5 ? p("k.none") : R(C) : j.format === "percent" ? `${W(C, j.decimals ?? 0)} %` : `${W(C, j.decimals ?? 0)}${j.unit ? ` ${j.unit}` : ""}`;
    }, m = n.kpis.map((w, C) => {
      const j = e.a.kpis[w.id], U = e.b.kpis[w.id], le = tt(w, j, U), ce = (De, de) => `<td class="v${le === de ? " best" : ""}">${h(w.id, De)}${le === de ? `<span class="sr"> ${p("f.best")}</span>` : ""}</td>`;
      return `<tr class="reveal" style="animation-delay:${a ? 0 : 1.7 + C * 0.09}s"><th scope="row">${x(w.label)}</th>${ce(j, "a")}${ce(U, "b")}</tr>`;
    }).join(""), v = L(n, e.a.action), g = L(n, e.b.action), k = (w) => `<span class="pill lvl-${w}">${A(ee[w], 14)}${_(w)}</span>`, y = a ? "" : `<div class="split" aria-hidden="true">
          <svg viewBox="0 0 400 200" preserveAspectRatio="none">
            <path class="trunk" pathLength="1" vector-effect="non-scaling-stroke" d="M0 100 L170 100"/>
            <path class="br ba" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 45 400 45"/>
            <path class="br bb" pathLength="1" vector-effect="non-scaling-stroke" d="M170 100 C230 100 250 155 400 155"/>
          </svg>
          <i class="node"></i>
          <b class="lbl la">A</b><b class="lbl lb">B</b>
        </div>`;
    o.innerHTML = `${y}
      <div class="fork-head">
        <div>
          <h3 id="fTitle" tabindex="-1">${p("f.title", { t: this.clk(e.t0) })}</h3>
          <p>${x(p("f.sub", { v: r.label, d: R(e.horizonS) }))}</p>
        </div>
        <button class="ghost" data-fork-close>${A("close", 16)}${p("f.back")}</button>
      </div>
      <div class="futures">
        <div class="future fa">
          <div class="fh"><div><small>${p("f.a")}</small><h4>${x(v)}</h4></div>${k(e.a.finalLevel)}</div>
          <canvas id="cA" role="img" aria-label="${x(p("f.aria", { v: r.label, a: v }))}"></canvas>
        </div>
        <div class="future fb">
          <div class="fh"><div><small>${p("f.b")}</small><h4>${x(g)}</h4></div>${k(e.b.finalLevel)}</div>
          <canvas id="cB" role="img" aria-label="${x(p("f.aria", { v: r.label, a: g }))}"></canvas>
        </div>
      </div>
      <table class="kpis">
        <thead><tr><th scope="col">${p("f.bilan", { d: R(e.horizonS) })}</th><th scope="col" class="ca">A · ${x(v)}</th><th scope="col" class="cb">B · ${x(g)}</th></tr></thead>
        <tbody>${m}</tbody>
      </table>
      <p class="fork-foot">${p("f.foot")}</p>
      <div class="fork-actions">
        <button class="primary pa" data-apply="${x(e.a.action)}">${x(p("f.applyA", { a: v }))}</button>
        <button class="primary pb" data-apply="${x(e.b.action)}">${x(p("f.applyB", { a: g }))}</button>
      </div>`, o.hidden = !1, this.$("#fTitle").focus({ preventScroll: !0 });
    const S = this.$("#cA"), D = this.$("#cB"), q = (w) => {
      be(S, e.a.trace, e.horizonS, f, c, r.unit, w, this.pal, R), be(D, e.b.trace, e.horizonS, f, c, r.unit, w, this.pal, R);
    };
    if (a) {
      q(1);
      return;
    }
    q(0);
    const $ = performance.now() + 750, T = (w) => {
      if (!this.forkOpen) return;
      const C = Math.min(1, Math.max(0, (w - $) / 1400));
      q(1 - (1 - C) ** 2), C < 1 && requestAnimationFrame(T);
    };
    requestAnimationFrame(T);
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
customElements.get("et-si-twin") || customElements.define("et-si-twin", At);
const Lt = {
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
  At as E,
  rt as T,
  pt as a,
  x as b,
  K as c,
  F as e,
  W as f,
  dt as i,
  Lt as n,
  ht as r,
  p as t,
  ke as v
};
