import type { Graphics } from 'pixi.js';

const STAR = 0xffe066;

/** Eye of someone knocked out. */
export function drawCrossedEye(g: Graphics, x: number, y: number, r: number): void {
  g.moveTo(x - r, y - r).lineTo(x + r, y + r).moveTo(x + r, y - r).lineTo(x - r, y + r);
  g.stroke({ width: 2.5, color: 0x1a1420, cap: 'round' });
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
