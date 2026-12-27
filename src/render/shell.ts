import type { FillGradient, Graphics } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { CORRIDOR_H, corridorFloor, HOUSE_LEFT, HOUSE_RIGHT, MAINS_X, ROOM_BLOCK_H, ROOMS_LEFT, ROOMS_RIGHT, SLAB_H, type HouseLayout } from '../sim/house/layout';
import { createRng, range } from '../sim/rng';
import type { HouseLook, WallDetail } from './house-look';
import { CABLE_LIVE, shade, verticalFade } from './paint';

// All in full light: the night comes from the light map.

const PLASTER = 0x7c8498;
/** The lower part of the corridor walls, painted to stand up to boots and luggage. */
const DADO = 0x646c82;
const DADO_H = 60;
const SKIRTING_H = 9;
const CONCRETE = 0xb2b9c8;
const MORTAR = 0x5d5862;
const BRICKS = [0x87655f, 0x927068, 0x7c5f5d, 0x8d6b66];
const PIPE = 0x6c768a;
const EARTH = 0x24222b;
const LADDER = 0x4fc06a;
const LADDER_SHADE = 0x2c7f49;

/** Underside of the roof. */
export const ROOF_Y = corridorFloor(0) - CORRIDOR_H;

let underSlab: FillGradient | undefined;

/** Walls, roof and slabs, without the insides of the rooms: nothing is drawn twice where it covers much. */
export function drawShell(g: Graphics, layout: HouseLayout, { corridors }: Pick<HouseLook, 'corridors'>): void {
  const { rows, rooms, terrain } = layout;
  const width = HOUSE_RIGHT - HOUSE_LEFT;
  corridors.forEach((details, c) => {
    const floor = corridorFloor(c);
    drawCorridorWall(g, floor);
    for (const detail of details) drawDetail(g, detail, floor);
  });
  for (let c = 0; c < rows; c++) drawShaft(g, layout, corridorFloor(c) + SLAB_H);

  // The shadow that each ceiling throws on the wall.
  underSlab ??= verticalFade(0x0a0c18, 0.5, 0x0a0c18, 0);
  for (let c = 0; c <= rows; c++) g.rect(HOUSE_LEFT, corridorFloor(c) - CORRIDOR_H, width, 44).fill(underSlab);

  // Roof.
  drawSlab(g, HOUSE_LEFT, ROOF_Y - SLAB_H, width);
  g.rect(HOUSE_LEFT - 6, ROOF_Y - SLAB_H - 5, width + 12, 8).fill(shade(CONCRETE, -0.12)).rect(HOUSE_LEFT - 6, ROOF_Y - SLAB_H - 5, width + 12, 2.5).fill(shade(CONCRETE, 0.45));
  for (const { x, y, w, h } of rooms) {
    g.rect(x, y + SLAB_H, SLAB_H, h - 2 * SLAB_H).rect(x + w - SLAB_H, y + SLAB_H, SLAB_H, h - 2 * SLAB_H).fill(CONCRETE);
    g.rect(x + w - 4, y + SLAB_H, 4, h - SLAB_H).rect(x + SLAB_H - 4, y + SLAB_H, 4, h - 2 * SLAB_H).fill(shade(CONCRETE, -0.28));
    g.rect(x, y + SLAB_H, 3, h - SLAB_H).fill(shade(CONCRETE, 0.22));
    drawSlab(g, x, y, w);
    drawSlab(g, x, y + h - SLAB_H, w);
  }
  for (const { x1, x2, y } of terrain.platforms) drawSlab(g, x1, y, x2 - x1);
}

/** A slab with joints and a dark lower edge. */
function drawSlab(g: Graphics, x: number, y: number, w: number) {
  g.rect(x, y, w, SLAB_H).fill(CONCRETE);
  for (let at = Math.ceil(x / 130) * 130; at < x + w; at += 130) g.rect(at, y + 4, 1.8, SLAB_H - 8);
  g.fill(shade(CONCRETE, -0.2));
  g.rect(x, y + SLAB_H - 5, w, 5).fill(shade(CONCRETE, -0.38));
}

/** The edges on which he and all others stand: they catch what light there is. */
export function drawEdges(g: Graphics, { rooms, terrain }: HouseLayout): void {
  for (const { x, y, w } of rooms) g.rect(x, y, w, 3.5);
  for (const { x1, x2, y } of terrain.platforms) g.rect(x1, y, x2 - x1, 3.5);
  g.fill(shade(CONCRETE, 0.3));
}

function drawCorridorWall(g: Graphics, floor: number) {
  const [left, w] = [HOUSE_LEFT, HOUSE_RIGHT - HOUSE_LEFT];
  g.rect(left, floor - CORRIDOR_H, w, CORRIDOR_H - DADO_H).fill(PLASTER);
  // It has been put on in fields, no two of quite the same grey.
  for (let x = left + 90, i = 0; x < HOUSE_RIGHT - 120; x += 240, i++) g.rect(x, floor - CORRIDOR_H, 120 + ((i * 37) % 50), CORRIDOR_H - DADO_H);
  g.fill(shade(PLASTER, 0.05));
  g.rect(left, floor - DADO_H, w, DADO_H).fill(DADO);
  g.rect(left, floor - DADO_H - 3, w, 3).fill(shade(DADO, -0.3)).rect(left, floor - DADO_H - 5, w, 2).fill(shade(PLASTER, 0.25));
  g.rect(left, floor - SKIRTING_H, w, SKIRTING_H).fill(shade(DADO, -0.42)).rect(left, floor - SKIRTING_H, w, 2).fill(shade(DADO, -0.05));
}

