const SEMITONES: Record<string, number> = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };

/** Frequency of a note such as `Bb4`; A4 has 440 Hz. */
export function hzOf(note: string): number {
  const [, name, octave] = /^([A-G][#b]?)(\d)$/.exec(note)!;
  return 440 * 2 ** ((SEMITONES[name!]! - SEMITONES.A!) / 12 + Number(octave) - 4);
}

type Chord = readonly [root: string, third: string, fifth: string];
export const CHORDS = {
  Dm: ['D', 'F', 'A'],
  F: ['F', 'A', 'C'],
  Gm: ['G', 'Bb', 'D'],
  A: ['A', 'C#', 'E'],
  Bb: ['Bb', 'D', 'F'],
} satisfies Record<string, Chord>;
export type ChordName = keyof typeof CHORDS;

/** The tone with the given number of a chord, counted upwards from its lowest at or above `lowest`: after the three of it come the same an octave higher. */
function toneOf(chord: Chord, lowest: string, number: number): string {
  let octave = Number(lowest.at(-1));
  if (hzOf(`${chord[0]}${octave}`) < hzOf(lowest)) octave++;
  const above = (name: string) => (SEMITONES[name]! < SEMITONES[chord[0]]! ? 1 : 0);
  const name = chord[number % 3]!;
  return `${name}${octave + Math.floor(number / 3) + above(name)}`;
}

/** Bars in which a pattern of chord tones is repeated, all of equal length. A bar with two chords gives each of them half of it. */
export const patternOf = (bars: readonly (readonly ChordName[])[], lowest: string, pattern: readonly number[]): string[] =>
  bars.map((chords) =>
    pattern.map((number, i) => `${toneOf(CHORDS[chords[Math.floor((i * chords.length) / pattern.length)]!], lowest, number)}:${4 / pattern.length}`).join(' '),
  );

/** From D minor to D major: the third, the sixth and the seventh are half a tone higher. */
export const inMajor = (bars: readonly string[]): string[] =>
  bars.map((bar) => bar.replace(/([FC])(?=\d)/g, '$1#').replace(/Bb/g, 'B'));

export const octaveLower = (bars: readonly string[]): string[] => bars.map((bar) => bar.replace(/(\d):/g, (_, octave: string) => `${Number(octave) - 1}:`));
