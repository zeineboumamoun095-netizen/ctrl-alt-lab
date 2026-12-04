/**
 * Signaux sonores de l'objet, synthétisés (Web Audio, aucun fichier à charger).
 * Le navigateur n'autorise le son qu'après un geste de l'utilisateur : le contexte audio
 * est créé au premier clic dans le composant, et tout reste silencieux avant.
 */
export type Cue = 'vigilance' | 'danger' | 'recover' | 'reflex';

const NOTES: Record<Cue, { f: number; at: number; dur: number; type: OscillatorType; gain: number }[]> = {
  // Deux notes descendantes, douces : « attention ».
  vigilance: [
    { f: 880, at: 0, dur: 0.22, type: 'sine', gain: 0.16 },
    { f: 660, at: 0.2, dur: 0.32, type: 'sine', gain: 0.14 },
  ],
  // Trois impulsions rapprochées, plus tendues : « danger ».
  danger: [0, 0.18, 0.36].flatMap((at) => [
    { f: 988, at, dur: 0.12, type: 'triangle' as OscillatorType, gain: 0.2 },
    { f: 1480, at, dur: 0.12, type: 'sine' as OscillatorType, gain: 0.06 },
  ]),
  // Accord montant : retour au calme.
  recover: [
    { f: 523, at: 0, dur: 0.5, type: 'sine', gain: 0.1 },
    { f: 659, at: 0.12, dur: 0.5, type: 'sine', gain: 0.09 },
    { f: 784, at: 0.24, dur: 0.6, type: 'sine', gain: 0.08 },
  ],
  // Clic mécanique grave : le volet se ferme tout seul.
  reflex: [
    { f: 196, at: 0, dur: 0.18, type: 'square', gain: 0.06 },
    { f: 147, at: 0.16, dur: 0.3, type: 'square', gain: 0.05 },
  ],
};

export class Sound {
  private ctx: AudioContext | null = null;
  muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** À appeler depuis un geste de l'utilisateur (clic, touche). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  play(cue: Cue) {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state === 'closed') return;
    // Un contexte tout juste créé peut encore être suspendu : on le relance, puis on joue.
    if (ctx.state !== 'running') {
      void ctx.resume().then(() => this.schedule(ctx, cue), () => undefined);
      return;
    }
    this.schedule(ctx, cue);
  }

  private schedule(ctx: AudioContext, cue: Cue) {
    const t0 = ctx.currentTime + 0.02;
    for (const n of NOTES[cue]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = n.type;
      osc.frequency.value = n.f;
      g.gain.setValueAtTime(0, t0 + n.at);
      g.gain.linearRampToValueAtTime(n.gain, t0 + n.at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0 + n.at);
      osc.stop(t0 + n.at + n.dur + 0.05);
    }
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
