import type { Graphics } from 'pixi.js';
import type { Bulb } from '../../sim/sewer/bulb';
import { AMBER, drawGlow, shade, traceArc } from '../paint';
import { inked, inkedRound, OUTLINE } from './parts';

const GLASS = 0xfff3b8;
const HOT = 0xffffff;
const METAL = 0xb9c0cc;
/** It blinks in its last seconds, faster and faster. */
const BLINK_SECONDS = 2.5;

/** The origin of `g` is the middle of its lowest edge. To be put over the darkness. */
export function drawBulb(g: Graphics, { x, y, timer }: Readonly<Bulb>, time: number): void {
  g.clear();
  g.position.set(x, y + 3 * Math.sin(time * 3.2));
  g.rotation = 0.1 * Math.sin(time * 2.1);
  const off = timer < BLINK_SECONDS && ((BLINK_SECONDS - timer) ** 2 * 1.6) % 1 > 0.55;
  g.alpha = off ? 0.35 : 1;
  if (!off) {
    const throb = 1 + 0.06 * Math.sin(time * 7);
    for (const r of [120, 64]) drawGlow(g, 0, -26, r * throb, AMBER);
    g.circle(0, -26, 34 * throb).stroke({ width: 2.5, color: GLASS, alpha: 0.5 });
    for (let i = 0; i < 12; i++) {
      const [dx, dy] = [Math.cos((i * Math.PI) / 6 + time * 0.6), Math.sin((i * Math.PI) / 6 + time * 0.6)];
      g.moveTo(39 * dx, -26 + 39 * dy).lineTo((i % 2 ? 47 : 52) * dx, -26 + (i % 2 ? 47 : 52) * dy);
    }
    g.stroke({ width: 3, color: GLASS, cap: 'round', alpha: 0.8 });
  }
  // Glass, filament and screw.
  const glass = () => g.moveTo(-8, -10).bezierCurveTo(-8, -17, -18, -20, -18, -30).arc(0, -30, 18, Math.PI, 2 * Math.PI).bezierCurveTo(18, -20, 8, -17, 8, -10).closePath();
  inked(g, glass, GLASS);
  traceArc(g, 0, -30, 15.4, -0.6, 0.9).stroke({ width: 3, color: shade(GLASS, -0.22), cap: 'round' });
  g.moveTo(-4, -11).lineTo(-7, -28).lineTo(-2.5, -23).lineTo(0, -29).lineTo(2.5, -23).lineTo(7, -28).lineTo(4, -11).stroke({ width: 2, color: AMBER, join: 'round' });
  g.ellipse(-8, -37, 4, 6).fill({ color: HOT, alpha: 0.9 });
  inkedRound(g, () => g.roundRect(-7, -10, 14, 8, 2), METAL);
  g.moveTo(-8, -7).lineTo(8, -8.5).stroke({ width: 1.8, color: OUTLINE });
  g.roundRect(-4, -2, 8, 3.5, 1.5).fill(OUTLINE);
}
