import { WORLD_H, WORLD_W } from '../sim/constants';
import type { Quality } from './light-map';

export interface Fit {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Largest centred placement of the world in a screen of the given size. */
export function fitWorld(screenW: number, screenH: number): Fit {
  const scale = Math.min(screenW / WORLD_W, screenH / WORLD_H);
  return {
    scale,
    offsetX: (screenW - WORLD_W * scale) / 2,
    offsetY: (screenH - WORLD_H * scale) / 2,
  };
}

/** On Low, the canvas is at most so many pixels wide, and the browser enlarges it. */
const LOW_W = 1920;

/** Pixels of the canvas per pixel of the page, on a screen with the given pixel ratio. `width`: of the canvas on the page. */
export const resolutionFor = (quality: Quality, width: number, pixelRatio: number): number =>
  quality === 'low' ? Math.min(pixelRatio, LOW_W / width) : pixelRatio;
