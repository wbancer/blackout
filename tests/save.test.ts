import { describe, expect, it } from 'vitest';
import { FIRST_SAVE, openSave, readSave } from '../src/save';

/** A storage of the browser, as far as it is used. */
function fake(first?: string) {
  const entries = new Map(first === undefined ? [] : [['blackout', first]]);
  return { entries, getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => void entries.set(key, value) } as unknown as Storage & { entries: Map<string, string> };
}
const stored = (value: unknown) => fake(JSON.stringify(value));
const SCORE = { score: 420, reached: 2, from: null, date: '2026-12-27' };
const LOW = { quality: 'low', shake: false, sound: 3, music: 0, muted: true } as const;
const GOOD = { version: 1, settings: LOW, reached: 5, scores: [SCORE] };

describe('what is saved', () => {
  it('is as at first if there is nothing', () => {
    expect(readSave(() => fake())).toEqual({ settings: { quality: 'high', shake: true, sound: 7, music: 6, muted: false }, reached: 1, scores: [] });
  });

  it('comes back as it was', () => {
    const storage = fake();
    const save = openSave(() => storage);
    save.change({ reached: 5 });
    save.change({ settings: LOW, scores: [SCORE] });
    expect(JSON.parse(storage.entries.get('blackout')!)).toEqual(GOOD);
    expect(openSave(() => storage).data).toEqual(save.data);
    expect(save.data.reached).toBe(5);
  });

  it.each([['no JSON', '{oops'], ['null', 'null'], ['a number', '7'], ['a list', '[]'], ['empty', '']])('is as at first if it is damaged: %s', (_, text) => {
    expect(readSave(() => fake(text))).toEqual(FIRST_SAVE);
  });

  it('is as at first if it is of another version', () => {
    expect(readSave(() => stored({ ...GOOD, version: 2 }))).toEqual(FIRST_SAVE);
    expect(readSave(() => stored({ ...GOOD, version: undefined }))).toEqual(FIRST_SAVE);
  });

  it('is mended entry by entry', () => {
    const { version, ...good } = GOOD;
    expect(readSave(() => stored({ ...GOOD, settings: { ...LOW, quality: 'ultra' } }))).toEqual({ ...good, settings: { ...LOW, quality: 'high' } });
    for (const sound of [11, -1, 2.5, '7', null]) expect(readSave(() => stored({ ...GOOD, settings: { ...LOW, sound } }))).toEqual({ ...good, settings: { ...LOW, sound: 7 } });
    expect(readSave(() => stored({ ...GOOD, settings: null }))).toEqual({ ...good, settings: FIRST_SAVE.settings });
    // There is no house 3.
    for (const reached of [3, '5', -1, null]) expect(readSave(() => stored({ ...GOOD, reached }))).toEqual({ ...good, reached: 1 });
    expect(readSave(() => stored({ ...GOOD, scores: 'none' }))).toEqual({ ...good, scores: [] });
  });

  it('of a time without sound gets what is missing, and keeps the rest', () => {
    const old = { ...GOOD, settings: { quality: 'low', shake: false } };
    expect(readSave(() => stored(old))).toEqual({ settings: { quality: 'low', shake: false, sound: 7, music: 6, muted: false }, reached: 5, scores: [SCORE] });
  });

  it('keeps the high scores that are sound, in order, and no more than fit', () => {
    const broken = [null, 7, { ...SCORE, score: '9' }, { ...SCORE, score: 0 }, { ...SCORE, score: 1.5 }, { ...SCORE, reached: 3 }, { ...SCORE, from: 'x' }, { ...SCORE, date: 'yesterday' }];
    expect(readSave(() => stored({ ...GOOD, scores: [...broken, SCORE] })).scores).toEqual([SCORE]);
    const many = [1, 2, 3, 4, 5, 6].map((score) => ({ ...SCORE, score }));
    expect(readSave(() => stored({ ...GOOD, scores: many })).scores.map((s) => s.score)).toEqual([6, 5, 4, 3, 2]);
    const all = { ...SCORE, reached: 'all', from: 4 };
    expect(readSave(() => stored({ ...GOOD, scores: [all] })).scores).toEqual([all]);
  });

  it('remembers that the hint about slow graphics was shown, and nothing else that looks like it', () => {
    const storage = fake();
    openSave(() => storage).change({ wasHinted: true });
    expect(readSave(() => storage).wasHinted).toBe(true);
    for (const wasHinted of [undefined, false, 'yes']) expect(readSave(() => stored({ ...GOOD, wasHinted })).wasHinted).toBeUndefined();
  });

  it('is only forgotten if the browser allows no storage', () => {
    const forbidden = () => {
      throw new Error('SecurityError');
    };
    const save = openSave(forbidden);
    save.change({ reached: 4 });
    expect(save.data.reached).toBe(4);
    const full = openSave(() => ({ getItem: () => null, setItem: forbidden }) as unknown as Storage);
    full.change({ reached: 7 });
    expect(full.data.reached).toBe(7);
  });
});
