import { DT } from '../constants';
import { GRAVITY, playerBody } from '../player';
import { floorsAt, overlaps, sweepY } from '../terrain';
import type { HouseDef } from './def';
import { corridorFloor, CORRIDOR_H, SLAB_H } from './layout';
import type { HouseEvent, HouseState } from './step';

export const TV_H = 90;
export const TV_HALF_W = 42;
/** Its legs stand closer together than the case is wide. */
const FEET_HALF_W = 12;
export const TV_SPEED = 90;
/** A hop is quicker than its walk, or it would not get across the gap below the ceiling. */
const HOP_SPEED = 290;
const HOP_RISE = 400;

/** Stands in its room until the corridor below goes live, then walks away to the left. */
export interface Tv {
  corridor: number;
  /** Centre of the feet. */
  x: number;
  y: number;
  vy: number;
  mode: 'room' | 'walking' | 'hopping' | 'gone';
  /** Distance covered so far, in units: drives the limbs. */
  phase: number;
}

export const createTvs = ({ rooms, columns }: HouseDef): Tv[] =>
  rooms.flatMap(({ appliances }, i) => {
    const corridor = Math.floor(i / columns) + 1;
    const y = corridorFloor(corridor) - CORRIDOR_H - SLAB_H;
    return appliances
      .filter((a) => a.kind === 'tv')
      .map(({ x }) => ({ corridor, x, y, vy: 0, mode: 'room' as const, phase: 0 }));
  });

/** Moves the TVs that have woken up and lets the player catch them. */
export const stepTvs = (state: HouseState): HouseEvent[] => state.tvs.flatMap((tv) => stepTv(state, tv));

function stepTv({ corridors, layout: { terrain }, player }: HouseState, tv: Tv): HouseEvent[] {
  if (tv.mode === 'gone') return [];
  if (tv.mode === 'room') {
    if (!corridors[tv.corridor]!.live) return [];
    // From inside the slab, which therefore does not hold it, it drops into the corridor.
    tv.mode = 'walking';
    return [{ type: 'tvAwake', x: tv.x, y: tv.y }];
  }
  if (player.mode !== 'dead' && overlaps(playerBody(player), { ...tv, halfW: TV_HALF_W, h: TV_H })) {
    tv.mode = 'gone';
    return [{ type: 'tvCaught', x: tv.x, y: tv.y }];
  }

  tv.vy += GRAVITY * DT;
  const { y, hit } = sweepY(terrain, { x: tv.x, y: tv.y, halfW: FEET_HALF_W, h: TV_H }, tv.vy * DT);
  tv.y = y;
  if (hit) {
    // Over the gap, and off the edge of the house just the same.
    const atEdge = !floorsAt(terrain, tv.x - FEET_HALF_W).includes(y);
    tv.vy = atEdge ? -HOP_RISE : 0;
    tv.mode = atEdge ? 'hopping' : 'walking';
  }
  // It drops straight down.
  if (!hit && tv.mode === 'walking') return [];
  const dx = (tv.mode === 'hopping' ? HOP_SPEED : TV_SPEED) * DT;
  tv.x -= dx;
  tv.phase += dx;
  if (tv.x > -TV_HALF_W) return [];
  tv.mode = 'gone';
  return [{ type: 'tvEscaped' }];
}
