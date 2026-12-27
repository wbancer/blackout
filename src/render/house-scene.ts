import { Container, Graphics, type Renderer } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { pointsFor, type GameEvent } from '../sim/game';
import { LEAD } from '../sim/house/enemies/spark';
import type { Enemy } from '../sim/house/enemies/step';
import { CABLE_H, corridorFloor, CORRIDOR_H, HOUSE_LEFT, HOUSE_RIGHT, MAINS_X, SLAB_H } from '../sim/house/layout';
import type { HouseState } from '../sim/house/step';
import { webHolding } from '../sim/house/web';
import { approach, PLAYER_H, type Player } from '../sim/player';
import { drawBat } from './actors/bat';
import { drawCaterpillar } from './actors/caterpillar';
import { createPictures } from './actors/pictures';
import { drawRat } from './actors/rat';
import { drawPlayerBones, drawSkeleton } from './actors/skeleton';
import { drawSpark } from './actors/spark';
import { drawSpider } from './actors/spider';
import { drawTv } from './actors/tv';
import { drawWeb } from './actors/web';
import { createBackdrop } from './backdrop';
import { createCamera, inView } from './camera';
import { drawChewing } from './corridor';
import { createEffects, type Effects } from './effects';
import { branchFill, createLiveClock, PULSE_SECONDS, shakeAt, STILL } from './going-live';
import { createHouseView } from './house';
import { createHouseLighting } from './house-lighting';
import { roomLights } from './house-lights';
import { houseLook } from './house-look';
import type { Quality } from './light-map';
import { createMotion } from './motion';
import { ALARM, AMBER, CABLE_LIVE, CREAM } from './paint';
import { createPlayerView } from './player-view';
import type { Scene } from './scene';
import { ROOF_Y } from './shell';
import { socketY } from './socket';

const DUST = 0xc9cdd6;
const PLASTER_DUST = 0x9298ad;
const VENOM = 0x9be04a;
const HOT_PINK = 0xffc4f3;
/** Between two flakes that fall from a chewed connection. */
const CRUMB_SECONDS = 0.05;

/** The dark that comes over the house when the battery is empty, and how fast it does. */
const GLOOM = 0.6;
const GLOOM_SECONDS = 0.25;

/** Between two glowing flakes that a spark leaves behind. */
const TRAIL_SECONDS = 0.025;

function drawEnemy(g: Graphics, enemy: Readonly<Enemy>, time: number) {
  switch (enemy.kind) {
    case 'caterpillar':
      return drawCaterpillar(g, enemy, time);
    case 'rat':
      return drawRat(g, enemy, time);
    case 'spider':
      return drawSpider(g, enemy, time);
    case 'bat':
      return drawBat(g, enemy, time);
    case 'spark':
      return drawSpark(g, enemy, time);
  }
}

/** How far around their place things are drawn: a spark shows its way ahead, and a spider hangs from the ceiling. */
const reachOf = (kind: Enemy['kind'] | undefined) => (kind === 'spark' ? LEAD + 60 : CORRIDOR_H + 20);

/** The city goes on so far behind the edges of the house, which shakes at times. */
const SHAKE_ROOM = 9;

