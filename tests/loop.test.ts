import { describe, expect, it } from 'vitest';
import { createLoop, MAX_FRAME_SECONDS } from '../src/loop';
import { DT, SIM_HZ } from '../src/sim/constants';

function counted() {
  let steps = 0;
  const advance = createLoop(() => steps++);
  return { advance, steps: () => steps };
}

describe('fixed-step loop', () => {
  it('runs two steps per 60 fps frame', () => {
    const { advance, steps } = counted();
    advance(1 / 60);
    expect(steps()).toBe(2);
  });

  it.each([30, 60, 75, 144, 240])('runs at SIM_HZ regardless of a %i fps display', (fps) => {
    const { advance, steps } = counted();
    for (let i = 0; i < fps * 10; i++) advance(1 / fps);
    // One step of slack: float rounding may leave the last step pending.
    expect(Math.abs(steps() - SIM_HZ * 10)).toBeLessThanOrEqual(1);
  });

  it('carries the remainder and returns it as alpha', () => {
    const { advance, steps } = counted();
    expect(advance(DT * 0.25)).toBeCloseTo(0.25);
    expect(steps()).toBe(0);
    expect(advance(DT * 1.5)).toBeCloseTo(0.75);
    expect(steps()).toBe(1);
  });

  it('drops time beyond the clamp instead of catching up later', () => {
    const { advance, steps } = counted();
    const alpha = advance(60);
    const afterStall = steps();
    expect(afterStall).toBeGreaterThan(0);
    expect(afterStall).toBeLessThanOrEqual(MAX_FRAME_SECONDS * SIM_HZ);
    expect(alpha).toBeLessThan(1);
    advance(DT);
    expect(steps() - afterStall).toBeLessThanOrEqual(2);
  });
});
