import { DT } from '../../constants';
import { approach, playerBody } from '../../player';
import { range, type Rng } from '../../rng';
import { overlaps } from '../../terrain';
import { killPlayer } from '../death';
import type { VerminDef } from '../def';
import { corridorFloor, CORRIDOR_H, floorSpan } from '../layout';
import type { HouseEvent, HouseState } from '../step';
import { spinWeb } from '../web';
import { createVermin, electrocute, stepVermin, VERMIN, verminBody, type Vermin } from './vermin';

/** Least and most seconds of walking between two drops. */
const DROP_SECONDS = [4, 7] as const;
/** Its thread trembles before it comes down. */
export const WARN_SECONDS = 0.6;
export const WAIT_SECONDS = 1;
const LOWER_SPEED = 260;
const CLIMB_SPEED = 130;
/** It comes down only so far from a gap and from the outer walls: clear of anyone who lands there from a ladder. */
const DROP_MARGIN = 145;

/** Height of its lowest edge when it hangs on the ceiling. */
export const spiderTop = (corridor: number): number => corridorFloor(corridor) - CORRIDOR_H + VERMIN.spider.h;

/** The first drop is a long time off. */
export const createSpider = (def: VerminDef): Vermin => ({
  ...createVermin(def),
  y: spiderTop(def.corridor),
  dropIn: DROP_SECONDS[1],
});

/** Kills on touch, wherever it is. Comes down on a thread now and then and leaves a web. */
export function stepSpider(state: HouseState, v: Vermin, rng: Rng): HouseEvent[] {
  const events = v.mode === 'walking' || v.mode === 'chewing' ? crawl(state, v) : dangle(state, v, rng);
  if (v.mode !== 'gone' && overlaps(verminBody(v), playerBody(state.player))) {
    events.push(...killPlayer(state, 'spider'));
  }
  return events;
}

/** The way down and up again. Under current it has only one aim: back up, and on to the first wire. */
function dangle(state: HouseState, v: Vermin, rng: Rng): HouseEvent[] {
  const { live } = state.corridors[v.corridor]!;
  const floor = corridorFloor(v.corridor);
  const top = spiderTop(v.corridor);
  v.timer = Math.max(0, v.timer - DT);
  switch (v.mode) {
    case 'trembling':
      if (live) v.mode = 'walking';
      else if (v.timer === 0) v.mode = 'lowering';
      break;
    case 'lowering':
      v.y = approach(v.y, floor, LOWER_SPEED * DT);
      if (live) v.mode = 'climbing';
      else if (v.y === floor) {
        Object.assign(v, { mode: 'waiting', timer: WAIT_SECONDS });
        spinWeb(state, v.corridor, v.x);
      }
      break;
    case 'waiting':
      if (live || v.timer === 0) v.mode = 'climbing';
      break;
    case 'climbing':
      v.y = approach(v.y, top, CLIMB_SPEED * DT);
      if (v.y === top) Object.assign(v, { mode: 'walking', dropIn: range(rng, ...DROP_SECONDS) });
      break;
  }
  return [];
}

/** Along the ceiling. */
function crawl(state: HouseState, v: Vermin): HouseEvent[] {
  const { live } = state.corridors[v.corridor]!;
  const zapped = electrocute(state, v);
  if (zapped.length > 0) return zapped;
  const events = stepVermin(state, v);
  if (v.mode !== 'walking') return events;
  v.dropIn = Math.max(0, v.dropIn - DT);
  if (v.dropIn === 0 && !live && isAboveOpenFloor(state, v)) Object.assign(v, { mode: 'trembling', timer: WARN_SECONDS });
  return events;
}

function isAboveOpenFloor({ layout }: HouseState, { corridor, x }: Vermin): boolean {
  const [left, right] = floorSpan(layout, corridor, x);
  return x >= left + DROP_MARGIN && x <= right - DROP_MARGIN;
}
