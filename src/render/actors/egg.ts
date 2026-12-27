import type { Graphics } from 'pixi.js';
import { HATCH_SECONDS, type Egg } from '../../sim/sewer/egg';
import { drawGlow } from '../paint';
import { inked, OUTLINE } from './parts';

const SHELL = 0xf7f0d2;
const SHADE = 0xcdbf93;
const SPOTS = 0x6fae4e;

const HALF_W = 14;
const H = 34;

/** The crack grows along this line: across the shell, from the middle outwards. */
const CRACK = [0, -19, -4, -23, -7, -17, -13, -20];

/** The origin of `g` is the foot of the egg. `lit`: the lamp shines on it, which it feels. */
export function drawEgg(g: Graphics, egg: Readonly<Egg>, time: number, lit: boolean): void {
  const progress = Math.min(1, egg.lit / HATCH_SECONDS);
  g.clear();
  g.position.set(egg.x, egg.y);
  g.rotation = lit ? (0.08 + 0.2 * progress) * Math.sin(time * 34) : 0;
  if (lit) drawGlow(g, 0, -H / 2, 34 + 26 * progress, 0xffe9a8);
  const outline = () => g.moveTo(-HALF_W, -13).bezierCurveTo(-HALF_W, -26, -7, -H, 0, -H).bezierCurveTo(7, -H, HALF_W, -26, HALF_W, -13).bezierCurveTo(HALF_W, 4, -HALF_W, 4, -HALF_W, -13).closePath();
  inked(g, outline, SHELL);
  g.moveTo(-11, -8).quadraticCurveTo(0, 2, 12, -10).quadraticCurveTo(10, -1, 0, -1).quadraticCurveTo(-9, -1, -11, -8).fill(SHADE);
  g.ellipse(-6, -11, 2.8, 2.2).ellipse(5, -15, 3.2, 2.6).ellipse(-3, -26, 2.2, 1.8).ellipse(4, -6, 2, 1.5).ellipse(6, -24, 1.8, 2.2).fill(SPOTS);
  g.moveTo(4, -30.5).quadraticCurveTo(10, -26, 11, -17).stroke({ width: 2, color: 0xffffff, cap: 'round' });
  if (progress === 0) return;
  for (const side of [-1, 1]) {
    const points = CRACK.slice(0, 2 * Math.ceil(progress * (CRACK.length / 2)) + 2);
    g.poly(points.map((p, i) => (i % 2 === 0 ? side * p : p + (side > 0 ? 3 : 0))), false);
  }
  g.stroke({ width: 1.5 + 2 * progress, color: OUTLINE, join: 'round' });
}

/** The faint sheen by which it can be made out in the dark. To be put over the darkness. */
export function drawEggSheen(g: Graphics, { x, y }: Readonly<Egg>, time: number): void {
  g.clear();
  g.position.set(x, y);
  g.alpha = 0.6 + 0.15 * Math.sin(time * 2 + x);
  drawGlow(g, 0, -16, 30, 0xbfe8c8);
  g.moveTo(-9, -14).quadraticCurveTo(-9, -25, -3, -30).stroke({ width: 2.5, color: 0xe9ffe6, cap: 'round' });
}
