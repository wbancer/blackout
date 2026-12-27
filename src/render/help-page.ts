import { Container, Graphics } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { HELP, type HelpPicture } from '../ui/help';
import type { Words } from '../ui/words';
import { HOUSE_PICTURES } from './help-house';
import { SEWER_PICTURES } from './help-sewer';
import type { Page } from './menu-view';
import { AMBER, CREAM, createText } from './paint';

const EDGE = 70;
const TOP = 176;
const BOTTOM = 872;
const GAP = 26;
const ROWS = 2;
/** Room for two lines below each picture. */
const TEXT_H = 92;
const CONTROLS_Y = 134;

/** A piece of the game as it is seen on a card. */
export interface HelpScene {
  /** In level coordinates. */
  view: Container;
  /** What is seen of it: the middle, the lower edge, and so many units in height. */
  x: number;
  bottom: number;
  h: number;
  /** `time`: since the page was opened. */
  update(time: number, seconds: number): void;
}

const PICTURES: Record<HelpPicture, () => HelpScene> = { ...HOUSE_PICTURES, ...SEWER_PICTURES };

/** One page of How to play: cards with a piece of the game, and one line below each. */
export function createHelpPage(page: number, words: Words): Page {
  const view = new Container();
  const controls = createText({ fontSize: 28, fontWeight: 'bold', fill: AMBER });
  controls.text = words.controls;
  controls.anchor.set(0, 0.5);
  controls.position.set(EDGE, CONTROLS_Y);
  view.addChild(controls);

  const { cards } = HELP[page]!;
  const columns = cards.length / ROWS;
  const w = (WORLD_W - 2 * EDGE - (columns - 1) * GAP) / columns;
  const step = (BOTTOM - TOP) / ROWS;
  const h = step - TEXT_H;
  const scenes = cards.map(({ picture, text }, i) => {
    const card = new Container();
    card.position.set(EDGE + (i % columns) * (w + GAP), TOP + Math.floor(i / columns) * step);
    const scene = PICTURES[picture]();
    const scale = h / scene.h;
    scene.view.scale.set(scale);
    scene.view.position.set(w / 2 - scene.x * scale, h - scene.bottom * scale);
    const shape = () => new Graphics().roundRect(0, 0, w, h, 12);
    const mask = shape().fill(0xffffff);
    scene.view.mask = mask;
    const line = createText({ fontSize: 28, fill: CREAM, wordWrap: true, wordWrapWidth: w, lineHeight: 34 });
    line.text = text(words.keys);
    line.position.set(2, h + 8);
    card.addChild(shape().fill(0x10131f), scene.view, mask, shape().stroke({ width: 3, color: 0x59607a }), line);
    view.addChild(card);
    return scene;
  });

  let time = 0;
  return {
    view,
    update(seconds) {
      time += seconds;
      for (const scene of scenes) scene.update(time, seconds);
    },
  };
}
