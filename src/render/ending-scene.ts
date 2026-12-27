import { Container, Graphics, type Renderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { HouseDef } from '../sim/house/def';
import { corridorFloor, HATCH, HOUSE_LEFT, HOUSE_RIGHT } from '../sim/house/layout';
import { createHouse } from '../sim/house/step';
import type { Corridor } from '../sim/house/wiring';
import { createPlayer, type Player } from '../sim/player';
import { drawPlayer } from './actors/player';
import { createPoser } from './actors/pose';
import { createBackdrop } from './backdrop';
import { drawCorridor, drawCurrent, drawLivePlugs, LIVE_STROKES } from './corridor';
import { currentAt, isRoomLit, jumpAt, litRooms } from './ending-plan';
import { houseLook } from './house-look';
import { AMBER, CABLE, CABLE_LIVE, drawGlow, drawStrip } from './paint';
import { createRoomView } from './room';
import type { Scene } from './scene';
import { drawEdges, drawMains, drawShell, ROOF_Y } from './shell';
import { createSign } from './street';

/** Where the houses stand. */
const GROUND_Y = 810;
/** Along it the cable runs from house to house, just below them. */
const CABLE_Y = GROUND_Y + 22;
const KERB_Y = GROUND_Y + 58;
/** Raises the city, and the moon with it, over the roofs. */
const SKY_SCROLL = 640;
/** Part of the slot of a house that it fills. */
const FILL = 0.92;
const SIGN = 40;
/** Tint of a house in the dark. */
const NIGHT = 0x59607f;
const PAVEMENT = 0x3a3f50;
const ROAD = 0x1d1f29;
/** The electrician, in front of all. */
const MAN = { x: WORLD_W / 2, y: 1010, scale: 2 };
const JUMP_H = 95;
/** Fall speed that he looks as if he had, all the way: arms up. */
const LEAP = 300;

/** A night street with all houses of the game, which light up one after the other. Everything follows from the time. */
export function createEndingScene(houses: readonly HouseDef[], renderer: Renderer): Scene {
  const slot = WORLD_W / houses.length;
  const houseX = (index: number) => (index + 0.5) * slot;
  const xs = houses.map((_, i) => houseX(i));
  const buildings = houses.map((def, i) => createBuilding(def, xs[i]!, slot));
  // Eight whole houses are much to draw, and they change only when a room lights up: so they are kept as one texture.
  const row = new Container();
  row.addChild(...buildings.map((b) => b.view));
  let sharpness = 0;
  const street = drawStreet(xs);
  const current = new Graphics();
  const man = new Graphics();
  const stand = new Container();
  stand.position.set(MAN.x, MAN.y);
  stand.scale.set(MAN.scale);
  stand.addChild(man);
  const poser = createPoser();
  const backdrop = createBackdrop(WORLD_H);
  const view = new Container();
  view.addChild(backdrop.view, ...buildings.map((b) => b.glow), street, row, current, stand);

  function draw(seconds: number, passed: number) {
    backdrop.scroll(SKY_SCROLL, seconds);
    const changes = buildings.map((b, i) => b.light(litRooms(houses[i]!.rooms.length, i, seconds)));
    const resolution = renderer.resolution * view.worldTransform.a;
    if (resolution !== sharpness) row.cacheAsTexture({ resolution, antialias: true });
    else if (changes.includes(true)) row.updateCacheTexture();
    sharpness = resolution;
    const head = Math.min(houseX(currentAt(seconds)), WORLD_W + 200);
    drawStreetCurrent(current, xs, head, seconds);
    const height = JUMP_H * jumpAt(seconds);
    const player: Player = { ...createPlayer(0, -height / MAN.scale), mode: height > 0 ? 'air' : 'ground', vy: LEAP, facing: head < MAN.x ? -1 : 1 };
    drawPlayer(man, player, poser.update(player, passed, false));
  }

  let time = 0;
  draw(time, 0);
  return {
    view,
    remember() {},
    react() {},
    update(_, seconds) {
      time += seconds;
      draw(time, seconds);
    },
    destroy() {
      row.cacheAsTexture(false);
      view.destroy({ children: true });
    },
  };
}

/** A house as it is in the game, but small, and with its number on the roof. */
function createBuilding(def: HouseDef, x: number, slot: number) {
  const { layout, corridors } = createHouse(def);
  const live = corridors.map(({ laid, sockets }) => ({ laid: laid.map(() => true), sockets: sockets.map((s) => ({ ...s, connected: true })), live: true }));
  const scale = (FILL * slot) / (HOUSE_RIGHT - HOUSE_LEFT);
  const ground = corridorFloor(def.rows);
  const house = new Container();
  house.pivot.set(HATCH.x, ground);
  house.position.set(x, GROUND_Y);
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
  house.addChild(shell, mains, ...rooms.map((r) => r.view), ...cables);

  const roof = GROUND_Y - (ground - ROOF_Y) * scale;
  const signs = [false, true].map((lit) => createSign(def.number, x, roof - SIGN / 2 - 8, SIGN, lit));
  const legs = new Graphics();
  for (const dx of [-14, 14]) legs.rect(x + dx - 1.5, roof - 10, 3, 10);
  legs.fill(PAVEMENT);
  const glow = new Graphics();
  drawGlow(glow, x, (roof + GROUND_Y) / 2, 1.1 * slot, 0xffd27a);
  const view = new Container();
  view.addChild(legs, house, ...signs);

  let shown: number | undefined;
  return {
    view,
    /** Around it, behind all houses. */
    glow,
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
      glow.alpha = (0.7 * count) / rooms.length;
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

/** Pavement and road, and the cable that is laid but dead. */
function drawStreet(xs: number[]): Graphics {
  const g = new Graphics();
  g.rect(0, GROUND_Y, WORLD_W, KERB_Y - GROUND_Y).fill(PAVEMENT);
  g.rect(0, GROUND_Y, WORLD_W, 3).fill(0x565d73);
  g.rect(0, KERB_Y, WORLD_W, 10).fill(0x6b7288);
  g.rect(0, KERB_Y + 10, WORLD_W, WORLD_H - KERB_Y).fill(ROAD);
  for (let x = 30; x < WORLD_W; x += 160) g.rect(x, WORLD_H - 42, 90, 7);
  g.fill({ color: 0xd9d3b8, alpha: 0.5 });
  traceCable(g, xs, WORLD_W);
  g.stroke({ width: 6, color: CABLE });
  for (const x of xs) g.roundRect(x - 9, CABLE_Y - 9, 18, 18, 4);
  return g.fill(0x20232c).stroke({ width: 3, color: AMBER });
}

/** The way of the cable from the left up to `end`, with a branch to every house on it. */
function traceCable(g: Graphics, xs: number[], end: number) {
  g.moveTo(0, CABLE_Y).lineTo(end, CABLE_Y);
  for (const x of xs) if (x <= end) g.moveTo(x, CABLE_Y).lineTo(x, GROUND_Y);
}

/** The live part of the cable, and what runs along it in front. */
function drawStreetCurrent(g: Graphics, xs: number[], head: number, seconds: number) {
  g.clear();
  if (head <= 0) return;
  drawStrip(g, 0, CABLE_Y, Math.min(head, WORLD_W), CABLE_Y, 34, CABLE_LIVE);
  for (const style of LIVE_STROKES) {
    traceCable(g, xs, Math.min(head, WORLD_W));
    g.stroke(style);
  }
  for (const x of xs) if (x <= head) g.roundRect(x - 9, CABLE_Y - 9, 18, 18, 4);
  g.fill(CABLE_LIVE).stroke({ width: 3, color: 0xffe3fa });
  if (head > WORLD_W + 100) return;
  const throb = 1 + 0.15 * Math.sin(seconds * 50);
  drawGlow(g, head, CABLE_Y, 90 * throb, CABLE_LIVE);
  g.star(head, CABLE_Y, 7, 20 * throb, 9, seconds * 9).fill(0xfff27a);
  g.circle(head, CABLE_Y, 8).fill(0xffffff);
}
