import { expect, it } from 'vitest';
import www from '../www/worker';

it('www leads to the same page of the main address', () => {
  const answer = www.fetch(new Request('https://www.blackoutgame.dev/assets/a.js?house=2&seed=5'));
  expect(answer.status).toBe(301);
  expect(answer.headers.get('location')).toBe('https://blackoutgame.dev/assets/a.js?house=2&seed=5');
});
