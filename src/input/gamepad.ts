import { noInput, type Input } from '../sim/types';
import { joinInputs } from './join';
import type { Command, Listener } from './repeat';

// Buttons of the standard layout.
const [A, B, X, RIGHT_TRIGGER, START, UP, DOWN, LEFT, RIGHT] = [0, 1, 2, 7, 9, 12, 13, 14, 15] as const;

/** So far the stick or the trigger has to go before it counts. */
const STICK = 0.5;
const TRIGGER = 0.4;

export function inputFromPad({ axes: [x = 0, y = 0], buttons }: Gamepad): Input {
  const isDown = (button: number) => buttons[button]?.pressed ?? false;
  return {
    left: isDown(LEFT) || x <= -STICK,
    right: isDown(RIGHT) || x >= STICK,
    up: isDown(UP) || y <= -STICK,
    down: isDown(DOWN) || y >= STICK,
    jump: isDown(A),
    wire: isDown(X) || (buttons[RIGHT_TRIGGER]?.value ?? 0) >= TRIGGER,
  };
}

export function commandsFromPad(pad: Gamepad): Set<Command> {
  const { left, right, up, down, jump } = inputFromPad(pad);
  const held: Partial<Record<Command, boolean>> = { left, right, up, down, confirm: jump, back: pad.buttons[B]?.pressed, pause: pad.buttons[START]?.pressed };
  return new Set((Object.keys(held) as Command[]).filter((command) => held[command]));
}

/** All gamepads that are plugged in. They tell nothing by themselves, so that `update` has to look at them once per frame. */
export function createGamepads(plugged: () => readonly (Gamepad | null)[], listener: Omit<Listener, 'use'> & { use(index: number): void }) {
  let pads = new Map<number, { input: Input; commands: Set<Command> }>();
  const isNew = (input: Input, before: Input) => (Object.keys(input) as (keyof Input)[]).some((action) => input[action] && !before[action]);
  return {
    update() {
      const before = pads;
      pads = new Map(plugged().flatMap((pad) => (pad ? [[pad.index, { input: inputFromPad(pad), commands: commandsFromPad(pad) }] as const] : [])));
      for (const [index, { input, commands }] of pads) {
        const last = before.get(index);
        const pressed = [...commands].filter((command) => !last?.commands.has(command));
        if (pressed.length > 0 || isNew(input, last?.input ?? noInput)) listener.use(index);
        for (const command of pressed) listener.press(command);
      }
      for (const [index, { commands }] of before) {
        for (const command of commands) if (!pads.get(index)?.commands.has(command)) listener.release(command);
      }
    },
    isPlugged: (index: number) => pads.has(index),
    read: (): Input => joinInputs(...[...pads.values()].map((pad) => pad.input)),
  };
}
