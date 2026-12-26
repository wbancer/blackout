import { describe, expect, it } from 'vitest';
import type { HouseDef } from '../src/sim/house/def';
import { corridorFloor, CORRIDOR_H, GAP_LEFT, GAP_RIGHT } from '../src/sim/house/layout';
import type { HouseEvent, HouseState } from '../src/sim/house/step';
import { TV_H, TV_SPEED } from '../src/sim/house/tv';
import { createPlayer } from '../src/sim/player';
import { complete, run, standAt, tap, types } from './house';

const room = { color: 0xffffff, lamps: [700], appliances: [], furniture: [] };
/** The TV stands on the right of the top row; its corridor is number 1. */
const house = (columns: 1 | 2): HouseDef => ({
  number: 1,
  rows: 2,
  columns,
  rooms: Array.from({ length: 2 * columns }, (_, i) =>
    i === columns - 1 ? { ...room, lamps: [1300], appliances: [{ kind: 'tv', x: 1200 }] } : room,
  ),
  enemies: [],
});

/** The player waits out of the way. */
function awake(columns: 1 | 2 = 1) {
  const state = standAt(house(columns), 2, 1800);
  const tv = state.tvs[0]!;
  expect(run(state, {}, 1)).toEqual([]);
  expect(tv).toMatchObject({ mode: 'room', x: 1200 });
  state.corridors[1] = complete(state.corridors[1]!);
  return { state, tv };
}

/** Runs until the TV is gone, checking every step. */
function follow(state: HouseState, seconds: number, check: () => void = () => {}): HouseEvent[] {
  return run(state, {}, seconds, () => (check(), state.tvs[0]!.mode === 'gone'));
}

describe('walking TV', () => {
  it('drops into the corridor as soon as that is live, then walks left at 90', () => {
    const { state, tv } = awake();
    expect(types(tap(state, {}))).toEqual(['tvAwake']);
    run(state, {}, 0.7);
    expect(tv.y).toBe(corridorFloor(1));
    const { x } = tv;
    run(state, {}, 1);
    expect(x - tv.x).toBeCloseTo(TV_SPEED);
    expect(TV_SPEED).toBe(90);
  });

  it('is immune to live wire and leaves over the left edge', () => {
    const { state, tv } = awake();
    let droppedAt = 0;
    const events = follow(state, 40, () => {
      if (tv.y > corridorFloor(1) && droppedAt === 0) droppedAt = tv.x;
    });
    expect(types(events)).toEqual(['tvAwake', 'tvEscaped']);
    expect(droppedAt).toBeLessThan(380);
    expect(run(state, {}, 5)).toEqual([]);
  });

  it('hops over the gap without touching the ceiling', () => {
    const { state, tv } = awake(2);
    let hopped = false;
    follow(state, 40, () => {
      if (tv.mode === 'room' || tv.x < 400) return;
      if (tv.x > GAP_LEFT && tv.x < GAP_RIGHT) hopped = true;
      expect(tv.y).toBeLessThanOrEqual(corridorFloor(1));
      if (tv.mode === 'hopping') expect(tv.y - TV_H).toBeGreaterThan(corridorFloor(1) - CORRIDOR_H);
    });
    expect(hopped).toBe(true);
    expect(tv.mode).toBe('gone');
  });

  it('is caught by touch, once', () => {
    const { state, tv } = awake();
    run(state, {}, 1);
    Object.assign(state.player, createPlayer(tv.x - 100, corridorFloor(1)));
    const events = run(state, {}, 5);
    expect(events).toEqual([{ type: 'tvCaught', x: tv.x, y: corridorFloor(1) }]);
    expect(tv.mode).toBe('gone');
  });

  it('cannot be caught by a dead player', () => {
    const { state, tv } = awake();
    run(state, {}, 1);
    Object.assign(state.player, createPlayer(tv.x, corridorFloor(1)), { mode: 'dead' });
    state.respawnIn = 1;
    expect(run(state, {}, 0.9)).toEqual([]);
  });
});
