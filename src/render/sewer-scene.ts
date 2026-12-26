import { Container, Graphics, type Renderer } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { lampLight, type Light } from '../sim/sewer/lamp';
import { HATCH_Y, SEWER_H, STREET_Y, tierFloor, WALL_W } from '../sim/sewer/layout';
import type { SewerState } from '../sim/sewer/step';
import { createCamera, createSideCamera } from './camera';
import { createDarkness } from './darkness';
import { createEffects } from './effects';
import { BAR_H } from './bar';
import { createMotion } from './motion';
import { AMBER, createText, drawGlow, LIVE_GREEN } from './paint';
import { createPlayerView } from './player-view';
import type { Scene } from './scene';
import { createSky, createStreet, createStreetHouse } from './street';
import { createTunnels, drawWall, drawWallOutline, PIECE_W } from './sewer';
import { createWater } from './water';

/** Masonry shown past both ends. */
const BEYOND = 70;
/** Seconds in which a wall lights up or fades to an outline. */
const FADE_SECONDS = 0.25;
const BRICK_DUST = 0xe0a184;

/** Everything that belongs to one sewer: tunnels, street, water, all that moves, the light, and the camera. */
export function createSewerScene(state: SewerState, renderer: Renderer): Scene {
  const { width, walls, houses, goal } = state.layout;
  const sky = createSky(width);
  const pieces = Array.from({ length: Math.ceil(width / PIECE_W) }, (_, i) => {
    const view = new Container();
    view.addChild(createTunnels(i, state.layout), createStreet(i, houses));
    return { view, left: i * PIECE_W, right: (i + 1) * PIECE_W };
  });
  const buildings = houses.map((h) => ({ view: createStreetHouse(h, h === goal), left: h.x - 330, right: h.x + 480 }));
  const wallViews = walls.map(() => null as WallView | null);
  const water = createWater();
  const player = createPlayerView(true);
  const effects = createEffects();
  const darkness = createDarkness(renderer, state.layout);
  const lamp = new Graphics();
  drawGlow(lamp, 0, 0, 34, 0xfff1c4);
  lamp.blendMode = 'add';
  const invitation = createInvitation(goal.x, goal.number);

  const side = createSideCamera(width, state.player.x, BEYOND);
  const camera = createCamera(SEWER_H, state.player.y, -BAR_H);
  /** Below the darkness, and above it. */
  const [level, bright] = [new Container(), new Container()];
  const found = new Container();
  level.addChild(...pieces.map((p) => p.view), ...buildings.map((b) => b.view), water.view, player.view);
  bright.addChild(water.glints, found, darkness.beam, lamp, invitation.view, effects.view);
  const view = new Container();
  view.addChild(sky.view, level, darkness.dark, bright);
  const motion = createMotion();
  let time = 0;

  /** Draws the walls found so far, bright where the light falls. Nothing gives away the others. */
  function showWalls(light: Light | null, seconds: number) {
    state.found.forEach((isFound, i) => {
      if (!isFound) return;
      const wall = (wallViews[i] ??= createWallView(walls[i]!, found));
      wall.update(light?.wall === i ? light : null, seconds);
    });
  }

  return {
    view,
    remember: () => motion.remember([state.player]),
    react(event) {
      const { player: at } = state;
      switch (event.type) {
        case 'respawned':
          side.snap(at.x);
          camera.snap(at.y);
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
      side.follow(shown.x, seconds);
      camera.follow(shown.y, seconds);
      for (const c of [level, bright]) c.position.set(-side.x, -camera.y);
      sky.view.y = -camera.y;
      sky.scroll(side.x);
      for (const { view: part, left, right } of [...pieces, ...buildings]) part.visible = right > side.x && left < side.x + WORLD_W;

      const light = lampLight(shown, state.layout);
      showWalls(light, seconds);
      water.update(side.x, time);
      player.update(state, shown);
      darkness.update(side.x, camera.y, light);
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
  for (let i = 0; i < 4; i++) shade.rect(wall.x + (i * WALL_W) / 4, wall.y, WALL_W / 4, wall.h).fill({ color: 0x120c1c, alpha: 0.13 * i });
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
