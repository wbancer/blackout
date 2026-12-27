import { Application, Container } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { fitWorld } from './fit';

/** Creates the renderer and `world`, a container measured in world units, which fills the canvas. */
export async function createApp(): Promise<{ app: Application; world: Container }> {
  const app = new Application();
  await app.init({
    preference: 'webgl',
    background: 0x000000,
    antialias: true,
    autoDensity: true,
    width: window.innerWidth,
    height: window.innerHeight,
    resolution: window.devicePixelRatio,
  });
  document.body.append(app.canvas);

  const world = new Container();
  app.stage.addChild(world);

  const layout = () => {
    // The pixel ratio changes with browser zoom or when moving to another monitor.
    // The canvas is as large as the letterbox lets the world be: so nothing needs to be cut off, or drawn for nothing.
    const { scale, offsetX, offsetY } = fitWorld(window.innerWidth, window.innerHeight);
    app.renderer.resize(Math.round(WORLD_W * scale), Math.round(WORLD_H * scale), window.devicePixelRatio);
    app.canvas.style.translate = `${offsetX}px ${offsetY}px`;
    world.scale.set(scale);
  };
  layout();
  window.addEventListener('resize', layout);

  return { app, world };
}
