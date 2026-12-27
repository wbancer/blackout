import { Container, Graphics } from 'pixi.js';
import type { HouseDef } from '../sim/house/def';
import { corridorFloor, HATCH, HOUSE_LEFT, HOUSE_RIGHT } from '../sim/house/layout';
import { createHouse } from '../sim/house/step';
import type { Corridor } from '../sim/house/wiring';
import { drawCorridor, drawCurrent, drawLivePlugs, LIVE_STROKES } from './corridor';
import { isRoomLit } from './ending-plan';
import { houseLook } from './house-look';
import { createRoomView } from './room';
import { drawEdges, drawMains, drawShell, ROOF_Y } from './shell';
import { createSign } from './sign';

/** Part of its slot that a house fills. */
const FILL = 0.92;
const SIGN = 40;
/** Tint of a house in the dark. */
const NIGHT = 0x59607f;
const LEGS = 0x3a3f50;

/** A house as it is in the game, but small, and with its number on the roof. It stands at `x`, on the ground. */
export function createEndingHouse(def: HouseDef, x: number, groundY: number, slot: number) {
  const { layout, corridors } = createHouse(def);
  const live = corridors.map(({ laid, sockets }) => ({ laid: laid.map(() => true), sockets: sockets.map((s) => ({ ...s, connected: true })), live: true }));
  const scale = (FILL * slot) / (HOUSE_RIGHT - HOUSE_LEFT);
  const ground = corridorFloor(def.rows);
  const house = new Container();
  house.pivot.set(HATCH.x, ground);
  house.position.set(x, groundY);
  house.scale.set(scale);
  const [shell, mains] = [new Graphics(), new Graphics()];
  const look = houseLook(def);
  drawShell(shell, layout, look);
  drawEdges(shell, layout);
  drawMains(mains, layout);
  const rooms = layout.rooms.map((outer, i) => createRoomView(outer, def.rooms[i]!, look.rooms[i]!));
  const dark = def.rooms.map(({ appliances }) => ({ powered: false, lamps: 0, flood: 0, appliances: appliances.map(() => 0) }));
  const bright = def.rooms.map(({ appliances }) => ({ powered: true, lamps: 1, flood: 1, appliances: appliances.map(() => 1) }));
  const cables = live.map(() => new Graphics());
  house.addChild(shell, mains, ...rooms.flatMap((r) => [r.view, r.running]), ...cables);

  const roof = groundY - (ground - ROOF_Y) * scale;
  const signs = [false, true].map((lit) => createSign(def.number, x, roof - SIGN / 2 - 8, SIGN, lit));
  const legs = new Graphics();
  for (const dx of [-14, 14]) legs.rect(x + dx - 1.5, roof - 10, 3, 10);
  legs.fill(LEGS);
  const view = new Container();
  view.addChild(legs, house, ...signs);

  let shown: number | undefined;
  return {
    view,
    roof,
    /** Shows it with light in so many of its rooms, from the bottom upwards. Tells whether that is a change. */
    light(count: number): boolean {
      if (count === shown) return false;
      shown = count;
      const isLit = (room: number) => isRoomLit(def, room, count);
      rooms.forEach((room, i) => room.update(isLit(i) ? bright[i]! : dark[i]!, 0, 0));
      // The current comes from below: a corridor has it before the room above does.
      cables.forEach((g, c) => {
        g.clear();
        if (count > 0 && (c === def.rows || isLit(c * def.columns))) showLive(g, live[c]!, corridorFloor(c));
      });
      const isDone = count === rooms.length;
      mains.visible = count > 0;
      shell.tint = isDone ? look.tint : NIGHT;
      signs[0]!.visible = !isDone;
      signs[1]!.visible = isDone;
      return true;
    },
  };
}

/** A live corridor with all that belongs to it. */
function showLive(g: Graphics, corridor: Corridor, floor: number) {
  drawCorridor(g, corridor, floor);
  drawCurrent(g, corridor, floor, Infinity, LIVE_STROKES);
  drawLivePlugs(g, corridor, floor);
}
