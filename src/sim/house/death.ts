import { kill } from '../life';
import type { DeathCause } from '../player';
import type { HouseEvent, HouseState } from './step';

/** Kills the player, but not in the grip of a bat, as he can do nothing for himself there. */
export function killPlayer(state: HouseState, cause: DeathCause): HouseEvent[] {
  if (cause !== 'fall' && state.player.mode === 'carried') return [];
  const events = kill(state, cause);
  if (events.length > 0) state.wiring = false;
  return events;
}
