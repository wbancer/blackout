import { Container, Graphics } from 'pixi.js';
import type { HouseDef } from '../sim/house/def';
import { HOUSE_LEFT, HOUSE_RIGHT } from '../sim/house/layout';
import { SEWER_SLAB_H, STREET_Y, tierFloor, type StreetHouse } from '../sim/sewer/layout';
import { AMBER, CABLE_LIVE, drawGlow, LIVE_GREEN, shade, traceArc } from './paint';
import { createRoofThing } from './roof';
import { createSign, signWidth } from './sign';
import { FACADE, faceOf } from './street-plan';

/** The plaster of the towers, as it looks by night. */
const PLASTER = 0x5a6178;
const TRIM = 0x9aa2b8;
const PANE = 0x161c3c;
const WARM = 0xffd27a;
const DOOR = 0x2b4a63;
const IRON = 0xaab3c2;

const HOUSE_H = 138;
/** Of the ground floor, with the door. */
const HALL_H = 58;
const LOCK_X = -38;
const ROOF_SCALE = 0.42;
const ROOF_SIGN = 50;
/** For those who come from below: between the ladder and the first place where there may be a wall. */
const SIGN = { x: 62, y: tierFloor(0) - 110, size: 52 };

const multiply = (a: number, b: number) =>
  [16, 8, 0].reduce((sum, shift) => sum | (Math.round((((a >> shift) & 255) * ((b >> shift) & 255)) / 255) << shift), 0);

/**
 * A house as it is seen from the street: grey like the towers, with the tint, the roof and the number of its own tower.
 * `lit`: it has current. `open`: the key fits its hatch. The origin is above the ladder. What shines goes to `shine`.
 */
export function createStreetHouse({ number, x }: StreetHouse, houses: readonly HouseDef[], lit: boolean, open: boolean, shine: Container): Container {
  const { def, tint, roof } = faceOf(number, houses);
  const view = new Container();
  view.x = x;
  const [g, light] = [new Graphics(), new Graphics()];
  const top = STREET_Y - HOUSE_H;
  if (lit) drawGlow(g, FACADE.left + FACADE.w / 2, STREET_Y - 70, 250, WARM);
  drawFront(g, multiply(PLASTER, tint), top);
  drawWindows(g, light, def, top, lit);
  if (lit) {
    // Current on both sides, as in the tower.
    for (const at of [FACADE.left + 7, FACADE.left + FACADE.w - 7]) {
      g.rect(at - 2.5, top + 6, 5, HOUSE_H - 6).fill(0x8a2f78).rect(at - 1, top + 6, 2, HOUSE_H - 6).fill(CABLE_LIVE);
      light.rect(at - 3, top + 6, 6, HOUSE_H - 6).fill({ color: CABLE_LIVE, alpha: 0.35 });
    }
  }
  drawDoor(g, light, open);
  drawHatch(g, light, open);

  // On the roof the same as on the tower, in the same order.
  const things = roof.map((piece) => {
    const at = FACADE.left + ((piece.x - HOUSE_LEFT) / (HOUSE_RIGHT - HOUSE_LEFT)) * FACADE.w;
    if (piece.kind === 'sign') {
      for (const dx of [-14, 14]) g.rect(at + dx - 1.5, top - 14, 3, 12);
      g.fill(shade(TRIM, -0.4));
      return createSign(number, at, top - 12 - ROOF_SIGN / 2, ROOF_SIGN, open);
    }
    const thing = createRoofThing(piece.kind, ROOF_SCALE);
    thing.position.set(at, top - 7);
    return thing;
  });

  // The sign for those who come from below, on two chains.
  for (const dx of [-16, 16]) g.moveTo(SIGN.x + dx, STREET_Y + SEWER_SLAB_H).lineTo(SIGN.x + dx, SIGN.y - SIGN.size / 2);
  g.stroke({ width: 2.5, color: IRON });
  if (open) {
    const w = signWidth(number, SIGN.size);
    light.roundRect(SIGN.x - w / 2, SIGN.y - SIGN.size / 2, w, SIGN.size, 7).fill({ color: LIVE_GREEN, alpha: 0.3 });
  }
  view.addChild(...things, g, createSign(number, SIGN.x, SIGN.y, SIGN.size, open));
  light.x = x;
  shine.addChild(light);
  return view;
}

