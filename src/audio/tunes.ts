import { FIRST_HOUSE, PER_HOUSE } from '../render/ending-plan';
import { LIGHTS_OUT_FROM } from '../render/lights-out';
import type { GameState } from '../sim/game';
import { INSTRUMENTS, type InstrumentName } from './instruments';
import { hzOf, inMajor, octaveLower, patternOf, type ChordName } from './notes';
import type { Layer, Piece } from './piece';

// All music as data. Notes are written `D5:1.5`, with their length in beats; `-` is a rest, `x` a stroke on a drum.

export interface Voice {
  instrument: InstrumentName;
  /** Four beats each. */
  bars: readonly string[];
}

export interface Tune {
  /** Seconds. */
  beat: number;
  voices: readonly Voice[];
  /** Seconds until it begins. */
  from?: number;
  isEndless?: true;
  /** What belongs to it and is no note. */
  noises?: readonly Layer[];
  gain: number;
  echo?: Piece['echo'];
}

const BEATS = 4;
const times = <T>(count: number, value: T): T[] => Array<T>(count).fill(value);

// The title. The melody climbs like the current in a cable, comes to rest, and climbs on. Form: A A' B A''.
const CLIMB = '-:.5 A4:.5 D5:.5 E5:.5 F5:1 A5:.5 G5:.5';
const MELODY = [
  CLIMB,
  'F5:1.5 D5:.5 Bb4:1 -:1',
  '-:.5 Bb4:.5 D5:.5 F5:.5 G5:1 Bb5:.5 A5:.5',
  'E5:1.5 C#5:.5 A4:1 -:1',

  '-:.5 A4:.5 D5:.5 E5:.5 F5:1 D6:.5 C6:.5',
  'A5:1.5 F5:.5 C5:1 F5:.5 G5:.5',
  'A5:.5 Bb5:1 G5:.5 D5:1 E5:.5 F5:.5',
  'E5:1 C#5:.5 E5:.5 A5:1 -:1',

  'D6:2 C6:.5 Bb5:.5 F5:1',
  'A5:2 G5:.5 F5:.5 C5:1',
  'Bb5:1.5 A5:.5 G5:.5 F5:.5 D5:1',
  'E5:1 F5:.5 E5:.5 C#5:1 A4:1',

  CLIMB,
  'F5:1 D5:.5 F5:.5 Bb5:1 A5:.5 G5:.5',
  'G5:.5 F5:.5 D5:.5 G5:.5 E5:1 C#5:.5 E5:.5',
  'D5:2 -:.5 A4:.5 C#5:.5 E5:.5',
];
const HARMONY: readonly (readonly ChordName[])[] = [
  ['Dm'], ['Bb'], ['Gm'], ['A'],
  ['Dm'], ['F'], ['Gm'], ['A'],
  ['Bb'], ['F'], ['Gm'], ['A'],
  ['Dm'], ['Bb'], ['Gm', 'A'], ['Dm', 'A'],
];
const BASS = patternOf(HARMONY, 'A1', [0, 0, 3, 0, 2, 3, 0, 2]);
const ARPEGGIO = patternOf(HARMONY, 'A3', [0, 1, 2, 1, 3, 2, 1, 2]);
const KICK = 'x:2 x:1.5 x:.5';
const SNARE = '-:1 x:2 x:1';
const HAT = '-:.5 x:1 x:1 x:1 x:.5';

const BEAT = PER_HOUSE;

// The ending. First a note for each house that lights up, then the tune in major with all voices, and a last long chord.
const HOUSE_BY_HOUSE = ['D4:1 E4:1 F#4:1 G4:1', 'A4:1 B4:1 C#5:1 D5:1'];
const PAUSE = '-:4';
const drums = (bar: string) => [...times(HOUSE_BY_HOUSE.length, PAUSE), ...times(MELODY.length, bar), 'x:4', PAUSE];
const pad = (number: number, last: string): Voice => ({
  instrument: 'pad',
  bars: [`-:2 D4:2`, 'A3:2 A4:2', ...inMajor(patternOf(HARMONY, 'A3', [number, number])), `${last}:4`, PAUSE],
});

