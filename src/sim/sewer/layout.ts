import { PLAYER_H } from '../player';
import type { Rect, Terrain } from '../terrain';
import type { SewerPlan } from './generate';

export const COLUMN_W = 240;
/** Distance between two neighbouring building numbers. */
export const COLUMNS_PER_NUMBER = 20;
/** Dry ones, counted from the top: 0 is right below the street. */
export const TIERS = 4;
/** The street, where a tier is asked for. */
export const STREET = -1;
export const TIER_H = 184;
export const SEWER_SLAB_H = 14;
const CLEAR_H = TIER_H - SEWER_SLAB_H;
export const WALL_W = 40;

export const SEWER_H = 1200;
export const STREET_Y = 200;
/** Feet of someone whose head touches the hatch between a ladder and its house. */
export const HATCH_Y = STREET_Y + SEWER_SLAB_H + PLAYER_H;
export const WATER_Y = 1130;

/** A building on the street, above a ladder of its own. */
export interface StreetHouse {
  number: number;
  x: number;
}

export interface SewerLayout {
  width: number;
  terrain: Terrain;
  /** Those the player has to find. They are among the solids, too. */
  walls: Rect[];
  /** From the one he comes from to the one that his key fits. */
  houses: StreetHouse[];
  start: { x: number; y: number };
  goal: StreetHouse;
  /** The two ladders that end above the water, from left to right. The raft goes back and forth between them. */
  crossing: [number, number] | null;
}

/** Floor of a tier. The one after the last is where the flooded tier would have its own. */
export const tierFloor = (tier: number): number => STREET_Y + TIER_H * (tier + 1);

/** The tier that contains a height, slab above included. */
export const tierAt = (y: number): number => Math.ceil((y - STREET_Y) / TIER_H) - 1;

const columnX = (column: number) => (column + 0.5) * COLUMN_W;

export function buildSewer({ columns, houses, walls, shafts, crossing }: SewerPlan): SewerLayout {
  const width = columns * COLUMN_W;
  const street = houses.map(({ number, column }) => ({ number, x: columnX(column) }));
  const blocks = walls.flatMap((tier, t) =>
    tier.map((column) => ({ x: column * COLUMN_W - WALL_W / 2, y: tierFloor(t) - CLEAR_H, w: WALL_W, h: CLEAR_H })),
  );
  return {
    width,
    walls: blocks,
    houses: street,
    start: { x: street[0]!.x, y: tierFloor(0) },
    goal: street.at(-1)!,
    crossing: crossing && [columnX(crossing[0]), columnX(crossing[1])],
    terrain: {
      solids: [
        ...blocks,
        { x: 0, y: STREET_Y, w: width, h: SEWER_SLAB_H },
        // Both ends.
        { x: -100, y: 0, w: 100, h: SEWER_H },
        { x: width, y: 0, w: 100, h: SEWER_H },
      ],
      platforms: Array.from({ length: TIERS }, (_, t) => ({ x1: 0, x2: width, y: tierFloor(t) })),
      ladders: shafts.map(({ column, top, bottom }) => ({
        x: columnX(column),
        top: top === STREET ? HATCH_Y : tierFloor(top),
        bottom: tierFloor(bottom),
      })),
    },
  };
}
