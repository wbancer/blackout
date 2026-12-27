import { Container, Graphics, RenderTexture, Sprite, type Renderer } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { HouseDef } from '../sim/house/def';
import { createPlayer, type Player } from '../sim/player';
import { drawPlayer } from './actors/player';
import { createPoser } from './actors/pose';
import { createBackdrop } from './backdrop';
import { createBloom } from './bloom';
import { createEndingHouse } from './ending-house';
import { cityShare, currentAt, jumpAt, litRooms } from './ending-plan';
import { createDoorLight, createReflection, drawStreet, drawStreetCurrent, GROUND_Y } from './ending-street';
import type { Quality } from './light-map';
import { drawGlow } from './paint';
import type { Scene } from './scene';

/** Raises the city, and the moon with it, over the roofs. */
const SKY_SCROLL = 640;
/** Of all windows of the city, so many can have light. */
const CITY_LIT = 0.38;
/** The electrician stands on the road. */
const MAN = { x: WORLD_W / 2, y: 978, scale: 1.45 };
const JUMP_H = 95;
/** Fall speed that he looks as if he had, all the way: arms up. */
const LEAP = 300;
const WARM = 0xffd27a;
/** For the signs over the roofs, and their halos. */
const ROOF_ROOM = 110;

/** A wet street at night with all houses of the game, which light up one after the other. Everything follows from the time. */
export function createEndingScene(houses: readonly HouseDef[], renderer: Renderer, quality: Quality): Scene {
  const slot = WORLD_W / houses.length;
  const houseX = (index: number) => (index + 0.5) * slot;
  const xs = houses.map((_, i) => houseX(i));
  const buildings = houses.map((def, i) => createEndingHouse(def, xs[i]!, GROUND_Y, slot));
  // Eight whole houses are much to draw, and they change only when a room lights up: so there is a picture of them, which
  // is also what the road mirrors and what gives the halos.
  const row = new Container();
  row.addChild(...buildings.map((b) => b.view));
  const picture = RenderTexture.create({ width: WORLD_W, height: GROUND_Y, resolution: 1, antialias: true });
  const reflection = createReflection(picture);
  /** Around the roof of a house, behind all of them. */
  const glows = buildings.map(({ roof }, i) => {
    const g = new Graphics();
    drawGlow(g, xs[i]!, roof + 0.3 * slot, 0.8 * slot, WARM);
    return g;
  });
  const doorLights = xs.map((x) => createDoorLight(x, slot));
  const current = new Graphics();
  const man = createMan();
  const backdrop = createBackdrop(WORLD_H, undefined, CITY_LIT);
  const bloom = createBloom(renderer, quality, { y1: Math.min(...buildings.map((b) => b.roof)) - ROOF_ROOM });
  const shining = new Sprite(picture);
  shining.alpha = 0.22;
  const cable = new Graphics(current.context);
  cable.alpha = 0.5;
  const doorHalos = doorLights.map((g) => new Graphics(g.context));
  bloom.shining.addChild(shining, ...doorHalos, cable);
  const view = new Container();
  view.addChild(backdrop.view, ...glows, drawStreet(xs), ...doorLights, reflection.view, new Sprite(picture), current, bloom.halos, man.view);

  function draw(seconds: number, passed: number) {
    backdrop.scroll(SKY_SCROLL, seconds);
    backdrop.light(Math.ceil(backdrop.groups * cityShare(houses.length, seconds)));
    const lit = houses.map(({ rooms }, i) => litRooms(rooms.length, i, seconds));
    const hasChanged = buildings.map((b, i) => b.light(lit[i]!)).includes(true);
    lit.forEach((count, i) => {
      const share = count / houses[i]!.rooms.length;
      glows[i]!.alpha = 0.6 * share;
      doorLights[i]!.alpha = doorHalos[i]!.alpha = share;
    });
    const sharpness = renderer.resolution * view.worldTransform.a;
    if (picture.source.resolution !== sharpness) picture.source.resize(WORLD_W, GROUND_Y, sharpness);
    else if (!hasChanged) return show(seconds, passed);
    renderer.render({ container: row, target: picture, clear: true, clearColor: [0, 0, 0, 0] });
    show(seconds, passed);
  }

  function show(seconds: number, passed: number) {
    const head = Math.min(houseX(currentAt(seconds)), WORLD_W + 200);
    drawStreetCurrent(current, xs, head, seconds);
    reflection.update(seconds);
    man.update(JUMP_H * jumpAt(seconds), head < MAN.x ? -1 : 1, passed);
    bloom.update(0, 0);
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
      bloom.destroy();
      reflection.destroy();
      view.destroy({ children: true });
      row.destroy({ children: true });
      picture.destroy(true);
    },
  };
}

/** The electrician, with his shadow and his image in the wet road. */
function createMan() {
  const view = new Container();
  view.position.set(MAN.x, MAN.y);
  view.scale.set(MAN.scale);
  const [shadow, man] = [new Graphics().ellipse(0, 0, 24, 5).fill({ color: 0x05060c, alpha: 0.6 }), new Graphics()];
  const image = new Graphics(man.context);
  image.alpha = 0.22;
  view.addChild(image, shadow, man);
  const poser = createPoser();
  return {
    view,
    update(height: number, facing: -1 | 1, seconds: number) {
      const player: Player = { ...createPlayer(0, -height / MAN.scale), mode: height > 0 ? 'air' : 'ground', vy: LEAP, facing };
      drawPlayer(man, player, poser.update(player, seconds, false));
      image.position.set(man.x, -man.y);
      image.scale.set(man.scale.x, -0.8 * man.scale.y);
      // The higher he is, the smaller.
      shadow.scale.set(1 - (0.4 * height) / JUMP_H);
    },
  };
}
