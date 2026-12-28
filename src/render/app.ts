import { Application, Container, type WebGLRenderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { fitWorld, resolutionFor } from './fit';
import { uploadFresh } from './fresh-uploads';
import type { Quality } from './light-map';

/** Creates the renderer and `world`, a container measured in world units, which fills the canvas. `use` changes how many pixels it has. */
export async function createApp(quality: Quality): Promise<{ app: Application; world: Container; use(quality: Quality): void }> {
  const app = new Application();
  await app.init({
    preference: 'webgl',
    background: 0x000000,
    antialias: true,
    width: window.innerWidth,
    height: window.innerHeight,
    resolution: window.devicePixelRatio,
  });
  uploadFresh((app.renderer as WebGLRenderer).gl as WebGL2RenderingContext);
  document.body.append(app.canvas);

  const world = new Container();
  app.stage.addChild(world);

  const layout = () => {
    // The pixel ratio changes with browser zoom or when moving to another monitor.
    // The canvas is as large as the letterbox lets the world be: so nothing needs to be cut off, or drawn for nothing.
    const { scale, offsetX, offsetY } = fitWorld(window.innerWidth, window.innerHeight);
    const [width, height] = [Math.round(WORLD_W * scale), Math.round(WORLD_H * scale)];
    app.renderer.resize(width, height, resolutionFor(quality, width, window.devicePixelRatio));
    // Not left to Pixi, which only does so if the number of pixels changes.
    Object.assign(app.canvas.style, { width: `${width}px`, height: `${height}px`, translate: `${offsetX}px ${offsetY}px` });
    world.scale.set(scale);
  };
  layout();
  window.addEventListener('resize', layout);

  return {
    app,
    world,
    use(next) {
      if (next === quality) return;
      quality = next;
      layout();
    },
  };
}
