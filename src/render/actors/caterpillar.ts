import type { Graphics } from 'pixi.js';
import type { Vermin } from '../../sim/house/enemies/vermin';
import { shade } from '../paint';
import { drawCrossedEye, drawStars, inkedRound, LINE, OUTLINE } from './parts';

const GREEN = 0x74d239;
const PALE = 0xb2ec72;
const FEET = 0xffa63d;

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
    if (sy > -14) g.ellipse(sx + (i % 2 ? 2 : -2), -2.5, 4, 3);
  });
  g.fill(FEET).stroke({ width: 1.5, color: OUTLINE });
  for (const { sx, sy, r } of segments) g.ellipse(sx, sy, r + LINE, (r + LINE) * flat);
  g.fill(OUTLINE);
  // Each ring round: dark below, light above.
  segments.forEach(({ sx, sy, r }, i) => {
    const color = i % 2 ? PALE : GREEN;
    g.ellipse(sx, sy, r, r * flat).fill(shade(color, -0.3)).ellipse(sx, sy - 1.8 * flat, r * 0.96, (r - 1.8) * flat).fill(color);
    g.ellipse(sx - 1, sy - r * 0.55 * flat, r * 0.5, r * 0.2 * flat).fill(shade(color, 0.55));
  });

  const bite = chewing ? 3 * Math.sin(time * 22) : 0;
  const hx = 25 - 4 * arch + bite;
  // Its mouth is at the socket in the floor.
  const hy = stunned ? -10 : chewing ? -14 : -18;
  const droop = stunned ? 8 : 0;
  for (const dx of [-5, 5]) {
    g.moveTo(hx + dx, hy - 8).lineTo(hx + dx * 1.8 + 2, hy - 24 + droop).stroke({ width: 3, color: OUTLINE, cap: 'round' });
    g.circle(hx + dx * 1.8 + 2, hy - 25 + droop, 4).fill(FEET).stroke({ width: 1.5, color: OUTLINE });
  }
  const ry = stunned ? 10 : 14;
  inkedRound(g, () => g.ellipse(hx, hy, 14, ry), shade(GREEN, -0.3));
  g.ellipse(hx, hy - 2, 13.4, ry - 2).fill(GREEN).ellipse(hx - 3, hy - ry * 0.62, 7, ry * 0.18).fill(shade(GREEN, 0.55));
  if (stunned) {
    drawCrossedEye(g, hx - 2, hy - 2, 3);
    drawCrossedEye(g, hx + 8, hy - 2, 3);
    drawStars(g, hx - 6, hy - 32, time);
    return;
  }
  g.circle(hx, hy - 4, 5).circle(hx + 9, hy - 4, 4.5).fill(0xffffff).stroke({ width: 1.5, color: OUTLINE });
  // Chewing it looks down at what it eats.
  const look = chewing ? 1.8 : -0.5;
  g.circle(hx + 1.5, hy - 4 + look, 2.4).circle(hx + 10.5, hy - 4 + look, 2.2).fill(OUTLINE);
  if (chewing) {
    g.ellipse(hx + 8, hy + 6, 5.5, 3 + Math.abs(bite)).fill(OUTLINE).rect(hx + 5, hy + 3.5 - Math.abs(bite) * 0.5, 6, 3).fill(0xffffff);
  } else g.moveTo(hx, hy + 4).quadraticCurveTo(hx + 6, hy + 10, hx + 11, hy + 3).stroke({ width: 2, color: OUTLINE, cap: 'round' });
}
