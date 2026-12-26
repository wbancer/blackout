import { int, next, pick, type Rng } from '../rng';
import { COLUMNS_PER_NUMBER, STREET, TIERS } from './layout';

/** Columns beyond the first and the last house. */
const END_COLUMNS = 3;
/** Columns between two walls of a tier: short runs are rarer, as they are mostly climbing. */
const RUN_LENGTHS = [2, 3, 4, 4];
/** How much chance counts against progress in the choice of the next ladder, in columns: more makes the way wind more. */
const WHIM = 2;
/** Steps of the way per column between the houses: a step is one column walked or one tier climbed. */
const MAX_WINDING = 1.8;
/** Makes ladders over two tiers rarer: 0 not at all, 1 as rare as can be. */
const LONG_PENALTY = 0.5;
/** One ladder into a dead end per so many columns, if there is room. */
const COLUMNS_PER_DECOY = 5;
/** Steps back from a dead end to the way. */
const MAX_WAY_BACK = 6;
/** Columns between the barrier and any house, at least. */
const HOUSE_CLEARANCE = 5;
/** The ladders to the raft, counted from the column behind the barrier: 3 columns apart, with the barrier in the middle. */
const TO_RAFT = [-2, 1] as const;

interface Cell {
  tier: number;
  column: number;
}

/** A ladder from one tier, or the street, down to another. */
interface Shaft {
  column: number;
  top: number;
  bottom: number;
}

/** A sewer in cells: one per tier and column. */
export interface SewerPlan {
  columns: number;
  houses: { number: number; column: number }[];
  /** For each tier the columns with a wall on their left. */
  walls: number[][];
  shafts: Shaft[];
  /** Columns of the two ladders down to the raft, if there is one: the only way past a barrier through all tiers. */
  crossing: [number, number] | null;
}

/** A maze under the street from one building number to another, with a way through and dead ends beside it. */
export function generateSewer(from: number, to: number, rng: Rng, withCrossing = false): SewerPlan {
  const houses = Array.from({ length: to - from + 1 }, (_, i) => ({ number: from + i, column: END_COLUMNS + i * COLUMNS_PER_NUMBER }));
  const columns = houses.at(-1)!.column + END_COLUMNS + 1;
  const toStreet = houses.map(({ column }) => ({ column, top: STREET, bottom: 0 }));
  const [start, goal] = [houses[0]!, houses.at(-1)!].map(({ column }) => ({ tier: 0, column })) as [Cell, Cell];
  for (;;) {
    const barrier = withCrossing ? pick(rng, houses.slice(1)).column - int(rng, HOUSE_CLEARANCE, COLUMNS_PER_NUMBER - HOUSE_CLEARANCE - 1) : null;
    const walls = Array.from({ length: TIERS }, () => placeWalls(columns, barrier, rng));
    let way: SewerPlan | null;
    if (barrier === null) way = findWay({ columns, houses, walls, shafts: toStreet, crossing: null }, start, goal, rng);
    else {
      // First to the ladder on this side of the water, and then on from the one on the other side.
      const [near, far] = TO_RAFT.map((side) => ({ tier: TIERS - 1, column: barrier + side })) as [Cell, Cell];
      const toRaft = [near, far].map(({ column }) => ({ column, top: TIERS - 1, bottom: TIERS }));
      way = findWay({ columns, houses, walls, shafts: [...toStreet, ...toRaft], crossing: [near.column, far.column] }, start, near, rng);
      way &&= findWay(way, far, goal, rng);
    }
    if (!way) continue;
    const { length, wayBack } = survey(way);
    if (length <= MAX_WINDING * (to - from) * COLUMNS_PER_NUMBER && wayBack <= MAX_WAY_BACK) return addDeadEnds(way, rng);
  }
}

/** Cuts a tier into runs, one of which ends at the barrier. */
function placeWalls(columns: number, barrier: number | null, rng: Rng): number[] {
  if (barrier !== null) return [...placeWalls(barrier, null, rng), barrier, ...placeWalls(columns - barrier, null, rng).map((column) => barrier + column)];
  const walls: number[] = [];
  for (let column = 0; ; ) {
    const left = columns - column;
    column += pick(rng, RUN_LENGTHS.filter((n) => n === left || left - n >= RUN_LENGTHS[0]!));
    if (column === columns) return walls;
    walls.push(column);
  }
}