/** Beside and between the rooms: plaster, the cut through the outer walls, and in the gap the pipes of the house. */
function drawShaft(g: Graphics, { columns, rooms }: HouseLayout, top: number) {
  const h = ROOM_BLOCK_H - SLAB_H;
  // It lies deeper, and so it is darker.
  const deep = shade(PLASTER, -0.18);
  for (const [x1, x2] of [[HOUSE_LEFT, ROOMS_LEFT], [ROOMS_RIGHT, HOUSE_RIGHT]] as const) g.rect(x1, top, x2 - x1, h);
  g.fill(deep);
  for (const [x, light] of [[HOUSE_LEFT, 0.25], [HOUSE_RIGHT - 9, -0.05]] as const) {
    g.rect(x, top, 9, h).fill(MORTAR);
    for (let y = top + 1, i = 0; y < top + h - 4; y += 11, i++) g.rect(x + 1, y, 7, 9.5).fill(shade(BRICKS[i % BRICKS.length]!, light));
  }
  if (columns === 1) return;
  const [from, to] = [rooms[0]!.x + rooms[0]!.w, rooms[1]!.x];
  g.rect(from, top - SLAB_H, to - from, h + SLAB_H).fill(deep);
  for (const [x, w, color] of [[(from + to) / 2 - 15, 18, PIPE], [(from + to) / 2 + 16, 10, 0x7d6a62]] as const) {
    g.rect(x - w / 2, top - SLAB_H, w, h + SLAB_H).fill(color);
    g.rect(x - w / 2 + 2, top - SLAB_H, w * 0.22, h + SLAB_H).fill(shade(color, 0.35)).rect(x + w / 2 - w * 0.3, top - SLAB_H, w * 0.3, h + SLAB_H).fill(shade(color, -0.35));
    for (const y of [top + 24, top + h - 40]) g.rect(x - w / 2 - 3, y, w + 6, 8).fill(shade(color, -0.2)).rect(x - w / 2 - 3, y, w + 6, 2).fill(shade(color, 0.3));
    for (const y of [top - SLAB_H, top + h - 6]) g.rect(x - w / 2 - 2, y, w + 4, 6).fill(shade(color, -0.45));
  }
}

function drawDetail(g: Graphics, { kind, x, w, up, h, seed }: WallDetail, floor: number) {
  const [left, top, bottom] = [x - w / 2, floor - up - h, floor - up];
  const rng = createRng(seed);
  switch (kind) {
    case 'bricks': {
      // Where the plaster has come off, brick by brick.
      const rows = Math.floor(h / 11);
      const spans = Array.from({ length: rows }, (_, row) => {
        const off = Math.abs(row - (rows - 1) / 2) * 0.09 * w;
        return [left + off + range(rng, 0, 0.12 * w), left + w - off - range(rng, 0, 0.12 * w)] as const;
      });
      spans.forEach(([from, to], row) => g.rect(from - 3, top + row * 11 - 2, to - from + 6, 15));
      g.fill(shade(PLASTER, 0.24));
      spans.forEach(([from, to], row) => g.rect(from, top + row * 11, to - from, 11.5));
      g.fill(MORTAR);
      spans.forEach(([from, to], row) => {
        for (let bx = left - (row % 2) * 13; bx < to; bx += 26) {
          const [a, b] = [Math.max(from, bx + 1), Math.min(to, bx + 25)];
          if (b - a > 3) g.rect(a, top + row * 11 + 1, b - a, 9).fill(BRICKS[Math.floor(range(rng, 0, BRICKS.length))]!);
        }
      });
      return;
    }
    case 'vent':
      g.roundRect(left, top, w, h, 3).fill(shade(PIPE, 0.1)).rect(left + 2, top, w - 4, 2).fill(shade(PIPE, 0.45));
      g.rect(left + 5, top + 5, w - 10, h - 10).fill(0x2c303d);
      for (let y = top + 8; y < bottom - 7; y += 6) g.rect(left + 6, y, w - 12, 2.6);
      g.fill(shade(PIPE, -0.05));
      return;
    case 'box':
      g.rect(x - 2.5, floor - CORRIDOR_H, 5, top - floor + CORRIDOR_H).fill(shade(PIPE, -0.2));
      g.roundRect(left + 2, top + 3, w, h, 3).fill({ color: 0x0a0c18, alpha: 0.3 });
      g.roundRect(left, top, w, h, 3).fill(shade(PIPE, 0.18)).rect(left + 2, top, w - 4, 2.2).fill(shade(PIPE, 0.5));
      g.rect(left + w - 4, top + 3, 3, h - 5).fill(shade(PIPE, -0.15));
      g.roundRect(left + 5, top + 7, w - 12, h - 14, 2).stroke({ width: 1.8, color: shade(PIPE, -0.35) });
      g.circle(left + w - 11, top + h / 2, 2.4).fill(shade(PIPE, -0.5));
      return;
    case 'pipe': {
      // Out of the ceiling, along under it, and back into it.
      const y = bottom - 7;
      const trace = () => g.moveTo(left + 7, top).lineTo(left + 7, y).lineTo(left + w - 7, y).lineTo(left + w - 7, top);
      for (const [width, color] of [[14, shade(PIPE, -0.35)], [10, PIPE]] as const) {
        trace();
        g.stroke({ width, color, join: 'round' });
      }
      g.moveTo(left + 12, y - 3).lineTo(left + w - 12, y - 3).stroke({ width: 2.2, color: shade(PIPE, 0.4) });
      for (const at of [left + 7, left + w - 7]) g.rect(at - 9, top, 18, 5).fill(shade(PIPE, -0.45));
      for (let at = left + 34; at < left + w - 24; at += 70) g.rect(at, top, 6, y - top + 8).fill(shade(PIPE, -0.25));
      return;
    }
    case 'crack': {
      // From the upper left to the lower right, or the other way round, with a twig.
      const dir = seed % 2 ? 1 : -1;
      const points = [0, 0.16, 0.3, 0.52, 0.7, 1].map((t) => [x + dir * (t - 0.5) * w * range(rng, 0.75, 1), top + t * h + range(rng, -4, 4)] as const);
      g.poly(points.flat(), false).moveTo(...points[2]!).lineTo(points[2]![0] - dir * 9, points[2]![1] + 13).lineTo(points[2]![0] - dir * 7, points[2]![1] + 21);
      g.stroke({ width: 1.6, color: shade(PLASTER, -0.4), alpha: 0.7, join: 'round' });
    }
  }
}

