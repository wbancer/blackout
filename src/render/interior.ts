import type { FillGradient, Graphics } from 'pixi.js';
import { WALL_ART, type Pattern, type WallArt } from './house-look';
import { shade, verticalFade } from './paint';

/** The inside of a room. */
export interface Inside {
  left: number;
  right: number;
  top: number;
  floor: number;
}

const WOOD = 0x8a5a34;
const CREAM = 0xe9dfc8;
/** Of the boards, as far as they are seen. */
const FLOOR_H = 13;
const SKIRTING_H = 9;

let corner: FillGradient | undefined;
let nightSky: FillGradient | undefined;

/** Each pattern in two tones of the colour of the room, quiet enough to stay behind everything. */
const PAPER: Record<Pattern, (g: Graphics, inside: Inside, color: number) => void> = {
  stripes(g, { left, right, top, floor }, color) {
    for (let x = left + 12; x < right - 6; x += 46) {
      g.rect(x, top, Math.min(22, right - x), floor - top).fill(shade(color, 0.09));
      g.rect(x + 9, top, 3, floor - top).fill(shade(color, -0.1));
    }
  },
  dots(g, { left, right, top, floor }, color) {
    for (let row = 0, y = top + 16; y < floor - 20; y += 21, row++) {
      for (let x = left + 14 + (row % 2) * 17; x < right - 6; x += 34) g.circle(x, y, 3.6);
    }
    g.fill(shade(color, 0.2));
  },
  panels(g, { left, right, floor }, color) {
    const up = floor - 74;
    g.rect(left, up, right - left, 74).fill(shade(color, -0.2));
    const count = Math.round((right - left) / 86);
    const w = (right - left) / count;
    for (let i = 0; i < count; i++) {
      const x = left + i * w + 9;
      g.rect(x, up + 13, w - 18, 34).fill(shade(color, -0.32));
      g.rect(x + 2, up + 15, w - 18, 32).fill(shade(color, -0.12));
    }
    g.rect(left, up - 3, right - left, 6).fill(shade(color, 0.22));
  },
  tiles(g, { left, right, top, floor }, color) {
    for (let y = top + 24; y < floor; y += 24) g.moveTo(left, y).lineTo(right, y);
    for (let x = left + 24; x < right; x += 32) g.moveTo(x, top).lineTo(x, floor);
    g.stroke({ width: 2, color: shade(color, -0.16) });
    for (let y = top + 24, row = 0; y < floor; y += 24, row++) {
      for (let x = left + 24 + ((row * 3) % 5) * 32; x < right - 32; x += 160) g.rect(x + 1, y + 1, 30, Math.min(22, floor - y));
    }
    g.fill(shade(color, 0.12));
  },
  diamonds(g, { left, right, top, floor }, color) {
    const [w, h] = [38, 46];
    for (let y = top + h / 2 + 4; y < floor; y += h) {
      for (let x = left + w / 2 + 3; x < right - w / 2; x += w) {
        const low = Math.min(y, floor);
        g.poly([x, y - h / 2, x + w / 2, low, x, Math.min(y + h / 2, floor), x - w / 2, low]);
      }
    }
    g.stroke({ width: 1.8, color: shade(color, 0.16) });
    for (let y = top + h / 2 + 4; y < floor - 4; y += h) for (let x = left + w / 2 + 3; x < right - w / 2; x += w) g.circle(x, y, 2.6);
    g.fill(shade(color, -0.2));
  },
};

/** Walls, skirting boards and floor. */
export function drawWalls(g: Graphics, inside: Inside, color: number, pattern: Pattern): void {
  const { left, right, top, floor } = inside;
  const w = right - left;
  // Lamplight takes away some of the blue: a cooler and calmer paper keeps its colour in it.
  const paper = shade(color, -0.06);
  g.rect(left, top, w, floor - top).fill(paper);
  PAPER[pattern](g, inside, paper);
  g.rect(left, top, w, 7).fill(shade(paper, 0.28)).rect(left, top + 7, w, 2).fill(shade(paper, -0.35));
  corner ??= verticalFade(0x0a0812, 0.42, 0x0a0812, 0);
  g.rect(left, top, w, 46).fill(corner);
  for (const x of [left, right - 7]) g.rect(x, top, 7, floor - top);
  g.fill({ color: 0x0a0812, alpha: 0.16 });

  const boards = floor - FLOOR_H;
  g.rect(left, boards - SKIRTING_H, w, SKIRTING_H).fill(shade(paper, -0.42)).rect(left, boards - SKIRTING_H, w, 2).fill(shade(paper, 0.1));
  g.rect(left, boards, w, FLOOR_H).fill(WOOD);
  g.rect(left, boards, w, 3).fill(shade(WOOD, -0.35));
  g.rect(left, floor - 3, w, 3).fill(shade(WOOD, 0.25));
  for (let x = left + 40; x < right; x += 64) g.moveTo(x, boards + 2).lineTo(x + (x - (left + right) / 2) * 0.03, floor - 3);
  g.stroke({ width: 1.6, color: shade(WOOD, -0.4) });
}

