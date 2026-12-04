/**
 * Schéma du « pack de mission » : la SEULE partie du projet qui dépend du sujet national.
 * Le moteur, les vues et les intégrations lisent ce schéma et n'en connaissent pas le contenu.
 * Voir docs/03-mission-pack.md.
 */

export type Level = 'normal' | 'incident' | 'critical';
export const LEVEL_RANK: Record<Level, number> = { normal: 0, incident: 1, critical: 2 };

/** Grandeur réelle du monde simulé (cachée : l'interface ne voit que ce que mesurent les capteurs). */
export interface WorldVarDef {
  label: string;
  unit: string;
  initial: number;
  /** Valeur d'équilibre vers laquelle la grandeur revient d'elle-même. */
  rest: number;
  /** Constante de temps du retour à l'équilibre, en secondes simulées. */
  tau: number;
  /**
   * Influences : dérivée += k × (excès de `from` au-dessus de son équilibre).
   * Avec `raw`, c'est la valeur brute de `from` qui compte (ex. une dose qui intègre un flux).
   */
  couplings?: { from: string; k: number; raw?: boolean }[];
  min?: number;
  max?: number;
  /**
   * Cycle quotidien : l'équilibre suit une courbe selon l'heure de la journée
   * (points [secondes depuis minuit, valeur], interpolés linéairement, période 24 h).
   */
  profile?: [number, number][];
  /**
   * Dérive lente et aléatoire autour de l'équilibre (processus d'Ornstein-Uhlenbeck) :
   * nuages, courants d'air… `sigma` = écart type à l'équilibre, `tauS` = durée typique d'une fluctuation.
   * Avec `relative`, l'amplitude suit l'équilibre du moment (pas de fluctuation quand il vaut 0).
   */
  wander?: { sigma: number; tauS: number; relative?: boolean };
  /** Remise à une valeur chaque jour à une heure donnée (s depuis minuit), ex. une dose quotidienne. */
  dailyReset?: { atS: number; value: number };
}

export interface SensorDef {
  /** Clé de `world` mesurée par ce capteur. */
  measures: string;
  label: string;
  unit: string;
  decimals: number;
  /** Écart type du bruit de mesure. */
  noise: number;
  /** Temps de réponse du capteur (s). */
  lagS: number;
  /** Variation maximale physiquement crédible (unité / s). Au-delà : capteur suspect. */
  plausibleRatePerS: number;
  /** Variation sur 60 s en dessous de laquelle ce capteur est considéré « calme ». */
  calmDelta: number;
  /** Capteurs corrélés, consultés pour distinguer panne capteur et vrai danger. */
  peers?: string[];
  /** Bornes physiques de la lecture (ex. un luxmètre ne lit jamais moins de 0). */
  min?: number;
  max?: number;
  /** Position du capteur sur l'objet (0–100 en x et y) et côté de l'étiquette. */
  pos: { x: number; y: number; side: 'left' | 'right' };
}

export interface DeviceDef {
  id: string;
  batteryWh: number;
  /** Consommation au repos (W). */
  idleW: number;
  /** Énergie consommée par émission radio (J). */
  txCostJ: number;
  /** Période d'émission selon l'état : l'objet émet plus souvent quand ça va mal. */
  txPeriodS: Record<Level, number>;
  /** Probabilité de perte d'un paquet radio (0–1). */
  packetLoss: number;
  rssi: { base: number; noise: number };
}

/** Perturbation que l'utilisateur pose dans la scène. */
export interface CauseDef {
  label: string;
  icon: string;
  hint: string;
  /** Effet continu sur la dynamique du monde (unité / s). */
  effects?: { target: string; rate: number }[];
  /** Panne capteur injectée (ponctuelle : elle persiste jusqu'à recalibration). */
  fault?: { sensor: string; kind: 'stuck' | 'spike'; amount?: number };
}

export type ActionEffect =
  | { kind: 'removeCause'; cause: string }
  /** Changement instantané d'une grandeur (ex. couper le courant), appliqué une fois. */
  | { kind: 'set'; target: string; value: number }
  | { kind: 'rest'; target: string; value: number }
  | { kind: 'rate'; target: string; rate: number }
  | { kind: 'repairSensor'; sensor: string };

export interface ActionDef {
  label: string;
  hint: string;
  /** Délai avant que l'action prenne effet (s). */
  delayS?: number;
  effects: ActionEffect[];
  /** Coûts comptabilisés au bilan : par seconde tant que l'action est en cours, ou une seule fois. */
  costs?: { key: string; perS?: number; once?: number }[];
}

