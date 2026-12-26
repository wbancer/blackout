import { DT, STOREY } from './constants';
import { floorsAt, isBlocked, sweepX, sweepY, type Body, type Terrain } from './terrain';
import type { Input } from './types';

export const PLAYER_H = 80;
export const DUCK_H = 48;
export const PLAYER_HALF_W = 20;

export const WALK_SPEED = 300;
const GROUND_ACCEL = 3000;
const AIR_ACCEL = 1800;

export const GRAVITY = 1600;
/** Just fits under a corridor ceiling, which leaves 100 above the head. */
const JUMP_APEX = 90;
const JUMP_SPEED = Math.sqrt(2 * GRAVITY * JUMP_APEX);
/** Upward speed left once jump is released, which makes short presses low hops. */
const JUMP_CUT_SPEED = 220;
export const MAX_FALL_SPEED = 1000;
const COYOTE_TIME = 0.08;
const JUMP_BUFFER = 0.1;

const CLIMB_SPEED = 240;
const LADDER_REACH = 30;
/** How far from a floor left/right still leads off a ladder. */
const STEP_OFF_REACH = 24;

/** Rebound from whatever the player lands on: a low hop. */
const BOUNCE_SPEED = 220;

/** Two storeys plus a jump at the start; the margin covers the jump. */
const MAX_SAFE_FALL = 2 * STOREY + JUMP_APEX + 30;

export type DeathCause = 'fall' | 'rats' | 'spider' | 'spark' | 'croc' | 'creature' | 'water' | 'battery';

export interface Player {
  /** Centre of the feet. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  /** 'ground' is the grounded state. A dead player only falls, and a carried one is moved by the bat. */
  mode: 'ground' | 'air' | 'ladder' | 'carried' | 'dead';
  ducking: boolean;
  /** Distance walked and climbed so far, in units: drives the limbs. */
  phase: number;
  deathCause: DeathCause | null;
  /** Highest point since last supported. */
  fallFrom: number;
  /** Seconds left in which a jump still counts as made from the last support. */
  coyote: number;
  /** Seconds left in which the last jump press is still honoured. */
  jumpBuffer: number;
  jumpHeld: boolean;
  /** The jump goes on even without Space: off a ladder, where a short one would miss the house, and off a springboard. */
  fullJump: boolean;
  /** Set on leaving a ladder until Up and Down are released, so that a held key does not grab it again. */
  ladderLock: boolean;
}

export const createPlayer = (x: number, y: number): Player => ({
  x,
  y,
  vx: 0,
  vy: 0,
  facing: 1,
  mode: 'air',
  ducking: false,
  phase: 0,
  deathCause: null,
  fallFrom: y,
  coyote: 0,
  jumpBuffer: 0,
  jumpHeld: false,
  fullJump: false,
  ladderLock: false,
});

export const playerBody = (p: Player, h = p.ducking ? DUCK_H : PLAYER_H): Body => ({ x: p.x, y: p.y, halfW: PLAYER_HALF_W, h });

export const canStand = (p: Player, terrain: Terrain): boolean => !isBlocked(terrain, playerBody(p, PLAYER_H));

export const approach = (value: number, target: number, maxChange: number) =>
  value < target ? Math.min(value + maxChange, target) : Math.max(value - maxChange, target);

/** Whether he has just come down past a height, rather than walked in below it. */
export const cameFromAbove = ({ mode, y, vy }: Player, height: number): boolean => mode === 'air' && y - vy * DT <= height;

/** Sends him up again. The height he fell from still counts. */
export function rebound(p: Player): void {
  p.vy = -BOUNCE_SPEED;
  p.fullJump = false;
}

/** The same, but as high above `floor` as a jump from there would take him. */
export function reboundFully(p: Player, floor: number): void {
  p.vy = -Math.sqrt(2 * GRAVITY * (JUMP_APEX - (floor - p.y)));
  p.fullJump = true;
}

