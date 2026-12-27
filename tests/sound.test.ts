import { describe, expect, it } from 'vitest';
import { menuSound } from '../src/audio/menu-sound';
import { createSound, volumesOf, type Output } from '../src/audio/sound';
import { HOUSES } from '../src/data/houses';
import { FIRST_SAVE } from '../src/save';
import { createGame, type GameEvent } from '../src/sim/game';
import { MENUS, press, type Facts } from '../src/ui/menu';

const settings = FIRST_SAVE.settings;
const bell: GameEvent = { type: 'sewerComplete' };

/** Notes down all that the loudspeakers are told. */
function fake() {
  const log: string[] = [];
  let last = '';
  let isSampling = false;
  /** What is told again and again counts once. */
  const once = (text: string) => void (text !== last && log.push((last = text)));
  const output: Output = {
    play: (cue) => log.push(`play ${cue.sound}`),
    tick: (sound) => log.push(`menu ${sound}`),
    hush: () => log.push('hush'),
    hold: () => {},
    turn: (tune, seconds) => once(`tune ${tune}${tune ? ` from ${seconds.toFixed(1)}` : ''}`),
    sample: (isWanted) => {
      if (isWanted !== isSampling) log.push(isWanted ? 'sample' : 'sample over');
      isSampling = isWanted;
    },
    volumes: ({ sound, music }) => log.push(`volumes ${sound.toFixed(2)} ${music.toFixed(2)}`),
    run: ({ game, menu }) => state.push(`${game ? 'game' : ''} ${menu ? 'menu' : ''}`.trim()),
  };
  const state: string[] = [];
  return { log, state, open: () => output };
}

