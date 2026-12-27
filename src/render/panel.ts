import { Container, Graphics } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { BAR_H } from './bar';
import { AMBER, shade, verticalFade } from './paint';

const ENAMEL = 0x2f3a52;
const SCREW = 0x8d97ab;
/** How far its lower edge shines down into the level. */
const GLOW_H = 16;
/** Where the recesses begin and end from top to bottom. */
const WELL = { y: 4, h: BAR_H - 13 };

/** The plate of the status bar: dark enamelled metal with a recess for each group of items, from x1 to x2, and screws between them. */
export function createPanel(wells: readonly (readonly [number, number])[]): Container {
  const view = new Container();
  const plate = new Graphics().rect(0, 0, WORLD_W, BAR_H).fill(verticalFade(shade(ENAMEL, 0.08), 1, shade(ENAMEL, -0.55), 1));
  plate.rect(0, 0, WORLD_W, 1.6).fill(shade(ENAMEL, 0.35));
  for (const [x1, x2] of wells) {
    plate.roundRect(x1, WELL.y, x2 - x1, WELL.h, 9).fill(verticalFade(0x0a0d15, 0.78, 0x0a0d15, 0.45));
    plate.roundRect(x1, WELL.y, x2 - x1, WELL.h, 9).stroke({ width: 1.6, color: 0x05070c, alpha: 0.9 });
    plate.rect(x1 + 9, WELL.y + WELL.h + 0.6, x2 - x1 - 18, 1.3).fill({ color: 0xffffff, alpha: 0.16 });
  }
  const between = wells.slice(1).map(([x1], i) => (wells[i]![1] + x1) / 2);
  [wells[0]![0] / 2, ...between, (wells.at(-1)![1] + WORLD_W) / 2].forEach((x, i) => {
    for (const y of [12, BAR_H - 17]) drawScrew(plate, x, y, i * 1.3 + y);
  });
  // Lit from inside.
  const edge = new Graphics().rect(0, BAR_H, WORLD_W, GLOW_H).fill(verticalFade(AMBER, 0.26, AMBER, 0));
  edge.rect(0, BAR_H - 4, WORLD_W, 4).fill(shade(AMBER, -0.35)).rect(0, BAR_H - 3, WORLD_W, 1.8).fill(shade(AMBER, 0.3));
  view.addChild(plate, edge);
  return view;
}

function drawScrew(g: Graphics, x: number, y: number, turn: number) {
  const [dx, dy] = [3 * Math.cos(turn), 3 * Math.sin(turn)];
  g.circle(x, y + 0.8, 4.4).fill(0x0a0d15).circle(x, y, 4).fill(SCREW).circle(x - 0.8, y - 0.9, 2.4).fill(shade(SCREW, 0.35));
  g.moveTo(x - dx, y - dy).lineTo(x + dx, y + dy).stroke({ width: 1.4, color: 0x232a38 });
}
