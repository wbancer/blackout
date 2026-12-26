import type { DeathCause } from '../player';
import type { HouseEvent, HouseState } from './step';

export const RESPAWN_SECONDS = 1;

/**
 * Kills the player, once. The protection after a respawn saves him from everything but falls.
 * So does the grip of a bat, as he can do nothing for himself there.
 */
export function killPlayer(state: HouseState, cause: DeathCause): HouseEvent[] {
  const { player } = state;
  if (state.respawnIn > 0) return [];
  if (cause !== 'fall' && (state.protectedFor > 0 || player.mode === 'carried')) return [];
  Object.assign(player, { mode: 'dead', deathCause: cause, vx: 0, vy: 0 });
  state.wiring = false;
  state.protectedFor = 0;
  state.respawnIn = RESPAWN_SECONDS;
  return [{ type: 'died', cause }];
}
