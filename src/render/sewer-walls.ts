import { Container, Graphics } from 'pixi.js';
import type { Light } from '../sim/sewer/lamp';
import { WALL_W } from '../sim/sewer/layout';
import type { Rect } from '../sim/terrain';
import { BRICK_H, BRICK_ROWS, HOLE } from './masonry';
import { shade } from './paint';

// The walls that he has to find.

const BRICK = [0xb5492f, 0xc95a38, 0xa8412c];
const MORTAR = 0xcdb39e;
const JAMB = 0xb7aeb8;

/** Rows of bricks that the gap for the crocodiles takes away, and its height: just enough for them. */
const GAP_ROWS = 3;
const GAP_H = GAP_ROWS * BRICK_H;
const GAP_SPRING = 24;
/** Width of the stones on both sides of it. */
const JAMB_W = 5;
/** Seconds in which a wall lights up or fades to an outline. */
const FADE_SECONDS = 0.25;
/** So much wider the light gets on its way, per unit, half to each side. */
const SPREAD = 0.36;
const BANDS = 14;

/** The edge of the gap, up from the floor on the left and down again on the right. */
function lineRoundGap(g: Graphics, x: number, floor: number) {
  const [left, right, top] = [x + JAMB_W, x + WALL_W - JAMB_W, floor - GAP_H - 2];
  return g.lineTo(left, floor).lineTo(left, floor - GAP_SPRING).bezierCurveTo(left, top, right, top, right, floor - GAP_SPRING).lineTo(right, floor);
}

/** What is seen through the gap in a wall that he has found. Goes behind the crocodiles. */
export function drawGap(g: Graphics, { x, y, h }: Rect): void {
  g.rect(x, y + h - GAP_H, WALL_W, GAP_H).fill(HOLE);
}

/** Red bricks, with a low gap for the crocodiles. */
function drawSolid(g: Graphics, { x, y, h }: Rect) {
  const floor = y + h;
  g.rect(x, y, WALL_W, h - GAP_H).fill(MORTAR);
  lineRoundGap(g.moveTo(x, floor), x, floor).lineTo(x + WALL_W, floor).lineTo(x + WALL_W, floor - GAP_H).lineTo(x, floor - GAP_H).closePath();
  g.fill(JAMB).stroke({ width: 2, color: shade(JAMB, -0.5) });
  const brick = (bx: number, top: number, w: number, color: number) => {
    g.rect(bx + 1.2, top + 1.2, w - 2.4, BRICK_H - 2.4).fill(shade(color, -0.22)).rect(bx + 1.2, top + 1.2, w - 2.4, BRICK_H - 5).fill(color).rect(bx + 1.2, top + 1.2, w - 2.4, 1.8).fill(shade(color, 0.25));
  };
  for (let row = 0; row < BRICK_ROWS - GAP_ROWS; row++) {
    const top = y + row * BRICK_H;
    if (row % 2 === 0) brick(x, top, WALL_W, BRICK[row % 3]!);
    else for (const half of [0, 1]) brick(x + (half * WALL_W) / 2, top, WALL_W / 2, BRICK[(row + half) % 3]!);
  }
}

/** What he remembers of a wall. */
function drawOutline(g: Graphics, { x, y, h }: Rect) {
  const floor = y + h;
  const shape = () => lineRoundGap(g.moveTo(x + 1, floor), x, floor).lineTo(x + WALL_W - 1, floor).lineTo(x + WALL_W - 1, y + 1).lineTo(x + 1, y + 1).closePath();
  shape().fill({ color: 0xd9825f, alpha: 0.16 });
  for (let row = 1; row <= BRICK_ROWS - GAP_ROWS; row++) g.moveTo(x + 3, y + row * BRICK_H).lineTo(x + WALL_W - 3, y + row * BRICK_H);
  g.stroke({ width: 1.5, color: 0xe59a78, alpha: 0.28 });
  shape().stroke({ width: 2.5, color: 0xf0a884, alpha: 0.6 });
}

/** Darker away from the middle of the light, and towards the side that it does not reach. */
function drawShade(g: Graphics, { x, y, h }: Rect, light: Light) {
  g.clear();
  const half = 26 + light.reach * SPREAD;
  const band = (h - GAP_H) / BANDS;
  for (let i = 0; i < BANDS; i++) {
    const off = Math.abs(y + (i + 0.5) * band - light.y) / half;
    g.rect(x, y + i * band, WALL_W, band + 0.3).fill({ color: 0x120c1c, alpha: Math.min(0.66, Math.max(0, off - 0.35) * 0.9) });
  }
  for (let i = 1; i < 4; i++) g.rect(light.facing > 0 ? x + (i * WALL_W) / 4 : x, y, WALL_W - (i * WALL_W) / 4, h - GAP_H).fill({ color: 0x120c1c, alpha: 0.13 });
}

export type WallView = ReturnType<typeof createWallView>;

/** A wall that has been found: bright where the light falls, and else a faint outline. */
export function createWallView(wall: Rect, parent: Container) {
  const [outline, solid, dusk] = [new Graphics(), new Graphics(), new Graphics()];
  drawOutline(outline, wall);
  drawSolid(solid, wall);
  const lit = new Container();
  lit.addChild(solid, dusk);
  lit.alpha = 0;
  parent.addChild(outline, lit);
  return {
    /** `light`: if it falls on this wall. */
    update(light: Light | null, seconds: number) {
      const change = seconds / FADE_SECONDS;
      lit.alpha = Math.min(1, Math.max(0, lit.alpha + (light ? 2 * change : -change)));
      lit.visible = lit.alpha > 0;
      outline.alpha = 1 - lit.alpha;
      if (light) drawShade(dusk, wall, light);
    },
  };
}
