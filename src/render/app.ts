import { Application, Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { fitWorld } from './fit';

/** Creates the renderer and `world`, a container measured in world units and clipped to the letterbox. */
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
  const clip = new Graphics().rect(0, 0, WORLD_W, WORLD_H).fill(0xffffff);
  world.addChild(clip);
  world.mask = clip;
  app.stage.addChild(world);

  const layout = () => {
    // The pixel ratio changes with browser zoom or when moving to another monitor.
    app.renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
    const { scale, offsetX, offsetY } = fitWorld(window.innerWidth, window.innerHeight);
    world.scale.set(scale);
    world.position.set(offsetX, offsetY);
  };
  layout();
  window.addEventListener('resize', layout);

  return { app, world };
}
