import { Graphics } from 'pixi.js';
import { RESPAWN_SECONDS, type Life } from '../sim/life';
import type { Player } from '../sim/player';
import { drawLeftovers, drawPlayer } from './actors/player';
import { ZAP_SECONDS } from './effects';

/** Length of one blink of a protected player. */
const BLINK_SECONDS = 0.2;

/** Picture of the player in any level. `lamp`: he wears the headlamp. */
export function createPlayerView(lamp = false) {
  const view = new Graphics();
  return {
    view,
    /** `shown` is the player as he is to be shown. While the current goes through him, only his bones are seen. */
    update({ protectedFor, respawnIn }: Life, shown: Player, wiring = false) {
      if (shown.deathCause === 'croc') drawLeftovers(view, shown, RESPAWN_SECONDS - respawnIn);
      // He goes under with his arms up.
      else if (shown.deathCause === 'water') drawPlayer(view, { ...shown, mode: 'carried' }, false);
      else drawPlayer(view, shown, wiring, lamp);
      view.alpha = protectedFor % BLINK_SECONDS > BLINK_SECONDS / 2 ? 0.25 : 1;
      view.visible = shown.mode !== 'dead' || shown.deathCause !== 'spark' || respawnIn < RESPAWN_SECONDS - ZAP_SECONDS;
    },
  };
}
