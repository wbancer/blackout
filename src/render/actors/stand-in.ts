import { Graphics } from 'pixi.js';
import { createPlayer, type Player } from '../../sim/player';
import { drawPlayer } from './player';
import { createPoser } from './pose';

/** The electrician where there is no game to move him: he does what he is told. `lamp`: he wears the headlamp. */
export function createStandIn(lamp = false) {
  const view = new Graphics();
  const poser = createPoser();
  return {
    view,
    /** Shows him connecting a socket. */
    connect: poser.connect,
    /** Unless told otherwise he stands at the origin. */
    show(doing: Partial<Player>, seconds: number, wiring = false): Player {
      const player: Player = { ...createPlayer(0, 0), mode: 'ground', ...doing };
      drawPlayer(view, player, poser.update(player, seconds, wiring), lamp);
      return player;
    },
  };
}
