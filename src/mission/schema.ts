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
  /** Influences : dérivée += k × (excès de `from` au-dessus de son équilibre). */
  couplings?: { from: string; k: number }[];
  min?: number;
  max?: number;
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
  /** Événement qui fait passer à l'étape suivante. */
  until: 'cause.added' | 'decision.requested' | 'fork.opened' | 'fork.applied' | 'sensor.suspect' | 'manual';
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
}
