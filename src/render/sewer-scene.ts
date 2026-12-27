import { Container, Graphics, type Renderer } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { pointsFor } from '../sim/game';
import { RESPAWN_SECONDS } from '../sim/life';
import { PLAYER_H } from '../sim/player';
import { isOver } from '../sim/sewer/crocodile';
import { isEggLit, type Egg } from '../sim/sewer/egg';
import { lampLight, type Light } from '../sim/sewer/lamp';
import { HATCH_Y, SEWER_H, STREET_Y, tierFloor, TIERS, WALL_W, WATER_Y } from '../sim/sewer/layout';
import type { SewerState } from '../sim/sewer/step';
import { drawBulb } from './actors/bulb';
import { drawCreature, drawCreatureEyes } from './actors/creature';
import { drawCrocodile, drawCrocodileEyes } from './actors/crocodile';
import { drawEgg, drawEggSheen } from './actors/egg';
import { createPictures } from './actors/pictures';
import { drawDrowned } from './actors/player';
import { bobbing, drawFerryRope, drawRaft, drawRaftLights, lanternOf } from './actors/raft';
import { BAR_H } from './bar';
import { createCamera, createSideCamera } from './camera';
import { createDarkness } from './darkness';
import { createEffects } from './effects';
import type { Quality } from './light-map';
import { createMotion } from './motion';
import { ALARM, AMBER, createText, drawGlow, LIVE_GREEN } from './paint';
import { createPlayerView } from './player-view';
import type { Scene } from './scene';
import { createTunnels, drawGap, drawWall, drawWallOutline, GAP_H, PIECE_W } from './sewer';
import { createSky, createStreet, createStreetHouse } from './street';
import { createWater, wave, type Reflected } from './water';

/** Masonry shown past both ends. */
const BEYOND = 70;
/** Seconds in which a wall lights up or fades to an outline. */
const FADE_SECONDS = 0.25;
const BRICK_DUST = 0xe0a184;
const LIZARD = 0xb6e04a;
const SPRAY = 0xbfe2ff;
/** Within this height above the deck he bobs with the raft, the less the higher. */
const BOBS_WITHIN = 30;

