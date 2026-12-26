import { it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, stepGame } from '../src/sim/game';
import { createRng } from '../src/sim/rng';
import { createSewer } from '../src/sim/sewer/step';
import { botInput, struggling } from './bot';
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

// How long the sewers are for a player who knows the shortest way, and so never looks for it.
it.each(HOUSES.slice(1).map((next, i) => [HOUSES[i]!.number, next.number]))('sewer %i -> %i', (from, to) => {
  const crossings = Array.from({ length: 10 * RUNS }, (_, i) => crossSewer(createSewer(from!, to!, createRng((i + 1) * 7919)), MAX_SECONDS));
  const finished = crossings.filter(({ events }) => events.at(-1)?.type === 'sewerComplete');
  const seconds = finished.map((c) => c.seconds).sort((a, b) => a - b);
  const at = (share: number) => seconds[Math.floor(share * (seconds.length - 1))]!.toFixed(0);
  console.log(`sewer ${from} -> ${to}: finished ${finished.length}/${crossings.length}, median ${at(0.5)} s, from ${at(0)} to ${at(1)} s`);
});
