import { describe, expect, it } from 'vitest';
import { drained, FULL_CHARGE, isNews, LOW_CHARGE } from '../src/sim/battery';
import { DT, SIM_HZ } from '../src/sim/constants';
import { createGame, pointsFor, stepGame, type GameEvent, type GameState } from '../src/sim/game';
import type { Bat } from '../src/sim/house/enemies/bat';
import { corridorFloor, HATCH } from '../src/sim/house/layout';
import type { HouseEvent } from '../src/sim/house/step';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { LAMP_REACH, LAMP_REACH_EMPTY, lampLight } from '../src/sim/sewer/lamp';
import { createEgg } from '../src/sim/sewer/egg';
import { COLUMN_W, tierFloor, WALL_W } from '../src/sim/sewer/layout';
import { noInput, type Input } from '../src/sim/types';
import { complete, houseOf, oneColumn, run, standAt, tap, types } from './house';
import { dividedSewer, run as runSewer, sewerOf, standAt as standInSewer } from './sewer';

const FLOOR = corridorFloor(1);
const died = { type: 'died', cause: 'battery' };
/** In a house, with so many seconds of charge left. */
function withCharge(seconds: number) {
  const state = standAt(oneColumn(), 1, 900);
  state.charge = (seconds * FULL_CHARGE) / 360;
  return state;
}

describe('the charge', () => {
  it('goes from 9999 down to nothing in 360 s, in a house and in a sewer', () => {
    for (const [state, wait] of [[standAt(oneColumn(), 1, 900), run], [standInSewer(1, 0), runSewer]] as const) {
      state.charge = FULL_CHARGE;
      (wait as (s: typeof state, keys: object, seconds: number) => unknown)(state, {}, 90);
      expect(state.charge).toBeCloseTo(0.75 * 9999, 5);
    }
    let charge = FULL_CHARGE;
    let steps = 0;
    for (; charge > 0; steps++) charge = drained(charge);
    expect(steps / SIM_HZ).toBeCloseTo(360, 1);
    expect(charge).toBe(0);
  });

  it('is full in a new house', () => {
    expect(standAt(oneColumn(), 1, 900).charge).toBeGreaterThan(FULL_CHARGE - 1);
  });

  it('goes down while he is dead, too, and is not refilled by that', () => {
    const state = withCharge(100);
    Object.assign(state.player, { mode: 'air', fallFrom: -5000 });
    expect(types(run(state, {}, 2))).toEqual(['died', 'respawned']);
    expect(state.charge).toBeCloseTo((98 * FULL_CHARGE) / 360, 5);
  });

  it('is news for some seconds when it has become low, once', () => {
    let charge = FULL_CHARGE;
    let [news, times, before] = [0, 0, false];
    for (; charge > 0; charge = drained(charge)) {
      const now = isNews(charge);
      if (now) news += DT;
      if (now && !before) {
        times++;
        expect(charge).toBeCloseTo(LOW_CHARGE, 0);
      }
      before = now;
    }
    expect(times).toBe(1);
    expect(news).toBeCloseTo(5, 1);
  });
});

describe('an empty battery', () => {
  it('costs a life, even under protection, and is full when he returns', () => {
    const state = withCharge(0.5);
    state.protectedFor = PROTECTION_SECONDS;
    expect(run(state, {}, 0.45)).toEqual([]);
    expect(run(state, { wire: true }, 0.1)).toContainEqual(died);
    expect(state).toMatchObject({ charge: 0, wiring: false, player: { mode: 'dead', deathCause: 'battery' } });
    expect(types(run(state, {}, RESPAWN_SECONDS))).toEqual(['respawned']);
    expect(state.charge).toBeGreaterThan(FULL_CHARGE - 5);
    expect(run(state, {}, 5)).toEqual([]);
  });

  it('does so in a sewer as well', () => {
    const state = standInSewer(1, 0);
    state.charge = 10;
    expect(runSewer(state, {}, 0.5)).toEqual([died]);
    // With a full battery he sees farther than before.
    expect(runSewer(state, {}, 1).map((e) => e.type)).toEqual(['respawned', 'wallFound']);
    expect(state.charge).toBeGreaterThan(FULL_CHARGE - 50);
  });

  it('waits until the bat has let go of him, and he has landed', () => {
    const state = standAt(oneColumn({ kind: 'bat' }), 1, 900);
    Object.assign(state, { charge: 1 });
    const bat = state.enemies[0] as Bat;
    Object.assign(bat, { mode: 'carrying', goal: 1, crossing: true, facing: 1, course: { x: 900, y: FLOOR - 110 }, x: 900, y: FLOOR - 110, timer: 0.4 });
    state.player.mode = 'carried';
    const events: HouseEvent[] = [];
    let seen = '';
    for (let i = 0; i < SIM_HZ && state.respawnIn === 0; i++) {
      seen = state.player.mode;
      events.push(...tap(state, {}));
    }
    expect(types(events)).toEqual(['dropped', 'died']);
    expect(events.at(-1)).toEqual(died);
    expect(seen).toBe('air');
    expect(state.player.y).toBe(FLOOR);
  });

  it('waits for the end of a jump', () => {
    const state = withCharge(0.1);
    const events = run(state, { jump: true }, 1);
    expect(events).toEqual([died]);
    expect(state.player.y).toBe(FLOOR);
  });

  it('costs nothing more if another death comes first', () => {
    const state = withCharge(0.5);
    Object.assign(state.player, { mode: 'air', fallFrom: -5000 });
    expect(run(state, {}, 1.5)).toEqual([{ type: 'died', cause: 'fall' }, { type: 'respawned' }]);
    expect(state.charge).toBeGreaterThan(FULL_CHARGE - 50);
  });

  it('leaves him where he is: on a ladder, or on the raft, which takes him along', () => {
    const house = withCharge(0.1);
    Object.assign(house.player, { mode: 'ladder', x: 240, y: FLOOR - 100 });
    expect(run(house, {}, 0.8)).toEqual([died]);
    expect(house.player).toMatchObject({ x: 240, y: FLOOR - 100 });

    const sewer = standInSewer(4, 3, 1, dividedSewer());
    Object.assign(sewer.player, { x: sewer.raft!.x, y: sewer.raft!.y });
    Object.assign(sewer.raft!, { timer: 0 });
    sewer.charge = 3;
    const from = sewer.raft!.x;
    expect(runSewer(sewer, {}, 0.9)).toEqual([died]);
    expect(sewer.raft!.x).toBeGreaterThan(from + 100);
    expect(sewer.player.x).toBeCloseTo(sewer.raft!.x);
    expect(sewer.player.y).toBe(sewer.raft!.y);
  });
});

