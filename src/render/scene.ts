import { Container, Graphics } from 'pixi.js';
import { pointsFor, type GameEvent } from '../sim/game';
import { RESPAWN_SECONDS } from '../sim/house/death';
import type { Enemy } from '../sim/house/enemies/step';
import { corridorFloor } from '../sim/house/layout';
import type { HouseState } from '../sim/house/step';
import { webHolding } from '../sim/house/web';
import { PLAYER_H, type Player } from '../sim/player';
import { drawBat } from './actors/bat';
import { drawCaterpillar } from './actors/caterpillar';
import { createPictures } from './actors/pictures';
import { drawPlayer } from './actors/player';
import { drawRat } from './actors/rat';
import { drawPlayerBones, drawSkeleton } from './actors/skeleton';
import { drawSpark } from './actors/spark';
import { drawSpider } from './actors/spider';
import { drawTv } from './actors/tv';
import { drawWeb } from './actors/web';
import { createBackdrop } from './backdrop';
import { createCamera } from './camera';
import { drawChewing, socketY } from './corridor';
import { createEffects, ZAP_SECONDS, type Effects } from './effects';
import { createHouseView } from './house';
import { createMotion } from './motion';
import { AMBER, CREAM, LIVE_GREEN } from './paint';

/** Length of one blink of a protected player. */
const BLINK_SECONDS = 0.2;
const DUST = 0xc9cdd6;
const VENOM = 0x9be04a;
/** Between two flakes that fall from a chewed connection. */
const CRUMB_SECONDS = 0.05;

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
export function createScene(state: HouseState) {
  const { height } = state.layout;
  const backdrop = createBackdrop(height);
  const house = createHouseView(state);
  const chewing = new Graphics();
  const tvs = createPictures(drawTv);
  const webs = new Graphics();
  const enemies = createPictures(drawEnemy);
  const player = new Graphics();
  const effects = createEffects();
  const camera = createCamera(height, state.player.y);
  const level = new Container();
  level.addChild(house.view, chewing, tvs.view, enemies.view, player, webs, effects.view);
  const view = new Container();
  view.addChild(backdrop.view, level);
  const motion = createMotion();
  let time = 0;
  let nextCrumb = 0;
  let nextFlake = 0;

  /** Marks the connections that are being chewed. */
  function showChewing({ enemies: all, corridors }: HouseState) {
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

  function showWebs(current: HouseState, shown: Player) {
    webs.clear();
    const holding = webHolding(current);
    for (const web of current.webs) drawWeb(webs, web, web === holding ? shown : null, time);
  }

  function leaveTrail({ enemies: all }: HouseState) {
    if (time < nextFlake) return;
    nextFlake = time + TRAIL_SECONDS;
    for (const { kind, x, y } of all) if (kind === 'spark') effects.burst(x, y, Math.random() < 0.5 ? 0xfff27a : 0x9ff0ff, 2, 170);
  }

  /** In a web he leans from side to side. While the current goes through him, only his bones are seen. */
  function showPlayer(current: HouseState, shown: Player) {
    const { protectedFor, respawnIn } = current;
    drawPlayer(player, shown, current.wiring);
    if (webHolding(current)) player.rotation = 0.13 * shown.facing + 0.03 * Math.sin(time * 30);
    player.alpha = protectedFor % BLINK_SECONDS > BLINK_SECONDS / 2 ? 0.25 : 1;
    player.visible = shown.mode !== 'dead' || shown.deathCause !== 'spark' || respawnIn < RESPAWN_SECONDS - ZAP_SECONDS;
  }

  return {
    view,
    /** To be called before each step of the simulation. A bat that is away will come from somewhere else. */
    remember: (current: HouseState) =>
      motion.remember([current.player, ...current.enemies.filter((e) => e.mode !== 'away'), ...current.tvs]),
    /** Shows what has just happened. */
    react(event: GameEvent, current: HouseState) {
      if (event.type === 'respawned') camera.snap(current.player.y);
      showEvent(effects, event, current);
    },
    /** `alpha`: how far the display is between the last step and the next one. */
    update(current: HouseState, alpha: number, seconds: number) {
      time += seconds;
      const shown = motion.at(current.player, alpha);
      camera.follow(shown.y, seconds);
      level.y = -camera.y;
      backdrop.scroll(camera.y);
      house.update(current, seconds);
      showChewing(current);
      tvs.update(current.tvs, motion, alpha, time);
      enemies.update(current.enemies, motion, alpha, time);
      showWebs(current, shown);
      leaveTrail(current);
      showPlayer(current, shown);
      effects.update(seconds);
    },
    /** Shared gradients are kept: `destroy(true)` would take them away from the next scene. */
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
      } else if (event.cause === 'spider') effects.burst(player.x, player.y - 40, VENOM, 26, 380);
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
