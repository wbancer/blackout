import { SIM_HZ } from '../src/sim/constants';
import type { GameState, Stage } from '../src/sim/game';
import { START_LIVES, stepGame } from '../src/sim/game';
import type { DeathCause } from '../src/sim/player';
import { noInput, type Input } from '../src/sim/types';
import { createHousePlayer } from './careful-house';
import type { CarefulPlayer, Skill } from './careful-senses';
import { createSewerPlayer } from './careful-sewer';

export const createPlayerFor = (stage: Stage, skill: Skill, seed: number): CarefulPlayer =>
  stage.kind === 'house' ? createHousePlayer(stage, skill, seed) : createSewerPlayer(stage, skill, seed);

export interface Death {
  /** Number of the stage: 0 is the first house, 1 the sewer after it, and so on. */
  place: number;
  cause: DeathCause;
  x: number;
  y: number;
  second: number;
  doing: string;
  /** Whether it came from a mistake of his. */
  mistake: boolean;
}

export interface Course {
  deaths: Death[];
  /** Seconds spent in each place. */
  seconds: number[];
  /** Extra lives found in each place. */
  extra: number[];
  /** Where the last life went, for someone with six of them and those he found; null if he won. */
  endedAt: number | null;
  /** How many of the deaths he had until then. */
  counted: number;
  finished: boolean;
}

/**
 * Plays a whole game. It goes on after the last life, as if nothing had happened, so that every place is measured by
 * every game: nothing in the game depends on the number of lives but its end.
 */
export function playCarefully(state: GameState, skill: Skill, seed: number, maxSeconds: number, watch?: (state: GameState, player: CarefulPlayer, input: Input) => void): Course {
  const places = 2 * state.houses.length - 1;
  const course: Course = { deaths: [], seconds: Array(places).fill(0), extra: Array(places).fill(0), endedAt: null, counted: 0, finished: false };
  let lives = START_LIVES;
  let { stage } = state;
  let player = createPlayerFor(stage, skill, seed);
  for (let i = 0; i < maxSeconds * SIM_HZ && state.status !== 'won'; i++) {
    if (state.stage !== stage) {
      stage = state.stage;
      player = createPlayerFor(stage, skill, seed + 1000 * i);
    }
    state.lives = START_LIVES;
    const place = 2 * state.houseIndex + (stage.kind === 'house' ? 0 : 1);
    const { x, y } = stage.player;
    const input = state.status === 'playing' ? player.input() : { ...noInput, jump: i % 2 === 0 };
    watch?.(state, player, input);
    for (const event of stepGame(state, input)) {
      if (event.type === 'tvCaught' || event.type === 'bulbCaught') {
        course.extra[place]!++;
        lives++;
      }
      if (event.type !== 'died') continue;
      course.deaths.push({ place, cause: event.cause, x, y, second: course.seconds[place]!, doing: player.doing, mistake: player.errs });
      if (--lives === 0 && course.endedAt === null) Object.assign(course, { endedAt: place, counted: course.deaths.length });
    }
    course.seconds[place]! += 1 / SIM_HZ;
  }
  if (course.endedAt === null) course.counted = course.deaths.length;
  course.finished = state.status === 'won';
  return course;
}
