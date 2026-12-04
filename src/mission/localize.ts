import type { Lang } from '../core/i18n';
import type { MissionPack } from './schema';

type Labelled = Record<string, { label?: string; hint?: string }>;

/** Textes d'un pack, dans une langue. Toute clé absente garde le texte d'origine (français). */
export interface PackText {
  meta?: { objectName?: string; tagline?: string; pitch?: string };
  world?: Record<string, { label: string }>;
  sensors?: Record<string, { label: string }>;
  causes?: Record<string, { label: string; hint: string }>;
  actions?: Record<string, { label: string; hint: string }>;
  costs?: Record<string, { label: string }>;
  rules?: Record<string, { title: string; message: string }>;
  kpis?: Record<string, { label: string }>;
  guide?: string[];
  overshoot?: { label: string; hint: string };
}

const registry = new WeakMap<MissionPack, Partial<Record<Lang, PackText>>>();
const originals = new WeakMap<MissionPack, PackText>();

export function registerPackText(pack: MissionPack, texts: Partial<Record<Lang, PackText>>) {
  registry.set(pack, texts);
}

function pick<T extends { label?: string; hint?: string }>(o: Record<string, T>, withHint: boolean) {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, withHint ? { label: v.label, hint: v.hint } : { label: v.label }]));
}

function snapshot(p: MissionPack): PackText {
  return {
    meta: { objectName: p.meta.objectName, tagline: p.meta.tagline, pitch: p.meta.pitch },
    world: pick(p.world, false) as PackText['world'],
    sensors: pick(p.sensors, false) as PackText['sensors'],
    causes: pick(p.causes, true) as PackText['causes'],
    actions: pick(p.actions, true) as PackText['actions'],
    costs: pick(p.costs ?? {}, false) as PackText['costs'],
    rules: Object.fromEntries(p.rules.map((r) => [r.id, { title: r.title, message: r.message }])),
    kpis: Object.fromEntries(p.kpis.map((k) => [k.id, { label: k.label }])),
    guide: p.guide.map((g) => g.text),
    overshoot: p.overshoot ? { label: p.overshoot.label, hint: p.overshoot.hint } : undefined,
  };
}

function assign(target: Labelled, src: Labelled | undefined) {
  if (!src) return;
  for (const [k, v] of Object.entries(src)) if (target[k]) Object.assign(target[k], v);
}

/**
 * Applique au pack, sur place, les textes de la langue demandée (le français d'origine est mémorisé
 * au premier appel). Seuls des libellés changent : la simulation n'en dépend pas.
 */
export function localizePack(p: MissionPack, lang: Lang) {
  const texts = registry.get(p);
  if (!texts && !originals.has(p)) return;
  if (!originals.has(p)) originals.set(p, snapshot(p));
  const base = originals.get(p)!;
  for (const layer of lang === 'fr' ? [base] : [base, texts?.[lang]]) {
    if (!layer) continue;
    Object.assign(p.meta, layer.meta ?? {});
    assign(p.world as Labelled, layer.world);
    assign(p.sensors as Labelled, layer.sensors);
    assign(p.causes as Labelled, layer.causes);
    assign(p.actions as Labelled, layer.actions);
    assign((p.costs ?? {}) as Labelled, layer.costs);
    for (const r of p.rules) if (layer.rules?.[r.id]) Object.assign(r, layer.rules[r.id]);
    for (const k of p.kpis) if (layer.kpis?.[k.id]) Object.assign(k, layer.kpis[k.id]);
    layer.guide?.forEach((text, i) => p.guide[i] && (p.guide[i].text = text));
    if (p.overshoot && layer.overshoot) Object.assign(p.overshoot, layer.overshoot);
  }
}
