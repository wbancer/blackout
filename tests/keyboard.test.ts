import { describe, expect, it } from 'vitest';
import { attachKeyboard, commandFromKey, inputFromKeys } from '../src/input/keyboard';
import type { Command } from '../src/input/repeat';
import { noInput, type Input } from '../src/sim/types';

const key = (type: 'keydown' | 'keyup', code: string) =>
  Object.assign(new Event(type, { cancelable: true }), { code });

const silent = { press() {}, release() {}, use() {} };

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

describe('commandFromKey', () => {
  it.each<[string, Command | undefined]>([
    ['ArrowUp', 'up'],
    ['KeyW', 'up'],
    ['ArrowDown', 'down'],
    ['KeyS', 'down'],
    ['ArrowLeft', 'left'],
    ['KeyA', 'left'],
    ['ArrowRight', 'right'],
    ['KeyD', 'right'],
    ['Space', 'confirm'],
    ['Enter', 'confirm'],
    ['NumpadEnter', 'confirm'],
    ['Escape', 'escape'],
    ['KeyP', 'pause'],
    ['KeyX', undefined],
    ['toString', undefined],
  ])('%s gives %s', (code, command) => {
    expect(commandFromKey(code)).toBe(command);
  });
});

describe('attachKeyboard', () => {
  function listening() {
    const [target, log] = [new EventTarget(), [] as string[]];
    attachKeyboard(target, { press: (c) => log.push(c), release: (c) => log.push(`release ${c}`), use: () => log.push('use') });
    return { target, log };
  }

  it('tells each command once, however long its key is held', () => {
    const { target, log } = listening();
    target.dispatchEvent(key('keydown', 'KeyS'));
    target.dispatchEvent(Object.assign(key('keydown', 'KeyS'), { repeat: true }));
    target.dispatchEvent(key('keyup', 'KeyS'));
    expect(log).toEqual(['use', 'down', 'release down']);
  });

  it('is used by the keys of the game, too, but not by any other', () => {
    const { target, log } = listening();
    target.dispatchEvent(key('keydown', 'KeyX'));
    target.dispatchEvent(key('keydown', 'KeyQ'));
    expect(log).toEqual(['use']);
  });

  it('leaves shortcuts to the browser', () => {
    const { target, log } = listening();
    const print = Object.assign(key('keydown', 'KeyP'), { ctrlKey: true });
    target.dispatchEvent(print);
    expect(log).toEqual([]);
    expect(print.defaultPrevented).toBe(false);
  });

  it('keeps an action held until its last key is released', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target, silent);
    target.dispatchEvent(key('keydown', 'ArrowLeft'));
    target.dispatchEvent(key('keydown', 'KeyA'));
    target.dispatchEvent(key('keyup', 'KeyA'));
    expect(read().left).toBe(true);
    target.dispatchEvent(key('keyup', 'ArrowLeft'));
    expect(read()).toEqual(noInput);
  });

  it('releases everything on blur', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target, silent);
    target.dispatchEvent(key('keydown', 'ArrowLeft'));
    target.dispatchEvent(new Event('blur'));
    expect(read()).toEqual(noInput);
  });

  it('reports a tap between two reads for exactly one read', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target, silent);
    target.dispatchEvent(key('keydown', 'Space'));
    target.dispatchEvent(key('keyup', 'Space'));
    expect(read().jump).toBe(true);
    expect(read().jump).toBe(false);
  });

  it('forgets an unread tap on blur', () => {
    const target = new EventTarget();
    const read = attachKeyboard(target, silent);
    target.dispatchEvent(key('keydown', 'Space'));
    target.dispatchEvent(key('keyup', 'Space'));
    target.dispatchEvent(new Event('blur'));
    expect(read()).toEqual(noInput);
  });

  it('prevents the browser default for game keys only', () => {
    const target = new EventTarget();
    attachKeyboard(target, silent);
    const space = key('keydown', 'Space');
    const f5 = key('keydown', 'F5');
    target.dispatchEvent(space);
    target.dispatchEvent(f5);
    expect(space.defaultPrevented).toBe(true);
    expect(f5.defaultPrevented).toBe(false);
  });
});
