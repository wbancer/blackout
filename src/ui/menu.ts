import { HOUSES } from '../data/houses';
import type { Command } from '../input/repeat';
import { MOST_VOLUME, type Settings } from '../save';
import type { GameState } from '../sim/game';
import { HELP } from './help';

// What the menus contain and how they react. Nothing here knows how they look.

export type ScreenName = 'title' | 'houses' | 'help' | 'scores' | 'settings' | 'pause';

export interface Screen {
  screen: ScreenName;
  /** Index of the chosen entry. */
  chosen: number;
  /** For those with several pages. */
  page: number;
}

/** The screens that are open, the one that is seen last. None: the game goes on. */
export type Menu = readonly Screen[];

/** What the contents of the menus depend on. */
export interface Facts {
  settings: Settings;
  isFullscreen: boolean;
  /** Number of the farthest house that was ever entered. */
  reached: number;
}

/** What is to be done outside the menus. */
export type Action = { type: 'play'; index: number } | { type: 'again' | 'quit' | 'fullscreen' } | { type: 'set'; change: Partial<Settings> };

/** The next menu, and what is to be done, if anything. */
export interface Reaction {
  menu: Menu;
  action?: Action;
}

export interface Entry {
  label: string;
  /** What Left and Right change. */
  value?: string;
  isLocked?: boolean;
  /** Number of the house that it stands for. */
  house?: number;
  confirm(menu: Menu): Reaction;
  /** What Left (-1) and Right (1) do, if they are not the same as a confirmation. */
  turn?(menu: Menu, step: -1 | 1): Reaction;
}

const open = (screen: ScreenName, chosen = 0): Screen => ({ screen, chosen, page: 0 });

export const MENUS = { none: [], title: [open('title')], pause: [open('pause')] } satisfies Record<string, Menu>;

const leadsTo = (screen: ScreenName, label: string, chosen = 0): Entry => ({ label, confirm: (menu) => ({ menu: [...menu, open(screen, chosen)] }) });
const BACK: Entry = { label: 'Back', confirm: (menu) => ({ menu: menu.slice(0, -1) }) };

const change = (menu: Menu, parts: Partial<Screen>): Menu => [...menu.slice(0, -1), { ...menu.at(-1)!, ...parts }];

export function entriesOf({ screen, page }: Screen, { settings, isFullscreen, reached }: Facts): Entry[] {
  const onOff = (isOn: boolean) => (isOn ? 'On' : 'Off');
  const farthest = HOUSES.findIndex(({ number }) => number === reached);
  switch (screen) {
    case 'title':
      return [
        { label: 'Play', confirm: () => ({ menu: MENUS.none, action: { type: 'play', index: 0 } }) },
        ...(farthest > 0 ? [leadsTo('houses', 'Start from house…', farthest)] : []),
        leadsTo('help', 'How to play'),
        leadsTo('scores', 'High scores'),
        leadsTo('settings', 'Settings'),
      ];
    case 'houses':
      return [
        ...HOUSES.map(({ number }, index): Entry => ({
          label: `House ${number}`,
          house: number,
          isLocked: index > farthest,
          confirm: () => ({ menu: MENUS.none, action: { type: 'play', index } }),
        })),
        BACK,
      ];
    case 'help': {
      const next = (page + 1) % HELP.length;
      return [{ label: `Next: ${HELP[next]!.title}`, confirm: (menu) => ({ menu: change(menu, { page: next }) }) }, BACK];
    }
    case 'scores':
      return [BACK];
    case 'settings': {
      const set = (change: Partial<Settings>) => (menu: Menu): Reaction => ({ menu, action: { type: 'set', change } });
      // Whoever changes a volume wants to hear it.
      const volume = (label: string, name: 'sound' | 'music'): Entry => ({
        label,
        value: String(settings[name]),
        // For the mouse, which knows only one way.
        confirm: set({ [name]: (settings[name] + 1) % (MOST_VOLUME + 1), muted: false }),
        turn(menu, step) {
          const next = settings[name] + step;
          return next < 0 || next > MOST_VOLUME ? { menu } : set({ [name]: next, muted: false })(menu);
        },
      });
      return [
        { label: 'Graphics', value: settings.quality === 'high' ? 'High' : 'Low', confirm: set({ quality: settings.quality === 'high' ? 'low' : 'high' }) },
        { label: 'Screen shake', value: onOff(settings.shake), confirm: set({ shake: !settings.shake }) },
        volume('Sound', 'sound'),
        volume('Music', 'music'),
        { label: 'Full screen', value: onOff(isFullscreen), confirm: (menu) => ({ menu, action: { type: 'fullscreen' } }) },
        BACK,
      ];
    }
    case 'pause':
      return [
        { label: 'Continue', confirm: () => ({ menu: MENUS.none }) },
        leadsTo('settings', 'Settings'),
        { label: 'Start again', confirm: () => ({ menu: MENUS.none, action: { type: 'again' } }) },
        { label: 'Quit to title', confirm: () => ({ menu: MENUS.title, action: { type: 'quit' } }) },
      ];
  }
}

/** Reacts to a command while a menu is open. */
export function press(menu: Menu, command: Command, facts: Facts): Reaction {
  const { screen, chosen } = menu.at(-1)!;
  const entries = entriesOf(menu.at(-1)!, facts);
  switch (command) {
    case 'up':
    case 'down': {
      const step = command === 'up' ? entries.length - 1 : 1;
      let next = chosen;
      do next = (next + step) % entries.length;
      while (entries[next]!.isLocked);
      return { menu: change(menu, { chosen: next }) };
    }
    case 'left':
    case 'right': {
      // Most values have two states, and How to play two pages: both ways lead to the other one.
      if (screen === 'help') return entries[0]!.confirm(menu);
      const entry = entries[chosen]!;
      if (entry.turn) return entry.turn(menu, command === 'left' ? -1 : 1);
      return entry.value === undefined ? { menu } : entry.confirm(menu);
    }
    case 'confirm':
      return entries[chosen]!.confirm(menu);
    case 'pause':
      return { menu: screen === 'pause' ? MENUS.none : menu };
    case 'back':
    case 'escape':
      return { menu: screen === 'title' ? menu : menu.slice(0, -1) };
  }
}

/** Chooses the entry that the mouse points at. */
export function point(menu: Menu, index: number, facts: Facts): Menu {
  const screen = menu.at(-1)!;
  return index === screen.chosen || entriesOf(screen, facts)[index]!.isLocked ? menu : change(menu, { chosen: index });
}

/** Reacts to a command while no menu is open. */
export function pressInGame(command: Command, status: GameState['status']): Reaction {
  const isOver = status === 'gameOver' || status === 'won';
  if (isOver && (command === 'back' || command === 'escape')) return { menu: MENUS.title, action: { type: 'quit' } };
  return { menu: !isOver && (command === 'pause' || command === 'escape') ? MENUS.pause : MENUS.none };
}

/** Whether the game is to pause when the player turns away from it. Where it waits for him anyway it need not. */
export const isPausedByItself = (menu: Menu, status: GameState['status'] | undefined): boolean => menu.length === 0 && status === 'playing';
