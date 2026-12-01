import type { MissionPack } from './schema';

/**
 * Pack NEUTRE de démonstration : une balise dans un local technique.
 * Il ne prétend pas deviner le sujet national 2026 ; il sert uniquement à valider le moteur et l'interface.
 * Au lancement de la Nuit, on écrit un nouveau pack sur ce modèle (voir docs/03-mission-pack.md).
 */
export const neutralPack: MissionPack = {
  meta: {
    objectName: 'Balise de démonstration',
    tagline: 'Exemple neutre : à remplacer par le pack du sujet national',
    pitch:
      "Une balise qui surveille un local technique et permet de comparer deux décisions avant de les prendre.",
  },

  sim: { dt: 0.5, defaultSpeed: 10, slowMotion: 0.1, forkHorizonS: 1800, seed: 2026 },

  world: {
    temp: {
      label: 'Température', unit: '°C', initial: 22, rest: 22, tau: 600,
      couplings: [{ from: 'current', k: 0.004 }], min: -20, max: 120,
    },
    hum: {
      label: 'Humidité', unit: '%', initial: 45, rest: 45, tau: 900,
      couplings: [{ from: 'temp', k: -0.0006 }], min: 0, max: 100,
    },
    current: { label: 'Courant', unit: 'A', initial: 8, rest: 8, tau: 60, min: 0, max: 60 },
  },

  sensors: {
    temp: {
      measures: 'temp', label: 'Température', unit: '°C', decimals: 1,
      noise: 0.12, lagS: 8, plausibleRatePerS: 0.3, calmDelta: 0.8,
      peers: ['hum', 'current'], pos: { x: 26, y: 34, side: 'left' },
    },
    hum: {
      measures: 'hum', label: 'Humidité', unit: '%', decimals: 0,
      noise: 0.5, lagS: 15, plausibleRatePerS: 0.5, calmDelta: 2.5,
      peers: ['temp'], pos: { x: 26, y: 66, side: 'left' },
    },
    current: {
      measures: 'current', label: 'Courant', unit: 'A', decimals: 1,
      noise: 0.08, lagS: 1, plausibleRatePerS: 2, calmDelta: 0.6,
      peers: ['temp'], pos: { x: 74, y: 50, side: 'right' },
    },
  },

  device: {
    id: 'balise-01',
    batteryWh: 0.5,
    idleW: 0.002,
    txCostJ: 0.12,
    txPeriodS: { normal: 30, incident: 10, critical: 2 },
    packetLoss: 0.04,
    rssi: { base: -88, noise: 3 },
  },

  causes: {
    overload: {
      label: 'Surcharge', icon: 'bolt',
      hint: 'Trop d’équipements branchés : le courant grimpe et chauffe le local.',
      effects: [{ target: 'current', rate: 0.25 }],
    },
    heat: {
      label: 'Chaleur', icon: 'heat',
      hint: 'Un équipement voisin chauffe le local.',
      effects: [{ target: 'temp', rate: 0.06 }],
    },
    leak: {
      label: 'Fuite d’eau', icon: 'water',
      hint: 'De l’eau s’infiltre : l’humidité monte.',
      effects: [{ target: 'hum', rate: 0.15 }],
    },
    fault: {
      label: 'Panne capteur', icon: 'wrench',
      hint: 'Le capteur de température se dérègle brutalement. La balise s’en rendra-t-elle compte ?',
      fault: { sensor: 'temp', kind: 'spike', amount: 27 },
    },
  },

  actions: {
    cut: {
      label: 'Couper l’alimentation',
      hint: 'Supprime la surcharge et la chaleur des équipements, mais interrompt le service.',
      effects: [
        { kind: 'removeCause', cause: 'overload' },
        { kind: 'set', target: 'current', value: 0 },
        { kind: 'rest', target: 'current', value: 0 },
        { kind: 'rate', target: 'temp', rate: -0.02 },
      ],
      costs: [{ key: 'service', perS: 1 }],
    },
    ventilate: {
      label: 'Ventiler',
      hint: 'Évacue la chaleur après 30 s de démarrage. Consomme de l’énergie, ne règle pas une surcharge.',
      delayS: 30,
      effects: [{ kind: 'rate', target: 'temp', rate: -0.05 }],
      costs: [{ key: 'energy', perS: 800 / 3600 }],
    },
  },

  costs: {
    service: { label: 'Service interrompu', unit: 's' },
    energy: { label: 'Énergie consommée', unit: 'Wh' },
  },

  rules: [
    {
      id: 'overload', level: 'incident',
      when: { kind: 'threshold', sensor: 'current', above: 16, hysteresis: 1, forS: 10 },
      title: 'Surcharge électrique',
      message: 'Le courant dépasse 16 A et continue de monter.',
      recommend: ['cut'],
      decisions: ['cut', 'ventilate', 'wait'],
    },
    {
      id: 'breaker', level: 'critical',
      when: { kind: 'threshold', sensor: 'current', above: 21.5, hysteresis: 1, forS: 30 },
      title: 'Risque de disjonction',
      message: 'Courant au-delà de 21,5 A depuis 30 s : risque d’échauffement des câbles.',
      recommend: ['cut'],
    },
    {
      id: 'temp-rise', level: 'incident',
      when: { kind: 'slope', sensor: 'temp', perMin: 2.5, forS: 10 },
      title: 'La température monte vite',
      message: 'Plus de 2,5 °C par minute : la situation va se dégrader.',
      recommend: ['ventilate'],
    },
    {
      id: 'temp-high', level: 'incident',
      when: { kind: 'threshold', sensor: 'temp', above: 35, hysteresis: 2, forS: 20 },
      title: 'Température élevée',
      message: 'Le local dépasse 35 °C.',
      recommend: ['ventilate', 'cut'],
      decisions: ['ventilate', 'cut', 'wait'],
    },
    {
      id: 'overheat', level: 'critical',
      when: { kind: 'threshold', sensor: 'temp', above: 50, hysteresis: 3, forS: 10 },
      title: 'Surchauffe',
      message: 'Le local dépasse 50 °C : les équipements sont en danger.',
      recommend: ['cut', 'ventilate'],
    },
    {
      id: 'damp', level: 'incident',
      when: { kind: 'threshold', sensor: 'hum', above: 75, hysteresis: 3, forS: 15 },
      title: 'Humidité anormale',
      message: 'L’humidité dépasse 75 % : présence d’eau probable.',
      recommend: ['cut'],
      decisions: ['cut', 'wait'],
    },
    {
      id: 'water-power', level: 'critical',
      when: { kind: 'threshold', sensor: 'hum', above: 85, hysteresis: 3, forS: 10 },
      also: { sensor: 'current', above: 1 },
      title: 'Eau et courant',
      message: 'Humidité au-delà de 85 % avec des équipements sous tension.',
      recommend: ['cut'],
    },
  ],

  kpis: [
    { id: 'ttc', label: 'Passage en critique', compute: 'timeToCritical', unit: '', format: 'duration', better: 'higher' },
    { id: 'tic', label: 'Temps en état critique', compute: 'timeInCritical', unit: '', format: 'duration', better: 'lower' },
    { id: 'tmax', label: 'Température maximale', compute: 'max', of: 'temp', unit: '°C', format: 'number', decimals: 1, better: 'lower' },
    { id: 'svc', label: 'Service interrompu', compute: 'cost', of: 'service', unit: '', format: 'duration', better: 'lower' },
    { id: 'nrj', label: 'Énergie consommée', compute: 'cost', of: 'energy', unit: 'Wh', format: 'number', decimals: 0, better: 'lower' },
    { id: 'bat', label: 'Batterie de la balise', compute: 'batteryEnd', unit: '%', format: 'percent', decimals: 1, better: 'higher' },
  ],

  guide: [
    { text: 'Glisse « Surcharge » près de la balise (ou appuie simplement dessus).', until: 'cause.added' },
    { text: 'Observe : le courant grimpe et la balise émet plus souvent. Attends qu’elle te demande quoi faire…', until: 'decision.requested' },
    { text: 'Avant de choisir, compare : « Comparer deux futurs ».', until: 'fork.opened' },
    { text: 'Les deux futurs partent du même instant. Applique celui que tu préfères.', until: 'fork.applied' },
    { text: 'Bonus : glisse « Panne capteur ». La balise comprendra-t-elle que c’est son capteur qui ment ?', until: 'sensor.suspect' },
    { text: 'Fais glisser la frise du temps, en bas, pour revenir en arrière et rejouer une décision.', until: 'manual' },
  ],
};
