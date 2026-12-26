import { DT } from './constants';
import { createPlayer, stepPlayer, type DeathCause, type Player } from './player';
import { floorsAt, type Terrain } from './terrain';
import { noInput } from './types';

export const RESPAWN_SECONDS = 1;
/** How long enemies cannot kill a player who has just returned. */
export const PROTECTION_SECONDS = 2;
/** Floor needed on both sides of a spot to respawn there. */
const SAFE_MARGIN = 40;
/** How fast a drowned body goes down. */
const SINK_SPEED = 240;
/** These kill whether he is protected or not. */
const INEVITABLE: readonly DeathCause[] = ['fall', 'water'];

/** What every level knows about the player: himself, his death and his return. */
export interface Life {
  player: Player;
  /** Last safe place where the player stood. */
  safe: { x: number; y: number };
  /** Seconds until a dead player returns. */
  respawnIn: number;
  /** Seconds left of the protection after a respawn. Falls and water kill nevertheless. */
  protectedFor: number;
}

export type LifeEvent =
  | { type: 'died'; cause: DeathCause }
  /** The player was moved to `safe`: nothing to interpolate from. */
  | { type: 'respawned' };

type Placed = Life & { layout: { terrain: Terrain } };

export const createLife = (start: { x: number; y: number }): Life => ({
  player: createPlayer(start.x, start.y),
  safe: start,
  respawnIn: 0,
  protectedFor: 0,
});

/** Kills the player, once. The protection after a respawn saves him from everything but falls and water. */
export function kill(life: Life, cause: DeathCause): LifeEvent[] {
  if (life.respawnIn > 0 || (life.protectedFor > 0 && !INEVITABLE.includes(cause))) return [];
  Object.assign(life.player, { mode: 'dead', deathCause: cause, vx: 0, vy: 0 });
  life.protectedFor = 0;
  life.respawnIn = RESPAWN_SECONDS;
  return [{ type: 'died', cause }];
}

/** Takes note of where the player stands, if he could return there. */
export function rememberSafe(life: Placed): void {
  const { x, y, mode } = life.player;
  const { terrain } = life.layout;
  if (mode === 'ground' && [-SAFE_MARGIN, SAFE_MARGIN].every((dx) => floorsAt(terrain, x + dx).includes(y))) life.safe = { x, y };
}

/** Whether the next step ends the pause after a death. */
export const isRespawnDue = ({ player, respawnIn }: Life): boolean => player.mode === 'dead' && respawnIn <= DT;

/** One DT of the pause after a death. Tells whether the player has returned with it. */
export function stepRespawn(life: Placed): boolean {
  const due = isRespawnDue(life);
  life.respawnIn = Math.max(0, life.respawnIn - DT);
  if (life.player.deathCause === 'water') life.player.y += SINK_SPEED * DT;
  // Only so that he does not lie in mid-air.
  else stepPlayer(life.player, noInput, life.layout.terrain);
  if (!due) return false;
  life.player = createPlayer(life.safe.x, life.safe.y);
  life.protectedFor = PROTECTION_SECONDS;
  return true;
}
