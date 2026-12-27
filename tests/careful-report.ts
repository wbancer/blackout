import type { Reporter } from 'vitest/node';
import { HOUSES } from '../src/data/houses';
import type { Course, Death } from './careful-game';

const PLACES = HOUSES.flatMap(({ number }, i) => {
  const next = HOUSES[i + 1];
  return next ? [`house ${number}`, `sewer ${number} -> ${next.number}`] : [`house ${number}`];
});

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!;
const percent = (share: number) => `${(100 * share).toFixed(0)}%`;

/** How often each one occurs, the most frequent first. */
function tally(names: string[], show: (count: number) => string): string {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name} ${show(count)}`).join(', ') || '-';
}

/** Twice the standard error: the true mean lies within that of the measured one in 19 of 20 cases. */
function margin(values: number[]): number {
  const mean = sum(values) / values.length;
  return 2 * Math.sqrt(sum(values.map((v) => (v - mean) ** 2)) / values.length ** 2);
}

function describe(name: string, courses: Course[]): string {
  const games = courses.length;
  const won = courses.filter((c) => c.finished && c.endedAt === null).length;
  const inPlace = (place: number) => courses.map((c) => c.deaths.filter((d) => d.place === place));
  /** Those of a game that ends with the last life. */
  const real = courses.flatMap((c) => c.deaths.slice(0, c.counted));
  const share = (of: (death: Death) => string) => tally(real.map(of), (n) => percent(n / real.length));
  const perGame = courses.map((c) => c.deaths.length);
  // Also right if all games are won, or none: the rule of three.
  const wonMargin = won % games === 0 ? 3 / games : 2 * Math.sqrt((won / games) * (1 - won / games) / games);
  return [
    `\n${name} careful player: ${games} games, ${percent(won / games)} won (+-${percent(wonMargin)}), ` +
      `${(sum(perGame) / games).toFixed(2)} deaths (+-${margin(perGame).toFixed(2)}) and ${(sum(courses.flatMap((c) => c.extra)) / games).toFixed(1)} extra lives per game`,
    ...PLACES.map((place, i) => {
      const deaths = inPlace(i);
      const counts = deaths.map((d) => d.length);
      return (
        `  ${place.padEnd(15)} ${(sum(counts) / games).toFixed(2)} deaths (+-${margin(counts).toFixed(2)}), ` +
        `median ${median(courses.map((c) => c.seconds[i]!)).toFixed(0)} s, by cause: ${tally(deaths.flat().map((d) => d.cause), (n) => (n / games).toFixed(2))}`
      );
    }),
    `  lost games end in: ${tally(courses.flatMap((c) => (c.endedAt === null ? [] : [PLACES[c.endedAt]!])), String)}`,
    `  deaths by cause: ${share((d) => d.cause)}`,
    `  deaths by place: ${share((d) => PLACES[d.place]!)}`,
    `  from a mistake of his: ${percent(real.filter((d) => d.mistake).length / real.length)}`,
  ].join('\n');
}

/** Adds up the games of all workers, and prints what came out. */
export const carefulReport: Reporter = {
  onTestRunEnd(modules) {
    const results = new Map<string, Course[]>();
    for (const test of modules.flatMap((m) => [...m.children.allTests()])) {
      const { courses } = test.meta();
      if (courses) results.set(test.name, [...(results.get(test.name) ?? []), ...courses]);
    }
    for (const [name, courses] of results) console.log(describe(name, courses));
  },
};
