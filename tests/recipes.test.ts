import { describe, expect, it } from 'vitest';
import { secondsOfPiece, type Piece } from '../src/audio/piece';
import { PIECES, type PieceName } from '../src/audio/pieces';
import { LIVE_CHORDS, RELAYS } from '../src/audio/recipes-live';
import { lampLevel, PULSE_SECONDS } from '../src/render/going-live';
import { hzOf } from '../src/audio/notes';

const NAMES = Object.keys(PIECES) as PieceName[];
/** Above this, all is to be soft. */
const CEILING_HZ = 6000;
const numbers = (value: number | readonly number[] | undefined) => (value === undefined ? [] : [value].flat() as number[]);

describe.each(NAMES)('%s', (name) => {
  const piece: Piece = PIECES[name];

  it('begins and ends softly and is not shrill', () => {
    for (const { attack, seconds, hz, filter, at } of piece.layers) {
      expect(attack ?? 0.004).toBeGreaterThanOrEqual(0.002);
      if (seconds !== undefined) expect(seconds).toBeGreaterThan((attack ?? 0.004) + 0.005);
      expect(at ?? 0).toBeGreaterThanOrEqual(0);
      for (const f of [...numbers(hz), ...numbers(filter?.hz)]) {
        expect(f).toBeGreaterThan(15);
        expect(f).toBeLessThanOrEqual(CEILING_HZ);
      }
    }
  });

  it('has a sensible length', () => {
    expect(secondsOfPiece(piece)).toBeGreaterThan(0.01);
    if (piece.period === undefined) return;
    // What lasts fits into the period, or there would be a click each time it begins again.
    for (const { seconds, hz, wobble, at } of piece.layers) {
      if (seconds === undefined) {
        if (hz !== undefined) expect(Number(hz) * piece.period).toBeCloseTo(Math.round(Number(hz) * piece.period), 6);
        if (wobble) expect(wobble.hz * piece.period).toBeCloseTo(Math.round(wobble.hz * piece.period), 6);
      } else expect(at ?? 0).toBeLessThan(piece.period);
    }
  });
});

describe('a corridor that goes live', () => {
  it('has current that runs in from both sides until it meets in the middle', () => {
    const runs = PIECES.live1.layers.filter((l) => Array.isArray(l.pan));
    expect(runs.map((l) => Math.sign(numbers(l.pan)[0]!)).sort()).toEqual([-1, 1]);
    for (const { pan } of runs) expect(Math.abs(numbers(pan)[1]!)).toBeLessThan(0.2);
  });

  it('has relays that click when the lamps flicker', () => {
    expect(RELAYS.length).toBeGreaterThanOrEqual(4);
    for (const at of RELAYS) {
      expect(PIECES.live1.layers.some((l) => l.at === at)).toBe(true);
      expect(at).toBeGreaterThanOrEqual(PULSE_SECONDS);
      // The light changes much within the next moment.
      const changes = [0.02, 0.04, 0.06, 0.08, 0.1].map((later) => Math.abs(lampLevel(at + later) - lampLevel(at)));
      expect(Math.max(...changes)).toBeGreaterThan(0.3);
    }
  });

  it('has chords that rise step by step, the last one on the first note of the scale', () => {
    expect(LIVE_CHORDS).toHaveLength(6);
    const roots = LIVE_CHORDS.map((chord) => hzOf(chord[0]!));
    expect(roots).toEqual([...roots].sort((a, b) => a - b));
    expect(new Set(roots).size).toBe(6);
    expect(roots[5]! / roots[0]!).toBeCloseTo(2);
  });
});
