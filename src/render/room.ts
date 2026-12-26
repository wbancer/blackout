import { Graphics, type FillGradient } from 'pixi.js';
import type { RoomDef } from '../sim/house/def';
import { SLAB_H } from '../sim/house/layout';
import type { Rect } from '../sim/terrain';
import { drawFurnishing } from './furnishings';
import { drawGlow, verticalFade } from './paint';

const DARK_ROOM = 0x14161f;
const DARK_LAMP = 0x2c3040;
const WARM = 0xffdf9a;
const LAMP_H = 58;
/** Half width of the light cone at the floor. */
const CONE = 200;

let cone: FillGradient | undefined;

/** Inside of a room. `lit`: its lamps are on; `powered`: its appliances are. */
export function drawRoom(g: Graphics, outer: Rect, room: RoomDef, lit: boolean, powered: boolean): void {
  const left = outer.x + SLAB_H;
  const right = outer.x + outer.w - SLAB_H;
  const top = outer.y + SLAB_H;
  const floor = outer.y + outer.h - SLAB_H;
  const inside = (x: number) => Math.min(Math.max(x, left), right);

  g.clear();
  g.rect(left, top, right - left, floor - top).fill(lit ? room.color : DARK_ROOM);
  if (lit) {
    cone ??= verticalFade(WARM, 0.6, WARM, 0.08);
    g.rect(left, floor - 12, right - left, 12).fill({ color: 0x000000, alpha: 0.25 });
    for (const x of room.lamps) {
      g.poly([x - 20, top + LAMP_H - 14, x + 20, top + LAMP_H - 14, inside(x + CONE), floor, inside(x - CONE), floor]);
      g.fill(cone);
    }
  }
  for (const { kind, x } of room.furniture) drawFurnishing(g, kind, x, floor, lit ? 'lit' : 'dark');
  for (const { kind, x } of room.appliances) {
    // A TV walks away as soon as it has power.
    if (kind === 'tv' && powered) continue;
    drawFurnishing(g, kind, x, floor, powered ? 'on' : lit ? 'lit' : 'dark');
  }
  for (const x of room.lamps) {
    const glass = top + LAMP_H - 14;
    if (lit) drawGlow(g, x, glass, 85, WARM);
    g.rect(x - 2, top, 4, 18).fill(lit ? 0x3a2f28 : DARK_LAMP);
    g.circle(x, glass, 12).fill(lit ? 0xfff6d8 : DARK_LAMP);
    g.poly([x - 9, top + 16, x + 9, top + 16, x + 28, glass, x - 28, glass]).fill(lit ? 0xf0e2c0 : DARK_LAMP);
  }
}
