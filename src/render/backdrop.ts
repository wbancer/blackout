import { Container, Graphics, type FillGradient } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { chance, createRng, int, next, range, type Rng } from '../sim/rng';
import { drawGlow, shade, verticalFade } from './paint';

/** Speed of the city relative to the house: of the sky, and of the rows of houses, from the farthest to the nearest. */
const SKY_PARALLAX = 0.35;
const LAYERS = [
  { parallax: 0.2, color: 0x232b5c, window: 0x4c5690, minH: 480, maxH: 800, minW: 60, maxW: 110 },
  { parallax: 0.28, color: 0x161d47, window: 0x8f7a5e, minH: 330, maxH: 640, minW: 80, maxW: 140 },
  { parallax: 0.35, color: 0x0c112c, window: 0xc4923c, minH: 170, maxH: 430, minW: 90, maxW: 160 },
];
const HAZE = 0x4a4488;
const HAZE_H = 420;
const MOON = { x: 1805, y: 390, r: 46 };
/** Seconds after which a window that is switched now and then has its next chance. */
const SWITCH_SECONDS = 7;
const SWITCHED_PER_LAYER = 10;

let nightSky: FillGradient | undefined;
let haze: FillGradient | undefined;

/** The part of the picture that is hidden for good behind a house: from x1 to x2, and from `top` in level coordinates. */
export interface Hidden {
  x1: number;
  x2: number;
  top: number;
}

/** Of all windows, how many have light in a city that sleeps as usual. */
const LIT = 0.2;
/** Windows whose light can be switched go on and off in so many groups per row, each spread over the whole city. */
const GROUPS = 24;

/**
 * Night sky and skyline behind a level of the given height. With `lit`, such a part of all windows
 * can have light, and `light` tells how many of them do.
 */
export function createBackdrop(levelHeight: number, hidden: Hidden = { x1: 0, x2: 0, top: 0 }, lit?: number) {
  const rng = createRng(1984);
  const view = new Container({ isRenderGroup: true });
  nightSky ??= verticalFade(0x070a1e, 1, 0x453a78, 1, WORLD_H);
  haze ??= verticalFade(HAZE, 0, HAZE, 0.42);
  // On both sides of the house, and above it: that part gets lower as the camera goes up.
  const beside = new Graphics().rect(0, 0, hidden.x1, WORLD_H).rect(hidden.x2, 0, WORLD_W - hidden.x2, WORLD_H).fill(nightSky);
  const above = new Graphics().rect(hidden.x1, 0, hidden.x2 - hidden.x1, hidden.top).fill(nightSky);
  view.addChild(beside, above);

  const base = (parallax: number) => WORLD_H + (levelHeight - WORLD_H) * parallax;
  const sky = drawSky(rng, base(SKY_PARALLAX), hidden);
  view.addChild(sky);
  const layers = LAYERS.map((layer) => ({ ...createRow(rng, layer, base(layer.parallax), hidden, lit), parallax: layer.parallax }));
  view.addChild(...layers.map((l) => l.view));

  return {
    view,
    /** Number of groups of windows whose light can be switched, if any. */
    groups: lit === undefined ? 0 : GROUPS,
    scroll(cameraY: number, time: number) {
      above.visible = cameraY < hidden.top;
      sky.y = -cameraY * SKY_PARALLAX;
      for (const layer of layers) {
        layer.view.y = -cameraY * layer.parallax;
        layer.update(time);
      }
    },
    /** Shows only the first so many of the `groups` of windows. */
    light(count: number) {
      for (const { groups } of layers) groups.forEach((g, i) => (g.visible = i < count));
    },
  };
}

