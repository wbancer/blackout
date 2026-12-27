import { Container, Graphics, type Renderer } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { pointsFor, type GameEvent } from '../sim/game';
import type { HouseDef } from '../sim/house/def';
import { RESPAWN_SECONDS } from '../sim/life';
import { PLAYER_H } from '../sim/player';
import { CROC_LENGTH, isOver } from '../sim/sewer/crocodile';
import { isEggLit, type Egg } from '../sim/sewer/egg';
import { lampLight, type Light } from '../sim/sewer/lamp';
import { HATCH_Y, SEWER_H, STREET_Y, tierFloor, TIERS, WATER_Y } from '../sim/sewer/layout';
import type { SewerState } from '../sim/sewer/step';
import { drawBulb } from './actors/bulb';
import { drawCreature, drawCreatureEyes } from './actors/creature';
import { drawCrocodile, drawCrocodileEyes } from './actors/crocodile';
import { drawEgg, drawEggSheen } from './actors/egg';
import { createPictures } from './actors/pictures';
import { drawDrowned } from './actors/player';
import { bobbing, drawFerryRope, drawRaft, drawRaftLights, lanternOf } from './actors/raft';
import { createAir } from './air';
import { BAR_H } from './bar';
import { createCamera, createSideCamera, inView } from './camera';
import { createEffects, type Effects } from './effects';
import type { Quality } from './light-map';
import { createMotion } from './motion';
import { ALARM, AMBER, createStill, createText, drawGlow, LIVE_GREEN } from './paint';
import { createPlayerView } from './player-view';
import type { Scene } from './scene';
import { createTunnel, PIECE_W } from './sewer';
import { createSewerLighting } from './sewer-lighting';
import { sewerGlows } from './sewer-lights';
import { createWallView, drawGap, type WallView } from './sewer-walls';
import { createSky, createStreet } from './street';
import { createStreetHouse } from './street-house';
import { isFinished, streetPlan } from './street-plan';
import { tunnelPlan } from './tunnel-plan';
import { createWater, type Reflected } from './water';
import { wave } from './waves';

/** Masonry shown past both ends. */
const BEYOND = 70;
/** What stands in a piece of the sewer may reach so far into the next ones. */
const OVERLAP = 390;
/** Nothing that moves is larger, seen from its middle. */
const REACH = CROC_LENGTH;
/** Half a ladder does as well. */
const ENDS = 30;
const BRICK_DUST = 0xe0a184;
const LIZARD = 0xb6e04a;
/** Within this height above the deck he bobs with the raft, the less the higher. */
const BOBS_WITHIN = 30;
const WARM_LIGHT = 0xffcf8a;

/** The part of the picture that never changes, of which only what is in view is drawn. */
export function createScenery(layout: SewerState['layout'], houses: readonly HouseDef[]) {
  const [fixtures, things] = [tunnelPlan(layout), streetPlan(layout)];
  const [backs, fronts, streets, solids, shining] = [new Container(), new Container(), new Container(), new Container(), new Container()];
  const parts: { views: Container[]; left: number; right: number }[] = [];
  for (let i = 0; i < layout.width / PIECE_W; i++) {
    const { back, fixtures: front, solid, shine } = createTunnel(i, layout, fixtures);
    const street = createStreet(i, things, shine);
    backs.addChild(back);
    fronts.addChild(front);
    solids.addChild(solid);
    streets.addChild(street);
    shining.addChild(shine);
    const [left, right] = [i * PIECE_W, (i + 1) * PIECE_W];
    parts.push({ views: [back, solid], left: left - ENDS, right: right + ENDS }, { views: [front, street, shine], left: left - OVERLAP, right: right + OVERLAP });
  }
  const { goal } = layout;
  const buildings = layout.houses.map((h) => {
    const shine = shining.addChild(new Container());
    const view = createStreetHouse(h, houses, isFinished(h.number, goal.number, houses), h === goal, shine);
    parts.push({ views: [view, shine], left: h.x - 330, right: h.x + 480 });
    return view;
  });
  return {
    view: createStill(backs, fronts, streets, ...buildings),
    /** What one can stand on or hold on to: it stands out more. */
    solids: createStill(solids),
    shining: createStill(shining),
    showFrom(cameraX: number) {
      for (const { views, left, right } of parts) for (const part of views) part.visible = right > cameraX && left < cameraX + WORLD_W;
    },
  };
}

