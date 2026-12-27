import type { Graphics } from 'pixi.js';
import type { ApplianceKind, FurnishingKind } from '../sim/house/def';
import { shade } from './paint';

const WOOD = 0x8a5530;
const DARK = 0x23262f;
const WHITE = 0xe8e6df;
const STEEL = 0xa9b0bd;

/** Draws relative to the middle of a furnishing's bottom edge: dx to the right, `up` above the floor. */
interface Pen {
  /** Centred at dx, with its bottom at `up`. Large ones are shaded: the light comes from above, on the left. */
  box(dx: number, up: number, w: number, h: number, color: number, radius?: number): void;
  disc(dx: number, up: number, radius: number, color: number, alpha?: number): void;
  line(points: [dx: number, up: number][], width: number, color: number, alpha?: number): void;
}

function createPen(g: Graphics, x: number, floor: number): Pen {
  return {
    box(dx, up, w, h, color, radius = 0) {
      const [left, top] = [x + dx - w / 2, floor - up - h];
      if (w < 14 || h < 8) {
        g.roundRect(left, top, w, h, radius).fill(color);
        return;
      }
      const dark = Math.min(5, w * 0.1);
      const under = Math.min(4, h * 0.15);
      g.roundRect(left, top, w, h, radius).fill(shade(color, -0.3));
      g.roundRect(left, top, w - dark, h - under, radius).fill(color);
      const inset = Math.max(1.5, radius * 0.7);
      g.roundRect(left + inset, top + 1, w - dark - 2 * inset, 2.4, 1.2).fill(shade(color, 0.4));
    },
    disc: (dx, up, radius, color, alpha = 1) => void g.circle(x + dx, floor - up, radius).fill({ color, alpha }),
    line: (points, width, color, alpha = 1) =>
      void g
        .poly(points.flatMap(([dx, up]) => [x + dx, floor - up]), false)
        .stroke({ width, color, alpha, cap: 'round', join: 'round' }),
  };
}

