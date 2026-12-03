/**
 * Point d'entrée : importer ce module enregistre la balise <et-si-twin>.
 *
 *   <script type="module" src="et-si.js"></script>
 *   <et-si-twin></et-si-twin>
 *
 * Pour changer de mission : `document.querySelector('et-si-twin').pack = monPack;`
 */
export { EtSiTwin } from './view/element';
export { TwinRuntime } from './core/runtime';
export type { TwinEvent, TwinContext } from './core/runtime';
export { neutralPack } from './mission/neutral';
export { vitrinePack } from './mission/vitrine';
export type * from './mission/schema';
