import { describe, expect, it } from 'vitest';
import { attachKeyboard, inputFromKeys } from '../src/input/keyboard';
import { noInput, type Input } from '../src/sim/types';

const key = (type: 'keydown' | 'keyup', code: string) =>
  Object.assign(new Event(type, { cancelable: true }), { code });

describe('inputFromKeys', () => {
  it.each<[string, keyof Input]>([
    ['ArrowLeft', 'left'],
    ['KeyA', 'left'],
    ['ArrowRight', 'right'],
    ['KeyD', 'right'],
    ['ArrowUp', 'up'],
    ['KeyW', 'up'],
    ['ArrowDown', 'down'],
    ['KeyS', 'down'],
    ['Space', 'jump'],
    ['ShiftLeft', 'wire'],
    ['ShiftRight', 'wire'],
    ['KeyX', 'wire'],
  ])('%s holds %s', (code, action) => {
    expect(inputFromKeys(new Set([code]))).toEqual({ ...noInput, [action]: true });
  });

  it('ignores other keys and combines several', () => {
    expect(inputFromKeys(new Set(['KeyQ', 'toString']))).toEqual(noInput);
    expect(inputFromKeys(new Set(['ArrowRight', 'Space', 'KeyX']))).toEqual({
      ...noInput,
      right: true,
      jump: true,
      wire: true,
    });
  });
});

describe('attachKeyboard', () => {
  it('keeps an action held until its last key is released', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target);
    target.dispatchEvent(key('keydown', 'ArrowLeft'));
    target.dispatchEvent(key('keydown', 'KeyA'));
    target.dispatchEvent(key('keyup', 'KeyA'));
    expect(read().left).toBe(true);
    target.dispatchEvent(key('keyup', 'ArrowLeft'));
    expect(read()).toEqual(noInput);
  });

  it('releases everything on blur', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target);
    target.dispatchEvent(key('keydown', 'ArrowLeft'));
    target.dispatchEvent(new Event('blur'));
    expect(read()).toEqual(noInput);
  });

  it('reports a tap between two reads for exactly one read', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target);
    target.dispatchEvent(key('keydown', 'Space'));
    target.dispatchEvent(key('keyup', 'Space'));
    expect(read().jump).toBe(true);
    expect(read().jump).toBe(false);
  });

  it('forgets an unread tap on blur', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target);
    target.dispatchEvent(key('keydown', 'Space'));
    target.dispatchEvent(key('keyup', 'Space'));
    target.dispatchEvent(new Event('blur'));
    expect(read()).toEqual(noInput);
  });

  it('prevents the browser default for game keys only', () => {
    const target = new EventTarget();
    attachKeyboard(target);
    const space = key('keydown', 'Space');
    const f5 = key('keydown', 'F5');
    target.dispatchEvent(space);
    target.dispatchEvent(f5);
    expect(space.defaultPrevented).toBe(true);
    expect(f5.defaultPrevented).toBe(false);
  });
});
