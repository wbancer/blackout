import { expect, it } from 'vitest';
import { createMotion } from '../src/render/motion';

it('shows known things between the last two steps, and new ones where they are', () => {
  const motion = createMotion();
  const rat = { x: 100, y: 50, phase: 0, kind: 'rat' };
  motion.remember([rat]);
  Object.assign(rat, { x: 110, phase: 10 });
  expect(motion.at(rat, 0.5)).toEqual({ x: 105, y: 50, phase: 5, kind: 'rat' });
  expect(rat.x).toBe(110);
  expect(motion.at({ ...rat }, 0.5).x).toBe(110);
});
