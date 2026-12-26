import { Container, Graphics } from 'pixi.js';
import type { Motion } from '../motion';

/** One picture per thing, for as long as the thing is in the list. */
export function createPictures<T extends { x: number; y: number; phase: number }>(
  draw: (g: Graphics, thing: Readonly<T>, time: number) => void,
) {
  const view = new Container();
  const pictures = new Map<T, Graphics>();
  return {
    view,
    update(things: readonly T[], motion: Motion, alpha: number, time: number) {
      for (const [thing, g] of pictures) {
        if (things.includes(thing)) continue;
        g.destroy();
        pictures.delete(thing);
      }
      for (const thing of things) {
        let g = pictures.get(thing);
        if (!g) {
          g = view.addChild(new Graphics());
          pictures.set(thing, g);
        }
        draw(g, motion.at(thing, alpha), time);
      }
    },
  };
}
