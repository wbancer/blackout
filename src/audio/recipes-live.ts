import { FLICKER, PULSE_SECONDS } from '../render/going-live';
import { hzOf } from './notes';
import { hiss, tone, type Layer, type Piece } from './piece';

/** The relays switch whenever the lamps begin to go on or off. */
export const RELAYS: readonly number[] = FLICKER.slice(0, -1).flatMap(([at, level], i) => (Math.abs(FLICKER[i + 1]![1] - level) > 0.3 ? [PULSE_SECONDS + at] : []));

/** From the first step to the last. Each house ends with the last one, so that a small one begins further up. */
export const LIVE_CHORDS: readonly (readonly string[])[] = [
  ['D3', 'F#3', 'A3', 'D4'],
  ['E3', 'G3', 'B3', 'E4'],
  ['F#3', 'A3', 'C#4', 'F#4'],
  ['G3', 'B3', 'D4', 'G4'],
  ['A3', 'C#4', 'E4', 'A4'],
  ['D4', 'F#4', 'A4', 'D5'],
];

/** From a main to the middle, as the light of the pulse does. */
const inrush = (side: -1 | 1, root: number): Layer[] => {
  const way = { pan: [0.9 * side, 0.1 * side], attack: PULSE_SECONDS * 0.85, hold: 0 } as const;
  return [
    tone('sawtooth', [root / 2, root], PULSE_SECONDS + 0.09, 0.12, { ...way, filter: { type: 'lowpass', hz: [400, 2400] } }),
    hiss([700, 2600], 1.2, PULSE_SECONDS + 0.05, 0.12, { attack: PULSE_SECONDS * 0.85, pan: 0.7 * side }),
  ];
};

const relay = (at: number, i: number): Layer[] => [
  hiss(i % 2 === 0 ? 2300 : 1700, 2.5, 0.028, 0.3, { at, attack: 0.002 }),
  tone('sine', [320, 190], 0.045, 0.13, { at }),
];

/** The great moment: the current runs in, the relays click, and a warm chord swells up. */
function live(chord: readonly string[], isLast: boolean): Piece {
  const at = PULSE_SECONDS;
  const [seconds, hold] = isLast ? [3.4, 1.1] : [2.3, 0.6];
  const swell = { at, seconds, attack: 0.28, hold };
  const notes = isLast ? [...chord, 'F#5'] : chord;
  const root = hzOf(chord[0]!);
  return {
    // Low chords are heard less well.
    gain: 2.2 * (hzOf('D3') / root) ** 0.57,
    layers: [
      ...inrush(-1, root),
      ...inrush(1, root),
      ...RELAYS.flatMap(relay),
      // The shock when both meet.
      tone('sine', [130, 65], 0.22, 0.2, { at }),
      ...notes.flatMap((note, i) => {
        const [hz, side] = [hzOf(note), i % 2 === 0 ? 1 : -1];
        return [
          tone('sawtooth', hz * 1.003, seconds, 0.085, { ...swell, pan: 0.45 * side, filter: { type: 'lowpass', hz: [3200, 1100] } }),
          tone('triangle', hz * 0.998, seconds, 0.09, { ...swell, pan: -0.3 * side }),
        ];
      }),
      tone('triangle', root / 2, seconds, 0.12, swell),
      ...(isLast ? [tone('sine', hzOf('D6'), seconds, 0.05, { ...swell, attack: 0.6 })] : []),
    ],
  };
}

const chord = (step: number) => live(LIVE_CHORDS[step - 1]!, step === LIVE_CHORDS.length);
export const LIVE = { live1: chord(1), live2: chord(2), live3: chord(3), live4: chord(4), live5: chord(5), live6: chord(6) };
