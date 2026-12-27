import { Container, Graphics, GraphicsContext } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import type { Light } from '../sim/sewer/lamp';
import { SEWER_SLAB_H, TIER_H, tierFloor, TIERS, WATER_Y } from '../sim/sewer/layout';
import { drawGlow } from './paint';
import { dustIn } from './sewer-lights';
import { wave } from './waves';

// The damp air of the sewer: drops, mist, and dust in the light. All of it far smaller or fainter than anything that matters.

/** Between two places from which drops fall. */
const DRIP_W = 310;
const DRIP_FALL = 0.55;
const DROP = 0xa9d2ff;
/** Between two banks of mist, and how fast they drift. */
const MIST_W = 420;
const MIST_SPEED = 9;
const MIST = 0x9db4e6;
const BANKS = Math.ceil(WORLD_W / MIST_W) + 3;

let bank: GraphicsContext | undefined;

/** Drops from the ceilings, each at a place and with a rhythm of its own. */
function drawDrips(g: Graphics, cameraX: number, time: number) {
  const first = Math.floor(cameraX / DRIP_W);
  for (let i = first; i <= first + WORLD_W / DRIP_W + 1; i++) {
    const tier = Math.abs(i * 7) % (TIERS + 1);
    const x = i * DRIP_W + 110 * Math.sin(i * 4.1);
    const top = tierFloor(tier) - TIER_H + SEWER_SLAB_H;
    const ground = tier === TIERS ? wave(x, time) : tierFloor(tier);
    const t = ((time + i * 1.7) % (2.8 + (Math.abs(i) % 4))) / DRIP_FALL;
    if (t < 1) g.roundRect(x - 1.2, top + (ground - top) * t * t - 9, 2.4, 9, 1.2).fill({ color: DROP, alpha: 0.6 });
    else if (t < 1.6) {
      const spread = t - 0.9;
      g.ellipse(x, ground - 1, 24 * spread, 5 * spread).stroke({ width: 1.8, color: DROP, alpha: 0.8 * (1.6 - t) });
      for (const side of [-1, 1]) g.circle(x + side * 16 * spread, ground - 22 * spread * (1.7 - t) - 2, 1.3).fill({ color: DROP, alpha: 1.6 - t });
    }
  }
}

export function createAir() {
  const view = new Container();
  const small = new Graphics();
  if (!bank) {
    const g = new Graphics();
    drawGlow(g, 0, 0, 100, MIST);
    bank = g.context;
  }
  const mist = Array.from({ length: BANKS }, () => {
    const g = new Graphics(bank);
    g.alpha = 0.3;
    return g;
  });
  view.addChild(...mist, small);
  return {
    view,
    update(cameraX: number, time: number, light: Light | null) {
      const drift = time * MIST_SPEED;
      const first = Math.floor((cameraX - drift) / MIST_W) - 1;
      mist.forEach((g, k) => {
        const i = first + k;
        g.position.set(i * MIST_W + drift + 90 * Math.sin(i * 2.7), WATER_Y - 6 + 7 * Math.sin(time * 0.4 + i));
        g.scale.set(2.6 + 0.7 * Math.sin(i * 1.9), 0.36 + 0.08 * Math.sin(time * 0.3 + i * 1.3));
      });
      small.clear();
      drawDrips(small, cameraX, time);
      if (light) for (const { x, y, r, alpha } of dustIn(light, time)) small.circle(x, y, r).fill({ color: 0xffe7bd, alpha });
    },
  };
}
