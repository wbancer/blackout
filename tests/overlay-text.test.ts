import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { overlayText } from '../src/render/overlay-text';
import { createGame } from '../src/sim/game';

const game = () => createGame(HOUSES, 1);
const LATER = 10;

describe('the words over the picture', () => {
  it('are none while he plays', () => {
    expect(overlayText(game(), LATER)).toBeNull();
  });

  it('say where he is, for a moment and without stopping him', () => {
    expect(overlayText(game(), 0.1)).toMatchObject({ title: 'House 1' });
    expect(overlayText(createGame(HOUSES, 1, 1, 'sewer'), 0.1)).toMatchObject({ title: 'Find house 4' });
  });

  it('count what is left when he has lost a life', () => {
    const state = game();
    state.stage.player.mode = 'dead';
    state.lives = 5;
    expect(overlayText(state, LATER)).toMatchObject({ title: '5 lives left' });
    state.lives = 1;
    expect(overlayText(state, LATER)).toMatchObject({ title: 'Last life' });
    // What follows says it better.
    state.lives = 0;
    expect(overlayText(state, LATER)).toBeNull();
  });

  it.each([
    ['houseComplete', 'House 1 complete', 'Space: down into the sewer'],
    ['gameOver', 'Game over', 'Space: new game'],
    ['won', 'All houses are live!', 'Space: new game'],
  ] as const)('tell the key: %s', (status, title, prompt) => {
    const state = Object.assign(game(), { status, score: 420 });
    expect(overlayText(state, LATER)).toMatchObject({ title, prompt, score: 'Score 420' });
  });

  it('name no key as long as it is ignored', () => {
    expect(overlayText(Object.assign(game(), { status: 'gameOver', lockedFor: 0.3 }), LATER)).toMatchObject({ prompt: '' });
  });

  it('wait in the ending until all is lit', () => {
    expect(overlayText(Object.assign(game(), { status: 'won', lockedFor: 0.3 }), LATER)).toBeNull();
  });
});
