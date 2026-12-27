import { Container, Graphics } from 'pixi.js';
import { HOUSES } from '../data/houses';
import { BAT_H, createBat } from '../sim/house/enemies/bat';
import { spiderTop } from '../sim/house/enemies/spider';
import { createSpark } from '../sim/house/enemies/spark';
import { createVermin, VERMIN } from '../sim/house/enemies/vermin';
import type { VerminKind } from '../sim/house/def';
import { buildHouse, CABLE_H, corridorFloor, CORRIDOR_H, HATCH, MAINS_X, ROOMS_LEFT, ROOMS_RIGHT, SLAB_H } from '../sim/house/layout';
import { createCorridor, lay, type Corridor } from '../sim/house/wiring';
import type { HelpPicture } from '../ui/help';
import { drawBat } from './actors/bat';
import { drawCaterpillar } from './actors/caterpillar';
import { drawRat } from './actors/rat';
import { drawSkeleton } from './actors/skeleton';
import { drawSpark } from './actors/spark';
import { drawSpider } from './actors/spider';
import { createStandIn } from './actors/stand-in';
import { drawTv } from './actors/tv';
import { drawCorridor, drawCurrent, drawLivePlugs, LIVE_STROKES } from './corridor';
import { floodLevel, lampLevel, PULSE_SECONDS } from './going-live';
import type { HelpScene } from './help-page';
import { drawHatch } from './house';
import { houseLook } from './house-look';
import { loop } from './motion';
import { AMBER, drawGlow } from './paint';
import { createRoomView } from './room';
import { drawCorridorWall, drawGround, drawSlab } from './shell';

// Pieces of a house, each with someone who shows what is to be done there.

const DEF = HOUSES[0]!;
/** The corridor in which all of this happens, and the room below it. */
const CORRIDOR = 1;
const FLOOR = corridorFloor(CORRIDOR);
const MIDDLE = 960;
/** Colour of what nobody has lit yet. */
const DUSK = 0x8f9bc6;
/** A corridor with its floor and its ceiling. */
const VIEW = { x: MIDDLE, bottom: FLOOR + SLAB_H, h: CORRIDOR_H + 2 * SLAB_H };
/** The same with the lamp of the room below. */
const VIEW_DOWN = { x: 1140, bottom: FLOOR + 108, h: CORRIDOR_H + SLAB_H + 108 };

const WALK = 150;
const cableOf = (from: number, to: number, sockets: Parameters<typeof createCorridor>[0] = []) => lay(createCorridor(sockets), from, to);
const connected = (corridor: Corridor, isDone: (x: number) => boolean): Corridor => ({ ...corridor, sockets: corridor.sockets.map((s) => ({ ...s, connected: isDone(s.x) })) });

/** The corridor without cable, in the dark. */
function createStage() {
  const back = new Graphics();
  drawCorridorWall(back, FLOOR);
  for (const y of [FLOOR - CORRIDOR_H - SLAB_H, FLOOR]) drawSlab(back, ROOMS_LEFT, y, ROOMS_RIGHT - ROOMS_LEFT);
  back.tint = DUSK;
  const edge = new Graphics().rect(ROOMS_LEFT, FLOOR, ROOMS_RIGHT - ROOMS_LEFT, 3.5).fill(0xc9d0dd);
  const view = new Container();
  view.addChild(back, edge);
  return { view, back };
}

/** The room below the corridor, whose lamps can be lit. */
function createRoomBelow() {
  const room = createRoomView(buildHouse(DEF).rooms[CORRIDOR]!, DEF.rooms[CORRIDOR]!, houseLook(DEF).rooms[CORRIDOR]!);
  const appliances = DEF.rooms[CORRIDOR]!.appliances.map(() => 0);
  return { view: room.view, light: (age: number) => room.update({ powered: false, lamps: lampLevel(age), flood: floodLevel(age), appliances }, 0, 0) };
}

function cable(): HelpScene {
  const { view } = createStage();
  const [wires, man] = [new Graphics(), createStandIn()];
  view.addChild(wires, man.view);
  return {
    view,
    ...VIEW,
    update(time, seconds) {
      const x = MIDDLE - 170 + (time * WALK) % 340;
      drawCorridor(wires, cableOf(MAINS_X[0], x), FLOOR);
      man.show({ x, y: FLOOR, vx: WALK, phase: time * WALK }, seconds, true);
    },
  };
}

