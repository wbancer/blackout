import { SEWER_SLAB_H, TIER_H } from '../sim/sewer/layout';

/** Height of a tunnel from its floor to the ceiling, and the bricks that fill it. */
export const CLEAR_H = TIER_H - SEWER_SLAB_H;
export const BRICK_ROWS = 10;
export const BRICK_H = CLEAR_H / BRICK_ROWS;
/** Where no light gets at all. */
export const HOLE = 0x12101b;
