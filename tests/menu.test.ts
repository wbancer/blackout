import { describe, expect, it } from 'vitest';
import type { Command } from '../src/input/repeat';
import { HOUSES } from '../src/data/houses';
import { entriesOf, isPausedByItself, MENUS, point, press, pressInGame, type Facts, type Menu } from '../src/ui/menu';

const facts: Facts = { settings: { quality: 'high', shake: true, sound: 7, music: 6, muted: false }, isFullscreen: false, reached: 1 };
const far: Facts = { ...facts, reached: 5 };

/** What the commands lead to, one after the other, and the last thing that is to be done. */
function after(menu: Menu, commands: Command[], known = facts) {
  return commands.reduce((last, command) => press(last.menu, command, known), { menu, action: undefined } as ReturnType<typeof press>);
}
const labels = (menu: Menu, known = facts) => entriesOf(menu.at(-1)!, known).map((e) => e.label);
const chosen = (menu: Menu, known = facts) => entriesOf(menu.at(-1)!, known)[menu.at(-1)!.chosen]!.label;
const screen = (menu: Menu) => menu.at(-1)?.screen;

describe('the title', () => {
  it('offers another house only if one has been reached', () => {
    expect(labels(MENUS.title)).toEqual(['Play', 'How to play', 'High scores', 'Settings']);
    expect(labels(MENUS.title, far)).toEqual(['Play', 'Start from house…', 'How to play', 'High scores', 'Settings']);
  });

  it('goes round from the last entry to the first and back', () => {
    expect(chosen(after(MENUS.title, ['up']).menu)).toBe('Settings');
    expect(chosen(after(MENUS.title, ['up', 'down']).menu)).toBe('Play');
    expect(chosen(after(MENUS.title, ['down', 'down']).menu)).toBe('High scores');
  });

  it('starts a game in the first house', () => {
    expect(after(MENUS.title, ['confirm'])).toEqual({ menu: MENUS.none, action: { type: 'play', index: 0 } });
  });

  it('cannot be left backwards', () => {
    for (const command of ['back', 'escape', 'pause', 'left', 'right'] as const) expect(after(MENUS.title, [command])).toEqual({ menu: MENUS.title });
  });

  it.each([
    [1, 'help'],
    [2, 'scores'],
    [3, 'settings'],
  ])('leads to entry %i and back to the same place', (n, to) => {
    const there = after(MENUS.title, [...Array<Command>(n).fill('down'), 'confirm']).menu;
    expect(screen(there)).toBe(to);
    for (const command of ['back', 'escape'] as const) {
      const back = after(there, [command]).menu;
      expect(screen(back)).toBe('title');
      expect(back.at(-1)!.chosen).toBe(n);
    }
  });
});

describe('Start from house…', () => {
  const houses = after(MENUS.title, ['down', 'confirm'], far).menu;

  it('shows all houses, those not reached yet locked, and offers the farthest', () => {
    const entries = entriesOf(houses.at(-1)!, far);
    expect(entries.map((e) => e.house)).toEqual([...HOUSES.map((h) => h.number), undefined]);
    expect(entries.filter((e) => e.isLocked).map((e) => e.house)).toEqual([7, 8, 10, 12]);
    expect(chosen(houses, far)).toBe('House 5');
  });

  it('passes over the locked ones', () => {
    expect(chosen(after(houses, ['down'], far).menu, far)).toBe('Back');
    expect(chosen(after(houses, ['down', 'up'], far).menu, far)).toBe('House 5');
    expect(point(houses, 5, far)).toBe(houses);
  });

  it('starts there', () => {
    expect(after(houses, ['up', 'confirm'], far).action).toEqual({ type: 'play', index: 2 });
  });

  it('has an entry that leads back', () => {
    expect(screen(after(houses, ['down', 'confirm'], far).menu)).toBe('title');
  });
});

describe('How to play', () => {
  const help = after(MENUS.title, ['down', 'confirm']).menu;

  it('turns its pages', () => {
    expect(help.at(-1)!.page).toBe(0);
    for (const command of ['confirm', 'right', 'left'] as const) expect(after(help, [command]).menu.at(-1)!.page).toBe(1);
    expect(after(help, ['right', 'right']).menu.at(-1)!.page).toBe(0);
    expect(screen(after(help, ['right', 'down', 'confirm']).menu)).toBe('title');
  });
});

