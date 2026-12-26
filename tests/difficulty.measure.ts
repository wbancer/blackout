import { it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, stepGame } from '../src/sim/game';
import { botInput, struggling } from './bot';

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
      for (const event of stepGame(game, struggling(game.house, botInput(game.house), i))) {
        if (event.type === 'died') deaths[event.cause] = (deaths[event.cause] ?? 0) + 1;
      }
    }
    if (game.status === 'won') seconds.push(i / SIM_HZ);
  }
  const perRun = Object.values(deaths).reduce((a, b) => a + b, 0) / RUNS;
  const median = seconds.sort((a, b) => a - b)[seconds.length >> 1]?.toFixed(0);
  console.log(`house ${house.number}: finished ${seconds.length}/${RUNS}, median ${median} s, ${perRun} deaths per run`, deaths);
});
