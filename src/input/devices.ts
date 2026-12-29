import type { Input } from '../sim/types';
import type { Device } from '../ui/words';
import { createGamepads } from './gamepad';
import { createGate, joinInputs } from './join';
import { attachKeyboard } from './keyboard';
import { createRepeat, type Command } from './repeat';

/**
 * Keyboard, all gamepads and the controls on a touch screen as one. `unplugged`: the gamepad in use is gone. `touch` lets go
 * by itself, and its switch for Cable goes on after a menu.
 */
export function attachDevices(target: Window, on: { command(command: Command): void; unplugged(): void }, touch?: { read(): Input }) {
  const repeat = createRepeat(on.command);
  const { press, release } = repeat;
  /** What was used last: a gamepad by its index. */
  let inUse: number | 'keyboard' | 'touch' = target.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  const readKeyboard = attachKeyboard(target, { press, release, use: () => void (inUse = 'keyboard'), letGo: (action) => gate.letGo(action) });
  // It exists only where the page is served safely.
  const gamepads = createGamepads(() => target.navigator.getGamepads?.() ?? [], { press, release, use: (index) => void (inUse = index) });
  const gate = createGate(() => joinInputs(readKeyboard(), gamepads.read()));
  target.addEventListener('blur', repeat.stop);
  const onPointer = ({ pointerType }: PointerEvent) => void (pointerType === 'touch' && (inUse = 'touch'));
  // Before the controls react to it.
  target.addEventListener('pointerdown', onPointer, true);
  return {
    device: (): Device => (typeof inUse === 'number' ? 'gamepad' : inUse),
    read: (): Input => (touch ? joinInputs(gate.read(), touch.read()) : gate.read()),
    /** What is held now does not count until it has been let go of. */
    letGo() {
      repeat.stop();
      gate.close();
    },
    /** To be called once per frame. */
    update(seconds: number) {
      gamepads.update();
      if (typeof inUse === 'number' && !gamepads.isPlugged(inUse)) {
        inUse = 'keyboard';
        on.unplugged();
      }
      repeat.update(seconds);
    },
  };
}
