import { describe, expect, it } from 'vitest';
import { brokenLight, wave } from '../src/render/waves';
import { WATER_Y } from '../src/sim/sewer/layout';
import { DECK_Y } from '../src/sim/sewer/raft';

const XS = Array.from({ length: 400 }, (_, i) => i * 23);
const TIMES = Array.from({ length: 60 }, (_, i) => i * 0.37);

describe('the surface of the water', () => {
  it('goes up and down around its height, but never over the deck of the raft', () => {
    const heights = TIMES.flatMap((t) => XS.map((x) => wave(x, t)));
    expect(Math.min(...heights)).toBeGreaterThan(DECK_Y + 2);
    expect(Math.min(...heights)).toBeLessThan(WATER_Y - 4);
    expect(Math.max(...heights)).toBeLessThan(WATER_Y + 10);
    expect(Math.abs(heights.reduce((a, b) => a + b) / heights.length - WATER_Y)).toBeLessThan(1);
  });

  it('is slow and smooth', () => {
    for (const x of XS) {
      expect(Math.abs(wave(x, 5.05) - wave(x, 5))).toBeLessThan(1);
      expect(Math.abs(wave(x + 10, 5) - wave(x, 5))).toBeLessThan(2);
    }
  });
});

describe('light on the water', () => {
  const dashes = brokenLight(1000, 1300, 3);

  it('is broken into pieces that lie below the light, and in the water', () => {
    expect(dashes.length).toBeGreaterThan(10);
    for (const { x, y, w, strength } of dashes) {
      expect(x - w / 2).toBeGreaterThan(1000 - 30);
      expect(x + w / 2).toBeLessThan(1300 + 30);
      expect(y).toBeGreaterThan(wave(x, 3));
      expect(strength >= 0 && strength <= 1).toBe(true);
    }
  });

  it('gets weaker with the depth', () => {
    const mean = (list: typeof dashes) => list.reduce((sum, d) => sum + d.strength, 0) / list.length;
    const sorted = [...dashes].sort((a, b) => a.y - b.y);
    const half = sorted.length >> 1;
    expect(mean(sorted.slice(0, half))).toBeGreaterThan(mean(sorted.slice(half)) * 1.5);
  });

  it('stays in its place when the lamp moves on: only its ends change', () => {
    const later = brokenLight(1040, 1340, 3);
    const places = (list: typeof dashes) => list.map((d) => Math.round(d.x)).filter((x) => x > 1100 && x < 1240);
    expect(places(later)).toEqual(places(dashes));
  });

  it('is worked out for what is in view only, if asked', () => {
    const all = brokenLight(0, 4000, 3);
    expect(brokenLight(0, 4000, 3, { from: 1000, to: 1500 })).toEqual(all.filter(({ x }) => x >= 1000 && x <= 1500));
  });
});
