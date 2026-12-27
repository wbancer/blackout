import { Container, Graphics, type FillGradient } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { chance, createRng, int, range, type Rng } from '../sim/rng';
import { STREET_Y } from '../sim/sewer/layout';
import { drawGlow, shade, verticalFade } from './paint';
import { PIECE_W } from './sewer';
import type { StreetThing } from './street-plan';

/** Sky above the level, seen when the camera is at its highest. */
const SKY_TOP = -110;
/** Two rows of houses, the nearer one faster. */
const TOWN = [
  { parallax: 0.16, color: 0x222a5a, window: 0x5a64a0, minH: 60, maxH: 142 },
  { parallax: 0.3, color: 0x131a42, window: 0xc79a55, minH: 30, maxH: 92 },
];
const HAZE = 0x4a4488;
const LEAVES = 0x1f4a3a;
const TRUNK = 0x3a2b2c;
const IRON = 0x343a4c;
const PAVEMENT = 0x4d5468;
const LAMPLIGHT = 0xffd28a;
const GRASS = 0x23523c;
/** Where the light comes from: beside the post, and high up. */
const LAMP_ARM = 26;
/** Trees within this distance of a lamp have light on that side. */
const LAMP_REACH = 190;

let nightSky: FillGradient | undefined;
let haze: FillGradient | undefined;
let coneOfLamp: FillGradient | undefined;

/** Night sky with stars and a distant town, whose houses follow the camera at their own pace. */
export function createSky(levelWidth: number) {
  const view = new Container();
  const rng = createRng(77);
  nightSky ??= verticalFade(0x0a1030, 1, 0x3d3b80, 1);
  haze ??= verticalFade(HAZE, 0, HAZE, 0.4);
  const sky = new Graphics().rect(0, SKY_TOP, WORLD_W, STREET_Y - SKY_TOP).fill(nightSky);
  for (let i = 0; i < 90; i++) sky.circle(range(rng, 0, WORLD_W), range(rng, SKY_TOP, 110), range(rng, 0.8, 2));
  sky.fill({ color: 0xdfe6ff, alpha: 0.7 });
  drawGlow(sky, 1560, 44, 120, 0x8f9fe8);
  sky.circle(1560, 44, 30).fill(0xf3ecd0).circle(1549, 36, 6).circle(1570, 55, 8).fill(0xdcd3b2);
  view.addChild(sky);
  const rows = TOWN.map((row) => {
    const g = new Graphics();
    for (let x = 0; x < WORLD_W + levelWidth * row.parallax; ) x += drawTownHouse(g, x, row, rng);
    view.addChild(g);
    return { g, parallax: row.parallax };
  });
  view.addChild(new Graphics().rect(0, STREET_Y - 90, WORLD_W, 90).fill(haze));
  return { view, scroll: (cameraX: number) => rows.forEach(({ g, parallax }) => void (g.x = -cameraX * parallax)) };
}

/** Returns its width. */
function drawTownHouse(g: Graphics, x: number, { color, window, minH, maxH }: (typeof TOWN)[number], rng: Rng): number {
  const w = int(rng, 46, 104);
  const top = STREET_Y - int(rng, minH, maxH);
  g.rect(x, top, w, STREET_Y - top).fill(color).rect(x + w - 3, top, 3, STREET_Y - top).fill(shade(color, 0.1));
  if (chance(rng, 0.25)) g.poly([x, top, x + w / 2, top - 18, x + w, top]).fill(color);
  let count = 0;
  for (let wx = x + 9; wx < x + w - 12; wx += 16) {
    for (let y = top + 9; y < STREET_Y - 12; y += 18) {
      if (!chance(rng, 0.16)) continue;
      g.rect(wx, y, 6, 8);
      count++;
    }
  }
  if (count > 0) g.fill({ color: window, alpha: 0.7 });
  return w;
}

/** Pavement, trees and lamps of one piece of the street. What shines goes to `shine`. */
export function createStreet(piece: number, things: readonly StreetThing[], shine: Graphics): Graphics {
  const g = new Graphics();
  const left = piece * PIECE_W;
  g.x = left;
  const lamps = things.filter((t) => t.kind === 'lamp').map((t) => t.x + LAMP_ARM - left);
  /** Which side of a thing is lit by a lamp, and how much. */
  const lightOn = (x: number) => {
    const dx = lamps.map((lamp) => lamp - x).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
    return { side: Math.sign(dx) as -1 | 1, strength: Math.max(0, 1 - Math.abs(dx) / LAMP_REACH) };
  };
  for (const x of lamps) if (x >= LAMP_ARM && x < PIECE_W + LAMP_ARM) drawLampLight(g, x);
  for (const thing of things) {
    const x = thing.x - left;
    if (x < 0 || x >= PIECE_W) continue;
    if (thing.kind === 'lamp') drawLamp(g, shine, x);
    else DRAW[thing.kind](g, x, thing.h, lightOn(x));
  }
  g.rect(0, STREET_Y - 6, PIECE_W, 10).fill(PAVEMENT).rect(0, STREET_Y - 6, PIECE_W, 2.4).fill(shade(PAVEMENT, 0.4));
  for (let x = 40; x < PIECE_W; x += 80) g.rect(x, STREET_Y - 3.6, 1.8, 7.6);
  g.fill(shade(PAVEMENT, -0.35));
  // Its light lies on the pavement.
  for (const x of lamps) {
    for (const [half, alpha] of [[130, 0.16], [86, 0.22], [44, 0.3]] as const) {
      const [from, to] = [Math.max(0, x - half), Math.min(PIECE_W, x + half)];
      if (to > from) g.rect(from, STREET_Y - 6, to - from, 10).fill({ color: LAMPLIGHT, alpha });
    }
  }
  return g;
}

