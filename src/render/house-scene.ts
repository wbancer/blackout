import { Container, Graphics } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { pointsFor, type GameEvent } from '../sim/game';
import type { Enemy } from '../sim/house/enemies/step';
import { corridorFloor } from '../sim/house/layout';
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
import { createCamera } from './camera';
import { drawChewing, socketY } from './corridor';
import { createEffects, type Effects } from './effects';
import { createHouseView } from './house';
import { createMotion } from './motion';
import { ALARM, AMBER, CREAM, LIVE_GREEN } from './paint';
import { createPlayerView } from './player-view';
import type { Scene } from './scene';

const DUST = 0xc9cdd6;
const VENOM = 0x9be04a;
/** Between two flakes that fall from a chewed connection. */
const CRUMB_SECONDS = 0.05;

/** The dark that comes over the house when the battery is empty, and how fast it does. */
const GLOOM = 0.72;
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

/** Everything that belongs to one house: its picture, the city behind it, all that moves in it, and the camera. */
export function createHouseScene(state: HouseState): Scene {
  const { height } = state.layout;
  const backdrop = createBackdrop(height);
  const house = createHouseView(state);
  const chewing = new Graphics();
  const tvs = createPictures(drawTv);
  const webs = new Graphics();
  const enemies = createPictures(drawEnemy);
  const gloom = new Graphics().rect(0, 0, WORLD_W, height).fill(0x04060e);
  gloom.alpha = 0;
  const player = createPlayerView();
  const effects = createEffects();
  const camera = createCamera(height, state.player.y);
  const level = new Container();
  level.addChild(house.view, chewing, tvs.view, enemies.view, gloom, player.view, webs, effects.view);
  const view = new Container();
  view.addChild(backdrop.view, level);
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
    for (const { kind, x, y } of state.enemies) if (kind === 'spark') effects.burst(x, y, Math.random() < 0.5 ? 0xfff27a : 0x9ff0ff, 2, 170);
  }

  return {
    view,
    // A bat that is away will come from somewhere else.
    remember: () => motion.remember([state.player, ...state.enemies.filter((e) => e.mode !== 'away'), ...state.tvs]),
    react(event) {
      if (event.type === 'respawned') camera.snap(state.player.y);
      showEvent(effects, event, state);
    },
    update(alpha, seconds) {
      time += seconds;
      const shown = motion.at(state.player, alpha);
      camera.follow(shown.y, seconds);
      level.y = -camera.y;
      backdrop.scroll(camera.y);
      house.update(state, seconds);
      showChewing();
      tvs.update(state.tvs, motion, alpha, time);
      enemies.update(state.enemies, motion, alpha, time);
      showWebs(shown);
      leaveTrail();
      const isDark = state.player.deathCause === 'battery';
      gloom.alpha = approach(gloom.alpha, isDark ? GLOOM : 0, (GLOOM * seconds) / GLOOM_SECONDS);
      player.update(state, shown, state.wiring);
      // In a web he leans from side to side.
      if (webHolding(state)) player.view.rotation = 0.13 * shown.facing + 0.03 * Math.sin(time * 30);
      effects.update(seconds);
    },
    destroy: () => view.destroy({ children: true }),
  };
}

function showEvent(effects: Effects, event: GameEvent, { player }: HouseState) {
  // Points without a place of their own rise from the player.
  const at = 'y' in event ? event : player;
  const above = at.y - PLAYER_H - 20;
  switch (event.type) {
    case 'electrocuted':
      effects.zap(event.x, event.y, (g) => drawSkeleton(g, event.kind, event.facing));
      effects.burst(event.x, event.y - 20, 0xffffff, 22, 480);
      break;
    case 'socketLost':
      effects.burst(event.x, socketY(corridorFloor(event.corridor), event.side), AMBER, 16, 380);
      break;
    case 'stomped':
      effects.burst(event.x, event.y - 20, CREAM, 8);
      break;
    case 'kicked':
      effects.burst(event.x, event.y - 15, CREAM, 14, 380);
      break;
    case 'grabbed':
      effects.burst(event.x, event.y - PLAYER_H, 0xc9a4f5, 14, 320);
      break;
    case 'webTorn':
      effects.burst(event.x, event.y - 25, 0xffffff, 18, 320);
      break;
    case 'died':
      if (event.cause === 'spark') {
        effects.zap(player.x, player.y, (g) => drawPlayerBones(g, player.facing), PLAYER_H / 2);
        effects.burst(player.x, player.y - 40, 0xffffff, 26, 520);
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
      effects.burst(event.x, event.y - 50, 0xffe066, 26, 480);
      effects.popup(event.x, above, '+1 life', LIVE_GREEN);
      break;
  }
  const points = pointsFor(event);
  if (points > 0) effects.popup(at.x, above, `+${points}`, AMBER);
}
