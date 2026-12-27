import { hzOf } from './notes';
import { hiss, rumble, tone, type Layer, type Piece } from './piece';
import { LIVE } from './recipes-live';

const piece = (gain: number, ...layers: (Layer | readonly Layer[])[]): Piece => ({ gain, layers: layers.flat() });

/** Notes one after the other, like those of a small machine. */
const jingle = (wave: OscillatorType, notes: readonly string[], every: number, seconds: number, from = 0): Layer[] =>
  notes.map((note, i) => tone(wave, hzOf(note), i === notes.length - 1 ? 2 * seconds : seconds, 0.3, { at: from + i * every, hold: seconds * 0.3, filter: { type: 'lowpass', hz: 2400 } }));

/** Short crackles, each `[at, hz]`. */
const crackle = (gain: number, ...grains: readonly (readonly [at: number, hz: number])[]): Layer[] => grains.map(([at, hz]) => hiss(hz, 2, 0.03, gain, { at, attack: 0.002 }));

/** Belongs to every death: all goes down. */
const falling = (at = 0, seconds = 0.55): Layer[] => [tone('triangle', [392, 98], seconds, 0.3, { at, hold: seconds * 0.35, attack: 0.02 })];

const buzz = (seconds: number, gain: number): Layer[] => [
  tone('sawtooth', [118, 92], seconds, gain, { hold: seconds * 0.5, wobble: { hz: 31, depth: 0.7 }, filter: { type: 'bandpass', hz: 900, q: 0.8 } }),
  hiss([2600, 1500], 1, seconds, gain * 0.8, { hold: seconds * 0.35, wobble: { hz: 47, depth: 0.9 } }),
];

