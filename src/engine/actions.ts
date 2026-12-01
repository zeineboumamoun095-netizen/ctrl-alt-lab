import type { ActionDef, MissionPack } from '../mission/schema';

/**
 * Actions fournies par le moteur, quel que soit le pack :
 *  - `wait` : ne rien faire (toujours une option honnête à comparer) ;
 *  - `recalibrate:<capteur>` : réparer un capteur jugé suspect.
 */
export function getAction(pack: MissionPack, id: string): ActionDef | undefined {
  if (pack.actions[id]) return pack.actions[id];
  if (id === 'wait') {
    return { label: 'Attendre', hint: 'Ne rien faire pour l’instant et laisser la situation évoluer.', effects: [] };
  }
  if (id.startsWith('recalibrate:')) {
    const sensor = id.slice('recalibrate:'.length);
    const def = pack.sensors[sensor];
    if (!def) return undefined;
    return {
      label: `Recalibrer le capteur ${def.label.toLowerCase()}`,
      hint: 'Remet le capteur à zéro. Si c’était une panne, les mesures redeviennent fiables.',
      effects: [{ kind: 'repairSensor', sensor }],
    };
  }
  return undefined;
}

export function actionLabel(pack: MissionPack, id: string): string {
  return getAction(pack, id)?.label ?? id;
}
