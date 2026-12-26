import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { createGame } from '../src/sim/game';
import { playGame } from './game-bot';

describe('the whole game, with all enemies', { timeout: 60_000 }, () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('is won with seed %i, on one battery per job', (seed) => {
    const state = createGame(HOUSES, seed);
    const { events, lowest } = playGame(state, 3600);
    expect(state).toMatchObject({ status: 'won', houseIndex: HOUSES.length - 1 });
    const count = (type: string) => events.filter((e) => e.type === type).length;
    expect([count('houseComplete'), count('sewerComplete')]).toEqual([8, 7]);
    // Nobody dodges here, so there is something to survive.
    expect(count('died')).toBeGreaterThan(0);
    expect(events.filter((e) => e.type === 'died' && e.cause === 'battery')).toEqual([]);
    expect(Math.min(...lowest)).toBeGreaterThan(0);
  });
});
