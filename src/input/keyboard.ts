import type { Input } from '../sim/types';
import type { Command, Listener } from './repeat';

const KEYS: Record<keyof Input, readonly string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space'],
  wire: ['ShiftLeft', 'ShiftRight', 'KeyX'],
};

const ACTIONS = new Map((Object.keys(KEYS) as (keyof Input)[]).flatMap((action) => KEYS[action].map((code) => [code, action] as const)));

const COMMANDS = new Map<string, Command>([
  ...(['left', 'right', 'up', 'down'] as const).flatMap((direction) => KEYS[direction].map((code) => [code, direction] as const)),
  ['Space', 'confirm'],
  ['Enter', 'confirm'],
  ['NumpadEnter', 'confirm'],
  ['Escape', 'escape'],
  ['KeyP', 'pause'],
]);

export const commandFromKey = (code: string): Command | undefined => COMMANDS.get(code);

export function inputFromKeys(held: ReadonlySet<string>): Input {
  const isHeld = (action: keyof Input) => KEYS[action].some((code) => held.has(code));
  return {
    left: isHeld('left'),
    right: isHeld('right'),
    up: isHeld('up'),
    down: isHeld('down'),
    jump: isHeld('jump'),
    wire: isHeld('wire'),
  };
}

/** Tracks held keys on `target` (normally `window`) and tells `listener` about commands; returns a function reading the current Input. */
export function attachKeyboard(target: EventTarget, listener: Listener): () => Input {
  const held = new Set<string>();
  // Pressed since the last read, so that a tap shorter than a sim step still counts for one read.
  const tapped = new Set<string>();

  const onKey = (event: Event) => {
    const { type, code, repeat, ctrlKey, metaKey, altKey } = event as KeyboardEvent;
    const isShortcut = type === 'keydown' && (ctrlKey || metaKey || altKey);
    const command = isShortcut ? undefined : commandFromKey(code);
    const action = ACTIONS.get(code);
    if (!action && !command) return;
    event.preventDefault();
    if (type === 'keyup') {
      held.delete(code);
      if (action && !inputFromKeys(held)[action]) listener.letGo?.(action);
      if (command) listener.release(command);
      return;
    }
    if (action) {
      held.add(code);
      tapped.add(code);
    }
    if (repeat) return;
    listener.use();
    if (command) listener.press(command);
  };
  target.addEventListener('keydown', onKey);
  target.addEventListener('keyup', onKey);
  // Key releases are not reported while the window is unfocused.
  target.addEventListener('blur', () => {
    held.clear();
    tapped.clear();
  });

  return () => {
    const input = inputFromKeys(new Set([...held, ...tapped]));
    tapped.clear();
    return input;
  };
}
