import { DT, WORLD_W } from '../../constants';
import { approach, PLAYER_HALF_W, playerBody, type Player } from '../../player';
import { chance, pick, range, type Rng } from '../../rng';
import { floorsAt, isBlocked, overlaps, sweepX, sweepY, type Body } from '../../terrain';
import { corridorAt, corridorFloor, type HouseLayout } from '../layout';
import type { HouseEvent, HouseState } from '../step';
import { isBetweenMains } from '../wiring';

export const BAT_HALF_W = 30;
export const BAT_H = 34;
export const BAT_SPEED = 230;
/** With the player in its claws it is in a hurry. */
const CARRY_SPEED = 2 * BAT_SPEED;
/** Its lowest edge above the floor, give or take the wave: over a ducked player, but into the head of a standing one. */
const FLY_H = 62;
const WAVE = 10;
/** Units flown per radian of the wave. */
const WAVE_LENGTH = 25;
/** The same with the player, whose feet are to clear the floor. */
const CARRY_H = 110;
const RISE_SPEED = 200;
/** From its lowest edge down to the player's feet. */
const HANG = 92;
/** How fast he is swept off his feet: faster than the bat flies, so that he catches up. */
const SNATCH_SPEED = 900;

/** Seconds until the first bat comes, and until one follows another that was electrocuted. */
export const ARRIVAL_SECONDS = 10;
/** It hovers at the end of a corridor before it flies in. */
export const HOVER_SECONDS = 0.8;
const CARRY_SECONDS = [1, 2] as const;
/** After a drop it leaves the player alone for so long. */
export const SATED_SECONDS = 4;
/** Length of flight before it reaches the player from which it counts as coming: 2 s. */
const WARN_DISTANCE = 2 * BAT_SPEED;
/** So far off a ladder it still drops the player, who can grab it. */
const LADDER_MARGIN = 20;
/** Where it comes from, beyond the edge of the picture. */
const OUTSIDE = 60;

/** Flies through the corridors that are not live, up or down along the ladders to the next one, and so on. */
export interface Bat {
  kind: 'bat';
  /** Middle of its lowest edge: that of `course`, and a wave on top. */
  x: number;
  y: number;
  course: { x: number; y: number };
  facing: 1 | -1;
  mode: 'away' | 'flying' | 'carrying';
  /** The corridor that it flies through or to. Never the basement, where the player comes in and leaves. */
  goal: number;
  /** On its way through a corridor, rather than along a ladder. */
  crossing: boolean;
  /** Seconds until it comes ('away'), flies in ('flying', at a ladder) or may let go ('carrying'). */
  timer: number;
  /** Seconds in which it still leaves the player alone. */
  ignoreFor: number;
  /** Distance covered so far, in units. */
  phase: number;
}

export const createBat = (): Bat => ({
  kind: 'bat',
  x: -OUTSIDE,
  y: 0,
  course: { x: -OUTSIDE, y: 0 },
  facing: 1,
  mode: 'away',
  goal: 0,
  crossing: false,
  timer: ARRIVAL_SECONDS,
  ignoreFor: 0,
  phase: 0,
});

export const batBody = ({ x, y }: Bat): Body => ({ x, y, halfW: BAT_HALF_W, h: BAT_H });

export function stepBat(state: HouseState, bat: Bat, rng: Rng): HouseEvent[] {
  if (bat.mode === 'away') {
    bat.timer -= DT;
    if (bat.timer <= 0) arrive(state, bat, rng);
    return [];
  }
  if (bat.crossing && isGoalLive(state, bat) && isBetweenMains(bat.x)) return electrocute(state, bat);
  bat.ignoreFor = Math.max(0, bat.ignoreFor - DT);
  fly(state, bat, rng);
  return bat.mode === 'carrying' ? carry(state, bat) : grab(state, bat, rng);
}

const isGoalLive = ({ corridors }: HouseState, { goal }: Bat) => corridors[goal]!.live;

/** Height of its course through the corridor that it has chosen. */
const goalY = ({ goal, mode }: Bat) => corridorFloor(goal) - (mode === 'carrying' ? CARRY_H : FLY_H);

/** Any other corridor that is not live. With all of them live it just goes up and down outside. */
function chooseGoal({ corridors, layout }: HouseState, bat: Bat, rng: Rng) {
  const all = Array.from({ length: layout.rows }, (_, c) => c);
  const dark = all.filter((c) => !corridors[c]!.live);
  const others = (dark.length > 0 ? dark : all).filter((c) => c !== bat.goal);
  if (others.length > 0) bat.goal = pick(rng, others);
  if (bat.mode === 'flying') bat.timer = HOVER_SECONDS;
}

function arrive(state: HouseState, bat: Bat, rng: Rng) {
  const fromRight = chance(rng, 0.5);
  Object.assign(bat, { mode: 'flying', facing: fromRight ? -1 : 1 });
  chooseGoal(state, bat, rng);
  bat.crossing = !isGoalLive(state, bat);
  bat.course = { x: fromRight ? WORLD_W + OUTSIDE : -OUTSIDE, y: goalY(bat) };
  place(bat);
}

const place = (bat: Bat) =>
  Object.assign(bat, {
    x: bat.course.x + WAVE * Math.sin(bat.phase / (2 * WAVE_LENGTH)),
    y: bat.course.y + WAVE * Math.sin(bat.phase / WAVE_LENGTH),
  });

/** The ladder on the side where it is. */
const ladderX = ({ terrain }: HouseLayout, x: number) =>
  terrain.ladders.map((l) => l.x).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

