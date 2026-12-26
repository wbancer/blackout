import type { Graphics } from 'pixi.js';
import type { Vermin } from '../../sim/house/enemies/vermin';
import { drawCrossedEye } from './parts';

const FUR = 0xb07a4c;
const BELLY = 0xe3bd8f;
const OUTLINE = 0x3b2212;
const PINK = 0xf58ea0;
const INK = 0x1a1420;

/** Units run per radian of leg swing. */
const STRIDE = 9;
/** Its middle, around which it tumbles. The nose sticks out further than the tail end of the body. */
const MIDDLE = { x: 10, y: -24 };
/** Tumbling it needs more room above the floor. */
const LIFT = 12;

/** The origin of `g` is the centre of the feet. */
export function drawRat(g: Graphics, { x, y, facing, mode, phase }: Readonly<Vermin>, time: number): void {
  const kicked = mode === 'kicked';
  const chewing = mode === 'chewing';
  const swing = Math.sin(phase / STRIDE);
  const bob = -5 - (kicked || chewing ? 0 : 2 * Math.abs(swing));
  const nod = chewing ? 3 * Math.sin(time * 25) : 0;
  const outline = { width: 2.5, color: OUTLINE };

  g.clear();
  g.position.set(x, y + MIDDLE.y - (kicked ? LIFT : 0));
  g.pivot.copyFrom(MIDDLE);
  g.scale.x = facing;
  g.rotation = kicked ? (facing * phase) / 45 : 0;

  const lash = chewing ? Math.sin(time * 12) : Math.sin(phase / 22);
  g.moveTo(-30, -16 + bob).bezierCurveTo(-52, -4, -58, -34 - 8 * lash, -80, -30 + 12 * lash);
  g.stroke({ width: 7, color: OUTLINE, cap: 'round' });
  g.moveTo(-30, -16 + bob).bezierCurveTo(-52, -4, -58, -34 - 8 * lash, -80, -30 + 12 * lash);
  g.stroke({ width: 3.5, color: PINK, cap: 'round' });

  // Diagonal legs move together; kicked, all four stick out.
  for (const [hip, turn] of [[-20, 1], [-11, -1], [13, 1], [21, -1]] as const) {
    const foot = kicked ? hip * 1.6 : hip + turn * swing * 11;
    const lift = kicked ? 4 : -Math.max(0, turn * Math.cos(phase / STRIDE)) * 5;
    g.moveTo(hip, -12 + bob).lineTo(foot, -4 + lift).stroke({ width: 7, color: OUTLINE, cap: 'round' });
    g.ellipse(foot + 3, -3 + lift, 6, 3.5).fill(PINK).stroke({ width: 1.5, color: OUTLINE });
  }

  g.ellipse(-7, -21 + bob, 29, 16).fill(FUR).stroke(outline);
  g.ellipse(-5, -13 + bob, 21, 7).fill(BELLY);

  const hx = 22 + nod;
  const hy = -25 + bob;
  g.circle(hx - 11, hy - 14, 9).fill(FUR).stroke(outline);
  g.circle(hx - 11, hy - 14, 5).fill(PINK);
  // Head and snout in one piece.
  g.moveTo(hx - 14, hy - 6).quadraticCurveTo(hx - 2, hy - 18, hx + 11, hy - 6).lineTo(hx + 26, hy + 4);
  g.quadraticCurveTo(hx + 26, hy + 9, hx + 18, hy + 10).quadraticCurveTo(hx - 4, hy + 16, hx - 14, hy + 6).closePath();
  g.fill(FUR).stroke({ ...outline, join: 'round' });
  g.circle(hx + 1, hy - 14, 9).fill(FUR).stroke(outline);
  g.circle(hx + 1, hy - 14, 5).fill(PINK);
  g.circle(hx + 26, hy + 4, 4.5).fill(PINK).stroke({ width: 1.5, color: OUTLINE });
  g.moveTo(hx + 17, hy + 5).lineTo(hx + 11, hy - 1).moveTo(hx + 16, hy + 7).lineTo(hx + 6, hy + 6);
  g.stroke({ width: 1.5, color: OUTLINE });
  g.rect(hx + 16, hy + 9, 6, 6 + Math.abs(nod)).fill(0xffffff).stroke({ width: 1, color: OUTLINE });
  if (kicked) drawCrossedEye(g, hx + 8, hy - 2, 3.5);
  else {
    g.circle(hx + 8, hy - 2, 4.5).fill(0xffffff);
    g.circle(hx + 9.5, hy - 1.5, 2.6).fill(INK);
    // Frowning.
    g.moveTo(hx + 3, hy - 8).lineTo(hx + 13, hy - 4).stroke({ width: 2.5, color: OUTLINE, cap: 'round' });
  }
}
