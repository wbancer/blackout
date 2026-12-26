import { WORLD_H, WORLD_W } from '../sim/constants';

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