/** Everything that is heard once. */
export const SOUNDS = {
  // The electrician.
  step: piece(0.32, hiss([900, 450], 0.7, 0.055, 1), tone('sine', [190, 110], 0.05, 0.35)),
  rung: piece(0.2, tone('triangle', 890, 0.09, 0.35), tone('sine', 1427, 0.07, 0.25), hiss(1900, 2, 0.02, 0.5)),
  plank: piece(0.23, tone('sine', [235, 165], 0.08, 0.8), rumble(700, 0.05, 0.6)),
  jump: piece(0.38, hiss([500, 1500], 1.2, 0.18, 1, { attack: 0.05 })),
  land: piece(0.45, hiss([700, 350], 0.6, 0.1, 1), tone('sine', [160, 80], 0.11, 0.55)),
  thud: piece(0.59, tone('sine', [130, 50], 0.3, 0.7), hiss([650, 250], 0.6, 0.2, 1), hiss(1300, 1, 0.05, 0.5)),

  // Wiring.
  coil: piece(0.54, hiss(1500, 4, 0.022, 0.8), tone('triangle', 720, 0.025, 0.25)),
  connected: piece(0.3, hiss(2200, 2, 0.02, 0.9, { attack: 0.002 }), tone('triangle', hzOf('A4'), 0.09, 0.4, { at: 0.02, hold: 0.04 }), tone('triangle', hzOf('D5'), 0.22, 0.45, { at: 0.09, hold: 0.05 })),
  chewed: piece(0.3, crackle(0.8, [0, 1900], [0.035, 2600], [0.06, 1500], [0.11, 2200], [0.17, 1700]), tone('triangle', [hzOf('A4'), hzOf('A3')], 0.32, 0.5, { at: 0.03, hold: 0.12 })),
  ...LIVE,
  exit: piece(0.34, hiss([420, 260], 1, 0.34, 0.7, { attack: 0.05, hold: 0.2, wobble: { hz: 22, depth: 0.4 } }), tone('sine', [140, 62], 0.2, 0.9, { at: 0.34 }), rumble(500, 0.1, 0.7, { at: 0.34 }), tone('triangle', [hzOf('D4'), hzOf('D5')], 0.55, 0.5, { at: 0.42, attack: 0.03, hold: 0.35 })),

  // Vermin and what they do.
  zap: piece(0.69, buzz(0.45, 0.6)),
  stomp: piece(0.39, tone('triangle', [120, 330], 0.17, 0.8, { hold: 0.06 }), hiss(700, 0.8, 0.06, 0.8)),
  kick: piece(0.65, hiss(1100, 0.8, 0.045, 1, { attack: 0.002 }), tone('sine', [230, 95], 0.09, 0.9)),
  spring: piece(0.37, tone('triangle', [170, 560], 0.36, 0.6, { hold: 0.12, wobble: { hz: 19, depth: 0.7 } }), tone('sine', [340, 1120], 0.3, 0.2, { hold: 0.1, wobble: { hz: 19, depth: 0.7 } })),
  grab: piece(0.66, hiss(800, 1, 0.4, 0.9, { hold: 0.2, wobble: { hz: 17, depth: 0.95 } }), tone('triangle', [1250, 1750], 0.09, 0.25, { at: 0.02 }), tone('triangle', [1350, 1850], 0.13, 0.25, { at: 0.14 })),
  drop: piece(0.81, tone('triangle', [1700, 1050], 0.14, 0.25), hiss([1000, 420], 1, 0.3, 0.8, { attack: 0.03, wobble: { hz: 15, depth: 0.7 } })),
  tangle: piece(0.56, [196, 174, 147].map((hz, i) => tone('triangle', hz, 0.17, 0.7, { at: i * 0.07, filter: { type: 'lowpass', hz: 700 } }))),
  tear: piece(0.44, hiss([900, 2700], 1.2, 0.24, 1, { attack: 0.02, hold: 0.12, wobble: { hz: 58, depth: 0.8 } })),
  tremble: piece(0.31, [622, 659].map((hz) => tone('triangle', hz, 0.6, 0.35, { attack: 0.06, hold: 0.35, wobble: { hz: 15, depth: 0.9 } }))),

  // What is won.
  tvAwake: piece(0.36, hiss(2600, 0.8, 0.14, 0.5, { hold: 0.06 }), jingle('square', ['D5', 'A4', 'D5', 'F#5'], 0.085, 0.08, 0.1)),
  tvCaught: piece(0.39, hiss(2600, 0.8, 0.07, 0.4), jingle('square', ['D5', 'F#5', 'A5', 'F#5', 'A5', 'D6'], 0.075, 0.075, 0.04)),
  // Gone: a sigh of the same small machine.
  tvEscaped: piece(0.3, jingle('square', ['F5', 'D5'], 0.15, 0.13), tone('square', [hzOf('A4'), hzOf('D4')], 0.42, 0.3, { at: 0.3, hold: 0.12, filter: { type: 'lowpass', hz: [2000, 700] } })),
  bulb: piece(0.26, [['A5', 0], ['E6', 0.09], ['D6', 0.18]].map(([note, at]) => tone('sine', hzOf(note as string), 0.6, 0.35, { at: at as number }))),
  bulbCaught: piece(0.45, jingle('triangle', ['D5', 'F#5', 'A5', 'D6'], 0.09, 0.14)),
  bell: piece(0.3, [['F#5', 0], ['D5', 0.32]].flatMap(([note, at]) => [[1, 0.5, 1.1], [2, 0.18, 0.7], [2.99, 0.1, 0.4]].map(([part, gain, seconds]) => tone('sine', hzOf(note as string) * part!, seconds!, gain!, { at: at as number })))),

  // The sewer.
  locked: piece(0.84, [0, 0.09, 0.15, 0.24].flatMap((at) => [hiss(620, 1.5, 0.06, 0.9, { at }), tone('triangle', [205, 170], 0.08, 0.6, { at })])),
  scrape: piece(0.6, hiss([620, 380], 1.3, 0.42, 1, { attack: 0.06, hold: 0.2, wobble: { hz: 13, depth: 0.6 } }), rumble(180, 0.4, 0.8, { attack: 0.05 })),
  plop: piece(0.37, tone('sine', [520, 190], 0.07, 0.7), tone('sine', [210, 480], 0.1, 0.7, { at: 0.06, attack: 0.012 })),
  crack: piece(0.88, crackle(0.9, [0, 1500], [0.05, 2300], [0.075, 1800], [0.14, 2500]), tone('triangle', [880, 600], 0.05, 0.3)),
  hiss: piece(0.18, hiss([2400, 3400], 0.9, 0.75, 1, { at: 0.12, attack: 0.12, hold: 0.25 })),
  splat: piece(0.57, tone('sine', [190, 80], 0.13, 0.6), hiss([1300, 450], 0.7, 0.14, 1)),

  // Deaths, and the battery.
  deathFall: piece(0.72, tone('sine', [120, 45], 0.35, 0.7), hiss([800, 250], 0.6, 0.25, 1), hiss(1500, 1, 0.05, 0.5), falling(0.06)),
  deathBite: piece(0.66, [0, 0.13].flatMap((at) => [hiss(1300, 1, 0.05, 1, { at, attack: 0.002 }), tone('sine', [190, 80], 0.09, 0.8, { at })]), tone('sawtooth', [130, 62], 0.4, 0.4, { at: 0.02, hold: 0.2, wobble: { hz: 27, depth: 0.6 }, filter: { type: 'lowpass', hz: 700 } }), falling(0.12)),
  deathSplash: piece(0.37, rumble([2600, 350], 0.7, 1, { attack: 0.012, hold: 0.1 }), [0.32, 0.47, 0.6, 0.75].map((at, i) => tone('sine', [230 + 40 * i, 480 + 60 * i], 0.08, 0.4, { at, attack: 0.012 })), falling(0.05)),
  deathZap: piece(0.65, buzz(0.7, 0.6), falling(0.2)),
  deathDark: piece(0.48, tone('sawtooth', [196, 34], 1.1, 0.5, { attack: 0.02, hold: 0.45, filter: { type: 'lowpass', hz: [1300, 130] } }), hiss(1500, 2, 0.1, 0.3, { hold: 0.05, wobble: { hz: 30, depth: 0.9 } }), falling(0.05, 0.9)),
  batteryLow: piece(0.24, [['A4', 0], ['E4', 0.26]].map(([note, at]) => tone('triangle', hzOf(note as string), 0.3, 0.6, { at: at as number, attack: 0.02, hold: 0.12 }))),

  // The menu.
  move: piece(0.38, tone('triangle', hzOf('A5'), 0.04, 0.5), hiss(1800, 3, 0.02, 0.4)),
  confirm: piece(0.32, tone('triangle', hzOf('D5'), 0.06, 0.5), tone('triangle', hzOf('A5'), 0.12, 0.5, { at: 0.045 }), hiss(1500, 2, 0.02, 0.4)),
} satisfies Record<string, Piece>;

export type SoundName = keyof typeof SOUNDS;
