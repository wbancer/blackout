import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { createGame } from '../src/sim/game';
import { playCarefully } from './careful-game';
import { AVERAGE, type Skill } from './careful-senses';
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

describe('the whole game, with the lives it gives', { timeout: 60_000 }, () => {
  const play = (skill: Skill, seed: number) => {
    const state = createGame(HOUSES, seed);
    playCarefully(state, skill, seed, 7200, true);
    return state;
  };

  it.each([1, 2, 3, 4, 5])('is won by a careful player with seed %i', (seed) => {
    expect(play(AVERAGE, seed)).toMatchObject({ status: 'won', houseIndex: HOUSES.length - 1 });
  });

  it('is lost by someone who overlooks every danger', () => {
    expect(play({ ...AVERAGE, mistakes: 1 }, 1)).toMatchObject({ status: 'gameOver', lives: 0 });
  });
});
