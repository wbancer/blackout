import type { Graphics } from 'pixi.js';
import type { Tv } from '../../sim/house/tv';
import { drawGlow } from '../paint';

const CASE = 0xc8763a;
const OUTLINE = 0x3b2212;
const SCREEN = 0xb9f1ff;
const INK = 0x17324a;
const BOOTS = 0xffd75e;

const STRIDE = 14;

/** The set on two legs, seen walking to the left. The origin of `g` is the centre of the feet. */
export function drawTv(g: Graphics, { x, y, mode, phase }: Readonly<Tv>, time: number): void {
  g.clear();
  if (mode === 'room' || mode === 'gone') return;
  g.position.set(x, y);
  const hopping = mode === 'hopping';
  const swing = Math.sin(phase / STRIDE);
  const top = -88 - 3 * Math.abs(swing);
  g.rotation = hopping ? -0.12 : 0.05 * swing;

  for (const side of [-1, 1]) {
    const foot = hopping ? side * 20 : side * 11 + side * swing * 9;
    const lift = hopping ? -6 : -Math.max(0, side * Math.cos(phase / STRIDE)) * 7;
    g.moveTo(side * 12, -26).lineTo(foot, -7 + lift).stroke({ width: 8, color: OUTLINE, cap: 'round' });
    g.roundRect(foot - 13, -9 + lift, 21, 9, 4).fill(BOOTS).stroke({ width: 2, color: OUTLINE });
  }

  drawGlow(g, 0, top + 32, 95, 0x8fe3ff);
  const wobble = 4 * Math.sin(time * 9);
  g.moveTo(-20 + wobble, top - 28).lineTo(0, top).lineTo(20 + wobble, top - 26).stroke({ width: 3.5, color: 0xd8dce4, cap: 'round' });
  g.circle(-20 + wobble, top - 28, 4).circle(20 + wobble, top - 26, 4).fill(0xff6a4a);

  g.roundRect(-44, top, 88, 64, 10).fill(CASE).stroke({ width: 3, color: OUTLINE });
  g.roundRect(-38, top + 7, 60, 50, 9).fill(SCREEN).stroke({ width: 2.5, color: OUTLINE });
  g.circle(33, top + 18, 5).circle(33, top + 34, 5).fill(0xffe9b8).stroke({ width: 1.5, color: OUTLINE });

  // Wide awake, and looking where it goes.
  const blink = time % 2.4 < 0.12 ? 0.15 : 1;
  for (const ex of [-22, -2]) {
    g.ellipse(ex, top + 25, 7, 8.5 * blink).fill(0xffffff).stroke({ width: 2, color: INK });
    g.ellipse(ex - 2.5, top + 26, 3, 4 * blink).fill(INK);
  }
  g.moveTo(-24, top + 41).quadraticCurveTo(-12, top + 52, 1, top + 40).stroke({ width: 3, color: INK, cap: 'round' });
}
