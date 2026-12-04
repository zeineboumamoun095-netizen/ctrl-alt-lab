import type { MissionPack } from './schema';

const H = 3600;

/**
 * Pack « Gardien de vitrine » : une balise de conservation posée dans la vitrine d'une pièce fragile
 * (un tirage papier original, sensible à la lumière) du Musée des réussites de l'Humanité.
 *
 * Pourquoi cet objet : un musée ne garde ses réussites que s'il les conserve. La lumière décolore le papier
 * de façon irréversible et cumulative (on raisonne en dose, en lx·h, pas en valeur instantanée) ;
 * la chaleur et l'air sec le font gondoler. Les gardiens ne peuvent pas surveiller chaque vitrine en continu.
 *
 * Repères réels utilisés pour les seuils : 50 lx est la limite usuelle d'éclairement pour les œuvres
 * sur papier ; on vise une humidité relative stable autour de 50 % et une température proche de 20 °C.
 * Dans une vitrine fermée, quand l'air se réchauffe, son humidité relative baisse : c'est le couplage temp → hum.
 */
export const vitrinePack: MissionPack = {
  meta: {
    objectName: 'Gardien de vitrine',
    setting: 'museum',
    tagline: 'Balise de conservation · salle 3, vitrine 07',
    pitch:
      'Il manque au musée un gardien qui voit ce que l’œil ne voit pas : la dose de lumière, la chaleur et l’air sec qui abîment lentement une pièce fragile. Le Gardien de vitrine les mesure en continu, alerte au bon moment et fait comparer deux décisions avant de choisir.',
  },

  // Départ à 10 h 30, musée ouvert de 10 h à 18 h. ×10 par défaut : une heure de musée défile en 6 minutes.
  sim: { dt: 0.5, defaultSpeed: 10, slowMotion: 0.1, forkHorizonS: 3600, seed: 2026, clockStartS: 10.5 * H },

  world: {
    lux: {
      label: 'Éclairement sur la pièce', unit: 'lx', initial: 50, rest: 50, tau: 240, min: 0, max: 2000,
      // Spots allumés de 9 h 45 à 18 h, à 50 lx, plus un peu de jour par la verrière en début d'après-midi.
      profile: [
        [0, 0], [9.6 * H, 0], [9.75 * H, 50], [11 * H, 51], [13.5 * H, 54],
        [16 * H, 51], [17.9 * H, 50], [18 * H, 0],
      ],
      // Passages nuageux : quelques lx de fluctuation lente, seulement quand la salle est éclairée.
      wander: { sigma: 2.2, tauS: 150, relative: true },
    },
    temp: {
      label: 'Température dans la vitrine', unit: '°C', initial: 20.3, rest: 20.5, tau: 1800, min: -10, max: 60,
      // Chauffage la journée, chaleur des visiteurs l'après-midi.
      profile: [[0, 19.7], [7 * H, 19.5], [10 * H, 20.2], [15.5 * H, 21.2], [19 * H, 20.6], [23 * H, 19.9]],
      // Le soleil sur la vitrine la réchauffe (excès de lumière au-dessus de 50 lx).
      couplings: [{ from: 'lux', k: 1.1e-5 }],
      wander: { sigma: 0.08, tauS: 900 },
    },
    hum: {
      label: 'Humidité relative', unit: '%', initial: 50.4, rest: 50, tau: 1800, min: 0, max: 100,
      profile: [[0, 49.6], [10 * H, 50], [15 * H, 51.6], [19 * H, 50.8]],
      // Vitrine fermée : quand l'air se réchauffe, son humidité relative baisse (~ −2,5 % par °C).
      couplings: [{ from: 'temp', k: -7e-4 }],
      wander: { sigma: 0.3, tauS: 1200 },
    },
    dose: {
      // Dose de lumière reçue depuis le matin (lx·h) : la grandeur qui compte vraiment pour le papier.
      label: 'Dose de lumière du jour', unit: 'lx·h', initial: 37, rest: 0, tau: 1e12, min: 0,
      couplings: [{ from: 'lux', k: 1 / 3600, raw: true }],
      dailyReset: { atS: 6 * H, value: 0 },
    },
  },

  sensors: {
    lux: {
      measures: 'lux', label: 'Lumière', unit: 'lx', decimals: 0, min: 0,
      noise: 1.2, lagS: 2, plausibleRatePerS: 3, calmDelta: 15,
      peers: ['temp', 'hum'], pos: { x: 74, y: 30, side: 'right' },
    },
    dose: {
      measures: 'dose', label: 'Dose du jour', unit: 'lx·h', decimals: 0, min: 0,
      noise: 0, lagS: 1, plausibleRatePerS: 1000, calmDelta: 10,
      pos: { x: 74, y: 70, side: 'right' },
    },
    temp: {
      measures: 'temp', label: 'Température', unit: '°C', decimals: 1,
      noise: 0.04, lagS: 30, plausibleRatePerS: 0.05, calmDelta: 0.4,
      peers: ['hum'], pos: { x: 26, y: 34, side: 'left' },
    },
    hum: {
      measures: 'hum', label: 'Humidité', unit: '%', decimals: 1,
      noise: 0.15, lagS: 60, plausibleRatePerS: 0.05, calmDelta: 1.2,
      peers: ['temp'], pos: { x: 26, y: 68, side: 'left' },
    },
  },

  // Balise LoRa sur pile : une mesure par minute en temps normal, toutes les 5 s en critique.
  device: {
    id: 'gardien-v07',
    batteryWh: 4.5,
    idleW: 0.00025,
    txCostJ: 0.06,
    txPeriodS: { normal: 60, incident: 15, critical: 5 },
    packetLoss: 0.03,
    rssi: { base: -102, noise: 3 },
  },

  causes: {
    sun: {
      label: 'Rayon de soleil', icon: 'sun',
      hint: 'Le soleil tourne : un rayon passe par la verrière et glisse lentement vers la vitrine.',
      effects: [{ target: 'lux', rate: 0.9 }],
    },
    crowd: {
      label: 'Groupe scolaire', icon: 'users',
      hint: 'Trente élèves se pressent autour de la vitrine : leur respiration humidifie et réchauffe l’air.',
      effects: [{ target: 'hum', rate: 0.008 }, { target: 'temp', rate: 0.0004 }],
    },
    fault: {
      label: 'Panne du luxmètre', icon: 'wrench',
      hint: 'Le capteur de lumière se dérègle et ajoute 190 lx. Le Gardien comprendra-t-il que la pièce n’est pas vraiment éclairée ?',
      fault: { sensor: 'lux', kind: 'spike', amount: 190 },
    },
  },

  actions: {
    blind: {
      label: 'Fermer le store de la verrière',
      hint: 'Coupe le soleil pour toute la salle, mais le store motorisé met 3 minutes à descendre, et la salle passe dans la pénombre.',
      delayS: 180,
      effects: [{ kind: 'removeCause', cause: 'sun' }],
      costs: [{ key: 'gloom', perS: 1 }],
    },
    cover: {
      label: 'Fermer le volet de la vitrine',
      hint: 'Immédiat : plus aucune lumière sur la pièce. Mais plus personne ne la voit.',
      effects: [
        { kind: 'set', target: 'lux', value: 0 },
        { kind: 'rest', target: 'lux', value: 0 },
        { kind: 'rate', target: 'lux', rate: -1 },
      ],
      costs: [{ key: 'hidden', perS: 1 }],
    },
    dim: {
      label: 'Baisser les spots à 20 lx',
      hint: 'Immédiat, et la pièce reste visible, mais on la lit mal. N’arrête pas le soleil.',
      effects: [{ kind: 'rest', target: 'lux', value: 20 }],
      costs: [{ key: 'gloom', perS: 1 }],
    },
    limit: {
      label: 'Limiter l’accès à la salle',
      hint: 'Le groupe sort et les entrées sont filtrées : l’air se stabilise, mais des visiteurs attendent dehors.',
      effects: [{ kind: 'removeCause', cause: 'crowd' }],
      costs: [{ key: 'queue', perS: 1 }],
    },
  },

  costs: {
    hidden: { label: 'Pièce cachée au public', unit: 's' },
    gloom: { label: 'Visite dans la pénombre', unit: 's' },
    queue: { label: 'Visiteurs en attente', unit: 's' },
  },

  rules: [
    {
      id: 'lux-rise', level: 'incident',
      when: { kind: 'slope', sensor: 'lux', perMin: 40, forS: 10 },
      title: 'La lumière monte vite',
      message: 'Plus de 40 lx par minute : un rayon de soleil approche de la pièce.',
      recommend: ['blind'],
    },
    {
      id: 'lux-high', level: 'incident',
      when: { kind: 'threshold', sensor: 'lux', above: 120, hysteresis: 10, forS: 30 },
      title: 'Trop de lumière sur la pièce',
      message: 'Plus de 120 lx sur un papier prévu pour 50 lx : la décoloration s’accélère.',
      recommend: ['blind'],
      decisions: ['blind', 'cover', 'dim', 'wait'],
    },
    {
      id: 'sun-direct', level: 'critical',
      when: { kind: 'threshold', sensor: 'lux', above: 250, hysteresis: 15, forS: 20 },
      title: 'Soleil direct sur la pièce',
      message: 'Plus de 250 lx, cinq fois la limite : chaque minute laisse une trace irréversible. Sans réponse dans 3 min, le Gardien fermera lui-même le volet.',
      recommend: ['cover', 'blind'],
      decisions: ['cover', 'blind', 'dim', 'wait'],
      auto: { action: 'cover', afterS: 180 },
    },
    {
      id: 'dose-budget', level: 'incident',
      when: { kind: 'threshold', sensor: 'dose', above: 500, hysteresis: 5, forS: 0 },
      title: 'Budget lumière du jour dépassé',
      message: 'La pièce a reçu plus de 500 lx·h aujourd’hui : au-delà, elle vieillit plus vite que prévu.',
      recommend: ['cover', 'dim'],
    },
    {
      id: 'warm', level: 'incident',
      when: { kind: 'threshold', sensor: 'temp', above: 24, hysteresis: 0.5, forS: 60 },
      title: 'Vitrine trop chaude',
      message: 'Plus de 24 °C dans la vitrine : le papier se dessèche.',
      recommend: ['blind', 'cover'],
    },
    {
      id: 'dry', level: 'incident',
      when: { kind: 'threshold', sensor: 'hum', below: 42, hysteresis: 1, forS: 60 },
      title: 'Air trop sec dans la vitrine',
      message: 'Moins de 42 % d’humidité : le papier se rétracte et peut gondoler.',
      recommend: ['blind'],
    },
    {
      id: 'damp', level: 'incident',
      when: { kind: 'threshold', sensor: 'hum', above: 57, hysteresis: 1, forS: 60 },
      title: 'Air trop humide',
      message: 'Plus de 57 % d’humidité : risque de moisissures et de taches.',
      recommend: ['limit'],
      decisions: ['limit', 'wait'],
    },
    {
      id: 'damp-crit', level: 'critical',
      when: { kind: 'threshold', sensor: 'hum', above: 62, hysteresis: 1, forS: 60 },
      title: 'Humidité dangereuse',
      message: 'Plus de 62 % : les moisissures peuvent se développer en quelques jours.',
      recommend: ['limit'],
    },
  ],

  kpis: [
    { id: 'ttc', label: 'Passage en critique', compute: 'timeToCritical', unit: '', format: 'duration', better: 'higher' },
    { id: 'tic', label: 'Temps en état critique', compute: 'timeInCritical', unit: '', format: 'duration', better: 'lower' },
    { id: 'dose', label: 'Dose de lumière reçue (jour)', compute: 'max', of: 'dose', unit: 'lx·h', format: 'number', decimals: 0, better: 'lower' },
    { id: 'luxmax', label: 'Éclairement maximal', compute: 'max', of: 'lux', unit: 'lx', format: 'number', decimals: 0, better: 'lower' },
    { id: 'hidden', label: 'Pièce cachée au public', compute: 'cost', of: 'hidden', unit: '', format: 'duration', better: 'lower' },
    { id: 'gloom', label: 'Visite dans la pénombre', compute: 'cost', of: 'gloom', unit: '', format: 'duration', better: 'lower' },
    { id: 'queue', label: 'Visiteurs en attente', compute: 'cost', of: 'queue', unit: '', format: 'duration', better: 'lower' },
    { id: 'bat', label: 'Pile du Gardien', compute: 'batteryEnd', unit: '%', format: 'percent', decimals: 2, better: 'higher' },
  ],

  guide: [
    { text: 'Le Gardien veille sur la vitrine 07. Ses quatre mesures arrivent par radio, ici, toutes les minutes.', until: 'next', target: 'measures' },
    { text: 'Déclenche un danger : « Simuler un dépassement » envoie 340 lx d’un coup sur la pièce.', until: 'cause.added', target: 'overshoot' },
    { text: 'Le Gardien s’alarme : lumière rouge, signal sonore, une émission toutes les 5 s. Il va te demander quoi faire…', until: 'decision.requested' },
    { text: 'Volet, store ou spots ? Avant de choisir, compare : « Comparer deux futurs ».', until: 'fork.opened', target: 'compare' },
    { text: 'Même instant, même hasard : seule la décision change. Applique un futur. Sans réponse 3 min, le Gardien ferme lui-même le volet.', until: 'fork.applied' },
    { text: 'Bonus : « Panne du luxmètre ». Le Gardien comprendra-t-il que c’est son capteur qui ment ?', until: 'sensor.suspect', target: 'cause:fault' },
    { text: 'Fais glisser la frise pour remonter le temps et rejouer une autre décision.', until: 'manual', target: 'timeline' },
  ],

  overshoot: {
    label: 'soleil direct, 340 lx sur la pièce',
    hint: 'Amène tout de suite 340 lx sur la pièce (seuil critique : 250 lx) pour voir le Gardien réagir.',
    set: { lux: 340 },
    causes: ['sun'],
  },
};
