import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { chance, createRng, int, pick, range, type Rng } from '../sim/rng';
import { SEWER_H, SEWER_SLAB_H, STREET_Y, TIER_H, TIERS, tierFloor, WALL_W, type SewerLayout } from '../sim/sewer/layout';
import type { Ladder, Rect } from '../sim/terrain';
import { verticalFade } from './paint';

/** The tunnels are drawn in pieces of this width, so that only those in view cost anything. */
export const PIECE_W = 960;

const CLEAR_H = TIER_H - SEWER_SLAB_H;
const BRICK_W = 48;
const BRICK_ROWS = 10;
const BRICK_H = CLEAR_H / BRICK_ROWS;
/** Colours of the masonry in full light. */
const DRY = 0x8a766c;
const FLOODED = 0xd97c40;
const STONE = 0xb7aeb8;
const STONE_LIGHT = 0xf0e8ea;
const STONE_DARK = 0x5a5164;
const TILE = 0xd23fae;
const HOLE = 0x15121f;
const IRON = 0x5d6675;
const IRON_LIGHT = 0x9aa5b8;
const RUST = 0xa8562c;
const LADDER = 0xdfe3ea;
const LADDER_SHADE = 0x8d95a5;
const MOSS = [0x3f7a3a, 0x5a9a3f, 0x2f5f38];

const TONES = [0xeaeaea, 0xf4f0ec, 0xdedede, 0xd2d4da, 0xf6e6dc];

let bricks: GraphicsContext | undefined;
let slab: GraphicsContext | undefined;
let shade: GraphicsContext | undefined;

/** One tier high piece of brickwork in shades of grey, to be tinted. */
function brickwork(): GraphicsContext {
  if (bricks) return bricks;
  const rng = createRng(1);
  const rects = Array.from({ length: BRICK_ROWS }, (_, row) =>
    Array.from({ length: PIECE_W / BRICK_W + 1 }, (_, i) => {
      const x = i * BRICK_W - (row % 2) * (BRICK_W / 2);
      // Bricks that lie across the edge continue in the next piece, which looks the same.
      const across = x < 0 || x + BRICK_W > PIECE_W;
      return { x: x < 0 ? 0 : x + 1.5, end: Math.min(PIECE_W, x + BRICK_W - 1.5), y: row * BRICK_H, tone: across ? 0 : int(rng, 0, TONES.length - 1) };
    }),
  )
    .flat()
    .filter(({ x, end }) => end > x);
  bricks = new GraphicsContext().rect(0, 0, PIECE_W, CLEAR_H).fill(0x84848c);
  TONES.forEach((color, tone) => {
    for (const r of rects) if (r.tone === tone) bricks!.rect(r.x, r.y + 1.5, r.end - r.x, BRICK_H - 3);
    bricks!.fill(color);
  });
  return bricks;
}

/** A piece of slab: worn stone with a row of tiles. */
function slabwork(): GraphicsContext {
  if (slab) return slab;
  slab = new GraphicsContext().rect(0, 0, PIECE_W, SEWER_SLAB_H).fill(STONE).rect(0, 0, PIECE_W, 3).fill(STONE_LIGHT);
  slab.rect(0, SEWER_SLAB_H - 3, PIECE_W, 3).fill(STONE_DARK);
  for (let x = 5; x < PIECE_W; x += 24) slab.rect(x, 4.5, 15, 5);
  return slab.fill(TILE);
}

/** Shadow under the ceiling and above the floor, which gives the tunnels depth. */
function shadow(): GraphicsContext {
  if (shade) return shade;
  shade = new GraphicsContext().rect(0, 0, PIECE_W, 80).fill(verticalFade(0x05030c, 0.75, 0x05030c, 0));
  return shade.rect(0, CLEAR_H - 50, PIECE_W, 50).fill(verticalFade(0x05030c, 0, 0x05030c, 0.45));
}

const tinted = (context: GraphicsContext, y: number, tint: number) => {
  const g = new Graphics(context);
  g.y = y;
  g.tint = tint;
  return g;
};

