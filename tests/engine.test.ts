import { describe, expect, it } from 'vitest';
import { neutralPack as pack } from '../src/mission/neutral';
import { createState, type SimEvent, type SimInput, type SimState } from '../src/engine/state';
import { applyInput, step } from '../src/engine/step';
import { fork } from '../src/engine/fork';

function run(s: SimState, seconds: number, ev: SimEvent[] = []) {
  const n = Math.round(seconds / pack.sim.dt);
  for (let i = 0; i < n; i++) step(s, pack, ev);
  return ev;
}

function input(s: SimState, i: SimInput) {
  const ev: SimEvent[] = [];
  applyInput(s, pack, i, ev);
  return ev;
}

describe('déterminisme', () => {
  it('même graine et mêmes entrées : même trajectoire, au bit près', () => {
    const a = createState(pack, 42);
    const b = createState(pack, 42);
    input(a, { type: 'addCause', id: 'overload' });
    input(b, { type: 'addCause', id: 'overload' });
    run(a, 600);
    run(b, 600);
    expect(a).toEqual(b);
  });

  it('graines différentes : bruit différent', () => {
    const a = createState(pack, 1);
    const b = createState(pack, 2);
    run(a, 60);
    run(b, 60);
    expect(a.sensors.temp.value).not.toBe(b.sensors.temp.value);
  });
});

describe('état normal', () => {
  it('sans perturbation, aucune alerte en 2 h simulées (pas de faux positif)', () => {
    const s = createState(pack);
    const ev = run(s, 7200);
    expect(ev.filter((e) => e.type === 'alert.raised')).toEqual([]);
    expect(s.level).toBe('normal');
  });
});

describe('surcharge', () => {
  it('passe en incident, demande une décision, puis devient critique si on attend', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'overload' });
    const ev = run(s, 600);
    const decision = ev.find((e) => e.type === 'decision.requested');
    expect(decision && decision.type === 'decision.requested' && decision.alertId).toBe('overload');
    expect(s.level).toBe('critical');
  });

  it('les futurs parallèles départagent « couper » et « attendre »', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'overload' });
    const ev: SimEvent[] = [];
    while (!ev.some((e) => e.type === 'decision.requested')) step(s, pack, ev);
    const r = fork(s, pack, 'cut', 'wait', 'current');
    expect(r.a.kpis.ttc).toBeNull(); // couper : jamais critique
    expect(r.b.kpis.ttc).not.toBeNull(); // attendre : devient critique
    expect(r.a.kpis.svc).toBeGreaterThan(0); // mais couper a un coût
    expect(r.b.kpis.svc).toBe(0);
  });

  it('dédoubler ne modifie pas l\'état présent', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'overload' });
    run(s, 60);
    const before = structuredClone(s);
    fork(s, pack, 'cut', 'wait', 'current');
    expect(s).toEqual(before);
  });

  it('même décision des deux côtés : futurs identiques', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'heat' });
    run(s, 120);
    const r = fork(s, pack, 'ventilate', 'ventilate', 'temp');
    expect(r.a).toEqual(r.b);
  });
});

describe('chaleur : la décision n\'est pas évidente', () => {
  it('ventiler évite le critique et ne coupe pas le service ; couper coûte du service', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'heat' });
    const ev: SimEvent[] = [];
    while (!ev.some((e) => e.type === 'decision.requested')) step(s, pack, ev);
    const r = fork(s, pack, 'ventilate', 'cut', 'temp');
    expect(r.a.kpis.ttc).toBeNull();
    expect(r.a.kpis.svc).toBe(0);
    expect(r.a.kpis.nrj).toBeGreaterThan(0);
    expect(r.b.kpis.svc).toBeGreaterThan(0);
    const w = fork(s, pack, 'wait', 'wait', 'temp');
    expect(w.a.kpis.ttc).not.toBeNull(); // attendre mène au critique
  });
});

describe('le capteur qui ment', () => {
  it('une panne brutale est détectée comme suspecte, sans fausse alerte critique', () => {
    const s = createState(pack);
    run(s, 120);
    input(s, { type: 'addCause', id: 'fault' });
    const ev = run(s, 300);
    const suspect = ev.find((e) => e.type === 'sensor.suspect');
    expect(suspect && suspect.type === 'sensor.suspect' && suspect.peersCalm).toBe(true);
    expect(s.level).toBe('incident');
    expect(ev.some((e) => e.type === 'alert.raised' && e.level === 'critical')).toBe(false);
  });

  it('une coupure commandée par l\'objet ne rend pas son capteur suspect', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'overload' });
    run(s, 120);
    input(s, { type: 'action', id: 'cut' });
    const ev = run(s, 300);
    expect(ev.some((e) => e.type === 'sensor.suspect')).toBe(false);
    expect(s.level).toBe('normal');
  });

  it('panne pendant une vraie surchauffe : diagnostiquée, puis la vraie alerte revient après recalibration', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'heat' });
    run(s, 60);
    input(s, { type: 'addCause', id: 'fault' });
    const ev = run(s, 30);
    expect(ev.some((e) => e.type === 'sensor.suspect' && e.sensor === 'temp')).toBe(true);
    input(s, { type: 'action', id: 'recalibrate:temp' });
    run(s, 900);
    expect(s.sensors.temp.suspect).toBe(false);
    expect(s.alerts['temp-high']?.active).toBe(true); // la chaleur, elle, est bien réelle
  });

  it('recalibrer répare le capteur et revient à la normale', () => {
    const s = createState(pack);
    run(s, 120);
    input(s, { type: 'addCause', id: 'fault' });
    run(s, 30);
    input(s, { type: 'action', id: 'recalibrate:temp' });
    run(s, 60);
    expect(s.sensors.temp.suspect).toBe(false);
    expect(s.level).toBe('normal');
  });
});

describe('fuite d\'eau', () => {
  it('eau + courant devient critique ; couper l\'évite', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'leak' });
    const ev: SimEvent[] = [];
    while (!ev.some((e) => e.type === 'decision.requested')) step(s, pack, ev);
    const r = fork(s, pack, 'cut', 'wait', 'hum');
    expect(r.a.kpis.ttc).toBeNull();
    expect(r.b.kpis.ttc).not.toBeNull();
  });
});

describe('objet connecté réaliste', () => {
  it('émet plus souvent en état critique, donc vide sa batterie plus vite', () => {
    const calm = createState(pack);
    run(calm, 1800);
    const hot = createState(pack);
    input(hot, { type: 'addCause', id: 'overload' });
    run(hot, 1800);
    expect(hot.energyJ).toBeLessThan(calm.energyJ);
    expect(hot.seq).toBeGreaterThan(calm.seq * 3);
  });

  it('les messages portent source: "sim"', () => {
    const s = createState(pack);
    const ev = run(s, 120);
    const msgs = ev.filter((e) => e.type === 'telemetry');
    expect(msgs.length).toBeGreaterThan(0);
    for (const m of msgs) if (m.type === 'telemetry') expect(m.msg.source).toBe('sim');
  });
});
