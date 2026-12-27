import { BlurFilter, FillGradient, Graphics, type Renderer } from 'pixi.js';
import type { Bulb } from '../sim/sewer/bulb';
import { LAMP_REACH, lightOutline, type Light } from '../sim/sewer/lamp';
import { HATCH_Y, SEWER_H, SEWER_SLAB_H, STREET_Y, tierFloor, type SewerLayout } from '../sim/sewer/layout';
import { createBloom } from './bloom';
import { createLightMap, type Quality } from './light-map';
import { AMBER, drawGlow, LIVE_GREEN } from './paint';
import type { SewerGlow } from './sewer-lights';

/** What everything below the street is multiplied by where no light falls: dim and bluish, but legible. */
const NIGHT = 0x626d9c;
/** What moves, the ladders and the edges of the floors lie under a part of the night only: see the houses. */
const ACTORS_NIGHT = 0.5;
const LAMP = 0xffd595;
/** Cones inside each other, each a share of the whole angle: together they fade out towards the edge. */
const LAYERS = [1, 0.93, 0.85, 0.76, 0.66, 0.54, 0.4, 0.24];
const BLUR = 6;
const PLAYER_GLOW = 160;
const LANTERN_GLOW = 230;
const BULB_GLOW = 190;

/** Light that gets weaker with the distance from the lamp, at the origin. */
export const fadingLight = (color: string, alphas: [number, number, number, number]) =>
  new FillGradient({
    type: 'radial',
    textureSpace: 'global',
    center: { x: 0, y: 0 },
    innerRadius: 0,
    outerCenter: { x: 0, y: 0 },
    outerRadius: LAMP_REACH,
    colorStops: alphas.map((a, i) => ({ offset: [0, 0.18, 0.65, 1][i]!, color: `rgba(${color}, ${a})` })),
  });

let inMap: FillGradient | undefined;
let inAir: FillGradient | undefined;

/** The cone of the headlamp. Its fill comes from `fadingLight`. */
export function drawCone(g: Graphics, light: Light, fill: FillGradient) {
  g.clear();
  g.position.set(light.x, light.y);
  // A shorter cone still fades out towards its end.
  const scale = light.range / LAMP_REACH;
  g.scale.set(scale);
  for (const share of LAYERS) {
    g.poly(lightOutline(light, share).map((p) => ({ x: (p.x - light.x) / scale, y: (p.y - light.y) / scale }))).fill(fill);
  }
}

/** Size and colour of the halos. */
const HALOS: Record<SewerGlow['kind'], { radius: number; color: number; alpha: number }> = {
  eyes: { radius: 8, color: 0xffe14a, alpha: 0.8 },
  bulb: { radius: 24, color: AMBER, alpha: 0.9 },
  lamp: { radius: 11, color: 0xfff1c4, alpha: 1 },
  lantern: { radius: 13, color: 0xffc766, alpha: 1 },
};

/** Light and dark of a sewer, and the halos of what shines in it. */
export function createSewerLighting(renderer: Renderer, { width, houses, goal }: SewerLayout, quality: Quality) {
  const map = createLightMap(renderer, quality);
  const bloom = createBloom(renderer, quality, { dusk: { map: map.texture, share: ACTORS_NIGHT } });
  /** The beam as it is seen in the damp air. */
  const beam = new Graphics();
  beam.blendMode = 'add';
  beam.filters = [new BlurFilter({ strength: BLUR, quality: 2, resolution: 0.5 })];

  const night = new Graphics().rect(-200, STREET_Y + SEWER_SLAB_H / 2, width + 400, SEWER_H).fill(NIGHT);
  // What gets in from the street, and from the open hatch.
  const hatch = new Graphics();
  for (const { x } of houses) drawGlow(hatch, x + 14, STREET_Y + 50, 130, 0xb9c8ff);
  const goalX = goal.x;
  drawGlow(hatch, goalX, HATCH_Y - 40, 240, LAMP);
  for (const w of [150, 110, 70]) {
    hatch.poly([goalX - 32, STREET_Y, goalX + 32, STREET_Y, goalX + w, tierFloor(0) + 8, goalX - w, tierFloor(0) + 8]).fill({ color: LAMP, alpha: 0.24 });
  }
  drawGlow(hatch, goalX + 62, tierFloor(0) - 110, 120, LIVE_GREEN);
  const lamp = new Graphics();
  lamp.filters = [new BlurFilter({ strength: BLUR, quality: 2, resolution: map.resolution })];
  const glow = new Graphics();
  for (const radius of [PLAYER_GLOW, PLAYER_GLOW / 2]) drawGlow(glow, 0, 0, radius, LAMP);
  const lanternGlow = new Graphics();
  drawGlow(lanternGlow, 0, 0, LANTERN_GLOW, LAMP);
  const bulbGlow = new Graphics();
  for (const light of [hatch, lamp, glow, lanternGlow, bulbGlow]) light.blendMode = 'add';
  map.lights.addChild(night, hatch, lamp, glow, lanternGlow, bulbGlow);

  const small = new Graphics();
  bloom.shining.addChild(small);
  const near = map.createCover();
  near.alpha = ACTORS_NIGHT;
  near.visible = quality === 'low';

  return {
    /** Lies fixed on the screen, over the masonry. */
    far: map.createCover(),
    /** Over all that moves or can be stood on. In high quality the halos do the same. */
    near,
    /** In level coordinates, over both. */
    beam,
    /** Over everything. */
    halos: bloom.halos,
    /** Takes what gives a halo, in level coordinates. */
    shining: bloom.shining,
    /** `lantern`: the one on the raft. */
    update(camera: { x: number; y: number }, light: Light | null, lantern: { x: number; y: number } | null, bulbs: readonly Bulb[], glows: readonly SewerGlow[]) {
      lamp.visible = beam.visible = glow.visible = light !== null;
      if (light) {
        inMap ??= fadingLight('255, 213, 149', [0.62, 0.42, 0.24, 0]);
        inAir ??= fadingLight('255, 205, 130', [0.17, 0.062, 0.03, 0]);
        drawCone(lamp, light, inMap);
        drawCone(beam, light, inAir);
        glow.position.set(light.x - light.facing * 12, light.y + 26);
      }
      lanternGlow.visible = lantern !== null;
      if (lantern) lanternGlow.position.copyFrom(lantern);
      bulbGlow.clear();
      for (const { x, y } of bulbs) drawGlow(bulbGlow, x, y - 26, BULB_GLOW, LAMP);
      small.clear();
      for (const { kind, x, y } of glows) {
        const { radius, color, alpha } = HALOS[kind];
        small.circle(x, y, radius).fill({ color, alpha });
      }
      map.update(camera.x, camera.y);
      bloom.update(camera.x, camera.y);
    },
    destroy() {
      map.destroy();
      bloom.destroy();
    },
  };
}
