import { SIM_HZ } from '../src/sim/constants';
import type { GameState } from '../src/sim/game';
import { createPlayer } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import { buildSewer, COLUMN_W, STREET, tierFloor, type SewerLayout } from '../src/sim/sewer/layout';
import { createRaft } from '../src/sim/sewer/raft';
import { createSewer, stepSewer, type SewerEvent, type SewerState } from '../src/sim/sewer/step';
import { noInput, type Input } from '../src/sim/types';

/**
 * A small sewer of 10 columns with three houses: 1 above column 1 (the start), 2 above 5 and 3 above 8 (the goal).
 * Ladders: column 2 from tier 0 to 1, column 4 from 0 to 2. Walls: tier 0 before columns 3 and 7, tier 1 before 6.
 */
export const smallSewer = (): SewerLayout =>
  buildSewer({
    columns: 10,
    houses: [{ number: 1, column: 1 }, { number: 2, column: 5 }, { number: 3, column: 8 }],
    walls: [[3, 7], [6], [], []],
    shafts: [
      ...[1, 5, 8].map((column) => ({ column, top: STREET, bottom: 0 })),
      { column: 2, top: 0, bottom: 1 },
      { column: 4, top: 0, bottom: 2 },
    ],
    crossing: null,
  });

/**
 * A sewer of 12 columns with a barrier before column 6. Ladders: from the raft at columns 4 and 7 to the lowest dry tier,
 * and from there to the top at columns 2 and 9.
 */
export const dividedSewer = (): SewerLayout =>
  buildSewer({
    columns: 12,
    houses: [{ number: 1, column: 1 }, { number: 2, column: 10 }],
    walls: [[6], [6], [6], [6]],
    shafts: [
      ...[1, 10].map((column) => ({ column, top: STREET, bottom: 0 })),
      ...[2, 9].map((column) => ({ column, top: 0, bottom: 3 })),
      ...[4, 7].map((column) => ({ column, top: 3, bottom: 4 })),
    ],
    crossing: [4, 7],
  });

export const columnX = (column: number) => (column + 0.5) * COLUMN_W;

/** The small sewer or another one, empty, with the player standing on a tier in the middle of a column. */
export function standAt(column: number, tier: number, facing: 1 | -1 = 1, layout = smallSewer()): SewerState {
  const state: SewerState = { ...createSewer(1, 2, createRng(1), 0), layout, found: layout.walls.map(() => false), raft: createRaft(layout) };
  state.player = { ...createPlayer(columnX(column), tierFloor(tier)), mode: 'ground', facing };
  return state;
}

/** The sewer that a game is in. */
export function sewerOf({ stage }: GameState): SewerState {
  if (stage.kind !== 'sewer') throw new Error('not in a sewer');
  return stage;
}

/** Holds the keys for so long, or until something is the case. */
export function run(state: SewerState, keys: Partial<Input>, seconds: number, until = () => false, rng = createRng(1)): SewerEvent[] {
  const events: SewerEvent[] = [];
  for (let i = 0; i < Math.round(seconds * SIM_HZ) && !until(); i++) events.push(...stepSewer(state, { ...noInput, ...keys }, rng));
  return events;
}

export const types = (events: SewerEvent[]) => events.map((e) => e.type);
