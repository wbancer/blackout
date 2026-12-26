import { SIM_HZ } from '../src/sim/constants';
import { START_LIVES, stepGame, type GameEvent, type GameState } from '../src/sim/game';
import { noInput, type Input } from '../src/sim/types';
import { botInput, struggling } from './bot';
import { sewerBotInput } from './sewer-bot';

/** What a player who knows every way, but never dodges, would press now. */
export function gameInput({ status, stage }: Readonly<GameState>, step: number): Input {
  if (status !== 'playing') return { ...noInput, jump: step % 2 === 0 };
  return stage.kind === 'house' ? struggling(stage, botInput(stage), step) : sewerBotInput(stage);
}

/**
 * Plays until the game is won or the time is up, with as many lives as it takes.
 * Returns all events, and how low the battery got in each job.
 */
export function playGame(state: GameState, maxSeconds: number): { events: GameEvent[]; lowest: number[] } {
  const events: GameEvent[] = [];
  const lowest = state.houses.map(() => Infinity);
  for (let i = 0; i < maxSeconds * SIM_HZ && state.status !== 'won'; i++) {
    state.lives = START_LIVES;
    const { houseIndex, stage } = state;
    events.push(...stepGame(state, gameInput(state, i)));
    lowest[houseIndex] = Math.min(lowest[houseIndex]!, stage.charge);
  }
  return { events, lowest };
}
