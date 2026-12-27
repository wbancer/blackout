import { Container, Graphics, type FillGradient } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { COLUMNS, markerX } from '../ui/menu-layout';
import { createStandIn } from './actors/stand-in';
import { createBackdrop } from './backdrop';
import { createBrickHouse, FRONT } from './brick-house';
import { LIVE_STROKES } from './corridor';
import { createNeonSign, LETTERS, SIGN_H, SIGN_W } from './neon-sign';
import { CABLE_LIVE, drawGlow, drawStrip, shade, verticalFade } from './paint';
import { cityLight, neonLevel } from './title-plan';

/** Raises the moon over the menu. */
const SKY_SCROLL = 240;
/** Of all windows of the city, so many can have light. */
const CITY_LIT = 0.34;
const MIDDLE = (FRONT.left + FRONT.right) / 2;
const SIGN_Y = 256;
const STEEL = 0x39415c;
const NEON = 0xffb84d;
/** The electrician stands on the roof, under the sign. */
const MAN = { x: MIDDLE + 212, scale: 1.6 };
const PAVEMENT = 0x2f3346;
const CABLE_X = FRONT.left + 22;
/** It runs along the street to the menu. */
const CABLE_Y = COLUMNS.title.cableFrom;
const MENU_X = markerX('title');

let signLight: FillGradient | undefined;
let asphalt: FillGradient | undefined;

/** The city by night, and a brick house with the name of the game on its roof. The light comes on, letter by letter. */
export function createTitleScene() {
  const view = new Container();
  const city = createBackdrop(WORLD_H + SKY_SCROLL, { x1: FRONT.left, x2: FRONT.right, top: FRONT.roof }, CITY_LIT);
  const house = createBrickHouse();
  const sign = createNeonSign();
  sign.view.position.set(MIDDLE, SIGN_Y);
  /** What the sign throws on the roof and the wall below it. */
  signLight ??= verticalFade(NEON, 0.34, NEON, 0);
  const shine = new Graphics().rect(FRONT.left, FRONT.roof, FRONT.right - FRONT.left, 210).fill(signLight);
  shine.blendMode = 'add';
  const man = createStandIn();
  const person = new Container();
  person.position.set(MAN.x, FRONT.roof);
  person.scale.set(MAN.scale);
  person.addChild(new Graphics().ellipse(0, 1, 22, 4).fill({ color: 0x05060c, alpha: 0.5 }), man.view);
  view.addChild(city.view, drawScaffold(), house.view, drawStreet(), shine, drawCable(), sign.view, person);

  let time = 0;
  return {
    view,
    update(seconds: number) {
      time += seconds;
      city.scroll(SKY_SCROLL, time);
      city.light(Math.floor(city.groups * cityLight(time)));
      house.light(cityLight(time));
      sign.light((i) => neonLevel(i, time));
      shine.alpha = Array.from({ length: LETTERS }, (_, i) => neonLevel(i, time)).reduce((sum, level) => sum + level) / LETTERS;
      man.show({}, seconds);
    },
    destroy: () => view.destroy({ children: true }),
  };
}

/** What holds the sign up. */
function drawScaffold(): Graphics {
  const g = new Graphics();
  const bottom = SIGN_Y + SIGN_H / 2;
  const [left, right] = [MIDDLE - SIGN_W / 2 + 60, MIDDLE + SIGN_W / 2 - 60];
  const legs = [left, MIDDLE - 160, MIDDLE + 160, right];
  for (let i = 0; i < 3; i += 2) g.moveTo(legs[i]!, bottom).lineTo(legs[i + 1]!, FRONT.roof).moveTo(legs[i + 1]!, bottom).lineTo(legs[i]!, FRONT.roof);
  g.stroke({ width: 4, color: shade(STEEL, -0.3) });
  for (const x of legs) g.rect(x - 6, bottom - 10, 12, FRONT.roof - bottom + 10).fill(STEEL).rect(x + 2, bottom, 3, FRONT.roof - bottom).fill(shade(STEEL, 0.35));
  return g;
}

function drawStreet(): Graphics {
  const { ground } = FRONT;
  asphalt ??= verticalFade(PAVEMENT, 1, shade(PAVEMENT, -0.6), 1);
  const g = new Graphics().rect(0, ground, WORLD_W, WORLD_H - ground).fill(asphalt);
  g.rect(0, ground, WORLD_W, 3).fill(shade(PAVEMENT, 0.35));
  for (let x = 48; x < WORLD_W; x += 96) g.rect(x, ground + 3, 2, 24);
  return g.rect(0, ground + 27, WORLD_W, 3).fill(shade(PAVEMENT, -0.55));
}

/** The live cable from the street to the sign, which also feeds the menu. */
function drawCable(): Graphics {
  const g = new Graphics();
  const [top, sign] = [SIGN_Y + SIGN_H / 4, MIDDLE - SIGN_W / 2];
  drawStrip(g, CABLE_X, top, CABLE_X, CABLE_Y, 30, CABLE_LIVE);
  drawStrip(g, CABLE_X, CABLE_Y, MENU_X, CABLE_Y, 30, CABLE_LIVE);
  for (const x of [CABLE_X, MENU_X]) drawGlow(g, x, CABLE_Y, 44, CABLE_LIVE);
  for (const style of LIVE_STROKES) {
    g.moveTo(sign, top).lineTo(CABLE_X, top).lineTo(CABLE_X, CABLE_Y).lineTo(MENU_X, CABLE_Y);
    g.stroke({ ...style, join: 'round' });
  }
  for (let y = FRONT.roof + 60; y < CABLE_Y; y += 120) g.roundRect(CABLE_X - 11, y, 22, 9, 2).fill(0x4b5162).rect(CABLE_X - 10, y + 1, 20, 2).fill(0x8a93a8);
  return g;
}
