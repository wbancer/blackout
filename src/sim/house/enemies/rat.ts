import { DT } from '../../constants';
import { GRAVITY, PLAYER_HALF_W, playerBody, WALK_SPEED, type Player } from '../../player';
import { overlaps, sweepX, sweepY } from '../../terrain';
import { killPlayer } from '../death';
import type { HouseEvent, HouseState } from '../step';
import { bounce, electrocute, landsOn, stepVermin, stopChewing, VERMIN, verminBody, type Vermin } from './vermin';

export const KICK_SPEED = 700;
/** A kicked rat falls as soon as its middle has no floor. */
const KICKED_HALF_W = 10;
/** Distance between the middles of a rat and of the player it pushes. */
const PUSH_REACH = VERMIN.rat.halfW + PLAYER_HALF_W;
/** Fast enough to stop a player who walks against it, but no teleport if they already overlap. */
const MAX_PUSH = 2 * WALK_SPEED * DT;

/** Can be kicked from behind. Landing on it only bounces and scares it off a socket. See `pushPlayer` for its front. */
export function stepRat(state: HouseState, v: Vermin): HouseEvent[] {
  const zapped = electrocute(state, v);
  if (zapped.length > 0) return zapped;
  if (v.mode === 'kicked') return slide(state, v);

  const events = stepVermin(state, v);
  const { player } = state;
  if (landsOn(player, v)) {
    stopChewing(v);
    events.push(bounce(player, v));
  } else if (player.mode === 'ground' && player.vx * v.facing > 0 && touches(player, v) && !isInFront(player, v)) {
    stopChewing(v);
    v.mode = 'kicked';
    events.push({ type: 'kicked', x: v.x, y: v.y });
  }
  return events;
}

const touches = (player: Player, v: Vermin) => overlaps(playerBody(player), verminBody(v));

/** On the side that the rat faces. */
const isInFront = (player: Player, v: Vermin) => (player.x - v.x) * v.facing > 0;

/** Slides until it hits a main, or down the gap and out of play. */
function slide({ layout: { terrain } }: HouseState, v: Vermin): HouseEvent[] {
  const floor = v.y;
  const body = { ...verminBody(v), halfW: KICKED_HALF_W };
  v.vy += GRAVITY * DT;
  body.x = sweepX(terrain, body, v.facing * KICK_SPEED * DT);
  const { y, hit } = sweepY(terrain, body, v.vy * DT);
  v.phase += Math.abs(body.x - v.x);
  Object.assign(v, { x: body.x, y });
  if (!hit) return [];
  v.vy = 0;
  if (y === floor) return [];
  v.mode = 'gone';
  return [{ type: 'ratFell', x: v.x, y }];
}

/** Rats push the player along with their nose; between two of them he dies. */
export function pushPlayer(state: HouseState): HouseEvent[] {
  const { player, layout } = state;
  if (player.mode === 'dead' || player.mode === 'carried' || state.protectedFor > 0) return [];
  const pushing = state.enemies.flatMap((v) =>
    v.kind === 'rat' && (v.mode === 'walking' || v.mode === 'chewing') && touches(player, v) && isInFront(player, v) ? [v] : [],
  );
  if (new Set(pushing.map((v) => v.facing)).size > 1) return killPlayer(state, 'rats');
  for (const { x, facing } of pushing) {
    const missing = (x + facing * PUSH_REACH - player.x) * facing;
    player.x = sweepX(layout.terrain, playerBody(player), facing * Math.min(Math.max(missing, 0), MAX_PUSH));
  }
  return [];
}
