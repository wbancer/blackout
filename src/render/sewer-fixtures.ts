import type { Graphics } from 'pixi.js';
import { chance, createRng, pick, range, type Rng } from '../sim/rng';
import { SEWER_H, tierFloor, WATER_Y } from '../sim/sewer/layout';
import { BRICK_H, CLEAR_H, HOLE } from './masonry';
import { ALARM, CREAM, shade, traceArc } from './paint';
import type { Fixture, FixtureKind } from './tunnel-plan';

// The scenery of the sewer, in full light: calm, without outlines, and never like anything that matters.

const STONE = 0x75707f;
const IRON = 0x4f586a;
const RUST = 0x7d4c36;
const DAMP = 0x16141f;
/** From the edge to the thickest part. */
const MOSS = [0x31492f, 0x3d5a34, 0x4d6b38];
const ROOT = 0x4a3a34;
/** Night, or a lamp far away in another tunnel. */
const FAR_LIGHT = 0x7186b8;

export function drawFixture(g: Graphics, { kind, tier, x, w, seed }: Fixture): void {
  const floor = tierFloor(tier);
  DRAW[kind](g, x, w, floor - CLEAR_H, floor, createRng(seed));
}

/** `top` and `floor` are those of the tier. */
type Draw = (g: Graphics, x: number, w: number, top: number, floor: number, rng: Rng) => void;

