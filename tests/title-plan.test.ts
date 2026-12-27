import { describe, expect, it } from 'vitest';
import { cityLight, LIT_SECONDS, neonLevel } from '../src/render/title-plan';

const TIMES = Array.from({ length: 1200 }, (_, i) => i / 60);
const LETTERS = [0, 1, 2, 3, 4, 5, 6, 7];

describe('the neon sign on the roof', () => {
  it('comes on letter by letter, each with a flicker', () => {
    const starts = LETTERS.map((i) => TIMES.find((t) => neonLevel(i, t) > 0)!);
    expect(neonLevel(0, 0)).toBe(0);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(new Set(starts).size).toBe(8);
    for (const i of LETTERS) {
      const levels = TIMES.filter((t) => t < LIT_SECONDS).map((t) => neonLevel(i, t));
      const drops = levels.slice(1).filter((level, k) => level < levels[k]!).length;
      expect(drops).toBeGreaterThanOrEqual(2);
      expect(Math.max(...levels)).toBeLessThanOrEqual(1);
    }
  });

  it('is all lit then, but for one letter that never quite holds', () => {
    const later = TIMES.filter((t) => t >= LIT_SECONDS);
    const unsteady = LETTERS.filter((i) => later.some((t) => neonLevel(i, t) < 1));
    expect(unsteady).toHaveLength(1);
    expect(later.filter((t) => neonLevel(unsteady[0]!, t) === 1).length / later.length).toBeGreaterThan(0.9);
  });
});

describe('the city at the title', () => {
  it('wakes up and stays awake', () => {
    const levels = TIMES.map(cityLight);
    expect(levels[0]).toBeLessThan(0.3);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(cityLight(LIT_SECONDS)).toBe(1);
  });
});
