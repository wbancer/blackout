import { Container, Graphics } from 'pixi.js';
import { SLAB_H } from '../sim/house/layout';
import type { HouseLook, RoofKind } from './house-look';
import { shade } from './paint';
import { ROOF_Y } from './shell';
import { createSign } from './sign';

// By moonlight, which comes from the right.

const BRICK = 0x4c3c50;
const METAL = 0x5b6480;
const WOOD = 0x4d4152;
const RIM = 0x98a4cc;
const TOP = ROOF_Y - SLAB_H - 5;

const DRAW: Record<Exclude<RoofKind, 'sign'>, (g: Graphics, x: number) => void> = {
  chimney(g, x) {
    for (const [dx, w, h] of [[-18, 44, 88], [22, 34, 64]] as const) {
      const [left, top] = [x + dx - w / 2, TOP - h];
      g.rect(left, top, w, h).fill(BRICK);
      for (let y = top + 12, row = 0; y < TOP; y += 11, row++) {
        g.moveTo(left, y).lineTo(left + w, y);
        for (let bx = left + (row % 2 ? 8 : 18); bx < left + w; bx += 20) g.moveTo(bx, y).lineTo(bx, Math.min(TOP, y + 11));
      }
      g.stroke({ width: 1.4, color: shade(BRICK, -0.35) });
      g.rect(left + w - 4, top, 4, h).fill(shade(BRICK, 0.3));
      g.rect(left - 5, top - 9, w + 10, 9).fill(shade(METAL, -0.15)).rect(left - 5, top - 9, w + 10, 2.4).fill(RIM);
    }
    for (const dx of [-28, -8]) g.rect(x + dx - 5, TOP - 113, 10, 16).fill(0x6e4b50).rect(x + dx + 2, TOP - 113, 3, 16).fill(shade(0x6e4b50, 0.3));
  },
  tank(g, x) {
    for (const dx of [-38, -14, 14, 38]) g.rect(x + dx - 2.5, TOP - 38, 5, 38);
    g.fill(METAL);
    g.moveTo(x - 38, TOP - 4).lineTo(x - 14, TOP - 34).moveTo(x + 14, TOP - 34).lineTo(x + 38, TOP - 4).stroke({ width: 3, color: METAL });
    g.rect(x - 52, TOP - 42, 104, 6).fill(shade(METAL, -0.2)).rect(x - 52, TOP - 42, 104, 2).fill(RIM);
    g.rect(x - 46, TOP - 94, 92, 52).fill(WOOD);
    for (let dx = -34; dx < 46; dx += 12) g.moveTo(x + dx, TOP - 94).lineTo(x + dx, TOP - 42);
    g.stroke({ width: 1.6, color: shade(WOOD, -0.35) });
    g.rect(x + 34, TOP - 94, 12, 52).fill(shade(WOOD, 0.28));
    for (const dy of [84, 54]) g.rect(x - 47, TOP - dy, 94, 3.5);
    g.fill(shade(METAL, 0.1));
    g.poly([x - 54, TOP - 93, x, TOP - 122, x + 54, TOP - 93]).fill(shade(METAL, -0.25)).poly([x, TOP - 122, x + 54, TOP - 93, x + 30, TOP - 93]).fill(shade(METAL, 0.18));
  },
  aerial(g, x) {
    g.rect(x - 10, TOP - 8, 20, 8).fill(METAL).rect(x - 2.5, TOP - 118, 5, 112).fill(METAL).rect(x + 1, TOP - 118, 1.8, 112).fill(RIM);
    for (const [dy, half] of [[110, 46], [96, 38], [82, 30]] as const) {
      g.rect(x - half, TOP - dy, 2 * half, 3.5);
      for (let dx = -half; dx <= half; dx += half / 2) g.rect(x + dx - 1.5, TOP - dy - 5, 3, 13);
    }
    g.fill(shade(METAL, 0.12));
    g.moveTo(x, TOP - 74).lineTo(x - 40, TOP).moveTo(x, TOP - 74).lineTo(x + 40, TOP).stroke({ width: 1.6, color: METAL });
  },
  dish(g, x) {
    g.poly([x - 6, TOP - 34, x + 6, TOP - 34, x + 22, TOP, x + 14, TOP, x, TOP - 26, x - 14, TOP, x - 22, TOP]).fill(METAL);
    // It looks up to the right.
    const at = (along: number, out: number) => [x + 4 + along * 0.72 - out * 0.7, TOP - 58 - along * -0.7 - out * -0.72] as const;
    g.moveTo(...at(-46, 0)).bezierCurveTo(...at(-34, 34), ...at(34, 34), ...at(46, 0)).closePath().fill(shade(METAL, -0.1));
    g.moveTo(...at(-46, 0)).bezierCurveTo(...at(-30, 14), ...at(30, 14), ...at(46, 0)).bezierCurveTo(...at(30, -6), ...at(-30, -6), ...at(-46, 0)).fill(shade(METAL, 0.35));
    g.moveTo(...at(-24, 6)).lineTo(...at(0, -34)).lineTo(...at(24, 6)).stroke({ width: 2.4, color: RIM });
    g.circle(...at(0, -34), 4.5).fill(RIM);
  },
};

/** One of these things for a smaller house. The origin is the middle of its foot. */
export function createRoofThing(kind: Exclude<RoofKind, 'sign'>, scale: number): Graphics {
  const g = new Graphics();
  DRAW[kind](g, 0);
  g.pivot.y = TOP;
  g.scale.set(scale);
  return g;
}

/** All that stands on the roof. The sign with the building number lights up when the whole house has current. */
export function createRoof(number: number, { roof }: HouseLook) {
  const g = new Graphics();
  const view = new Container();
  view.addChild(g);
  const signs = roof.flatMap(({ kind, x }) => {
    if (kind !== 'sign') {
      DRAW[kind](g, x);
      return [];
    }
    for (const dx of [-30, 30]) g.rect(x + dx - 3, TOP - 30, 6, 30);
    g.fill(METAL).moveTo(x - 30, TOP - 4).lineTo(x + 30, TOP - 24).stroke({ width: 3, color: METAL });
    return [false, true].map((lit) => createSign(number, x, TOP - 68, 78, lit));
  });
  view.addChild(...signs);
  return {
    view,
    light(isOn: boolean) {
      signs[0]!.visible = !isOn;
      signs[1]!.visible = isOn;
    },
  };
}
