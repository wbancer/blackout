import type { Input } from '../sim/types';

const KEYS: Record<keyof Input, readonly string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space'],
  wire: ['ShiftLeft', 'ShiftRight', 'KeyX'],
};

const GAME_KEYS = new Set(Object.values(KEYS).flat());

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

/** Tracks held keys on `target` (normally `window`); returns a function reading the current Input. */
export function attachKeyboard(target: EventTarget): () => Input {
  const held = new Set<string>();
  // Pressed since the last read, so that a tap shorter than a sim step still counts for one read.
  const tapped = new Set<string>();

  const onKey = (event: Event) => {
    const { type, code } = event as KeyboardEvent;
    if (!GAME_KEYS.has(code)) return;
    event.preventDefault();
    if (type === 'keydown') {
      held.add(code);
      tapped.add(code);
    } else held.delete(code);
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
