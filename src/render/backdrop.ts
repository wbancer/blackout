import { Container, Graphics, type FillGradient } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { chance, createRng, int, range } from '../sim/rng';
import { verticalFade } from './paint';

/** Speed of the city relative to the house. */
const PARALLAX = 0.35;
const LAYERS = [
  { color: 0x18204a, window: 0x3a4478, minH: 420, maxH: 760, minW: 70, maxW: 130 },
  { color: 0x0d1230, window: 0xd9a441, minH: 180, maxH: 480, minW: 80, maxW: 150 },
];

let nightSky: FillGradient | undefined;

/** Night sky and skyline behind a level of the given height. */
export function createBackdrop(levelHeight: number) {
  const rng = createRng(1984);
  const view = new Container();
  nightSky ??= verticalFade(0x070a1e, 1, 0x3a2f63, 1);
  const sky = new Graphics().rect(0, 0, WORLD_W, WORLD_H).fill(nightSky);
  const city = new Graphics();
  const base = WORLD_H + (levelHeight - WORLD_H) * PARALLAX;

  for (let i = 0; i < 160; i++) {
    city.circle(range(rng, 0, WORLD_W), range(rng, 0, base - 500), range(rng, 0.8, 2.2));
  }
  city.fill({ color: 0xdfe6ff, alpha: 0.7 });
  city.circle(1805, 390, 46).fill(0xf3ecd0).circle(1787, 378, 9).circle(1820, 406, 13).fill(0xdcd3b2);

  for (const { color, window, minH, maxH, minW, maxW } of LAYERS) {
    for (let x = -20; x < WORLD_W; ) {
      const w = int(rng, minW, maxW);
      const top = base - int(rng, minH, maxH);
      city.rect(x, top, w, base - top).fill(color);
      if (chance(rng, 0.3)) city.rect(x + w / 2 - 2, top - 40, 4, 40).fill(color);
      let lit = false;
      for (let wx = x + 14; wx < x + w - 18; wx += 24) {
        for (let wy = top + 18; wy < base - 20; wy += 32) {
          if (!chance(rng, 0.22)) continue;
          city.rect(wx, wy, 10, 15);
          lit = true;
        }
      }
      if (lit) city.fill({ color: window, alpha: 0.75 });
      x += w + int(rng, 0, 14);
    }
  }
  view.addChild(sky, city);
  return {
    view,
    scroll(cameraY: number) {
      city.y = -cameraY * PARALLAX;
    },
  };
}
