import { Container, type Graphics } from 'pixi.js';
import type { Motion } from '../motion';
import { createMoving } from '../paint';

/** One picture per thing, for as long as the thing is in the list. It is drawn only while it is seen: that takes most of the time of a frame. */
export function createPictures<T extends { x: number; y: number }>(
  draw: (g: Graphics, thing: Readonly<T>, time: number) => void,
) {
  const view = new Container();
  const pictures = new Map<T, Graphics>();
  return {
    view,
    update(things: readonly T[], motion: Motion, alpha: number, time: number, isSeen: (thing: Readonly<T>) => boolean) {
      for (const [thing, g] of pictures) {
        if (things.includes(thing)) continue;
        g.destroy();
        pictures.delete(thing);
      }
      for (const thing of things) {
        let g = pictures.get(thing);
        if (!g) {
          g = view.addChild(createMoving());
          pictures.set(thing, g);
        }
        const shown = motion.at(thing, alpha);
        g.visible = isSeen(shown);
        if (g.visible) draw(g, shown, time);
      }
    },
  };
}
