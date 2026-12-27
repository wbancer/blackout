import { SEWER_H, WATER_Y } from '../sim/sewer/layout';

/** Height of the surface: a slow swell with small waves on it, always below the deck of the raft. */
export const wave = (x: number, time: number): number =>
  WATER_Y + 3.6 * Math.sin(x * 0.0105 + time * 0.9) + 2 * Math.sin(x * 0.031 - time * 1.5) + 0.9 * Math.sin(x * 0.083 + time * 2.3);

/** A piece of light on the water. x is its middle. */
export interface Dash {
  x: number;
  y: number;
  w: number;
  strength: number;
}

const ROWS = 6;
const COLUMN_W = 46;

/** Light that falls on the water from `x1` to `x2`, as the waves break it: dashes in rows, each with a place of its own in the sewer. `view`: the part that is wanted. */
export function brokenLight(x1: number, x2: number, time: number, view = { from: x1, to: x2 }): Dash[] {
  const [middle, half] = [(x1 + x2) / 2, (x2 - x1) / 2];
  const [from, to] = [Math.max(x1, view.from), Math.min(x2, view.to)];
  const dashes: Dash[] = [];
  for (let row = 0; row < ROWS; row++) {
    const depth = (row + 0.6) / ROWS;
    for (let i = Math.ceil(from / COLUMN_W - 1); i <= to / COLUMN_W; i++) {
      const own = i * 2.4 + row * 1.9;
      const x = (i + 0.5 * (row % 2)) * COLUMN_W + 9 * Math.sin(time * 0.8 + own);
      if (x < from || x > to) continue;
      const twinkle = 0.5 + 0.5 * Math.sin(time * (1.7 + 0.5 * Math.sin(own)) + own);
      const y = wave(x, time) + 6 + (SEWER_H - WATER_Y - 14) * depth;
      dashes.push({ x, y, w: 10 + 30 * twinkle, strength: (1 - ((x - middle) / half) ** 2) * (1 - 0.8 * depth) * (0.25 + 0.75 * twinkle) });
    }
  }
  return dashes;
}
