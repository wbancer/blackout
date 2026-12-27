import type { Graphics } from 'pixi.js';
import type { Ladder } from '../sim/terrain';
import { shade } from './paint';

const RUNG_EVERY = 24;
const HALF_W = 18;

/** Rungs and rails with a shaded and a lit side, from its top to its bottom. */
export function drawLadder(g: Graphics, { x, top, bottom }: Ladder, color: number, light: number): void {
  const dark = shade(color, -0.4);
  for (let y = top + 20; y < bottom - 6; y += RUNG_EVERY) g.rect(x - HALF_W, y - 3, 2 * HALF_W, 6).fill(color).rect(x - HALF_W, y + 1, 2 * HALF_W, 2).fill(dark);
  for (const side of [-HALF_W, HALF_W]) {
    g.roundRect(x + side - 3.5, top, 7, bottom - top - 4, 3).fill(color);
    g.rect(x + side + 1.2, top + 2, 2.3, bottom - top - 8).fill(dark).rect(x + side - 2.6, top + 2, 1.6, bottom - top - 8).fill(light);
  }
}
