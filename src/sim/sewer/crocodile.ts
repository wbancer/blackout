import { DT } from '../constants';
import { kill } from '../life';
import { approach, cameFromAbove, PLAYER_HALF_W, rebound, reboundFully } from '../player';
import { pick, range, shuffled, type Rng } from '../rng';
import type { Input } from '../types';
import { layEgg } from './egg';
import { TIERS, tierFloor, type SewerLayout } from './layout';
import type { SewerEvent, SewerState } from './step';

export const CROC_LENGTH = 170;
export const CROC_H = 44;
export const CROC_SPEED = 110;
/** The front of it, which kills. */
export const JAWS_W = 55;
/** The jaws bite feet up to this height: a bit below their top, which makes jumping over them fairer. */
const BITE_H = 36;
/** It stands still for so long before it faces the other way. */
export const TURN_SECONDS = 0.5;

/** Whoever jumps off its back makes it stop for so long: enough to get over the jaws. */
const STARTLED_SECONDS = 0.5;
/** Seconds of walking between two turns. */
const TURN_EVERY = [5, 9] as const;
/** With the player so near to its jaws it does not turn, whatever tier he is on, unless it has to. */
const TURN_CLEARANCE = 260;
/** From the middle of the jaws to the tip of the tail. */
const REAR = CROC_LENGTH - JAWS_W / 2;
const BACK_W = CROC_LENGTH - JAWS_W;
/** None within this distance of the player's start. */
const START_CLEARANCE = 700;

export interface Crocodile {
  /** Middle of the jaws. They stay where they are when it turns: the body swings round behind them. */
  x: number;
  /** The floor that it walks on. */
  y: number;
  facing: 1 | -1;
  mode: 'walking' | 'turning' | 'startled';
  /** Seconds left of turning or of being startled. */
  timer: number;
  /** Seconds until it wants to turn, wherever it is then. */
  turnIn: number;
  /** Between these it walks back and forth. */
  beat: [number, number];
  /** Distance covered so far, in units: drives the limbs. */
  phase: number;
}

export const createCrocodile = (x: number, tier: number, facing: 1 | -1, beat: [number, number], turnIn: number): Crocodile => ({
  x,
  y: tierFloor(tier),
  facing,
  mode: 'walking',
  timer: 0,
  turnIn,
  beat,
  phase: 0,
});

/**
 * Spreads them over a new sewer: each has a stretch of its own, on another tier than its neighbours.
 * So two on one tier are always far apart, and the player never meets them from both sides at once.
 */
export function placeCrocodiles({ start, width }: SewerLayout, count: number, rng: Rng): Crocodile[] {
  const tiers = shuffled(rng, [...Array(TIERS).keys()]);
  const from = start.x + START_CLEARANCE;
  const stretch = (width - from) / count;
  return Array.from({ length: count }, (_, i) => {
    const [left, right] = [from + i * stretch, from + (i + 1) * stretch];
    const facing = pick(rng, [1, -1] as const);
    return createCrocodile(range(rng, left + REAR, right - REAR), tiers[i % TIERS]!, facing, [left, right], range(rng, ...TURN_EVERY));
  });
}

/** Moves it by one DT and lets it meet the player. */
export function stepCrocodile(state: SewerState, croc: Crocodile, input: Input, rng: Rng): SewerEvent[] {
  const events = croc.mode === 'walking' ? walk(state, croc, rng) : pause(croc, rng);
  return [...events, ...meet(state, croc, input)];
}

/** The middle between nose and tail. */
const middleOf = ({ x, facing }: Crocodile) => x - (facing * (CROC_LENGTH - JAWS_W)) / 2;

/** Whether something on the floor is under it, from nose to tail. */
export const isOver = (croc: Crocodile, { x, y }: { x: number; y: number }): boolean =>
  croc.y === y && Math.abs(x - middleOf(croc)) <= CROC_LENGTH / 2;

function walk(state: SewerState, croc: Crocodile, rng: Rng): SewerEvent[] {
  const { player, layout } = state;
  const { x, facing, beat } = croc;
  const from = middleOf(croc);
  // Past the end of the sewer there would be no room for the body when it turns.
  const end = facing > 0 ? layout.width - REAR : REAR;
  croc.x = approach(x, end, CROC_SPEED * DT);
  croc.phase += Math.abs(croc.x - x);
  croc.turnIn -= DT;
  const wantsToTurn = croc.turnIn <= 0 || (facing > 0 ? croc.x >= beat[1] : croc.x <= beat[0]);
  const mayTurn = Math.abs(player.x - croc.x) > TURN_CLEARANCE;
  if (croc.x === end || (wantsToTurn && mayTurn)) Object.assign(croc, { mode: 'turning', timer: TURN_SECONDS });

  const to = middleOf(croc);
  const wall = layout.walls.find((w) => w.y + w.h === croc.y && isBetween(w.x + w.w / 2, from, to));
  return wall ? layEgg(state, wall.x + wall.w / 2, croc.y, rng) : [];
}

/** Past `from`, up to and including `to`. */
const isBetween = (x: number, from: number, to: number) => (from < to ? x > from && x <= to : x < from && x >= to);

function pause(croc: Crocodile, rng: Rng): SewerEvent[] {
  croc.timer -= DT;
  if (croc.timer > 0) return [];
  if (croc.mode === 'turning') Object.assign(croc, { facing: -croc.facing, turnIn: range(rng, ...TURN_EVERY) });
  croc.mode = 'walking';
  return [];
}

/** The jaws bite whoever has his feet at their height; the back is a springboard. */
function meet(state: SewerState, croc: Crocodile, input: Input): SewerEvent[] {
  const { player } = state;
  const { x, y, facing } = croc;
  const isTouched = (middle: number, w: number) => Math.abs(player.x - middle) < w / 2 + PLAYER_HALF_W;
  // On a ladder his head may be up here with his feet still below the floor.
  if (player.mode === 'dead' || player.y > y || player.y <= y - CROC_H) return [];
  if (isTouched(x, JAWS_W)) return player.y > y - BITE_H ? kill(state, 'croc') : [];
  if (!isTouched(x - (facing * CROC_LENGTH) / 2, BACK_W) || !cameFromAbove(player, y - CROC_H)) return [];
  if (input.jump) {
    reboundFully(player, y);
    if (croc.mode === 'walking') Object.assign(croc, { mode: 'startled', timer: STARTLED_SECONDS });
  } else rebound(player);
  return [{ type: 'bounced', x: player.x, y: y - CROC_H }];
}