/** Everything that belongs to one house: its picture, the city behind it, all that moves in it, the light, and the camera. `shakes`: when a corridor goes live. */
export function createHouseScene(state: HouseState, renderer: Renderer, quality: Quality, shakes: boolean): Scene {
  const { height } = state.layout;
  const backdrop = createBackdrop(height, { x1: HOUSE_LEFT + SHAKE_ROOM, x2: HOUSE_RIGHT - SHAKE_ROOM, top: ROOF_Y });
  const house = createHouseView(state, houseLook(state.def));
  const lighting = createHouseLighting(renderer, state, quality);
  const clock = createLiveClock();
  const chewing = new Graphics();
  const tvs = createPictures(drawTv);
  const webs = new Graphics();
  const enemies = createPictures(drawEnemy);
  const gloom = new Graphics().rect(0, 0, WORLD_W, height).fill(0x04060e);
  gloom.alpha = 0;
  const player = createPlayerView();
  const effects = createEffects();
  const camera = createCamera(height, state.player.y);
  lighting.shining.addChild(house.shine, effects.shine);
  /** The house, what moves in it, and what is in full light at any time. */
  const [scenery, actors, bright] = [new Container(), new Container(), new Container()];
  scenery.addChild(house.scenery);
  actors.addChild(house.wiring, chewing, tvs.view, enemies.view, gloom, player.view);
  bright.addChild(webs, effects.view, house.signs);
  const view = new Container();
  view.addChild(backdrop.view, scenery, lighting.far, actors, lighting.near, lighting.halos, bright);
  const motion = createMotion();
  let time = 0;
  let nextCrumb = 0;
  let nextFlake = 0;

  /** Marks the connections that are being chewed. */
  function showChewing() {
    const { enemies: all, corridors } = state;
    chewing.clear();
    const crumbs = time >= nextCrumb;
    if (crumbs) nextCrumb = time + CRUMB_SECONDS;
    for (const enemy of all) {
      if (!('socket' in enemy) || enemy.socket === null) continue;
      const { x, side } = corridors[enemy.corridor]!.sockets[enemy.socket]!;
      const floor = corridorFloor(enemy.corridor);
      drawChewing(chewing, x, floor, side, time);
      if (crumbs) effects.burst(x, socketY(floor, side) + (side === 'down' ? -16 : 16), Math.random() < 0.5 ? AMBER : CREAM, 1, 300);
    }
  }

  function showWebs(shown: Player) {
    webs.clear();
    const holding = webHolding(state);
    for (const web of state.webs) drawWeb(webs, web, web === holding ? shown : null, time);
  }

  function leaveTrail() {
    if (time < nextFlake) return;
    nextFlake = time + TRAIL_SECONDS;
    for (const { kind, x, y } of state.enemies) if (kind === 'spark') effects.sparks(x, y, Math.random() < 0.5 ? 0xfff27a : 0x9ff0ff, 2, 170);
  }

  /** Follows the current that runs through corridors which have just gone live, with sparks and dust where it arrives. */
  function showCurrent(seconds: number) {
    clock.update(state.corridors, seconds);
    clock.ages.forEach((age, c) => {
      if (age === null || age - seconds > PULSE_SECONDS) return;
      const floor = corridorFloor(c);
      const { sockets } = state.corridors[c]!;
      for (const { x, side } of sockets) {
        const isFull = (at: number) => branchFill(at, x, CABLE_H) === 1;
        if (isFull(age) && !isFull(age - seconds)) effects.sparks(x, socketY(floor, side), HOT_PINK, 9, 330);
      }
      if (age < PULSE_SECONDS || age - seconds >= PULSE_SECONDS) return;
      for (const x of MAINS_X) effects.sparks(x, floor - CABLE_H, CABLE_LIVE, 10, 300);
      effects.sparks((MAINS_X[0] + MAINS_X[1]) / 2, floor - CABLE_H, HOT_PINK, 22, 420);
      // The shock goes through the ceiling, and through the floor to the one below.
      for (const { x, y, w, h } of state.layout.rooms) {
        if (y + h === floor - CORRIDOR_H) effects.dust(x, x + w, y + h, PLASTER_DUST);
        if (y === floor) effects.dust(x + SLAB_H, x + w - SLAB_H, y + SLAB_H, PLASTER_DUST);
      }
    });
  }

  return {
    view,
    // A bat that is away will come from somewhere else.
    remember: () => motion.remember([state.player, ...state.enemies.filter((e) => e.mode !== 'away'), ...state.tvs]),
    react(event) {
      if (event.type === 'respawned') camera.snap(state.player.y);
      if (event.type === 'socketConnected') player.connect(event.side);
      showEvent(effects, event, state);
    },
    update(alpha, seconds) {
      time += seconds;
      const shown = motion.at(state.player, alpha);
      camera.follow(shown.y, seconds);
      showCurrent(seconds);
      showChewing();
      const isSeen = (thing: { x: number; y: number; kind?: Enemy['kind'] }) => inView({ x: 0, y: camera.y }, thing, reachOf(thing.kind));
      tvs.update(state.tvs, motion, alpha, time, isSeen);
      enemies.update(state.enemies, motion, alpha, time, isSeen);
      showWebs(shown);
      leaveTrail();
      const isDark = state.player.deathCause === 'battery';
      gloom.alpha = approach(gloom.alpha, isDark ? GLOOM : 0, (GLOOM * seconds) / GLOOM_SECONDS);
      // Drawn even where nothing is seen of it, it would cost as much as when it is black.
      gloom.visible = gloom.alpha > 0;
      player.update(state, shown, seconds, state.wiring);
      // In a web he leans from side to side.
      if (webHolding(state)) player.view.rotation = 0.13 * shown.facing + 0.03 * Math.sin(time * 30);
      effects.update(seconds);
      const ages = clock.ages;
      const shake = shakes ? shakeAt(Math.min(...ages.map((age) => age ?? Infinity))) : STILL;
      const seen = { x: -shake.x, y: camera.y - shake.y };
      for (const layer of [scenery, actors, bright]) layer.position.set(-seen.x, -seen.y);
      backdrop.scroll(camera.y, time);
      const lights = roomLights(state, ages);
      house.update(state, ages, lights, camera.y, time, seconds);
      lighting.update(state, ages, lights, effects.flashes(), seen, gloom.alpha / GLOOM, time);
    },
    destroy() {
      lighting.destroy();
      view.destroy({ children: true });
    },
  };
}

