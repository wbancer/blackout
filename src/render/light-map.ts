import { Container, Rectangle, RenderTexture, Sprite, Texture, type Renderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { BAR_H } from './bar';

/** 'low' does without the halos and halves the light map, for weak graphics cards. */
export type Quality = 'high' | 'low';

/** Texels per unit: coarse, which costs little and softens all edges. */
const RESOLUTION = { high: 0.25, low: 0.125 };

/**
 * All light of a scene, drawn into a small texture. The picture is then multiplied by it: black hides, white shows
 * everything in full colour. Where nothing is drawn, it is white.
 */
export function createLightMap(renderer: Renderer, quality: Quality) {
  const resolution = RESOLUTION[quality];
  const texture = RenderTexture.create({ width: WORLD_W, height: WORLD_H, resolution });
  const lights = new Container();
  const parts: Texture[] = [];
  return {
    /** The small picture itself. */
    texture,
    resolution,
    /** Night first, and then all lights, in level coordinates. */
    lights,
    /** To be laid over what is to be lit, fixed on the screen, below the status bar; from `x1` to `x2` if the rest needs no light. */
    createCover(x1 = 0, x2 = WORLD_W): Sprite {
      const part = new Texture({ source: texture.source, frame: new Rectangle(x1, BAR_H, x2 - x1, WORLD_H - BAR_H) });
      parts.push(part);
      const cover = new Sprite(part);
      cover.position.set(x1, BAR_H);
      cover.blendMode = 'multiply';
      return cover;
    },
    update(cameraX: number, cameraY: number) {
      lights.position.set(-cameraX, -cameraY);
      renderer.render({ container: lights, target: texture, clear: true, clearColor: 0xffffff });
    },
    destroy() {
      lights.destroy({ children: true });
      for (const part of parts) part.destroy();
      texture.destroy(true);
    },
  };
}
