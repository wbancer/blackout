import { Container, Graphics, type FillGradient } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { SEWER_H, SEWER_SLAB_H, TIER_H, TIERS, tierFloor, WATER_Y } from '../sim/sewer/layout';
import { verticalFade } from './paint';

const STEP = 32;
const GLINTS = 16;
/** Between two drops from the ceilings. */
const DRIP_W = 260;
const DRIP_FALL = 0.55;
let deep: FillGradient | undefined;

/** Height of the surface. */
export const wave = (x: number, time: number) => WATER_Y + 4 * Math.sin(x * 0.013 + time * 1.4) + 2.5 * Math.sin(x * 0.034 - time * 2.1);

/** Drops from the ceilings, each at a place and with a rhythm of its own. */
function drawDrips(g: Graphics, cameraX: number, time: number) {
  const first = Math.floor(cameraX / DRIP_W);
  for (let i = first; i <= first + WORLD_W / DRIP_W + 1; i++) {
    const tier = Math.abs(i * 7) % (TIERS + 1);
    const x = i * DRIP_W + 90 * Math.sin(i * 4.1);
    const top = tierFloor(tier) - TIER_H + SEWER_SLAB_H;
    const ground = tier === TIERS ? WATER_Y : tierFloor(tier);
    const t = ((time + i * 1.7) % (2.6 + (Math.abs(i) % 3))) / DRIP_FALL;
    if (t < 1) g.roundRect(x - 1.5, top + (ground - top) * t * t - 9, 3, 9, 1.5).fill({ color: 0xa9d2ff, alpha: 0.7 });
    else if (t < 1.6) g.ellipse(x, ground - 1, 24 * (t - 0.9), 5 * (t - 0.9)).stroke({ width: 2, color: 0xa9d2ff, alpha: 1.6 - t });
  }
}

/** Light that falls on the water from `x1` to `x2`. */
export interface Reflected {
  x1: number;
  x2: number;
  strength: number;
}

const SPARKLE_W = 13;
const WARM = 0xffb04a;

/** Sparkles all over the lit water, fewer and weaker the deeper. Each keeps its place in the sewer, and twinkles. */
function drawReflection(g: Graphics, { x1, x2, strength }: Reflected, time: number) {
  const middle = (x1 + x2) / 2;
  for (let i = Math.ceil(x1 / SPARKLE_W); i <= x2 / SPARKLE_W; i++) {
    const x = i * SPARKLE_W;
    const depth = (i * 0.618) % 1;
    const twinkle = 0.5 + 0.5 * Math.sin(time * (2.2 + depth) + i * 2.4);
    const towardsEdge = Math.abs(x - middle) / (x2 - middle);
    const alpha = strength * (1 - towardsEdge ** 2) * (1 - 0.55 * depth) * (0.35 + 0.65 * twinkle);
    g.ellipse(x, wave(x, time) + 7 + 46 * depth, 9 + 11 * twinkle, 2.4 - depth).fill({ color: WARM, alpha });
  }
}

/** Water of the flooded tier and what drips into it, drawn only as far as it is seen. */
export function createWater() {
  const view = new Graphics();
  const glints = new Graphics();
  const reflections = new Graphics();
  reflections.blendMode = 'add';
  /** Reflections and drops, to be put over the darkness. */
  const bright = new Container();
  bright.addChild(glints, reflections);
  return {
    view,
    bright,
    update(cameraX: number, time: number, lights: readonly Reflected[]) {
      const from = Math.floor(cameraX / STEP) * STEP;
      const xs = Array.from({ length: WORLD_W / STEP + 2 }, (_, i) => from + i * STEP);
      const surface = (dy: number, late: number) => xs.flatMap((x) => [x, wave(x, time - late) + dy]);
      deep ??= verticalFade(0x3f86ff, 1, 0x15388c, 1);
      view.clear();
      view.poly([...surface(0, 0), xs.at(-1)!, SEWER_H + 10, from, SEWER_H + 10]).fill(deep);
      view.poly([...surface(20, 1.7), xs.at(-1)!, SEWER_H + 10, from, SEWER_H + 10]).fill({ color: 0x0d2460, alpha: 0.45 });
      view.poly(surface(0, 0), false).stroke({ width: 4, color: 0x9fd0ff });

      glints.clear();
      const gap = WORLD_W / GLINTS;
      const first = Math.floor(cameraX / gap);
      for (let i = first; i <= first + GLINTS; i++) {
        // Each at a place of its own, now longer and now shorter.
        const x = i * gap + 50 * Math.sin(i * 7.3);
        const y = wave(x, time) + 14 + 40 * ((i * 0.618) % 1);
        const w = 22 + 16 * Math.sin(time * 1.7 + i * 2.4);
        glints.moveTo(x - w, y).lineTo(x + w, y);
      }
      glints.stroke({ width: 3, color: 0x8fc0ff, alpha: 0.35, cap: 'round' });
      reflections.clear();
      for (const light of lights) drawReflection(reflections, light, time);
      drawDrips(glints, cameraX, time);
    },
  };
}
