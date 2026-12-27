import type { GameState } from './sim/game';

export interface Score {
  score: number;
  /** Number of the last house that was entered, or that all of them are live. */
  reached: number | 'all';
  /** Number of the house where the game began, if that was not the first one. */
  from: number | null;
  /** The day, like 2026-12-27. */
  date: string;
}

const PLACES = 5;

/** The list with `entry` in its place, if it is good enough. Of two that are equal the older one comes first. */
export const addScore = (list: readonly Score[], entry: Score): Score[] =>
  [...list, entry].filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, PLACES);

export const isBest = (list: readonly Score[], entry: Score): boolean => addScore(list, entry)[0] === entry;

/** What is to be listed of a game that ends on the given day. */
export function scoreOf({ houses, houseIndex, startIndex, score, status }: GameState, day: Date): Score {
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return {
    score,
    reached: status === 'won' ? 'all' : houses[houseIndex]!.number,
    from: startIndex === 0 ? null : houses[startIndex]!.number,
    date: [day.getFullYear(), twoDigits(day.getMonth() + 1), twoDigits(day.getDate())].join('-'),
  };
}
