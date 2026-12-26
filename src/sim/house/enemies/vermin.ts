import { DT } from '../../constants';
import { playerBody, type Player } from '../../player';
import { overlaps, type Body } from '../../terrain';
import type { VerminDef, VerminKind } from '../def';
import { corridorFloor, floorSpan, MAINS_X } from '../layout';
import type { HouseEvent, HouseState } from '../step';
import { disconnect, type Side } from '../wiring';

interface VerminTraits {
  speed: number;
  /** The nose is this far ahead of the middle. */
  halfW: number;
  h: number;
  /** The sockets that it can get at. */
  side: Side;
  /** How close to a main that it still fears its middle gets. */
  mainMargin: number;
}

export const VERMIN: Record<VerminKind, VerminTraits> = {
  caterpillar: { speed: 55, halfW: 32, h: 26, side: 'down', mainMargin: 30 },
  rat: { speed: 110, halfW: 34, h: 40, side: 'down', mainMargin: 30 },
  // The ceiling ends well before the mains.
  spider: { speed: 80, halfW: 30, h: 40, side: 'up', mainMargin: 70 },
};

export const CHEW_SECONDS = 1.5;
export const IGNORE_SECONDS = 3;
/** How close to a floor edge the middle of a vermin gets. */
const EDGE_MARGIN = 20;
/** Rebound of a player who lands on one: a low hop. */
const BOUNCE_SPEED = 220;

export interface Vermin {
  kind: VerminKind;
  corridor: number;
  /** Middle of its lowest edge. */
  x: number;
  y: number;
  vy: number;
  facing: 1 | -1;
  /**
   * Only caterpillars are 'stunned' and only rats 'kicked'. From 'trembling' on it is about a spider on its thread.
   * Those 'gone' leave the house at the end of the step.
   */
  mode: 'walking' | 'chewing' | 'stunned' | 'kicked' | 'trembling' | 'lowering' | 'waiting' | 'climbing' | 'gone';
  /** Seconds left of chewing, of being stunned, of trembling or of waiting. */
  timer: number;
  /** Index of the socket being chewed. */
  socket: number | null;
  /** Seconds in which it still takes no notice of sockets. */
  ignoreFor: number;
  /** Seconds of walking until a spider next comes down. */
  dropIn: number;
  /** Distance covered so far, in units: drives the limbs. */
  phase: number;
}

/** Starts off towards the middle of the house. */
export const createVermin = ({ kind, corridor, x }: VerminDef): Vermin => ({
  kind,
  corridor,
  x,
  y: corridorFloor(corridor),
  vy: 0,
  facing: x < (MAINS_X[0] + MAINS_X[1]) / 2 ? 1 : -1,
  mode: 'walking',
  timer: 0,
  socket: null,
  ignoreFor: 0,
  dropIn: 0,
  phase: 0,
});

export const verminBody = ({ kind, x, y }: Vermin): Body => ({ x, y, halfW: VERMIN[kind].halfW, h: VERMIN[kind].h });

/** Walks, turns round and chews, as all vermin do. */
export function stepVermin(state: HouseState, v: Vermin): HouseEvent[] {
  v.ignoreFor = Math.max(0, v.ignoreFor - DT);
  if (v.mode === 'chewing') return chew(state, v);
  if (v.mode === 'walking') walk(state, v);
  return [];
}

function walk(state: HouseState, v: Vermin) {
  const { speed, halfW, side, mainMargin } = VERMIN[v.kind];
  const { live, sockets } = state.corridors[v.corridor]!;
  const [left, right] = floorSpan(state.layout, v.corridor, v.x);
  const min = Math.max(left + EDGE_MARGIN, live ? -Infinity : MAINS_X[0] + mainMargin);
  const max = Math.min(right - EDGE_MARGIN, live ? Infinity : MAINS_X[1] - mainMargin);

  const from = v.x;
  v.x = Math.min(Math.max(from + v.facing * speed * DT, min), max);
  v.phase += Math.abs(v.x - from);

  if (!live && v.ignoreFor === 0) {
    const noses = [from, v.x].map((x) => x + v.facing * halfW);
    const socket = sockets.findIndex((s) => s.connected && s.side === side && isBetween(s.x, noses));
    if (socket >= 0) {
      Object.assign(v, { x: sockets[socket]!.x - v.facing * halfW, mode: 'chewing', timer: CHEW_SECONDS, socket });
      return;
    }
  }
  if (v.x === (v.facing > 0 ? max : min)) v.facing = v.facing > 0 ? -1 : 1;
}

const isBetween = (x: number, ends: number[]) => x >= Math.min(...ends) && x <= Math.max(...ends);

function chew(state: HouseState, v: Vermin): HouseEvent[] {
  const corridor = state.corridors[v.corridor]!;
  const { x, side, connected } = corridor.sockets[v.socket!]!;
  v.timer -= DT;
  // Another one may have been faster.
  if (connected && v.timer > 0) return [];
  state.corridors[v.corridor] = disconnect(corridor, v.socket!);
  stopChewing(v);
  return connected ? [{ type: 'socketLost', corridor: v.corridor, x, side }] : [];
}

/** Walks on and leaves the sockets alone for a while. */
export function stopChewing(v: Vermin): void {
  if (v.mode === 'chewing') Object.assign(v, { mode: 'walking', timer: 0, socket: null, ignoreFor: IGNORE_SECONDS });
}

/** Kills `v` if it touches a live branch on its side or, once it is careless or kicked, a main. It is far too long to skip one. */
export function electrocute(state: HouseState, v: Vermin): HouseEvent[] {
  const { kind, x, y, facing } = v;
  const { halfW, side } = VERMIN[kind];
  const { live, sockets } = state.corridors[v.corridor]!;
  const kicked = v.mode === 'kicked';
  const wires = [
    ...(live ? sockets.filter((s) => s.side === side).map((s) => s.x) : []),
    ...(live || kicked ? MAINS_X : []),
  ];
  if (!wires.some((wire) => Math.abs(wire - x) <= halfW)) return [];
  v.mode = 'gone';
  return [{ type: 'electrocuted', kind, x, y, facing, kicked }];
}

/** Whether the player has just come down on it, rather than walked into it. */
export function landsOn(player: Player, v: Vermin): boolean {
  const top = v.y - VERMIN[v.kind].h;
  const wasAbove = player.y - player.vy * DT <= top;
  return player.mode === 'air' && wasAbove && overlaps(playerBody(player), verminBody(v));
}

/** The player rebounds from `v`. The height he fell from still counts. */
export function bounce(player: Player, v: Vermin): HouseEvent {
  player.vy = -BOUNCE_SPEED;
  return { type: 'stomped', kind: v.kind, x: v.x, y: v.y };
}