describe('in the course of the game', () => {
  const newGame = (kind?: 'sewer') => createGame([1, 2].map((number) => ({ ...oneColumn(), number })), 7, 0, kind);
  const press = (state: GameState, keys: Partial<Input> = {}) => stepGame(state, { ...noInput, ...keys });
  const wait = (state: GameState, seconds: number): GameEvent[] =>
    Array.from({ length: Math.round(seconds * SIM_HZ) }, () => press(state)).flat();

  /** Leaves house 1 with so much charge. */
  function finish(state: GameState, charge: number) {
    const house = houseOf(state);
    house.corridors = house.corridors.map(complete);
    Object.assign(house.player, { x: HATCH.x, y: corridorFloor(2) });
    press(state);
    house.charge = charge;
    return press(state, { down: true });
  }

  it('one charge has to do for a house and the sewer after it, but not while the game waits', () => {
    const state = newGame();
    finish(state, 5000);
    wait(state, 10);
    const { charge } = state.stage;
    expect(charge).toBeCloseTo(5000, 0);
    press(state, { jump: true });
    expect(state.stage).toMatchObject({ kind: 'sewer', charge });
    sewerOf(state).crocodiles = [];
    Object.assign(state.stage.player, { x: sewerOf(state).layout.goal.x });
    for (let i = 0; i < 3 * SIM_HZ && state.stage.kind === 'sewer'; i++) press(state, { up: true });
    expect(state.stage).toMatchObject({ kind: 'house', charge: FULL_CHARGE });
  });

  it('is full at the start of any game', () => {
    for (const kind of [undefined, 'sewer'] as const) {
      const state = newGame(kind);
      expect(state.stage.charge).toBe(FULL_CHARGE);
      Object.assign(state.stage, { charge: 1 });
      state.lives = 1;
      expect(wait(state, 2)).toEqual([died, { type: 'gameOver' }]);
      wait(state, 1);
      press(state, { jump: true });
      expect(state).toMatchObject({ status: 'playing', stage: { charge: FULL_CHARGE } });
    }
  });

  it('a house pays 1000 points and a tenth of the charge that is left', () => {
    const state = newGame();
    expect(types(finish(state, 6543.9) as HouseEvent[])).toEqual(['houseComplete']);
    expect(state.score).toBe(1654);
    expect(pointsFor({ type: 'houseComplete', charge: FULL_CHARGE })).toBe(1999);
    expect(pointsFor({ type: 'houseComplete', charge: 0 })).toBe(1000);
  });
});

describe('the headlamp on a low battery', () => {
  /** Left face of the wall in tier 0 before column 3. */
  const FACE = 3 * COLUMN_W - WALL_W / 2;
  const beforeWall = (distance: number, charge: number) => {
    const state = standInSewer(1, 0);
    state.player.x = FACE - distance;
    state.charge = charge;
    return state;
  };
  const reach = (charge: number) => {
    const { player, layout } = standInSewer(4, 2);
    return lampLight(player, layout, charge)!.reach;
  };

  it('is as good as new down to 2000, and then gets shorter, down to 160', () => {
    expect([LOW_CHARGE, LAMP_REACH, LAMP_REACH_EMPTY]).toEqual([2000, 420, 160]);
    expect([9999, 2001, 2000, 1000, 500, 0].map(reach)).toEqual([420, 420, 420, 290, 225, 160]);
  });

  it('no longer finds walls that are too far away', () => {
    expect(types(runSewer(beforeWall(350, 9999), {}, 0.1) as never)).toEqual(['wallFound']);
    expect(runSewer(beforeWall(350, 1000), {}, 0.1)).toEqual([]);
    expect(types(runSewer(beforeWall(280, 1000), {}, 0.1) as never)).toEqual(['wallFound']);
  });

  it('no longer hatches eggs that are too far away', () => {
    const lit = (distance: number, charge: number) => {
      const state = standInSewer(4, 2);
      state.charge = charge;
      const egg = createEgg(state.player.x + distance, tierFloor(2));
      state.eggs = [egg];
      runSewer(state, {}, 0.1);
      return egg.lit > 0;
    };
    expect([lit(350, 9999), lit(350, 1000), lit(250, 1000)]).toEqual([true, false, true]);
  });
});
