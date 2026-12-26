import { Container } from 'pixi.js';
import type { EnemyKind } from '../sim/house/def';
import { isComing } from '../sim/house/enemies/bat';
import { corridorAt, CORRIDOR_H } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { webHolding } from '../sim/house/web';
import { isBetweenMains } from '../sim/house/wiring';
import { createLabel, LINES, PLACE_X } from './bar';
import { reachableSocket } from './house';
import { CREAM, LIVE_GREEN } from './paint';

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

/** What the status bar shows of a house. */
export function createHouseStatus() {
  const view = new Container();
  const number = createLabel(PLACE_X, LINES[0], 28, CREAM);
  const live = createLabel(PLACE_X, LINES[1], 24, LIVE_GREEN);
  view.addChild(number, live);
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

  return {
    view,
    hints: 'Move: arrows    Jump: Space    Down: duck\nHold Shift/X: lay cable, + Up/Down: connect',
    /** Returns the message for the player. `news` can wait only for what is urgent. */
    update(state: HouseState, seconds: number, news: string | null): string {
      const { corridors, def } = state;
      number.text = `House ${def.number}`;
      live.text = `Live ${corridors.filter((c) => c.live).length}/${corridors.length}`;
      return urgent(state) ?? news ?? enemyHint(state, seconds) ?? message(state);
    },
  };
}
