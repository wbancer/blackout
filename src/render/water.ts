import { Graphics, type FillGradient } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { SEWER_H } from '../sim/sewer/layout';
import { verticalFade } from './paint';
import { brokenLight, wave } from './waves';

const STEP = 24;
const BOTTOM = SEWER_H + 10;
/** Cold and dark: nobody would want to fall in. */
const EDGE = 0xcfeaff;
const EDGE_SHADE = 0x4f93d8;
const FAR_WATER = 0x1c3c78;
/** Nobody can tell more of them apart in the light on the water. */
const SHADES = 20;
let deep: FillGradient | undefined;

/** Light that falls on the water from `x1` to `x2`. */
export interface Reflected {
  x1: number;
  x2: number;
  color: number;
  strength: number;
}

/** Water of the flooded tier, drawn only as far as it is seen. */
export function createWater() {
  const view = new Graphics();
  const reflections = new Graphics();
  reflections.blendMode = 'add';
  return {
    view,
    /** To be put over the darkness. */
    reflections,
    update(cameraX: number, time: number, lights: readonly Reflected[]) {
      const from = Math.floor(cameraX / STEP) * STEP;
      const xs = Array.from({ length: WORLD_W / STEP + 2 }, (_, i) => from + i * STEP);
      const line = (y: (x: number) => number) => xs.flatMap((x) => [x, y(x)]);
      const back = (y: (x: number) => number) => [...xs].reverse().flatMap((x) => [x, y(x)]);
      const surface = (x: number) => wave(x, time);
      deep ??= verticalFade(0x1d4c9e, 1, 0x060a22, 1);
      view.clear();
      // A wave farther off, the water itself, and darker water moving below.
      view.poly([...line((x) => wave(x + 130, time * 0.8) - 5), xs.at(-1)!, BOTTOM, from, BOTTOM]).fill(FAR_WATER);
      view.poly([...line(surface), xs.at(-1)!, BOTTOM, from, BOTTOM]).fill(deep);
      for (const [dy, late, alpha] of [[17, 1.7, 0.35], [36, 3.1, 0.4]] as const) {
        view.poly([...line((x) => wave(x * 1.3, time - late) + dy + 4 * Math.sin(x * 0.006 + late)), xs.at(-1)!, BOTTOM, from, BOTTOM]).fill({ color: 0x050818, alpha });
      }
      // The edge gets thicker where the water rises.
      const crest = (x: number) => surface(x) + 3 + 2.4 * Math.sin(x * 0.031 - time * 1.5 + 2.6);
      view.poly([...line(surface), ...back((x) => crest(x) + 3.5)]).fill(EDGE_SHADE).poly([...line((x) => surface(x) - 1), ...back(crest)]).fill(EDGE);

      reflections.clear();
      // The night, everywhere but faint.
      for (const { x, y, w, strength } of brokenLight(cameraX - 900, cameraX + WORLD_W + 900, time * 0.7, { from: cameraX - 40, to: cameraX + WORLD_W + 40 })) {
        if (strength > 0.3) reflections.rect(x - w * 0.6, y, w * 1.2, 1.8);
      }
      reflections.fill({ color: 0x5f8fe0, alpha: 0.3 });
      for (const { x1, x2, color, strength } of lights) {
        // Those about as bright as each other in one go.
        const dashes = brokenLight(x1, x2, time).map((dash) => ({ ...dash, shade: Math.round(dash.strength * SHADES) / SHADES }));
        for (const shade of new Set(dashes.map((dash) => dash.shade))) {
          for (const { x, y, w } of dashes.filter((dash) => dash.shade === shade)) reflections.roundRect(x - w / 2, y, w, 3.2, 1.6);
          reflections.fill({ color, alpha: strength * shade });
        }
      }
    },
  };
}
