import { describe, expect, it } from 'vitest';
import { createRng } from '../src/sim/rng';
import { generateSewer } from '../src/sim/sewer/generate';
import { buildSewer, COLUMN_W, COLUMNS_PER_NUMBER, HATCH_Y, TIERS, tierFloor, type SewerLayout } from '../src/sim/sewer/layout';
import { DECK_Y } from '../src/sim/sewer/raft';
import { distances, explore, footOf, type Cell } from './sewer-search';

const SEEDS = 1000;
/** Steps back from a dead end to a shortest way: columns walked and tiers climbed. */
const MAX_WAY_BACK = 6;
/** Steps of a shortest way per column between the houses. */
const MAX_WINDING = 1.8;
/** Columns between two walls of a tier. */
const RUN = { min: 2, max: 4 };

/** Every sewer but the first has a crossing. */
const SEWERS = [[1, 2], [2, 4], [4, 5], [5, 7]] as const;
const sewer = (from: number, to: number, seed: number) => buildSewer(generateSewer(from, to, createRng(seed), from > 1));

/** Lengths of the runs, in columns: how many cells follow each other without a wall. */
function runs(cells: Cell[]): number[] {
  const starts = cells.filter((c) => !c.next.some((n) => n.y === c.y && n.x < c.x));
  return starts.map((cell) => {
    let length = 1;
    for (let at: Cell | undefined = cell; (at = at.next.find((n) => n.y === at!.y && n.x > at!.x)); ) length++;
    return length;
  });
}

function measure(layout: SewerLayout, from: number, to: number) {
  const cells = explore(layout);
  const start = footOf(cells, layout, from);
  const goal = footOf(cells, layout, to);
  const fromStart = distances([start]);
  const fromGoal = distances([goal]);
  const length = fromStart.get(goal) ?? Infinity;
  const onWay = [...fromStart.keys()].filter((c) => fromStart.get(c)! + fromGoal.get(c)! === length);
  const wayBack = distances(onWay);
  // One of the shortest ways, cell by cell.
  const way = [start];
  while (way.at(-1) !== goal) way.push(way.at(-1)!.next.find((n) => fromGoal.get(n)! < fromGoal.get(way.at(-1)!)!)!);
  return {
    length,
    walked: way.slice(1).filter((c, i) => c.x !== way[i]!.x).length,
    climbs: way.slice(1).filter((c, i) => c.y !== way[i]!.y && way[i - 1]?.x !== c.x).length,
    up: way.slice(1).some((c, i) => c.y < way[i]!.y),
    /** Buildings whose column he has to go through on that way. */
    passed: layout.houses.filter((h) => way.some((c) => c.x === h.x)).map((h) => h.number),
    offWay: fromStart.size - onWay.length,
    wayBack: Math.max(...wayBack.values()),
    runs: runs(cells),
  };
}

describe.each(SEWERS)('1,000 sewers from house %i to house %i', (from, to) => {
  const columns = (to - from) * COLUMNS_PER_NUMBER;
  const all = Array.from({ length: SEEDS }, (_, seed) => {
    const layout = sewer(from, to, 1000 * from + seed);
    return { seed, layout, ...measure(layout, from, to) };
  });
  const failing = (isWrong: (one: (typeof all)[number]) => boolean) => all.filter(isWrong).map((one) => one.seed);

  it('can all be crossed', () => {
    expect(failing(({ length }) => length < columns || length === Infinity)).toEqual([]);
  });

  it('have dead ends, but none of them far from the way', () => {
    expect(failing(({ wayBack }) => wayBack > MAX_WAY_BACK)).toEqual([]);
    expect(failing(({ offWay }) => offWay < columns / 2)).toEqual([]);
  });

  it('have a wall every 2 to 4 columns on every tier', () => {
    expect(failing((one) => one.runs.some((n) => n < RUN.min || n > RUN.max))).toEqual([]);
  });

  it('take many ladders, up and down, but do not wind too much', () => {
    expect(failing(({ climbs, up }) => climbs < columns / 5 || !up)).toEqual([]);
    expect(failing(({ length }) => length > MAX_WINDING * columns)).toEqual([]);
    // Now and then the way leads back a bit.
    expect(all.filter(({ walked }) => walked > columns).length).toBeGreaterThan(SEEDS / 10);
  });

  it('lead past every locked house, none of which is a way on', () => {
    const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    expect(failing(({ passed }) => passed.join() !== numbers.join())).toEqual([]);
    // Their ladders end below the street, where there is no floor.
    const above = failing(({ layout: { terrain } }) => terrain.ladders.some((l) => l.top < tierFloor(0) && terrain.platforms.some((p) => p.y <= l.top)));
    expect(above).toEqual([]);
  });

  it('have a ladder to every house on the way, 20 columns apart', () => {
    const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    for (const { layout } of all) {
      const { houses, terrain, start, goal } = layout;
      expect(houses.map((h) => h.number)).toEqual(numbers);
      houses.slice(1).forEach((h, i) => expect(h.x - houses[i]!.x).toBe(COLUMNS_PER_NUMBER * COLUMN_W));
      expect(terrain.ladders.filter((l) => l.top === HATCH_Y).map((l) => l.x)).toEqual(houses.map((h) => h.x));
      expect(start).toEqual({ x: houses[0]!.x, y: tierFloor(0) });
      expect(goal).toEqual(houses.at(-1));
    }
  });

  it('have ladders over one tier and over two, which never touch each other', () => {
    const spans = new Set<number>();
    const touching = failing(({ layout: { terrain } }) =>
      terrain.ladders.some((a, i) => {
        if (a.top !== HATCH_Y) spans.add((a.bottom - a.top) / (tierFloor(1) - tierFloor(0)));
        return terrain.ladders.some((b, j) => i < j && a.x === b.x && a.top <= b.bottom && b.top <= a.bottom);
      }),
    );
    expect(touching).toEqual([]);
    expect([...spans].sort()).toEqual([1, 2]);
  });

  it('are all different', () => {
    const looks = all.map(({ layout: { terrain } }) => JSON.stringify(terrain));
    expect(new Set(looks).size).toBe(SEEDS);
  });
});

