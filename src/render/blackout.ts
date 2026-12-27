import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { createBackdrop } from './backdrop';
import { lettersLeft, lightsLeft } from './lights-out';
import { createNeonSign, LETTERS, SIGN_W } from './neon-sign';

const STEEL = 0x10152a;
/** Of all windows, so many have light at first. */
const LIT = 0.42;
const SIGN_Y = 292;

/** The city by night whose lights go out window by window, and at last the sign with the name of the game. */
export function createBlackout() {
  const view = new Container();
  const city = createBackdrop(WORLD_H, undefined, LIT);
  const sign = createNeonSign();
  sign.view.position.set(WORLD_W / 2, SIGN_Y);
  const scaffold = new Graphics();
  const [left, right] = [(WORLD_W - SIGN_W) / 2 + 60, (WORLD_W + SIGN_W) / 2 - 60];
  for (const x of [left, WORLD_W / 2 - 160, WORLD_W / 2 + 160, right]) scaffold.rect(x - 5, SIGN_Y, 10, WORLD_H - SIGN_Y);
  scaffold.fill(STEEL);
  for (let x = left; x < right - 20; x += 100) scaffold.moveTo(x, SIGN_Y + 90).lineTo(x + 100, SIGN_Y + 190).moveTo(x + 100, SIGN_Y + 90).lineTo(x, SIGN_Y + 190);
  scaffold.stroke({ width: 3, color: STEEL });
  // It stands behind the two nearer rows of houses.
  city.view.addChildAt(scaffold, city.view.children.length - 2);
  view.addChild(city.view, sign.view);
  return {
    view,
    update(seconds: number) {
      city.scroll(0, seconds);
      city.light(lightsLeft(city.groups, seconds));
      const left = lettersLeft(LETTERS, seconds);
      // The one that goes next flickers.
      const flicker = left < LETTERS ? 0.55 + 0.45 * Math.sign(Math.sin(seconds * 47)) : 1;
      sign.light((i) => (i >= left ? 0 : i === left - 1 ? flicker : 1));
    },
  };
}