describe('the settings', () => {
  const settings = after(MENUS.title, ['up', 'confirm']).menu;

  it('show their values', () => {
    expect(entriesOf(settings.at(-1)!, facts).map(({ label, value }) => [label, value])).toEqual([
      ['Graphics', 'High'],
      ['Screen shake', 'On'],
      ['Sound', '7'],
      ['Music', '6'],
      ['Full screen', 'Off'],
      ['Back', undefined],
    ]);
  });

  it.each(['left', 'right', 'confirm'] as const)('change with %s', (command) => {
    expect(after(settings, [command])).toEqual({ menu: settings, action: { type: 'set', change: { quality: 'low' } } });
    expect(after(settings, ['down', command]).action).toEqual({ type: 'set', change: { shake: false } });
    expect(after(settings, ['up', 'up', command]).action).toEqual({ type: 'fullscreen' });
  });

  const loud = (changes: Partial<Facts['settings']>): Facts => ({ ...facts, settings: { ...facts.settings, ...changes } });

  it('turn the volumes up and down, and not past their ends', () => {
    expect(after(settings, ['down', 'down', 'right']).action).toEqual({ type: 'set', change: { sound: 8, muted: false } });
    expect(after(settings, ['down', 'down', 'left']).action).toEqual({ type: 'set', change: { sound: 6, muted: false } });
    expect(after(settings, ['down', 'down', 'down', 'left']).action).toEqual({ type: 'set', change: { music: 5, muted: false } });
    const sound = after(settings, ['down', 'down']).menu;
    expect(press(sound, 'left', loud({ sound: 0 }))).toEqual({ menu: sound });
    expect(press(sound, 'right', loud({ sound: 10 }))).toEqual({ menu: sound });
  });

  it('lead from the loudest to silence with a click, for those who only have a mouse', () => {
    const sound = after(settings, ['down', 'down']).menu;
    expect(press(sound, 'confirm', loud({ sound: 9 })).action).toEqual({ type: 'set', change: { sound: 10, muted: false } });
    expect(press(sound, 'confirm', loud({ sound: 10 })).action).toEqual({ type: 'set', change: { sound: 0, muted: false } });
  });

  it('do not mind Left and Right at the way back', () => {
    const back = after(settings, ['up']).menu;
    expect(after(back, ['right'])).toEqual({ menu: back });
  });
});

describe('the pause', () => {
  it('has its entries', () => {
    expect(labels(MENUS.pause)).toEqual(['Continue', 'Settings', 'Start again', 'Quit to title']);
  });

  it('is left with the first entry, and by whatever has led to it', () => {
    for (const command of ['confirm', 'escape', 'back', 'pause'] as const) expect(after(MENUS.pause, [command])).toEqual({ menu: MENUS.none });
  });

  it('starts again or leads to the title', () => {
    expect(after(MENUS.pause, ['up', 'up', 'confirm'])).toEqual({ menu: MENUS.none, action: { type: 'again' } });
    expect(after(MENUS.pause, ['up', 'confirm'])).toEqual({ menu: MENUS.title, action: { type: 'quit' } });
  });

  it('comes back from the settings', () => {
    const settings = after(MENUS.pause, ['down', 'confirm']).menu;
    expect(screen(settings)).toBe('settings');
    expect(chosen(after(settings, ['escape']).menu)).toBe('Settings');
  });

  it('comes by itself only while he plays', () => {
    expect(isPausedByItself(MENUS.none, 'playing')).toBe(true);
    for (const status of ['houseComplete', 'gameOver', 'won'] as const) expect(isPausedByItself(MENUS.none, status)).toBe(false);
    expect(isPausedByItself(MENUS.title, undefined)).toBe(false);
    expect(isPausedByItself(MENUS.pause, 'playing')).toBe(false);
  });
});

describe('commands in the game', () => {
  it('pause it, but B does not', () => {
    for (const status of ['playing', 'houseComplete'] as const) {
      for (const command of ['escape', 'pause'] as const) expect(pressInGame(command, status)).toEqual({ menu: MENUS.pause });
      for (const command of ['back', 'confirm', 'up'] as const) expect(pressInGame(command, status)).toEqual({ menu: MENUS.none });
    }
  });

  it('lead to the title when it is over', () => {
    for (const status of ['gameOver', 'won'] as const) {
      for (const command of ['escape', 'back'] as const) expect(pressInGame(command, status)).toEqual({ menu: MENUS.title, action: { type: 'quit' } });
      for (const command of ['pause', 'confirm'] as const) expect(pressInGame(command, status)).toEqual({ menu: MENUS.none });
    }
  });
});

describe('pointing', () => {
  it('chooses', () => {
    expect(point(MENUS.title, 2, facts).at(-1)!.chosen).toBe(2);
    expect(point(MENUS.title, 0, facts)).toBe(MENUS.title);
  });
});
