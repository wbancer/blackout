import { Container, Graphics, type FillGradient } from 'pixi.js';
import { HOUSES } from '../data/houses';
import { chance, createRng, int } from '../sim/rng';
import { AMBER, CREAM, drawGlow, shade, traceArc, verticalFade } from './paint';
import { createRoofThing } from './roof';

/** The front of the house: its walls, the roof on which one can stand, and the pavement. */
export const FRONT = { left: 70, right: 1190, roof: 540, ground: 1004 };

const BRICKS = [0x63353c, 0x6e3c40, 0x5a3039, 0x693941];
const MORTAR = 0x3b2230;
const STONE = 0x6f6a80;
const FRAME = 0x2a2338;
const PANE = 0x161c3c;
const WARM = 0xffd27a;
const BRICK = { w: 40, h: 16 };

const COLUMNS = 7;
/** Beside the windows the cable goes up. */
const EDGE = 44;
const WINDOW = { w: 74, h: 104, rows: [622, 776] };
const HALL_Y = 902;
const DOOR = { x: (FRONT.left + FRONT.right) / 2, w: 84, h: 92 };

/** Old brick house by night. Its windows light up one after the other. */
export function createBrickHouse() {
  const view = new Container();
  const wall = new Graphics();
  drawBricks(wall);
  drawStone(wall);
  const [aerial, chimney, dish] = [createRoofThing('aerial', 0.9), createRoofThing('chimney', 1.05), createRoofThing('dish', 0.8)];
  aerial.position.set(FRONT.left + 316, FRONT.roof);
  dish.position.set(FRONT.left + 180, FRONT.roof);
  chimney.position.set(FRONT.right - 74, FRONT.roof);
  view.addChild(aerial, dish, chimney, wall);

  const colors = HOUSES.flatMap(({ rooms }) => rooms.map((room) => room.color));
  const windows = WINDOW.rows.flatMap((y, row) =>
    Array.from({ length: COLUMNS }, (_, i) => {
      const x = FRONT.left + EDGE + ((i + 0.5) * (FRONT.right - FRONT.left - 2 * EDGE)) / COLUMNS;
      drawWindow(wall, x, y);
      const lit = new Graphics();
      drawRoom(lit, x, y, colors[(i * 3 + row * 5) % colors.length]!, i + 2 * row);
      return view.addChild(lit);
    }),
  );
  drawDoor(wall);
  const doorLight = view.addChild(new Graphics());
  drawDoorLight(doorLight);
  // No two neighbours one after the other.
  const order = windows.map((_, i) => windows[(i * 5 + 3) % windows.length]!);
  return {
    view,
    /** Shows such a part of its windows with light. */
    light(share: number) {
      const count = Math.floor(share * order.length);
      order.forEach((lit, i) => (lit.visible = i < count));
      doorLight.visible = count > order.length / 2;
    },
  };
}

function drawBricks(g: Graphics) {
  const { left, right, roof, ground } = FRONT;
  const rng = createRng(1984);
  g.rect(left, roof, right - left, ground - roof).fill(MORTAR);
  const shades = BRICKS.map(() => [] as [x: number, y: number, w: number][]);
  for (let y = roof, row = 0; y < ground; y += BRICK.h, row++) {
    for (let x = left - (row % 2 ? BRICK.w / 2 : 0); x < right; x += BRICK.w) {
      const from = Math.max(left, x);
      shades[int(rng, 0, BRICKS.length - 1)]!.push([from + 1, y + 1, Math.min(right, x + BRICK.w) - from - 2]);
    }
  }
  shades.forEach((bricks, i) => {
    for (const [x, y, w] of bricks) g.rect(x, y, w, BRICK.h - 2);
    g.fill(BRICKS[i]!);
  });
  // Here and there one that has seen more weather.
  for (const bricks of shades) for (const [x, y, w] of bricks) if (chance(rng, 0.06)) g.rect(x, y, w, BRICK.h - 2);
  g.fill({ color: 0x120c18, alpha: 0.35 });
  g.rect(left, roof, 26, ground - roof).fill({ color: 0x0a0814, alpha: 0.3 }).rect(right - 4, roof, 4, ground - roof).fill({ color: 0xb9a6d8, alpha: 0.35 });
}

/** Cornice, the band over the ground floor, and its rough stones. */
function drawStone(g: Graphics) {
  const { left, right, roof, ground } = FRONT;
  const w = right - left;
  const band = (y: number, h: number, out: number) => {
    g.rect(left - out, y, w + 2 * out, h).fill(STONE).rect(left - out, y, w + 2 * out, 3).fill(shade(STONE, 0.4)).rect(left - out, y + h - 4, w + 2 * out, 4).fill(shade(STONE, -0.4));
    g.rect(left, y + h, w, 12).fill({ color: 0x0a0814, alpha: 0.4 });
  };
  g.rect(left, HALL_Y, w, ground - HALL_Y).fill(shade(STONE, -0.45));
  for (let y = HALL_Y + 34, row = 0; y < ground; y += 34, row++) {
    g.moveTo(left, y).lineTo(right, y);
    for (let x = left + (row % 2 ? 50 : 100); x < right; x += 100) g.moveTo(x, y - 34).lineTo(x, y);
  }
  g.stroke({ width: 2.5, color: shade(STONE, -0.65) });
  band(roof, 26, 12);
  for (let x = left + 16; x < right - 10; x += 34) g.rect(x, roof + 26, 14, 11);
  g.fill(shade(STONE, -0.2));
  band(HALL_Y - 14, 16, 6);
}

