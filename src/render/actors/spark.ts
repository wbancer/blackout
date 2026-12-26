import type { Graphics } from 'pixi.js';
import type { Spark } from '../../sim/house/enemies/spark';
import { drawGlow } from '../paint';

const HOT = 0xffffff;
const ELECTRIC = 0x9ff0ff;
const YELLOW = 0xfff27a;

/** Length of one leg of the zigzag. */
const ZIG = 13;

/** Drawn in level coordinates, as it shows its way ahead too. */
export function drawSpark(g: Graphics, { x, y, lead, corners }: Readonly<Spark>, time: number): void {
  g.clear();
  drawCrackle(g, [{ x, y }, ...corners, lead]);

  const throb = 1 + 0.15 * Math.sin(time * 50);
  drawGlow(g, x, y, 80 * throb, ELECTRIC);
  drawGlow(g, x, y, 44 * throb, YELLOW);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * 2 * Math.PI + jitter(0.5);
    const length = 26 + jitter(9);
    const bend = angle + jitter(0.5);
    g.moveTo(x, y).lineTo(x + 15 * Math.cos(bend), y + 15 * Math.sin(bend));
    g.lineTo(x + length * Math.cos(angle), y + length * Math.sin(angle));
  }
  g.stroke({ width: 3, color: YELLOW, join: 'round', cap: 'round' });
  g.star(x, y, 7, 17 * throb, 10, time * 9).fill(YELLOW);
  g.circle(x, y, 9).fill(HOT);
}

const jitter = (size: number) => (Math.random() - 0.5) * 2 * size;

/** Lightning along the way that the spark is about to take, paler towards its end. */
function drawCrackle(g: Graphics, path: { x: number; y: number }[]) {
  const total = path.slice(1).reduce((sum, p, i) => sum + distance(path[i]!, p), 0);
  let done = 0;
  let last = path[0]!;
  path.slice(1).forEach((to, i) => {
    const from = path[i]!;
    const length = distance(from, to);
    for (let at = ZIG; at < length + ZIG; at += ZIG) {
      const t = Math.min(1, at / length);
      const next = { x: from.x + (to.x - from.x) * t + jitter(9), y: from.y + (to.y - from.y) * t + jitter(9) };
      const alpha = 1 - 0.65 * ((done + t * length) / total);
      for (const style of [{ width: 9, color: ELECTRIC, alpha: 0.35 * alpha }, { width: 3.5, color: HOT, alpha }]) {
        g.moveTo(last.x, last.y).lineTo(next.x, next.y).stroke({ ...style, cap: 'round' });
      }
      last = next;
    }
    done += length;
  });
  const end = path.at(-1)!;
  drawGlow(g, end.x, end.y, 34, ELECTRIC);
  g.star(end.x, end.y, 4, 13 + jitter(4), 3, jitter(1)).fill(HOT);
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
