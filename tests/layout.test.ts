import { describe, expect, it } from 'vitest';
import { buildHouse, corridorFloor, CORRIDOR_H, floorSpan } from '../src/sim/house/layout';
import { floorsAt } from '../src/sim/terrain';

describe('house layout', () => {
  const house = buildHouse({ rows: 3, columns: 2 });
  const { solids, platforms, ladders } = house.terrain;

  it('stacks storeys 400 apart', () => {
    expect(corridorFloor(1) - corridorFloor(0)).toBe(400);
    expect(corridorFloor(3) - corridorFloor(0)).toBe(3 * 400);
  });

  it('has one full-width room per row with one column', () => {
    const { rooms } = buildHouse({ rows: 2, columns: 1 });
    expect(rooms).toEqual([
      { x: 440, y: corridorFloor(0), w: 1040, h: 220 },
      { x: 440, y: corridorFloor(1), w: 1040, h: 220 },
    ]);
  });

  it('splits rooms around the gap with two columns, row by row', () => {
    expect(house.rooms).toHaveLength(6);
    expect(house.rooms.slice(2, 4)).toEqual([
      { x: 440, y: corridorFloor(1), w: 472, h: 220 },
      { x: 1008, y: corridorFloor(1), w: 472, h: 220 },
    ]);
  });

  it('leaves a corridor of the right height under every room', () => {
    house.rooms.forEach((room, i) => {
      const below = corridorFloor(Math.floor(i / 2) + 1);
      expect(below - (room.y + room.h)).toBe(CORRIDOR_H);
      expect(solids).toContain(room);
    });
  });

  it('puts ledges just past the mains beside every corridor except the basement, which is ground', () => {
    expect(platforms).toHaveLength(6);
    expect(platforms).toContainEqual({ x1: 380, x2: 440, y: corridorFloor(2) });
    expect(platforms).toContainEqual({ x1: 1480, x2: 1540, y: corridorFloor(2) });
    expect(platforms.some((p) => p.y === corridorFloor(3))).toBe(false);
    expect(solids).toContainEqual({ x: 0, y: corridorFloor(3), w: 1920, h: house.height - corridorFloor(3) });
  });

  it('knows how far each floor reaches', () => {
    expect(floorSpan(house, 1, 500)).toEqual([380, 912]);
    expect(floorSpan(house, 1, 1100)).toEqual([1008, 1540]);
    expect(floorSpan(house, 3, 960)).toEqual([380, 1540]);
    expect(floorSpan({ rows: 3, columns: 1 }, 0, 500)).toEqual([380, 1540]);
  });

  it('runs both ladders from the ground to above the attic floor, clear of every ledge', () => {
    const span = { top: corridorFloor(0) - 100, bottom: corridorFloor(3) };
    expect(ladders).toEqual([
      { x: 240, ...span },
      { x: 1680, ...span },
    ]);
    for (const { x } of ladders) expect(floorsAt(house.terrain, x)).toEqual([corridorFloor(3)]);
  });
});
