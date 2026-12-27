import { WORLD_W } from '../src/sim/constants';
import { COLUMN_W, TIERS, tierFloor, type SewerLayout } from '../src/sim/sewer/layout';
import type { SewerState } from '../src/sim/sewer/step';

/**
 * How someone finds his way through a sewer that he does not know. He expects the best of whatever he has not seen:
 * no wall where the lamp has not shone, and a ladder through all tiers where he has not been yet. So he runs into
 * dead ends and turns round, as a person does; only that he forgets nothing and never stops to think.
 */
export function createSearch({ layout, found }: Readonly<SewerState>) {
  const { crossing, walls, terrain } = layout;
  const columns = Array.from({ length: layout.width / COLUMN_W }, (_, c) => (c + 0.5) * COLUMN_W);
  const isSeen = columns.map(() => false);
  let known = '';
  let believed = layout;

  /** The sewer as he imagines it when the screen begins at `left`. Another object only if he has learned something. */
  return (left: number): SewerLayout => {
    columns.forEach((x, i) => (isSeen[i] ||= x > left && x < left + WORLD_W));
    const now = [...isSeen, ...found].map(Number).join('');
    if (now === known) return believed;
    known = now;
    const sees = (x: number) => isSeen[columns.indexOf(x)]!;
    const knowsRaft = !!crossing && crossing.every(sees);
    // Where there is a raft, no other way leads past. That much he has learned.
    const isBarrier = (x: number) => knowsRaft && x === (crossing[0] + crossing[1]) / 2;
    const unknown = walls.filter((wall, i) => !found[i] && !isBarrier(wall.x + wall.w / 2));
    believed = {
      ...layout,
      walls: walls.filter((wall) => !unknown.includes(wall)),
      crossing: knowsRaft ? crossing : null,
      terrain: {
        ...terrain,
        solids: terrain.solids.filter((solid) => !unknown.includes(solid)),
        ladders: [
          ...terrain.ladders.filter(({ x, top }) => sees(x) || (x === layout.goal.x && top < tierFloor(0))),
          ...columns.filter((x) => !sees(x)).map((x) => ({ x, top: tierFloor(0), bottom: tierFloor(TIERS - 1) })),
        ],
      },
    };
    return believed;
  };
}
