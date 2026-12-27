import { Container, Graphics } from 'pixi.js';
import { isNews, LOW_CHARGE } from '../sim/battery';
import { WORLD_W } from '../sim/constants';
import type { GameState, Stage } from '../sim/game';
import type { Words } from '../ui/words';
import { drawHead } from './actors/player';
import { BAR_H, createLabel } from './bar';
import { createHouseStatus } from './house-status';
import { createMeter } from './meter';
import { createOverlay } from './overlay';
import { ALARM, AMBER, CREAM, LIVE_GREEN } from './paint';
import { createPanel } from './panel';
import { createSewerStatus } from './sewer-status';

/** Left edges of the items, from left to right. */
const LIVES_X = 204;
const METER_X = 320;
/** Between two items. */
const GAP = 26;
const TEXT_GAP = 14;
/** Middle of the message, and of the hints below it, which have two lines. */
const STATUS_Y = 23;
const HINTS_Y = 66;
/** Seconds for which the lives stand out after one was won or lost. */
const FLASH_SECONDS = 0.9;
const HEAD_SCALE = 1.75;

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
  head.scale.set(HEAD_SCALE);
  head.position.set(LIVES_X + 10, 24);
  const meter = createMeter(6, 'KWH');
  meter.view.x = METER_X;
  const battery = createMeter(4, 'BATTERY');
  battery.view.x = METER_X + meter.width + GAP;
  const statusX = battery.view.x + battery.width + GAP;
  const status = createLabel(statusX + TEXT_GAP, STATUS_Y, 28, AMBER);
  const hints = createLabel(statusX + TEXT_GAP, HINTS_Y, 20, CREAM);
  hints.style.lineHeight = 24;
  const panel = createPanel([
    [14, LIVES_X - 26],
    [LIVES_X - 18, METER_X - 14],
    [METER_X + 2, battery.view.x - 16],
    [battery.view.x, statusX - 16],
    [statusX, WORLD_W - 16],
  ]);
  const overlay = createOverlay();
  const items = new Container();
  items.addChild(panel, houseStatus.view, sewerStatus.view, head, lives, meter.view, battery.view, status, hints);
  view.addChild(items, overlay.view);

  let shownLives: number | null = null;
  let flash = 0;
  /** A life more or less is not to be missed. */
  function showLives(count: number, seconds: number) {
    if (shownLives !== null && count !== shownLives) {
      flash = 1;
      lives.tint = count > shownLives ? LIVE_GREEN : ALARM;
    }
    shownLives = count;
    flash = Math.max(0, flash - seconds / FLASH_SECONDS);
    if (flash === 0) lives.tint = 0xffffff;
    lives.text = String(count);
    lives.scale.set(1 + 0.3 * flash);
    head.scale.set(HEAD_SCALE * (1 + 0.12 * Math.sin(Math.PI * flash)));
  }

  return {
    view,
    /** Leaves only the bar, for the words of a menu. */
    showOverlay: (isShown: boolean) => void (overlay.view.visible = isShown),
    /** Whether nothing of the level is to be seen. */
    hidesLevel: () => overlay.isOpaque(),
    /** `words`: for the device in use. `isBest`: no score was ever higher. */
    update(state: GameState, seconds: number, words: Words, isBest: boolean) {
      const { stage } = state;
      // Nothing of that matters any more in the ending.
      items.visible = state.status !== 'won';
      showLives(state.lives, seconds);
      meter.update(state.score, seconds);
      // It shows nothing left only when that is so.
      battery.update(Math.ceil(stage.charge), seconds, stage.charge < LOW_CHARGE);
      houseStatus.view.visible = stage.kind === 'house';
      sewerStatus.view.visible = stage.kind === 'sewer';
      const news = batteryNews(stage);
      hints.text = words[stage.kind];
      status.text = stage.kind === 'house' ? houseStatus.update(stage, seconds, news, words) : sewerStatus.update(stage, seconds, news);
      overlay.update(state, seconds, words, isBest);
    },
  };
}
