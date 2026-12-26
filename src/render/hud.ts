import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { corridorAt } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { isBetweenMains } from '../sim/house/wiring';
import { reachableSocket } from './house';
import { AMBER, CREAM, createText, LIVE_GREEN } from './paint';

const BAR_H = 60;
const BAR = 0x4a2b08;
/** Between the items at the left of the bar. */
const SPACING = 40;
const HINTS = 'Move: arrows    Jump: Space    Hold Shift/X: lay cable, + Up/Down: connect';

/** What the player needs to know right now. */
function message(state: HouseState): string {
  const { player, corridors, layout } = state;
  if (isExitOpen(state)) return 'All live! Go to the basement hatch';
  if (player.mode === 'ladder') return 'Space + Left/Right: jump off the ladder';
  const c = corridorAt(layout, player.y);
  if (c !== null && c < layout.rows && !isBetweenMains(player.x)) return 'Jump and hold Up: grab the ladder';
  const corridor = c === null || !isBetweenMains(player.x) ? undefined : corridors[c];
  if (!corridor) return '';
  if (corridor.live) return 'This corridor is live';
  const socket = reachableSocket(state);
  if (socket) return socket.side === 'down' ? 'Hold Shift + Down: connect lamp' : 'Hold Shift + Up: connect appliance';
  const { laid, sockets } = corridor;
  const cable = Math.floor((100 * laid.filter(Boolean).length) / laid.length);
  return `Cable ${cable}%   Sockets ${sockets.filter((s) => s.connected).length}/${sockets.length}`;
}

export function createHud() {
  const view = new Container();
  const label = (x: number, anchor: number, fontSize: number, fill: number) => {
    const text = createText({ fontSize, fill, fontWeight: 'bold' });
    text.anchor.set(anchor, 0.5);
    text.position.set(x, BAR_H / 2 - 1);
    return text;
  };
  const house = label(28, 0, 28, CREAM);
  const live = label(0, 0, 28, LIVE_GREEN);
  const status = label(0, 0, 24, AMBER);
  const hints = label(WORLD_W - 28, 1, 20, CREAM);
  hints.text = HINTS;
  const bar = new Graphics().rect(0, 0, WORLD_W, BAR_H).fill(BAR).rect(0, BAR_H - 4, WORLD_W, 4).fill(AMBER);
  const overlay = createOverlay();
  view.addChild(bar, house, live, status, hints, overlay);

  return {
    view,
    update(state: HouseState) {
      const { corridors, def } = state;
      house.text = `House ${def.number}`;
      live.text = `Live ${corridors.filter((c) => c.live).length}/${corridors.length}`;
      status.text = message(state);
      // Widths depend on the fonts installed.
      live.x = house.x + house.width + SPACING;
      status.x = live.x + live.width + SPACING;
      overlay.visible = state.status === 'complete';
    },
  };
}

function createOverlay(): Container {
  const overlay = new Container();
  const title = createText({ fontSize: 72, fontWeight: 'bold', fill: CREAM });
  title.text = 'House complete';
  const prompt = createText({ fontSize: 34, fill: AMBER });
  prompt.text = 'Press Space to play again';
  title.anchor.set(0.5);
  prompt.anchor.set(0.5);
  title.position.set(WORLD_W / 2, WORLD_H / 2 - 36);
  prompt.position.set(WORLD_W / 2, WORLD_H / 2 + 48);
  const panel = new Graphics()
    .rect(0, 0, WORLD_W, WORLD_H)
    .fill({ color: 0x05070f, alpha: 0.55 })
    .roundRect(WORLD_W / 2 - 360, WORLD_H / 2 - 120, 720, 240, 18)
    .fill(BAR)
    .stroke({ width: 5, color: AMBER });
  overlay.addChild(panel, title, prompt);
  return overlay;
}