const DRAW: Record<FurnishingKind, (pen: Pen) => void> = {
  // Never seen running: see actors/tv.ts.
  tv({ box, line, disc }) {
    line([[-24, 124], [0, 96], [24, 122]], 3, STEEL);
    box(-32, 0, 7, 20, shade(WOOD, -0.3));
    box(32, 0, 7, 20, shade(WOOD, -0.3));
    box(0, 18, 106, 78, 0xa8622f, 10);
    box(-10, 25, 76, 64, shade(WOOD, -0.45), 11);
    box(-10, 28, 68, 57, 0x2c3340, 13);
    line([[-34, 74], [-22, 79]], 4, 0x65718a);
    for (const up of [73, 56]) {
      disc(41, up, 6, 0x5e3517);
      disc(41, up, 4.4, 0xd9c08c);
    }
    for (const up of [29, 34, 39]) line([[35, up], [47, up]], 2, 0x5e3517);
  },
  fridge({ box, line, disc }) {
    box(-30, 0, 10, 5, DARK);
    box(30, 0, 10, 5, DARK);
    box(0, 4, 84, 124, WHITE, 9);
    box(0, 82, 80, 3, 0x9fa3a8);
    box(-32, 92, 5, 22, 0x8b9199, 2);
    box(-32, 46, 5, 28, 0x8b9199, 2);
    box(8, 48, 16, 14, 0xf2d16b, 1);
    disc(8, 63, 2, 0xc9573f);
    line([[4, 57], [12, 57]], 1.5, 0x9a7b2c);
    line([[4, 53], [10, 53]], 1.5, 0x9a7b2c);
    disc(25, 40, 3, 0x5f9ad0);
  },
  coffee({ box, disc, line }) {
    box(0, 0, 100, 6, DARK);
    box(0, 5, 106, 49, WOOD, 3);
    for (const side of [-1, 1]) {
      box(side * 26, 10, 44, 36, shade(WOOD, 0.12), 2);
      disc(side * 9, 30, 2.6, 0xe3c48a);
    }
    box(0, 53, 112, 7, 0xd9c7a3, 2);
    box(-14, 60, 18, 56, 0x3f8f7a, 4);
    box(2, 99, 52, 17, 0x3f8f7a, 5);
    box(4, 60, 50, 6, 0x2c6657, 2);
    // The glass jug.
    box(9, 66, 25, 24, 0xb9c4c9, 6);
    line([[22, 84], [28, 80], [28, 73], [22, 70]], 3, 0x2c6657);
    disc(18, 108, 3, DARK);
    box(38, 60, 14, 13, 0xe8e6df, 3);
    line([[45, 70], [49, 68], [45, 63]], 2, 0xe8e6df);
  },
  stereo({ box, disc, line }) {
    for (const dx of [-72, 72]) {
      box(dx, 0, 48, 90, 0x6a4a34, 4);
      box(dx, 5, 40, 78, 0x39332f, 3);
      disc(dx, 29, 17, 0x57504a);
      disc(dx, 29, 14, DARK);
      disc(dx, 29, 5, 0x6b7180);
      disc(dx, 64, 9.5, 0x57504a);
      disc(dx, 64, 7, DARK);
    }
    box(0, 0, 88, 30, WOOD, 2);
    line([[0, 4], [0, 24]], 2, shade(WOOD, -0.4));
    box(0, 30, 86, 38, 0x474d5a, 4);
    box(-6, 35, 60, 27, 0x171b22, 2);
    disc(33, 54, 6, 0x767d8c);
    disc(33, 41, 3.5, 0x767d8c);
    // A record player under its lid.
    box(0, 68, 64, 6, 0x2c313b, 2);
    box(-4, 74, 40, 2.5, 0x14161c, 1);
  },
  computer({ box, line, disc }) {
    box(-64, 0, 7, 50, shade(WOOD, -0.25));
    box(64, 0, 7, 50, shade(WOOD, -0.25));
    box(44, 14, 40, 34, WOOD, 2);
    line([[30, 32], [58, 32]], 2, shade(WOOD, -0.45));
    disc(44, 40, 2, 0xe3c48a);
    disc(44, 24, 2, 0xe3c48a);
    box(0, 47, 152, 9, 0xb07642, 2);
    box(-20, 56, 28, 8, 0xb9b39f);
    box(-20, 62, 78, 60, 0xd8d2bd, 7);
    box(-20, 69, 62, 46, 0x8b8674, 6);
    box(-20, 71, 57, 41, 0x1b2326, 6);
    line([[-40, 106], [-30, 109]], 3, 0x4e5c5c);
    box(47, 56, 40, 24, 0xd8d2bd, 3);
    box(44, 66, 26, 4, DARK);
    box(20, 56, 22, 4, 0xefe9d6, 1);
  },
  washer({ box, disc, line }) {
    box(-36, 0, 12, 5, DARK);
    box(36, 0, 12, 5, DARK);
    box(0, 4, 96, 100, WHITE, 7);
    box(0, 82, 92, 2.5, 0xa8acb2);
    box(-28, 88, 28, 10, 0xb8bcc4, 2);
    disc(4, 93, 5.5, 0xb8bcc4);
    line([[4, 93], [7, 97]], 1.8, DARK);
    box(28, 88, 14, 8, 0x4a505c, 2);
    disc(0, 42, 33, 0xb3b9c2);
    disc(0, 42, 28, 0x767d8a);
    disc(0, 42, 24, 0x2b323f);
    line([[-15, 53], [-6, 59]], 4, 0x596478);
    line([[27, 48], [32, 42], [27, 36]], 4, 0x767d8a);
  },
  sofa({ box, line }) {
    const cloth = 0x3f7a58;
    box(-92, 0, 11, 10, shade(WOOD, -0.35));
    box(92, 0, 11, 10, shade(WOOD, -0.35));
    box(-51, 34, 108, 54, cloth, 14);
    box(51, 34, 108, 54, cloth, 14);
    box(0, 8, 222, 40, shade(cloth, -0.18), 6);
    box(-50, 26, 98, 22, 0x5ea37e, 9);
    box(50, 26, 98, 22, 0x5ea37e, 9);
    for (const dx of [-51, 51]) for (const at of [-18, 18]) line([[dx + at, 66], [dx + at + 1, 65]], 4, shade(cloth, -0.35));
    // A cushion.
    line([[70, 58], [80, 58], [78, 66], [68, 64], [70, 58]], 14, 0xc9a23f);
    line([[68, 62], [79, 63]], 2, 0xe6cb7d);
    box(-107, 8, 26, 58, 0x4b8f68, 11);
    box(107, 8, 26, 58, 0x4b8f68, 11);
  },
  table({ box, disc, line }) {
    const paint = 0x5c9148;
    for (const side of [-1, 1]) {
      box(side * 84, 0, 5, 42, shade(paint, -0.25));
      box(side * 104, 0, 6, 92, paint, 2);
      box(side * 100, 74, 12, 14, shade(paint, 0.12), 3);
      box(side * 94, 40, 30, 8, 0x7db263, 3);
    }
    box(0, 0, 58, 8, WHITE, 4);
    box(0, 6, 13, 54, WHITE);
    box(0, 57, 150, 10, 0x7db263, 4);
    // A bowl of fruit, and a cup.
    disc(-11, 78, 7, 0xc9573f);
    disc(11, 78, 7, 0xe0a63c);
    disc(0, 81, 7, 0x86a83e);
    line([[1, 87], [4, 92]], 2, WOOD);
    box(0, 67, 42, 11, 0xd8d2bd, 5);
    box(48, 67, 13, 12, 0x5f8fc0, 3);
  },
  bed({ box, line }) {
    box(-124, 0, 11, 90, WOOD, 4);
    box(124, 0, 11, 56, WOOD, 4);
    box(0, 12, 240, 18, WOOD);
    box(0, 28, 238, 22, WHITE, 6);
    box(-88, 47, 56, 20, 0xf6f3ec, 9);
    line([[-100, 54], [-84, 52]], 2, 0xc9c5bb);
    box(30, 24, 184, 36, 0xc0604a, 9);
    for (const dx of [-20, 20, 60, 100]) line([[dx, 28], [dx, 55]], 5, 0xd2806a);
    box(-56, 24, 15, 36, 0xe9c866, 3);
    line([[-118, 80], [-118, 32]], 2.5, shade(WOOD, 0.3));
  },
  plant({ box, line }) {
    for (const [dx, up, tone] of [[-24, 80, -0.3], [24, 84, -0.3], [-30, 56, 0], [29, 58, 0], [-12, 94, 0], [12, 98, 0], [0, 101, 0.15]] as const) {
      const leaf = shade(0x57a04e, tone);
      line([[0, 28], [dx * 0.35, up - 16], [dx * 0.8, up - 4], [dx, up - 7]], 7, leaf);
      line([[0, 32], [dx * 0.33, up - 17], [dx * 0.7, up - 6]], 1.6, shade(leaf, 0.35));
    }
    box(0, 0, 32, 28, 0xb9643c, 4);
    box(0, 24, 40, 9, 0xc97448, 3);
  },
};

