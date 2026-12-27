import { describe, expect, it } from 'vitest';
import { readAddress } from '../src/address';

describe('the address', () => {
  it('leads to the title if it names no place', () => {
    expect(readAddress('')).toEqual({ start: null, seed: null, quality: null });
    expect(readAddress('?seed=5&quality=low')).toEqual({ start: null, seed: 5, quality: 'low' });
  });

  it('leads straight to a house, a sewer or the ending, of which nothing is saved', () => {
    expect(readAddress('?house=2').start).toEqual({ index: 1, kind: 'house', isEnding: false, isSaved: false });
    expect(readAddress('?house=1').start).toEqual({ index: 0, kind: 'house', isEnding: false, isSaved: false });
    expect(readAddress('?sewer=4&seed=5').start).toEqual({ index: 2, kind: 'sewer', isEnding: false, isSaved: false });
    expect(readAddress('?ending').start).toEqual({ index: 0, kind: 'house', isEnding: true, isSaved: false });
  });

  it('knows no other quality', () => {
    expect(readAddress('?quality=high').quality).toBe('high');
    expect(readAddress('?quality=ultra').quality).toBeNull();
  });
});
