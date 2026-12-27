import { describe, expect, it } from 'vitest';
import { hearFrom, loudest } from '../src/audio/hearing';

const ear = { x: 1000, y: 800 };
const at = (dx: number, dy = 0, heights = 1) => hearFrom(ear, { x: 1000 + dx, y: 800 + dy }, 900, heights);

describe('what comes from somewhere', () => {
  it('is loudest close by, gets quieter with the distance, and is not heard from too far', () => {
    const volumes = [0, 100, 300, 600, 899].map((dx) => at(dx).volume);
    expect(volumes[0]).toBe(1);
    expect(volumes).toEqual([...volumes].sort((a, b) => b - a));
    expect(new Set(volumes).size).toBe(5);
    expect(at(900).volume).toBe(0);
    expect(at(5000).volume).toBe(0);
  });

  it('comes from its side, the more the farther it is off', () => {
    expect(at(0).pan).toBe(0);
    expect(at(-300).pan).toBeCloseTo(-at(300).pan);
    expect(at(300).pan).toBeGreaterThan(0.2);
    expect(at(600).pan).toBeGreaterThan(at(300).pan);
    // Never in one ear alone.
    expect(at(5000).pan).toBeLessThan(1);
  });

  it('is quieter through floors', () => {
    expect(at(0, 200).volume).toBe(at(200).volume);
    expect(at(0, 200, 3).volume).toBe(at(600).volume);
    expect(at(0, 200, 3).pan).toBe(0);
  });
});

it('of several alike only the loudest one is heard', () => {
  expect(loudest([at(600), at(-200), at(400)])).toEqual(at(-200));
  expect(loudest([])).toBeUndefined();
});
