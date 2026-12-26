import { DT } from '../constants';
import { playerBody } from '../player';
import { overlaps } from '../terrain';
import type { SewerEvent, SewerState } from './step';

export const BULB_SECONDS = 8;
const HALF_W = 18;
const H = 40;
/** Low enough for someone who ducks. */
const FLOAT_H = 36;

/** An extra life, for whoever catches it in time. */
export interface Bulb {
  /** Middle of its lowest edge. */
  x: number;
  y: number;
  /** Seconds until it goes out. */
  timer: number;
}

export const createBulb = (x: number, floor: number): Bulb => ({ x, y: floor - FLOAT_H, timer: BULB_SECONDS });

export function stepBulbs(state: SewerState): SewerEvent[] {
  const { player } = state;
  for (const bulb of state.bulbs) bulb.timer -= DT;
  const caught = state.bulbs.filter((bulb) => player.mode !== 'dead' && overlaps(playerBody(player), { ...bulb, halfW: HALF_W, h: H }));
  state.bulbs = state.bulbs.filter((bulb) => bulb.timer > 0 && !caught.includes(bulb));
  return caught.map(({ x, y }) => ({ type: 'bulbCaught', x, y }));
}