/** Earth and pavement all along the street, as they look by night. */
export function drawGround(g: Graphics, { rows, height }: HouseLayout): void {
  const ground = corridorFloor(rows);
  const rng = createRng(rows);
  g.rect(0, ground, WORLD_W, height - ground).fill(EARTH);
  g.rect(0, ground + 58, WORLD_W, height - ground - 58).fill(shade(EARTH, -0.25));
  for (let i = 0; i < 46; i++) {
    const [x, y, r] = [range(rng, 0, WORLD_W), ground + range(rng, 30, 112), range(rng, 3, 9)];
    // The words at the hatch stay legible.
    if (Math.abs(x - WORLD_W / 2) > 260) g.ellipse(x, y, r * 1.5, r);
  }
  g.fill(shade(EARTH, 0.09));
  g.rect(0, ground, WORLD_W, 14).fill(0x4d5468).rect(0, ground, WORLD_W, 3.5).fill(0x8c95ae).rect(0, ground + 14, WORLD_W, 5).fill(0x15131b);
  for (let x = 48; x < WORLD_W; x += 96) g.rect(x, ground + 3.5, 2, 10.5);
  g.fill(0x363c4d);
}

/** Free-standing, so that they can be seen from afar: green as ever. */
export function drawLadders(g: Graphics, { terrain }: HouseLayout): void {
  for (const { x, top, bottom } of terrain.ladders) {
    g.rect(x - 30, bottom - 6, 60, 6).fill(0x5b6378).rect(x - 30, bottom - 6, 60, 2).fill(0x9aa4bd);
    for (let y = top + 12; y < bottom - 6; y += 24) {
      g.rect(x - 18, y - 3, 36, 6).fill(LADDER).rect(x - 18, y + 1, 36, 2).fill(LADDER_SHADE);
    }
    for (const side of [-18, 18]) {
      g.roundRect(x + side - 3.5, top - 8, 7, bottom - top + 4, 3).fill(LADDER);
      g.rect(x + side + 1.2, top - 6, 2.3, bottom - top).fill(LADDER_SHADE).rect(x + side - 2.6, top - 6, 1.6, bottom - top).fill(0x9af0ae);
    }
  }
}

/** The live mains on both sides, held by clamps. */
export function drawMains(g: Graphics, { rows }: HouseLayout): void {
  const bottom = corridorFloor(rows);
  for (const { width, color } of [
    { width: 15, color: 0x3a1a3c },
    { width: 9, color: 0xd646bb },
    { width: 3, color: 0xffc4f3 },
  ]) {
    traceMains(g, bottom);
    g.stroke({ width, color });
  }
  for (const x of MAINS_X) {
    for (let y = ROOF_Y + 36; y < bottom; y += 100) g.roundRect(x - 11, y, 22, 9, 2).fill(0x4b5162).rect(x - 10, y + 1, 20, 2).fill(0x8a93a8);
  }
}

export function traceMains(g: Graphics, bottom: number): void {
  for (const x of MAINS_X) g.moveTo(x, ROOF_Y).lineTo(x, bottom);
}

export const MAINS_HALO = { width: 14, color: CABLE_LIVE, alpha: 0.5 };
