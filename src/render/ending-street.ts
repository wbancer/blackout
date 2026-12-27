import { Container, type FillGradient, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import { LIVE_STROKES } from './corridor';
import { AMBER, CABLE, CABLE_LIVE, drawGlow, drawStrip, shade, verticalFade } from './paint';

/** Where the houses stand. */
export const GROUND_Y = 810;
/** Along it the cable runs from house to house, just below them. */
const CABLE_Y = GROUND_Y + 22;
const KERB_Y = GROUND_Y + 58;
const ROAD_Y = KERB_Y + 10;
const PAVEMENT = 0x3a3f50;
const ROAD = 0x1b1e2b;

let wetRoad: FillGradient | undefined;

/** Pavement and wet road, and the cable that is laid but dead. */
export function drawStreet(xs: number[]): Graphics {
  const g = new Graphics();
  g.rect(0, GROUND_Y, WORLD_W, KERB_Y - GROUND_Y).fill(PAVEMENT).rect(0, GROUND_Y, WORLD_W, 3).fill(shade(PAVEMENT, 0.18));
  for (let x = 48; x < WORLD_W; x += 96) g.rect(x, GROUND_Y + 3, 1.6, KERB_Y - GROUND_Y - 3);
  g.fill(shade(PAVEMENT, -0.3));
  g.rect(0, KERB_Y, WORLD_W, 10).fill(0x6b7288).rect(0, KERB_Y + 7, WORLD_W, 3).fill(0x3e4457);
  wetRoad ??= verticalFade(shade(ROAD, 0.05), 1, shade(ROAD, -0.45), 1);
  g.rect(0, ROAD_Y, WORLD_W, WORLD_H - ROAD_Y).fill(wetRoad);
  traceCable(g, xs, WORLD_W);
  g.stroke({ width: 6, color: CABLE });
  for (const x of xs) g.roundRect(x - 9, CABLE_Y - 9, 18, 18, 4);
  return g.fill(0x20232c).stroke({ width: 3, color: AMBER });
}

/** What a lit house throws on the pavement in front of it. */
export const createDoorLight = (x: number, slot: number): Graphics =>
  new Graphics().poly([x - 0.4 * slot, GROUND_Y, x + 0.4 * slot, GROUND_Y, x + 0.48 * slot, KERB_Y, x - 0.48 * slot, KERB_Y]).fill({ color: 0xffb95e, alpha: 0.36 });

/** Strips of the road, in each of which the houses are mirrored a bit to one side. */
const STRIPS = 26;
/** So much flatter they are there. */
const SQUASH = 0.4;

/** The houses upside down in the wet road, broken by its ripples. `houses` is their picture, down to the ground. */
export function createReflection(houses: Texture) {
  const view = new Container();
  const h = (WORLD_H - ROAD_Y) / STRIPS;
  const parts = Array.from({ length: STRIPS }, (_, i) => {
    const source = h / SQUASH;
    const part = new Texture({ source: houses.source, frame: new Rectangle(0, GROUND_Y - (i + 1) * source, WORLD_W, source) });
    const strip = new Sprite(part);
    strip.scale.y = -SQUASH;
    strip.y = ROAD_Y + (i + 1) * h;
    strip.alpha = 0.42 * (1 - 0.75 * (i / STRIPS));
    strip.blendMode = 'add';
    return strip;
  });
  view.addChild(...parts);
  return {
    view,
    update(time: number) {
      // The nearer, the wider the ripples.
      parts.forEach((strip, i) => (strip.x = (1.5 + 0.35 * i) * Math.sin(i * 1.35 - time * 1.6) + 1.5 * Math.sin(i * 3.7 + time * 2.7)));
    },
    destroy() {
      for (const { texture } of parts) texture.destroy();
    },
  };
}

/** The way of the cable from the left up to `end`, with a branch to every house on it. */
function traceCable(g: Graphics, xs: number[], end: number) {
  g.moveTo(0, CABLE_Y).lineTo(end, CABLE_Y);
  for (const x of xs) if (x <= end) g.moveTo(x, CABLE_Y).lineTo(x, GROUND_Y);
}

/** The live part of the cable, and what runs along it in front. */
export function drawStreetCurrent(g: Graphics, xs: number[], head: number, seconds: number): void {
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
