import { describe, expect, it } from 'vitest';
import { createCamera } from '../src/render/camera';
import { WORLD_H } from '../src/sim/constants';

describe('camera', () => {
  it('stays inside the level', () => {
    const camera = createCamera(3000, 0);
    expect(camera.y).toBe(0);
    for (let i = 0; i < 600; i++) camera.follow(3000, 1 / 60);
    expect(camera.y).toBeCloseTo(3000 - WORLD_H);
  });

  it('shows the ground at the bottom when the level is shorter than the screen', () => {
    expect(createCamera(800, 0).y).toBe(800 - WORLD_H);
  });

  it('follows smoothly, ignores jumps, and snaps on demand', () => {
    const camera = createCamera(5000, 2000);
    const { y } = camera;
    camera.follow(1950, 1 / 60);
    expect(camera.y).toBe(y);
    camera.follow(2500, 1 / 60);
    expect(camera.y).toBeGreaterThan(y);
    expect(camera.y).toBeLessThan(y + 100);
    camera.snap(2000);
    expect(camera.y).toBe(y);
  });
});
