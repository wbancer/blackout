import type { HouseDef } from './house/def';
import { createHouse, isRespawnDue, stepHouse, type HouseEvent, type HouseState } from './house/step';
import { DT } from './constants';
import { createRng, type Rng } from './rng';
import type { Input } from './types';

export const START_LIVES = 6;
/** How long Space is ignored once the game is over, so that a late jump does not skip the result. */
export const GAME_OVER_LOCK = 0.7;

/** Points per event. For the exceptions see `pointsFor`. */
const POINTS: Partial<Record<HouseEvent['type'], number>> = {
  socketConnected: 10,
  corridorLive: 250,
  electrocuted: 100,
  tvCaught: 500,
  houseComplete: 1000,
};
const KICKED_POINTS = 150;

export interface GameState {
  /** All houses in playing order, and the one a new game begins with. */
  houses: readonly HouseDef[];
  startIndex: number;
  /** Anything but 'playing' waits for a press of Space. */
  status: 'playing' | 'houseComplete' | 'gameOver' | 'won';
  score: number;
  lives: number;
  houseIndex: number;
  house: HouseState;
  /** The only source of chance. */
  rng: Rng;
  jumpHeld: boolean;
  /** Seconds in which Space is still ignored. */
  lockedFor: number;
}

export type GameEvent =
  | HouseEvent
  /** `house` was replaced by a new one. */
  | { type: 'houseStarted' }
  | { type: 'gameOver' }
  | { type: 'won' };

export const createGame = (houses: readonly HouseDef[], seed: number, startIndex = 0): GameState => ({
  houses,
  startIndex,
  status: 'playing',
  score: 0,
  lives: START_LIVES,
  houseIndex: startIndex,
  house: createHouse(houses[startIndex]!),
  rng: createRng(seed),
  jumpHeld: false,
  lockedFor: 0,
});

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
  if (state.lives === 0 && isRespawnDue(state.house)) {
    state.status = 'gameOver';
    state.lockedFor = GAME_OVER_LOCK;
    return [{ type: 'gameOver' }];
  }

  const events: GameEvent[] = [];
  for (const event of stepHouse(state.house, input, state.rng)) {
    events.push(event);
    state.score += pointsFor(event);
    if (event.type === 'died') state.lives--;
    if (event.type === 'tvCaught') state.lives++;
    if (event.type === 'houseComplete') {
      const last = state.houseIndex === state.houses.length - 1;
      state.status = last ? 'won' : 'houseComplete';
      if (last) events.push({ type: 'won' });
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
    case 'gameOver':
    case 'won':
      return 0;
    default:
      return POINTS[event.type] ?? 0;
  }
}

/** On to the next house, or to a new game if this one has ended. */
function goOn(state: GameState): GameEvent[] {
  if (state.status === 'houseComplete') {
    state.houseIndex++;
  } else {
    Object.assign(state, { score: 0, lives: START_LIVES, houseIndex: state.startIndex });
  }
  state.status = 'playing';
  state.house = createHouse(state.houses[state.houseIndex]!);
  // This press is used up, so it is not a jump as well.
  state.house.player.jumpHeld = true;
  return [{ type: 'houseStarted' }];
}
