import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { cityShare, currentAt, isJumping, isRoomLit, jumpAt, litRooms } from '../src/render/ending-plan';
import { ENDING_SECONDS } from '../src/sim/game';

const COUNTS = HOUSES.map((h) => h.rooms.length);
const TIMES = Array.from({ length: 121 }, (_, i) => (i * ENDING_SECONDS) / 120);
const lit = (seconds: number) => COUNTS.map((rooms, i) => litRooms(rooms, i, seconds));

describe('the lights of the ending', () => {
  it('are all out at first, and all on well before the text comes', () => {
    expect(lit(0)).toEqual(COUNTS.map(() => 0));
    expect(lit(0.5)).toEqual(COUNTS.map(() => 0));
    expect(lit(ENDING_SECONDS - 1)).toEqual(COUNTS);
    expect(lit(1000)).toEqual(COUNTS);
  });

  it('come on one after the other, house by house, and never go out', () => {
    let before = lit(0);
    const starts = COUNTS.map(() => Infinity);
    for (const time of TIMES) {
      const now = lit(time);
      now.forEach((n, i) => {
        expect(n).toBeGreaterThanOrEqual(before[i]!);
        if (n > 0) starts[i] = Math.min(starts[i]!, time);
      });
      before = now;
    }
    expect(new Set(starts).size).toBe(HOUSES.length);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    // Seen room by room.
    expect(new Set(TIMES.map((t) => litRooms(10, 7, t))).size).toBeGreaterThan(5);
  });

  it('start in a house when the current gets there', () => {
    HOUSES.forEach((_, i) => {
      const time = Array.from({ length: 6000 }, (__, t) => t / 1000).find((t) => currentAt(t) >= i)!;
      expect(litRooms(8, i, time - 0.01)).toBe(0);
      expect(litRooms(8, i, time + 0.1)).toBeGreaterThan(0);
    });
    expect(currentAt(0)).toBeLessThan(-1);
  });

  it('climb from the bottom to the top', () => {
    const shape = { rows: 3, columns: 2 } as const;
    const on = (count: number) => [0, 1, 2, 3, 4, 5].filter((room) => isRoomLit(shape, room, count));
    expect([0, 1, 2, 3, 6].map(on)).toEqual([[], [4], [4, 5], [2, 4, 5], [0, 1, 2, 3, 4, 5]]);
  });
});

it('the windows of the city come on with the houses', () => {
  const shares = TIMES.map((t) => cityShare(COUNTS.length, t));
  expect(shares[0]).toBeGreaterThan(0);
  expect(shares[0]).toBeLessThan(0.4);
  expect(shares).toEqual([...shares].sort((a, b) => a - b));
  expect(cityShare(COUNTS.length, ENDING_SECONDS - 1)).toBe(1);
});

it('the electrician jumps when all is lit, up and down again', () => {
  const start = TIMES.find(isJumping)!;
  expect(lit(start)).toEqual(COUNTS);
  expect(start).toBeLessThan(ENDING_SECONDS);
  const heights = Array.from({ length: 300 }, (_, i) => jumpAt(i / 50));
  expect(Math.max(...heights)).toBeCloseTo(1, 1);
  expect(Math.min(...heights)).toBe(0);
  expect(jumpAt(start - 0.1)).toBe(0);
  heights.slice(1).forEach((h, i) => expect(Math.abs(h - heights[i]!)).toBeLessThan(0.2));
});
