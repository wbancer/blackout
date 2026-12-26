import type { Graphics } from 'pixi.js';
import { corridorFloor } from '../../sim/house/layout';
import { WEB_HALF_W, type Web } from '../../sim/house/web';
import type { Player } from '../../sim/player';

const SILK = 0xf2f5ff;
const HEIGHT = 30;
const SPOKES = 7;
/** Every so often, for so long, a drop on it catches the light. */
const GLINT_EVERY = 2.6;
const GLINT_SECONDS = 0.45;

/** Hard to see until somebody is caught: then its strands stretch up to him. */
export function drawWeb(g: Graphics, web: Readonly<Web>, held: Readonly<Player> | null, time: number): void {
  const { x } = web;
  const floor = corridorFloor(web.corridor);
  const spokes = Array.from({ length: SPOKES }, (_, i) => {
    const angle = Math.PI * (1 - (i + 0.5) / SPOKES);
    return [WEB_HALF_W * 1.15 * Math.cos(angle), -HEIGHT * Math.sin(angle)] as const;
  });
  for (const [dx, dy] of spokes) g.moveTo(x, floor).lineTo(x + dx, floor + dy);
  for (const r of [0.4, 0.7, 0.95]) {
    spokes.forEach(([dx, dy], i) => {
      const at = [x + dx * r, floor + dy * r] as const;
      if (i === 0) g.moveTo(...at);
      else g.quadraticCurveTo(x + ((spokes[i - 1]![0] + dx) / 2) * r * 0.86, floor + ((spokes[i - 1]![1] + dy) / 2) * r * 0.86, ...at);
    });
  }
  g.stroke({ width: 1.5, color: SILK, alpha: held ? 0.6 : 0.17 });

  if (held) {
    // Fewer with every pull.
    const strands = 8 - 2 * web.pulls;
    for (let i = 0; i < strands; i++) {
      const from = x - 40 + (80 * (i + 0.5)) / strands;
      const hit = floor - 14 - ((i * 37) % 48);
      g.moveTo(from, floor).quadraticCurveTo((from + held.x) / 2, floor - 4, held.x + (i % 2 ? 9 : -9), hit);
      g.moveTo(held.x - 14, hit + 5).quadraticCurveTo(held.x, hit + 9, held.x + 14, hit - 3);
    }
    g.stroke({ width: 2, color: SILK, alpha: 0.85, cap: 'round' });
    return;
  }
  // Each web at its own time, and each time at another spoke.
  const clock = time / GLINT_EVERY + x * 0.37;
  const age = (clock % 1) * GLINT_EVERY;
  if (age > GLINT_SECONDS) return;
  const [dx, dy] = spokes[Math.floor(clock) % SPOKES]!;
  const size = Math.sin((Math.PI * age) / GLINT_SECONDS);
  g.star(x + dx * 0.7, floor + dy * 0.7, 4, 9 * size, 2 * size).fill({ color: 0xffffff, alpha: 0.9 });
}
