import { describe, expect, it } from 'vitest';
import { isFootDown } from '../src/audio/feet';
import { createPoser } from '../src/render/actors/pose';
import { createPlayer, type Player } from '../src/sim/player';

/** What is heard and what is seen of someone who moves on so many units at a time. */
function watch(states: Player[]) {
  const poser = createPoser();
  for (let i = 0; i < 30; i++) poser.update(states[0]!, 1 / 60, false);
  const seen = states.map((state) => poser.update(state, 1e-9, false).pose.feet.map((f) => ({ ...f, onLevel: f.y + state.y })));
  return states.slice(1).map((state, i) => ({ isHeard: isFootDown(states[i]!, state), before: seen[i]!, now: seen[i + 1]! }));
}
const STEP = 0.5;
const count = (steps: { isHeard: boolean }[]) => steps.filter((s) => s.isHeard).length;

describe('steps', () => {
  it('are heard when a foot of the picture comes down', () => {
    const states = Array.from({ length: 1001 }, (_, i): Player => ({ ...createPlayer(i * STEP, 0), mode: 'ground', vx: 300, phase: 10 + i * STEP }));
    const steps = watch(states);
    expect(count(steps)).toBe(10);
    for (const { isHeard, before, now } of steps) {
      const isDown = [0, 1].some((side) => before[side]!.y < 0 && now[side]!.y === 0);
      expect(isHeard).toBe(isDown);
    }
  });

  it.each([['up', -1], ['down', 1]] as const)('are heard on a ladder when a foot takes hold, on the way %s', (_, dir) => {
    const states = Array.from({ length: 961 }, (_, i): Player => ({ ...createPlayer(0, 1003 + dir * i * STEP * 0.5), mode: 'ladder' }));
    const steps = watch(states);
    expect(count(steps)).toBe(10);
    const holds = ({ before, now }: (typeof steps)[number]) => [0, 1].map((side) => Math.abs(now[side]!.onLevel - before[side]!.onLevel) < 1e-6);
    // One of them has moved up to then, and stays where it is from then on.
    steps.slice(0, -1).forEach((step, i) => {
      const [now, next] = [holds(step), holds(steps[i + 1]!)];
      expect(step.isHeard).toBe([0, 1].some((side) => !now[side] && next[side]));
    });
  });

  it('are not heard of someone who stands, flies or is carried', () => {
    const standing: Player = { ...createPlayer(0, 0), mode: 'ground', phase: 48 };
    expect(isFootDown(standing, standing)).toBe(false);
    for (const mode of ['air', 'carried', 'dead'] as const) expect(isFootDown({ ...standing, mode, phase: 40 }, { ...standing, mode, phase: 60 })).toBe(false);
    expect(isFootDown({ ...standing, mode: 'air', phase: 40 }, { ...standing, phase: 60 })).toBe(false);
  });
});
