import { DT } from '../../constants';
import type { HouseEvent, HouseState } from '../step';
import { bounce, electrocute, landsOn, stepVermin, stopChewing, type Vermin } from './vermin';

export const STUN_SECONDS = 5;

/** Harmless to touch. Landing on it stuns it for a while. */
export function stepCaterpillar(state: HouseState, v: Vermin): HouseEvent[] {
  const zapped = electrocute(state, v);
  if (zapped.length > 0) return zapped;

  if (v.mode === 'stunned') {
    v.timer -= DT;
    if (v.timer <= 0) v.mode = 'walking';
    return [];
  }
  const events = stepVermin(state, v);
  if (landsOn(state.player, v)) {
    stopChewing(v);
    Object.assign(v, { mode: 'stunned', timer: STUN_SECONDS });
    events.push(bounce(state.player, v));
  }
  return events;
}
