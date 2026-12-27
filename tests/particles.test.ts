import { describe, expect, it } from 'vitest';
import { createPool, type Particle } from '../src/render/particles';

const crumb = (changes: Partial<Particle> = {}): Omit<Particle, 'age'> => ({ x: 0, y: 0, vx: 0, vy: 0, size: 3, color: 0xffffff, life: 1, gravity: 0, hot: false, shape: 'crumb', ...changes });

describe('the pool of particles', () => {
  function seen(pool: ReturnType<typeof createPool>, seconds: number) {
    const all: Particle[] = [];
    pool.update(seconds, (p) => all.push({ ...p }));
    return all;
  }

  it('moves them, and lets them fall', () => {
    const pool = createPool(10);
    pool.add(crumb({ vx: 10, gravity: 100 }));
    seen(pool, 0.5);
    const [p] = seen(pool, 0.4);
    expect(p!.x).toBeCloseTo(9);
    expect(p!.y).toBeGreaterThan(20);
    expect(p!.age).toBeCloseTo(0.9);
  });

  it('shows each only as long as it lives', () => {
    const pool = createPool(10);
    pool.add(crumb({ life: 0.3 }));
    pool.add(crumb({ life: 0.9, x: 7 }));
    expect(seen(pool, 0.2)).toHaveLength(2);
    expect(seen(pool, 0.2)).toMatchObject([{ x: 7 }]);
    expect(seen(pool, 1)).toEqual([]);
  });

  it('never holds more than there is room for: the oldest ones go first', () => {
    const pool = createPool(4);
    for (let i = 0; i < 6; i++) pool.add(crumb({ x: i }));
    expect(seen(pool, 0.1).map((p) => p.x).sort()).toEqual([2, 3, 4, 5]);
  });
});
