import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../src/sim/constants';
import { KILL_REACH, LEAD, SPARK_SPEED, type Spark } from '../src/sim/house/enemies/spark';
import { CABLE_H, corridorFloor, MAINS_X } from '../src/sim/house/layout';
import type { HouseState } from '../src/sim/house/step';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import { complete, of, oneColumn, run, standAt, tap, types } from './house';

const SPARK = { kind: 'spark' } as const;
const [LEFT, RIGHT] = MAINS_X;
const FLOOR = corridorFloor(1);
const cableY = (c: number) => corridorFloor(c) - CABLE_H;

/** The player stands at x in a corridor; those in `live` are live. */
function scene(corridor: number, x: number, live: number[] = []) {
  const state = standAt(oneColumn(SPARK), corridor, x);
  for (const c of live) state.corridors[c] = complete(state.corridors[c]!);
  return { state, spark: state.enemies[0] as Spark };
}

/** Lets it run to the right along the cable of corridor 1 from x, undisturbed by junctions. */
function onCable(state: HouseState, x: number) {
  Object.assign(state.enemies[0]!, { x, y: cableY(1), corners: [], lead: { x: x + LEAD, y: cableY(1), dx: 1, dy: 0 } });
}

describe('the way of the spark', () => {
  it('begins at the top of the right main, far from the player, with its crackle 1 s ahead', () => {
    const state = standAt(oneColumn(SPARK), 2, 100);
    const spark = state.enemies[0] as Spark;
    expect(LEAD).toBe(260);
    expect(spark.x).toBe(RIGHT);
    expect(spark.y).toBeLessThan(cableY(0) + 5);
    expect(spark.lead.y - spark.y).toBeCloseTo(LEAD);
  });

  it('begins at the top of the left main where the house says so, all else alike', () => {
    const [right, left] = standAt(oneColumn(SPARK, { ...SPARK, from: 'left' }), 2, 100).enemies as [Spark, Spark];
    expect(left).toEqual({ ...right, x: LEFT, lead: { ...right.lead, x: LEFT } });
  });

  it('is up and down the same main at 260 while no corridor is live', () => {
    const { state, spark } = scene(2, 100);
    const ys: number[] = [];
    const { phase } = spark;
    run(state, {}, 30, () => {
      expect(spark.x).toBe(RIGHT);
      ys.push(spark.y);
      return false;
    });
    expect(spark.phase - phase).toBeCloseTo(30 * SPARK_SPEED);
    expect(Math.min(...ys)).toBeCloseTo(cableY(0), 0);
    expect(Math.max(...ys)).toBeCloseTo(cableY(2), 0);
  });

  it('is along mains and live cables only, without a turn back or a stop on the way', () => {
    const { state, spark } = scene(2, 960, [0, 1]);
    const visited = { mains: new Set<number>(), cables: new Set<number>() };
    let last = { x: spark.x, y: spark.y };
    let heading = '';
    run(state, { down: true }, 200, () => {
      const onMain = spark.x === LEFT || spark.x === RIGHT;
      const cable = [0, 1, 2].find((c) => spark.y === cableY(c));
      expect(onMain || cable === 0 || cable === 1).toBe(true);
      if (onMain) visited.mains.add(spark.x);
      else visited.cables.add(cable!);
      const [dx, dy] = [spark.x - last.x, spark.y - last.y];
      if (dx !== 0 && dy !== 0) heading = '';
      else if (dx !== 0 || dy !== 0) {
        expect(Math.abs(dx + dy)).toBeLessThanOrEqual(SPARK_SPEED / SIM_HZ + 1e-6);
        const next = `${Math.sign(dx)},${Math.sign(dy)}`;
        // Back only where nothing leads on: under corridor 1, whose cable is the lowest live one.
        if (heading === `${-Math.sign(dx)},${-Math.sign(dy)}`.replaceAll('-0', '0')) expect(Math.abs(spark.y - cableY(2))).toBeLessThan(5);
        heading = next;
      }
      last = { x: spark.x, y: spark.y };
      return false;
    }, createRng(4));
    expect(visited.mains).toEqual(new Set([LEFT, RIGHT]));
    expect(visited.cables).toEqual(new Set([0, 1]));
  });

  it('is chosen at random', () => {
    const ways = Array.from({ length: 10 }, (_, seed) => {
      const { state, spark } = scene(2, 100, [1]);
      run(state, {}, 2.5, undefined, createRng(seed));
      return spark.x === RIGHT;
    });
    expect(new Set(ways).size).toBe(2);
  });

  it('is the one its crackle took exactly 1 s before', () => {
    const { state, spark } = scene(2, 1100, [0, 1, 2]);
    const crackle: { x: number; y: number }[] = [];
    run(state, { down: true }, 60, () => {
      crackle.push({ x: spark.lead.x, y: spark.lead.y });
      const before = crackle[crackle.length - 1 - SIM_HZ];
      if (before) {
        expect(spark.x).toBeCloseTo(before.x, 3);
        expect(spark.y).toBeCloseTo(before.y, 3);
      }
      return false;
    }, createRng(8));
  });
});

