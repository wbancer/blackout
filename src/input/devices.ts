import type { Device } from '../ui/words';
import { createGamepads } from './gamepad';
import { createGate, joinInputs } from './join';
import { attachKeyboard } from './keyboard';
import { createRepeat, type Command } from './repeat';

/** Keyboard and all gamepads as one. `unplugged`: the gamepad in use is gone. */
export function attachDevices(target: Window, on: { command(command: Command): void; unplugged(): void }) {
  const repeat = createRepeat(on.command);
  const { press, release } = repeat;
  /** Index of the gamepad that was used last, or null for the keyboard. */
  let inUse: number | null = null;
  const readKeyboard = attachKeyboard(target, { press, release, use: () => void (inUse = null), letGo: (action) => gate.letGo(action) });
  // It exists only where the page is served safely.
  const gamepads = createGamepads(() => target.navigator.getGamepads?.() ?? [], { press, release, use: (index) => void (inUse = index) });
  const gate = createGate(() => joinInputs(readKeyboard(), gamepads.read()));
  target.addEventListener('blur', repeat.stop);
  return {
    device: (): Device => (inUse === null ? 'keyboard' : 'gamepad'),
    read: gate.read,
    /** What is held now does not count until it has been let go of. */
    letGo() {
      repeat.stop();
      gate.close();
    },
    /** To be called once per frame. */
    update(seconds: number) {
      gamepads.update();
      if (inUse !== null && !gamepads.isPlugged(inUse)) {
        inUse = null;
        on.unplugged();
      }
      repeat.update(seconds);
    },
  };
}