const LED = 0x6bf08a;

/** What is seen of a running appliance on top of it. All of it moves with the time. */
const RUN: Record<Exclude<ApplianceKind, 'tv'>, (pen: Pen, time: number) => void> = {
  fridge({ box, disc }, time) {
    // The freezer door stands open and the light is on. The motor shakes it a little.
    const hum = 0.5 * Math.sin(time * 60);
    box(4 + hum, 88, 72, 36, 0x9fdcf2, 4);
    box(4 + hum, 90, 66, 31, 0xe6fbff, 3);
    box(4 + hum, 104, 66, 2, 0x9fc9d8);
    box(-12 + hum, 91, 14, 12, 0xd8604a, 3);
    box(8 + hum, 91, 18, 10, 0x5cb85c, 3);
    box(-6 + hum, 106, 22, 9, 0xf2d16b, 2);
    box(20 + hum, 106, 12, 12, 0xb78ad6, 3);
    disc(28, 74, 3, LED, 0.75 + 0.25 * Math.sin(time * 3));
  },
  coffee({ box, disc, line }, time) {
    const full = (time * 0.12) % 1;
    box(9, 68, 21, 4 + 14 * full, 0x6b3416, 4);
    const drop = (time * 2.4) % 1;
    disc(9, 97 - 24 * drop * drop, 2, 0x6b3416);
    disc(18, 108, 3.2, 0xff7a4a);
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.45 + i / 3) % 1;
      const wave = (up: number) => 4 * Math.sin(up * 0.16 + time * 3 + i * 2);
      const from = 116 + 26 * t;
      const points = [0, 5, 10, 15].map((h): [number, number] => [2 + i * 6 + wave(from + h), from + h]);
      line(points, 3.5, 0xf4efe6, 0.6 * Math.sin(Math.PI * t));
    }
  },
  stereo({ box, disc }, time) {
    // On the beat, two per second.
    const beat = Math.exp(-6 * ((time * 2) % 1));
    for (const dx of [-72, 72]) {
      disc(dx, 29, 14 + 2 * beat, 0xe0a24a);
      disc(dx, 29, 9 + 2.5 * beat, 0x8a5a24);
      disc(dx, 29, 5, 0xffe0a0);
      disc(dx, 64, 7 + beat, 0xe0a24a);
      disc(dx, 64, 3, 0xffe0a0);
    }
    for (let i = 0; i < 6; i++) {
      const height = 4 + 17 * Math.abs(Math.sin(time * (5.1 + i * 1.3) + i * 1.7)) * (0.55 + 0.45 * beat);
      box(-31 + i * 10, 37, 7, height, i % 2 ? LED : 0x9cf2a0);
    }
    disc(33, 54, 3, 0xff8a5a);
  },
  computer({ box, disc }, time) {
    box(-20, 72, 55, 39, 0x0c3a26, 5);
    // Lines of text that run upwards.
    const lines = [38, 24, 44, 16, 33, 41, 20, 29];
    const row = time * 2.6;
    for (let i = 0; i < 4; i++) {
      const line = Math.floor(row) + i;
      const w = lines[line % lines.length]! * (i === 3 ? row % 1 : 1);
      box(-43 + w / 2, 101 - i * 8, w, 4, 0x7dffb0);
      if (i === 3) box(-39 + w, 101 - i * 8, 5, 5, time % 0.5 < 0.3 ? 0xd8ffe6 : 0x0c3a26);
    }
    disc(61, 74, 2.6, Math.sin(time * 17) + Math.sin(time * 11) > 0 ? 0xff7a4a : 0x6b3422);
  },
  washer({ box, disc, line }, time) {
    disc(0, 42, 24, 0x2f6fa8);
    // The laundry goes round and falls down, in water that sways.
    for (const [i, color] of [0xffffff, 0xff9a70, 0xf2d16b, 0x9ad0f5].entries()) {
      const angle = time * 5.5 + (i * Math.PI) / 2 + 0.4 * Math.sin(time * 3 + i);
      const r = 11 + 3 * Math.sin(time * 4 + i * 2);
      disc(r * Math.cos(angle), 42 - r * Math.sin(angle), 7 - i, color);
    }
    const tilt = 4 * Math.sin(time * 5.5);
    line([[-21, 34 + tilt], [-8, 37 - tilt / 2], [6, 33 + tilt / 2], [21, 36 - tilt]], 4, 0xbfe6ff, 0.8);
    line([[-15, 53], [-6, 59]], 4, 0xdff2ff, 0.7);
    box(28, 88, 14, 8, 0x12351f, 2);
    box(24 + 3 * Math.floor((time * 2) % 3), 90, 2.5, 4, LED);
  },
};