describe('the touch of the spark', () => {
  it('kills whoever stands under the cable, but not if he ducks', () => {
    const standing = scene(1, 900, [1]).state;
    onCable(standing, 700);
    expect(of('died', run(standing, {}, 2))).toEqual([{ type: 'died', cause: 'spark' }]);
    const ducked = scene(1, 900, [1]).state;
    onCable(ducked, 700);
    run(ducked, { down: true }, 0.1);
    expect(of('died', run(ducked, { down: true }, 2))).toEqual([]);
  });

  it('reaches 22 from its centre to his box', () => {
    expect(KILL_REACH).toBe(22);
    const { state, spark } = scene(1, 900);
    const at = (x: number, y: number) => {
      // It moves up by one step before the test is made.
      Object.assign(spark, { x, y: y + SPARK_SPEED / SIM_HZ, corners: [], lead: { x, y: y - 100, dx: 0, dy: -1 } });
      Object.assign(state.player, createPlayer(900, FLOOR));
      state.respawnIn = 0;
      return types(tap(state, {})).includes('died');
    };
    expect(at(900 + 20 + 21, FLOOR - 40)).toBe(true);
    expect(at(900 + 20 + 23, FLOOR - 40)).toBe(false);
    expect(at(900, FLOOR - 80 - 21)).toBe(true);
    expect(at(900, FLOOR - 80 - 25)).toBe(false);
    // Round the corner of the box.
    expect(at(900 + 20 + 14, FLOOR - 80 - 13)).toBe(true);
    expect(at(900 + 20 + 18, FLOOR - 80 - 16)).toBe(false);
  });

  it('kills on the main', () => {
    const { state } = scene(1, RIGHT);
    expect(of('died', run(state, {}, 3))).toEqual([{ type: 'died', cause: 'spark' }]);
  });

  it('does not reach someone who ducks under the main in the basement', () => {
    const { state } = scene(2, RIGHT);
    expect(of('died', run(state, { down: true }, 10))).toEqual([]);
  });

  it('spares a player who has just returned beside it, long enough to walk away', () => {
    const { state, spark } = scene(1, 900, [1]);
    onCable(state, 860);
    expect(of('died', run(state, {}, 0.1))).toHaveLength(1);
    expect(types(run(state, {}, RESPAWN_SECONDS + 0.05))).toContain('respawned');
    // The worst case: it comes along just then.
    onCable(state, state.player.x - 60);
    expect(of('died', run(state, {}, PROTECTION_SECONDS - 0.1))).toEqual([]);
    expect(spark.x - state.player.x).toBeGreaterThan(100);
    expect(state.player.mode).toBe('ground');
  });
});

it('a spark survives the electrocution of all others and is plain data', () => {
  const { state, spark } = scene(2, 100, [0, 1, 2]);
  run(state, {}, 20);
  expect(state.enemies).toEqual([spark]);
  expect(JSON.parse(JSON.stringify(state))).toEqual(state);
});
