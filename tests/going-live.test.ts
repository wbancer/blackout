import { describe, expect, it } from 'vitest';
import { applianceLevel, branchFill, createLiveClock, floodLevel, GOING_LIVE_SECONDS, lampLevel, PULSE_SECONDS, pulseReach, shakeAt, startOrder, swayAt } from '../src/render/going-live';
import { CABLE_H, MAINS_X } from '../src/sim/house/layout';
import { createCorridor } from '../src/sim/house/wiring';

const TIMES = Array.from({ length: 601 }, (_, i) => i / 400);
const HALF = (MAINS_X[1] - MAINS_X[0]) / 2;

describe('the pulse', () => {
  it('runs from both mains to the middle, and then has filled all branches, within its time', () => {
    expect(pulseReach(0)).toBe(0);
    expect(pulseReach(PULSE_SECONDS / 2)).toBeGreaterThan(HALF / 3);
    expect(pulseReach(PULSE_SECONDS / 2)).toBeLessThan(HALF);
    expect(pulseReach(PULSE_SECONDS)).toBeGreaterThanOrEqual(HALF);
    for (const x of [420, 700, 960, 1200, 1500]) expect(branchFill(PULSE_SECONDS, x, CABLE_H)).toBe(1);
  });

  it('enters a branch only when it gets there, from whichever main is nearer', () => {
    const at = (reach: number) => (PULSE_SECONDS * reach) / pulseReach(PULSE_SECONDS);
    expect(branchFill(at(290), 700, CABLE_H)).toBe(0);
    expect(branchFill(at(300 + CABLE_H / 2), 700, CABLE_H)).toBeCloseTo(0.5);
    expect(branchFill(at(120), 1400, CABLE_H)).toBe(branchFill(at(120), 520, CABLE_H));
  });
});

describe('the lamps', () => {
  it('are out until the pulse has come, flicker twice, and are on after half a second', () => {
    const levels = TIMES.map(lampLevel);
    expect(lampLevel(PULSE_SECONDS - 0.01)).toBe(0);
    expect(lampLevel(PULSE_SECONDS + 0.5)).toBe(1);
    expect(lampLevel(Infinity)).toBe(1);
    const dips = levels.filter((v, i) => i > 0 && i < levels.length - 1 && v < 0.5 && levels[i - 1]! >= 0.5);
    expect(dips).toHaveLength(2);
    for (const v of levels) expect(v >= 0 && v <= 1).toBe(true);
  });

  it('flood the room with colour, which never goes back', () => {
    const levels = TIMES.map(floodLevel);
    expect(floodLevel(PULSE_SECONDS)).toBe(0);
    expect(floodLevel(PULSE_SECONDS + 0.5)).toBe(1);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });

  it('sway a little at first, and then hang still', () => {
    for (const t of TIMES) expect(Math.abs(swayAt(t))).toBeLessThan(0.16);
    expect(Math.max(...TIMES.map((t) => Math.abs(swayAt(t))))).toBeGreaterThan(0.05);
    expect(swayAt(0)).toBe(0);
    expect(Math.abs(swayAt(8))).toBeLessThan(0.002);
    expect(swayAt(Infinity)).toBe(0);
  });
});

describe('the appliances', () => {
  it('start in the order in which the pulse gets to them', () => {
    expect(startOrder([540, 1390, 960])).toEqual([1, 0, 2]);
    expect(startOrder([])).toEqual([]);
  });

  it('start one after the other, and all run in the end', () => {
    const start = (order: number) => TIMES.find((t) => applianceLevel(t, order) > 0)!;
    expect(start(0)).toBeGreaterThanOrEqual(PULSE_SECONDS);
    for (const order of [1, 2, 3]) expect(start(order) - start(order - 1)).toBeGreaterThan(0.08);
    // No corridor feeds more than four.
    for (const order of [0, 1, 2, 3]) expect(applianceLevel(GOING_LIVE_SECONDS, order)).toBe(1);
  });
});

it('the shake is very small, and over in a fifth of a second', () => {
  const offsets = TIMES.map(shakeAt);
  for (const { x, y } of offsets) expect(Math.hypot(x, y)).toBeLessThanOrEqual(5);
  const shaking = TIMES.filter((_, i) => offsets[i]!.x !== 0 || offsets[i]!.y !== 0);
  expect(shaking.length).toBeGreaterThan(0);
  expect(shaking.at(-1)! - shaking[0]!).toBeLessThanOrEqual(0.2);
});

describe('the clock of the live corridors', () => {
  const dead = createCorridor([]);
  const live = { ...dead, live: true };

  it('counts from the moment in which a corridor goes live', () => {
    const clock = createLiveClock();
    expect(clock.update([dead, dead], 0.1)).toEqual([]);
    expect(clock.ages).toEqual([null, null]);
    expect(clock.update([dead, live], 0.1)).toEqual([1]);
    expect(clock.ages).toEqual([null, 0]);
    expect(clock.update([dead, live], 0.25)).toEqual([]);
    expect(clock.ages).toEqual([null, 0.25]);
  });

  it('takes a corridor that was live from the beginning as live for ever', () => {
    const clock = createLiveClock();
    expect(clock.update([live], 0.1)).toEqual([]);
    expect(clock.ages).toEqual([Infinity]);
  });
});
