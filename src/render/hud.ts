import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { GameState } from '../sim/game';
import type { EnemyKind } from '../sim/house/def';
import { isComing } from '../sim/house/enemies/bat';
import { corridorAt, CORRIDOR_H } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { webHolding } from '../sim/house/web';
import { isBetweenMains } from '../sim/house/wiring';
import { drawHead } from './actors/player';
import { reachableSocket } from './house';
import { createMeter, METER_W } from './meter';
import { AMBER, CREAM, createText, LIVE_GREEN } from './paint';

const BAR_H = 96;
const BAR = 0x4a2b08;
/** The two lines of text in the bar. */
const LINES = [31, 66] as const;
/** Left edges of the items, from left to right. */
const HOUSE_X = 28;
const LIVES_X = 190;
const METER_X = 320;
const STATUS_X = METER_X + METER_W + 24;
const HINTS = 'Move: arrows    Jump: Space    Down: duck    Hold Shift/X: lay cable, + Up/Down: connect';

type HintedKind = Exclude<EnemyKind, 'bat'>;
/** Shown the first times that one comes near, for so many seconds altogether. For the bat see `urgent`. */
const ENEMY_HINTS: Record<HintedKind, string> = {
  caterpillar: 'Jump on a caterpillar to stun it',
  rat: 'Kick rats from behind, or jump over them',
  spider: 'Spiders kill! Beware of a trembling thread',
  spark: 'Sparks kill! Duck under them in corridors',
};
const HINT_SECONDS = 6;
const NEAR = 320;

/** What cannot wait. */
function urgent(state: HouseState): string | null {
  const { mode } = state.player;
  if (mode === 'dead') return null;
  if (mode === 'carried') return 'Falling? Hold Up to grab a ladder';
  if (state.enemies.some((e) => e.kind === 'bat' && isComing(state, e))) {
    if (mode === 'ladder') return 'Bat! Get off the ladder';
    return state.wiring ? 'Bat! Let go of Wire and duck' : 'Bat! Duck';
  }
  return webHolding(state) ? 'Web! Tap Left and Right in turn' : null;
}

/** What the player needs to know right now. */
function message(state: HouseState): string {
  const { player, corridors, layout } = state;
  if (state.tvs.some((tv) => tv.mode === 'walking' || tv.mode === 'hopping')) return 'Catch the TV: extra life!';
  if (isExitOpen(state)) return 'All live! Go to the basement hatch';
  if (player.mode === 'ladder') return 'Space + Left/Right: jump off the ladder';
  const c = corridorAt(layout, player.y);
  if (c !== null && c < layout.rows && !isBetweenMains(player.x)) return 'Jump and hold Up: grab the ladder';
  const corridor = c === null || !isBetweenMains(player.x) ? undefined : corridors[c];
  if (!corridor) return '';
  if (corridor.live) return 'This corridor is live';
  if (state.enemies.some((e) => e.mode === 'chewing')) return 'Vermin are chewing a connection!';
  const socket = reachableSocket(state);
  if (socket) return socket.side === 'down' ? 'Hold Shift + Down: connect lamp' : 'Hold Shift + Up: connect appliance';
  const { laid, sockets } = corridor;
  const cable = Math.floor((100 * laid.filter(Boolean).length) / laid.length);
  return `Cable ${cable}%   Sockets ${sockets.filter((s) => s.connected).length}/${sockets.length}`;
}

export function createHud() {
  const view = new Container();
  const label = (x: number, y: number, fontSize: number, fill: number) => {
    const text = createText({ fontSize, fill, fontWeight: 'bold' });
    text.anchor.set(0, 0.5);
    text.position.set(x, y);
    return text;
  };
  const house = label(HOUSE_X, LINES[0], 28, CREAM);
  const live = label(HOUSE_X, LINES[1], 24, LIVE_GREEN);
  const lives = label(LIVES_X + 58, BAR_H / 2 - 2, 38, CREAM);
  const status = label(STATUS_X, LINES[0], 28, AMBER);
  const hints = label(STATUS_X, LINES[1], 20, CREAM);
  hints.text = HINTS;
  const head = new Graphics();
  drawHead(head, 0);
  head.scale.set(1.8);
  head.position.set(LIVES_X + 14, 23);
  const meter = createMeter();
  meter.view.x = METER_X;
  const bar = new Graphics().rect(0, 0, WORLD_W, BAR_H).fill(BAR).rect(0, BAR_H - 4, WORLD_W, 4).fill(AMBER);
  const overlay = createOverlay();
  const hintLeft: Record<HintedKind, number> = { caterpillar: HINT_SECONDS, rat: HINT_SECONDS, spider: HINT_SECONDS, spark: HINT_SECONDS };

  function enemyHint({ player, enemies }: HouseState, seconds: number): string | null {
    for (const { kind, x, y } of enemies) {
      if (kind === 'bat' || hintLeft[kind] <= 0) continue;
      if (Math.abs(y - player.y) >= CORRIDOR_H || Math.abs(x - player.x) >= NEAR) continue;
      hintLeft[kind] -= seconds;
      return ENEMY_HINTS[kind];
    }
    return null;
  }

  view.addChild(bar, house, live, head, lives, meter.view, status, hints, overlay.view);

  return {
    view,
    update(state: GameState, seconds: number) {
      const { corridors, def } = state.house;
      house.text = `House ${def.number}`;
      live.text = `Live ${corridors.filter((c) => c.live).length}/${corridors.length}`;
      lives.text = String(state.lives);
      meter.update(state.score);
      status.text = urgent(state.house) ?? enemyHint(state.house, seconds) ?? message(state.house);
      overlay.update(state);
    },
  };
}

/** Title and prompt shown while the game waits for Space. */
function overlayText({ status, house }: GameState): [title: string, prompt: string] | null {
  switch (status) {
    case 'playing':
      return null;
    case 'houseComplete':
      return [`House ${house.def.number} complete`, 'Space: next house'];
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