/** Everything that belongs to one sewer: tunnels, street, water, all that moves, the light, and the camera. */
export function createSewerScene(state: SewerState, houses: readonly HouseDef[], renderer: Renderer, quality: Quality): Scene {
  const { width, walls, goal, crossing } = state.layout;
  const sky = createSky(width);
  const scenery = createScenery(state.layout, houses);
  /** Dark openings in the walls found so far. */
  const gaps = new Graphics();
  const wallViews = walls.map(() => null as WallView | null);
  const water = createWater();
  const [rope, raft, raftLights, drowned] = [new Graphics(), new Graphics(), new Graphics(), new Graphics()];
  if (state.raft) drawRaft(raft);
  const player = createPlayerView(true);
  let light: Light | null = null;
  const eggs = createPictures<Egg>((g, egg, t) => drawEgg(g, egg, t, light !== null && isEggLit(light, egg)));
  const crocodiles = createPictures(drawCrocodile);
  const creatures = createPictures(drawCreature);
  const sheens = createPictures<Egg>((g, egg, t) => {
    drawEggSheen(g, egg, t);
    // Hidden by whoever is laying it.
    g.visible = !state.crocodiles.some((croc) => isOver(croc, egg));
  });
  const crocodileEyes = createPictures(drawCrocodileEyes);
  const creatureEyes = createPictures(drawCreatureEyes);
  const bulbs = createPictures(drawBulb);
  const effects = createEffects();
  const lighting = createSewerLighting(renderer, state.layout, quality);
  lighting.shining.addChild(scenery.shining, effects.shine);
  const air = createAir();
  const lamp = new Graphics();
  drawGlow(lamp, 0, 0, 34, 0xfff1c4);
  lamp.blendMode = 'add';
  const invitation = createInvitation(goal.x);

  const side = createSideCamera(width, state.player.x, BEYOND);
  const camera = createCamera(SEWER_H, state.player.y, -BAR_H);
  /** What stands or moves in the tunnels, and what is seen through the dark. */
  const [actors, bright] = [new Container(), new Container()];
  const found = new Container();
  actors.addChild(gaps, scenery.solids, rope, water.view, raft, eggs.view, crocodiles.view, creatures.view, player.view);
  bright.addChild(found, water.reflections, raftLights, drowned, sheens.view, crocodileEyes.view, creatureEyes.view, bulbs.view, lighting.beam, lamp, air.view, invitation.view, effects.view);
  const view = new Container();
  view.addChild(sky.view, scenery.view, lighting.far, actors, lighting.near, lighting.halos, bright);
  const motion = createMotion();
  let time = 0;

  /** Draws the walls found so far, bright where the light falls. Nothing gives away the others. */
  function showWalls(seconds: number) {
    state.found.forEach((isFound, i) => {
      if (!isFound) return;
      if (!wallViews[i]) drawGap(gaps, walls[i]!);
      const wall = (wallViews[i] ??= createWallView(walls[i]!, found));
      wall.update(light?.wall === i ? light : null, seconds);
    });
  }

  /** Draws the raft, if there is one, and returns the light of its lantern. */
  function showRaft(alpha: number) {
    if (!state.raft || !crossing) return null;
    const shown = motion.at(state.raft, alpha);
    drawFerryRope(rope, crossing, shown, time);
    raft.position.set(shown.x, shown.y + bobbing(time));
    drawRaftLights(raftLights, shown, time);
    return lanternOf(shown, time);
  }

  /** What the water mirrors: the lantern, and what the headlamp shines on. */
  function reflections(lantern: { x: number } | null): Reflected[] {
    const lights = lantern ? [{ x1: lantern.x - 75, x2: lantern.x + 75, color: WARM_LIGHT, strength: 0.8 }] : [];
    if (light?.tier !== TIERS) return lights;
    const [near, far] = [light.x - light.facing * 60, light.x + light.facing * light.reach];
    return [...lights, { x1: Math.min(near, far), x2: Math.max(near, far), color: WARM_LIGHT, strength: 0.7 }];
  }

  return {
    view,
    remember: () => motion.remember([state.player, ...state.crocodiles, ...state.creatures, ...(state.raft ? [state.raft] : [])]),
    react(event) {
      const { player: at } = state;
      if (event.type === 'respawned') {
        actors.addChild(player.view);
        side.snap(at.x);
        camera.snap(at.y);
      }
      // He sinks behind the surface.
      if (event.type === 'died' && event.cause === 'water') actors.addChildAt(player.view, actors.getChildIndex(water.view));
      showEvent(effects, event, state);
    },
    update(alpha, seconds) {
      time += seconds;
      const shown = motion.at(state.player, alpha);
      if (state.raft?.carries) shown.y += bobbing(time) * Math.max(0, 1 - (state.raft.y - shown.y) / BOBS_WITHIN);
      side.follow(shown.x, seconds);
      camera.follow(shown.y, seconds);
      for (const layer of [scenery.view, actors, bright]) layer.position.set(-side.x, -camera.y);
      sky.view.y = -camera.y;
      sky.scroll(side.x);
      scenery.showFrom(side.x);

      const isSeen = (thing: { x: number; y: number }) => inView({ x: side.x, y: camera.y }, thing, REACH);
      light = lampLight(shown, state.layout, state.charge);
      showWalls(seconds);
      eggs.update(state.eggs, motion, alpha, time, isSeen);
      sheens.update(state.eggs, motion, alpha, time, isSeen);
      crocodiles.update(state.crocodiles, motion, alpha, time, isSeen);
      crocodileEyes.update(state.crocodiles, motion, alpha, time, isSeen);
      creatures.update(state.creatures, motion, alpha, time, isSeen);
      creatureEyes.update(state.creatures, motion, alpha, time, isSeen);
      bulbs.update(state.bulbs, motion, alpha, time, isSeen);
      const lantern = showRaft(alpha);
      water.update(side.x, time, reflections(lantern));
      player.update(state, shown, seconds);
      drowned.visible = shown.deathCause === 'water';
      if (drowned.visible) drawDrowned(drowned, shown, wave(shown.x, time), RESPAWN_SECONDS - state.respawnIn);
      air.update(side.x, time, light);
      lamp.visible = light !== null && player.view.visible;
      if (light) lamp.position.set(light.x + light.facing * 4, light.y);
      invitation.update(time);
      effects.update(seconds);
      const glows = sewerGlows(
        { crocodiles: state.crocodiles.map((c) => motion.at(c, alpha)), creatures: state.creatures.map((c) => motion.at(c, alpha)), bulbs: state.bulbs },
        light,
        lantern,
      );
      lighting.update({ x: side.x, y: camera.y }, light, lantern, state.bulbs, glows);
    },
    destroy() {
      lighting.destroy();
      view.destroy({ children: true });
    },
  };
}

