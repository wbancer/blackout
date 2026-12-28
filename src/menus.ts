import type { Container } from 'pixi.js';
import { menuSound, type MenuSound } from './audio/menu-sound';
import type { Command } from './input/repeat';
import { createMenuView } from './render/menu-view';
import type { SaveFile } from './save';
import type { GameState } from './sim/game';
import { arrowAt, entryAt } from './ui/menu-layout';
import { entriesOf, isPausedByItself, MENUS, point, press, pressInGame, type Action, type Facts, type Menu } from './ui/menu';
import type { Device } from './ui/words';

interface Surroundings {
  save: SaveFile;
  facts(): Facts;
  status(): GameState['status'] | undefined;
  /** Something has to be done outside the menus. */
  act(action: Action): void;
  tick(sound: MenuSound): void;
  /** The game stands still, or goes on. */
  turned(isOpen: boolean): void;
}

/** The menus that are open, and their picture. */
export function createMenus(menu: Menu, { save, facts, status, act, tick, turned }: Surroundings) {
  const picture = createMenuView();

  function show(next: Menu) {
    const wasOpen = menu.length > 0;
    menu = next;
    if (wasOpen !== menu.length > 0) turned(!wasOpen);
  }

  /** The entry at a place on the screen. */
  function entryUnder(x: number, y: number): number | null {
    const top = menu.at(-1);
    return top ? entryAt(top.screen, entriesOf(top, facts()).length, x, y) : null;
  }

  function command(given: Command) {
    const reaction = menu.length > 0 ? press(menu, given, facts()) : pressInGame(given, status()!);
    const sound = menuSound(menu, given, reaction);
    if (reaction.action) act(reaction.action);
    show(reaction.menu);
    // Last, so that a new volume is heard at once.
    if (sound) tick(sound);
  }

  function pointAt(x: number, y: number): boolean {
    const index = entryUnder(x, y);
    if (index === null) return false;
    const next = point(menu, index, facts());
    if (next !== menu) tick('move');
    show(next);
    return menu.at(-1)!.chosen === index;
  }

  function click(x: number, y: number) {
    if (!pointAt(x, y)) return;
    const top = menu.at(-1)!;
    const { turn } = entriesOf(top, facts())[top.chosen]!;
    command((turn && arrowAt(top.screen, x)) ?? 'confirm');
  }

  return {
    view: picture.view as Container,
    get menu(): Menu {
      return menu;
    },
    command,
    pointAt,
    click,
    /** The player turns away from the game. */
    interrupt: () => void (isPausedByItself(menu, status()) && show(MENUS.pause)),
    update: (device: Device, seconds: number) => picture.update(menu, facts(), device, save.data.scores, seconds),
  };
}
