import { Container, Graphics } from 'pixi.js';
import { createText, CREAM, LIVE_GREEN, shade } from './paint';

const LOCKED = 0x23366e;
const OPEN = 0x14603a;

/** Enamel plate with a building number: blue as long as there is no way in, or no current, and then green. */
export function createSign(number: number, x: number, y: number, size: number, open: boolean): Container {
  const view = new Container();
  view.position.set(x, y);
  const plate = open ? OPEN : LOCKED;
  const w = signWidth(number, size);
  const g = new Graphics().roundRect(-w / 2, -size / 2, w, size, 7).fill(shade(plate, -0.45));
  g.roundRect(-w / 2, -size / 2, w, size - 2.5, 7).fill(plate);
  g.roundRect(-w / 2 + 3.5, -size / 2 + 3.5, w - 7, size - 9, 5).stroke({ width: 2.5, color: open ? LIVE_GREEN : CREAM });
  const text = createText({ fontSize: size * (number > 9 ? 0.66 : 0.74), fontWeight: 'bold', fill: open ? 0xe9ffef : 0xffffff });
  text.text = String(number);
  text.anchor.set(0.5);
  view.addChild(g, text);
  return view;
}

export const signWidth = (number: number, size: number): number => size * (number > 9 ? 1.35 : 1.2);
