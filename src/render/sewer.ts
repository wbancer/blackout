import { Container, FillGradient, Graphics, GraphicsContext } from 'pixi.js';
import { createRng, int, range } from '../sim/rng';
import { SEWER_H, SEWER_SLAB_H, STREET_Y, TIER_H, TIERS, tierFloor, type SewerLayout } from '../sim/sewer/layout';
import { drawLadder } from './ladder';
import { BRICK_H, BRICK_ROWS, CLEAR_H, HOLE } from './masonry';
import { CABLE_LIVE, shade } from './paint';
import { drawFixture } from './sewer-fixtures';
import type { Fixture } from './tunnel-plan';

/** The tunnels are drawn in pieces of this width, so that only those in view cost anything. */
export const PIECE_W = 960;

const BRICK_W = 60;
/** Colours of the masonry in full light, from the street down to the water: the deeper, the damper. */
const MASONRY = [0x95796a, 0x8a7568, 0x7d7168, 0x6f6c68, 0x86684f];
const STONE = 0x9893b0;
export const EDGE = shade(STONE, 0.5);
const LADDER = 0xa9b6dc;

let bricks: GraphicsContext | undefined;
let slab: GraphicsContext | undefined;

/** Shadow under the ceiling and above the floor, which gives the tunnels depth. */
const depth = () =>
  new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    colorStops: [[0, 0x40], [0.2, 0x88], [0.54, 0xda], [0.73, 0xda], [1, 0x86]].map(([offset, tone]) => ({ offset: offset!, color: tone! * 0x10101 })),
  });

/** One tier high piece of brickwork in shades of grey, to be tinted. Calm: only some bricks differ from the others. */
function brickwork(): GraphicsContext {
  if (bricks) return bricks;
  const rng = createRng(1);
  bricks = new GraphicsContext().rect(0, 0, PIECE_W, CLEAR_H).fill(depth());
  for (const [color, alpha, count] of [[0x000010, 0.08, 26], [0xfff0e0, 0.09, 20], [0x000010, 0.15, 9]] as const) {
    for (let i = 0; i < count; i++) {
      const row = int(rng, 0, BRICK_ROWS - 1);
      // Never across the edge, where the next piece looks the same again.
      bricks.rect(int(rng, 0, PIECE_W / BRICK_W - 2) * BRICK_W + (row % 2) * (BRICK_W / 2), row * BRICK_H, BRICK_W, BRICK_H);
    }
    bricks.fill({ color, alpha });
  }
  for (let row = 0; row < BRICK_ROWS; row++) {
    bricks.rect(0, row * BRICK_H - 0.9, PIECE_W, 1.8);
    for (let x = (row % 2) * (BRICK_W / 2); x < PIECE_W; x += BRICK_W) bricks.rect(x - 0.9, row * BRICK_H, 1.8, BRICK_H);
  }
  return bricks.fill({ color: 0x000008, alpha: 0.38 });
}

/** Below the edge: worn stone with a groove, in which a live cable runs. */
const CABLE_IN_SLAB = 6.4;
function slabwork(): GraphicsContext {
  if (slab) return slab;
  slab = new GraphicsContext().rect(0, 0, PIECE_W, SEWER_SLAB_H).fill(STONE);
  slab.rect(0, SEWER_SLAB_H - 3.5, PIECE_W, 3.5).fill(shade(STONE, -0.45));
  slab.rect(0, CABLE_IN_SLAB - 0.8, PIECE_W, 4).fill(shade(STONE, -0.62)).rect(0, CABLE_IN_SLAB, PIECE_W, 2.2).fill(0xb4459c);
  for (let x = 60; x < PIECE_W; x += 120) slab.rect(x - 4, CABLE_IN_SLAB - 1.6, 8, 5.6);
  return slab.fill(shade(STONE, -0.3));
}

const placed = (context: GraphicsContext, y: number, tint = 0xffffff) => {
  const g = new Graphics(context);
  g.y = y;
  g.tint = tint;
  return g;
};

/** Masonry of one tier, with the slab over it, as wide as a piece. */
export function createTier(tier: number): Graphics[] {
  const top = tierFloor(tier) - CLEAR_H;
  return [placed(brickwork(), top, MASONRY[tier]), placed(slabwork(), top - SEWER_SLAB_H)];
}

/** One piece of the tunnels in level coordinates. */
export interface Tunnel {
  /** Masonry. */
  back: Container;
  /** What stands or hangs in front of it, which may reach into the next piece. */
  fixtures: Graphics;
  /** The edges on which one stands, and the ladders: they stand out more. */
  solid: Graphics;
  /** What gives a halo. */
  shine: Graphics;
}

export function createTunnel(piece: number, { width, terrain: { ladders } }: SewerLayout, plan: readonly Fixture[]): Tunnel {
  const left = piece * PIECE_W;
  const isHere = ({ x }: { x: number }) => x >= left && x < left + PIECE_W;
  const [back, fixtures, solid, shine] = [new Container(), new Graphics(), new Graphics(), new Graphics()];
  back.x = left;
  // The lowest one goes on below the water.
  back.addChild(placed(brickwork(), tierFloor(TIERS), MASONRY[TIERS]));
  for (let tier = 0; tier <= TIERS; tier++) {
    back.addChild(...createTier(tier));
    shine.rect(left, tierFloor(tier) - TIER_H + CABLE_IN_SLAB, PIECE_W, 3);
  }
  shine.fill({ color: CABLE_LIVE, alpha: 0.34 });
  for (const fixture of plan) if (isHere(fixture)) drawFixture(fixtures, fixture);
  const ends = [...(piece === 0 ? [-120] : []), ...(left + PIECE_W >= width ? [width] : [])];
  for (const x of ends) drawEnd(fixtures, x);

  // Floors begin and end at the openings for the ladders.
  for (let tier = 0; tier < TIERS; tier++) {
    const y = tierFloor(tier);
    const open = ladders.filter((l) => isHere(l) && l.top <= y && l.bottom > y).map((l) => l.x).sort((a, b) => a - b);
    let from = left;
    for (const x of open) {
      solid.rect(x - 32, y, 64, SEWER_SLAB_H).fill(HOLE).rect(x - 36, y, 5, SEWER_SLAB_H).rect(x + 31, y, 5, SEWER_SLAB_H).fill(shade(STONE, 0.15));
      solid.rect(from, y, x - 31 - from, 3.2).fill(EDGE);
      from = x + 31;
    }
    solid.rect(from, y, left + PIECE_W - from, 3.2).fill(EDGE);
  }
  // Those to the street go on up to their hatch.
  for (const l of ladders) if (isHere(l)) drawLadder(solid, { ...l, top: l.top < tierFloor(0) ? STREET_Y + SEWER_SLAB_H : l.top }, LADDER, shade(LADDER, 0.6));
  return { back, fixtures, solid, shine };
}

/** Solid masonry past the end of the sewer. */
function drawEnd(g: Graphics, x: number) {
  const rng = createRng(5);
  g.rect(x, STREET_Y, 120, SEWER_H - STREET_Y).fill(0x3a3546);
  for (let y = STREET_Y, row = 0; y < SEWER_H; y += 34, row++) {
    for (let bx = x - (row % 2) * 40; bx < x + 120; bx += 80) {
      const from = Math.max(x, bx);
      g.rect(from + 2, y + 2, Math.min(x + 120, bx + 80) - from - 4, 30).fill(shade(0x6f6880, range(rng, -0.18, 0.05)));
    }
  }
}
