import { inject, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { createGame } from '../src/sim/game';
import { playCarefully, type Course } from './careful-game';
import { AVERAGE, STRONGER, WEAKER, type Skill } from './careful-senses';

declare module 'vitest' {
  interface ProvidedContext {
    /** Which share of the games this worker plays. */
    part: number;
    parts: number;
  }
  interface TaskMeta {
    courses?: Course[];
  }
}

// How a player who takes care gets through the whole game. Several workers share the games, and `careful-report.ts`
// adds up what they have found. Run with `npm run difficulty`.
const MAX_SECONDS = 7200;
const PLAYERS: [name: string, skill: Skill, games: number][] = [
  ['average', AVERAGE, 210],
  ['weaker', WEAKER, 90],
  ['stronger', STRONGER, 60],
];

it.for(PLAYERS)('%s', ([, skill, games], { task }) => {
  const mine = Array.from({ length: games }, (_, i) => i + 1).filter((seed) => seed % inject('parts') === inject('part'));
  task.meta.courses = mine.map((seed) => playCarefully(createGame(HOUSES, seed * 7919), skill, seed * 104729, MAX_SECONDS));
});
