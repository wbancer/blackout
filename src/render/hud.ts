import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { GameState } from '../sim/game';
import { drawHead } from './actors/player';
import { BAR_H, createLabel, LINES } from './bar';
import { createHouseStatus } from './house-status';
import { createMeter, METER_W } from './meter';
import { AMBER, CREAM, createText, LIVE_GREEN } from './paint';
import { createSewerStatus } from './sewer-status';

const BAR = 0x4a2b08;
/** Left edges of the items, from left to right. */
const LIVES_X = 190;
const METER_X = 320;
const STATUS_X = METER_X + METER_W + 24;

export function createHud() {
  const view = new Container();
  const houseStatus = createHouseStatus();
  const sewerStatus = createSewerStatus();
  const lives = createLabel(LIVES_X + 58, BAR_H / 2 - 2, 38, CREAM);
  const status = createLabel(STATUS_X, LINES[0], 28, AMBER);
  const hints = createLabel(STATUS_X, LINES[1], 20, CREAM);
  const head = new Graphics();
  drawHead(head, 0);
  head.scale.set(1.8);
  head.position.set(LIVES_X + 14, 23);
  const meter = createMeter();
  meter.view.x = METER_X;
  const bar = new Graphics().rect(0, 0, WORLD_W, BAR_H).fill(BAR).rect(0, BAR_H - 4, WORLD_W, 4).fill(AMBER);
  const overlay = createOverlay();
  view.addChild(bar, houseStatus.view, sewerStatus.view, head, lives, meter.view, status, hints, overlay.view);

  return {
    view,
    update(state: GameState, seconds: number) {
      const { stage } = state;
      lives.text = String(state.lives);
      meter.update(state.score);
      houseStatus.view.visible = stage.kind === 'house';
      sewerStatus.view.visible = stage.kind === 'sewer';
      hints.text = stage.kind === 'house' ? houseStatus.hints : sewerStatus.hints;
      status.text = stage.kind === 'house' ? houseStatus.update(stage, seconds) : sewerStatus.update(stage, seconds);
      overlay.update(state);
    },
  };
}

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
      view.visible = text !== null;
      if (!text) return;
      [title.text, prompt.text] = text;
      score.text = `Score ${state.score}`;
      prompt.visible = state.lockedFor === 0;
    },
  };
}
