import { BlurFilter, ColorMatrixFilter, Container, Rectangle, RenderTexture, Sprite, Texture, type Renderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { BAR_H } from './bar';
import type { Quality } from './light-map';

const RESOLUTION = 0.25;
const BLUR = 14;

/**
 * Soft halos around all that shines: a small picture of only these things, blurred and added to the large one.
 * In low quality there are none. All that shines lies between `x1` and `x2`, and below `y1`.
 *
 * `dusk` is a light map, by a share of which everything below is to be darkened as well: a large picture less to be laid over the screen.
 */
export function createBloom(
  renderer: Renderer,
  quality: Quality,
  { x1 = 0, x2 = WORLD_W, y1 = BAR_H, dusk }: { x1?: number; x2?: number; y1?: number; dusk?: { map: Texture; share: number } } = {},
) {
  const texture = RenderTexture.create({ width: WORLD_W, height: WORLD_H, resolution: RESOLUTION });
  const shining = new Container();
  const screen = new Container();
  screen.addChild(shining);
  const blur = new BlurFilter({ strength: BLUR, quality: 2, resolution: RESOLUTION });
  screen.filters = [blur];
  screen.filterArea = new Rectangle(0, 0, WORLD_W, WORLD_H);
  const small = new Container();
  small.addChild(screen);
  if (dusk) small.addChild(createDusk(dusk.map, dusk.share));
  const part = new Texture({ source: texture.source, frame: new Rectangle(x1, y1, x2 - x1, WORLD_H - y1) });
  const halos = new Sprite(part);
  halos.position.set(x1, y1);
  halos.blendMode = dusk ? 'normal' : 'add';
  halos.visible = quality === 'high';
  return {
    /** What shines, in level coordinates. */
    shining,
    /** To be laid over everything, fixed on the screen. */
    halos,
    update(cameraX: number, cameraY: number) {
      if (quality === 'low') return;
      shining.position.set(-cameraX, -cameraY);
      renderer.render({ container: small, target: texture, clear: true, clearColor: [0, 0, 0, 0] });
    },
    destroy() {
      small.destroy({ children: true });
      blur.destroy();
      part.destroy();
      texture.destroy(true);
    },
  };
}

/** Black that is the more opaque, the darker the light map is there. */
function createDusk(map: Texture, share: number): Sprite {
  const dusk = new Sprite(map);
  const filter = new ColorMatrixFilter({ resolution: RESOLUTION });
  const [r, g, b] = [0.3, 0.45, 0.25].map((part) => -part * share) as [number, number, number];
  filter.matrix = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, r, g, b, 0, share];
  dusk.filters = [filter];
  dusk.blendMode = 'add';
  return dusk;
}
