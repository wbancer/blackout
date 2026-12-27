import { hiss, rumble, tone, type Layer, type Piece } from './piece';

const lasting = (period: number, gain: number, ...layers: (Layer | readonly Layer[])[]): Piece => ({ period, gain, layers: layers.flat() });
/** The nearest frequency that fits into a period, so that there is no seam. */
const fit = (hz: number, period: number) => Math.round(hz * period) / period;

/** Small noises at irregular times, each `[at, hz]`. */
const grains = (q: number, seconds: number, gain: number, times: readonly (readonly [at: number, hz: number])[]): Layer[] => times.map(([at, hz], i) => hiss(hz, q, seconds, gain * (i % 3 === 1 ? 0.6 : 1), { at, attack: 0.003 }));

const chord = (hzs: readonly number[], wave: OscillatorType, gain: number, slow: number): Layer[] =>
  hzs.map((hz, i) => tone(wave, fit(hz, 8), undefined, gain, { pan: (i % 2 === 0 ? 1 : -1) * 0.3, wobble: { hz: (slow + i) / 8, depth: 0.25 } }));

/** Everything that goes on for as long as something is the case. */
export const LASTING = {
  // D, as all that sounds in a house that comes alive.
  hum: lasting(8, 0.19, chord([73.42, 146.83, 220], 'triangle', 0.4, 2), tone('sawtooth', fit(73.42, 8), undefined, 0.16, { filter: { type: 'lowpass', hz: 420 } })),
  choir: lasting(8, 0.18, chord([146.83, 185, 220, 293.66, 369.99, 440], 'triangle', 0.25, 1)),
  wind: lasting(8, 0.18, hiss(420, 1.1, undefined, 0.9, { wobble: { hz: 0.25, depth: 0.6 } }), hiss(760, 2, undefined, 0.45, { wobble: { hz: 0.375, depth: 0.9 } })),
  spark: lasting(2, 0.39, hiss(2300, 1.2, undefined, 0.7, { wobble: { hz: 23, depth: 0.9 } }), tone('sawtooth', 110, undefined, 0.5, { wobble: { hz: 12.5, depth: 0.7 }, filter: { type: 'bandpass', hz: 1100, q: 0.9 } })),
  /** Beats of leather, and the air that they push down. */
  wings: lasting(2, 0.77, Array.from({ length: 13 }, (_, i) => hiss([950, 420], 0.8, 0.13, i % 2 === 0 ? 1 : 0.8, { at: (i * 2) / 13, attack: 0.035 })), Array.from({ length: 13 }, (_, i) => tone('sine', [150, 95], 0.09, 0.3, { at: (i * 2) / 13, attack: 0.03 }))),
  scratch: lasting(2, 0.78, grains(3, 0.022, 1, [[0, 1700], [0.09, 2100], [0.19, 1600], [0.27, 2300], [0.52, 1900], [0.6, 1500], [0.71, 2200], [1.02, 1800], [1.1, 2000], [1.17, 1500], [1.3, 2300], [1.6, 1700], [1.69, 2100], [1.83, 1900]])),
  gnaw: lasting(1, 0.95, grains(2, 0.05, 1, [[0, 950], [0.12, 1250], [0.25, 900], [0.37, 1300], [0.5, 1000], [0.62, 1200], [0.75, 880], [0.86, 1280]]), [0, 0.25, 0.5, 0.75].map((at) => tone('triangle', [310, 240], 0.05, 0.4, { at }))),
  /** Heavy feet, and a growl from deep in the throat. */
  crocodile: lasting(2, 0.69, [0, 0.31, 0.62, 1.0, 1.31, 1.62].map((at, i) => tone('sine', [120, 62], 0.15, i % 3 === 0 ? 0.6 : 0.4, { at, attack: 0.01 })), [0, 0.31, 0.62, 1.0, 1.31, 1.62].map((at) => hiss(520, 0.8, 0.08, 0.8, { at })), tone('sawtooth', 65, undefined, 0.6, { wobble: { hz: 14.5, depth: 0.8 }, filter: { type: 'bandpass', hz: 480, q: 0.9 } })),
  drips: { ...lasting(8, 0.55, rumble(170, undefined, 0.25, { wobble: { hz: 0.25, depth: 0.3 } }), ([[0.4, 1050], [1.9, 780], [2.15, 1180], [4.2, 900], [5.8, 1280], [6.1, 820], [7.3, 1000]] as const).map(([at, hz], i) => tone('sine', [hz * 0.8, hz], 0.09, 0.5, { at, attack: 0.003, pan: i % 2 === 0 ? 0.4 : -0.4 }))), echo: { seconds: 0.27, feedback: 0.45 } },
  water: lasting(8, 0.19, hiss(430, 0.8, undefined, 0.9, { wobble: { hz: 0.5, depth: 0.5 } }), hiss(900, 1.2, undefined, 0.4, { wobble: { hz: 0.875, depth: 0.9 } }), ([[0.7, 300], [2.6, 240], [4.1, 340], [6.4, 270]] as const).map(([at, hz]) => tone('sine', [hz, hz * 1.7], 0.1, 0.3, { at, attack: 0.015 }))),
  /** Water at its planks, and wood that creaks. */
  raft: lasting(4, 0.52, hiss(500, 1, undefined, 0.6, { wobble: { hz: 0.75, depth: 0.9 } }), ([[0.5, 96, 118], [1.6, 124, 92], [3.1, 88, 112]] as const).map(([at, from, to]) => tone('sawtooth', [from, to], 0.45, 0.8, { at, attack: 0.09, hold: 0.15, wobble: { hz: 24, depth: 0.8 }, filter: { type: 'bandpass', hz: 620, q: 1.5 } }))),
} satisfies Record<string, Piece>;

export type LastingName = keyof typeof LASTING;
