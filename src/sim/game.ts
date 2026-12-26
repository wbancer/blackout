import type { HouseDef } from './house/def';
import { createHouse, stepHouse, type HouseEvent, type HouseState } from './house/step';
import { DT } from './constants';
import { isRespawnDue } from './life';
import { createRng, type Rng } from './rng';
import { createSewer, stepSewer, type SewerEvent, type SewerState } from './sewer/step';
import type { Input } from './types';

export const START_LIVES = 6;
/** How long Space is ignored once the game is over, so that a late jump does not skip the result. */
export const GAME_OVER_LOCK = 0.7;

/** In the first sewer. Each later one has one more. */
export const FIRST_CROCODILES = 2;

/** Points per event. For the exceptions see `pointsFor`. */
const POINTS: Partial<Record<(HouseEvent | SewerEvent)['type'], number>> = {
  socketConnected: 10,
  corridorLive: 250,
  electrocuted: 100,
  tvCaught: 500,
  bulbCaught: 500,
  houseComplete: 1000,
  sewerComplete: 500,
};
const KICKED_POINTS = 150;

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
  kind === 'house' ? createHouse(houses[index]!) : createSewer(houses[index]!.number, houses[index + 1]!.number, rng, FIRST_CROCODILES + index, index > 0);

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
      const last = state.houseIndex === state.houses.length - 1;
      state.status = last ? 'won' : 'houseComplete';
      if (last) events.push({ type: 'won' });
    }
    if (event.type === 'sewerComplete') {
      state.houseIndex++;
      events.push(enter(state, 'house', stage.protectedFor));
    }
  }
  return events;
}

export function pointsFor(event: GameEvent): number {
  switch (event.type) {
    // Only the first connection counts, so that chewed sockets cannot be farmed.
    case 'socketConnected':
      return event.first ? POINTS.socketConnected! : 0;
    case 'electrocuted':
      return event.kicked ? KICKED_POINTS : POINTS.electrocuted!;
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
    return [enter(state, 'sewer', state.stage.protectedFor)];
  }
  Object.assign(state, { status: 'playing', score: 0, lives: START_LIVES, houseIndex: state.startIndex });
  return [enter(state, state.startIn, 0)];
}

function enter(state: GameState, kind: Stage['kind'], protectedFor: number): GameEvent {
  state.stage = createStage(state.houses, state.houseIndex, kind, state.rng);
  state.stage.protectedFor = protectedFor;
  // Whatever is held has been pressed for something else.
  state.stage.player.jumpHeld = state.jumpHeld;
  return { type: `${kind}Started` };
}
