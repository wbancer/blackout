import { describe, expect, it } from 'vitest';
import { LETTERS_OUT_SECONDS, LIGHTS_OUT_SECONDS, lettersLeft, lightsLeft } from '../src/render/lights-out';

const TIMES = Array.from({ length: 1201 }, (_, i) => i / 120);

describe('the lights of the city when the game is over', () => {
  it('are all on at first, and all out in the end', () => {
    expect(lightsLeft(300, 0)).toBe(300);
    expect(lightsLeft(300, 0.3)).toBe(300);
    expect(lightsLeft(300, LIGHTS_OUT_SECONDS - 0.5)).toBeGreaterThan(0);
    expect(lightsLeft(300, LIGHTS_OUT_SECONDS)).toBe(0);
    expect(lightsLeft(300, 1000)).toBe(0);
  });

  it('go out one after the other, never many at once, and none comes back', () => {
    const left = TIMES.map((t) => lightsLeft(300, t));
    left.slice(1).forEach((n, i) => {
      expect(n).toBeLessThanOrEqual(left[i]!);
      expect(left[i]! - n).toBeLessThanOrEqual(2);
    });
  });

  it('leave the name of the game for the very last', () => {
    expect(lettersLeft(8, LIGHTS_OUT_SECONDS)).toBe(8);
    expect(lettersLeft(8, LETTERS_OUT_SECONDS)).toBe(0);
    const left = TIMES.map((t) => lettersLeft(8, t));
    expect(new Set(left).size).toBe(9);
    expect(left).toEqual([...left].sort((a, b) => b - a));
  });
});
