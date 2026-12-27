import { Container, Graphics, type Text } from 'pixi.js';
import type { Score } from '../high-scores';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { HELP } from '../ui/help';
import { entriesOf, type Entry, type Facts, type Menu, type Screen, type ScreenName } from '../ui/menu';
import { boxOf, COLUMNS, markerX } from '../ui/menu-layout';
import { noteOf, WORDS, type Device } from '../ui/words';
import { LIVE_STROKES } from './corridor';
import { createHelpPage } from './help-page';
import { AMBER, CABLE_LIVE, CREAM, createText, drawGlow, drawStrip } from './paint';
import { createScoreTable } from './score-table';
import { createSign } from './sign';

const NIGHT = 0x04060f;
/** How dark the veil is over what is behind a menu. */
const VEIL: Record<ScreenName, number> = { title: 0, houses: 0.9, help: 0.94, scores: 0.9, settings: 0.9, pause: 0.74 };
const HEADINGS: Record<ScreenName, string> = { title: '', houses: 'Start from house', help: 'How to play', scores: 'High scores', settings: 'Settings', pause: 'Pause' };
const NOTE_Y = 1046;
const [DIM, LOCKED] = [0xb3b0c0, 0x7d8299];
const DEAD_CABLE = 0x6a3562;
const PLATE = 0x20232c;
/** From the cable to the socket in front of the words. */
const SOCKET = { dx: 52, size: 30 };
/** Units per second at which the current is seen to run along the cable. */
const CURRENT = 700;

/** Part of a page that moves. */
export interface Page {
  view: Container;
  update?(seconds: number): void;
}

function createLine(text: string, x: number, y: number, fontSize: number, fill: number): Text {
  const line = createText({ fontSize, fill, fontWeight: 'bold', stroke: { color: NIGHT, width: 8, join: 'round' } });
  line.text = text;
  line.anchor.set(0, 0.5);
  line.position.set(x, y);
  return line;
}

/** All that is seen of the menus. It is built anew only when something else is to be read. */
export function createMenuView() {
  const view = new Container();
  const veil = new Graphics().rect(0, 0, WORLD_W, WORLD_H).fill(NIGHT);
  const [cable, current] = [new Graphics(), new Graphics()];
  const content = new Container();
  view.addChild(veil, cable, current, content);
  let page: Page | null = null;
  let shown = '';
  let time = 0;

  function build(top: Screen, entries: Entry[], device: Device, scores: readonly Score[]) {
    const { screen, chosen } = top;
    const { x, headingY } = COLUMNS[screen];
    for (const old of content.removeChildren()) old.destroy({ children: true });
    page = screen === 'help' ? createHelpPage(top.page, WORDS[device]) : screen === 'scores' ? { view: createScoreTable(scores) } : null;
    if (page) content.addChild(page.view);
    const heading = screen === 'help' ? `${HEADINGS.help}: ${HELP[top.page]!.title}` : HEADINGS[screen];
    content.addChild(createLine(heading, screen === 'help' ? 70 : x, headingY, 68, CREAM));
    entries.forEach((entry, i) => content.addChild(createEntry(entry, screen, i, i === chosen)));
    const note = createLine(noteOf(screen, device), x, NOTE_Y, 24, DIM);
    content.addChild(note);
    drawCable(cable, screen, entries, chosen);
  }

  return {
    view,
    update(menu: Menu, facts: Facts, device: Device, scores: readonly Score[], seconds: number) {
      const top = menu.at(-1);
      view.visible = top !== undefined;
      if (!top) return;
      time += seconds;
      const entries = entriesOf(top, facts);
      const now = JSON.stringify([top, entries, device, scores]);
      if (now !== shown) build(top, entries, device, scores);
      shown = now;
      veil.alpha = VEIL[top.screen];
      veil.visible = veil.alpha > 0;
      page?.update?.(seconds);
      drawCurrent(current, top, time);
    },
  };
}

