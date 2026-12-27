import { BlurFilter, Container, Rectangle, RenderTexture, Sprite, Texture, type Renderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { Quality } from './light-map';

const RESOLUTION = 0.25;
const BLUR = 14;

/**
 * Soft halos around all that shines: a small picture of only these things, blurred and added to the large one.
 * In low quality there are none. All that shines lies between `x1` and `x2`.
 */
export function createBloom(renderer: Renderer, quality: Quality, x1 = 0, x2 = WORLD_W) {
  const texture = RenderTexture.create({ width: WORLD_W, height: WORLD_H, resolution: RESOLUTION });
  const shining = new Container();
  const screen = new Container();
  screen.addChild(shining);
  const blur = new BlurFilter({ strength: BLUR, quality: 2, resolution: RESOLUTION });
  screen.filters = [blur];
  screen.filterArea = new Rectangle(0, 0, WORLD_W, WORLD_H);
  const part = new Texture({ source: texture.source, frame: new Rectangle(x1, 0, x2 - x1, WORLD_H) });
  const halos = new Sprite(part);
  halos.x = x1;
  halos.blendMode = 'add';
  halos.visible = quality === 'high';
  return {
    /** What shines, in level coordinates. */
    shining,
    /** To be laid over everything, fixed on the screen. */
    halos,
    update(cameraX: number, cameraY: number) {
      if (quality === 'low') return;
      shining.position.set(-cameraX, -cameraY);
      renderer.render({ container: screen, target: texture, clear: true, clearColor: 0x00000000 });
    },
    destroy() {
      screen.destroy({ children: true });
      blur.destroy();
      part.destroy();
      texture.destroy(true);
    },
  };
}
