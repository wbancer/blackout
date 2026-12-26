import type { Player } from '../player';
import type { Input } from '../types';
import { corridorFloor } from './layout';
import type { HouseEvent, HouseState } from './step';

export const WEBS_PER_CORRIDOR = 3;
export const WEB_HALF_W = 30;
/** Presses of Left and Right in turn that tear a web. */
export const PULLS_TO_TEAR = 4;

/** Lies on a corridor floor and holds whoever stands on it. */
export interface Web {
  corridor: number;
  x: number;
  pulls: number;
  /** Direction pressed last: 0 for none, null while nobody has touched the web. */
  lastPull: -1 | 0 | 1 | null;
}

/** Adds a web. An older one at the same spot goes, and so does the oldest if there are too many. */
export function spinWeb(state: HouseState, corridor: number, x: number): void {
  const apart = state.webs.filter((w) => w.corridor !== corridor || Math.abs(w.x - x) > 2 * WEB_HALF_W);
  const here = apart.filter((w) => w.corridor === corridor);
  const tooMany = here.length < WEBS_PER_CORRIDOR ? undefined : here[0];
  state.webs = [...apart.filter((w) => w !== tooMany), { corridor, x, pulls: 0, lastPull: null }];
}

export const isTouching = ({ corridor, x }: Web, player: Player): boolean =>
  player.y === corridorFloor(corridor) && Math.abs(x - player.x) <= WEB_HALF_W;

/** The web that holds the player. Found anew at every step, so that it cannot outlast whatever takes him away. */
export const webHolding = ({ player, webs }: Pick<HouseState, 'player' | 'webs'>): Web | undefined =>
  player.mode === 'ground' ? webs.find((web) => isTouching(web, player)) : undefined;

/** Counts the pulls of a held player, and frees him with the last one. */
export function struggle(state: HouseState, input: Input): HouseEvent[] {
  const web = webHolding(state);
  if (!web) return [];
  const { player } = state;
  const dir = input.left === input.right ? 0 : input.left ? -1 : 1;
  // The key with which he walked in is not a pull.
  web.lastPull ??= dir;
  if (dir === 0) return [];
  player.facing = dir;
  if (dir === web.lastPull) return [];
  web.lastPull = dir;
  web.pulls++;
  if (web.pulls < PULLS_TO_TEAR) return [];
  state.webs = state.webs.filter((w) => w !== web);
  return [{ type: 'webTorn', x: web.x, y: player.y }];
}