/** One piece of the tunnels. Nothing in it depends on the walls, as it would give them away. */
export function createTunnels(piece: number, { width, goal, terrain: { ladders } }: SewerLayout): Container {
  const view = new Container();
  const rng = createRng(100 * goal.number + piece);
  const left = piece * PIECE_W;
  const things = new Graphics();
  for (let tier = 0; tier <= TIERS; tier++) {
    const top = tierFloor(tier) - CLEAR_H;
    view.addChild(tinted(brickwork(), top, tier < TIERS ? DRY : FLOODED), tinted(shadow(), top, 0xffffff), tinted(slabwork(), top - SEWER_SLAB_H, 0xffffff));
    if (tier < TIERS) furnish(things, tier, rng);
    else furnishFlooded(things, top, rng);
  }
  // Below the water.
  view.addChildAt(tinted(brickwork(), tierFloor(TIERS), FLOODED), 0);
  view.x = left;
  for (const ladder of ladders) if (ladder.x >= left && ladder.x < left + PIECE_W) drawLadder(things, { ...ladder, x: ladder.x - left });
  if (piece === 0) drawEnd(things, -120);
  if (left + PIECE_W >= width) drawEnd(things, width - left);
  view.addChild(things);
  return view;
}

/** Solid masonry past the end of the sewer. */
function drawEnd(g: Graphics, x: number) {
  g.rect(x, STREET_Y, 120, SEWER_H - STREET_Y).fill(0x3a3546);
  for (let y = STREET_Y, row = 0; y < SEWER_H; y += 34, row++) {
    for (let bx = x - (row % 2) * 40; bx < x + 120; bx += 80) {
      const from = Math.max(x, bx);
      g.rect(from + 2, y + 2, Math.min(x + 120, bx + 80) - from - 4, 30);
    }
  }
  g.fill(0x6f6880);
}

/** Niches, pipes, cables and moss of a dry tier. */
function furnish(g: Graphics, tier: number, rng: Rng) {
  const floor = tierFloor(tier);
  const top = floor - CLEAR_H;
  for (let x = range(rng, 80, 330); x < PIECE_W - 60; x += range(rng, 330, 560)) {
    if (chance(rng, 0.3)) drawOutlet(g, x, floor - range(rng, 70, 95), floor);
    else drawNiche(g, x, floor, chance(rng, 0.45));
  }
  if (tier % 2 === 1) {
    // This one runs through the whole sewer.
    drawPipe(g, 0, PIECE_W, top + 26, 9, tier === 1 ? IRON : RUST);
  } else if (chance(rng, 0.7)) {
    const [from, to, y] = [range(rng, 40, 300), range(rng, 480, 900), top + int(rng, 18, 34)];
    drawPipe(g, from, to, y, pick(rng, [6, 8]), chance(rng, 0.4) ? RUST : IRON);
    for (const x of [from, to]) drawPipeDown(g, x, y, top);
  }
  for (let x = range(rng, 0, 300); x < PIECE_W - 200; x += range(rng, 320, 640)) {
    const w = range(rng, 110, 190);
    const sag = range(rng, 24, 52);
    g.moveTo(x, top).bezierCurveTo(x + w * 0.3, top + sag * 1.35, x + w * 0.7, top + sag * 1.35, x + w, top);
    g.stroke({ width: 4, color: pick(rng, [0x2b2733, 0x9c3a88, 0x3b3350]) });
    g.circle(x, top + 3, 5).circle(x + w, top + 3, 5).fill(IRON_LIGHT);
  }
  for (let i = 0; i < 4; i++) drawMoss(g, range(rng, 20, PIECE_W - 90), chance(rng, 0.6) ? top : floor, rng);
}

/** End of a small pipe in the wall, with the damp that it has left below. */
function drawOutlet(g: Graphics, x: number, y: number, floor: number) {
  g.poly([x - 8, y, x + 8, y, x + 15, floor, x - 15, floor]).fill({ color: 0x1f3a2a, alpha: 0.55 });
  g.circle(x, y, 19).fill(IRON).circle(x, y, 19).stroke({ width: 3, color: IRON_LIGHT }).circle(x, y, 11).fill(HOLE);
}

