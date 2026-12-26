import { describe, expect, it } from 'vitest';
import { createMotion } from '../src/render/motion';
import { DT, SIM_HZ } from '../src/sim/constants';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer, WALK_SPEED, type Player } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import { createCreature } from '../src/sim/sewer/creature';
import { createCrocodile } from '../src/sim/sewer/crocodile';
import { tierFloor, WATER_Y } from '../src/sim/sewer/layout';
import { DECK_Y, RAFT_SPEED, RAFT_W, RAFT_WAIT, type Raft } from '../src/sim/sewer/raft';
import { createSewer, stepSewer, type SewerState } from '../src/sim/sewer/step';
import type { Input } from '../src/sim/types';
import { columnX, dividedSewer, run, standAt, types } from './sewer';

const [LEFT, RIGHT] = [columnX(4), columnX(7)];
/** Seconds until the raft is back where it was, going the same way. */
const ROUND = 2 * (RAFT_WAIT + (RIGHT - LEFT) / RAFT_SPEED);
/** On the raft his feet may stick out this far from its middle. */
const EDGE = RAFT_W / 2 + 20;

type Divided = SewerState & { raft: Raft };
const divided = () => standAt(1, 0, 1, dividedSewer()) as Divided;

/** The raft at each step of the first two rounds. */
const timetable: Raft[] = [];
const spare = divided();
run(spare, {}, 2 * ROUND, () => (timetable.push({ ...spare.raft }), false));

/** The divided sewer, with all walls found, and the raft as it is so many seconds after the start, when it lies at the left ladder. */
function after(seconds: number, player: Partial<Player> = {}): Divided {
  const state = divided();
  state.found.fill(true);
  Object.assign(state.raft, timetable[Math.round(seconds * SIM_HZ)]);
  Object.assign(state.player, player);
  return state;
}
/** Standing on the raft, so far from its middle. */
function ride(seconds: number, offset = 0) {
  const state = after(seconds);
  Object.assign(state.player, { x: state.raft.x + offset, y: DECK_Y });
  return state;
}
/** Holding on to a ladder at a height. */
const cling = (seconds: number, x: number, y: number) => after(seconds, { x, y, mode: 'ladder' });
const offsetOf = ({ player, raft }: SewerState) => player.x - raft!.x;
/** Moments all over the round. */
const moments = (every: number) => Array.from({ length: Math.ceil(ROUND / every) }, (_, i) => i * every);

describe('the raft', () => {
  it('is 160 wide, with its deck 10 above the water, and drifts at 120', () => {
    expect([RAFT_W, DECK_Y, WATER_Y, RAFT_SPEED, RAFT_WAIT]).toEqual([160, tierFloor(4), tierFloor(4) + 10, 120, 1.5]);
  });

  it('goes back and forth between the ladders, waits at each, and is back within 15 s', () => {
    const xs = timetable.map((raft) => raft.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([LEFT, RIGHT]);
    const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]!));
    expect(Math.max(...steps)).toBeCloseTo(RAFT_SPEED * DT);
    for (const end of [LEFT, RIGHT]) {
      // It lies there twice.
      expect(xs.filter((x) => x === end).length / SIM_HZ).toBeCloseTo(2 * RAFT_WAIT, 1);
    }
    const back = timetable.findIndex(({ x, facing }, i) => i > 5 * SIM_HZ && x === LEFT && facing > 0);
    expect(back / SIM_HZ).toBeCloseTo(ROUND, 1);
    expect(ROUND).toBeLessThanOrEqual(15);
  });

  it('is not there in a sewer without a crossing', () => {
    expect(createSewer(1, 2, createRng(1), 0).raft).toBeNull();
    expect(createSewer(2, 4, createRng(1), 0, true).raft).toMatchObject({ y: DECK_Y });
  });
});