function drawSky(rng: Rng, base: number, { x1, x2 }: Hidden): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 160; i++) {
    const [x, y, r] = [range(rng, 0, WORLD_W), range(rng, 0, base - 500), range(rng, 0.8, 2.2)];
    if ((x < x1 || x > x2) && Math.hypot(x - MOON.x, y - MOON.y) > 80) g.circle(x, y, r);
  }
  g.fill({ color: 0xdfe6ff, alpha: 0.7 });
  const { x, y, r } = MOON;
  drawGlow(g, x, y, 170, 0x8f9fe8);
  g.circle(x, y, r).fill(0xf3ecd0).circle(x - 18, y - 12, 9).circle(x + 15, y + 16, 13).circle(x + 12, y - 22, 5).fill(0xdcd3b2);
  // Wisps of cloud.
  for (const [cx, cy, w] of [[1770, 418, 120], [1860, 372, 90], [150, 520, 150], [90, 250, 100], [1690, 640, 110]] as const) {
    g.ellipse(cx, cy, w, 6).ellipse(cx + w * 0.25, cy + 8, w * 0.6, 4);
  }
  return g.fill({ color: 0x7a7ab8, alpha: 0.22 });
}

/** One row of houses, with haze rising in front of it. */
function createRow(rng: Rng, { color, window, minH, maxH, minW, maxW }: (typeof LAYERS)[number], base: number, hidden: Hidden, lit?: number) {
  const g = new Graphics();
  const free: { x: number; y: number }[] = [];
  const [beacons, front] = [new Graphics(), new Graphics()];
  const groups = lit === undefined ? [] : Array.from({ length: GROUPS }, () => new Graphics());
  for (let x = -20; x < WORLD_W; ) {
    const [w, top] = [int(rng, minW, maxW), base - int(rng, minH, maxH)];
    const cap = next(rng);
    const lights: { x: number; y: number }[] = [];
    for (let wx = x + 14; wx < x + w - 18; wx += 24) {
      for (let wy = top + 18; wy < base - 20; wy += 32) if (chance(rng, lit ?? LIT)) lights.push({ x: wx, y: wy });
    }
    const left = x;
    x += w + int(rng, 0, 14);
    if (left >= hidden.x1 && left + w <= hidden.x2) continue;
    g.rect(left, top, w, base - top).fill(color).rect(left + w - 4, top, 4, base - top).fill(shade(color, 0.09));
    if (cap < 0.3) {
      g.rect(left + w / 2 - 1.5, top - 44, 3, 44).rect(left + w / 2 - 8, top - 34, 16, 2).fill(color);
      if (cap < 0.18) beacons.circle(left + w / 2, top - 45, 2.6);
    } else if (cap < 0.5) g.rect(left + 12, top - 16, w * 0.4, 16).fill(color);
    else if (cap < 0.65) g.poly([left, top, left + w / 2, top - 30, left + w, top]).fill(color);
    lights.forEach((light, i) => (groups[(i * 17 + left) % GROUPS] ?? g).rect(light.x, light.y, 9, 14));
    if (lights.length > 0 && groups.length === 0) g.fill({ color: window, alpha: 0.75 });
    // Places between the lit windows, where one may be switched on.
    if (lights.length > 1) free.push({ x: lights[0]!.x, y: lights[0]!.y + 32 });
  }
  for (const group of groups) group.fill({ color: window, alpha: 0.75 });
  front.rect(0, base - HAZE_H, hidden.x1, HAZE_H).fill(haze!).rect(hidden.x2, base - HAZE_H, WORLD_W - hidden.x2, HAZE_H).fill(haze!);
  beacons.fill(0xb0506a);
  // Those that switch by themselves would be in the way of the others.
  const switched = free.slice(0, groups.length > 0 ? 0 : SWITCHED_PER_LAYER).map(({ x, y }) => new Graphics().rect(x, y, 9, 14).fill({ color: window, alpha: 0.8 }));
  const view = new Container();
  view.addChild(g, ...groups, front, ...switched, beacons);
  return {
    view,
    groups,
    update(time: number) {
      beacons.alpha = time % 1.8 < 0.9 ? 1 : 0.15;
      switched.forEach((w, i) => (w.visible = Math.sin((Math.floor(time / SWITCH_SECONDS + i * 0.31) + i * 5) * 2.4) > 0));
    },
  };
}