function socket(): HelpScene {
  const { view } = createStage();
  const room = createRoomBelow();
  room.light(0);
  const [wires, man] = [new Graphics(), createStandIn()];
  view.addChild(room.view, wires, man.view);
  const places = [{ x: 1040, side: 'up' }, { x: 1180, side: 'down' }] as const;
  let isTurning = false;
  return {
    view,
    ...VIEW_DOWN,
    update(time, seconds) {
      // From one socket to the next, and a turn of the screwdriver at each.
      const t = loop(time, 4) * 4;
      const x = t < 1 ? 1040 : Math.min(1180, 1040 + (t - 1) * WALK);
      const isWalking = t >= 1 && x < 1180;
      const [first, second] = [t > 0.7, t > 2.6];
      const turns = (t > 0.35 && t < 0.7) || (t > 2.25 && t < 2.6);
      if (turns && !isTurning) man.connect(first ? 'down' : 'up');
      isTurning = turns;
      drawCorridor(wires, connected(cableOf(MAINS_X[0], x, places), (at) => (at === 1040 ? first : second)), FLOOR);
      man.show({ x, y: FLOOR, vx: isWalking ? WALK : 0, phase: x }, seconds, true);
    },
  };
}

function live(): HelpScene {
  const { view, back } = createStage();
  const room = createRoomBelow();
  const [wires, current, rat] = [new Graphics(), new Graphics(), new Graphics()];
  view.addChild(room.view, wires, current, rat);
  const done = connected(cableOf(MAINS_X[0], MAINS_X[1], [{ x: 1040, side: 'up' }, { x: 1180, side: 'down' }]), () => true);
  drawCorridor(wires, done, FLOOR);
  const DARK_SECONDS = 1.2;
  return {
    view,
    ...VIEW_DOWN,
    update(time) {
      const age = (time % 5) - DARK_SECONDS;
      const x = 1240 - 60 * Math.min(time % 5, DARK_SECONDS);
      room.light(Math.max(0, age));
      back.tint = age > PULSE_SECONDS ? 0xffffff : DUSK;
      current.clear();
      if (age > 0) drawCurrent(current, done, FLOOR, age, LIVE_STROKES);
      if (age > PULSE_SECONDS) drawLivePlugs(current, done, FLOOR);
      const zapped = age - PULSE_SECONDS;
      rat.visible = zapped < 0.9;
      const isBare = zapped > 0 && Math.sin(time * 40) > -0.4;
      drawRat(rat, { ...createVermin({ kind: 'rat', corridor: CORRIDOR, x }), y: FLOOR, facing: -1, phase: -x }, time);
      if (!isBare) return;
      rat.clear();
      rat.position.set(x, FLOOR);
      rat.pivot.set(0, 0);
      drawGlow(rat, 0, -20, 90, 0x8fe9ff);
      drawSkeleton(rat, 'rat', -1);
    },
  };
}

function tv(): HelpScene {
  const { view } = createStage();
  const [set, man] = [new Graphics(), createStandIn()];
  view.addChild(set, man.view);
  return {
    view,
    ...VIEW,
    update(time, seconds) {
      const way = loop(time, 1.9) * 1.9;
      drawTv(set, { corridor: CORRIDOR, x: MIDDLE + 130 - way * 60, y: FLOOR, vy: 0, mode: 'walking', phase: way * 60 }, time);
      man.show({ x: MIDDLE - 200 + way * 110, y: FLOOR, vx: 110, phase: way * 110 }, seconds);
    },
  };
}

function exit(): HelpScene {
  const ground = corridorFloor(DEF.rows);
  const view = new Container();
  const [back, hatch, arrow, man] = [new Graphics(), new Graphics(), new Graphics(), createStandIn()];
  drawCorridorWall(back, ground);
  drawGround(back, buildHouse(DEF));
  back.tint = DUSK;
  drawGlow(hatch, HATCH.x, ground, 130, 0x6be08a);
  const lid = new Graphics();
  drawHatch(lid, ground, true);
  arrow.poly([-7, -26, 7, -26, 7, 0, 20, 0, 0, 22, -20, 0, -7, 0]).fill(AMBER).stroke({ width: 3, color: 0x241a08 });
  view.addChild(back, hatch, lid, man.view, arrow);
  return {
    view,
    x: HATCH.x,
    bottom: ground + 42,
    h: CORRIDOR_H + 42,
    update(time, seconds) {
      arrow.position.set(HATCH.x + 74, ground - 44 + 6 * Math.sin(time * 5));
      man.show({ x: HATCH.x, y: ground }, seconds);
    },
  };
}