/** Drains and overgrown banks above the water. */
function furnishFlooded(g: Graphics, top: number, rng: Rng) {
  for (let x = range(rng, 60, 180); x < PIECE_W - 90; x += range(rng, 280, 420)) {
    if (chance(rng, 0.55)) {
      // The mouth of a drain, with what runs out of it.
      g.circle(x, top + 78, 42).fill(0x6e3c22).circle(x, top + 78, 34).fill(HOLE);
      g.moveTo(x - 22, top + 104).lineTo(x - 22, SEWER_H).moveTo(x - 12, top + 108).lineTo(x - 12, SEWER_H).stroke({ width: 5, color: 0x3f7fd0, alpha: 0.55 });
      g.moveTo(x - 17, top + 106).lineTo(x - 17, SEWER_H).stroke({ width: 9, color: 0x8fc4ff, alpha: 0.35 });
      for (const dx of [-12, 0, 12]) g.moveTo(x + dx, top + 48).lineTo(x + dx, top + 108);
      g.stroke({ width: 4, color: IRON_LIGHT });
    } else {
      g.roundRect(x - 48, top + 40, 96, 54, 4).fill(TILE).rect(x - 39, top + 49, 78, 36).fill(HOLE);
      for (let dx = -28; dx <= 28; dx += 14) g.moveTo(x + dx, top + 49).lineTo(x + dx, top + 85);
      g.stroke({ width: 4, color: IRON });
    }
  }
  for (let i = 0; i < 6; i++) drawMoss(g, range(rng, 20, PIECE_W - 120), top, rng, 1.5);
}

/** A bricked-up arch, or a black one behind bars. */
function drawNiche(g: Graphics, x: number, floor: number, barred: boolean) {
  const w = 40;
  const spring = floor - 66;
  const arch = (r: number) => g.moveTo(x - r, floor).lineTo(x - r, spring).arc(x, spring, r, Math.PI, 2 * Math.PI).lineTo(x + r, floor).closePath();
  arch(w + 11).fill(STONE_DARK);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (1 + i / 8);
    g.moveTo(x + w * Math.cos(a), spring + w * Math.sin(a)).lineTo(x + (w + 11) * Math.cos(a), spring + (w + 11) * Math.sin(a));
  }
  for (let y = floor - 14; y > spring; y -= 17) g.moveTo(x - w - 11, y).lineTo(x - w, y).moveTo(x + w, y).lineTo(x + w + 11, y);
  g.stroke({ width: 2, color: HOLE });
  arch(w).fill(barred ? HOLE : 0x55483f);
  if (!barred) {
    // Bricked up.
    for (let row = 0; row < 6; row++) {
      for (let bx = -36 + (row % 2) * 12; bx < 30; bx += 24) g.rect(x + bx, floor - 16 - row * 14, 20, 11);
    }
    g.fill({ color: 0x9a8272, alpha: 0.5 });
    return;
  }
  for (const dx of [-26, -13, 0, 13, 26]) g.moveTo(x + dx, floor).lineTo(x + dx, spring - Math.sqrt(w * w - dx * dx));
  g.moveTo(x - w, floor - 40).lineTo(x + w, floor - 40).stroke({ width: 4, color: IRON });
}

function drawPipe(g: Graphics, x1: number, x2: number, y: number, r: number, color: number) {
  g.rect(x1, y - r, x2 - x1, 2 * r).fill(color);
  g.rect(x1, y - r + 2, x2 - x1, r * 0.5).fill({ color: 0xffffff, alpha: 0.3 });
  g.rect(x1, y + r - 3, x2 - x1, 3).fill({ color: 0x000000, alpha: 0.35 });
  for (let x = Math.ceil(x1 / 160) * 160 + 80; x < x2 - 20; x += 160) g.roundRect(x - 6, y - r - 3, 12, 2 * r + 6, 2);
  g.fill(IRON_LIGHT);
}

/** Where a pipe comes out of the ceiling. */
const drawPipeDown = (g: Graphics, x: number, y: number, top: number) =>
  g.rect(x - 9, top, 18, y - top + 9).fill(IRON).rect(x - 13, y - 13, 26, 26).fill(IRON_LIGHT);

/** Grows on a floor, or hangs from a ceiling. */
function drawMoss(g: Graphics, x: number, y: number, rng: Rng, size = 1) {
  for (let i = 0; i < 7; i++) {
    const at = x + i * range(rng, 6, 9) * size;
    g.ellipse(at, y, range(rng, 6, 11) * size, range(rng, 3, 5.5)).fill(pick(rng, MOSS));
    if (chance(rng, 0.5)) g.roundRect(at - 1.5, y, 3, range(rng, 8, 22) * size, 1.5).fill(pick(rng, MOSS));
  }
}