function createEntry({ label, value, house, isLocked }: Entry, screen: ScreenName, index: number, isChosen: boolean): Container {
  const { x, y, w, h } = boxOf(screen, index);
  const middle = y + h / 2;
  const { fontSize } = COLUMNS[screen];
  const view = new Container();
  const color = isLocked ? LOCKED : isChosen ? 0xffffff : DIM;
  let left = x;
  if (house !== undefined) {
    const sign = createSign(house, x + 34, middle, 52, !isLocked);
    sign.alpha = isLocked ? 0.55 : 1;
    view.addChild(sign);
    left += 90;
  }
  view.addChild(createLine(label, left, middle, fontSize, color));
  if (isLocked) {
    const lock = new Graphics().arc(0, -5, 8, Math.PI, 2 * Math.PI).stroke({ width: 4, color: LOCKED }).roundRect(-13, -5, 26, 20, 4).fill(LOCKED).circle(0, 4, 3.2).fill(NIGHT);
    lock.position.set(left + 250, middle);
    view.addChild(lock);
  }
  if (value !== undefined) {
    const text = createLine(isChosen ? `‹  ${value}  ›` : value, x + w - (isChosen ? 0 : 44), middle, fontSize, isChosen ? AMBER : DIM);
    text.anchor.x = 1;
    view.addChild(text);
  }
  return view;
}

const middleOf = (screen: ScreenName, index: number) => {
  const { y, h } = boxOf(screen, index);
  return y + h / 2;
};

/** The way of the cable up to the socket of an entry. */
function traceWay(g: Graphics, screen: ScreenName, index: number, from = COLUMNS[screen].cableFrom): Graphics {
  const [x, y] = [markerX(screen), middleOf(screen, index)];
  return g.moveTo(x, from).lineTo(x, y).lineTo(x + SOCKET.dx, y);
}

/** Each entry has a socket. The cable is live up to that of the chosen one. */
function drawCable(g: Graphics, screen: ScreenName, entries: Entry[], chosen: number) {
  const x = markerX(screen);
  const { cableFrom } = COLUMNS[screen];
  g.clear();
  entries.forEach(({ isLocked }, i) => isLocked || traceWay(g, screen, i));
  g.stroke({ width: 7, color: 0x1c1024 });
  entries.forEach(({ isLocked }, i) => isLocked || traceWay(g, screen, i));
  g.stroke({ width: 4, color: DEAD_CABLE });
  const y = middleOf(screen, chosen);
  drawStrip(g, x, y, x, cableFrom, 34, CABLE_LIVE);
  drawGlow(g, x + SOCKET.dx, y, 70, CABLE_LIVE);
  for (const style of LIVE_STROKES) traceWay(g, screen, chosen).stroke({ ...style, join: 'round' });
  entries.forEach(({ isLocked }, i) => {
    if (isLocked) return;
    const [sx, sy] = [x + SOCKET.dx, middleOf(screen, i)];
    const { size } = SOCKET;
    const isLive = i === chosen;
    g.roundRect(sx - size / 2, sy - size / 2, size, size, 6).fill(PLATE).stroke({ width: 3, color: isLive ? 0xffe3fa : 0x59607a });
    if (isLive) g.roundRect(sx - 8, sy - 8, 16, 16, 3).fill(CABLE_LIVE);
    else g.rect(sx - 6, sy - 6, 4, 12).rect(sx + 2, sy - 6, 4, 12).fill(0x59607a);
  });
}

/** Bright spots that run along the live part. */
function drawCurrent(g: Graphics, { screen, chosen }: Screen, time: number) {
  const { cableFrom } = COLUMNS[screen];
  const [x, y] = [markerX(screen), middleOf(screen, chosen)];
  const length = cableFrom - y;
  g.clear();
  const at = (time * CURRENT) % (length + 500);
  if (at < length) g.roundRect(x - 2, cableFrom - at, 4, Math.min(46, at), 2).fill(0xffffff);
}
