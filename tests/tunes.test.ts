import { describe, expect, it } from 'vitest';
import { notesOf, secondsOf, tuneOf, TUNES, type Tune, type TuneName } from '../src/audio/tunes';
import { hzOf } from '../src/audio/notes';
import { HOUSES } from '../src/data/houses';
import { litRooms } from '../src/render/ending-plan';
import { LIGHTS_OUT_SECONDS } from '../src/render/lights-out';
import { createGame } from '../src/sim/game';

const NAMES = Object.keys(TUNES) as TuneName[];
const voice = (tune: Tune, instrument: string) => notesOf(tune).filter((n) => n.instrument === instrument);
/** Semitones above D, within an octave. */
const degree = (hz: number) => Math.round(12 * Math.log2(hz / hzOf('D4')) + 120) % 12;
const MINOR = [0, 2, 3, 5, 7, 8, 10, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const pitched = (tune: Tune) => notesOf(tune).filter((n) => n.hz > 0);

it('notes have the pitch that is written', () => {
  expect(hzOf('A4')).toBeCloseTo(440);
  expect(hzOf('D5')).toBeCloseTo(587.33, 1);
  expect(hzOf('Bb3')).toBeCloseTo(233.08, 1);
  expect(hzOf('C#4')).toBeCloseTo(277.18, 1);
});

describe.each(NAMES)('%s', (name) => {
  const tune = TUNES[name];

  it('has full bars, as many in each voice', () => {
    expect(new Set(tune.voices.map((v) => v.bars.length)).size).toBe(1);
    for (const { instrument, bars } of tune.voices) {
      bars.forEach((bar, i) => {
        const beats = bar.split(' ').reduce((sum, note) => sum + Number(note.split(':')[1]), 0);
        expect(beats, `${instrument} bar ${i + 1}`).toBeCloseTo(4);
      });
    }
  });

  it('plays its notes one after the other, within its time', () => {
    for (const one of tune.voices) {
      const notes = notesOf({ ...tune, voices: [one] });
      notes.slice(1).forEach((note, i) => expect(note.at).toBeGreaterThanOrEqual(notes[i]!.at));
      expect(notes.at(-1)!.at + notes.at(-1)!.seconds).toBeLessThanOrEqual(secondsOf(tune) + 1e-9);
    }
  });
});

describe('the tune of the title', () => {
  const tune = TUNES.title;

  it('takes about 30 s and begins again without a gap', () => {
    expect(tune.isEndless).toBe(true);
    expect(secondsOf(tune)).toBeGreaterThan(28);
    expect(secondsOf(tune)).toBeLessThan(34);
    // The last bar is not left empty, in any voice but that of the tune.
    const lastBar = secondsOf(tune) - 4 * tune.beat;
    for (const { instrument } of tune.voices) expect(voice(tune, instrument).some((n) => n.at >= lastBar)).toBe(true);
  });

  it('is in D minor, and has a bass', () => {
    for (const { hz } of pitched(tune)) expect(MINOR).toContain(degree(hz));
    expect(pitched(tune).some((n) => degree(n.hz) === 3)).toBe(true);
    for (const { hz } of voice(tune, 'bass')) expect(hz).toBeLessThan(200);
  });

  it('has a melody that moves and does not only repeat itself', () => {
    const { bars } = tune.voices.find((v) => v.instrument === 'lead')!;
    expect(new Set(bars).size).toBeGreaterThan(bars.length * 0.7);
  });
});

describe('the ending', () => {
  const tune = TUNES.ending;

  it('is the title in major, and in full', () => {
    for (const { hz } of pitched(tune)) expect(MAJOR).toContain(degree(hz));
    const lead = (t: Tune) => voice(t, 'lead');
    const [here, there] = [lead(tune), lead(TUNES.title)];
    const from = here.findIndex((_, i) => there.every((n, k) => here[i + k] && Math.abs(12 * Math.log2(here[i + k]!.hz / n.hz)) < 1.01 && Math.abs(here[i + k]!.seconds - n.seconds) < 1e-6));
    expect(from).toBeGreaterThanOrEqual(0);
    expect(tune.voices.length).toBeGreaterThan(TUNES.title.voices.length);
    expect(tune.isEndless).toBeUndefined();
  });

  it('has a note for each house at the moment in which it lights up, each higher than the last', () => {
    const lead = voice(tune, 'lead').slice(0, HOUSES.length);
    lead.forEach(({ at, hz }, i) => {
      const { rooms } = HOUSES[i]!;
      expect(litRooms(rooms.length, i, at - 0.01)).toBe(0);
      expect(litRooms(rooms.length, i, at + 0.1)).toBeGreaterThan(0);
      if (i > 0) expect(hz).toBeGreaterThan(lead[i - 1]!.hz);
    });
  });
});

describe('the short pieces', () => {
  it('are short', () => {
    expect(secondsOf(TUNES.lifeLost)).toBeLessThan(1.5);
    for (const name of ['houseComplete', 'gameOver'] as const) {
      expect(secondsOf(TUNES[name])).toBeGreaterThan(2);
      expect(secondsOf(TUNES[name])).toBeLessThan(5);
    }
  });

  it('wind down with the lights when the game is over, and end up when a house is complete', () => {
    const over = pitched(TUNES.gameOver).filter((n) => n.instrument === 'lead');
    expect(over.at(-1)!.hz).toBeLessThan(over[0]!.hz / 1.9);
    expect(over[0]!.at).toBeGreaterThan(0.3);
    expect(secondsOf(TUNES.gameOver)).toBeLessThan(LIGHTS_OUT_SECONDS);
    const done = pitched(TUNES.houseComplete).filter((n) => n.instrument === 'lead');
    expect(degree(done.at(-1)!.hz)).toBe(0);
    expect(done.at(-1)!.hz).toBeGreaterThan(done[0]!.hz);
  });
});

describe('what is played', () => {
  const state = createGame(HOUSES, 5);
  it('follows from where the game is', () => {
    expect(tuneOf(null)).toBe('title');
    expect(tuneOf(state)).toBeNull();
    expect(tuneOf({ ...state, status: 'houseComplete' })).toBe('houseComplete');
    expect(tuneOf({ ...state, status: 'gameOver' })).toBe('gameOver');
    expect(tuneOf({ ...state, status: 'won' })).toBe('ending');
  });

  it('is short when a life is lost, and nothing if it was the last one', () => {
    const { stage } = createGame(HOUSES, 5);
    const dead = { ...state, stage: { ...stage, player: { ...stage.player, mode: 'dead' as const } } };
    expect(tuneOf(dead)).toBe('lifeLost');
    expect(tuneOf({ ...dead, lives: 0 })).toBeNull();
  });
});
