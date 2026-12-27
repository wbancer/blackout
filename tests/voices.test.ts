import { describe, expect, it } from 'vitest';
import { createVoices, MOST_VOICES } from '../src/audio/voices';

describe('the voices', () => {
  it('do not say the same twice within 40 ms', () => {
    const voices = createVoices();
    const ask = (sound: string, now: number) => voices.ask({ sound, loudness: 1, seconds: 0.1 }, now, 0) !== null;
    expect(ask('step', 1)).toBe(true);
    expect(ask('step', 1.03)).toBe(false);
    expect(ask('coil', 1.03)).toBe(true);
    expect(ask('step', 1.041)).toBe(true);
  });

  it('are never more than 24, and the quietest makes room', () => {
    const voices = createVoices();
    const stopped: number[] = [];
    const ask = (i: number, loudness: number, lasting = 4) => {
      const place = voices.ask({ sound: `s${i}`, loudness, seconds: 5 }, 0.1 * i, lasting);
      place?.({ stop: () => stopped.push(i) });
      return place !== null;
    };
    for (let i = 0; i < MOST_VOICES - 4; i++) expect(ask(i, 0.5 + i / 100)).toBe(true);
    expect(stopped).toEqual([]);
    expect(ask(30, 1)).toBe(true);
    expect(stopped).toEqual([0]);
    // Quieter than all others.
    expect(ask(31, 0.1)).toBe(false);
    expect(stopped).toEqual([0]);
  });

  it('are free again when a sound has ended', () => {
    const voices = createVoices();
    for (let i = 0; i < MOST_VOICES; i++) voices.ask({ sound: `s${i}`, loudness: 1, seconds: 0.5 }, 0, 0)?.({ stop: () => expect.unreachable() });
    expect(voices.ask({ sound: 'quiet', loudness: 0.1, seconds: 0.5 }, 0.4, 0)).toBeNull();
    expect(voices.ask({ sound: 'quiet', loudness: 0.1, seconds: 0.5 }, 0.6, 0)).not.toBeNull();
  });
});
