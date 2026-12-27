import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../src/sim/constants';
import { LEAD } from '../src/sim/house/enemies/spark';
import { CABLE_H, corridorFloor, MAINS_X } from '../src/sim/house/layout';
import { stepHouse } from '../src/sim/house/step';
import { createRng } from '../src/sim/rng';
import { createCrocodile } from '../src/sim/sewer/crocodile';
import { buildSewer, STREET, tierFloor } from '../src/sim/sewer/layout';
import { stepSewer } from '../src/sim/sewer/step';
import { createHousePlayer } from './careful-house';
import { AVERAGE, createSenses, type Skill } from './careful-senses';
import { createSewerPlayer } from './careful-sewer';
import { createSearch } from './careful-way';
import { complete, oneColumn, standAt as standInHouse } from './house';
import { columnX, dividedSewer, standAt as standInSewer } from './sewer';

const FLAWLESS: Skill = { ...AVERAGE, mistakes: 0, slips: 0 };
const BLIND: Skill = { ...AVERAGE, mistakes: 1, slips: 0 };
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

describe('the senses of the careful player', () => {
  it('show him what was there 0.2 to 0.4 s ago', () => {
    const delays = SEEDS.map((seed) => {
      const senses = createSenses<{ at: number }>(FLAWLESS, seed);
      for (let i = 0; i < SIM_HZ; i++) senses.look(() => [{ at: i / SIM_HZ, self: {} }]);
      return 1 - senses.seen()[0]!.at;
    });
    expect(Math.min(...delays)).toBeGreaterThan(0.18);
    expect(Math.max(...delays)).toBeLessThan(0.42);
    expect(new Set(delays).size).toBeGreaterThan(3);
  });

  it('let him overlook as many dangers as he is said to, each of them once and for all', () => {
    const senses = createSenses({ ...FLAWLESS, mistakes: 0.1 }, 1);
    const dangers = Array.from({ length: 5000 }, () => ({ self: {} }));
    const minded = dangers.map((danger) => senses.minds(danger));
    expect(minded.filter((is) => !is).length / dangers.length).toBeCloseTo(0.1, 1);
    expect(dangers.map((danger) => senses.minds(danger))).toEqual(minded);
  });
});

describe('the careful player in a house', () => {
  /** On his way to the left ladder he meets a spark on the live cable above him. */
  function meetSpark(skill: Skill, seed: number) {
    const state = standInHouse(oneColumn({ kind: 'spark' }), 1, 900);
    state.corridors[1] = complete(state.corridors[1]!);
    const [x, y] = [420 + 10 * seed, corridorFloor(1) - CABLE_H];
    Object.assign(state.enemies[0]!, { x, y, lead: { x: x + LEAD, y, dx: 1, dy: 0 }, corners: [] });
    const player = createHousePlayer(state, skill, seed);
    const rng = createRng(seed);
    let ducked = false;
    for (let i = 0; i < 2 * SIM_HZ; i++) {
      stepHouse(state, player.input(), rng);
      ducked ||= state.player.ducking;
      if (state.player.mode === 'dead') return { ducked, died: true };
    }
    return { ducked, died: false };
  }

  it('ducks under a spark, unless he overlooks it', () => {
    expect(SEEDS.map((seed) => meetSpark(FLAWLESS, seed))).toEqual(SEEDS.map(() => ({ ducked: true, died: false })));
    expect(SEEDS.filter((seed) => meetSpark(BLIND, seed).died).length).toBeGreaterThan(5);
  });

  it('does not see what is above or below his screen', () => {
    const house = { ...oneColumn({ kind: 'rat', corridor: 0, x: 900 }, { kind: 'rat', corridor: 4, x: 900 }), rows: 5 };
    house.rooms = Array.from({ length: 5 }, () => house.rooms[0]!);
    const state = standInHouse(house, 4, MAINS_X[0] + 60);
    const seen = createHousePlayer(state, FLAWLESS, 1).things().map((thing) => thing.self);
    expect(seen).toEqual([state.enemies[1]]);
  });
});

describe('the careful player in a sewer', () => {
  /** Straight on from house 1 to house 2. */
  const tunnel = () =>
    buildSewer({
      columns: 12,
      houses: [{ number: 1, column: 1 }, { number: 2, column: 10 }],
      walls: [[], [], [], []],
      shafts: [1, 10].map((column) => ({ column, top: STREET, bottom: 0 })),
      crossing: null,
    });

  function meetCrocodile(skill: Skill, seed: number, facing: 1 | -1) {
    const state = standInSewer(1, 0, 1, tunnel());
    state.crocodiles = [createCrocodile(columnX(4) + 20 * seed, 0, facing, [0, state.layout.width], 2)];
    const player = createSewerPlayer(state, skill, seed);
    const rng = createRng(seed);
    for (let i = 0; i < 60 * SIM_HZ && state.status === 'playing' && state.player.mode !== 'dead'; i++) stepSewer(state, player.input(), rng);
    return state.status;
  }

  it.each([1, -1] as const)('clears a crocodile that walks in direction %i, unless he overlooks it', (facing) => {
    expect(SEEDS.map((seed) => meetCrocodile(FLAWLESS, seed, facing))).toEqual(SEEDS.map(() => 'complete'));
    expect(SEEDS.filter((seed) => meetCrocodile(BLIND, seed, facing) === 'playing').length).toBeGreaterThan(5);
  });

  it('knows no wall that his lamp has not found, and hopes for a ladder wherever he has not been', () => {
    const state = standInSewer(1, 0, 1, dividedSewer());
    const search = createSearch(state);
    const before = search(-1000);
    expect(before.walls).toEqual([]);
    expect(before.crossing).toBeNull();
    expect(before.terrain.ladders.map((l) => l.x)).toContain(columnX(8));
    state.found[2] = true;
    expect(search(-1000).walls).toEqual([state.layout.walls[2]]);
    // Once he sees both ladders to the raft, he knows that nothing else leads past.
    const after = search(0);
    expect(after.crossing).toEqual(state.layout.crossing);
    expect(after.walls).toEqual(state.layout.walls);
    expect(after.terrain.ladders.map((l) => l.x)).not.toContain(columnX(5));
    expect(tierFloor(0)).toBe(before.terrain.ladders.at(-1)!.top);
  });
});