const DRAW: Record<FixtureKind, Draw> = {
  arch(g, x, w, _, floor) {
    const r = w / 2 - 12;
    drawStones(g, x, floor, r, 78);
    // The way goes on, each part farther off and darker, towards a bit of light.
    traceArch(g, x, floor, r, 78).fill(0x3b3440);
    g.poly([x - r, floor, x - r * 0.66, floor - 12, x + r * 0.66, floor - 12, x + r, floor]).fill(0x57505c);
    for (const [part, up, color] of [[0.74, 12, 0x2a2531], [0.5, 19, 0x1c1924], [0.3, 25, HOLE]] as const) {
      traceArch(g, x, floor - up, r * part, 78 * part).fill(color);
      traceArch(g, x, floor - up, r * part, 78 * part).stroke({ width: 2.4, color: shade(color, 0.16) });
    }
    traceArch(g, x, floor - 27, r * 0.13, 78 * 0.18).fill({ color: FAR_LIGHT, alpha: 0.8 });
  },
  grate(g, x, w, _, floor, rng) {
    const r = w / 2 - 11;
    drawStones(g, x, floor, r, 66);
    traceArch(g, x, floor, r, 66).fill(HOLE);
    if (chance(rng, 0.45)) {
      // Behind some of them there is a way out, somewhere.
      traceArch(g, x + 5, floor - 6, r * 0.66, 44).fill({ color: FAR_LIGHT, alpha: 0.22 });
      traceArch(g, x + 9, floor - 10, r * 0.38, 28).fill({ color: FAR_LIGHT, alpha: 0.3 });
    }
    for (let dx = -r + 12; dx < r; dx += 15) g.rect(x + dx - 2, floor - 66 - Math.sqrt(Math.max(0, r * r - dx * dx)), 4, 66 + Math.sqrt(Math.max(0, r * r - dx * dx)));
    g.rect(x - r, floor - 40, 2 * r, 4).fill(IRON);
  },
  bricked(g, x, w, _, floor) {
    const r = w / 2 - 11;
    drawStones(g, x, floor, r, 62);
    traceArch(g, x, floor, r, 62).fill(shade(STONE, -0.42));
    for (let row = 0; row < 6; row++) {
      for (let bx = -r + 4 + (row % 2) * 12; bx < r - 16; bx += 25) g.rect(x + bx, floor - 15 - row * 14, 21, 11);
    }
    g.fill({ color: shade(STONE, -0.18), alpha: 0.7 });
  },
  outlet(g, x, _, __, floor, rng) {
    const y = floor - range(rng, 62, 104);
    drawDamp(g, x, 11, y, floor, rng);
    g.circle(x, y, 19).fill(shade(IRON, -0.25)).circle(x, y, 17).fill(IRON).circle(x, y, 11.5).fill(HOLE);
    traceArc(g, x, y, 15.5, -2.6, -0.5).stroke({ width: 2, color: shade(IRON, 0.35) });
  },
  streak(g, x, w, top, _, rng) {
    for (let i = 0; i < 4; i++) drawDamp(g, x + range(rng, -w / 2, w / 2) * 0.8, range(rng, 3, 8), top, top + range(rng, 60, 150), rng);
  },
  moss(g, x, w, top, floor, rng) {
    // A cushion in the corner between wall and floor or ceiling, that gets thinner to one side, with sprigs along the joints.
    const [low, dir] = [chance(rng, 0.6), pick(rng, [1, -1])];
    const [base, up] = low ? [floor, -1] : [top, 1];
    const at = (t: number) => x + dir * (t - 0.5) * w;
    for (const [i, size] of [1, 0.72, 0.4].entries()) {
      const h = range(rng, 26, 44) * size;
      const points = [at(-0.05), base];
      for (let t = 0; t < 1; t += range(rng, 0.03, 0.07)) points.push(at(t * size), base + up * h * (1 - t) ** 1.6 * range(rng, 0.65, 1.1));
      g.poly([...points, at(size), base]).fill(MOSS[i]!);
    }
    for (let row = 1; row < 4; row++) {
      for (let t = range(rng, 0, 0.05); t < 0.5 / row; t += range(rng, 0.05, 0.1)) {
        const [half, y] = [range(rng, 3, 9), base + up * row * BRICK_H];
        g.poly([at(t) - half, y, at(t) - half * 0.4, y - 2.4, at(t) + half * 0.6, y - 1.8, at(t) + half, y, at(t), y + 2.2]);
      }
    }
    g.fill(MOSS[1]!);
  },
  pipe(g, x, w, top, _, rng) {
    const [r, color] = [pick(rng, [6, 8, 10]), chance(rng, 0.35) ? RUST : IRON];
    const [left, right, y] = [x - w / 2, x + w / 2, top + range(rng, 20, 44)];
    const trace = () => g.moveTo(left + r, top).lineTo(left + r, y).lineTo(right - r, y).lineTo(right - r, top);
    trace();
    g.stroke({ width: 2 * r, color: shade(color, -0.38), join: 'round' });
    trace();
    g.stroke({ width: 1.45 * r, color, join: 'round' });
    g.moveTo(left + 2 * r, y - r * 0.45).lineTo(right - 2 * r, y - r * 0.45).stroke({ width: r * 0.3, color: shade(color, 0.32) });
    for (let at = left + range(rng, 50, 110); at < right - 30; at += range(rng, 110, 190)) g.rect(at, y - r - 2, 10, 2 * r + 4).fill(shade(color, -0.1)).rect(at, y - r - 2, 10, 2).fill(shade(color, 0.3));
    for (const at of [left + r, right - r]) g.rect(at - r - 3, top, 2 * r + 6, 6).fill(shade(color, -0.2));
  },
  cable(g, x, w, top, _, rng) {
    const sag = range(rng, 26, 64);
    const lean = range(rng, -0.12, 0.12) * w;
    for (const [dy, width, color] of [[0, 4.4, 0x1c1926], [-1, 1.4, 0x57506a]] as const) {
      g.moveTo(x - w / 2, top + 3 + dy).bezierCurveTo(x - w * 0.2 + lean, top + sag * 1.35 + dy, x + w * 0.2 + lean, top + sag * 1.35 + dy, x + w / 2, top + 3 + dy);
      g.stroke({ width, color });
    }
    for (const side of [-1, 1]) g.rect(x + (side * w) / 2 - 5, top, 10, 6);
    g.fill(shade(IRON, 0.1));
  },
  roots(g, x, w, top, _, rng) {
    // Of the trees on the street.
    const count = Math.round(w / 16);
    for (let i = 0; i < count; i++) {
      const [at, length] = [x - w / 2 + ((i + 0.5) * w) / count, range(rng, 14, 58)];
      const bend = range(rng, -14, 14);
      g.moveTo(at, top).quadraticCurveTo(at + bend, top + length * 0.5, at + bend * 0.4, top + length);
      if (length > 34) g.moveTo(at + bend * 0.6, top + length * 0.5).lineTo(at + bend * 0.6 + (bend > 0 ? 9 : -9), top + length * 0.8);
      g.stroke({ width: range(rng, 1.6, 3.6), color: shade(ROOT, range(rng, -0.2, 0.15)), cap: 'round' });
    }
  },
  drain(g, x, w, top) {
    const [y, r] = [top + 66, w / 2 - 8];
    g.circle(x, y, r + 8).fill(shade(STONE, -0.25)).circle(x, y, r).fill(HOLE);
    traceArc(g, x, y, r + 5, -2.7, -0.4).stroke({ width: 2.4, color: shade(STONE, 0.25) });
    for (let dx = -r + 12; dx < r; dx += 14) g.rect(x + dx - 2, y - Math.sqrt(r * r - dx * dx), 4, 2 * Math.sqrt(r * r - dx * dx));
    g.fill(IRON);
    // What runs out of it, down to the water.
    g.poly([x - 13, y + r - 6, x + 13, y + r - 6, x + 16, SEWER_H, x - 16, SEWER_H]).fill({ color: 0x2f4f78, alpha: 0.75 });
    for (const [dx, width] of [[-8, 3], [1, 2], [8, 4]] as const) g.rect(x + dx, y + r - 5, width, WATER_Y - y);
    g.fill({ color: 0x86a9d4, alpha: 0.5 });
  },
  warning(g, x, w, top) {
    // Somebody goes under: beware of the water.
    const [y, half] = [top + 62, w / 2];
    const triangle = (r: number) => g.poly([x, y - r, x + r * 1.02, y + r * 0.78, x - r * 1.02, y + r * 0.78]);
    triangle(half + 2).fill(0x1b1722).stroke({ width: 7, color: 0x1b1722, join: 'round' });
    triangle(half - 2).fill(ALARM).stroke({ width: 4, color: ALARM, join: 'round' });
    triangle(half - 11).fill(CREAM).stroke({ width: 2, color: CREAM, join: 'round' });
    g.circle(x + 1, y - 1, 3.6).fill(0x1b1722).moveTo(x - 1, y + 5).lineTo(x - 7, y - 3).stroke({ width: 2.6, color: 0x1b1722, cap: 'round' });
    for (const dy of [6, 11]) g.moveTo(x - 13 + (dy === 6 ? 3 : 0), y + dy).quadraticCurveTo(x - 7, y + dy - 4, x - 2, y + dy).quadraticCurveTo(x + 4, y + dy + 4, x + 13 - (dy === 6 ? 3 : 0), y + dy - 1);
    g.stroke({ width: 2.4, color: 0x1b1722, cap: 'round' });
  },
};

