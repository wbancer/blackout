import { BlurFilter, Container, FillGradient, Graphics, RenderTexture, Sprite, type Renderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { LAMP_REACH, lightOutline, type Light } from '../sim/sewer/lamp';
import { HATCH_Y, SEWER_H, SEWER_SLAB_H, STREET_Y, tierFloor, type SewerLayout } from '../sim/sewer/layout';
import { drawGlow } from './paint';

/** Everything below the street is multiplied by this where no light falls: dim, but legible. */
const DIM = 0x6b7299;
const LAMP = 0xffd595;
/** The light map is coarse, which costs little and softens all edges. */
const RESOLUTION = 0.25;
/** Cones inside each other, each a share of the whole angle: together they fade out towards the edge. */
const LAYERS = [1, 0.92, 0.84, 0.76, 0.66, 0.54, 0.4];
const BLUR = 6;
const PLAYER_GLOW = 150;
const LANTERN_GLOW = 210;

/** Light that gets weaker with the distance from the lamp, at the origin. */
const fadingLight = (alphas: [number, number, number]) =>
  new FillGradient({
    type: 'radial',
    textureSpace: 'global',
    center: { x: 0, y: 0 },
    innerRadius: 0,
    outerCenter: { x: 0, y: 0 },
    outerRadius: LAMP_REACH,
    colorStops: alphas.map((a, i) => ({ offset: [0, 0.65, 1][i]!, color: `rgba(255, 213, 149, ${a})` })),
  });

let inMap: FillGradient | undefined;
let inAir: FillGradient | undefined;

function drawCone(g: Graphics, light: Light, fill: FillGradient) {
  g.position.set(light.x, light.y);
  // A shorter cone still fades out towards its end.
  const scale = light.range / LAMP_REACH;
  g.scale.set(scale);
  for (const share of LAYERS) {
    g.poly(lightOutline(light, share).map((p) => ({ x: (p.x - light.x) / scale, y: (p.y - light.y) / scale }))).fill(fill);
  }
}

/**
 * Darkness over everything in the sewer drawn before it, with the light of the headlamp taken out.
 * The light is drawn into a small texture, which the picture is then multiplied by.
 */
export function createDarkness(renderer: Renderer, { width, houses, goal }: SewerLayout) {
  const texture = RenderTexture.create({ width: WORLD_W, height: WORLD_H, resolution: RESOLUTION });
  const dark = new Sprite(texture);
  dark.blendMode = 'multiply';
  /** The beam as it is seen in the damp air. */
  const beam = new Graphics();
  beam.blendMode = 'add';
  beam.filters = [new BlurFilter({ strength: BLUR, quality: 2, resolution: 0.5 })];

  const map = new Container();
  const dim = new Graphics().rect(-200, STREET_Y + SEWER_SLAB_H / 2, width + 400, SEWER_H).fill(DIM);
  // What gets in from the street, and from the open hatch.
  const hatch = new Graphics();
  for (const { x } of houses) drawGlow(hatch, x + 14, STREET_Y + 50, 125, 0xc9d6ff);
  const goalX = goal.x;
  drawGlow(hatch, goalX, HATCH_Y - 40, 230, LAMP);
  for (const w of [150, 110, 70]) {
    hatch.poly([goalX - 32, STREET_Y, goalX + 32, STREET_Y, goalX + w, tierFloor(0) + 8, goalX - w, tierFloor(0) + 8]).fill({ color: LAMP, alpha: 0.24 });
  }
  hatch.blendMode = 'add';
  const lamp = new Graphics();
  lamp.blendMode = 'add';
  lamp.filters = [new BlurFilter({ strength: BLUR, quality: 2, resolution: RESOLUTION })];
  const glow = new Graphics();
  for (const radius of [PLAYER_GLOW, PLAYER_GLOW / 2]) drawGlow(glow, 0, 0, radius, LAMP);
  glow.blendMode = 'add';
  const lanternGlow = new Graphics();
  drawGlow(lanternGlow, 0, 0, LANTERN_GLOW, LAMP);
  lanternGlow.blendMode = 'add';
  map.addChild(dim, hatch, lamp, glow, lanternGlow);

  return {
    /** Lies fixed on the screen, over the level. */
    dark,
    /** In level coordinates, over the darkness. */
    beam,
    /** `lantern`: the one on the raft. */
    update(cameraX: number, cameraY: number, light: Light | null, lantern: { x: number; y: number } | null) {
      lamp.clear();
      beam.clear();
      glow.visible = light !== null;
      if (light) {
        inMap ??= fadingLight([0.4, 0.24, 0.07]);
        inAir ??= fadingLight([0.09, 0.04, 0.005]);
        drawCone(lamp, light, inMap);
        drawCone(beam, light, inAir);
        glow.position.set(light.x - light.facing * 12, light.y + 26);
      }
      lanternGlow.visible = lantern !== null;
      if (lantern) lanternGlow.position.copyFrom(lantern);
      map.position.set(-cameraX, -cameraY);
      renderer.render({ container: map, target: texture, clear: true, clearColor: 0xffffff });
    },
    destroy() {
      map.destroy({ children: true });
      texture.destroy(true);
    },
  };
}
