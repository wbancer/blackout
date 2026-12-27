import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { addScore, isBest, scoreOf, type Score } from '../src/high-scores';
import { createGame } from '../src/sim/game';

const entry = (score: number, date = '2026-12-27'): Score => ({ score, reached: 1, from: null, date });

describe('the high scores', () => {
  it('are the best five, the best one first', () => {
    const list = [300, 100, 500, 200, 400, 50].reduce((all, score) => addScore(all, entry(score)), [] as readonly Score[]);
    expect(list.map((s) => s.score)).toEqual([500, 400, 300, 200, 100]);
  });

  it('do not list a score of 0', () => {
    expect(addScore([], entry(0))).toEqual([]);
    expect(isBest([], entry(0))).toBe(false);
  });

  it('put the older one first if two are equal', () => {
    const list = addScore([entry(100, '2026-01-01')], entry(100, '2026-01-02'));
    expect(list.map((s) => s.date)).toEqual(['2026-01-01', '2026-01-02']);
  });

  it('know a new best one', () => {
    expect(isBest([], entry(10))).toBe(true);
    expect(isBest([entry(100)], entry(101))).toBe(true);
    expect(isBest([entry(100)], entry(100))).toBe(false);
  });
});

describe('the score of a game', () => {
  const day = new Date(2026, 0, 5, 23, 30);

  it('tells how far it went, and where it began if not in the first house', () => {
    const game = Object.assign(createGame(HOUSES, 1), { score: 420 });
    expect(scoreOf(game, day)).toEqual({ score: 420, reached: 1, from: null, date: '2026-01-05' });
    Object.assign(game, { houseIndex: 3 });
    expect(scoreOf(game, day)).toMatchObject({ reached: 5, from: null });
    expect(scoreOf(createGame(HOUSES, 1, 2), day)).toMatchObject({ reached: 4, from: 4 });
  });

  it('tells that all houses are live', () => {
    expect(scoreOf(Object.assign(createGame(HOUSES, 1, 7), { status: 'won' }), day)).toMatchObject({ reached: 'all', from: 12 });
  });
});
