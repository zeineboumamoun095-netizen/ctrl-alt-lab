import type { ActionDef, MissionPack } from '../mission/schema';
import { tr } from '../core/i18n';

/**
 * Actions fournies par le moteur, quel que soit le pack :
 *  - `wait` : ne rien faire (toujours une option honnête à comparer) ;
 *  - `recalibrate:<capteur>` : réparer un capteur jugé suspect.
 */
export function getAction(pack: MissionPack, id: string): ActionDef | undefined {
  if (pack.actions[id]) return pack.actions[id];
  if (id === 'wait') {
    return { label: tr('e.wait'), hint: tr('e.waitHint'), effects: [] };
  }
  if (id.startsWith('recalibrate:')) {
    const sensor = id.slice('recalibrate:'.length);
    const def = pack.sensors[sensor];
    if (!def) return undefined;
    return {
      label: tr('e.recal', { s: def.label.toLowerCase() }),
      hint: tr('e.recalHint'),
      effects: [{ kind: 'repairSensor', sensor }],
    };
  }
  return undefined;
}

export function actionLabel(pack: MissionPack, id: string): string {
  return getAction(pack, id)?.label ?? id;
}
