import { Container, Graphics, type FillGradient } from 'pixi.js';
import { HOUSES } from '../data/houses';
import { createSewerAfter } from '../sim/game';
import { createRng } from '../sim/rng';
import { createBulb } from '../sim/sewer/bulb';
import { createCreature } from '../sim/sewer/creature';
import { createCrocodile } from '../sim/sewer/crocodile';
import { HATCH_SECONDS } from '../sim/sewer/egg';
import { lampLight, type Light } from '../sim/sewer/lamp';
import { SEWER_H, SEWER_SLAB_H, tierFloor, TIER_H, TIERS, WALL_W } from '../sim/sewer/layout';
import { DECK_Y } from '../sim/sewer/raft';
import type { HelpPicture } from '../ui/help';
import { drawBulb } from './actors/bulb';
import { drawCreature } from './actors/creature';
import { drawCrocodile } from './actors/crocodile';
import { drawEgg } from './actors/egg';
import { createStandIn } from './actors/stand-in';
import { bobbing, drawRaft, drawRaftLights, lanternOf } from './actors/raft';
import { createLabel } from './bar';
import type { HelpScene } from './help-page';
import { CLEAR_H } from './masonry';
import { createMeter } from './meter';
import { loop } from './motion';
import { AMBER } from './paint';
import { createTier, EDGE, PIECE_W } from './sewer';
import { drawCone, fadingLight } from './sewer-lighting';
import { createScenery } from './sewer-scene';
import { drawKey } from './sewer-status';
import { createWallView, drawGap } from './sewer-walls';
import { createSky } from './street';
import { createWater } from './water';

// Pieces of a sewer, each with someone who shows what is to be done there.

const TIER = 1;
const FLOOR = tierFloor(TIER);
const MIDDLE = PIECE_W / 2;
const DUSK = 0x8088b4;
const WARM = 0xffd595;
/** One tier with its floor and its ceiling. */
const VIEW = { x: MIDDLE, bottom: FLOOR + SEWER_SLAB_H + 6, h: TIER_H + SEWER_SLAB_H + 6 };
/** A sewer to take the measures from. */
const SEWER = createSewerAfter(HOUSES, 0, createRng(1));

/** One tier without light, down to the next one. */
function createStage(tier: number) {
  const back = new Container();
  back.addChild(...createTier(tier), ...(tier < TIERS ? createTier(tier + 1) : []));
  back.tint = DUSK;
  const view = new Container();
  view.addChild(back);
  if (tier < TIERS) view.addChild(new Graphics().rect(0, tierFloor(tier), PIECE_W, 3.2).fill(EDGE));
  return view;
}

let inAir: FillGradient | undefined;

function drawBeam(g: Graphics, light: Light | null) {
  g.visible = light !== null;
  inAir ??= fadingLight('255, 205, 130', [0.3, 0.13, 0.085, 0]);
  if (light) drawCone(g, light, inAir);
}

function createBeam(): Graphics {
  const beam = new Graphics();
  beam.blendMode = 'add';
  return beam;
}

function lamp(): HelpScene {
  const view = createStage(TIER);
  const wall = { x: MIDDLE + 130, y: FLOOR - CLEAR_H, w: WALL_W, h: CLEAR_H };
  const layout = { ...SEWER.layout, walls: [wall] };
  const [found, beam, man] = [new Container(), createBeam(), createStandIn(true)];
  const gap = new Graphics();
  drawGap(gap, wall);
  found.addChild(gap);
  const picture = createWallView(wall, found);
  view.addChild(found, beam, man.view);
  return {
    view,
    ...VIEW,
    update(time, seconds) {
      const way = Math.min(loop(time, 3.6) * 3.6, 2.3) * 130;
      const player = man.show({ x: MIDDLE - 230 + way, y: FLOOR, vx: way < 299 ? 130 : 0, phase: way }, seconds);
      // With an empty battery it reaches less far, which shows better how he comes upon the wall.
      const light = lampLight(player, layout, 0);
      found.visible = light?.wall === 0;
      picture.update(found.visible ? light : null, seconds);
      drawBeam(beam, light);
    },
  };
}

function number(): HelpScene {
  const { layout } = SEWER;
  const { goal, width } = layout;
  const view = new Container();
  const [sky, scenery, man] = [createSky(width), createScenery(layout, HOUSES), createStandIn(true)];
  const left = Math.max(0, goal.x - 960);
  sky.scroll(left);
  scenery.showFrom(left);
  const [key, hint] = [new Graphics(), new Container()];
  drawKey(key);
  key.scale.set(2);
  const digits = createLabel(92, 0, 60, AMBER);
  digits.text = String(goal.number);
  hint.addChild(new Graphics().roundRect(-24, -46, 190, 92, 16).fill({ color: 0x0b0f20, alpha: 0.85 }).stroke({ width: 4, color: AMBER }), key, digits);
  hint.position.set(goal.x - 330, tierFloor(0) - 92);
  sky.view.x = left;
  view.addChild(sky.view, scenery.view, scenery.solids, man.view, hint);
  return {
    view,
    x: goal.x + 40,
    bottom: tierFloor(0) + SEWER_SLAB_H + 6,
    h: 416,
    update(time, seconds) {
      const y = tierFloor(0) - Math.max(0, loop(time, 3) * 3 - 0.5) * 60;
      man.show({ x: goal.x, y, mode: 'ladder' }, seconds);
    },
  };
}