/** A sash window without light, under an arch of bricks. */
function drawWindow(g: Graphics, x: number, y: number) {
  const { w, h } = WINDOW;
  const left = x - w / 2;
  for (let i = -4; i <= 4; i++) g.poly([x + i * 9.4 - 4, y - 2, x + i * 9.4 + 4, y - 2, x + i * 11.4 + 4.6, y - 20, x + i * 11.4 - 4.6, y - 20]);
  g.fill(shade(BRICKS[1]!, 0.16));
  g.rect(left - 6, y - 3, w + 12, h + 8).fill(FRAME).rect(left, y + 3, w, h - 3).fill(PANE);
  g.poly([left + 6, y + h, left + 34, y + 3, left + 50, y + 3, left + 22, y + h]).fill({ color: 0x3a4680, alpha: 0.35 });
  drawSashes(g, x, y);
  g.rect(left - 12, y + h + 3, w + 24, 9).fill(STONE).rect(left - 12, y + h + 3, w + 24, 2.5).fill(shade(STONE, 0.4)).rect(left - 8, y + h + 12, w + 16, 6).fill({ color: 0x0a0814, alpha: 0.4 });
}

function drawSashes(g: Graphics, x: number, y: number) {
  const { w, h } = WINDOW;
  g.rect(x - w / 2, y + h * 0.48, w, 5).rect(x - 2, y + 3, 4, h - 3).fill(FRAME);
}

let lamplight: FillGradient | undefined;

/** The same window with light in it: a wall in one bold colour, a lamp, and something at the sill. */
function drawRoom(g: Graphics, x: number, y: number, color: number, look: number) {
  const { w, h } = WINDOW;
  const [left, bottom] = [x - w / 2, y + h];
  lamplight ??= verticalFade(WARM, 0.6, WARM, 0.05);
  g.rect(left, y + 3, w, h - 3).fill(shade(color, 0.16)).rect(left, y + 3, w, h - 3).fill(lamplight);
  g.rect(x - 1, y + 3, 2, 14).fill(FRAME).poly([x - 6, y + 17, x + 6, y + 17, x + 14, y + 28, x - 14, y + 28]).fill(shade(CREAM, -0.1)).circle(x, y + 29, 5).fill(0xfffbe6);
  if (look % 3 === 0) {
    // Curtains.
    for (const side of [-1, 1]) g.poly([x + side * w * 0.5, y + 3, x + side * w * 0.12, y + 3, x + side * w * 0.32, y + h * 0.55, x + side * w * 0.36, bottom, x + side * w * 0.5, bottom]);
    g.fill({ color: shade(color, -0.35), alpha: 0.9 });
  } else if (look % 3 === 1) {
    // A plant.
    g.poly([x - 26, bottom - 16, x - 8, bottom - 16, x - 11, bottom, x - 23, bottom]).fill(shade(color, -0.55));
    for (const [dx, dy] of [[-28, -40], [-17, -48], [-6, -38]] as const) g.moveTo(x - 17, bottom - 16).quadraticCurveTo(x - 17, bottom + dy + 8, x + dx, bottom + dy);
    g.stroke({ width: 5, color: 0x2c4a3c, cap: 'round' });
  } else {
    // A picture on the wall, and the back of a chair.
    g.rect(x + 9, y + 38, 20, 15).fill(shade(color, -0.4)).rect(x + 12, y + 41, 14, 9).fill(shade(CREAM, -0.2));
    g.roundRect(x - 27, bottom - 34, 26, 40, 7).fill(shade(color, -0.5));
  }
  drawSashes(g, x, y);
  g.rect(left - 12, bottom + 3, w + 24, 3).fill({ color: WARM, alpha: 0.6 });
}

function drawDoor(g: Graphics) {
  const { x, w, h } = DOOR;
  const top = FRONT.ground - h;
  g.rect(x - w / 2 - 12, top - 10, w + 24, h + 10).fill(STONE).rect(x - w / 2 - 12, top - 10, w + 24, 3).fill(shade(STONE, 0.4));
  g.rect(x - w / 2, top, w, h).fill(0x233b50).rect(x - 1.5, top, 3, h).fill(0x101c28);
  for (const side of [-1, 1]) {
    g.roundRect(x + side * w * 0.25 - 13, top + 10, 26, 32, 3).fill(0x16202e).roundRect(x + side * w * 0.25 - 13, top + 52, 26, 30, 3).fill(0x1b2e40);
    g.circle(x + side * 7, top + 50, 2.8).fill(AMBER);
  }
}

/** The lamp over the door, and what it shines on. */
function drawDoorLight(g: Graphics) {
  const { x, w, h } = DOOR;
  const { ground } = FRONT;
  const top = ground - h;
  drawGlow(g, x, top - 4, 190, WARM);
  traceArc(g, x, top - 12, 12, Math.PI, 2 * Math.PI).fill(0xfff3c8);
  for (const side of [-1, 1]) g.roundRect(x + side * w * 0.25 - 13, top + 10, 26, 32, 3);
  g.fill(0xf2c46c);
  g.poly([x - w / 2 - 10, ground, x + w / 2 + 10, ground, x + w * 1.25, ground + 40, x - w * 1.25, ground + 40]).fill({ color: WARM, alpha: 0.22 });
}