/** Draws something that hangs on the wall. */
export function drawWallArt(g: Graphics, { kind, x, up }: WallArt, floor: number, color: number): void {
  const { w, h } = WALL_ART[kind];
  const [left, bottom] = [x - w / 2, floor - up];
  const top = bottom - h;
  // Small differences between things of one kind.
  const which = Math.round(x) % 3;
  if (kind === 'picture' || kind === 'clock') g.roundRect(left + 4, top + 5, w, h, kind === 'clock' ? h / 2 : 3).fill({ color: 0x0a0812, alpha: 0.22 });
  switch (kind) {
    case 'window': {
      const curtain = shade(color, 0.42);
      g.rect(left + 6, top + 4, w - 12, h - 8).fill(CREAM);
      const pane = { x: left + 11, y: top + 9, w: w - 22, h: h - 18 };
      nightSky ??= verticalFade(0x10163a, 1, 0x4a3d78, 1);
      g.rect(pane.x, pane.y, pane.w, pane.h).fill(nightSky);
      for (const [sx, sy] of [[12, 10], [31, 17], [52, 8], [63, 22]] as const) g.circle(pane.x + sx, pane.y + sy, 1.2);
      g.fill(0xdfe6ff);
      [22, 34, 18, 28, 14].forEach((height, i) => g.rect(pane.x + i * 15, pane.y + pane.h - height - which * 3, 14, height + which * 3));
      g.fill(0x0c1130);
      for (const [wx, wy] of [[20, 12], [25, 22], [48, 9], [50, 17]] as const) g.rect(pane.x + wx, pane.y + pane.h - wy, 3, 4);
      g.fill(0xd9a441);
      g.rect(x - 2, pane.y, 4, pane.h).rect(pane.x, top + h * 0.42, pane.w, 4).fill(CREAM);
      g.rect(left, bottom - 6, w, 6).fill(shade(CREAM, -0.12)).rect(left, bottom - 6, w, 1.8).fill(0xfff8e8);
      for (const side of [-1, 1]) {
        const edge = x + side * (w / 2);
        g.moveTo(edge, top).lineTo(edge - side * 25, top).quadraticCurveTo(edge - side * 22, top + h * 0.5, edge - side * 9, bottom - 8).lineTo(edge + side * 2, bottom - 8).closePath().fill(curtain);
        g.moveTo(edge - side * 8, top + 4).quadraticCurveTo(edge - side * 8, top + h * 0.5, edge - side * 3, bottom - 10);
        g.moveTo(edge - side * 17, top + 4).quadraticCurveTo(edge - side * 14, top + h * 0.45, edge - side * 6, bottom - 14);
        g.stroke({ width: 1.8, color: shade(curtain, -0.25) });
      }
      g.roundRect(left - 6, top - 3, w + 12, 5, 2.5).fill(shade(WOOD, -0.2));
      return;
    }
    case 'picture': {
      g.rect(left, top, w, h).fill(0xa97a3c).rect(left, top, w, 2).rect(left, top, 2, h).fill(0xe0b468);
      const [px, py, pw, ph] = [left + 6, top + 6, w - 12, h - 12];
      const [sky, land, sun] = ([[0x9cc9d9, 0x5d8a4e, 0xf4e6a8], [0xe9b98a, 0x7a4d5e, 0xe87a50], [0xb9b4dc, 0x476a86, 0xf6f1e2]] as const)[which]!;
      g.rect(px, py, pw, ph).fill(sky).circle(px + pw * 0.68, py + ph * 0.34, 5).fill(sun);
      g.poly([px, py + ph, px, py + ph * 0.7, px + pw * 0.3, py + ph * 0.42, px + pw * 0.55, py + ph * 0.72, px + pw * 0.8, py + ph * 0.55, px + pw, py + ph * 0.75, px + pw, py + ph]).fill(land);
      return;
    }
    case 'clock': {
      const y = top + h / 2;
      g.circle(x, y, 20).fill(shade(WOOD, -0.25)).circle(x, y, 16.5).fill(CREAM);
      for (let i = 0; i < 12; i++) {
        const [sin, cos] = [Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6)];
        g.moveTo(x + 12.5 * sin, y - 12.5 * cos).lineTo(x + 15 * sin, y - 15 * cos);
      }
      g.moveTo(x, y).lineTo(x + 3 + 3 * which, y - 7).moveTo(x, y).lineTo(x - 4 - 4 * which, y - 9 + 5 * which);
      g.stroke({ width: 1.8, color: 0x33303c, cap: 'round' });
      return;
    }
    case 'shelf': {
      const board = bottom - 6;
      g.rect(left + 4, board + 6, w, 7).fill({ color: 0x0a0812, alpha: 0.22 });
      g.rect(left, board, w, 6).fill(WOOD).rect(left, board, w, 1.8).fill(shade(WOOD, 0.35));
      for (const dx of [12, w - 16]) g.poly([left + dx, board + 6, left + dx + 5, board + 6, left + dx, board + 14]).fill(shade(WOOD, -0.3));
      const books = [0xb5524a, 0xd9b25a, 0x4f7f9c, 0x6a8f56, 0xc98a5a, 0x7a5a96];
      let at = left + 6;
      for (let i = 0; i < 6; i++) {
        const [bw, bh] = [6 + ((i * 5 + which) % 4), 19 + ((i * 7 + which * 3) % 8)];
        g.rect(at, board - bh, bw, bh).fill(books[(i + which) % books.length]!).rect(at, board - bh + 4, bw, 1.6).fill({ color: 0xfff3d8, alpha: 0.6 });
        at += bw + 0.8;
      }
      g.roundRect(left + w - 24, board - 14, 14, 14, 4).fill(0xc9744a).circle(left + w - 17, board - 19, 7).circle(left + w - 22, board - 16, 5).circle(left + w - 12, board - 16, 5).fill(0x5a9a50);
    }
  }
}