describe('on the raft', () => {
  it.each([-EDGE + 1, 0, 37.3, EDGE - 1])('he stands still, %d from its middle, for a whole round', (offset) => {
    for (const keys of [{}, { down: true }]) {
      const state = ride(0, offset);
      run(state, keys, 0.1);
      const { phase } = state.player;
      const events = run(state, keys, ROUND, () => {
        expect(state.player).toMatchObject({ mode: 'ground', y: DECK_Y, vx: 0, phase });
        expect(offsetOf(state)).toBeCloseTo(offset, 9);
        return false;
      });
      expect(events).toEqual([]);
    }
  });

  it('he comes down from a jump where he took off, at any moment of the round', () => {
    for (const t of moments(0.4)) {
      const state = ride(t, 30);
      run(state, {}, 0.1);
      run(state, { jump: true }, 0.3);
      expect(state.player.mode).toBe('air');
      run(state, {}, 1);
      expect(state.player.mode).toBe('ground');
      expect(offsetOf(state)).toBeCloseTo(30, 9);
    }
  });

  it('he is shown at one place of it between two steps, too', () => {
    const state = ride(0, 30);
    const motion = createMotion();
    run(state, {}, 0.1);
    run(state, {}, ROUND, () => {
      const [player, raft] = [state.player, state.raft].map((thing) => motion.at(thing, 0.37)) as [Player, Raft];
      expect(player.x - raft.x).toBeCloseTo(30, 9);
      motion.remember([state.player, state.raft]);
      return false;
    });
  });

  it('he walks as fast as anywhere, seen from the raft, in both directions', () => {
    for (const [dir, keys] of [[1, { right: true }], [-1, { left: true }]] as const) {
      const state = ride(3, -60 * dir);
      run(state, keys, 0.2);
      const from = offsetOf(state);
      run(state, keys, 0.2);
      expect(dir * (offsetOf(state) - from)).toBeCloseTo(0.2 * WALK_SPEED);
      expect(state.player.mode).toBe('ground');
    }
  });

  it('nothing on the tiers above gets at him, not even in a jump', () => {
    const state = ride(3);
    state.crocodiles = [createCrocodile(state.player.x, 3, 1, [0, 3000], Infinity)];
    state.creatures = [{ ...createCreature(state.player.x - 200, tierFloor(3)), mode: 'flying', y: tierFloor(3) - 58 }];
    expect(types(run(state, { jump: true }, 0.7)).filter((t) => t !== 'creatureGone')).toEqual([]);
  });
});

describe('from a ladder', () => {
  it('climbing down he ends up on the raft if it is below, and else hangs safely until it comes', () => {
    let [boarded, hung] = [0, 0];
    for (const x of [LEFT, RIGHT]) {
      for (const t of moments(0.25)) {
        const state = after(t, { x, y: tierFloor(3), mode: 'ground' });
        expect(types(run(state, { down: true }, 0.85))).toEqual([]);
        expect(state.player.y).toBe(DECK_Y);
        const isBelow = Math.abs(x - state.raft.x) <= RAFT_W / 2;
        if (state.player.mode === 'ladder') {
          hung++;
          expect(isBelow).toBe(false);
          expect(state.player.x).toBe(x);
        } else {
          boarded++;
          expect(state.player.mode).toBe('ground');
        }
        // With Down still held he steps on it when it comes, and then rides.
        expect(types(run(state, { down: true }, ROUND))).toEqual([]);
        expect(state.player).toMatchObject({ mode: 'ground', y: DECK_Y });
      }
    }
    expect(boarded).toBeGreaterThan(20);
    expect(hung).toBeGreaterThan(20);
  });

  it('just holding on he stays there while the raft comes and goes', () => {
    const state = cling(0, LEFT, DECK_Y);
    expect(run(state, {}, ROUND, () => state.player.mode !== 'ladder')).toEqual([]);
    expect(state.player).toMatchObject({ mode: 'ladder', x: LEFT, y: DECK_Y });
  });

  it('left or right step onto the raft if it is below', () => {
    const below = cling(0, LEFT, DECK_Y - 15);
    run(below, { right: true }, 0.1);
    expect(below.player).toMatchObject({ mode: 'ground', y: DECK_Y });
    const away = cling(5, LEFT, DECK_Y - 15);
    run(away, { right: true }, 0.5);
    expect(away.player.mode).toBe('ladder');
  });
});

/** The longest unbroken row of moments, in seconds, at which something works. */
function longest(works: (seconds: number) => boolean, until = ROUND): number {
  let [best, now] = [0, 0];
  for (let i = 0; i < until * SIM_HZ; i++) {
    now = works(i * DT) ? now + 1 : 0;
    best = Math.max(best, now);
  }
  return best * DT;
}

describe('the far ladder', () => {
  /** Whether Up, pressed at this moment by someone who stands so far from the middle of the raft, gets him onto the right ladder. */
  const grabs = (seconds: number, offset: number) => {
    const state = ride(seconds, offset);
    run(state, {}, 2 * DT);
    run(state, { up: true }, 2 * DT);
    return state.player.mode === 'ladder' && state.player.x === RIGHT;
  };

  it('can be grabbed with Up for well over the 1.5 s that the raft waits there', () => {
    expect(longest((t) => grabs(t, 0))).toBeGreaterThan(1.9);
    for (const offset of [-20, 20]) expect(longest((t) => grabs(t, offset))).toBeGreaterThan(1.6);
  });

  it('is his with Up held all the way, and leads up to the tier', () => {
    const state = ride(1);
    expect(types(run(state, { right: true }, 0.01))).toEqual([]);
    // From the ladder on the left he would only go up again.
    run(state, {}, 1);
    expect(types(run(state, { up: true }, 9))).toEqual([]);
    expect(state.player).toMatchObject({ mode: 'ground', x: RIGHT, y: tierFloor(3) });
  });
});

