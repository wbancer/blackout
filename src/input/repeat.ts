import type { Input } from '../sim/types';

/** What the player wants of a menu, or of the game as a whole. 'escape' is the key that goes back in a menu and pauses the game. */
export type Command = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'pause' | 'escape';

/** Told by a device about each command that begins and ends, and before that about each use of it. */
export interface Listener {
  press(command: Command): void;
  release(command: Command): void;
  use(): void;
  /** Nothing holds this action any more. */
  letGo?(action: keyof Input): void;
}

const FIRST_SECONDS = 0.4;
const NEXT_SECONDS = 0.12;
const DIRECTIONS: readonly Command[] = ['up', 'down', 'left', 'right'];

/** Passes on each command that is pressed, and a direction again and again for as long as it is held. */
export function createRepeat(give: (command: Command) => void) {
  let held: { command: Command; next: number } | null = null;
  return {
    press(command: Command) {
      held = DIRECTIONS.includes(command) ? { command, next: FIRST_SECONDS } : null;
      give(command);
    },
    release(command: Command) {
      if (held?.command === command) held = null;
    },
    stop() {
      held = null;
    },
    /** Once per frame, and so at most one more per frame. */
    update(seconds: number) {
      if (!held) return;
      held.next -= seconds;
      if (held.next > 0) return;
      held.next = Math.max(0, held.next + NEXT_SECONDS);
      give(held.command);
    },
  };
}