/** Plaster with a cornice, a ground floor of stone, and light from the moon on its right edge. */
function drawFront(g: Graphics, wall: number, top: number) {
  const { left, w } = FACADE;
  const right = left + w;
  g.rect(left, top, w, HOUSE_H).fill(wall).rect(left, top, 14, HOUSE_H).fill(shade(wall, -0.2)).rect(right - 14, top, 14, HOUSE_H).fill(shade(wall, 0.08));
  g.rect(right - 2.5, top, 2.5, HOUSE_H).fill(shade(wall, 0.4));
  const hall = STREET_Y - HALL_H;
  g.rect(left, hall, w, HALL_H).fill(shade(wall, -0.22));
  for (let y = hall + 14, row = 0; y < STREET_Y; y += 14, row++) {
    g.moveTo(left, y).lineTo(right, y);
    for (let x = left + (row % 2 ? 20 : 38); x < right; x += 36) g.moveTo(x, y - 14).lineTo(x, y);
  }
  g.stroke({ width: 1.4, color: shade(wall, -0.42) });
  g.rect(left - 4, hall - 4, w + 8, 6).fill(shade(TRIM, -0.25)).rect(left - 4, hall - 4, w + 8, 1.8).fill(TRIM);
  g.rect(left - 7, top - 7, w + 14, 11).fill(shade(TRIM, -0.2)).rect(left - 7, top - 7, w + 14, 2.4).fill(shade(TRIM, 0.35)).rect(left, top + 4, w, 4).fill({ color: 0x05070f, alpha: 0.35 });
}

/** One row for each floor of the tower, and with light in it, each room in its own colour. */
function drawWindows(g: Graphics, light: Graphics, { rows, columns, rooms }: HouseDef, top: number, lit: boolean) {
  const storey = (HOUSE_H - HALL_H - 12) / rows;
  const [w, h] = [22, Math.min(26, storey - 7)];
  for (let i = 0; i < rows * columns * (6 / columns); i++) {
    const [row, k] = [Math.floor(i / 6), i % 6];
    // With two columns of rooms there is a wider gap in the middle.
    const x = FACADE.left + 26 + k * 40 + (columns === 2 && k > 2 ? 12 : 6);
    const y = top + 10 + row * storey + (storey - h) / 2;
    const room = rooms[row * columns + (columns === 2 && k > 2 ? 1 : 0)];
    g.rect(x - 2.5, y - 2.5, w + 5, h + 5).fill(shade(TRIM, -0.35)).rect(x - 3.5, y + h + 1.5, w + 7, 2.5).fill(TRIM);
    g.rect(x, y, w, h).fill(lit && room ? shade(room.color, 0.62) : PANE);
    if (lit) {
      g.rect(x, y, w, h).fill({ color: WARM, alpha: 0.55 });
      light.rect(x, y, w, h);
    } else g.poly([x + 3, y + h, x + 11, y, x + 16, y, x + 8, y + h]).fill({ color: 0x3a4680, alpha: 0.5 });
    g.rect(x + w / 2 - 1, y, 2, h).fill(shade(TRIM, -0.35));
  }
  light.fill({ color: WARM, alpha: 0.32 });
}

/** It stands over the ladder. */
function drawDoor(g: Graphics, light: Graphics, open: boolean) {
  const top = STREET_Y - 52;
  g.rect(-27, top - 6, 54, 58).fill(shade(TRIM, -0.15)).rect(-27, top - 6, 54, 2).fill(shade(TRIM, 0.4));
  g.rect(-20, top, 40, 52).fill(open ? 0xf0b860 : DOOR);
  if (open) {
    g.poly([-20, top, -37, top + 6, -37, STREET_Y + 2, -20, STREET_Y]).fill(0x2f9a5c).rect(-36, top + 7, 2, 44).fill(0x7fe0a0);
    g.poly([-20, STREET_Y, -9, top + 34, 9, top + 34, 20, STREET_Y]).rect(-9, top, 18, 34).fill(0xffdc96);
    light.rect(-20, top, 40, 52).fill({ color: WARM, alpha: 0.35 });
  } else {
    g.rect(-14, top + 6, 28, 18).rect(-14, top + 30, 28, 18).fill(shade(DOOR, -0.3)).circle(14, top + 28, 2.4).fill(0xc9a64a);
  }
}

/** Below the door: open and bright, or barred, with a padlock. */
function drawHatch(g: Graphics, light: Graphics, open: boolean) {
  const y = STREET_Y;
  if (open) {
    g.rect(-30, y, 60, SEWER_SLAB_H).fill(0xf0c274);
    light.rect(-30, y, 60, SEWER_SLAB_H).fill({ color: WARM, alpha: 0.6 });
    return;
  }
  g.rect(-50, y - 1, 84, SEWER_SLAB_H + 12).fill(0x2a2f3b);
  for (let x = -43; x <= 27; x += 14) g.moveTo(x, y).lineTo(x, y + SEWER_SLAB_H + 10);
  g.moveTo(-50, y + 6).lineTo(34, y + 6).moveTo(-50, y + 23).lineTo(34, y + 23).stroke({ width: 5, color: IRON });
  // The padlock hangs beside the ladder, where he does not hide it.
  traceArc(g, LOCK_X, y + 28, 9, Math.PI, 2 * Math.PI).stroke({ width: 4.5, color: 0xd5dbe6 });
  g.roundRect(LOCK_X - 15, y + 27, 30, 24, 4).fill(shade(AMBER, -0.25)).roundRect(LOCK_X - 15, y + 27, 30, 20, 4).fill(AMBER).circle(LOCK_X, y + 37, 3.5).rect(LOCK_X - 1.5, y + 38, 3, 7).fill(0x3a2408);
}
