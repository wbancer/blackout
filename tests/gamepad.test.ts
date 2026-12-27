import { describe, expect, it } from 'vitest';
import { commandsFromPad, createGamepads, inputFromPad } from '../src/input/gamepad';
import type { Command } from '../src/input/repeat';
import { noInput, type Input } from '../src/sim/types';

/** A standard gamepad with these buttons down. `values`: how far a trigger is pressed. */
const pad = (down: number[] = [], [x, y] = [0, 0], values: Record<number, number> = {}, index = 0) =>
  ({
    index,
    axes: [x, y, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: values[i] ?? (down.includes(i) ? 1 : 0) })),
  }) as unknown as Gamepad;

describe('inputFromPad', () => {
  it.each<[number, keyof Input]>([
    [0, 'jump'],
    [2, 'wire'],
    [7, 'wire'],
    [12, 'up'],
    [13, 'down'],
    [14, 'left'],
    [15, 'right'],
  ])('button %i holds %s', (button, action) => {
    expect(inputFromPad(pad([button]))).toEqual({ ...noInput, [action]: true });
  });

  it('counts the stick from half of its way, for each axis on its own', () => {
    expect(inputFromPad(pad([], [0.49, -0.49]))).toEqual(noInput);
    expect(inputFromPad(pad([], [0.5, 0]))).toEqual({ ...noInput, right: true });
    expect(inputFromPad(pad([], [-0.6, 0.6]))).toEqual({ ...noInput, left: true, down: true });
    expect(inputFromPad(pad([], [0.3, -0.9]))).toEqual({ ...noInput, up: true });
  });

  it('counts the trigger from 0.4', () => {
    expect(inputFromPad(pad([], [0, 0], { 7: 0.39 }))).toEqual(noInput);
    expect(inputFromPad(pad([], [0, 0], { 7: 0.4 }))).toEqual({ ...noInput, wire: true });
    // A browser may call it pressed much earlier.
    expect(inputFromPad(pad([7], [0, 0], { 7: 0.1 }))).toEqual(noInput);
  });

  it('puts up with a gamepad that has less', () => {
    expect(inputFromPad({ index: 0, axes: [], buttons: [] } as unknown as Gamepad)).toEqual(noInput);
  });
});

describe('commandsFromPad', () => {
  it.each<[number, Command]>([
    [0, 'confirm'],
    [1, 'back'],
    [9, 'pause'],
    [12, 'up'],
    [13, 'down'],
    [14, 'left'],
    [15, 'right'],
  ])('button %i gives %s', (button, command) => {
    expect([...commandsFromPad(pad([button]))]).toEqual([command]);
  });

  it('takes the stick as well', () => {
    expect([...commandsFromPad(pad([], [0, 0.8]))]).toEqual(['down']);
  });
});

describe('several gamepads', () => {
  function plugged(...first: (Gamepad | null)[]) {
    let pads = first;
    const log: string[] = [];
    const gamepads = createGamepads(() => pads, {
      press: (command) => log.push(command),
      release: (command) => log.push(`release ${command}`),
      use: (index) => log.push(`use ${index}`),
    });
    return {
      log,
      gamepads,
      show(...next: (Gamepad | null)[]) {
        pads = next;
        gamepads.update();
      },
    };
  }

  it('each work, and what they hold is joined', () => {
    const { gamepads, show } = plugged();
    show(pad([14]), null, pad([0], [0, 0], {}, 2));
    expect(gamepads.read()).toEqual({ ...noInput, left: true, jump: true });
    expect(gamepads.isPlugged(2)).toBe(true);
    expect(gamepads.isPlugged(1)).toBe(false);
  });

  it('tell each press and release once, and who was used', () => {
    const { log, show } = plugged();
    show(pad([13]));
    show(pad([13]));
    show(pad());
    expect(log).toEqual(['use 0', 'down', 'release down']);
  });

  it('are used by buttons that are no commands, too, and not by holding on', () => {
    const { log, show } = plugged();
    show(pad([2]));
    show(pad([2]));
    show(pad([], [0.2, 0]));
    expect(log).toEqual(['use 0']);
  });

  it('let go of everything when unplugged', () => {
    const { log, gamepads, show } = plugged();
    show(pad([13]));
    show(null);
    expect(gamepads.read()).toEqual(noInput);
    expect(gamepads.isPlugged(0)).toBe(false);
    expect(log.at(-1)).toBe('release down');
  });
});
