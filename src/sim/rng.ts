/** Seeded generator (mulberry32). Plain data, so it can live inside a serialised game state. */
export interface Rng {
  state: number;
}

export const createRng = (seed: number): Rng => ({ state: seed >>> 0 });

/** Float in [0, 1). */
export function next(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}

/** Float in [min, max). */
export const range = (rng: Rng, min: number, max: number): number => min + next(rng) * (max - min);

/** Integer in [min, max], both ends included. */
export const int = (rng: Rng, min: number, max: number): number => Math.floor(range(rng, min, max + 1));

/** True with the given probability. */
export const chance = (rng: Rng, probability: number): boolean => next(rng) < probability;

export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick: empty list');
  return items[int(rng, 0, items.length - 1)]!;
}

/** The same items in any order. */
export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const rest = [...items];
  return items.map(() => rest.splice(int(rng, 0, rest.length - 1), 1)[0]!);
}