function showEvent(effects: Effects, event: GameEvent, { player }: SewerState) {
  switch (event.type) {
    case 'died':
      if (event.cause === 'water') effects.splash(player.x, WATER_Y, 620);
      else effects.loseLife(player.x, player.y - PLAYER_H / 2);
      // This is what the dark is about.
      if (event.cause === 'battery') effects.popup(player.x, player.y - PLAYER_H - 30, 'Battery empty', ALARM);
      if (event.cause === 'croc') effects.burst(player.x, player.y - 40, 0x2f6fe0, 22, 420);
      if (event.cause === 'creature') effects.burst(player.x, player.y - 60, LIZARD, 20, 380);
      break;
    case 'bounced':
      effects.hit(event.x, event.y, 0xd6f0a0);
      break;
    case 'hatched':
      effects.burst(event.x, event.y - 18, 0xf7f0d2, 18, 360);
      break;
    case 'creatureGone':
      effects.burst(event.x + event.facing * 20, event.y - 15, LIZARD, 16, 300);
      break;
    case 'bulbCaught': {
      const above = player.y - PLAYER_H - 20;
      effects.winLife(event.x, above + 25);
      effects.popup(event.x, above, `+${pointsFor(event)}`, AMBER);
      break;
    }
    case 'wallFound':
      for (const up of [30, 85, 140]) effects.burst(event.x, event.y - up, BRICK_DUST, 7, 210);
      break;
    case 'gateLocked':
      effects.sparks(event.x, STREET_Y + 34, 0xffe9b0, 14, 300);
      effects.popup(event.x - 120, HATCH_Y + 40, 'Locked', AMBER);
      break;
  }
}

/** At the ladder to the house that the key fits, below its number. */
function createInvitation(x: number) {
  const view = new Container();
  const label = createText({ fontSize: 21, fontWeight: 'bold', fill: LIVE_GREEN, stroke: { color: 0x120c1c, width: 5 } });
  label.text = 'Climb';
  label.anchor.set(0.5);
  label.position.set(63, tierFloor(0) - 64);
  const arrow = new Graphics().poly([0, -18, 17, 2, 6, 2, 6, 18, -6, 18, -6, 2, -17, 2]).fill(LIVE_GREEN).stroke({ width: 3, color: 0x120c1c });
  view.addChild(label, arrow);
  view.x = x;
  return { view, update: (time: number) => void arrow.position.set(-46, tierFloor(0) - 62 + 7 * Math.sin(time * 5)) };
}
