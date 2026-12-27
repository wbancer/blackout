import { Container, Graphics, type Text } from 'pixi.js';
import { createText, drawGlow, shade } from './paint';

const NAME = [...'BLACKOUT'];
const NEON = 0xffb84d;
const DEAD = 0x262c42;
const LETTER_W = 122;
const SIZE = 128;
export const SIGN_W = NAME.length * LETTER_W + 40;
export const SIGN_H = 168;
export const LETTERS = NAME.length;

/** The name of the game in neon, on a board. The origin is its middle. */
export function createNeonSign() {
  const view = new Container();
  view.addChild(new Graphics().roundRect(-SIGN_W / 2, -SIGN_H / 2, SIGN_W, SIGN_H, 12).fill(0x0b0f20).stroke({ width: 5, color: shade(DEAD, 0.1) }));
  const letters = NAME.map((char, i) => {
    const [dead, neon] = [DEAD, 0xffe9c2].map((fill) => {
      const text = createText({ fontSize: SIZE, fontWeight: 'bold', fill, stroke: { color: fill === DEAD ? shade(DEAD, -0.4) : NEON, width: 6 } });
      text.text = char;
      text.anchor.set(0.5);
      return text;
    }) as [Text, Text];
    const glow = new Graphics();
    drawGlow(glow, 0, 0, 150, NEON);
    glow.blendMode = 'add';
    for (const part of [dead, neon, glow]) part.x = (i + 0.5) * LETTER_W - (NAME.length * LETTER_W) / 2;
    return { dead, neon, glow };
  });
  // The light of a letter falls on what is dead beside it, but not on its neighbours that shine themselves.
  view.addChild(...letters.map((l) => l.dead), ...letters.map((l) => l.glow), ...letters.map((l) => l.neon));
  return {
    view,
    /** `levelOf`: how bright a letter is, from 0 to 1. */
    light(levelOf: (letter: number) => number) {
      letters.forEach(({ neon, glow }, i) => {
        neon.alpha = glow.alpha = levelOf(i);
        neon.visible = glow.visible = neon.alpha > 0;
      });
    },
  };
}
