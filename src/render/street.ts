import { Container, Graphics } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { chance, createRng, int, pick, range } from '../sim/rng';
import { SEWER_SLAB_H, STREET_Y, tierFloor, type StreetHouse } from '../sim/sewer/layout';
import { AMBER, CREAM, createText, drawGlow, LIVE_GREEN, verticalFade } from './paint';
import { PIECE_W } from './sewer';

/** Sky above the level, seen when the camera is at its highest. */
const SKY_TOP = -110;
const PARALLAX = 0.3;
const LEAVES = [0x1f5a37, 0x2a7043, 0x174a30];
const TRUNK = 0x5b3a26;
const BRICK = 0x7c3b33;
const WARM = 0xffd27a;
const HOUSE_H = 158;
const LOCK_X = -38;
const HOUSE_LEFT = -58;
const HOUSE_W = 296;

/** Night sky with stars and a distant town, which follows the camera at its own pace. */
export function createSky(levelWidth: number) {
  const view = new Container();
  const rng = createRng(77);
  const sky = new Graphics().rect(0, SKY_TOP, WORLD_W, STREET_Y - SKY_TOP).fill(verticalFade(0x0a1030, 1, 0x39418a, 1));
  for (let i = 0; i < 90; i++) sky.circle(range(rng, 0, WORLD_W), range(rng, SKY_TOP, 130), range(rng, 0.8, 2.1));
  sky.fill({ color: 0xe8ecff, alpha: 0.8 });
  sky.circle(1560, 44, 30).fill(0xf6efd6).circle(1549, 36, 6).circle(1570, 55, 8).fill(0xdfd6b8);
  const town = new Graphics();
  for (let x = 0; x < WORLD_W + levelWidth * PARALLAX; ) {
    const w = int(rng, 50, 110);
    const top = STREET_Y - int(rng, 40, 105);
    town.rect(x, top, w, STREET_Y - top).fill(0x1c2350);
    for (let wx = x + 10; wx < x + w - 12; wx += 18) if (chance(rng, 0.4)) town.rect(wx, top + int(rng, 8, 40), 7, 9);
    town.fill({ color: 0xffc766, alpha: 0.5 });
    x += w;
  }
  view.addChild(sky, town);
  return { view, scroll: (cameraX: number) => void (town.x = -cameraX * PARALLAX) };
}

/** Grass, trees and lamps between the houses. */
export function createStreet(piece: number, houses: readonly StreetHouse[]): Graphics {
  const rng = createRng(100 * houses.at(-1)!.number + 50 + piece);
  const g = new Graphics();
  const left = piece * PIECE_W;
  g.x = left;
  const isFree = (x: number, w: number) => houses.every((h) => left + x + w < h.x + HOUSE_LEFT - 12 || left + x - w > h.x + HOUSE_LEFT + HOUSE_W + 12);
  for (let x = range(rng, 60, 120); x < PIECE_W - 40; x += range(rng, 130, 230)) {
    const kind = int(rng, 0, 5);
    if (!isFree(x, 60)) continue;
    if (kind <= 2) {
      const h = range(rng, 58, 86);
      const crown = STREET_Y - h - 26;
      g.poly([x - 7, STREET_Y, x - 5, crown, x + 5, crown, x + 8, STREET_Y]).fill(TRUNK);
      for (const [dx, dy, r] of [[-30, 8, 28], [30, 8, 28], [0, -14, 36], [-14, 12, 28], [16, 14, 28]] as const) {
        g.circle(x + dx, crown + dy, r).fill(pick(rng, LEAVES));
      }
      g.circle(x - 10, crown - 24, 14).circle(x + 22, crown - 4, 11).fill({ color: 0x4f9a55, alpha: 0.45 });
    } else if (kind === 3) {
      const top = STREET_Y - 118;
      drawGlow(g, x + 26, top + 12, 95, WARM);
      g.rect(x - 3, top, 6, 118).fill(0x343a4c).rect(x - 8, STREET_Y - 10, 16, 10).fill(0x343a4c);
      g.moveTo(x, top + 2).lineTo(x + 26, top + 2).stroke({ width: 5, color: 0x343a4c });
      g.poly([x + 14, top + 12, x + 38, top + 12, x + 33, top + 2, x + 19, top + 2]).fill(0x343a4c).ellipse(x + 26, top + 13, 10, 4).fill(0xfff3cf);
    } else {
      for (let i = 0; i < 3; i++) {
        const fx = x + i * 22 - 22;
        g.moveTo(fx, STREET_Y).lineTo(fx, STREET_Y - 24).stroke({ width: 3, color: 0x3d8a4a });
        g.circle(fx, STREET_Y - 28, 7).fill(pick(rng, [0xd64545, 0xe8c14a, 0xc56ad6])).circle(fx, STREET_Y - 28, 2.5).fill(CREAM);
      }
    }
  }
  g.rect(0, STREET_Y - 5, PIECE_W, 9).fill(0x2f7d3f);
  for (let x = 4; x < PIECE_W; x += 12) g.poly([x, STREET_Y - 4, x + 3, STREET_Y - range(rng, 8, 15), x + 6, STREET_Y - 4]);
  g.fill(0x3d9a4c);
  return g;
}