describe('the sound', () => {
  it('is silent until the first key, and keeps nothing for later', () => {
    const { log, open } = fake();
    let opened = 0;
    const sound = createSound(() => (opened++, open()), settings);
    const game = createGame(HOUSES, 5);
    sound.hear(game, [bell]);
    sound.tick('move');
    sound.update(game, false, 1);
    expect(opened).toBe(0);
    sound.unlock();
    sound.update(game, false, 0.1);
    expect(log.filter((l) => /play|menu/.test(l))).toEqual([]);
    sound.hear(game, [bell]);
    sound.tick('move');
    expect(log.filter((l) => /play|menu/.test(l))).toEqual(['play bell', 'menu move']);
    sound.unlock();
    expect(opened).toBe(1);
  });

  it('begins the title from its beginning, but the ending where its picture is', () => {
    const [title, ending] = [fake(), fake()];
    const a = createSound(title.open, settings);
    a.update(null, false, 12);
    a.unlock();
    a.update(null, false, 0.1);
    expect(title.log).toContain('tune title from 0.0');
    const b = createSound(ending.open, settings);
    const won = { ...createGame(HOUSES, 5), status: 'won' as const };
    b.update(won, false, 0);
    b.update(won, false, 2);
    b.unlock();
    b.update(won, false, 0.1);
    expect(ending.log).toContain('tune ending from 2.1');
  });

  it('has no music while he plays', () => {
    const { log, open } = fake();
    const sound = createSound(open, settings);
    sound.unlock();
    sound.update(null, false, 0.1);
    sound.update(createGame(HOUSES, 5), false, 0.1);
    expect(log.at(-1)).toBe('tune null');
  });

  it('stops in a pause, but for the menu, and in a hidden tab altogether', () => {
    const { state, open } = fake();
    const sound = createSound(open, settings);
    const game = createGame(HOUSES, 5);
    sound.unlock();
    sound.update(game, false, 0.1);
    expect(state.at(-1)).toBe('game menu');
    sound.update(game, true, 0.1);
    expect(state.at(-1)).toBe('menu');
    sound.hide(true);
    expect(state.at(-1)).toBe('');
    sound.hide(false);
    expect(state.at(-1)).toBe('menu');
    sound.update(game, false, 0.1);
    expect(state.at(-1)).toBe('game menu');
  });

  it('does not count the time of a pause', () => {
    const { log, open } = fake();
    const sound = createSound(open, settings);
    const over = { ...createGame(HOUSES, 5), status: 'gameOver' as const };
    sound.update(over, false, 0);
    sound.update(over, true, 5);
    sound.unlock();
    sound.update(over, false, 0.3);
    expect(log.at(-1)).toBe('tune gameOver from 0.3');
  });

  it('takes nothing of a game along to the title or to the next game', () => {
    const { log, open } = fake();
    const sound = createSound(open, settings);
    const hushed = () => log.filter((l) => l === 'hush').length;
    const [first, second] = [createGame(HOUSES, 5), createGame(HOUSES, 5)];
    sound.unlock();
    sound.update(first, false, 0.1);
    const before = hushed();
    sound.update(first, true, 0.1);
    expect(hushed()).toBe(before);
    sound.update(null, false, 0.1);
    expect(hushed()).toBe(before + 1);
    sound.update(second, false, 0.1);
    expect(hushed()).toBe(before + 2);
  });

  it('takes the volumes of the settings at once, and from the beginning', () => {
    const { log, open } = fake();
    const sound = createSound(open, { ...settings, sound: 10, music: 0 });
    sound.unlock();
    expect(log[0]).toBe('volumes 1.00 0.00');
    sound.use({ ...settings, sound: 0, music: 10 });
    expect(log.at(-1)).toBe('volumes 0.00 1.00');
  });

  it('lets a few notes be heard when the music is changed in a pause, and stops them when that is over', () => {
    const { log, open } = fake();
    const sound = createSound(open, settings);
    const game = createGame(HOUSES, 5);
    const samples = () => log.filter((l) => l.startsWith('sample'));
    sound.unlock();
    sound.update(game, false, 0.1);
    sound.update(game, true, 0.1);
    sound.use({ ...settings, sound: 3 });
    sound.update(game, true, 0.1);
    expect(samples()).toEqual([]);
    sound.use({ ...settings, sound: 3, music: 8 });
    sound.update(game, true, 0.1);
    expect(samples()).toEqual(['sample']);
    // Each further step lets it go on, without beginning again.
    sound.update(game, true, 1.5);
    sound.use({ ...settings, sound: 3, music: 9 });
    sound.update(game, true, 1.5);
    expect(samples()).toEqual(['sample']);
    sound.update(game, true, 3);
    sound.update(game, true, 0.1);
    expect(samples()).toEqual(['sample', 'sample over']);
    sound.use({ ...settings, sound: 3, music: 4 });
    sound.update(game, true, 0.1);
    sound.update(game, false, 0.1);
    expect(samples().at(-1)).toBe('sample over');
  });

  it('needs no sample on the title, where the music plays anyway', () => {
    const { log, open } = fake();
    const sound = createSound(open, settings);
    sound.unlock();
    sound.update(null, false, 0.1);
    sound.use({ ...settings, music: 2 });
    sound.update(null, false, 0.1);
    expect(log).not.toContain('sample');
  });

  it('does without where there is none, or where it fails', () => {
    for (const open of [() => null, () => { throw new Error('NotSupportedError'); }]) {
      const sound = createSound(open, settings);
      const game = createGame(HOUSES, 5);
      sound.unlock();
      sound.hear(game, [bell]);
      sound.tick('confirm');
      sound.use(settings);
      sound.hide(true);
      sound.update(game, false, 0.1);
      sound.unlock();
    }
  });
});

describe('the volumes', () => {
  it('grow with the settings, and are nothing when muted', () => {
    const all = Array.from({ length: 11 }, (_, v) => volumesOf({ ...settings, sound: v, music: v }));
    expect(all[0]).toEqual({ sound: 0, music: 0 });
    expect(all[10]).toEqual({ sound: 1, music: 1 });
    all.slice(1).forEach((v, i) => expect(v.sound).toBeGreaterThan(all[i]!.sound));
    expect(volumesOf({ ...settings, muted: true })).toEqual({ sound: 0, music: 0 });
  });
});

describe('the menu', () => {
  const facts: Facts = { settings, isFullscreen: false, reached: 1 };
  const sound = (menu: Parameters<typeof press>[0], command: Parameters<typeof press>[1]) => menuSound(menu, command, press(menu, command, facts));
  const inSettings = press(press(MENUS.title, 'up', facts).menu, 'confirm', facts).menu;

  it('ticks for moving and clicks for confirming', () => {
    expect(sound(MENUS.title, 'down')).toBe('move');
    expect(sound(MENUS.title, 'confirm')).toBe('confirm');
    expect(sound(inSettings, 'right')).toBe('move');
    expect(sound(inSettings, 'confirm')).toBe('confirm');
    expect(sound(inSettings, 'escape')).toBe('confirm');
  });

  it('is silent where nothing happens', () => {
    for (const command of ['left', 'escape', 'pause'] as const) expect(sound(MENUS.title, command)).toBeNull();
    expect(menuSound(MENUS.none, 'confirm', { menu: MENUS.none })).toBeNull();
  });
});