/** Advances the player by one DT, in place. */
export function stepPlayer(p: Player, input: Input, terrain: Terrain): void {
  if (p.mode === 'dead') {
    fall(p, terrain);
    return;
  }
  if (p.mode === 'carried') {
    p.jumpHeld = input.jump;
    return;
  }
  const dir = Number(input.right) - Number(input.left);
  const climb = Number(input.down) - Number(input.up);

  p.jumpBuffer = input.jump && !p.jumpHeld ? JUMP_BUFFER : p.jumpBuffer - DT;
  p.jumpHeld = input.jump;
  if (climb === 0) p.ladderLock = false;
  if (p.mode === 'air') {
    p.coyote -= DT;
  } else {
    p.coyote = COYOTE_TIME;
    p.fallFrom = p.y;
  }

  // Off a ladder only sideways: straight up would just drop the player down the shaft.
  const canJump = p.mode === 'ladder' ? dir !== 0 : canStand(p, terrain);
  if (p.jumpBuffer > 0 && p.coyote > 0 && canJump) {
    p.fullJump = p.mode === 'ladder';
    if (p.mode === 'ladder') {
      p.vx = dir * WALK_SPEED;
      p.ladderLock = true;
    }
    p.vy = -JUMP_SPEED;
    p.mode = 'air';
    p.coyote = 0;
    p.jumpBuffer = 0;
  } else if (p.mode === 'ladder') {
    stepOnLadder(p, dir, climb, terrain);
    return;
  } else if (climb !== 0 && !p.ladderLock) {
    const ladder = findLadder(terrain, p, climb);
    if (ladder) {
      Object.assign(p, { mode: 'ladder', x: ladder.x, vx: 0, vy: 0, ducking: false, jumpBuffer: 0 });
      return;
    }
  }
  move(p, input, dir, terrain);
}

/** The ladder within reach that continues in the climbing direction (-1 up, 1 down). */
const findLadder = (terrain: Terrain, { x, y }: Player, climb: number) =>
  terrain.ladders.find(
    (l) =>
      Math.abs(l.x - x) <= LADDER_REACH && (climb < 0 ? y > l.top && y <= l.bottom : y >= l.top && y < l.bottom),
  );

function stepOnLadder(p: Player, dir: number, climb: number, terrain: Terrain) {
  const from = p.y;
  const floors = floorsAt(terrain, p.x);
  let arrived = false;

  if (climb !== 0) {
    const ladder = findLadder(terrain, p, climb);
    const end = ladder ? (climb < 0 ? ladder.top : ladder.bottom) : from;
    p.y = approach(from, end, CLIMB_SPEED * DT);
    // Climbing with left/right held leaves at the next floor, but not at the one just left.
    const passed = dir === 0 ? undefined : floors.find((f) => (climb < 0 ? f < from && f >= p.y : f > from && f <= p.y));
    if (passed !== undefined) p.y = passed;
    // A ladder may end in mid-air, where the player just holds on.
    arrived = passed !== undefined || (p.y === end && floors.includes(end));
  } else if (dir !== 0) {
    const near = floors.find((f) => Math.abs(f - from) <= STEP_OFF_REACH);
    if (near !== undefined) {
      p.y = approach(from, near, CLIMB_SPEED * DT);
      arrived = p.y === near;
    }
  }

  p.phase += Math.abs(p.y - from);
  if (arrived) {
    p.mode = 'ground';
    p.ladderLock = true;
  }
}

/** Walking, ducking and flying. */
function move(p: Player, input: Input, dir: number, terrain: Terrain) {
  const onGround = p.mode === 'ground';
  const duck = onGround && input.down && !p.ladderLock;
  p.ducking = duck || (p.ducking && !canStand(p, terrain));
  if (dir !== 0) p.facing = dir > 0 ? 1 : -1;
  p.vx = approach(p.vx, duck ? 0 : dir * WALK_SPEED, (onGround ? GROUND_ACCEL : AIR_ACCEL) * DT);

  const x = sweepX(terrain, playerBody(p), p.vx * DT);
  if (onGround) p.phase += Math.abs(x - p.x);
  if (x !== p.x + p.vx * DT) p.vx = 0;
  p.x = x;

  if (!input.jump && !p.fullJump) p.vy = Math.max(p.vy, -JUMP_CUT_SPEED);
  p.mode = fall(p, terrain) ? 'ground' : 'air';
  p.fallFrom = Math.min(p.fallFrom, p.y);
  if (p.mode === 'ground' && p.y - p.fallFrom > MAX_SAFE_FALL) {
    p.mode = 'dead';
    p.deathCause = 'fall';
    p.vx = 0;
  }
}

/**
 * Moves the player up or down by one DT and tells whether he stands on a floor afterwards.
 * Gravity is applied on the ground too: landing again every step is what keeps him grounded.
 */
function fall(p: Player, terrain: Terrain): boolean {
  const vy = Math.min(p.vy + GRAVITY * DT, MAX_FALL_SPEED);
  const { y, hit } = sweepY(terrain, playerBody(p), ((p.vy + vy) / 2) * DT);
  p.y = y;
  p.vy = hit ? 0 : vy;
  return hit && vy > 0;
}