/** Jumps with the keys held until he is on his feet or on a ladder, or dead. */
function leap(state: SewerState, keys: Partial<Input>) {
  run(state, keys, 0.05);
  run(state, keys, 2, () => state.player.mode !== 'air');
  return state.player.mode;
}

describe('jumps', () => {
  it('from the ladder reach the raft before it is there, and miss it when it is too far', () => {
    const jump = (t: number) => leap(cling(t, LEFT, DECK_Y), { right: true, jump: true });
    // On its way back: 200 from the ladder.
    expect(jump(ROUND - 200 / RAFT_SPEED)).toBe('ground');
    expect(jump(ROUND - 500 / RAFT_SPEED)).toBe('dead');
    expect(longest((t) => jump(t) === 'ground')).toBeGreaterThan(1);
  });

  it('from the raft reach the ladder with Up held, long before the raft does', () => {
    const jump = (t: number) => {
      const state = ride(t, 40);
      run(state, {}, 2 * DT);
      return leap(state, { right: true, up: true, jump: true });
    };
    expect(jump(RAFT_WAIT + (RIGHT - LEFT - 250) / RAFT_SPEED)).toBe('ladder');
    expect(jump(RAFT_WAIT + (RIGHT - LEFT - 500) / RAFT_SPEED)).toBe('dead');
  });
});

describe('the water', () => {
  /** Off the raft in the middle of the way. */
  function fallIn(protectedFor = 0) {
    const state = after(0, { x: LEFT, y: tierFloor(3), mode: 'ground' });
    run(state, {}, 0.1);
    run(state, { down: true }, 1);
    run(state, {}, 3);
    state.protectedFor = protectedFor;
    const events = run(state, { right: true }, 2, () => state.player.mode === 'dead');
    return { state, events };
  }

  it.each([0, PROTECTION_SECONDS])('kills as soon as he touches it, with %d s of protection', (protectedFor) => {
    const { state, events } = fallIn(protectedFor);
    expect(events).toEqual([{ type: 'died', cause: 'water' }]);
    expect(state.player.y).toBeGreaterThan(WATER_Y);
    expect(state.player.y).toBeLessThan(WATER_Y + 5);
  });

  it('swallows him: he sinks, and does not drift with the raft', () => {
    const { state } = fallIn();
    const { x, y } = state.player;
    let last = y;
    run(state, {}, RESPAWN_SECONDS - 0.05, () => {
      expect(state.player.y).toBeGreaterThanOrEqual(last);
      last = state.player.y;
      return false;
    });
    expect(state.player.x).toBe(x);
    expect(last).toBeGreaterThan(y + 80);
    expect(last).toBeLessThan(y + 300);
  });

  it('gives him back at the ladder he came from, on the dry tier', () => {
    const { state } = fallIn();
    expect(state.safe).toEqual({ x: LEFT, y: tierFloor(3) });
    expect(types(run(state, {}, RESPAWN_SECONDS + 0.5))).toEqual(['respawned']);
    expect(state.player).toMatchObject({ mode: 'ground', x: LEFT, y: tierFloor(3) });
    expect(types(run(state, {}, ROUND))).toEqual([]);
  });

  it('is on the far side once he has stood there', () => {
    const state = cling(0, RIGHT, tierFloor(3) + 20);
    run(state, { up: true }, 0.2);
    run(state, { down: true }, 1);
    Object.assign(state.player, createPlayer(RIGHT + 150, WATER_Y));
    expect(types(run(state, {}, 0.1))).toEqual(['died']);
    expect(state.safe).toEqual({ x: RIGHT, y: tierFloor(3) });
  });
});

it('nothing but the state decides what happens', () => {
  const state = ride(2, 10);
  const copy = JSON.parse(JSON.stringify(state)) as SewerState;
  expect(copy).toEqual(state);
  const rng = createRng(3);
  const input = { left: false, right: true, up: false, down: false, jump: true, wire: false };
  for (let i = 0; i < 3 * SIM_HZ; i++) expect(stepSewer(copy, input, { ...rng })).toEqual(stepSewer(state, input, rng));
  expect(copy).toEqual(state);
});
