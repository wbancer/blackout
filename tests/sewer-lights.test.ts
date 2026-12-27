import { describe, expect, it } from 'vitest';
import { dustIn, sewerGlows } from '../src/render/sewer-lights';
import { FULL_CHARGE } from '../src/sim/battery';
import { createPlayer } from '../src/sim/player';
import { createBulb } from '../src/sim/sewer/bulb';
import { createCreature } from '../src/sim/sewer/creature';
import { createCrocodile } from '../src/sim/sewer/crocodile';
import { isLit, lampLight } from '../src/sim/sewer/lamp';
import { tierFloor } from '../src/sim/sewer/layout';
import { smallSewer } from './sewer';

const layout = smallSewer();
const lightAt = (x: number) => lampLight({ ...createPlayer(x, tierFloor(0)), mode: 'ground' }, layout, FULL_CHARGE)!;

describe('the dust in the light', () => {
  const TIMES = Array.from({ length: 20 }, (_, i) => i * 0.31);

  it('is only seen where the light is', () => {
    for (const time of TIMES) {
      const light = lightAt(400);
      const motes = dustIn(light, time);
      expect(motes.length).toBeGreaterThan(4);
      for (const mote of motes) {
        expect(isLit(light, mote)).toBe(true);
        expect(mote.r).toBeLessThan(2.5);
      }
    }
  });

  it('floats where it is, and does not go along with him', () => {
    const [a, b] = [dustIn(lightAt(300), 2), dustIn(lightAt(330), 2)];
    const shared = a.filter((m) => b.some((n) => n.x === m.x && n.y === m.y));
    expect(shared.length).toBeGreaterThan(a.length / 2);
  });
});

describe('what shines in a sewer', () => {
  const nothing = { crocodiles: [], creatures: [], bulbs: [] };

  it('is nothing, if there is nothing', () => {
    expect(sewerGlows(nothing, null, null)).toEqual([]);
  });

  it('is the lamp, the lantern, bulbs, and the eyes of all that bites', () => {
    const croc = createCrocodile(900, 1, -1, [0, 2000], 5);
    const glows = sewerGlows(
      { crocodiles: [croc], creatures: [createCreature(500, tierFloor(0))], bulbs: [createBulb(700, tierFloor(2))] },
      lightAt(400),
      { x: 1500, y: 1040 },
    );
    expect(glows.map((g) => g.kind)).toEqual(['eyes', 'eyes', 'bulb', 'lamp', 'lantern']);
    const [eyes] = glows;
    // Behind its jaws and above the floor.
    expect(eyes!.x).toBeGreaterThan(900);
    expect(eyes!.y).toBeLessThan(tierFloor(1) - 30);
  });
});
