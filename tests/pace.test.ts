import { describe, expect, it } from 'vitest';
import { createPace, createSlowWatch } from '../src/pace';

describe('how fast the game runs', () => {
  it('is nothing before the first frame', () => {
    expect(createPace().figures()).toEqual({ fps: 0, slowest: 0, script: 0 });
  });

  it('is told by the frames of the last seconds', () => {
    const pace = createPace();
    for (let i = 0; i < 100; i++) pace.add(0.02, 0.003);
    expect(pace.figures().fps).toBeCloseTo(50);
    expect(pace.figures().slowest).toBeCloseTo(20);
    expect(pace.figures().script).toBeCloseTo(3);
  });

  it('counts frames and not their mean speed', () => {
    const pace = createPace();
    pace.add(0.01, 0.002);
    pace.add(0.09, 0.004);
    expect(pace.figures().fps).toBeCloseTo(20);
    expect(pace.figures().slowest).toBeCloseTo(90);
    expect(pace.figures().script).toBeCloseTo(3);
  });

  it('forgets what is longer ago than 3 seconds', () => {
    const pace = createPace();
    pace.add(0.5, 0.4);
    for (let i = 0; i < 290; i++) pace.add(0.01, 0.001);
    expect(pace.figures().slowest).toBeCloseTo(500);
    for (let i = 0; i < 20; i++) pace.add(0.01, 0.001);
    expect(pace.figures().slowest).toBeCloseTo(10);
    expect(pace.figures().fps).toBeCloseTo(100);
  });
});

describe('the hint that the game runs slowly', () => {
  const [scene, next] = [{}, {}];
  /** Seconds until it is given, or null if it is not given within so many. */
  function hintAfter(watch: ReturnType<typeof createSlowWatch>, fps: number, seconds: number, where: object | null = scene) {
    for (let i = 1; i <= seconds * fps; i++) if (watch(where, 1 / fps)) return i / fps;
    return null;
  }

  it('comes when a scene is slow for 5 seconds, after its first 5', () => {
    const after = hintAfter(createSlowWatch(), 40, 20);
    expect(after).toBeGreaterThanOrEqual(10);
    expect(after).toBeLessThan(11.1);
  });

  it('does not come from 45 frames per second on', () => {
    expect(hintAfter(createSlowWatch(), 46, 60)).toBeNull();
    expect(hintAfter(createSlowWatch(), 44, 60)).not.toBeNull();
  });

  it('is not put off by a single quick frame, but by a quick second', () => {
    const watch = createSlowWatch();
    let isGiven = false;
    for (let i = 0; i < 330; i++) isGiven ||= watch(scene, i % 10 === 0 ? 1 / 100 : 1 / 30);
    expect(isGiven).toBe(true);

    const other = createSlowWatch();
    expect(hintAfter(other, 30, 9)).toBeNull();
    expect(hintAfter(other, 60, 2)).toBeNull();
    expect(hintAfter(other, 30, 4)).toBeNull();
    expect(hintAfter(other, 30, 3)).not.toBeNull();
  });

  it('begins anew with each scene, and after a pause', () => {
    const watch = createSlowWatch();
    expect(hintAfter(watch, 30, 9)).toBeNull();
    expect(hintAfter(watch, 30, 9, next)).toBeNull();
    expect(hintAfter(watch, 30, 60, null)).toBeNull();
    expect(hintAfter(watch, 30, 9, next)).toBeNull();
    expect(hintAfter(watch, 30, 3, next)).not.toBeNull();
  });

  it('takes a frame of seconds for an interruption: the tab was hidden', () => {
    const watch = createSlowWatch();
    expect(hintAfter(watch, 60, 8)).toBeNull();
    expect(watch(scene, 30)).toBe(false);
    expect(hintAfter(watch, 60, 20)).toBeNull();
    expect(watch(scene, 30)).toBe(false);
    expect(hintAfter(watch, 30, 9)).toBeNull();
  });
});
