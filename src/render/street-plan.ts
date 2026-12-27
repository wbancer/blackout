import { chance, createRng, range } from '../sim/rng';
import type { HouseDef } from '../sim/house/def';
import { COLUMN_W, type SewerLayout } from '../sim/sewer/layout';
import { houseLook, type HouseLook } from './house-look';

// What stands on the street above a sewer. All of it follows from the building numbers.

/** The front of a house, seen from the ladder that leads up to its door. */
export const FACADE = { left: -58, w: 296 };

/** Those of the game, before the one that his key fits. There is no job in the others, so nobody has brought them light. */
export const isFinished = (number: number, goal: number, houses: readonly HouseDef[]): boolean => number < goal && houses.some((h) => h.number === number);

/** Shape of the houses in which there is no job. */
const STRANGER = { rows: 3, columns: 1, rooms: [], enemies: [] } as const;

/** The face of the tower with that number: see `houseLook`. */
export const faceOf = (number: number, houses: readonly HouseDef[]): HouseLook & { def: HouseDef } => {
  const def = houses.find((h) => h.number === number) ?? { ...STRANGER, number, rooms: [], enemies: [] };
  return { ...houseLook(def), def };
};

/** What stands between the houses, with the width that it needs. */
export const THING_W = { lamp: 70, tree: 118, bush: 84, bench: 92 };
export interface StreetThing {
  kind: keyof typeof THING_W;
  x: number;
  h: number;
}

/** Between two lamps, more or less. */
const LAMP_EVERY = 560;

export function streetPlan({ width, houses, goal }: Pick<SewerLayout, 'width' | 'houses' | 'goal'>): StreetThing[] {
  const rng = createRng(100 * goal.number + 50);
  const things: StreetThing[] = [];
  const isFree = (x: number, w: number) =>
    houses.every((h) => x + w / 2 <= h.x + FACADE.left || x - w / 2 >= h.x + FACADE.left + FACADE.w) &&
    things.every((t) => Math.abs(t.x - x) >= (w + THING_W[t.kind]) / 2 + 6);
  const put = (kind: StreetThing['kind'], x: number, h: number) => {
    if (isFree(x, THING_W[kind])) things.push({ kind, x, h });
  };
  for (let x = COLUMN_W; x < width; x += range(rng, LAMP_EVERY - 60, LAMP_EVERY + 60)) {
    // Where a house stands, the lamp stands beside it.
    const free = [0, 80, 160, 240, 320].map((dx) => x + dx).find((at) => isFree(at, THING_W.lamp));
    if (free === undefined) continue;
    put('lamp', free, 118);
    x = free;
  }
  for (let x = range(rng, 60, 120); x < width; x += range(rng, 90, 240)) {
    if (chance(rng, 0.7)) put('tree', x, range(rng, 54, 84));
    else put(chance(rng, 0.7) ? 'bush' : 'bench', x, range(rng, 20, 30));
  }
  return things;
}
