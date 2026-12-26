import type { Graphics } from 'pixi.js';
import type { Vermin } from '../../sim/house/enemies/vermin';
import { drawCrossedEye, drawStars } from './parts';

const GREEN = 0x7ddc3c;
const LIGHT = 0xc6f58a;
const OUTLINE = 0x1f4a12;
const FEET = 0xffa63d;
const INK = 0x1a1420;

/** Ground covered by one arching of the back. */
const INCH = 34;
const SEGMENTS = 6;

/** The origin of `g` is the centre of the feet. */
export function drawCaterpillar(g: Graphics, { x, y, facing, mode, timer, phase }: Readonly<Vermin>, time: number): void {
  const stunned = mode === 'stunned';
  const chewing = mode === 'chewing';
  const arch = stunned ? 0 : chewing ? 0.35 : (1 - Math.cos((2 * Math.PI * phase) / INCH)) / 2;
  // Just before it revives it begins to stir.
  const stir = stunned && timer < 1 ? 2 * Math.sin(time * 40) : 0;
  const flat = stunned ? 0.6 : 1;
  const back = -34 + 10 * arch;
  const neck = 16 - 4 * arch;

  g.clear();
  g.position.set(x + stir, y);
  g.scale.x = facing;

  const segments = Array.from({ length: SEGMENTS }, (_, i) => {
    const t = i / (SEGMENTS - 1);
    return { sx: back + (neck - back) * t, sy: -10 * flat - 24 * arch * Math.sin(Math.PI * t), r: 9 + 2.5 * Math.sin(Math.PI * t) };
  });
  segments.forEach(({ sx, sy }, i) => {
    if (sy > -14) g.ellipse(sx + (i % 2 ? 2 : -2), -2, 4, 3.5);
  });
  g.fill(FEET);
  for (const { sx, sy, r } of segments) g.ellipse(sx, sy, r + 2.5, (r + 2.5) * flat);
  g.fill(OUTLINE);
  segments.forEach(({ sx, sy, r }, i) => g.ellipse(sx, sy, r, r * flat).fill(i % 2 ? LIGHT : GREEN));

  const bite = chewing ? 3 * Math.sin(time * 22) : 0;
  const hx = 25 - 4 * arch + bite;
  const hy = stunned ? -10 : -18;
  const droop = stunned ? 8 : 0;
  for (const dx of [-5, 5]) {
    g.moveTo(hx + dx, hy - 8).lineTo(hx + dx * 1.8 + 2, hy - 24 + droop).stroke({ width: 3, color: OUTLINE, cap: 'round' });
    g.circle(hx + dx * 1.8 + 2, hy - 25 + droop, 3.5).fill(FEET);
  }
  g.ellipse(hx, hy, 14, stunned ? 10 : 14).fill(GREEN).stroke({ width: 2.5, color: OUTLINE });
  if (stunned) {
    drawCrossedEye(g, hx - 2, hy - 2, 3);
    drawCrossedEye(g, hx + 8, hy - 2, 3);
    drawStars(g, hx - 6, hy - 32, time);
    return;
  }
  g.circle(hx, hy - 4, 5).circle(hx + 9, hy - 4, 4.5).fill(0xffffff).stroke({ width: 1.5, color: OUTLINE });
  g.circle(hx + 1.5, hy - 3.5, 2.4).circle(hx + 10.5, hy - 3.5, 2.2).fill(INK);
  if (chewing) g.ellipse(hx + 7, hy + 6, 5, 2 + Math.abs(bite)).fill(INK);
  else g.moveTo(hx, hy + 4).quadraticCurveTo(hx + 6, hy + 11, hx + 11, hy + 3).stroke({ width: 2, color: INK, cap: 'round' });
}
