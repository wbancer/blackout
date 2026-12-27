// What is left of the lights of the city so many seconds after the game is over.

/** For a moment nothing happens; then window after window goes dark. */
export const LIGHTS_OUT_FROM = 0.4;
export const LIGHTS_OUT_SECONDS = 6;
/** At last the letters of the sign go out, one by one. */
const LETTER_SECONDS = 0.22;
const LETTERS_FROM = LIGHTS_OUT_SECONDS + 0.3;
export const LETTERS_OUT_SECONDS = LETTERS_FROM + 8 * LETTER_SECONDS;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How many of the windows still have light. */
export const lightsLeft = (windows: number, seconds: number): number =>
  Math.ceil(windows * (1 - clamp((seconds - LIGHTS_OUT_FROM) / (LIGHTS_OUT_SECONDS - LIGHTS_OUT_FROM))));

export const lettersLeft = (letters: number, seconds: number): number =>
  Math.ceil(letters * (1 - clamp((seconds - LETTERS_FROM) / (LETTERS_OUT_SECONDS - LETTERS_FROM))));
