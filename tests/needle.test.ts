import { describe, expect, it } from 'vitest';
import { createNeedle } from '../src/render/needle';

const DIGIT = Math.PI / 5;
/** Angles, in digits, of a needle that rests at `from` and then has to go to `to`. */
function swing(from: number, to: number, seconds = 1.5, dt = 1 / 60) {
  const needle = createNeedle();
  for (let i = 0; i < 300; i++) needle.update(from, dt);
  return Array.from({ length: Math.round(seconds / dt) }, () => needle.update(to, dt) / DIGIT);
}

describe('the needle of a dial', () => {
  it('takes its time, swings a little too far, and comes to rest', () => {
    const angles = swing(0, 4);
    expect(angles[0]!).toBeLessThan(1);
    const most = Math.max(...angles);
    expect(most).toBeGreaterThan(4.1);
    expect(most).toBeLessThan(4.8);
    for (const angle of angles.slice(36)) expect(Math.abs(angle - 4)).toBeLessThan(0.1);
    expect(angles.at(-1)).toBeCloseTo(4, 3);
  });

  it('goes the short way round, past the zero', () => {
    const angles = swing(9, 0);
    // From 0 to 9 it went backwards, too.
    expect(angles[0]!).toBeLessThan(-0.5);
    for (const angle of angles) expect(Math.abs(angle)).toBeLessThan(1.1);
    expect(angles.at(-1)).toBeCloseTo(0, 3);
    expect(swing(0, 9).at(-1)).toBeCloseTo(-1, 3);
  });

  it('does not run wild when a frame takes long', () => {
    for (const angle of swing(0, 4, 3, 0.25)) expect(Math.abs(angle)).toBeLessThan(5);
  });
});
