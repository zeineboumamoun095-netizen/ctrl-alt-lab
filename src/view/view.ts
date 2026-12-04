import type { Level } from '../mission/schema';
import type { SimState } from '../engine/state';

/** Contrat commun aux représentations de l'objet (2D SVG ou 3D WebGL). */
export interface TwinView {
  readonly el: Element;
  /** Appelé à chaque image : la vue reflète l'état de la simulation. */
  update(s: SimState, sensorLevel: Record<string, Level | null>): void;
  /** Une émission radio réelle de l'objet (ou un paquet perdu). */
  pulse(lost: boolean, reduced: boolean): void;
  /** L'objet émet un signal sonore d'alarme : la vue montre d'où vient le son. */
  beep?(level: Level, reduced: boolean): void;
  /** 'led' | 'sensor:<id>' | 'cause:<id>' */
  highlight(target: string): void;
  /** Moment de bascule : les animations ralentissent avec le temps simulé. */
  setSlow?(slow: boolean): void;
  reset(): void;
  dispose(): void;
}
