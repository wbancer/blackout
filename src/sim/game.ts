import type { HouseDef } from './house/def';
import { createHouse, stepHouse, type HouseEvent, type HouseState } from './house/step';
import { DT } from './constants';
import { isRespawnDue, type Life } from './life';
import { createRng, type Rng } from './rng';
import { createSewer, stepSewer, type SewerEvent, type SewerState } from './sewer/step';
import type { Input } from './types';

export const START_LIVES = 6;
/** How long Space is ignored once the game is over, so that a late jump does not skip the result. */
export const GAME_OVER_LOCK = 0.7;
/** The same for the ending, which takes so long until its last words. */
export const ENDING_SECONDS = 6;

/** In the first sewer. Each later one has one more, as far as there is room for them. */
const FIRST_CROCODILES = 3;
const CROCODILES_PER_NUMBER = 6;

/** Points per event. For the exceptions see `pointsFor`. */
const POINTS: Partial<Record<(HouseEvent | SewerEvent)['type'], number>> = {
  socketConnected: 10,
  corridorLive: 250,
  electrocuted: 100,
  tvCaught: 500,
  bulbCaught: 500,
  sewerComplete: 500,
};
const KICKED_POINTS = 150;
const HOUSE_POINTS = 1000;
/** Charge left that is worth one point. */
const CHARGE_PER_POINT = 10;

/** Where the player is: in a house, or in the sewer between two of them. */
export type Stage = HouseState | SewerState;

export interface GameState {
  /** All houses in playing order. A new game begins in the one at `startIndex`, or in the sewer after it. */
  houses: readonly HouseDef[];
  startIndex: number;
  startIn: Stage['kind'];
  /** Anything but 'playing' waits for a press of Space. */
  status: 'playing' | 'houseComplete' | 'gameOver' | 'won';
  score: number;
  lives: number;
  /** The house he is in, or has just left through its hatch. */
  houseIndex: number;
  stage: Stage;
  /** The only source of chance. */
  rng: Rng;
  jumpHeld: boolean;
  /** Seconds in which Space is still ignored. */
  lockedFor: number;
}

export type GameEvent =
  | HouseEvent
  | SewerEvent
  /** `stage` was replaced by a new one. */
  | { type: `${Stage['kind']}Started` }
  | { type: 'gameOver' }
  | { type: 'won' };

export function createGame(houses: readonly HouseDef[], seed: number, startIndex = 0, startIn: Stage['kind'] = 'house'): GameState {
  const rng = createRng(seed);
  return {
    houses,
    startIndex,
    startIn,
    status: 'playing',
    score: 0,
    lives: START_LIVES,
    houseIndex: startIndex,
    stage: createStage(houses, startIndex, startIn, rng),
    rng,
    jumpHeld: false,
    lockedFor: 0,
  };
}

/** The house at `index`, or the sewer from there to the next one. */
const createStage = (houses: readonly HouseDef[], index: number, kind: Stage['kind'], rng: Rng): Stage =>
  kind === 'house' ? createHouse(houses[index]!) : createSewerAfter(houses, index, rng);

/** The sewer from the house at `index` to the next one. All but the first have a crossing. */
export function createSewerAfter(houses: readonly HouseDef[], index: number, rng: Rng): SewerState {
  const [from, to] = [houses[index]!.number, houses[index + 1]!.number];
  const crocodiles = Math.min(FIRST_CROCODILES + index, CROCODILES_PER_NUMBER * (to - from));
  return createSewer(from, to, rng, crocodiles, index > 0);
}

/** Advances the game by one DT, in place, and returns what happened. */
export function stepGame(state: GameState, input: Input): GameEvent[] {
  const pressed = input.jump && !state.jumpHeld;
  state.jumpHeld = input.jump;
  if (state.status !== 'playing') {
    const locked = state.lockedFor > 0;
    state.lockedFor = Math.max(0, state.lockedFor - DT);
    return pressed && !locked ? goOn(state) : [];
  }
  // Only now, so that the last death is seen like any other.
  if (state.lives === 0 && isRespawnDue(state.stage)) {
    state.status = 'gameOver';
    state.lockedFor = GAME_OVER_LOCK;
    return [{ type: 'gameOver' }];
  }

  const events: GameEvent[] = [];
  const { stage } = state;
  for (const event of stage.kind === 'house' ? stepHouse(stage, input, state.rng) : stepSewer(stage, input, state.rng)) {
    events.push(event);
    state.score += pointsFor(event);
    if (event.type === 'died') state.lives--;
    if (event.type === 'tvCaught' || event.type === 'bulbCaught') state.lives++;
    if (event.type === 'houseComplete') {
      if (state.houseIndex === state.houses.length - 1) events.push(win(state));
      else state.status = 'houseComplete';
    }
    if (event.type === 'sewerComplete') {
      state.houseIndex++;
      events.push(enter(state, 'house', { protectedFor: stage.protectedFor }));
    }
  }
  return events;
}

/** Begins the ending. */
export function win(state: GameState): GameEvent {
  Object.assign(state, { status: 'won', lockedFor: ENDING_SECONDS });
  return { type: 'won' };
}

export function pointsFor(event: GameEvent): number {
  switch (event.type) {
    // Only the first connection counts, so that chewed sockets cannot be farmed.
    case 'socketConnected':
      return event.first ? POINTS.socketConnected! : 0;
    case 'electrocuted':
      return event.kicked ? KICKED_POINTS : POINTS.electrocuted!;
    case 'houseComplete':
      return HOUSE_POINTS + Math.floor(event.charge / CHARGE_PER_POINT);
    case 'houseStarted':
    case 'sewerStarted':
    case 'gameOver':
    case 'won':
      return 0;
    default:
      return POINTS[event.type] ?? 0;
  }
}

/** On to the sewer below the house, or to a new game if this one has ended. */
function goOn(state: GameState): GameEvent[] {
  if (state.status === 'houseComplete') {
    state.status = 'playing';
    const { protectedFor, charge } = state.stage;
    return [enter(state, 'sewer', { protectedFor, charge })];
  }
  Object.assign(state, { status: 'playing', score: 0, lives: START_LIVES, houseIndex: state.startIndex });
  return [enter(state, state.startIn)];
}

/** `kept`: what the player brings along. */
function enter(state: GameState, kind: Stage['kind'], kept: Partial<Life> = {}): GameEvent {
  state.stage = createStage(state.houses, state.houseIndex, kind, state.rng);
  Object.assign(state.stage, kept);
  // Whatever is held has been pressed for something else.
  state.stage.player.jumpHeld = state.jumpHeld;
  return { type: `${kind}Started` };
}