function raft(): HelpScene {
  const view = createStage(TIERS);
  const water = createWater();
  const [deck, lights, man] = [new Graphics(), new Graphics(), createStandIn(true)];
  view.addChild(water.view, deck, water.reflections, lights, man.view);
  drawRaft(deck);
  return {
    view,
    x: MIDDLE,
    bottom: SEWER_H - 12,
    h: SEWER_H - 12 - DECK_Y + TIER_H + 6,
    update(time, seconds) {
      const t = loop(time, 8);
      const facing = t < 0.5 ? 1 : -1;
      const at = { x: MIDDLE - 130 + 260 * (1 - Math.abs(2 * t - 1)), y: DECK_Y, facing, timer: 0, carries: true } as const;
      deck.position.set(at.x, at.y + bobbing(time));
      drawRaftLights(lights, at, time);
      const { x } = lanternOf(at, time);
      water.update(0, time, [{ x1: x - 75, x2: x + 75, color: WARM, strength: 0.8 }]);
      man.show({ x: at.x - 14, y: DECK_Y + bobbing(time), facing }, seconds);
    },
  };
}

function crocodile(): HelpScene {
  const view = createStage(TIER);
  const [animal, man] = [new Graphics(), createStandIn(true)];
  view.addChild(animal, man.view);
  /** Where he leaves the floor, and how far he gets. */
  const [from, length, speed] = [MIDDLE - 90, 240, 260];
  return {
    view,
    ...VIEW,
    update(time, seconds) {
      const x = MIDDLE - 280 + loop(time, 2.3) * 2.3 * speed;
      const t = (2 * (x - from)) / length - 1;
      const isUp = Math.abs(t) < 1;
      drawCrocodile(animal, { ...createCrocodile(MIDDLE - 14, TIER, -1, [0, PIECE_W], 9), phase: time * 60 }, time);
      man.show({ x, y: FLOOR - (isUp ? 96 * (1 - t * t) : 0), mode: isUp ? 'air' : 'ground', vx: speed, vy: 480 * t, phase: x }, seconds);
    },
  };
}

function egg(): HelpScene {
  const view = createStage(TIER);
  const [beam, shell, thing, man] = [createBeam(), new Graphics(), new Graphics(), createStandIn(true)];
  view.addChild(beam, shell, thing, man.view);
  const x = MIDDLE + 60;
  const HATCHED = 1.6;
  return {
    view,
    ...VIEW,
    update(time, seconds) {
      const t = loop(time, 3.4) * 3.4;
      const player = man.show({ x: MIDDLE - 170, y: FLOOR }, seconds);
      drawBeam(beam, lampLight(player, { ...SEWER.layout, walls: [] }, 5000));
      drawEgg(shell, { x, y: FLOOR, lit: (HATCH_SECONDS * t) / HATCHED }, time, true);
      shell.visible = t < HATCHED;
      thing.visible = !shell.visible;
      thing.rotation = 0;
      thing.alpha = 1;
      // One time this, one time that.
      if (time % 6.8 < 3.4) drawBulb(thing, createBulb(x, FLOOR), time);
      else drawCreature(thing, { ...createCreature(x, FLOOR - 50), facing: -1, mode: 'flying' }, time);
    },
  };
}

function battery(): HelpScene {
  const view = createStage(TIER);
  const [beam, man] = [createBeam(), createStandIn(true)];
  const meter = createMeter(4, 'BATTERY');
  const panel = new Container();
  panel.addChild(new Graphics().roundRect(-16, -8, meter.width + 30, 108, 14).fill({ color: 0x141926, alpha: 0.94 }).stroke({ width: 3, color: AMBER }), meter.view);
  panel.scale.set(0.7);
  panel.position.set(MIDDLE - 52, FLOOR - 128);
  view.addChild(beam, man.view, panel);
  return {
    view,
    ...VIEW,
    update(time, seconds) {
      const charge = Math.max(0, 1900 - 420 * (time % 5));
      meter.update(Math.ceil(charge), seconds, true);
      const isEmpty = charge === 0;
      const player = man.show({ x: MIDDLE - 160, y: FLOOR, deathCause: isEmpty ? 'battery' : null }, seconds);
      drawBeam(beam, isEmpty ? null : lampLight(player, { ...SEWER.layout, walls: [] }, charge));
    },
  };
}

export const SEWER_PICTURES = { lamp, number, raft, crocodile, egg, battery } satisfies Partial<Record<HelpPicture, () => HelpScene>>;
