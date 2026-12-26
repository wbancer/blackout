import { describe, expect, it } from 'vitest';
import { DT } from '../src/sim/constants';
import { createRng } from '../src/sim/rng';
import { BULB_SECONDS, createBulb } from '../src/sim/sewer/bulb';
import { CROC_LENGTH, createCrocodile } from '../src/sim/sewer/crocodile';
import { createEgg, EGG_RANGE, EGGS_AT_ONCE, HATCH_SECONDS, type Egg } from '../src/sim/sewer/egg';
import { COLUMN_W, tierFloor, WALL_W } from '../src/sim/sewer/layout';
import type { SewerState } from '../src/sim/sewer/step';
import { columnX, run, standAt, types } from './sewer';

/** The wall of tier 1, before column 6. */
const WALL_X = 6 * COLUMN_W;

/** A crocodile that is about to go through that wall, and the player on another tier so far from it. */
function passing(distance: number, facing: 1 | -1 = 1): SewerState {
  const state = standAt(0, 3);
  state.player.x = WALL_X - distance;
  state.crocodiles = [createCrocodile(WALL_X - facing * 30, 1, facing, [0, state.layout.width], Infinity)];
  return state;
}
const pass = (state: SewerState, seed: number) => run(state, {}, 2, undefined, createRng(seed));

/** An egg on the floor of tier 3, so far in front of the player, who stands still. */
function withEgg(distance: number): { state: SewerState; egg: Egg } {
  const state = standAt(2, 3);
  const egg = createEgg(state.player.x + distance, tierFloor(3));
  state.eggs = [egg];
  return { state, egg };
}

describe('an egg is laid', () => {
  it('now and then by a crocodile that goes through a wall near the player', () => {
    expect([EGG_RANGE, EGGS_AT_ONCE, HATCH_SECONDS]).toEqual([800, 3, 0.6]);
    let laid = 0;
    for (let seed = 0; seed < 400; seed++) {
      const state = passing(790, seed % 2 ? 1 : -1);
      const events = pass(state, seed);
      expect(events.length).toBe(state.eggs.length);
      if (state.eggs.length === 0) continue;
      laid++;
      const { x, y } = state.eggs[0]!;
      expect(events).toEqual([{ type: 'eggLaid', x, y }]);
      expect(y).toBe(tierFloor(1));
      // Beside the wall, clear of it and of any ladder in the middle of a column.
      expect(Math.abs(x - WALL_X)).toBeGreaterThan(WALL_W / 2 + 15);
      expect(Math.abs(x - WALL_X)).toBeLessThan(CROC_LENGTH / 2);
    }
    expect(laid / 400).toBeGreaterThan(0.43);
    expect(laid / 400).toBeLessThan(0.57);
  });

  it('not when he is far away, and not without a wall', () => {
    const open = standAt(3, 3);
    open.crocodiles = [createCrocodile(columnX(4), 3, 1, [0, 2400], Infinity)];
    open.protectedFor = 99;
    for (let seed = 0; seed < 40; seed++) {
      expect(pass(passing(810), seed)).toEqual([]);
      expect(pass(open, seed)).toEqual([]);
    }
  });

  it('on the side of the wall where he is', () => {
    for (const side of [1, -1]) {
      let laid = 0;
      for (let seed = 0; seed < 20; seed++) {
        const state = passing(-side * 300);
        pass(state, seed);
        laid += state.eggs.length;
        for (const { x } of state.eggs) expect(Math.sign(x - WALL_X)).toBe(side);
      }
      expect(laid).toBeGreaterThan(3);
    }
  });

  it('never as a fourth one: that nearest to him stay; nor on top of another', () => {
    const state = passing(300);
    const far = [900, 700, 600].map((d) => createEgg(state.player.x - d, tierFloor(3)));
    state.eggs = [...far];
    const lay = () => {
      state.crocodiles = passing(300).crocodiles;
      for (let seed = 0; seed < 20; seed++) {
        Object.assign(state.crocodiles[0]!, { x: WALL_X - 30 });
        pass(state, seed);
      }
    };
    lay();
    expect(state.eggs).toHaveLength(3);
    expect(state.eggs).not.toContain(far[0]);
    expect(state.eggs.filter((e) => e.y === tierFloor(1))).toHaveLength(1);
  });
});