/** A house with its number, its ladder's hatch, and either a light on or a lock on it. The origin is above the ladder. */
export function createStreetHouse({ number, x }: StreetHouse, open: boolean): Container {
  const view = new Container();
  view.x = x;
  const g = new Graphics();
  const top = STREET_Y - HOUSE_H;
  const right = HOUSE_LEFT + HOUSE_W;
  if (open) drawGlow(g, HOUSE_LEFT + HOUSE_W / 2, STREET_Y - 70, 260, WARM);
  g.rect(HOUSE_LEFT + 226, top - 34, 26, 36).fill(0x5e2c28).rect(HOUSE_LEFT + 222, top - 38, 34, 7).fill(0x9a8f96);
  g.rect(HOUSE_LEFT, top, HOUSE_W, HOUSE_H).fill(open ? 0x9c4a3c : BRICK);
  for (let y = top + 12, row = 0; y < STREET_Y; y += 11, row++) {
    g.moveTo(HOUSE_LEFT, y).lineTo(right, y);
    for (let bx = HOUSE_LEFT + (row % 2 === 0 ? 14 : 28); bx < right; bx += 28) g.moveTo(bx, y).lineTo(bx, Math.min(STREET_Y, y + 11));
  }
  g.stroke({ width: 1.5, color: 0x000000, alpha: 0.22 });
  g.rect(HOUSE_LEFT - 8, top - 6, HOUSE_W + 16, 12).fill(0xb9aeb2).rect(HOUSE_LEFT - 8, top + 3, HOUSE_W + 16, 3).fill(0x7d747c);

  // The door stands over the ladder.
  g.rect(-34, STREET_Y - 104, 68, 104).fill(0xc9bcae);
  g.rect(-27, STREET_Y - 97, 54, 97).fill(open ? 0xffe2a0 : 0x1f5c3b);
  if (open) {
    g.poly([-27, STREET_Y - 97, -50, STREET_Y - 90, -50, STREET_Y + 2, -27, STREET_Y]).fill(0x2f9a5c);
    g.circle(-45, STREET_Y - 44, 3).fill(WARM);
  } else {
    g.rect(-20, STREET_Y - 90, 40, 36).rect(-20, STREET_Y - 46, 40, 38).fill(0x17492f).circle(19, STREET_Y - 48, 3.5).fill(0xc9a64a);
  }
  for (const wx of [56, 188]) {
    for (const wy of [top + 20, top + 88]) {
      g.rect(wx - 4, wy - 4, 38, 48).fill(0xc9bcae).rect(wx, wy, 30, 40).fill(open ? 0xffd77e : 0x1b2140);
      g.moveTo(wx + 15, wy).lineTo(wx + 15, wy + 40).moveTo(wx, wy + 18).lineTo(wx + 30, wy + 18).stroke({ width: 3, color: 0xc9bcae });
    }
  }
  view.addChild(g, createSign(number, 137, STREET_Y - 80, 68, open));

  // The hatch below, and the sign for those who come from there.
  const y = STREET_Y;
  if (open) {
    g.rect(-30, y, 60, SEWER_SLAB_H).fill(0xffe9b0);
  } else {
    g.rect(-50, y - 1, 84, SEWER_SLAB_H + 12).fill(0x2a2f3b);
    for (let bx = -43; bx <= 27; bx += 14) g.moveTo(bx, y).lineTo(bx, y + SEWER_SLAB_H + 10);
    g.moveTo(-50, y + 6).lineTo(34, y + 6).moveTo(-50, y + 23).lineTo(34, y + 23).stroke({ width: 5, color: 0xaab3c2 });
    // The padlock hangs beside the ladder, where he does not hide it.
    g.arc(LOCK_X, y + 28, 9, Math.PI, 0).stroke({ width: 4.5, color: 0xd5dbe6 });
    g.roundRect(LOCK_X - 15, y + 27, 30, 24, 4).fill(AMBER).circle(LOCK_X, y + 37, 3.5).rect(LOCK_X - 1.5, y + 38, 3, 7).fill(0x3a2408);
  }
  view.addChild(createSign(number, 66, tierFloor(0) - 112, 46, open));
  return view;
}

/** Enamel plate with a building number. */
export function createSign(number: number, x: number, y: number, size: number, open: boolean): Container {
  const view = new Container();
  view.position.set(x, y);
  const [w, fontSize] = number > 9 ? [size * 1.35, size * 0.66] : [size * 1.2, size * 0.74];
  const plate = new Graphics().roundRect(-w / 2, -size / 2, w, size, 7).fill(open ? 0x14603a : 0x23366e);
  plate.roundRect(-w / 2 + 3, -size / 2 + 3, w - 6, size - 6, 5).stroke({ width: 2.5, color: open ? LIVE_GREEN : CREAM });
  const text = createText({ fontSize, fontWeight: 'bold', fill: 0xffffff });
  text.text = String(number);
  text.anchor.set(0.5);
  view.addChild(plate, text);
  return view;
}
