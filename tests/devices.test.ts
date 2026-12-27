import { describe, expect, it } from 'vitest';
import { attachDevices } from '../src/input/devices';
import { noInput } from '../src/sim/types';

describe('a key that closes a menu', () => {
  /** A menu that any command closes, and the keyboard. */
  function menuClosedBy(code: string) {
    const target = Object.assign(new EventTarget(), { navigator: {} }) as unknown as Window;
    let isOpen = true;
    const devices = attachDevices(target, {
      command() {
        if (isOpen) devices.letGo();
        isOpen = false;
      },
      unplugged() {},
    });
    const tell = (type: 'keydown' | 'keyup', key = code, repeat = false) => void target.dispatchEvent(Object.assign(new Event(type), { code: key, repeat }));
    tell('keydown');
    return { devices, tell };
  }

  it('does nothing in the game for as long as it is held', () => {
    const { devices, tell } = menuClosedBy('Space');
    tell('keydown', 'Space', true);
    expect(devices.read()).toEqual(noInput);
    expect(devices.read()).toEqual(noInput);
  });

  it('counts once it is let go of and pressed again, even before the game has looked for the first time', () => {
    const { devices, tell } = menuClosedBy('Space');
    tell('keyup');
    tell('keydown');
    expect(devices.read()).toEqual({ ...noInput, jump: true });
    expect(devices.read()).toEqual({ ...noInput, jump: true });
  });

  it('counts so however short it is', () => {
    const { devices, tell } = menuClosedBy('Space');
    for (const type of ['keyup', 'keydown', 'keyup'] as const) tell(type);
    expect(devices.read()).toEqual({ ...noInput, jump: true });
    expect(devices.read()).toEqual(noInput);
  });

  it('does nothing if only another key for the same is let go of', () => {
    const { devices, tell } = menuClosedBy('ArrowRight');
    tell('keydown', 'KeyD');
    tell('keyup', 'KeyD');
    expect(devices.read()).toEqual(noInput);
  });
});
