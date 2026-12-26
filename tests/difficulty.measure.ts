import { it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, createSewerAfter, stepGame } from '../src/sim/game';
import { createRng } from '../src/sim/rng';
import { botInput, struggling } from './bot';
import { playGame } from './game-bot';
import { houseOf } from './house';
import { crossSewer } from './sewer-bot';

// How hard the houses are for a player who only wires and never dodges. Run with `npm run difficulty`.
const RUNS = 20;
const MAX_SECONDS = 600;

it.each(HOUSES)('house $number', (house) => {
  const deaths: Record<string, number> = {};
  const seconds: number[] = [];
  for (let seed = 1; seed <= RUNS; seed++) {
    const game = createGame([house], seed * 7919);
    let i = 0;
    for (; i < MAX_SECONDS * SIM_HZ && game.status === 'playing'; i++) {
      for (const event of stepGame(game, struggling(houseOf(game), botInput(houseOf(game)), i))) {
        if (event.type === 'died') deaths[event.cause] = (deaths[event.cause] ?? 0) + 1;
      }
    }
    if (game.status === 'won') seconds.push(i / SIM_HZ);
  }
  const perRun = Object.values(deaths).reduce((a, b) => a + b, 0) / RUNS;
  const median = seconds.sort((a, b) => a - b)[seconds.length >> 1]?.toFixed(0);
  console.log(`house ${house.number}: finished ${seconds.length}/${RUNS}, median ${median} s, ${perRun} deaths per run`, deaths);
});

// How low the battery gets in each job, that is a house and the sewer after it, in games played in one run.
it('battery', () => {
  const games = Array.from({ length: RUNS }, (_, i) => {
    const game = createGame(HOUSES, (i + 1) * 7919);
    const { events, lowest } = playGame(game, 8 * MAX_SECONDS);
    return { won: game.status === 'won', events, lowest };
  });
  const runOut = games.flatMap((g) => g.events).filter((e) => e.type === 'died' && e.cause === 'battery').length;
  console.log(`whole game: won ${games.filter((g) => g.won).length}/${RUNS}, battery empty ${runOut} times; left at the end of each job, median and lowest:`);
  HOUSES.forEach(({ number }, i) => {
    const left = games.map((g) => g.lowest[i]!).sort((a, b) => a - b);
    console.log(`job ${number}: ${left[RUNS >> 1]!.toFixed(0)}, ${left[0]!.toFixed(0)}`);
  });
});

// How long the sewers are for a player who knows the shortest way, and so never looks for it,
// and how often he dies if he takes no notice of crocodiles and what comes out of their eggs.
it.each(HOUSES.slice(1).map((next, i) => [HOUSES[i]!.number, next.number, i]))('sewer %i -> %i', (from, to, index) => {
  let crocodiles = 0;
  const crossings = Array.from({ length: 10 * RUNS }, (_, i) => {
    const rng = createRng((i + 1) * 7919);
    const sewer = createSewerAfter(HOUSES, index!, rng);
    crocodiles = sewer.crocodiles.length;
    return crossSewer(sewer, MAX_SECONDS, rng);
  });
  const finished = crossings.filter(({ events }) => events.at(-1)?.type === 'sewerComplete');
  const seconds = finished.map((c) => c.seconds).sort((a, b) => a - b);
  const at = (share: number) => seconds[Math.floor(share * (seconds.length - 1))]!.toFixed(0);
  const rafting = crossings.map((c) => c.rafting).sort((a, b) => a - b);
  const deaths: Record<string, number> = {};
  for (const event of crossings.flatMap((c) => c.events)) if (event.type === 'died') deaths[event.cause] = (deaths[event.cause] ?? 0) + 1;
  const perRun = Object.values(deaths).reduce((a, b) => a + b, 0) / crossings.length;
  const eggs = ['eggLaid', 'hatched', 'bulbCaught']
    .map((type) => `${type} ${crossings.flatMap((c) => c.events).filter((e) => e.type === type).length / crossings.length}`)
    .join(', ');
  console.log(
    `sewer ${from} -> ${to}, ${crocodiles} crocodiles: finished ${finished.length}/${crossings.length}, median ${at(0.5)} s, from ${at(0)} to ${at(1)} s, ${perRun} deaths per run`,
    deaths,
    `per run: ${eggs}`,
    `at the raft: median ${rafting[rafting.length >> 1]!.toFixed(0)} s, from ${rafting[0]!.toFixed(0)} to ${rafting.at(-1)!.toFixed(0)} s`,
  );
});
