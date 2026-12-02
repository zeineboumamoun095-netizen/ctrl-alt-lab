import { describe, expect, it } from 'vitest';
import { neutralPack as pack } from '../src/mission/neutral';
import { SessionError, TwinSession } from '../mcp/session';

describe('session MCP', () => {
  it('décrit l’objet avec des identifiants utilisables', () => {
    const d = new TwinSession(pack).describe();
    expect(d.perturbations.map((p) => p.id)).toContain('overload');
    expect(d.actions.map((a) => a.id)).toEqual(expect.arrayContaining(['cut', 'wait', 'recalibrate:temp']));
  });

  it('surcharge → décision demandée → arrêt anticipé', () => {
    const s = new TwinSession(pack);
    s.addCause('overload');
    const r = s.advance(3600);
    expect(r.arret_anticipe).toBeDefined();
    expect(r.avance_s).toBeLessThan(3600);
    expect(r.etat.decision_en_attente?.options.map((o) => o.id)).toContain('cut');
  });

  it('comparer ne modifie pas le présent', () => {
    const s = new TwinSession(pack);
    s.addCause('overload');
    s.advance(3600);
    const before = JSON.stringify(s.runtime.state);
    const c = s.compare('cut', 'wait');
    expect(JSON.stringify(s.runtime.state)).toBe(before);
    expect(c.bilan.length).toBe(pack.kpis.length);
    expect(c.bilan.find((k) => k.critere === 'Passage en critique')?.meilleur).toBe('A');
  });

  it('identifiants inconnus : erreur explicite pour l’IA', () => {
    const s = new TwinSession(pack);
    expect(() => s.addCause('meteor')).toThrow(SessionError);
    expect(() => s.applyAction('teleport')).toThrow(/Valeurs possibles/);
    expect(() => s.addCause('overload')).not.toThrow();
    expect(() => s.addCause('overload')).toThrow(/déjà/);
  });

  it('déterministe : deux sessions identiques donnent le même état', () => {
    const a = new TwinSession(pack);
    const b = new TwinSession(pack);
    for (const s of [a, b]) {
      s.addCause('heat');
      s.advance(900, false);
    }
    expect(a.status()).toEqual(b.status());
  });
});
