import type { Layer } from './piece';

type Instrument = (hz: number, seconds: number) => Layer[];

/** Left for the next note. */
const GAP = 0.02;

/** Voices like those of a home computer of 1984: simple waves, only rounded off a bit. */
export const INSTRUMENTS = {
  lead: (hz, seconds) => [
    { wave: 'square', hz, seconds: seconds - GAP, hold: seconds * 0.55, attack: 0.008, gain: 0.3, filter: { type: 'lowpass', hz: 2600 } },
    { wave: 'triangle', hz: hz * 1.004, seconds: seconds - GAP, hold: seconds * 0.55, attack: 0.012, gain: 0.3 },
  ],
  /** The same tune an octave lower, or a voice of its own. */
  second: (hz, seconds) => [{ wave: 'square', hz: hz * 0.997, seconds: seconds - GAP, hold: seconds * 0.5, attack: 0.015, gain: 0.16, filter: { type: 'lowpass', hz: 1500 }, pan: -0.35 }],
  arpeggio: (hz, seconds) => [{ wave: 'square', hz, seconds: seconds * 0.95, attack: 0.005, hold: seconds * 0.25, gain: 0.2, filter: { type: 'lowpass', hz: 1700 }, pan: 0.35 }],
  bass: (hz, seconds) => [
    { wave: 'triangle', hz, seconds: seconds - GAP, hold: seconds * 0.4, attack: 0.008, gain: 0.55 },
    { wave: 'square', hz, seconds: seconds - GAP, hold: seconds * 0.2, attack: 0.008, gain: 0.12, filter: { type: 'lowpass', hz: 500 } },
  ],
  pad: (hz, seconds) => [
    { wave: 'sawtooth', hz: hz * 1.003, seconds, hold: seconds * 0.75, attack: 0.09, gain: 0.09, filter: { type: 'lowpass', hz: 1000 }, pan: -0.5 },
    { wave: 'sawtooth', hz: hz * 0.997, seconds, hold: seconds * 0.75, attack: 0.09, gain: 0.09, filter: { type: 'lowpass', hz: 1000 }, pan: 0.5 },
  ],
  kick: () => [{ wave: 'sine', hz: [130, 45], seconds: 0.2, gain: 0.6 }],
  snare: () => [
    { wave: 'noise', seconds: 0.14, gain: 0.28, filter: { type: 'bandpass', hz: 1700, q: 0.7 } },
    { wave: 'triangle', hz: [210, 150], seconds: 0.08, gain: 0.25 },
  ],
  hat: () => [{ wave: 'noise', seconds: 0.05, gain: 0.12, filter: { type: 'bandpass', hz: 4600, q: 1 } }],
} satisfies Record<string, Instrument>;

export type InstrumentName = keyof typeof INSTRUMENTS;
