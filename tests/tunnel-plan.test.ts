import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { ARCHES, SIGN_ROOM, tunnelPlan, type Fixture } from '../src/render/tunnel-plan';
import { createSewerAfter } from '../src/sim/game';
import { createRng } from '../src/sim/rng';
import { TIERS } from '../src/sim/sewer/layout';

const sewers = HOUSES.slice(0, -1).map((_, i) => createSewerAfter(HOUSES, i, createRng(i + 1)).layout);
const LADDER_HALF = 24;
const gap = (a: Fixture, b: Fixture) => Math.abs(a.x - b.x) - (a.w + b.w) / 2;
const isArch = (f: Fixture) => (ARCHES as readonly string[]).includes(f.kind);

describe.each(sewers.map((layout) => ({ layout, name: layout.goal.number })))('the scenery on the way to house $name', ({ layout }) => {
  const plan = tunnelPlan(layout);
  const ofTier = (tier: number) => plan.filter((f) => f.tier === tier);

  it('is the same every time, and tells nothing about the walls', () => {
    expect(tunnelPlan(layout)).toEqual(plan);
    expect(tunnelPlan({ ...layout, walls: [] })).toEqual(plan);
  });

  it('stays clear of ladders, signs and the ends of the sewer', () => {
    for (const f of plan) {
      expect(f.x - f.w / 2).toBeGreaterThanOrEqual(0);
      expect(f.x + f.w / 2).toBeLessThanOrEqual(layout.width);
      // Pipes and cables pass behind ladders.
      if (f.zone === 'ceiling') continue;
      for (const { x, top, bottom } of layout.terrain.ladders) {
        const floor = 384 + 184 * f.tier;
        if (top < floor && bottom > floor - 170) expect(Math.abs(x - f.x)).toBeGreaterThanOrEqual(f.w / 2 + LADDER_HALF);
      }
      if (f.tier > 0) continue;
      for (const h of layout.houses) expect(f.x + f.w / 2 <= h.x || f.x - f.w / 2 >= h.x + SIGN_ROOM).toBe(true);
    }
  });

  it('never puts one thing on another', () => {
    for (let tier = 0; tier <= TIERS; tier++) {
      for (const zone of ['wall', 'ceiling'] as const) {
        const here = ofTier(tier).filter((f) => f.zone === zone);
        here.forEach((a, i) => here.slice(i + 1).forEach((b) => expect(gap(a, b)).toBeGreaterThanOrEqual(8)));
      }
    }
  });

  it('does not repeat in step: no arch above another one, and never the same distance on', () => {
    for (let tier = 0; tier < TIERS; tier++) {
      const arches = ofTier(tier).filter(isArch).map((f) => f.x);
      if (tier > 0) for (const x of arches) for (const above of ofTier(tier - 1).filter(isArch)) expect(Math.abs(above.x - x)).toBeGreaterThan(150);
      const steps = arches.slice(1).map((x, i) => x - arches[i]!);
      expect(Math.min(...steps, Infinity)).toBeGreaterThan(400);
      if (steps.length > 3) expect(Math.max(...steps) - Math.min(...steps)).toBeGreaterThan(200);
    }
  });

  it('warns of the water at both ladders down to it', () => {
    const warnings = plan.filter((f) => f.kind === 'warning');
    expect(warnings).toHaveLength(layout.crossing ? 2 : 0);
    expect(warnings.every((f) => f.tier === TIERS)).toBe(true);
  });
});
