import { describe, expect, it } from 'vitest';
import { createCamera, createSideCamera } from '../src/render/camera';
import { WORLD_H, WORLD_W } from '../src/sim/constants';
import { HATCH_Y, SEWER_H, tierFloor, WATER_Y } from '../src/sim/sewer/layout';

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

  it('can look over the top of the level, to keep it clear of the status bar', () => {
    expect(createCamera(1200, 0, -96).y).toBe(-96);
    expect(createCamera(1200, 1200, -96).y).toBe(120);
  });

  it('shows the water below someone on the lowest dry tier of a sewer, wherever he has come from', () => {
    expect(createCamera(SEWER_H, tierFloor(3), -96).y + WORLD_H).toBe(SEWER_H);
    const camera = createCamera(SEWER_H, HATCH_Y, -96);
    for (let y = HATCH_Y; y <= tierFloor(3); y += 4) camera.follow(y, 1 / 60);
    expect(camera.y + WORLD_H).toBeGreaterThan(WATER_Y + 40);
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

describe('camera of a sewer', () => {
  const FRAME = 1 / 60;
  const SPEED = 300;
  /** Walks from x for so many seconds, and returns where the camera was at each frame. */
  function walk(camera: ReturnType<typeof createSideCamera>, x: number, dir: number, seconds: number) {
    return Array.from({ length: Math.round(seconds / FRAME) }, (_, i) => {
      camera.follow(x + dir * SPEED * i * FRAME, FRAME);
      return camera.x;
    });
  }

  it('stays inside the sewer', () => {
    const camera = createSideCamera(6000, 100);
    expect(camera.x).toBeCloseTo(0);
    walk(camera, 0, 1, 25);
    expect(camera.x).toBeCloseTo(6000 - WORLD_W);
    expect(createSideCamera(6000, 100, 50).x).toBe(-50);
  });

  it('shows more of what lies ahead', () => {
    const camera = createSideCamera(9000, 4000);
    walk(camera, 4000, 1, 4);
    expect(camera.x + WORLD_W / 2).toBeGreaterThan(5200 + 100);
    walk(camera, 5200, -1, 4);
    expect(camera.x + WORLD_W / 2).toBeLessThan(4000 - 100);
  });

  it('turns round without a jerk', () => {
    const camera = createSideCamera(9000, 4000);
    const seen = [...walk(camera, 4000, 1, 3), ...walk(camera, 4900, -1, 3)];
    const speeds = seen.slice(1).map((x, i) => (x - seen[i]!) / FRAME);
    const jolts = speeds.slice(1).map((v, i) => Math.abs(v - speeds[i]!));
    expect(Math.max(...speeds.map(Math.abs))).toBeLessThan(3 * SPEED);
    expect(Math.max(...jolts)).toBeLessThan(SPEED / 3);
  });

  it('does not swing round for a few steps back', () => {
    const camera = createSideCamera(9000, 4000);
    walk(camera, 4000, 1, 4);
    const { x } = camera;
    walk(camera, 5200, -1, 0.2);
    walk(camera, 5140, 1, 0.2);
    walk(camera, 5200, 0, 3);
    expect(camera.x).toBeGreaterThan(x);
  });

  it('is there at once after a respawn', () => {
    const camera = createSideCamera(9000, 4000);
    camera.snap(7000);
    expect(camera.x + WORLD_W / 2).toBe(7000);
  });
});
