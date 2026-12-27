import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { FACADE, faceOf, isFinished, streetPlan, THING_W } from '../src/render/street-plan';
import { houseLook } from '../src/render/house-look';
import { createSewerAfter } from '../src/sim/game';
import { createRng } from '../src/sim/rng';

const sewers = HOUSES.slice(0, -1).map((_, i) => createSewerAfter(HOUSES, i, createRng(i + 1)).layout);

describe('the houses on the street', () => {
  it('have light if they have been finished, and else are dark', () => {
    const lit = sewers.map(({ houses, goal }) => houses.filter((h) => isFinished(h.number, goal.number, HOUSES)).map((h) => h.number));
    // There is no job in number 3, so nobody has brought it light.
    expect(lit).toEqual([[1], [2], [4], [5], [7], [8], [10]]);
  });

  it('look like the towers with their number, and those without a job have a face, too', () => {
    for (const def of HOUSES) expect(faceOf(def.number, HOUSES)).toMatchObject(houseLook(def));
    expect(faceOf(3, HOUSES).roof).toHaveLength(3);
    expect(faceOf(3, HOUSES)).toEqual(faceOf(3, HOUSES));
  });
});

describe.each(sewers.map((layout) => ({ layout, name: layout.goal.number })))('the street to house $name', ({ layout }) => {
  const things = streetPlan(layout);

  it('has nothing in front of a house, and nothing in front of something else', () => {
    things.forEach((a, i) => {
      const half = THING_W[a.kind] / 2;
      for (const h of layout.houses) expect(a.x + half <= h.x + FACADE.left || a.x - half >= h.x + FACADE.left + FACADE.w).toBe(true);
      for (const b of things.slice(i + 1)) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(half + THING_W[b.kind] / 2);
    });
  });

  it('has a lamp every so often, and trees', () => {
    const lamps = things.filter((t) => t.kind === 'lamp').map((t) => t.x);
    lamps.slice(1).forEach((x, i) => {
      expect(x - lamps[i]!).toBeGreaterThan(350);
      expect(x - lamps[i]!).toBeLessThan(1400);
    });
    expect(things.filter((t) => t.kind === 'tree').length).toBeGreaterThan(layout.width / 700);
  });
});
