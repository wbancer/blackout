import type { Graphics } from 'pixi.js';
import type { Tv } from '../../sim/house/tv';
import { drawGlow, shade } from '../paint';
import { inkedLine, inkedRound, OUTLINE } from './parts';

const CASE = 0xc8763a;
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
    inkedLine(g, () => g.moveTo(side * 12, -26).lineTo(foot, -9 + lift), 4, shade(CASE, -0.4));
    inkedRound(g, () => g.roundRect(foot - 12, -9 + lift, 20, 7, 3.5), BOOTS);
    g.rect(foot - 11, -4.5 + lift, 18, 2).fill(shade(BOOTS, -0.35));
  }

  drawGlow(g, 0, top + 32, 95, 0x8fe3ff);
  const wobble = 4 * Math.sin(time * 9);
  inkedLine(g, () => g.moveTo(-20 + wobble, top - 28).lineTo(0, top).lineTo(20 + wobble, top - 26), 2.6, 0xd8dce4);
  g.circle(-20 + wobble, top - 28, 4.5).circle(20 + wobble, top - 26, 4.5).fill(0xffe9b8).stroke({ width: 2, color: OUTLINE });

  inkedRound(g, () => g.roundRect(-43, top, 86, 63, 10), CASE);
  g.roundRect(-43, top + 52, 86, 11, 9).fill(shade(CASE, -0.3)).roundRect(-36, top + 1.6, 72, 2.6, 1.3).fill(shade(CASE, 0.45));
  g.roundRect(-38, top + 7, 60, 50, 9).fill(SCREEN).stroke({ width: 2.5, color: OUTLINE });
  g.poly([-30, top + 11, -16, top + 11, -33, top + 34, -34, top + 18]).fill({ color: 0xffffff, alpha: 0.5 });
  g.circle(33, top + 18, 5).circle(33, top + 34, 5).fill(0xffe9b8).stroke({ width: 1.5, color: OUTLINE });

  // Wide awake, and looking where it goes.
  const blink = time % 2.4 < 0.12 ? 0.15 : 1;
  for (const ex of [-22, -2]) {
    g.ellipse(ex, top + 25, 7, 8.5 * blink).fill(0xffffff).stroke({ width: 2, color: INK });
    g.ellipse(ex - 2.5, top + 26, 3, 4 * blink).fill(INK);
  }
  g.moveTo(-24, top + 41).quadraticCurveTo(-12, top + 52, 1, top + 40).stroke({ width: 3, color: INK, cap: 'round' });
}
