import { describe, expect, it } from 'vitest';
import { FULL_CHARGE } from '../src/sim/battery';
import { createPlayer, DUCK_H, PLAYER_H, type Player } from '../src/sim/player';
import { isLit, LAMP_REACH, lampLight, lightOutline } from '../src/sim/sewer/lamp';
import { tierFloor, WALL_W } from '../src/sim/sewer/layout';
import { smallSewer } from './sewer';

const layout = smallSewer();
const FACE = 3 * 240 - WALL_W / 2;
/** Someone on tier 0, unless told otherwise. */
const light = (x: number, facing: 1 | -1, changes: Partial<Player> = {}) =>
  lampLight({ ...createPlayer(x, tierFloor(0)), mode: 'ground', facing, ...changes }, layout, FULL_CHARGE)!;
const wallSeen = (...at: Parameters<typeof light>) => light(...at).wall;

describe('the headlamp', () => {
  it('shines from the helmet, wherever that is', () => {
    expect(light(500, 1).y).toBeCloseTo(tierFloor(0) - PLAYER_H, -1.2);
    expect(light(500, 1, { ducking: true }).y).toBeCloseTo(tierFloor(0) - DUCK_H, -1.2);
    expect(light(500, 1).x).toBeGreaterThan(500);
    expect(light(500, -1).x).toBeLessThan(500);
  });

  it('is out when he is dead', () => {
    expect(lampLight({ ...createPlayer(500, tierFloor(0)), mode: 'dead' }, layout, FULL_CHARGE)).toBeNull();
  });

  it('reaches 420 far, or up to the first wall, which it finds', () => {
    expect(LAMP_REACH).toBe(420);
    const { x } = light(FACE - 440, 1);
    expect(light(FACE - 440, 1)).toMatchObject({ wall: null, reach: 420 });
    const near = light(FACE - 440 + (FACE - x - 420) + 1, 1);
    expect(near).toMatchObject({ wall: 0 });
    expect(near.x + near.reach).toBe(FACE);
    // The next one, at column 7, is behind it.
    expect(wallSeen(FACE - 20, 1)).toBe(0);
  });

  it('finds only what is in front', () => {
    expect(wallSeen(FACE - 100, -1)).toBeNull();
    expect(wallSeen(FACE + WALL_W + 100, -1)).toBe(0);
    expect(wallSeen(FACE + WALL_W + 100, 1)).toBeNull();
  });

  it('finds only walls of the same tier', () => {
    const x = 6 * 240 - 120;
    expect(wallSeen(x, 1)).toBe(1);
    expect(wallSeen(x, 1, { y: tierFloor(1) })).toBe(2);
    expect(wallSeen(x, 1, { y: tierFloor(2) })).toBeNull();
  });

  it('shines where his head is while he climbs or jumps', () => {
    const x = 5 * 240 - 120;
    const at = (y: number) => light(x, 1, { mode: 'ladder', y });
    expect(at(tierFloor(1) - 60)).toMatchObject({ wall: 2, tier: 1 });
    expect(at(tierFloor(1) - 120)).toMatchObject({ wall: null, tier: 0 });
    // Half in the slab, it does not shine through it.
    const between = at(tierFloor(0) + 5 + PLAYER_H);
    expect(between.y).toBeGreaterThanOrEqual(between.top);
    expect(light(x, 1, { mode: 'air', y: tierFloor(1) - 90 })).toMatchObject({ wall: 2, tier: 1 });
  });

  it('ends with the sewer', () => {
    expect(light(100, -1)).toMatchObject({ wall: null });
    expect(light(100, -1).x - light(100, -1).reach).toBe(0);
  });
});

describe('what is lit', () => {
  const { x, y } = light(FACE - 300, 1);
  const lit = (dx: number, dy: number, from = light(FACE - 300, 1)) => isLit(from, { x: x + dx, y: y + dy });

  it('lies in a cone in front of him', () => {
    expect(lit(200, 0)).toBe(true);
    expect(lit(200, 60)).toBe(true);
    expect(lit(30, 60)).toBe(false);
    expect(lit(-10, 0)).toBe(false);
  });

  it('includes the floor from some way off', () => {
    const floor = tierFloor(0) - y;
    expect(lit(60, floor)).toBe(false);
    expect(lit(240, floor)).toBe(true);
  });

  it('ends at walls, slabs and the reach of the lamp', () => {
    expect(lit(FACE - x + 5, 0)).toBe(false);
    expect(lit(FACE - x - 5, 0)).toBe(true);
    expect(lit(250, tierFloor(0) - y + 5)).toBe(false);
    const free = light(FACE + WALL_W + 100, 1);
    expect(isLit(free, { x: free.x + 415, y })).toBe(true);
    expect(isLit(free, { x: free.x + 415, y: y + 65 })).toBe(false);
  });

  it.each([['a wall', FACE - 300, 1], ['the dark', FACE + 200, 1], ['the end', 200, -1]] as const)(
    'is exactly what the outline goes round, before %s',
    (_, at, facing) => {
      const one = light(at, facing);
      const outline = lightOutline(one);
      expect(outline[0]).toEqual({ x: one.x, y: one.y });
      const middle = { x: one.x + facing * one.reach * 0.6, y: one.y };
      const towards = (p: { x: number; y: number }, share: number) => ({ x: middle.x + share * (p.x - middle.x), y: middle.y + share * (p.y - middle.y) });
      for (const point of outline) {
        expect(isLit(one, towards(point, 0.98))).toBe(true);
        expect(isLit(one, towards(point, 1.02))).toBe(false);
      }
    },
  );
});
