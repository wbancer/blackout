import type { Graphics } from 'pixi.js';
import type { Point } from './pose';

export const OUTLINE = 0x15111f;
const STAR = 0xffe066;

/** Width of the dark line around all that moves, on each side. */
export const LINE = 2.4;
export const outline = { width: 2 * LINE, color: OUTLINE, join: 'round', cap: 'round' } as const;

/** Fills what `shape` draws, with the dark line around it. */
export function inked(g: Graphics, shape: () => void, color: number): void {
  shape();
  g.stroke(outline);
  shape();
  g.fill(color);
}

/** The same for a shape without any corner, for a third of the time: in a stroke with round joins, each point of a curve becomes a fan of triangles. */
export function inkedRound(g: Graphics, shape: () => void, color: number): void {
  shape();
  g.stroke({ ...outline, join: 'miter' }).fill(color);
}

/** A straight line with round ends, as a shape to be filled: as a stroke it would have several times as many corners. */
function traceRod(g: Graphics, from: Point, to: Point, width: number): void {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const length = Math.hypot(dx, dy);
  const [cos, sin] = length > 0 ? [dx / length, dy / length] : [1, 0];
  g.save().transform(cos, sin, -sin, cos, from.x, from.y);
  g.roundRect(-width / 2, -width / 2, length + width, width, width / 2).restore();
}

/** Straight bones from joint to joint. */
export function traceLimb(g: Graphics, joints: readonly Point[], width: number): void {
  joints.slice(1).forEach((to, i) => traceRod(g, joints[i]!, to, width));
}

/** The same with the dark line around them. */
export function drawLimb(g: Graphics, joints: readonly Point[], width: number, color: number): void {
  traceLimb(g, joints, width + 2 * LINE);
  g.fill(OUTLINE);
  traceLimb(g, joints, width);
  g.fill(color);
}

/** Lines of the given width, with the dark line around them. */
export function inkedLine(g: Graphics, trace: () => void, width: number, color: number): void {
  trace();
  g.stroke({ ...outline, width: width + 2 * LINE });
  trace();
  g.stroke({ width, color, cap: 'round', join: 'round' });
}

/** Eye of someone knocked out. */
export function drawCrossedEye(g: Graphics, x: number, y: number, r: number): void {
  g.moveTo(x - r, y - r).lineTo(x + r, y + r).moveTo(x + r, y - r).lineTo(x - r, y + r);
  g.stroke({ width: 2.5, color: OUTLINE, cap: 'round' });
}

/** Stars circling over a head. */
export function drawStars(g: Graphics, x: number, y: number, time: number): void {
  g.ellipse(x, y, 25, 7).stroke({ width: 2, color: STAR, alpha: 0.45 });
  for (let i = 0; i < 3; i++) {
    const angle = time * 5 + (i * 2 * Math.PI) / 3;
    g.star(x + 25 * Math.cos(angle), y + 7 * Math.sin(angle), 5, 8, 3.5, angle);
  }
  g.fill(STAR).stroke({ width: 1.5, color: 0x7a4a08 });
}
