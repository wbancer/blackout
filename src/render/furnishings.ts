import type { Graphics } from 'pixi.js';
import type { FurnishingKind } from '../sim/house/def';
import { drawGlow } from './paint';

const SILHOUETTE = 0x272b38;
const WOOD = 0x7a4a26;
const DARK = 0x23262f;
const WHITE = 0xe8e6df;

/** 'dark': a faint silhouette; 'lit': visible; 'on': visible and running. */
export type Look = 'dark' | 'lit' | 'on';

/** Draws relative to the middle of a furnishing's bottom edge: dx to the right, `up` above the floor. */
interface Pen {
  /** Centred at dx, with its bottom at `up`. */
  box(dx: number, up: number, w: number, h: number, color: number, radius?: number): void;
  disc(dx: number, up: number, radius: number, color: number): void;
  line(points: [dx: number, up: number][], width: number, color: number): void;
  glow(dx: number, up: number, radius: number, color: number): void;
}

const DRAW: Record<FurnishingKind, (pen: Pen, on: boolean) => void> = {
  tv({ box, line, glow }, on) {
    box(-30, 0, 8, 22, WOOD);
    box(30, 0, 8, 22, WOOD);
    if (on) glow(-8, 58, 105, 0x8fe3ff);
    box(0, 18, 106, 78, 0x9a5a2c, 10);
    box(-10, 27, 72, 60, on ? 0xb9f1ff : DARK, 10);
    if (on) {
      box(-10, 34, 56, 9, 0x4fae6a);
      box(-18, 43, 12, 24, 0xe0533d, 4);
      box(6, 43, 12, 18, 0x3458c8, 4);
    }
    box(40, 68, 10, 10, on ? 0xffd75e : 0xc9b48a, 5);
    box(40, 50, 10, 10, 0xc9b48a, 5);
    line([[-22, 124], [0, 96], [22, 124]], 3, 0xb8bcc4);
  },
  fridge({ box, glow }, on) {
    box(0, 0, 84, 128, WHITE, 8);
    box(0, 82, 84, 4, 0x9fa3a8);
    box(-32, 92, 5, 22, 0x7d8288);
    box(-32, 44, 5, 28, 0x7d8288);
    if (!on) return;
    // The freezer door stands open and the light is on.
    glow(4, 106, 85, 0xcdf3ff);
    box(4, 90, 66, 32, 0xe6fbff, 3);
    box(-10, 92, 14, 18, 0xe0533d, 3);
    box(10, 92, 18, 12, 0x5cb85c, 3);
    box(26, 70, 8, 6, 0x3ddc71, 3);
  },
  coffee({ box, line, glow }, on) {
    box(0, 0, 106, 54, WOOD, 3);
    box(0, 52, 110, 7, 0xd9c7a3, 2);
    box(-26, 24, 34, 4, DARK);
    box(26, 24, 34, 4, DARK);
    if (on) glow(4, 84, 70, 0xff9a4a);
    box(-14, 59, 18, 56, 0x3f8f4e, 3);
    box(2, 100, 50, 15, 0x3f8f4e, 4);
    box(4, 59, 48, 6, 0x3f8f4e, 2);
    box(9, 65, 24, 24, on ? 0x6b3416 : 0xb9c4c9, 5);
    box(18, 105, 6, 6, on ? 0xff4530 : DARK, 3);
    if (!on) return;
    for (const dx of [2, 14]) line([[dx, 119], [dx - 4, 126], [dx + 4, 134], [dx, 142]], 3, 0xf4efe6);
  },
  stereo({ box, disc, glow }, on) {
    for (const dx of [-72, 72]) {
      if (on) glow(dx, 40, 65, 0xffc24a);
      box(dx, 0, 48, 88, 0x4a7d3b, 4);
      disc(dx, 28, 17, on ? 0xffd27a : DARK);
      disc(dx, 28, 6, 0x5a5f69);
      disc(dx, 64, 9, on ? 0xffd27a : DARK);
    }
    box(0, 0, 88, 30, WOOD, 2);
    box(0, 30, 84, 36, 0x3a3e49, 4);
    [10, 20, 14, 24, 8, 17].forEach((h, i) => {
      box(-30 + i * 10, 36, 7, on ? h : 4, on ? 0x6bf08a : 0x596070);
    });
    box(32, 44, 10, 10, on ? 0xff6a4a : 0x596070, 5);
  },
  computer({ box, glow }, on) {
    box(-62, 0, 8, 50, WOOD);
    box(62, 0, 8, 50, WOOD);
    box(0, 48, 150, 8, 0xa0683a, 2);
    if (on) glow(-20, 92, 95, 0x5dff9a);
    box(-20, 56, 26, 8, 0xb9b39f);
    box(-20, 62, 74, 58, 0xd8d2bd, 6);
    box(-20, 69, 60, 44, on ? 0x0c3a22 : DARK, 5);
    if (on) [38, 24, 44, 16].forEach((w, i) => box(-44 + w / 2, 101 - i * 9, w, 4, 0x6dffa4));
    box(46, 56, 36, 22, 0xd8d2bd, 3);
    box(46, 64, 24, 4, DARK);
    box(58, 70, 5, 4, on ? 0xff4530 : DARK);
  },
  washer({ box, disc, glow }, on) {
    box(0, 0, 96, 104, WHITE, 6);
    box(0, 82, 96, 3, 0xa8acb2);
    box(-28, 88, 26, 9, 0xa8acb2, 2);
    box(24, 88, 9, 9, on ? 0x3ddc71 : 0x7d8288, 4);
    if (on) glow(0, 42, 80, 0x7cc8ff);
    disc(0, 42, 31, 0x8b9097);
    disc(0, 42, 24, on ? 0x59b4f5 : DARK);
    if (!on) return;
    disc(-7, 36, 9, 0xffffff);
    disc(9, 46, 6, 0xff8a5c);
  },
  sofa({ box }) {
    box(-90, 0, 12, 10, DARK);
    box(90, 0, 12, 10, DARK);
    box(0, 30, 210, 56, 0x3f7a58, 14);
    box(-50, 26, 96, 24, 0x57a077, 8);
    box(50, 26, 96, 24, 0x57a077, 8);
    box(0, 8, 226, 24, 0x3f7a58, 6);
    box(-107, 8, 26, 58, 0x4b8f68, 10);
    box(107, 8, 26, 58, 0x4b8f68, 10);
  },
  table({ box }) {
    for (const side of [-1, 1]) {
      box(side * 86, 0, 6, 44, 0x4f7f3a);
      box(side * 104, 0, 6, 92, 0x4f7f3a, 2);
      box(side * 95, 40, 28, 7, 0x6aa24e, 2);
    }
    box(0, 0, 54, 8, WHITE, 3);
    box(0, 6, 12, 54, WHITE);
    box(0, 58, 146, 9, 0x6aa24e, 4);
    box(0, 67, 40, 10, 0xd8d2bd, 4);
    box(-8, 74, 13, 13, 0xe0533d, 6);
    box(7, 74, 13, 13, 0xffc24a, 6);
  },
  bed({ box }) {
    box(-124, 0, 10, 88, WOOD, 3);
    box(124, 0, 10, 54, WOOD, 3);
    box(0, 12, 240, 16, WOOD);
    box(0, 28, 238, 22, WHITE, 5);
    box(-88, 48, 54, 18, 0xffffff, 8);
    box(28, 26, 184, 32, 0xc9573f, 8);
    box(-58, 26, 12, 32, 0xf0c24f, 2);
  },
  plant({ box, line }) {
    for (const [dx, up] of [[-20, 74], [20, 78], [0, 96], [-26, 52], [25, 54]] as const) {
      line([[0, 30], [dx * 0.4, up - 12], [dx, up]], 7, 0x57a04e);
    }
    box(0, 0, 36, 32, 0xb9643c, 4);
  },
};

/** Draws a furnishing standing at (x, floor). */
export function drawFurnishing(g: Graphics, kind: FurnishingKind, x: number, floor: number, look: Look): void {
  const dark = look === 'dark';
  const ink = (color: number) => (dark ? SILHOUETTE : color);
  const pen: Pen = {
    box: (dx, up, w, h, color, radius = 0) =>
      g.roundRect(x + dx - w / 2, floor - up - h, w, h, radius).fill(ink(color)),
    disc: (dx, up, radius, color) => g.circle(x + dx, floor - up, radius).fill(ink(color)),
    line: (points, width, color) =>
      g
        .poly(points.flatMap(([dx, up]) => [x + dx, floor - up]), false)
        .stroke({ width, color: ink(color), cap: 'round', join: 'round' }),
    glow: (dx, up, radius, color) => drawGlow(g, x + dx, floor - up, radius, color),
  };
  DRAW[kind](pen, look === 'on');
}
