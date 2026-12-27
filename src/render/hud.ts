import { Container, Graphics } from 'pixi.js';
import { isNews, LOW_CHARGE } from '../sim/battery';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { GameState, Stage } from '../sim/game';
import { drawHead } from './actors/player';
import { BAR_H, createLabel } from './bar';
import { createHouseStatus } from './house-status';
import { createMeter } from './meter';
import { AMBER, CREAM, createText, LIVE_GREEN } from './paint';
import { createSewerStatus } from './sewer-status';

const BAR = 0x4a2b08;
/** Left edges of the items, from left to right. */
const LIVES_X = 204;
const METER_X = 320;
/** Between two items. */
const GAP = 26;
/** Middle of the message, and of the hints below it, which have two lines. */
const STATUS_Y = 23;
const HINTS_Y = 66;
/** Units of charge used up between two flashes of a low battery: half a second. */
const BLINK = 14;

/** What the bar says about the battery, if anything. */
function batteryNews({ player, charge }: Stage): string | null {
  if (player.deathCause === 'battery') return 'Battery empty!';
  return isNews(charge) ? 'Battery low!' : null;
}

export function createHud() {
  const view = new Container();
  const houseStatus = createHouseStatus();
  const sewerStatus = createSewerStatus();
  const lives = createLabel(LIVES_X + 58, BAR_H / 2 - 2, 38, CREAM);
  const head = new Graphics();
  drawHead(head, 0);
  head.scale.set(1.75);
  head.position.set(LIVES_X + 10, 24);
  const meter = createMeter(6, 'KWH');
  meter.view.x = METER_X;
  const battery = createMeter(4, 'BATTERY');
  battery.view.x = METER_X + meter.width + GAP;
  const statusX = battery.view.x + battery.width + GAP;
  const status = createLabel(statusX, STATUS_Y, 28, AMBER);
  const hints = createLabel(statusX, HINTS_Y, 20, CREAM);
  hints.style.lineHeight = 24;
  const bar = new Graphics().rect(0, 0, WORLD_W, BAR_H).fill(BAR).rect(0, BAR_H - 4, WORLD_W, 4).fill(AMBER);
  const overlay = createOverlay();
  const items = new Container();
  items.addChild(bar, houseStatus.view, sewerStatus.view, head, lives, meter.view, battery.view, status, hints);
  view.addChild(items, overlay.view);

  return {
    view,
    update(state: GameState, seconds: number) {
      const { stage } = state;
      // Nothing of that matters any more in the ending.
      items.visible = state.status !== 'won';
      lives.text = String(state.lives);
      meter.update(state.score);
      // It shows nothing left only when that is so.
      battery.update(Math.ceil(stage.charge), stage.charge < LOW_CHARGE && stage.charge % BLINK < BLINK / 2);
      houseStatus.view.visible = stage.kind === 'house';
      sewerStatus.view.visible = stage.kind === 'sewer';
      const news = batteryNews(stage);
      hints.text = stage.kind === 'house' ? houseStatus.hints : sewerStatus.hints;
      status.text = stage.kind === 'house' ? houseStatus.update(stage, seconds, news) : sewerStatus.update(stage, seconds, news);
      overlay.update(state);
    },
  };
}

/** How much higher they stand in the ending: over the roofs. */
const ENDING_RISE = 340;

/** Title and prompt shown while the game waits for Space. */
function overlayText({ status, houses, houseIndex }: GameState): [title: string, prompt: string] | null {
  switch (status) {
    case 'playing':
      return null;
    case 'houseComplete':
      return [`House ${houses[houseIndex]!.number} complete`, 'Space: down into the sewer'];
    case 'gameOver':
      return ['Game over', 'Space: new game'];
    case 'won':
      return ['All houses are live!', 'Space: new game'];
  }
}

function createOverlay() {
  const view = new Container();
  const panel = new Graphics()
    .rect(0, 0, WORLD_W, WORLD_H)
    .fill({ color: 0x05070f, alpha: 0.55 })
    .roundRect(WORLD_W / 2 - 440, WORLD_H / 2 - 150, 880, 300, 18)
    .fill(BAR)
    .stroke({ width: 5, color: AMBER });
  view.addChild(panel);
  const line = (dy: number, fontSize: number, fill: number, fontWeight: 'bold' | 'normal') => {
    const text = createText({ fontSize, fill, fontWeight });
    text.anchor.set(0.5);
    text.position.set(WORLD_W / 2, WORLD_H / 2 + dy);
    view.addChild(text);
    return text;
  };
  const title = line(-72, 72, CREAM, 'bold');
  const score = line(16, 44, LIVE_GREEN, 'bold');
  const prompt = line(88, 34, AMBER, 'normal');

  return {
    view,
    update(state: GameState) {
      const text = overlayText(state);
      const isEnding = state.status === 'won';
      // The last words come when all is lit.
      view.visible = text !== null && !(isEnding && state.lockedFor > 0);
      panel.visible = !isEnding;
      view.y = isEnding ? -ENDING_RISE : 0;
      if (!text) return;
      [title.text, prompt.text] = text;
      score.text = `Score ${state.score}`;
      prompt.visible = state.lockedFor === 0;
    },
  };
}