/** Everything that belongs to one sewer: tunnels, street, water, all that moves, the light, and the camera. */
export function createSewerScene(state: SewerState, renderer: Renderer, quality: Quality): Scene {
  const { width, walls, houses, goal, crossing } = state.layout;
  const sky = createSky(width);
  const pieces = Array.from({ length: Math.ceil(width / PIECE_W) }, (_, i) => {
    const view = new Container();
    view.addChild(createTunnels(i, state.layout), createStreet(i, houses));
    return { view, left: i * PIECE_W, right: (i + 1) * PIECE_W };
  });
  const buildings = houses.map((h) => ({ view: createStreetHouse(h, h === goal), left: h.x - 330, right: h.x + 480 }));
  /** Dark openings in the walls found so far. */
  const gaps = new Graphics();
  const wallViews = walls.map(() => null as WallView | null);
  const water = createWater();
  const [rope, raft, raftLights, drowned] = [new Graphics(), new Graphics(), new Graphics(), new Graphics()];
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
  const darkness = createDarkness(renderer, state.layout, quality);
  const lamp = new Graphics();
  drawGlow(lamp, 0, 0, 34, 0xfff1c4);
  lamp.blendMode = 'add';
  const invitation = createInvitation(goal.x, goal.number);

  const side = createSideCamera(width, state.player.x, BEYOND);
  const camera = createCamera(SEWER_H, state.player.y, -BAR_H);
  /** Below the darkness, and above it. */
  const [level, bright] = [new Container(), new Container()];
  const found = new Container();
  level.addChild(...pieces.map((p) => p.view), ...buildings.map((b) => b.view), rope, water.view, raft, gaps, eggs.view, crocodiles.view, creatures.view, player.view);
  bright.addChild(water.bright, raftLights, drowned, found, sheens.view, crocodileEyes.view, creatureEyes.view, bulbs.view, darkness.beam, lamp, invitation.view, effects.view);
  const view = new Container();
  view.addChild(sky.view, level, darkness.dark, bright);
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
    drawRaft(raft, shown, time);
    drawRaftLights(raftLights, shown, time);
    return lanternOf(shown, time);
  }

  /** What the water mirrors: the lantern, and what the headlamp shines on. */
  function reflections(lantern: { x: number } | null): Reflected[] {
    const lights = lantern ? [{ x1: lantern.x - 75, x2: lantern.x + 75, strength: 0.8 }] : [];
    if (light?.tier !== TIERS) return lights;
    const [near, far] = [light.x - light.facing * 60, light.x + light.facing * light.reach];
    return [...lights, { x1: Math.min(near, far), x2: Math.max(near, far), strength: 0.7 }];
  }

  return {
    view,
    remember: () => motion.remember([state.player, ...state.crocodiles, ...state.creatures, ...(state.raft ? [state.raft] : [])]),
    react(event) {
      const { player: at } = state;
      switch (event.type) {
        case 'respawned':
          level.addChild(player.view);
          side.snap(at.x);
          camera.snap(at.y);
          break;
        case 'died':
          if (event.cause === 'water') {
            // He sinks behind the surface.
            level.addChildAt(player.view, level.getChildIndex(water.view));
            effects.burst(at.x, WATER_Y, SPRAY, 34, 620);
            effects.burst(at.x, WATER_Y, 0xffffff, 14, 420);
            break;
          }
          if (event.cause === 'battery') {
            // This is what the dark is about.
            effects.popup(at.x, at.y - PLAYER_H - 30, 'Battery empty', ALARM);
            break;
          }
          // His lamp is out, so he would hardly be seen in the dark.
          bright.addChild(player.view);
          if (event.cause === 'croc') effects.burst(at.x, at.y - 40, 0x2f6fe0, 22, 420);
          if (event.cause === 'creature') effects.burst(at.x, at.y - 60, LIZARD, 20, 380);
          break;
        case 'bounced':
          effects.burst(event.x, event.y, 0x9be07a, 10, 260);
          break;
        case 'hatched':
          effects.burst(event.x, event.y - 18, 0xf7f0d2, 18, 360);
          break;
        case 'creatureGone':
          effects.burst(event.x + event.facing * 20, event.y - 15, LIZARD, 16, 300);
          break;
        case 'bulbCaught':
          effects.burst(event.x, event.y - 25, 0xffe066, 26, 480);
          effects.popup(event.x, at.y - PLAYER_H - 20, '+1 life', LIVE_GREEN);
          effects.popup(event.x, at.y - PLAYER_H - 20, `+${pointsFor(event)}`, AMBER);
          break;
        case 'wallFound':
          for (const up of [30, 85, 140]) effects.burst(event.x, event.y - up, BRICK_DUST, 7, 210);
          break;
        case 'gateLocked':
          effects.burst(event.x, STREET_Y + 34, 0xffe9b0, 14, 300);
          effects.popup(event.x - 120, HATCH_Y + 40, 'Locked', AMBER);
          break;
      }
    },
    update(alpha, seconds) {
      time += seconds;
      const shown = motion.at(state.player, alpha);
      if (state.raft?.carries) shown.y += bobbing(time) * Math.max(0, 1 - (state.raft.y - shown.y) / BOBS_WITHIN);
      side.follow(shown.x, seconds);
      camera.follow(shown.y, seconds);
      for (const c of [level, bright]) c.position.set(-side.x, -camera.y);
      sky.view.y = -camera.y;
      sky.scroll(side.x);
      for (const { view: part, left, right } of [...pieces, ...buildings]) part.visible = right > side.x && left < side.x + WORLD_W;

      light = lampLight(shown, state.layout, state.charge);
      showWalls(seconds);
      eggs.update(state.eggs, motion, alpha, time);
      sheens.update(state.eggs, motion, alpha, time);
      crocodiles.update(state.crocodiles, motion, alpha, time);
      crocodileEyes.update(state.crocodiles, motion, alpha, time);
      creatures.update(state.creatures, motion, alpha, time);
      creatureEyes.update(state.creatures, motion, alpha, time);
      bulbs.update(state.bulbs, motion, alpha, time);
      const lantern = showRaft(alpha);
      water.update(side.x, time, reflections(lantern));
      player.update(state, shown, seconds);
      drowned.visible = shown.deathCause === 'water';
      if (drowned.visible) drawDrowned(drowned, shown, wave(shown.x, time), RESPAWN_SECONDS - state.respawnIn);
      darkness.update(side.x, camera.y, light, lantern);
      lamp.visible = light !== null && player.view.visible;
      if (light) lamp.position.set(light.x + light.facing * 4, light.y);
      invitation.update(time);
      effects.update(seconds);
    },
    destroy() {
      darkness.destroy();
      view.destroy({ children: true });
    },
  };
}

type WallView = ReturnType<typeof createWallView>;

function createWallView(wall: SewerState['layout']['walls'][number], parent: Container) {
  const outline = new Graphics();
  drawWallOutline(outline, wall);
  const solid = new Graphics();
  drawWall(solid, wall);
  /** Darker towards the side that the light does not reach. */
  const shade = new Graphics();
  for (let i = 0; i < 4; i++) shade.rect(wall.x + (i * WALL_W) / 4, wall.y, WALL_W / 4, wall.h - GAP_H).fill({ color: 0x120c1c, alpha: 0.13 * i });
  shade.pivot.x = shade.x = wall.x + WALL_W / 2;
  const lit = new Container();
  lit.addChild(solid, shade);
  lit.alpha = 0;
  parent.addChild(outline, lit);
  return {
    update(light: Light | null, seconds: number) {
      const change = seconds / FADE_SECONDS;
      lit.alpha = Math.min(1, Math.max(0, lit.alpha + (light ? 2 * change : -change)));
      outline.alpha = 1 - lit.alpha;
      if (light) shade.scale.x = light.facing;
    },
  };
}

/** Arrow and words at the ladder to the house that the key fits. */
function createInvitation(x: number, number: number) {
  const view = new Container();
  const label = createText({ fontSize: 24, fontWeight: 'bold', fill: LIVE_GREEN, stroke: { color: 0x120c1c, width: 5 } });
  label.text = `House ${number}: climb up`;
  label.anchor.set(0, 0.5);
  label.position.set(40, tierFloor(0) - 62);
  const arrow = new Graphics().poly([0, -18, 17, 2, 6, 2, 6, 18, -6, 18, -6, 2, -17, 2]).fill(LIVE_GREEN).stroke({ width: 3, color: 0x120c1c });
  view.addChild(label, arrow);
  view.x = x;
  return { view, update: (time: number) => void arrow.position.set(-46, tierFloor(0) - 62 + 7 * Math.sin(time * 5)) };
}
