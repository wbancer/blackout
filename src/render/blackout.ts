import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { createBackdrop } from './backdrop';
import { lettersLeft, lightsLeft } from './lights-out';
import { createText, drawGlow, shade } from './paint';

const NAME = [...'BLACKOUT'];
const NEON = 0xffb84d;
const DEAD = 0x262c42;
const STEEL = 0x10152a;
/** Of all windows, so many have light at first. */
const LIT = 0.42;
const SIGN = { y: 292, letterW: 122, h: 168, size: 128 };

/** The city by night whose lights go out window by window, and at last the sign with the name of the game. */
export function createBlackout() {
  const view = new Container();
  const city = createBackdrop(WORLD_H, undefined, LIT);
  const [w, left] = [NAME.length * SIGN.letterW + 40, (WORLD_W - NAME.length * SIGN.letterW) / 2];
  const [scaffold, frame] = [new Graphics(), new Graphics()];
  for (const x of [left + 40, WORLD_W / 2 - 160, WORLD_W / 2 + 160, WORLD_W - left - 40]) scaffold.rect(x - 5, SIGN.y, 10, WORLD_H - SIGN.y);
  scaffold.fill(STEEL);
  for (let x = left + 40; x < WORLD_W - left - 60; x += 100) scaffold.moveTo(x, SIGN.y + 90).lineTo(x + 100, SIGN.y + 190).moveTo(x + 100, SIGN.y + 90).lineTo(x, SIGN.y + 190);
  scaffold.stroke({ width: 3, color: STEEL });
  // It stands behind the two nearer rows of houses.
  city.view.addChildAt(scaffold, city.view.children.length - 2);
  frame.roundRect((WORLD_W - w) / 2, SIGN.y - SIGN.h / 2, w, SIGN.h, 12).fill(0x0b0f20).stroke({ width: 5, color: shade(DEAD, 0.1) });
  view.addChild(city.view, frame);
  const letters = NAME.map((char, i) => {
    const [dead, neon] = [DEAD, 0xffe9c2].map((fill) => {
      const text = createText({ fontSize: SIGN.size, fontWeight: 'bold', fill, stroke: { color: fill === DEAD ? shade(DEAD, -0.4) : NEON, width: 6 } });
      text.text = char;
      text.anchor.set(0.5);
      return text;
    }) as [ReturnType<typeof createText>, ReturnType<typeof createText>];
    const glow = new Graphics();
    drawGlow(glow, 0, 0, 150, NEON);
    glow.blendMode = 'add';
    for (const part of [dead, neon, glow]) part.position.set(left + (i + 0.5) * SIGN.letterW, SIGN.y);
    return { dead, neon, glow };
  });
  // The light of a letter falls on what is dead beside it, but not on its neighbours that shine themselves.
  view.addChild(...letters.map((l) => l.dead), ...letters.map((l) => l.glow), ...letters.map((l) => l.neon));
  return {
    view,
    update(seconds: number) {
      city.scroll(0, seconds);
      city.light(lightsLeft(city.groups, seconds));
      const left = lettersLeft(letters.length, seconds);
      letters.forEach(({ neon, glow }, i) => {
        neon.visible = glow.visible = i < left;
        // The one that goes next flickers.
        neon.alpha = glow.alpha = left < letters.length && i === left - 1 ? 0.55 + 0.45 * Math.sign(Math.sin(seconds * 47)) : 1;
      });
    },
  };
}
