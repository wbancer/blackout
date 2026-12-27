import { describe, expect, it } from 'vitest';
import { createPictures } from '../src/render/actors/pictures';
import { inView } from '../src/render/camera';
import { createMotion } from '../src/render/motion';
import { WORLD_H, WORLD_W } from '../src/sim/constants';

describe('what is in view', () => {
  const camera = { x: 1000, y: 200 };
  it('is what stands on the screen, or reaches into it', () => {
    expect(inView(camera, { x: 1500, y: 700 }, 0)).toBe(true);
    for (const at of [{ x: 940, y: 700 }, { x: 1060 + WORLD_W, y: 700 }, { x: 1500, y: 140 }, { x: 1500, y: 260 + WORLD_H }]) {
      expect(inView(camera, at, 50)).toBe(false);
      expect(inView(camera, at, 70)).toBe(true);
    }
  });
});

describe('the pictures of things', () => {
  it('are drawn only while they are seen, and gone with the thing', () => {
    const drawn: string[] = [];
    const pictures = createPictures<{ x: number; y: number; name: string }>((_, { name }) => void drawn.push(name));
    const [near, far] = [{ x: 10, y: 0, name: 'near' }, { x: 9000, y: 0, name: 'far' }];
    const show = (things: (typeof near)[]) => {
      drawn.length = 0;
      pictures.update(things, createMotion(), 0, 0, ({ x }) => x < 100);
      return pictures.view.children.map((g) => g.visible);
    };
    expect(show([far, near])).toEqual([false, true]);
    expect(drawn).toEqual(['near']);
    far.x = 20;
    // The order stays that of the list, whoever is seen first.
    expect(show([far, near])).toEqual([true, true]);
    expect(drawn).toEqual(['far', 'near']);
    far.x = 9000;
    expect(show([far, near])).toEqual([false, true]);
    expect(show([near])).toEqual([true]);
  });
});
