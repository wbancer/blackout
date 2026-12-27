import { describe, expect, it } from 'vitest';
import { createRepeat } from '../src/input/repeat';

function counted() {
  const given: string[] = [];
  return { given, repeat: createRepeat((command) => given.push(command)) };
}

describe('commands that are held', () => {
  it('count at once, again after 0.4 s, and then every 0.12 s', () => {
    const { given, repeat } = counted();
    repeat.press('down');
    expect(given).toEqual(['down']);
    repeat.update(0.39);
    expect(given).toHaveLength(1);
    repeat.update(0.02);
    expect(given).toHaveLength(2);
    repeat.update(0.1);
    expect(given).toHaveLength(2);
    repeat.update(0.02);
    expect(given).toHaveLength(3);
  });

  it('keep that pace at 60 frames per second', () => {
    const { given, repeat } = counted();
    repeat.press('up');
    for (let i = 0; i < 60 * 1.61; i++) repeat.update(1 / 60);
    // At 0, 0.4, 0.52 ... 1.6.
    expect(given).toHaveLength(12);
  });

  it('stop when they are let go of, or when all is stopped', () => {
    const { given, repeat } = counted();
    repeat.press('down');
    repeat.release('down');
    repeat.update(1);
    repeat.press('down');
    repeat.stop();
    repeat.update(1);
    expect(given).toEqual(['down', 'down']);
  });

  it('give way to the one pressed last, whatever else is let go of', () => {
    const { given, repeat } = counted();
    repeat.press('down');
    repeat.press('up');
    repeat.release('down');
    repeat.update(0.5);
    expect(given).toEqual(['down', 'up', 'up']);
  });

  it('count once if they are not directions', () => {
    const { given, repeat } = counted();
    repeat.press('confirm');
    repeat.update(5);
    expect(given).toEqual(['confirm']);
  });

  it('do not pile up while the picture stands still', () => {
    const { given, repeat } = counted();
    repeat.press('down');
    repeat.update(5);
    repeat.update(0.01);
    expect(given.length).toBeLessThanOrEqual(3);
  });
});
