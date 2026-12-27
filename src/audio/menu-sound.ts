import type { Command } from '../input/repeat';
import type { Menu, Reaction } from '../ui/menu';

const MOVES: readonly Command[] = ['up', 'down', 'left', 'right'];

export type MenuSound = 'move' | 'confirm';

/** What a command in a menu sounds like, if it did anything. */
export const menuSound = (before: Menu, command: Command, { menu, action }: Reaction): MenuSound | null =>
  !action && JSON.stringify(before) === JSON.stringify(menu) ? null : MOVES.includes(command) ? 'move' : 'confirm';
