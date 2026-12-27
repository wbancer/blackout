import type { Graphics } from 'pixi.js';
import type { Spark } from '../../sim/house/enemies/spark';
import { drawGlow } from '../paint';
import { traceLimb } from './parts';

const HOT = 0xffffff;
const ELECTRIC = 0x9ff0ff;
const YELLOW = 0xfff27a;

/** Length of one leg of the zigzag. */
const ZIG = 13;
/** So many of them are equally pale: each fill takes its time, and this is drawn anew at every frame. */
const LEGS = 4;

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
    const knee = { x: x + 15 * Math.cos(bend), y: y + 15 * Math.sin(bend) };
    traceLimb(g, [{ x, y }, knee, { x: x + length * Math.cos(angle), y: y + length * Math.sin(angle) }], 3);
  }
  g.fill(YELLOW);
  g.star(x, y, 7, 17 * throb, 10, time * 9).fill(YELLOW);
  g.circle(x, y, 9).fill(HOT);
}

const jitter = (size: number) => (Math.random() - 0.5) * 2 * size;

/** Lightning along the way that the spark is about to take, paler towards its end. */
function drawCrackle(g: Graphics, path: { x: number; y: number }[]) {
  const zigzag = [path[0]!];
  path.slice(1).forEach((to, i) => {
    const from = path[i]!;
    const length = distance(from, to);
    for (let at = ZIG; at < length + ZIG; at += ZIG) {
      const t = Math.min(1, at / length);
      zigzag.push({ x: from.x + (to.x - from.x) * t + jitter(9), y: from.y + (to.y - from.y) * t + jitter(9) });
    }
  });
  for (let i = 0; i < zigzag.length - 1; i += LEGS) {
    const joints = zigzag.slice(i, i + LEGS + 1);
    const alpha = 1 - (0.65 * (i + LEGS / 2)) / zigzag.length;
    for (const style of [{ width: 9, color: ELECTRIC, alpha: 0.35 * alpha }, { width: 3.5, color: HOT, alpha }]) {
      traceLimb(g, joints, style.width);
      g.fill({ color: style.color, alpha: style.alpha });
    }
  }
  const end = path.at(-1)!;
  drawGlow(g, end.x, end.y, 34, ELECTRIC);
  g.star(end.x, end.y, 4, 13 + jitter(4), 3, jitter(1)).fill(HOT);
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
