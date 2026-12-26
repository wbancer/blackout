import { STOREY, WORLD_W } from '../constants';
import type { Rect, Terrain } from '../terrain';
import type { HouseShape } from './def';

export interface HouseLayout extends HouseShape {
  /** Total height of the level; its width is WORLD_W. */
  height: number;
  terrain: Terrain;
  /** Outer rects of the room blocks, slabs included: top row first, left to right. */
  rooms: Rect[];
  /** Where the player enters: on the ground, left of the house. */
  start: { x: number; y: number };
}

export const CORRIDOR_H = 180;
export const SLAB_H = 20;
export const ROOM_BLOCK_H = STOREY - CORRIDOR_H;
export const ROOMS_LEFT = 440;
export const ROOMS_RIGHT = 1480;
export const GAP_LEFT = 912;
export const GAP_RIGHT = 1008;
export const MAINS_X = [400, 1520] as const;
/** Height of the cable above the corridor floor: just over the player's head. */
export const CABLE_H = 95;
/** The way out, in the basement floor. */
export const HATCH = { x: 960, halfW: 44 };
/** Outer walls of the house: every corridor floor ends here, just past the mains. */
export const HOUSE_LEFT = 380;
export const HOUSE_RIGHT = 1540;
/** Free-standing, a jump away from the house. */
const LADDERS_X = [240, 1680];
/** How far they rise above the attic floor, so that a jump from there still catches them. */
const LADDER_RISE = 100;
const PLATFORMS = [
  { x1: HOUSE_LEFT, x2: ROOMS_LEFT },
  { x1: ROOMS_RIGHT, x2: HOUSE_RIGHT },
];
const SKY_H = 240;
const GROUND_H = 120;

/** Floor of corridor `c`: 0 is the attic above the top room, `rows` the basement below the bottom room. */
export const corridorFloor = (c: number): number => SKY_H + CORRIDOR_H + STOREY * c;

/** The corridor whose height range contains feet at `y`, a jump included; null beside a room. */
export function corridorAt({ rows }: HouseShape, y: number): number | null {
  for (let c = 0; c <= rows; c++) {
    if (y <= corridorFloor(c) && y > corridorFloor(c) - CORRIDOR_H) return c;
  }
  return null;
}

/** Ends of the unbroken piece of corridor floor that contains x. */
export function floorSpan({ rows, columns }: HouseShape, corridor: number, x: number): [left: number, right: number] {
  if (columns === 1 || corridor === rows) return [HOUSE_LEFT, HOUSE_RIGHT];
  return x < (GAP_LEFT + GAP_RIGHT) / 2 ? [HOUSE_LEFT, GAP_LEFT] : [GAP_RIGHT, HOUSE_RIGHT];
}

export function buildHouse({ rows, columns }: HouseShape): HouseLayout {
  const ground = corridorFloor(rows);
  const height = ground + GROUND_H;
  const spans =
    columns === 1
      ? [[ROOMS_LEFT, ROOMS_RIGHT] as const]
      : [[ROOMS_LEFT, GAP_LEFT] as const, [GAP_RIGHT, ROOMS_RIGHT] as const];
  const upperFloors = Array.from({ length: rows }, (_, c) => corridorFloor(c));
  const rooms = upperFloors.flatMap((y) => spans.map(([x1, x2]) => ({ x: x1, y, w: x2 - x1, h: ROOM_BLOCK_H })));

  return {
    rows,
    columns,
    height,
    rooms,
    start: { x: 120, y: ground },
    terrain: {
      solids: [
        ...rooms,
        // Roof.
        { x: HOUSE_LEFT, y: corridorFloor(0) - CORRIDOR_H - SLAB_H, w: HOUSE_RIGHT - HOUSE_LEFT, h: SLAB_H },
        { x: 0, y: ground, w: WORLD_W, h: GROUND_H },
        // World edges, tall enough that nothing gets over them.
        { x: -100, y: -height, w: 120, h: 3 * height },
        { x: WORLD_W - 20, y: -height, w: 120, h: 3 * height },
      ],
      platforms: upperFloors.flatMap((y) => PLATFORMS.map((p) => ({ ...p, y }))),
      ladders: LADDERS_X.map((x) => ({ x, top: corridorFloor(0) - LADDER_RISE, bottom: ground })),
    },
  };
}