/** The light that each of them gives, for the light on the walls and for the halo. */
export const SHINE: Record<ApplianceKind, { dx: number; up: number; radius: number; color: number }> = {
  tv: { dx: 0, up: 55, radius: 0, color: 0 },
  fridge: { dx: 4, up: 106, radius: 26, color: 0xbfeaff },
  coffee: { dx: 14, up: 98, radius: 12, color: 0xff9a4a },
  stereo: { dx: 0, up: 48, radius: 26, color: 0xffc24a },
  computer: { dx: -20, up: 92, radius: 24, color: 0x5dff9a },
  washer: { dx: 0, up: 42, radius: 22, color: 0x7cc8ff },
};

/** Half width of the shadow that each throws on the floor. */
const SHADOW: Record<FurnishingKind, number> = { tv: 56, fridge: 46, coffee: 58, stereo: 100, computer: 78, washer: 50, sofa: 124, table: 108, bed: 130, plant: 30 };

/** Draws a furnishing standing at (x, floor), at rest. */
export function drawFurnishing(g: Graphics, kind: FurnishingKind, x: number, floor: number): void {
  g.ellipse(x, floor - 2, SHADOW[kind], 4).fill({ color: 0x0a0812, alpha: 0.32 });
  DRAW[kind](createPen(g, x, floor));
}

/** Draws what moves and shines on a running appliance at (x, floor). A TV does not run, but walks away. */
export function drawRunning(g: Graphics, kind: ApplianceKind, x: number, floor: number, time: number): void {
  g.clear();
  if (kind !== 'tv') RUN[kind](createPen(g, x, floor), time);
}
