import { describe, expect, it } from 'vitest';
import { createTouch, directionsAt } from '../src/input/touch';
import { noInput, type Input } from '../src/sim/types';

/** The names of what is held. */
const held = (input: Partial<Input>) => Object.entries(input).filter(([, isHeld]) => isHeld).map(([name]) => name).join(' ');
/** So far from the middle in the given direction: 0 is right, 90 up. */
const at = (degrees: number, distance = 50) => {
  const angle = (degrees * Math.PI) / 180;
  return [distance * Math.cos(angle), -distance * Math.sin(angle)] as const;
};

describe('the direction of the stick', () => {
  it.each([
    [0, 'right'], [34, 'right'], [36, 'right up'], [59, 'right up'], [61, 'up'], [90, 'up'],
    [119, 'up'], [121, 'left up'], [146, 'left'], [180, 'left'], [214, 'left'], [216, 'left down'],
    [241, 'down'], [270, 'down'], [299, 'down'], [301, 'right down'], [326, 'right'],
  ])('at %i degrees is %s', (degrees, expected) => {
    expect(held(directionsAt(...at(degrees)))).toBe(expected);
  });

  it('is none near the middle', () => {
    expect(held(directionsAt(0, 0))).toBe('');
    expect(held(directionsAt(...at(0, 13)))).toBe('');
    expect(held(directionsAt(...at(0, 15)))).toBe('right');
  });
});

describe('thumbs', () => {
  it('move the stick from where they land', () => {
    const touch = createTouch();
    touch.press('stick', 1, 100, 300);
    expect(touch.read()).toEqual(noInput);
    touch.move(1, 140, 300);
    expect(held(touch.read())).toBe('right');
    touch.lift(1);
    expect(touch.read()).toEqual(noInput);
    expect(touch.stick).toBeNull();
  });

  it('take the stick along, so that turning round is always equally short', () => {
    const touch = createTouch();
    touch.press('stick', 1, 100, 300);
    touch.move(1, 300, 300);
    expect(touch.stick!.x).toBeCloseTo(244);
    expect(touch.stick!.dx).toBeCloseTo(56);
    touch.move(1, 225, 300);
    expect(held(touch.read())).toBe('left');
  });

  it('work at the same time, let go of in any order', () => {
    for (const first of [1, 2]) {
      const touch = createTouch();
      touch.press('stick', 1, 100, 300);
      touch.move(1, 60, 300);
      touch.press('jump', 2, 800, 300);
      expect(held(touch.read())).toBe('left jump');
      touch.lift(first);
      expect(held(touch.read())).toBe(first === 1 ? 'jump' : 'left');
      touch.lift(3 - first);
      expect(touch.read()).toEqual(noInput);
    }
  });

  it('do not take the stick from each other', () => {
    const touch = createTouch();
    touch.press('stick', 1, 100, 300);
    touch.press('stick', 2, 200, 300);
    touch.move(2, 100, 300);
    expect(touch.read()).toEqual(noInput);
    touch.lift(2);
    expect(touch.stick).not.toBeNull();
  });

  it('jump by the shortest tap, once', () => {
    const touch = createTouch();
    touch.press('jump', 1, 0, 0);
    touch.lift(1);
    expect(held(touch.read())).toBe('jump');
    expect(touch.read()).toEqual(noInput);
  });

  it('hold nothing any more once all is let go of', () => {
    const touch = createTouch();
    touch.press('stick', 1, 100, 300);
    touch.move(1, 160, 300);
    touch.press('jump', 2, 0, 0);
    touch.letGo();
    expect(touch.read()).toEqual(noInput);
    touch.move(1, 20, 300);
    expect(touch.read()).toEqual(noInput);
  });
});