export type RuleCondition =
  | { kind: 'threshold'; sensor: string; above?: number; below?: number; hysteresis: number; forS: number }
  | { kind: 'slope'; sensor: string; perMin: number; forS?: number };

export interface RuleDef {
  id: string;
  level: Exclude<Level, 'normal'>;
  when: RuleCondition;
  /** Condition supplémentaire (ET), sans hystérésis. */
  also?: { sensor: string; above?: number; below?: number };
  title: string;
  message: string;
  /** Actions conseillées, la première est la recommandation principale. */
  recommend: string[];
  /** Si présent : déclenche un « moment de bascule » avec ces options. */
  decisions?: string[];
  /**
   * Réflexe de l'objet : si l'alerte dure `afterS` secondes sans que personne n'ait agi,
   * l'objet applique lui-même cette action.
   */
  auto?: { action: string; afterS: number };
}

/** Bouton « Simuler un dépassement » : amène instantanément le monde au-delà d'un seuil. */
export interface OvershootDef {
  label: string;
  hint: string;
  /** Valeurs réelles imposées d'un coup (les capteurs les lisent aussitôt). */
  set: Record<string, number>;
  /** Perturbations activées en même temps, pour que le dépassement dure. */
  causes?: string[];
}

export interface KpiDef {
  id: string;
  label: string;
  compute: 'timeToCritical' | 'timeInCritical' | 'max' | 'cost' | 'batteryEnd';
  /** Clé de `world` (max) ou de coût (cost). */
  of?: string;
  unit: string;
  format: 'duration' | 'number' | 'percent';
  decimals?: number;
  better: 'lower' | 'higher';
}

export interface GuideStep {
  text: string;
  /** Événement qui fait passer à l'étape suivante (`next` : bouton « Suivant »). */
  until: 'next' | 'cause.added' | 'overshoot' | 'decision.requested' | 'fork.opened' | 'fork.applied' | 'sensor.suspect' | 'manual';
  /** Élément mis en évidence pendant l'étape : 'overshoot' | 'measures' | 'compare' | 'timeline' | 'speed' | 'cause:<id>'. */
  target?: string;
}

export interface CostDef {
  label: string;
  unit: string;
}

export interface MissionPack {
  meta: {
    objectName: string;
    tagline: string;
    pitch: string;
    /** Décor de la vue 3D : 'museum' ajoute la vitrine gardée, sous un projecteur qui suit la lumière mesurée. */
    setting?: 'museum';
  };
  sim: {
    /** Pas de simulation (s simulées). */
    dt: number;
    /** Vitesse par défaut (s simulées par s réelle). */
    defaultSpeed: number;
    /** Facteur de ralenti au moment de bascule. */
    slowMotion: number;
    /** Horizon des futurs parallèles (s simulées). */
    forkHorizonS: number;
    seed: number;
    /** Heure de la journée au départ (s depuis minuit). Présent : l'horloge affiche l'heure, et les profils quotidiens s'appliquent. */
    clockStartS?: number;
  };
  world: Record<string, WorldVarDef>;
  sensors: Record<string, SensorDef>;
  device: DeviceDef;
  causes: Record<string, CauseDef>;
  actions: Record<string, ActionDef>;
  costs: Record<string, CostDef>;
  rules: RuleDef[];
  kpis: KpiDef[];
  guide: GuideStep[];
  overshoot?: OvershootDef;
}

/** Heure de la journée (s depuis minuit) à l'instant simulé `t`. */
export function timeOfDay(pack: MissionPack, t: number): number {
  const d = 86400;
  return ((((pack.sim.clockStartS ?? 0) + t) % d) + d) % d;
}

/** Valeur d'un profil quotidien à l'heure `tod` (interpolation linéaire, la journée boucle). */
const wrappedProfiles = new WeakMap<[number, number][], [number, number][]>();

export function profileAt(points: [number, number][], tod: number): number {
  if (!points.length) return 0;
  let wrapped = wrappedProfiles.get(points);
  if (!wrapped) {
    const pts = [...points].sort((a, b) => a[0] - b[0]);
    const first = pts[0];
    const last = pts[pts.length - 1];
    wrapped = [[last[0] - 86400, last[1]], ...pts, [first[0] + 86400, first[1]]];
    wrappedProfiles.set(points, wrapped);
  }
  for (let i = 1; i < wrapped.length; i++) {
    const [t1, v1] = wrapped[i];
    if (tod <= t1) {
      const [t0, v0] = wrapped[i - 1];
      return t1 === t0 ? v1 : v0 + ((v1 - v0) * (tod - t0)) / (t1 - t0);
    }
  }
  return wrapped[wrapped.length - 1][1];
}