describe.each(SEWERS.slice(1))('the crossing in 1,000 sewers from house %i to house %i', (from, to) => {
  const all = Array.from({ length: SEEDS }, (_, seed) => ({ seed, layout: sewer(from, to, 1000 * from + seed) }));
  const failing = (isWrong: (layout: SewerLayout) => boolean) => all.filter(({ layout }) => isWrong(layout)).map((one) => one.seed);
  /** Where all four tiers are blocked, on the way from house to house. */
  const barriers = ({ walls, start, goal }: SewerLayout) =>
    [...new Set(walls.map((w) => w.x + w.w / 2))].filter((x) => x > start.x && x < goal.x && [0, 1, 2, 3].every((t) => walls.some((w) => w.x + w.w / 2 === x && w.y + w.h === tierFloor(t))));
  const reaches = (layout: SewerLayout, raft: boolean) => {
    const cells = explore(layout, raft);
    return distances([footOf(cells, layout, from)]).has(footOf(cells, layout, to));
  };

  it('is the only way to the other side', () => {
    expect(failing((layout) => !reaches(layout, true))).toEqual([]);
    expect(failing((layout) => reaches(layout, false))).toEqual([]);
  });

  it('is at the one place where all four dry tiers are blocked, far from every house', () => {
    expect(failing((layout) => barriers(layout).length !== 1)).toEqual([]);
    expect(failing((layout) => layout.houses.some((h) => Math.abs(h.x - barriers(layout)[0]!) < 5 * COLUMN_W))).toEqual([]);
    expect(new Set(all.map(({ layout }) => barriers(layout)[0])).size).toBeGreaterThan(5);
  });

  it('has a ladder on each side, 720 apart, from the lowest dry tier to the height of the deck', () => {
    expect(
      failing((layout) => {
        const [barrier] = barriers(layout);
        const ladders = layout.terrain.ladders.filter((l) => l.bottom > tierFloor(3));
        const xs = ladders.map((l) => l.x).sort((a, b) => a - b);
        return xs.join() !== layout.crossing!.join() || xs.join() !== `${barrier! - 360},${barrier! + 360}` || ladders.some((l) => l.top !== tierFloor(3) || l.bottom !== DECK_Y);
      }),
    ).toEqual([]);
  });
});

it('has no crossing in the first sewer', () => {
  const { crossing, terrain } = sewer(1, 2, 1);
  expect(crossing).toBeNull();
  expect(terrain.ladders.every((l) => l.bottom <= tierFloor(3))).toBe(true);
});

it('gives the same sewer for the same seed', () => {
  expect(sewer(2, 4, 5)).toEqual(sewer(2, 4, 5));
});

it('is closed on all sides, with room for the player on each of the four tiers', () => {
  const { terrain, width, walls } = sewer(1, 2, 1);
  expect(TIERS).toBe(4);
  expect(terrain.platforms).toEqual([0, 1, 2, 3].map((tier) => ({ x1: 0, x2: width, y: tierFloor(tier) })));
  expect(explore(sewer(1, 2, 1))).toHaveLength((4 * width) / COLUMN_W);
  for (const wall of walls) {
    expect(terrain.solids).toContainEqual(wall);
    // From slab to slab.
    expect(wall.h).toBe(170);
    expect([0, 1, 2, 3].map(tierFloor)).toContain(wall.y + wall.h);
    expect((wall.x + wall.w / 2) % COLUMN_W).toBe(0);
  }
});
