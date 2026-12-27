/** One value, or one that changes to another over the time of a layer. */
export type Glide = number | readonly [from: number, to: number];

/** One simple tone or noise. All that is heard is made of these. Times are in seconds. */
export interface Layer {
  wave: OscillatorType | 'noise';
  /** Of a tone. */
  hz?: Glide;
  /** When it begins. */
  at?: number;
  /** Until it has died away. Without, it lasts as long as the piece, which then has to have a period. */
  seconds?: number;
  attack?: number;
  /** At full strength, after the attack. */
  hold?: number;
  gain: number;
  filter?: { type: 'lowpass' | 'bandpass' | 'highpass'; hz: Glide; q?: number };
  /** Left -1, right 1. */
  pan?: Glide;
  /** It gets louder and quieter so many times a second, by a part of its strength. */
  wobble?: { hz: number; depth: number };
}

/** Something to be heard, as plain data. */
export interface Piece {
  layers: readonly Layer[];
  /** Of all layers together. */
  gain: number;
  /** After so many seconds it begins again, without a gap and for as long as it is wanted. */
  period?: number;
  echo?: { seconds: number; feedback: number };
}

/** Unless told otherwise: soft enough not to click. */
export const ATTACK_SECONDS = 0.004;
/** After so many seconds, nothing is left of any echo or of anything that began before. */
export const LEAD_SECONDS = 3;

const ends = ({ at = 0, seconds = 0 }: Layer) => at + seconds;

/** How long it is heard, or how long until it begins again. */
export const secondsOfPiece = ({ layers, period, echo }: Piece): number =>
  period ?? Math.max(...layers.map(ends)) + (echo ? echo.seconds * Math.ceil(Math.log(0.003) / Math.log(echo.feedback)) : 0);

type More = Partial<Omit<Layer, 'wave' | 'gain' | 'filter'>>;

export const tone = (wave: OscillatorType, hz: Glide, seconds: number | undefined, gain: number, more: More & Pick<Layer, 'filter'> = {}): Layer => ({ wave, hz, seconds, gain, ...more });

/** Noise around a frequency; the greater `q`, the narrower. */
export const hiss = (hz: Glide, q: number, seconds: number | undefined, gain: number, more: More = {}): Layer => ({ wave: 'noise', seconds, gain, filter: { type: 'bandpass', hz, q }, ...more });

/** Dull noise below a frequency. */
export const rumble = (hz: Glide, seconds: number | undefined, gain: number, more: More = {}): Layer => ({ wave: 'noise', seconds, gain, filter: { type: 'lowpass', hz }, ...more });
