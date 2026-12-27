import { Container, Graphics, type FillGradient } from 'pixi.js';
import type { RoomDef } from '../sim/house/def';
import { SLAB_H } from '../sim/house/layout';
import type { Rect } from '../sim/terrain';
import { drawFurnishing, drawRunning, SHINE } from './furnishings';
import type { RoomLight } from './house-lights';
import type { RoomLook } from './house-look';
import { drawWallArt, drawWalls, type Inside } from './interior';
import { createMoving, verticalFade } from './paint';

/** What the colours of a room without light are multiplied by, besides the night: only silhouettes are left. */
const DARKNESS = 0.36;
const WARM = 0xffdf9a;
const HOT = 0xfff6d8;
/** Height of a lamp, from the ceiling to its glass. */
export const LAMP_H = 44;
/** Half width of the light cone at the floor. */
export const CONE = 200;

let haze: FillGradient | undefined;

export const insideOf = ({ x, y, w, h }: Rect): Inside => ({ left: x + SLAB_H, right: x + w - SLAB_H, top: y + SLAB_H, floor: y + h - SLAB_H });

/** Runs the outline of the light of a lamp at x, of a part of its full width. */
export function traceCone(g: Graphics, { left, right, top, floor }: Inside, x: number, part = 1): void {
  const inside = (at: number) => Math.min(Math.max(at, left), right);
  const y = top + LAMP_H;
  g.poly([x - 20 * part, y, x + 20 * part, y, inside(x + CONE * part), floor, inside(x - CONE * part), floor]);
}

/** Picture of a room in level coordinates. All that stands still is drawn once. */
export function createRoomView(outer: Rect, room: RoomDef, look: RoomLook) {
  const inside = insideOf(outer);
  const { floor } = inside;
  const walls = new Graphics();
  drawWalls(walls, inside, room.color, look.pattern);
  for (const art of look.art) drawWallArt(walls, art, floor, room.color);

  const lamps = room.lamps.map((x) => createLamp(inside, x));
  const furniture = new Graphics();
  for (const { kind, x } of room.furniture) drawFurnishing(furniture, kind, x, floor);

  const [below, above] = [new Container(), new Container()];
  const shine = new Container();
  const appliances = room.appliances.map(({ kind, x }) => {
    const body = new Graphics();
    drawFurnishing(body, kind, x, floor);
    // A running one is seen in the dark as well.
    const [bright, moving] = [new Graphics(body.context), createMoving()];
    const { dx, up, radius, color } = SHINE[kind];
    const halo = new Graphics().circle(x + dx, floor - up, radius).fill({ color, alpha: 0.55 });
    below.addChild(body);
    above.addChild(bright, moving);
    shine.addChild(halo);
    return { kind, x, body, bright, moving, halo };
  });
  shine.addChild(...lamps.map((l) => l.shine));

  const view = new Container();
  view.addChild(walls, ...lamps.map((l) => l.view), furniture, below);
  return {
    view,
    /** What runs, to be laid over all rooms: it changes at every frame, and they do not. */
    running: above,
    /** What gives a halo. It belongs into another picture, so that it does not go with `view`. */
    shine,
    /** `sway`: angle of the lamps. */
    update(light: RoomLight, sway: number, time: number) {
      const grey = Math.round(255 * (DARKNESS + (1 - DARKNESS) * light.flood));
      view.tint = (grey << 16) | (grey << 8) | grey;
      for (const lamp of lamps) lamp.update(light.lamps, sway);
      appliances.forEach(({ kind, x, body, bright, moving, halo }, i) => {
        const level = light.appliances[i]!;
        // A TV walks away as soon as it has power.
        if (kind === 'tv') {
          body.visible = !light.powered;
          bright.visible = halo.visible = false;
          return;
        }
        bright.visible = moving.visible = halo.visible = level > 0;
        if (level === 0) return;
        bright.alpha = moving.alpha = halo.alpha = level;
        drawRunning(moving, kind, x, floor, time);
      });
    },
  };
}

/** Hangs from the ceiling, around which it swings together with its light. */
function createLamp(inside: Inside, x: number) {
  const { top } = inside;
  haze ??= verticalFade(WARM, 0.5, WARM, 0.03);
  const cone = new Graphics();
  for (const [part, alpha] of [[1, 0.5], [0.72, 0.5]] as const) {
    traceCone(cone, inside, x, part);
    cone.fill({ fill: haze, alpha });
  }
  const glass = top + LAMP_H;
  const body = new Graphics()
    .rect(x - 1.5, top, 3, 18)
    .fill(0x2a2430)
    .roundRect(x - 7, top, 14, 4, 2)
    .fill(0x6d6470)
    .circle(x, glass, 11)
    .fill(0x8d8a86)
    .poly([x - 9, top + 16, x + 9, top + 16, x + 29, glass, x - 29, glass])
    .fill(0xb9a578)
    .poly([x - 9, top + 16, x + 1, top + 16, x + 9, glass, x - 29, glass])
    .fill(0xe6d4a6)
    .roundRect(x - 30, glass - 3, 60, 4.5, 2)
    .fill(0x94824f);
  const lit = new Graphics()
    .poly([x - 9, top + 16, x + 9, top + 16, x + 28, glass - 2, x - 28, glass - 2])
    .fill({ color: 0xfff0c0, alpha: 0.75 })
    .circle(x, glass, 11)
    .fill(HOT);
  const shine = new Graphics().ellipse(x, glass + 2, 24, 13).fill({ color: WARM, alpha: 0.9 });
  const view = new Container();
  view.addChild(cone, body, lit);
  for (const part of [view, shine]) {
    part.pivot.set(x, top);
    part.position.set(x, top);
  }
  return {
    view,
    shine,
    update(level: number, sway: number) {
      cone.alpha = lit.alpha = shine.alpha = level;
      cone.visible = lit.visible = shine.visible = level > 0;
      view.rotation = shine.rotation = sway;
    },
  };
}