/** The opening of an arch as wide as 2r, whose sides are `side` high. */
const traceArch = (g: Graphics, x: number, floor: number, r: number, side: number) =>
  g.moveTo(x - r, floor).lineTo(x - r, floor - side).arc(x, floor - side, r, Math.PI, 2 * Math.PI).lineTo(x + r, floor).closePath();

/** The stones around an arch, lit from above. */
function drawStones(g: Graphics, x: number, floor: number, r: number, side: number) {
  traceArch(g, x, floor, r + 11, side).fill(STONE);
  traceArc(g, x, floor - side, r + 9.6, Math.PI * 1.12, Math.PI * 1.88).stroke({ width: 2.4, color: shade(STONE, 0.22) });
  for (let i = 0; i <= 8; i++) {
    const [cos, sin] = [Math.cos(Math.PI * (1 + i / 8)), Math.sin(Math.PI * (1 + i / 8))];
    g.moveTo(x + r * cos, floor - side + r * sin).lineTo(x + (r + 11) * cos, floor - side + (r + 11) * sin);
  }
  for (let y = floor - 17; y > floor - side; y -= 17) g.moveTo(x - r - 11, y).lineTo(x - r, y).moveTo(x + r, y).lineTo(x + r + 11, y);
  g.stroke({ width: 1.8, color: shade(STONE, -0.45) });
}

/** What water has left on the wall below y: a dark strip that gets narrower. */
function drawDamp(g: Graphics, x: number, half: number, y: number, bottom: number, rng: Rng) {
  g.moveTo(x - half, y).quadraticCurveTo(x - half * range(rng, 0.5, 1.2), (y + bottom) / 2, x - 1.5, bottom).lineTo(x + 1.5, bottom).quadraticCurveTo(x + half * range(rng, 0.5, 1.2), (y + bottom) / 2, x + half, y).closePath();
  g.fill({ color: DAMP, alpha: 0.32 });
}
