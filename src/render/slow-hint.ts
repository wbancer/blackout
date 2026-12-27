import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { AMBER, CREAM, createText } from './paint';

const SHOWN_SECONDS = 8;
const FADE_SECONDS = 0.5;
const [W, H] = [620, 56];

/** What helps a slow game, at the lower edge of the screen for some seconds. */
export function createSlowHint() {
  const text = createText({ fontSize: 27, fontWeight: 'bold', fill: CREAM });
  text.text = 'Runs slowly? Settings > Graphics: Low';
  text.anchor.set(0.5);
  const view = new Container();
  view.addChild(new Graphics().roundRect(-W / 2, -H / 2, W, H, 14).fill({ color: 0x0b0f20, alpha: 0.88 }).stroke({ width: 3, color: AMBER }), text);
  view.position.set(WORLD_W / 2, WORLD_H - 52);
  view.visible = false;
  let left = 0;
  return {
    view,
    show() {
      left = SHOWN_SECONDS;
    },
    hide() {
      left = 0;
    },
    update(seconds: number) {
      left = Math.max(0, left - seconds);
      view.visible = left > 0;
      view.alpha = Math.min(1, left / FADE_SECONDS);
    },
  };
}
