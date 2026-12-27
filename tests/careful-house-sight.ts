import { BAT_SPEED, type Bat } from '../src/sim/house/enemies/bat';
import { SPARK_SPEED, type Spark } from '../src/sim/house/enemies/spark';
import { VERMIN, type Vermin } from '../src/sim/house/enemies/vermin';
import { corridorFloor, CORRIDOR_H } from '../src/sim/house/layout';
import type { HouseState } from '../src/sim/house/step';
import type { Tv } from '../src/sim/house/tv';
import { PLAYER_H } from '../src/sim/player';
import type { Seen } from './careful-senses';

/** What moves in a house. */
export type Thing = Vermin | Bat | Spark | ({ kind: 'tv' } & Tv);

/** Seconds that he needs to get past a main, on foot or in a jump. */
const CROSSING_SECONDS = 0.9;
/** So near does he not come to a spark on a main, up and down included. */
const MAIN_MARGIN = 70;

/** All that moves in the house, as it is now. */
export const thingsIn = ({ enemies, tvs }: Readonly<HouseState>): Seen<Thing>[] => [
  // The way of a spark is changed in place, so it needs a copy.
  ...enemies.map((e) => (e.kind === 'spark' ? { ...e, lead: { ...e.lead }, corners: [...e.corners], self: e } : { ...e, self: e })),
  ...tvs.map((tv) => ({ kind: 'tv' as const, ...tv, self: tv })),
];

/** Where a spark will be so many seconds after he saw it: along its crackle, and then straight on. */
export function sparkAt({ x, y, corners, lead }: Spark, seconds: number): { x: number; y: number } {
  let left = SPARK_SPEED * seconds;
  let from = { x, y };
  for (const to of [...corners, lead]) {
    const distance = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
    if (left <= distance && distance > 0) {
      const share = left / distance;
      return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
    }
    left -= distance;
    from = to;
  }
  return { x: from.x + lead.dx * left, y: from.y + lead.dy * left };
}

/** Whether a spark comes by at a main while he gets past it on the floor of a corridor, seen `ago` seconds ago. */
export const isMainTaken = (spark: Spark, main: number, floor: number, ago: number): boolean =>
  Array.from({ length: 10 }, (_, i) => sparkAt(spark, ago + (i * CROSSING_SECONDS) / 9)).some(
    (at) => Math.abs(at.x - main) < MAIN_MARGIN && at.y > floor - CORRIDOR_H - 20 && at.y < floor + 30,
  );

/** Where something seen `ago` seconds ago has got to: he is used to his own delay, but not to surprises. */
export function xNow(thing: Seen<Thing>, ago: number): number {
  switch (thing.kind) {
    case 'spark':
      return sparkAt(thing, ago).x;
    case 'bat':
      return thing.crossing ? thing.x + thing.facing * BAT_SPEED * ago : thing.x;
    case 'tv':
      return thing.x;
    default:
      return thing.mode === 'walking' ? thing.x + thing.facing * VERMIN[thing.kind].speed * ago : thing.x;
  }
}

/** Whether a spider is on its way down, or not yet up again out of his way. */
export const isOnThread = ({ mode, y, corridor }: Vermin): boolean =>
  mode !== 'walking' && mode !== 'chewing' && !(mode === 'climbing' && y < corridorFloor(corridor) - PLAYER_H - 15);