describe('an egg hatches', () => {
  const hatchAfter = (state: SewerState) => {
    let time = 0;
    const events = run(state, {}, 3, () => state.eggs.length === 0 || ((time += DT), false));
    return { time, events };
  };

  it('after 0.6 s in the light', () => {
    const { state, egg } = withEgg(300);
    const { time, events } = hatchAfter(state);
    expect(time).toBeCloseTo(HATCH_SECONDS, 1);
    expect(events).toEqual([{ type: 'hatched', x: egg.x, y: egg.y, into: expect.stringMatching(/bulb|creature/) }]);
    expect(state.bulbs.length + state.creatures.length).toBe(1);
  });

  it('after 0.6 s in all, however often he looks away', () => {
    const { state, egg } = withEgg(300);
    for (let i = 0; i < 5; i++) {
      state.player.facing = 1;
      run(state, {}, 0.1);
      expect(egg.lit).toBeCloseTo(0.1 * (i + 1));
      state.player.facing = -1;
      run(state, {}, 1);
    }
    expect(state.eggs).toEqual([egg]);
    state.player.facing = 1;
    run(state, {}, 0.12);
    expect(state.eggs).toEqual([]);
  });

  it('only where the light falls: not beyond its reach, behind him, behind a wall, or on another tier', () => {
    for (const distance of [460, -200]) expect(types(run(withEgg(distance).state, {}, 2))).toEqual([]);
    const wall = standAt(5, 1);
    wall.eggs = [createEgg(WALL_X + 50, tierFloor(1))];
    expect(types(run(wall, {}, 2))).toEqual(['wallFound']);
    const below = withEgg(300);
    below.egg.y = tierFloor(2);
    expect(types(run(below.state, {}, 2))).toEqual([]);
  });

  it('not at the feet of someone who stands: the light passes over it. He can walk over it safely', () => {
    const { state, egg } = withEgg(120);
    expect(types(run(state, {}, 2))).toEqual([]);
    expect(types(run(state, { right: true }, 1))).toEqual([]);
    expect(state.player.x).toBeGreaterThan(egg.x + 50);
    expect(egg.lit).toBe(0);
  });

  it('into a bulb in 35 of 100 cases, and into a creature otherwise', () => {
    const rng = createRng(3);
    let bulbs = 0;
    for (let i = 0; i < 600; i++) {
      const { state } = withEgg(300);
      run(state, {}, 0.7, undefined, rng);
      bulbs += state.bulbs.length;
      expect(state.bulbs.length + state.creatures.length).toBe(1);
    }
    expect(bulbs / 600).toBeGreaterThan(0.3);
    expect(bulbs / 600).toBeLessThan(0.4);
  });
});

describe('a bulb', () => {
  function withBulb(distance: number) {
    const state = standAt(3, 3);
    state.bulbs = [createBulb(state.player.x + distance, tierFloor(3))];
    return state;
  }

  it('floats for 8 s and is gone', () => {
    const state = withBulb(300);
    expect(BULB_SECONDS).toBe(8);
    expect(run(state, {}, 7.9)).toEqual([]);
    expect(state.bulbs).toHaveLength(1);
    run(state, {}, 0.2);
    expect(state.bulbs).toEqual([]);
  });

  it('is caught by a touch, walking or jumping, once', () => {
    for (const keys of [{ right: true }, { right: true, jump: true }]) {
      const state = withBulb(200);
      const { x, y } = state.bulbs[0]!;
      expect(run(state, keys, 2)).toEqual([{ type: 'bulbCaught', x, y }]);
      expect(state.bulbs).toEqual([]);
    }
  });

  it('is not caught by a dead man', () => {
    const state = withBulb(0);
    Object.assign(state.player, { mode: 'dead' });
    state.respawnIn = 1;
    expect(run(state, {}, 0.5)).toEqual([]);
  });
});