/** Adds ladders that lead from one cell to another through the dry tiers. Null if the walls do not allow it. */
function findWay(plan: SewerPlan, from: Cell, to: Cell, rng: Rng): SewerPlan | null {
  const { walls } = plan;
  /** The run that a cell belongs to, by the column after its last. */
  const runOf = ({ tier, column }: Cell) => walls[tier]!.find((w) => w > column) ?? plan.columns;
  const goalRun = runOf(to);
  const visited = walls.map(() => new Set<number>());
  const everywhere = allShafts(plan.columns);

  const goOn = (at: Cell, shafts: Shaft[]): SewerPlan | null => {
    const run = runOf(at);
    if (at.tier === to.tier && run === goalRun) return { ...plan, shafts };
    visited[at.tier]!.add(run);
    const exits = ranked(
      everywhere.filter((s) => (s.top === at.tier || s.bottom === at.tier) && runOf({ ...at, column: s.column }) === run),
      (s) => -Math.abs(goalRun - runOf(otherEnd(s, at))) + WHIM * liking(s, rng),
    );
    for (const shaft of exits) {
      const there = otherEnd(shaft, at);
      if (visited[there.tier]!.has(runOf(there)) || isInTheWay(shaft, shafts)) continue;
      const way = goOn(there, [...shafts, shaft]);
      if (way) return way;
    }
    return null;
  };
  return goOn(from, plan.shafts);
}

/** Adds ladders that lead to new places, as long as they are neither short cuts nor too far off the way. */
function addDeadEnds(plan: SewerPlan, rng: Rng): SewerPlan {
  let wanted = Math.round(plan.columns / COLUMNS_PER_DECOY);
  let known = survey(plan);
  for (const shaft of ranked(allShafts(plan.columns), (s) => liking(s, rng))) {
    if (wanted === 0) break;
    const ends = [shaft.top, shaft.bottom].filter((tier) => known.isReached({ tier, column: shaft.column }));
    if (ends.length !== 1 || isInTheWay(shaft, plan.shafts)) continue;
    const more = { ...plan, shafts: [...plan.shafts, shaft] };
    const found = survey(more);
    if (found.length < known.length || found.wayBack > MAX_WAY_BACK) continue;
    plan = more;
    known = found;
    wanted--;
  }
  return plan;
}

const allShafts = (columns: number): Shaft[] =>
  Array.from({ length: columns }, (_, column) =>
    [1, 2].flatMap((tiers) => Array.from({ length: TIERS - tiers }, (_, top) => ({ column, top, bottom: top + tiers }))),
  ).flat();

const otherEnd = ({ column, top, bottom }: Shaft, { tier }: Cell): Cell => ({ column, tier: top === tier ? bottom : top });

const liking = ({ top, bottom }: Shaft, rng: Rng) => next(rng) - (bottom - top > 1 ? LONG_PENALTY : 0);

/** The highest first. */
const ranked = (shafts: Shaft[], rank: (shaft: Shaft) => number): Shaft[] =>
  shafts
    .map((shaft) => ({ shaft, rank: rank(shaft) }))
    .sort((a, b) => b.rank - a.rank)
    .map(({ shaft }) => shaft);

/** Ladders in one column would look like a single one if they met. */
const isInTheWay = ({ column, top, bottom }: Shaft, others: readonly Shaft[]) =>
  others.some((o) => o.column === column && o.top <= bottom && top <= o.bottom);

/**
 * What the player finds, in steps of one column or one tier: `length` of the shortest way,
 * and `wayBack` to a shortest way from the farthest cell that he can reach.
 */
function survey({ columns, houses, walls, shafts, crossing }: SewerPlan) {
  // The flooded tier has cells, too, though only the raft connects them.
  const near: number[][] = Array.from({ length: (TIERS + 1) * columns }, () => []);
  const link = (a: number, b: number) => {
    near[a]!.push(b);
    near[b]!.push(a);
  };
  walls.forEach((tier, t) => {
    for (let c = 1; c < columns; c++) if (!tier.includes(c)) link(t * columns + c - 1, t * columns + c);
  });
  if (crossing) for (let c = crossing[0] + 1; c <= crossing[1]; c++) link(TIERS * columns + c - 1, TIERS * columns + c);
  for (const { column, top, bottom } of shafts) {
    for (let t = Math.max(top, 0); t < bottom; t++) link(t * columns + column, (t + 1) * columns + column);
  }
  /** Steps to each cell from the nearest of the given ones. */
  const distances = (from: number[]) => {
    const steps = Array<number>(near.length).fill(Infinity);
    for (const cell of from) steps[cell] = 0;
    const queue = [...from];
    for (const cell of queue) {
      for (const to of near[cell]!) {
        if (steps[to] !== Infinity) continue;
        steps[to] = steps[cell]! + 1;
        queue.push(to);
      }
    }
    return steps;
  };
  const goal = houses.at(-1)!.column;
  const fromStart = distances([houses[0]!.column]);
  const fromGoal = distances([goal]);
  const length = fromStart[goal]!;
  const toWay = distances([...near.keys()].filter((cell) => fromStart[cell]! + fromGoal[cell]! === length));
  return {
    length,
    isReached: ({ tier, column }: Cell) => fromStart[tier * columns + column] !== Infinity,
    wayBack: Math.max(...toWay.filter((n) => n < Infinity)),
  };
}
