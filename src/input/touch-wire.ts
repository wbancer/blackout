import { DT } from '../sim/constants';
import type { Stage } from '../sim/game';
import { corridorAt } from '../sim/house/layout';
import type { HouseState } from '../sim/house/step';
import { isBetweenMains, socketInReach } from '../sim/house/wiring';
import type { Input } from '../sim/types';

/** At a run a socket is in reach for only 0.17 s. Down counts for one that is so far ahead already. */
const AHEAD = 80;
/** Down that has connected something ducks only after so long. */
const REST_SECONDS = 0.25;

const openLamps = ({ corridors }: HouseState) => corridors.reduce((n, { sockets }) => n + sockets.filter((s) => s.side === 'down' && !s.connected).length, 0);

/** Whether an open lamp socket is close ahead of someone who runs. */
function isSocketAhead({ player, corridors, layout }: HouseState, { left, right }: Input): boolean {
  const dir = Number(right) - Number(left);
  const corridor = corridors[corridorAt(layout, player.y) ?? -1];
  return dir !== 0 && !!corridor?.sockets.some((s) => !s.connected && s.side === 'down' && dir * (s.x - player.x) > 0 && dir * (s.x - player.x) <= AHEAD);
}

/**
 * The switch that holds Wire on a touch screen, off at the start of each house. As it may stay on, and Down never ducks
 * while Wire is held, this decides what Down is to mean.
 */
export function createTouchWire() {
  /** The house in which it was turned on. */
  let house: Stage | null = null;
  let rest = 0;
  /** Lamp sockets that were open before the last step. */
  let open = 0;
  const isOn = (stage: Stage | undefined) => stage !== undefined && stage === house;

  function meansSocket(state: HouseState, input: Input): boolean {
    const { player, corridors, layout } = state;
    const corridor = corridors[corridorAt(layout, player.y) ?? -1];
    return rest > 0 || (corridor && socketInReach(corridor, player.x, 'down')) !== undefined || isSocketAhead(state, input);
  }

  return {
    isOn,
    toggle(stage: Stage | undefined) {
      house = stage?.kind === 'house' && !isOn(stage) ? stage : null;
    },
    /** What the game is to be told, once per step. */
    apply(input: Input, stage: Stage | undefined): Input {
      if (!isOn(stage) || stage?.kind !== 'house') return input;
      const before = open;
      open = openLamps(stage);
      rest = !input.down ? 0 : open < before ? REST_SECONDS : rest - DT;
      const { mode, x, ladderLock } = stage.player;
      // Where he cannot duck, to let go of Wire would only leave a gap in the cable.
      const canDuck = input.down && mode === 'ground' && !ladderLock && isBetweenMains(x);
      return canDuck && !meansSocket(stage, input) ? input : { ...input, wire: true };
    },
  };
}