/** A corridor with one enemy, or with what the electrician does about it. */
function encounter(play: (enemy: Graphics, man: ReturnType<typeof createStandIn>, time: number, seconds: number) => void, isLive = false): () => HelpScene {
  return () => {
    const { view } = createStage();
    const [wires, enemy, man] = [new Graphics(), new Graphics(), createStandIn()];
    const all = cableOf(MAINS_X[0], MAINS_X[1]);
    drawCorridor(wires, isLive ? all : createCorridor([{ x: MIDDLE + 90, side: 'down' }]), FLOOR);
    if (isLive) drawCurrent(wires, all, FLOOR, Infinity, LIVE_STROKES);
    view.addChild(wires, enemy, man.view);
    return { view, ...VIEW, update: (time, seconds) => play(enemy, man, time, seconds) };
  };
}

const vermin = (kind: VerminKind, x: number) => ({ ...createVermin({ kind, corridor: CORRIDOR, x }), y: FLOOR });

const caterpillar = encounter((enemy, man, time, seconds) => {
  const t = 2 * loop(time, 0.9) - 1;
  const up = 74 * (1 - t * t);
  drawCaterpillar(enemy, { ...vermin('caterpillar', MIDDLE + 20), mode: 'stunned', timer: 3 }, time);
  man.show({ x: MIDDLE + 14, y: FLOOR - VERMIN.caterpillar.h - 4 - up, mode: 'air', vy: 420 * t }, seconds);
});

const rat = encounter((enemy, man, time, seconds) => {
  const t = loop(time, 1.7) * 1.7;
  const since = t - 0.75;
  const x = since < 0 ? MIDDLE + t * 40 : MIDDLE + 30 + since * 420;
  drawRat(enemy, { ...vermin('rat', x), facing: 1, mode: since < 0 ? 'walking' : 'kicked', phase: since < 0 ? x : since * 420 }, time);
  const at = MIDDLE - 170 + Math.min(t, 0.95) * 165;
  man.show({ x: at, y: FLOOR, vx: t < 0.95 ? 165 : 0, phase: at }, seconds);
});

const bat = encounter((enemy, man, time, seconds) => {
  const x = MIDDLE + 230 - loop(time, 2.4) * 460;
  drawBat(enemy, { ...createBat(), x, y: FLOOR - 62 - BAT_H + 8 * Math.sin(time * 5), mode: 'flying', facing: -1, crossing: true }, time);
  man.show({ x: MIDDLE - 40, y: FLOOR, ducking: Math.abs(x - MIDDLE + 40) < 150 }, seconds);
});

const spider = encounter((enemy, man, time, seconds) => {
  const t = loop(time, 4) * 4;
  // It trembles, comes down and goes up again.
  const down = Math.min(1, Math.max(0, (t - 1.4) / 0.3)) - Math.min(1, Math.max(0, (t - 2.6) / 1.1));
  const top = spiderTop(CORRIDOR);
  const mode = t < 1.4 ? 'trembling' : down > 0 ? 'waiting' : 'walking';
  drawSpider(enemy, { ...vermin('spider', MIDDLE + 60), facing: -1, mode, y: top + (FLOOR - top) * down }, time);
  man.show({ x: MIDDLE - 90, y: FLOOR }, seconds);
});

const spark = encounter((enemy, man, time, seconds) => {
  const x = MIDDLE + 220 - loop(time, 2) * 440;
  const y = FLOOR - CABLE_H;
  drawSpark(enemy, { ...createSpark({ kind: 'spark', from: 'left' }), x, y, lead: { x: x - 130, y, dx: -1, dy: 0 } }, time);
  man.show({ x: MIDDLE - 40, y: FLOOR, ducking: x > MIDDLE - 190 && x < MIDDLE + 170 }, seconds);
}, true);

export const HOUSE_PICTURES = { cable, socket, live, tv, exit, caterpillar, rat, bat, spider, spark } satisfies Partial<Record<HelpPicture, () => HelpScene>>;
