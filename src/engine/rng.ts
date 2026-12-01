/**
 * Générateur pseudo-aléatoire à graine (mulberry32). Son état vit DANS l'état de simulation :
 * cloner l'état clone aussi le hasard, ce qui rend les futurs parallèles comparables et la démo reproductible.
 */
export interface RngHolder {
  rng: number;
}

export function rand(h: RngHolder): number {
  const a = (h.rng = (h.rng + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Loi normale centrée réduite (Box–Muller). */
export function gauss(h: RngHolder): number {
  const u = Math.max(rand(h), 1e-12);
  const v = rand(h);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