function fly(state: HouseState, bat: Bat, rng: Rng) {
  const { course } = bat;
  const step = (bat.mode === 'carrying' ? CARRY_SPEED : BAT_SPEED) * DT;
  // Too late to fly in.
  if (bat.crossing && isGoalLive(state, bat)) bat.crossing = false;

  if (bat.crossing) {
    const { ladders } = state.layout.terrain;
    const end = bat.facing > 0 ? Math.max(...ladders.map((l) => l.x)) : Math.min(...ladders.map((l) => l.x));
    course.x = approach(course.x, end, step);
    course.y = approach(course.y, goalY(bat), RISE_SPEED * DT);
    if (course.x === end) {
      bat.crossing = false;
      chooseGoal(state, bat, rng);
    }
  } else if (course.x !== ladderX(state.layout, course.x)) {
    course.x = approach(course.x, ladderX(state.layout, course.x), step);
  } else if (course.y !== goalY(bat)) {
    course.y = approach(course.y, goalY(bat), step);
  } else if (isGoalLive(state, bat)) {
    chooseGoal(state, bat, rng);
  } else if (bat.mode === 'carrying' || bat.timer <= 0) {
    Object.assign(bat, { crossing: true, facing: course.x < WORLD_W / 2 ? 1 : -1 });
  } else {
    bat.timer -= DT;
  }
  bat.phase += step;
  place(bat);
}

function grab({ player, protectedFor }: HouseState, bat: Bat, rng: Rng): HouseEvent[] {
  if (player.mode === 'dead' || player.mode === 'carried' || protectedFor > 0 || bat.ignoreFor > 0) return [];
  if (!overlaps(batBody(bat), playerBody(player))) return [];
  Object.assign(player, { mode: 'carried', vx: 0, vy: 0, ducking: false });
  // Which way it flies on is anyone's guess.
  Object.assign(bat, { mode: 'carrying', timer: range(rng, ...CARRY_SECONDS), facing: pick(rng, [1, -1]) });
  return [{ type: 'grabbed', x: player.x, y: player.y }];
}

/** Takes the player along, round all solids, and drops him once the time is up. */
function carry(state: HouseState, bat: Bat): HouseEvent[] {
  const { player, layout: { terrain } } = state;
  bat.timer -= DT;
  if (player.mode === 'carried') {
    const pull = SNATCH_SPEED * DT;
    // Up first, onto the floor along which he is to go.
    player.y = sweepY(terrain, playerBody(player), approach(player.y, bat.y + HANG, pull) - player.y).y;
    player.x = sweepX(terrain, playerBody(player), approach(player.x, bat.x, pull) - player.x);
    player.facing = bat.facing;
    player.phase += CARRY_SPEED * DT;
    if (bat.timer > 0 || !isDropSpot(state, bat)) return [];
  }
  return drop(player, bat);
}

/** Over a corridor floor, or beside a ladder within reach: never over the gap, where nothing could save him. */
function isDropSpot({ player, layout: { terrain } }: HouseState, { goal, crossing }: Bat): boolean {
  if (isBlocked(terrain, playerBody(player))) return false;
  const overFloor = [-1, 1].every((side) => floorsAt(terrain, player.x + side * PLAYER_HALF_W).includes(corridorFloor(goal)));
  return (crossing && overFloor) || terrain.ladders.some((l) => Math.abs(l.x - player.x) <= LADDER_MARGIN);
}

/** Lets go of the player, who falls from where he is. */
function drop(player: Player, bat: Bat): HouseEvent[] {
  Object.assign(bat, { mode: 'flying', timer: HOVER_SECONDS, ignoreFor: SATED_SECONDS });
  if (player.mode !== 'carried') return [];
  Object.assign(player, { mode: 'air', fallFrom: player.y, coyote: 0, jumpBuffer: 0, fullJump: false, ladderLock: false });
  return [{ type: 'dropped', x: player.x, y: player.y }];
}

/** Another one takes its place later. */
function electrocute({ player }: HouseState, bat: Bat): HouseEvent[] {
  const { kind, x, y, facing } = bat;
  const dropped = bat.mode === 'carrying' ? drop(player, bat) : [];
  Object.assign(bat, { mode: 'away', timer: ARRIVAL_SECONDS, ignoreFor: 0 });
  return [...dropped, { type: 'electrocuted', kind, x, y, facing, kicked: false }];
}

/** Whether it is about to reach the player on its present way, so that he had better duck. */
export function isComing({ player, layout }: HouseState, bat: Bat): boolean {
  if (bat.mode !== 'flying' || bat.ignoreFor > 0) return false;
  const { x, y } = bat;
  const isInGoal = corridorAt(layout, player.y) === bat.goal;
  if (bat.crossing) return isInGoal && (player.x - x) * bat.facing > 0 && Math.abs(player.x - x) <= WARN_DISTANCE;
  const ladder = ladderX(layout, x);
  const toGoal = goalY(bat) - y;
  if (isInGoal) return Math.abs(ladder - x) + Math.abs(toGoal) + Math.abs(player.x - ladder) <= WARN_DISTANCE;
  // On the same ladder, in its way.
  const toPlayer = player.y - y;
  return (
    Math.abs(player.x - ladder) < BAT_HALF_W + PLAYER_HALF_W &&
    toPlayer * toGoal > 0 &&
    Math.abs(toPlayer) <= Math.min(WARN_DISTANCE, Math.abs(toGoal))
  );
}