function drawLadder(g: Graphics, { x, top, bottom }: Ladder) {
  // Ladders to the street go on up to their hatch.
  const from = top < tierFloor(0) ? STREET_Y + SEWER_SLAB_H : top;
  // Openings in the slabs.
  for (let tier = 0; tier < TIERS; tier++) {
    const y = tierFloor(tier);
    if (y >= from && y < bottom) g.rect(x - 32, y, 64, SEWER_SLAB_H).fill(HOLE).rect(x - 36, y, 5, SEWER_SLAB_H).rect(x + 31, y, 5, SEWER_SLAB_H).fill(STONE_LIGHT);
  }
  for (const side of [-19, 19]) g.moveTo(x + side + 2, from).lineTo(x + side + 2, bottom);
  g.stroke({ width: 7, color: LADDER_SHADE });
  for (let y = from + 14; y < bottom - 4; y += 23) g.moveTo(x - 19, y).lineTo(x + 19, y);
  for (const side of [-19, 19]) g.moveTo(x + side, from).lineTo(x + side, bottom);
  g.stroke({ width: 5, color: LADDER });
}

/** Rows of bricks that the gap for the crocodiles takes away, and its height: just enough for them. */
const GAP_ROWS = 3;
export const GAP_H = GAP_ROWS * BRICK_H;
const GAP_SPRING = 24;
/** Width of the stones on both sides of it. */
const JAMB_W = 5;

/** The edge of the gap, up from the floor on the left and down again on the right. */
function lineRoundGap(g: Graphics, x: number, floor: number) {
  const [left, right, top] = [x + JAMB_W, x + WALL_W - JAMB_W, floor - GAP_H - 2];
  return g.lineTo(left, floor).lineTo(left, floor - GAP_SPRING).bezierCurveTo(left, top, right, top, right, floor - GAP_SPRING).lineTo(right, floor);
}

/** What is seen through the gap in a wall that he has found. Goes behind the crocodiles. */
export function drawGap(g: Graphics, { x, y, h }: Rect) {
  const floor = y + h;
  g.rect(x, floor - GAP_H, WALL_W, GAP_H).fill(HOLE);
}

/** Solid wall of red bricks, with a low gap for the crocodiles. */
export function drawWall(g: Graphics, { x, y, h }: Rect) {
  const floor = y + h;
  g.rect(x, y, WALL_W, h - GAP_H).fill(0xd8c3ae);
  lineRoundGap(g.moveTo(x, floor), x, floor).lineTo(x + WALL_W, floor).lineTo(x + WALL_W, floor - GAP_H).lineTo(x, floor - GAP_H).closePath();
  g.fill(STONE).stroke({ width: 2, color: STONE_DARK });
  for (let row = 0; row < BRICK_ROWS - GAP_ROWS; row++) {
    const top = y + row * BRICK_H;
    if (row % 2 === 0) g.rect(x + 1.5, top + 1.5, WALL_W - 3, BRICK_H - 3).fill(0xb5492f);
    else g.rect(x + 1.5, top + 1.5, WALL_W / 2 - 3, BRICK_H - 3).rect(x + WALL_W / 2 + 1.5, top + 1.5, WALL_W / 2 - 3, BRICK_H - 3).fill(0xc95a38);
  }
}

/** What he remembers of a wall. */
export function drawWallOutline(g: Graphics, { x, y, h }: Rect) {
  const floor = y + h;
  const shape = () => lineRoundGap(g.moveTo(x + 1, floor), x, floor).lineTo(x + WALL_W - 1, floor).lineTo(x + WALL_W - 1, y + 1).lineTo(x + 1, y + 1).closePath();
  shape().fill({ color: 0xd9825f, alpha: 0.16 });
  for (let row = 1; row <= BRICK_ROWS - GAP_ROWS; row++) g.moveTo(x + 3, y + row * BRICK_H).lineTo(x + WALL_W - 3, y + row * BRICK_H);
  g.stroke({ width: 1.5, color: 0xe59a78, alpha: 0.28 });
  shape().stroke({ width: 2.5, color: 0xf0a884, alpha: 0.6 });
}