function drawLampLight(g: Graphics, x: number) {
  const top = STREET_Y - 104;
  drawGlow(g, x, top, 84, LAMPLIGHT);
  coneOfLamp ??= verticalFade(LAMPLIGHT, 0.34, LAMPLIGHT, 0.05);
  g.poly([x - 8, top, x + 8, top, x + 96, STREET_Y - 4, x - 96, STREET_Y - 4]).fill(coneOfLamp);
}

function drawLamp(g: Graphics, shine: Graphics, x: number) {
  const top = STREET_Y - 118;
  g.rect(x - 3, top + 2, 6, 114).fill(IRON).rect(x + 1, top + 2, 2, 114).fill(shade(IRON, 0.4)).rect(x - 8, STREET_Y - 14, 16, 9).fill(IRON);
  g.moveTo(x, top + 3).quadraticCurveTo(x + LAMP_ARM / 2, top - 6, x + LAMP_ARM, top + 2).stroke({ width: 4.5, color: IRON });
  g.poly([x + LAMP_ARM - 13, top + 12, x + LAMP_ARM + 13, top + 12, x + LAMP_ARM + 8, top + 1, x + LAMP_ARM - 8, top + 1]).fill(shade(IRON, 0.15));
  g.ellipse(x + LAMP_ARM, top + 13, 11, 4.5).fill(0xfff3cf);
  shine.ellipse(g.x + x + LAMP_ARM, top + 13, 13, 7).fill(LAMPLIGHT);
}

interface Shine {
  side: -1 | 1;
  strength: number;
}

const DRAW: Record<Exclude<StreetThing['kind'], 'lamp'>, (g: Graphics, x: number, h: number, light: Shine) => void> = {
  tree(g, x, h, light) {
    const crown = STREET_Y - h - 22;
    g.poly([x - 6, STREET_Y, x - 4, crown, x + 4, crown, x + 7, STREET_Y]).fill(TRUNK);
    if (light.strength > 0) g.rect(x + (light.side > 0 ? 3 : -5), crown + 20, 2.4, h).fill({ color: LAMPLIGHT, alpha: 0.5 * light.strength });
    drawLeaves(g, [[-28, 8, 25], [28, 8, 25], [0, -14, 33], [-13, 14, 24], [15, 14, 24]], x, crown, light);
  },
  bush(g, x, _, light) {
    drawLeaves(g, [[-22, -8, 15], [20, -7, 14], [0, -13, 19]], x, STREET_Y - 4, light);
  },
  bench(g, x, _, light) {
    for (const dx of [-30, 30]) g.rect(x + dx - 2, STREET_Y - 22, 4, 17);
    g.fill(IRON).rect(x - 40, STREET_Y - 24, 80, 5).rect(x - 40, STREET_Y - 40, 80, 5).rect(x - 40, STREET_Y - 33, 80, 4).fill(shade(TRUNK, 0.15));
    g.rect(x - 40, STREET_Y - 40, 80, 1.6).rect(x - 40, STREET_Y - 24, 80, 1.6).fill({ color: LAMPLIGHT, alpha: 0.2 + 0.5 * light.strength });
  },
};

/** Balls of leaves: dark, a lighter part up where the sky is, and warm light on the side of the lamp. */
function drawLeaves(g: Graphics, balls: readonly (readonly [number, number, number])[], x: number, y: number, { side, strength }: Shine) {
  for (const [dx, dy, r] of balls) g.circle(x + dx, y + dy, r);
  g.fill(LEAVES);
  for (const [dx, dy, r] of balls) g.circle(x + dx + r * 0.16, y + dy - r * 0.22, r * 0.66);
  g.fill(GRASS);
  if (strength === 0) return;
  for (const [dx, dy, r] of balls) if (dx * side >= 0) g.ellipse(x + dx + side * r * 0.42, y + dy + r * 0.05, r * 0.34, r * 0.56);
  g.fill({ color: 0xa8b060, alpha: 0.55 * strength });
}
