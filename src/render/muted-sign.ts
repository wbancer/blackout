import { Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { ALARM, CREAM } from './paint';

/** In the lower right corner of the screen: a crossed out loudspeaker. */
export function createMutedSign(): Graphics {
  const g = new Graphics();
  g.roundRect(-26, -22, 52, 44, 10).fill({ color: 0x04060f, alpha: 0.7 });
  g.poly([-17, -6, -9, -6, 1, -14, 1, 14, -9, 6, -17, 6]).fill(CREAM);
  g.moveTo(7, -7).lineTo(19, 7).moveTo(19, -7).lineTo(7, 7).stroke({ width: 4, color: ALARM, cap: 'round' });
  g.position.set(WORLD_W - 40, WORLD_H - 36);
  return g;
}
