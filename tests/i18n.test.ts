import { afterEach, describe, expect, it } from 'vitest';
import { vitrinePack as pack } from '../src/mission/vitrine';
import '../src/mission/vitrine.i18n';
import { localizePack } from '../src/mission/localize';
import { setLang, tr } from '../src/core/i18n';
import { fmtDuration, fmtNumber } from '../src/core/format';
import { createState, type SimEvent } from '../src/engine/state';
import { applyInput, step } from '../src/engine/step';

function simulate() {
  const s = createState(pack);
  const ev: SimEvent[] = [];
  applyInput(s, pack, { type: 'overshoot' }, ev);
  for (let i = 0; i < 1200; i++) step(s, pack, ev);
  return { s, ev };
}

afterEach(() => {
  setLang('fr');
  localizePack(pack, 'fr');
});

describe('Langues (fr, en, ar)', () => {
  it('la langue ne change aucun chiffre de la simulation', () => {
    const fr = simulate();
    setLang('ar');
    localizePack(pack, 'ar');
    const ar = simulate();
    expect(ar.s.t).toBe(fr.s.t);
    expect(ar.s.level).toBe(fr.s.level);
    expect(ar.s.world).toEqual(fr.s.world);
    expect(ar.ev.map((e) => e.type)).toEqual(fr.ev.map((e) => e.type));
    // … mais les textes sont bien en arabe.
    const raised = ar.ev.find((e) => e.type === 'alert.raised' && e.id === 'sun-direct');
    expect(raised && 'title' in raised ? raised.title : '').toBe('شمس مباشرة على القطعة');
  });

  it('le retour au français restaure les textes d’origine', () => {
    const before = { name: pack.meta.objectName, rule: pack.rules[0].title, guide: pack.guide[0].text, cause: pack.causes.sun.hint };
    localizePack(pack, 'en');
    expect(pack.meta.objectName).toBe('Display-Case Guardian');
    expect(pack.rules[0].title).not.toBe(before.rule);
    localizePack(pack, 'fr');
    expect({ name: pack.meta.objectName, rule: pack.rules[0].title, guide: pack.guide[0].text, cause: pack.causes.sun.hint }).toEqual(before);
  });

  it('chaque langue a les mêmes clés que le français', async () => {
    const keys = ['lvl.critical', 'f.foot', 'e.peersCalm', 'l.auto', 'u.min'];
    for (const l of ['fr', 'en', 'ar']) {
      setLang(l);
      for (const k of keys) expect(tr(k)).not.toBe(k);
    }
    setLang('en');
    expect(fmtNumber(20.5, 1)).toBe('20.5');
    expect(fmtDuration(180)).toBe('3 min');
    setLang('fr');
    expect(fmtNumber(20.5, 1)).toBe('20,5');
  });
});
