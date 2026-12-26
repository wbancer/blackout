import { describe, expect, it } from 'vitest';
import { chance, createRng, int, next, pick, range, shuffled } from '../src/sim/rng';

const draw = (rng: ReturnType<typeof createRng>, n: number) => Array.from({ length: n }, () => next(rng));

describe('rng', () => {
  it('is reproducible from a seed and differs between seeds', () => {
    expect(draw(createRng(1), 20)).toEqual(draw(createRng(1), 20));
    expect(draw(createRng(1), 20)).not.toEqual(draw(createRng(2), 20));
  });

  it('continues the same sequence after a JSON round trip', () => {
    const rng = createRng(42);
    draw(rng, 5);
    const restored = JSON.parse(JSON.stringify(rng)) as typeof rng;
    expect(draw(restored, 20)).toEqual(draw(rng, 20));
  });

  it('next is spread over [0, 1)', () => {
    const values = draw(createRng(7), 10_000);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((a, b) => a + b, 0) / values.length).toBeCloseTo(0.5, 1);
  });

  it('range stays in [min, max)', () => {
    const rng = createRng(3);
    for (let i = 0; i < 1000; i++) {
      const v = range(rng, -5, 5);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(5);
    }
  });

  it('int covers both ends inclusively', () => {
    const rng = createRng(3);
    const seen = new Set(Array.from({ length: 1000 }, () => int(rng, 1, 4)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });

  it('chance respects 0 and 1', () => {
    const rng = createRng(3);
    for (let i = 0; i < 100; i++) {
      expect(chance(rng, 0)).toBe(false);
      expect(chance(rng, 1)).toBe(true);
    }
  });

  it('pick reaches every item and rejects an empty list', () => {
    const rng = createRng(3);
    const seen = new Set(Array.from({ length: 200 }, () => pick(rng, ['a', 'b', 'c'])));
    expect(seen.size).toBe(3);
    expect(() => pick(rng, [])).toThrow();
  });
});

it('shuffled returns the same items in every order', () => {
  const rng = createRng(9);
  const orders = Array.from({ length: 200 }, () => shuffled(rng, [1, 2, 3]).join(''));
  expect([...new Set(orders)].sort()).toEqual(['123', '132', '213', '231', '312', '321']);
});