function showEvent(effects: Effects, event: GameEvent, { player }: HouseState) {
  // Points without a place of their own rise from the player, and so do those for a catch, to leave his head free.
  const at = 'y' in event && event.type !== 'tvCaught' ? event : player;
  const above = at.y - PLAYER_H - 20;
  switch (event.type) {
    case 'electrocuted':
      effects.zap(event.x, event.y, (g) => drawSkeleton(g, event.kind, event.facing));
      effects.sparks(event.x, event.y - 20, 0xffffff, 22, 480);
      break;
    case 'socketLost':
      effects.burst(event.x, socketY(corridorFloor(event.corridor), event.side), AMBER, 16, 380);
      break;
    case 'stomped':
      effects.hit(event.x, event.y - 14, CREAM);
      break;
    case 'kicked':
      effects.hit(event.x, event.y - 15, CREAM);
      effects.burst(event.x, event.y - 15, CREAM, 6, 380);
      break;
    case 'grabbed':
      effects.burst(event.x, event.y - PLAYER_H, 0xc9a4f5, 14, 320);
      break;
    case 'webTorn':
      effects.burst(event.x, event.y - 25, 0xffffff, 18, 320);
      break;
    case 'died':
      effects.loseLife(player.x, player.y - PLAYER_H / 2);
      if (event.cause === 'spark') {
        effects.zap(player.x, player.y, (g) => drawPlayerBones(g, player.facing), PLAYER_H / 2);
        effects.sparks(player.x, player.y - 40, 0xffffff, 26, 520);
      } else if (event.cause === 'battery') effects.popup(player.x, above, 'Battery empty', ALARM);
      else if (event.cause === 'spider') effects.burst(player.x, player.y - 40, VENOM, 26, 380);
      break;
    case 'ratFell':
      effects.burst(event.x, event.y, DUST, 18, 300);
      break;
    case 'tvAwake':
      effects.burst(event.x, event.y + 20, 0x8fe3ff, 14, 320);
      break;
    case 'tvCaught':
      effects.winLife(at.x, above + 25);
      break;
  }
  const points = pointsFor(event);
  if (points > 0) effects.popup(at.x, above, `+${points}`, AMBER);
}
