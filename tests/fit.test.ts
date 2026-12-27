import { describe, expect, it } from 'vitest';
import { fitWorld, resolutionFor } from '../src/render/fit';

describe('fitWorld', () => {
  it.each([
    ['FullHD', 1920, 1080, { scale: 1, offsetX: 0, offsetY: 0 }],
    ['4K', 3840, 2160, { scale: 2, offsetX: 0, offsetY: 0 }],
    ['ultrawide: bars left and right', 2560, 1080, { scale: 1, offsetX: 320, offsetY: 0 }],
    ['16:10: bars top and bottom', 1920, 1200, { scale: 1, offsetX: 0, offsetY: 60 }],
    ['smaller than the world', 960, 1080, { scale: 0.5, offsetX: 0, offsetY: 270 }],
  ])('%s', (_name, width, height, expected) => {
    expect(fitWorld(width, height)).toEqual(expected);
  });
});

describe('the pixels of the canvas per pixel of the page', () => {
  it('are those of the screen on High', () => {
    expect(resolutionFor('high', 3840, 1)).toBe(1);
    expect(resolutionFor('high', 1920, 2)).toBe(2);
  });

  it('are on Low no more than those of a canvas 1920 wide', () => {
    expect(resolutionFor('low', 3840, 1)).toBe(0.5);
    expect(resolutionFor('low', 1920, 2)).toBe(1);
    expect(resolutionFor('low', 2560, 1.5) * 2560).toBeCloseTo(1920);
  });

  it('are on Low those of the screen, too, if that is small', () => {
    expect(resolutionFor('low', 1920, 1)).toBe(1);
    expect(resolutionFor('low', 1280, 1)).toBe(1);
    expect(resolutionFor('low', 960, 1.5)).toBe(1.5);
  });
});