export const TUNES = {
  title: {
    beat: BEAT,
    isEndless: true,
    gain: 0.41,
    echo: { seconds: 0.75 * BEAT, feedback: 0.3 },
    voices: [
      { instrument: 'lead', bars: MELODY },
      { instrument: 'arpeggio', bars: ARPEGGIO },
      { instrument: 'bass', bars: BASS },
      { instrument: 'kick', bars: times(MELODY.length, KICK) },
      { instrument: 'snare', bars: times(MELODY.length, SNARE) },
      { instrument: 'hat', bars: times(MELODY.length, HAT) },
    ],
  },
  ending: {
    beat: BEAT,
    from: FIRST_HOUSE,
    gain: 0.48,
    echo: { seconds: 0.75 * BEAT, feedback: 0.3 },
    voices: [
      { instrument: 'lead', bars: [...HOUSE_BY_HOUSE, ...inMajor(MELODY), 'D6:4', PAUSE] },
      { instrument: 'second', bars: [...octaveLower(HOUSE_BY_HOUSE), ...octaveLower(inMajor(MELODY)), 'F#5:4', PAUSE] },
      { instrument: 'arpeggio', bars: [PAUSE, PAUSE, ...inMajor(ARPEGGIO), 'D4:.5 F#4:.5 A4:.5 D5:.5 F#5:2', PAUSE] },
      { instrument: 'bass', bars: ['D2:2 D2:2', 'A2:2 A2:1 A2:.5 A2:.5', ...inMajor(BASS), 'D2:4', PAUSE] },
      pad(0, 'D4'),
      pad(1, 'F#4'),
      pad(2, 'A4'),
      { instrument: 'kick', bars: drums(KICK) },
      { instrument: 'snare', bars: drums(SNARE) },
      { instrument: 'hat', bars: drums(HAT) },
    ],
  },
  houseComplete: {
    beat: 0.34,
    gain: 0.26,
    voices: [
      { instrument: 'lead', bars: ['A4:.5 D5:.5 F#5:.5 A5:1 G5:.5 F#5:.5 E5:.5', 'D6:4'] },
      { instrument: 'arpeggio', bars: ['-:.5 D4:.5 F#4:.5 A4:1 B4:.5 A4:.5 C#5:.5', 'D5:.5 A4:.5 F#4:.5 D4:2.5'] },
      { instrument: 'bass', bars: ['D2:2 G2:1 A2:1', 'D2:4'] },
      { instrument: 'pad', bars: [PAUSE, 'F#4:4'] },
      { instrument: 'pad', bars: [PAUSE, 'A3:4'] },
    ],
  },
  /** The lights go out, and with them all machines wind down. */
  gameOver: {
    beat: 0.52,
    from: LIGHTS_OUT_FROM,
    gain: 0.24,
    voices: [
      { instrument: 'lead', bars: ['D5:.5 C5:.5 Bb4:1 A4:1 F4:1', 'E4:1.5 D4:2.5'] },
      { instrument: 'bass', bars: ['D3:2 Bb2:1 A2:1', 'A2:1.5 D2:2.5'] },
    ],
    noises: [{ wave: 'sawtooth', hz: [196, 31], at: LIGHTS_OUT_FROM, seconds: 4, hold: 1.6, attack: 0.3, gain: 0.16, filter: { type: 'lowpass', hz: [900, 120] } }],
  },
  lifeLost: {
    beat: 0.26,
    from: 0.3,
    gain: 0.25,
    voices: [
      { instrument: 'lead', bars: ['F4:1 E4:1 D4:2'] },
      { instrument: 'bass', bars: ['Bb2:1 A2:1 D2:2'] },
    ],
  },
} satisfies Record<string, Tune> as Record<TuneName, Tune>;

export type TuneName = 'title' | 'ending' | 'houseComplete' | 'gameOver' | 'lifeLost';

export interface Note {
  instrument: InstrumentName;
  at: number;
  seconds: number;
  /** 0 for a drum. */
  hz: number;
}

export function notesOf({ voices, beat, from = 0 }: Tune): Note[] {
  return voices.flatMap(({ instrument, bars }) => {
    let at = from;
    return bars.join(' ').split(' ').flatMap((text) => {
      const [name, beats] = text.split(':') as [string, string];
      const note = { instrument, at, seconds: Number(beats) * beat, hz: name === 'x' ? 0 : name === '-' ? NaN : hzOf(name) };
      at += note.seconds;
      return Number.isNaN(note.hz) ? [] : [note];
    });
  });
}

export const secondsOf = ({ voices, beat, from = 0 }: Tune): number => from + voices[0]!.bars.length * BEATS * beat;

export function pieceOf(tune: Tune): Piece {
  const { gain, echo, isEndless, noises = [] } = tune;
  const layers = notesOf(tune).flatMap(({ instrument, at, seconds, hz }) => INSTRUMENTS[instrument](hz, seconds).map((layer): Layer => ({ ...layer, at })));
  return { layers: [...layers, ...noises], gain, echo, period: isEndless && secondsOf(tune) };
}

/** What is to be played where the game is now; null: the title is shown, and there is no game. Nothing while he plays: there one listens. */
export function tuneOf(state: Pick<GameState, 'status' | 'lives' | 'stage'> | null): TuneName | null {
  if (!state) return 'title';
  const { status, lives, stage } = state;
  if (status === 'won') return 'ending';
  if (status !== 'playing') return status;
  // After the last life, "Game over" follows at once.
  return stage.player.mode === 'dead' && lives > 0 ? 'lifeLost' : null;
}
