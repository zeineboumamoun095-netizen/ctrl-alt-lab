import { describe, expect, it } from 'vitest';
import { vitrinePack as pack } from '../src/mission/vitrine';
import { createState, type SimEvent, type SimInput, type SimState } from '../src/engine/state';
import { applyInput, step } from '../src/engine/step';
import { fork } from '../src/engine/fork';
import { profileAt } from '../src/mission/schema';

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
function untilDecision(s: SimState) {
  const ev: SimEvent[] = [];
  while (!ev.some((e) => e.type === 'decision.requested')) step(s, pack, ev);
  return ev;
}

describe('Gardien de vitrine : données crédibles', () => {
  it('profil quotidien : interpolation linéaire et la journée boucle', () => {
    const pts: [number, number][] = [[6 * 3600, 10], [18 * 3600, 30]];
    expect(profileAt(pts, 12 * 3600)).toBe(20);
    expect(profileAt(pts, 0)).toBe(20); // minuit, à mi-chemin entre 18 h et 6 h
  });

  it('deux jours sans perturbation : aucune alerte, cycle jour/nuit et dose remise à zéro', { timeout: 30000 }, () => {
    const s = createState(pack);
    const ev: SimEvent[] = [];
    let night = Infinity;
    let doseEvening = 0;
    for (let i = 0; i < 96; i++) {
      run(s, 1800, ev);
      const h = ((pack.sim.clockStartS! + s.t) % 86400) / 3600;
      if (h === 23) {
        night = Math.min(night, s.world.lux);
        doseEvening = s.world.dose;
      }
    }
    expect(ev.filter((e) => e.type === 'alert.raised')).toEqual([]);
    expect(night).toBeLessThan(0.01); // musée fermé : noir complet
    expect(doseEvening).toBeGreaterThan(380); // une journée à ~50 lx
    expect(doseEvening).toBeLessThan(500); // sous le budget
    expect(s.world.dose).toBeLessThan(100); // le lendemain matin, la dose est repartie de zéro
  });

  it('les mesures varient sans sauter : pas de valeurs tirées au hasard', () => {
    const s = createState(pack);
    let prev = s.sensors.temp.value;
    let maxJump = 0;
    for (let i = 0; i < 1200; i++) {
      step(s, pack, []);
      maxJump = Math.max(maxJump, Math.abs(s.sensors.temp.value - prev));
      prev = s.sensors.temp.value;
    }
    expect(maxJump).toBeLessThan(0.3);
  });
});

describe('Gardien de vitrine : seuils et réactions', () => {
  it('« Simuler un dépassement » : critique dès le pas suivant, décision demandée', () => {
    const s = createState(pack);
    run(s, 60);
    const ev = input(s, { type: 'overshoot' });
    step(s, pack, ev);
    expect(ev.some((e) => e.type === 'overshoot')).toBe(true);
    expect(s.level).toBe('critical');
    expect(ev.some((e) => e.type === 'decision.requested')).toBe(true);
    expect(s.sensors.lux.suspect).toBe(false); // un saut voulu ne fait pas passer le capteur pour menteur
  });

  it('sans réponse, le Gardien ferme lui-même le volet après 3 min', () => {
    const s = createState(pack);
    input(s, { type: 'overshoot' });
    const ev = run(s, 400);
    const auto = ev.find((e) => e.type === 'action.auto');
    expect(auto && auto.type === 'action.auto' && auto.id).toBe('cover');
    expect(s.level).toBe('normal');
    expect(s.sensors.lux.suspect).toBe(false);
  });

  it('si quelqu’un a déjà agi, pas de réflexe automatique', () => {
    const s = createState(pack);
    input(s, { type: 'overshoot' });
    run(s, 5);
    input(s, { type: 'action', id: 'blind' });
    const ev = run(s, 400);
    expect(ev.some((e) => e.type === 'action.auto')).toBe(false);
  });

  it('volet fermé pendant des heures : 0 lx n’est pas pris pour une panne', () => {
    const s = createState(pack);
    input(s, { type: 'action', id: 'cover' });
    const ev = run(s, 3 * 3600);
    expect(ev.some((e) => e.type === 'sensor.suspect')).toBe(false);
  });

  it('le soleil : la meilleure décision n’est pas évidente sans comparer', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'sun' });
    untilDecision(s);
    const a = fork(s, pack, 'cover', 'blind', 'lux');
    const b = fork(s, pack, 'dim', 'wait', 'lux');
    const [cover, blind, dim, wait] = [a.a, a.b, b.a, b.b];
    // Le volet protège le mieux… mais cache la pièce au public.
    expect(cover.kpis.dose!).toBeLessThan(blind.kpis.dose!);
    expect(cover.kpis.hidden).toBeGreaterThan(0);
    expect(blind.kpis.hidden).toBe(0);
    // Le store évite le critique sans cacher la pièce, mais assombrit la salle.
    expect(blind.kpis.ttc).toBeNull();
    expect(blind.kpis.gloom).toBeGreaterThan(0);
    // Baisser les spots garde la pièce visible mais laisse passer beaucoup de lumière.
    expect(dim.kpis.dose!).toBeGreaterThan(blind.kpis.dose!);
    // Attendre mène au critique, jusqu'au réflexe du Gardien.
    expect(wait.kpis.ttc).not.toBeNull();
    expect(wait.kpis.hidden).toBeGreaterThan(0);
  });

  it('panne du luxmètre : diagnostiquée comme panne, pas de fausse alerte critique', () => {
    const s = createState(pack);
    run(s, 120);
    input(s, { type: 'addCause', id: 'fault' });
    const ev = run(s, 300);
    const sus = ev.find((e) => e.type === 'sensor.suspect');
    expect(sus && sus.type === 'sensor.suspect' && sus.peersCalm).toBe(true);
    expect(ev.some((e) => e.type === 'alert.raised' && e.level === 'critical')).toBe(false);
  });

  it('groupe scolaire : l’humidité monte progressivement jusqu’à l’alerte', () => {
    const s = createState(pack);
    input(s, { type: 'addCause', id: 'crowd' });
    const ev = untilDecision(s);
    const d = ev.find((e) => e.type === 'decision.requested');
    expect(d && d.type === 'decision.requested' && d.alertId).toBe('damp');
    expect(s.t).toBeGreaterThan(600); // pas instantané : l'air change lentement
    const r = fork(s, pack, 'limit', 'wait', 'hum');
    expect(r.a.kpis.ttc).toBeNull();
    expect(r.b.kpis.ttc).not.toBeNull();
    expect(r.a.kpis.queue).toBeGreaterThan(0);
  });
});
