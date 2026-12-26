import { describe, expect, it } from 'vitest';
import { fitWorld } from '../src/render/fit';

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
