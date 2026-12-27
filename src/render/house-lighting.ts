import { Container, Graphics, GraphicsContext, type Renderer } from 'pixi.js';
import { CABLE_H, corridorFloor, CORRIDOR_H, HOUSE_LEFT, HOUSE_RIGHT, MAINS_X, SLAB_H } from '../sim/house/layout';
import type { HouseState } from '../sim/house/step';
import { createBloom } from './bloom';
import { PULSE_SECONDS, swayAt } from './going-live';
import { SHINE } from './furnishings';
import { houseGlows, type GlowKind, type RoomLight } from './house-lights';
import { createLightMap, type Quality } from './light-map';
import { AMBER, CABLE_LIVE, drawGlow, drawStrip, LIVE_GREEN } from './paint';
import { insideOf, LAMP_H, traceCone } from './room';
import { ROOF_Y } from './shell';
import { socketY } from './socket';

/** What the house is multiplied by where no light falls: dim and bluish. */
const NIGHT = 0x7380a8;
/** The same for a room with its lamps on, away from their cones. */
const LIT_ROOM = 0xe6d8c4;
/** The actors lie under a part of the night only, so that they stand out from the walls. */
const ACTORS_NIGHT = 0.5;
const MOON = 0x7f9cf0;
const WARM = 0xffd9a0;
const LAMPLIGHT = 0xffe6bd;
/** Of live cables: with hardly any green, so that the walls stay magenta where all lights add up. */
const CABLE_LIGHT = 0xff2fc8;

/** How far outside the house its halos are seen. */
const HALO_ROOM = 60;

const GLOWS: Record<GlowKind | 'flash', { radius: number; color: number; alpha: number }> = {
  player: { radius: 190, color: WARM, alpha: 0.75 },
  socket: { radius: 62, color: AMBER, alpha: 0.8 },
  chewing: { radius: 130, color: AMBER, alpha: 1 },
  hatch: { radius: 240, color: LIVE_GREEN, alpha: 1 },
  tv: { radius: 190, color: 0x8fe3ff, alpha: 1 },
  spark: { radius: 230, color: 0xaef0ff, alpha: 1 },
  flash: { radius: 330, color: 0xbff0ff, alpha: 1 },
};
const GLOW_SIZE = 100;
let glowContext: GraphicsContext | undefined;

/** A soft round light, of which there may be many. */
function createGlow(): Graphics {
  if (!glowContext) {
    const g = new Graphics();
    drawGlow(g, 0, 0, GLOW_SIZE, 0xffffff);
    glowContext = g.context;
  }
  return new Graphics(glowContext);
}

/** Light and dark of a house, and the halos of what shines in it. */
export function createHouseLighting(renderer: Renderer, { def, layout, corridors }: HouseState, quality: Quality) {
  const map = createLightMap(renderer, quality);
  const bloom = createBloom(renderer, quality, { x1: HOUSE_LEFT - HALO_ROOM, x2: HOUSE_RIGHT + HALO_ROOM });
  const ground = corridorFloor(layout.rows);
  const night = new Graphics().rect(HOUSE_LEFT, ROOF_Y - SLAB_H, HOUSE_RIGHT - HOUSE_LEFT, ground - ROOF_Y + SLAB_H).fill(NIGHT);

  const constant = new Graphics();
  drawStrip(constant, HOUSE_RIGHT, ROOF_Y - SLAB_H, HOUSE_RIGHT, ground, 80, MOON);
  drawStrip(constant, HOUSE_LEFT, ROOF_Y - SLAB_H, HOUSE_LEFT, ground, 45, MOON);
  drawStrip(constant, HOUSE_LEFT, ROOF_Y - SLAB_H, HOUSE_RIGHT, ROOF_Y - SLAB_H, 40, MOON);
  for (const x of MAINS_X) drawStrip(constant, x, ROOF_Y, x, ground, 62, CABLE_LIVE);

  const cables = corridors.map(({ sockets }, c) => {
    const floor = corridorFloor(c);
    const g = new Graphics();
    // Brighter all over, with the colour of the cable near it.
    g.rect(HOUSE_LEFT, floor - CORRIDOR_H - SLAB_H, HOUSE_RIGHT - HOUSE_LEFT, CORRIDOR_H + 2 * SLAB_H).fill({ color: 0xffe2cc, alpha: 0.32 });
    drawStrip(g, MAINS_X[0], floor - CABLE_H, MAINS_X[1], floor - CABLE_H, 105, CABLE_LIGHT);
    for (const { x, side } of sockets) drawStrip(g, x, floor - CABLE_H, x, socketY(floor, side), 55, CABLE_LIGHT);
    return g;
  });

  const rooms = layout.rooms.map((outer, i) => {
    const { x, y, w, h } = outer;
    const inside = insideOf(outer);
    const flood = new Graphics().rect(inside.left, inside.top, inside.right - inside.left, inside.floor - inside.top).fill(LIT_ROOM);
    // What gets out: at the sides, and over the slabs above and below as far as half-way to the room beside it.
    const spill = new Graphics();
    const column = i % layout.columns;
    const from = column === 0 ? HOUSE_LEFT : (layout.rooms[i - 1]!.x + layout.rooms[i - 1]!.w + x) / 2;
    const to = column === layout.columns - 1 ? HOUSE_RIGHT : (x + w + layout.rooms[i + 1]!.x) / 2;
    drawStrip(spill, from, y + SLAB_H, to, y + SLAB_H, 110, WARM);
    drawStrip(spill, from, y + h - SLAB_H, to, y + h - SLAB_H, 100, WARM);
    for (const side of [x, x + w]) drawStrip(spill, side, y, side, y + h, 90, WARM);
    const lamps = def.rooms[i]!.lamps.map((lampX) => {
      const g = new Graphics();
      for (const part of [1, 0.88, 0.75, 0.6]) {
        traceCone(g, inside, lampX, part);
        g.fill({ color: LAMPLIGHT, alpha: 0.09 });
      }
      drawGlow(g, lampX, inside.top + LAMP_H, 120, LAMPLIGHT);
      g.pivot.set(lampX, inside.top);
      g.position.set(lampX, inside.top);
      return g;
    });
    const appliances = def.rooms[i]!.appliances.map(({ kind, x: at }) => {
      const g = new Graphics();
      const { dx, up, color } = SHINE[kind];
      if (kind !== 'tv') drawGlow(g, at + dx, inside.floor - up, 135, color);
      return g;
    });
    return { flood, spill, lamps, appliances };
  });

  const glows = new Container();
  // A flood covers what the other rooms and the cables send into the room.
  const [below, above] = [new Container(), new Container()];
  below.addChild(constant, ...cables, ...rooms.map((r) => r.spill));
  above.addChild(...rooms.flatMap((r) => [...r.lamps, ...r.appliances]), glows);
  for (const light of [...below.children, ...above.children]) light.blendMode = 'add';
  map.lights.addChild(night, below, ...rooms.map((r) => r.flood), above);

  /** Shows a glow, with one that is free or a new one. */
  function shineAt(i: number, kind: keyof typeof GLOWS, x: number, y: number, strength: number) {
    const { radius, color, alpha } = GLOWS[kind];
    const glow = glows.children[i] ?? glows.addChild(createGlow());
    glow.visible = true;
    glow.position.set(x, y);
    glow.scale.set((radius * (0.8 + 0.2 * strength)) / GLOW_SIZE);
    glow.tint = color;
    glow.alpha = alpha * strength;
  }

  const near = map.createCover(HOUSE_LEFT, HOUSE_RIGHT);
  near.alpha = ACTORS_NIGHT;
  return {
    /** Over the house, but under all that moves. */
    far: map.createCover(HOUSE_LEFT, HOUSE_RIGHT),
    /** Over all that moves. */
    near,
    /** Over everything. */
    halos: bloom.halos,
    /** Takes what gives a halo, in level coordinates. */
    shining: bloom.shining,
    /** `gloom`: 1 when the battery is empty. */
    update(state: HouseState, ages: readonly (number | null)[], lights: readonly RoomLight[], flashes: { x: number; y: number; strength: number }[], camera: { x: number; y: number }, gloom: number, time: number) {
      cables.forEach((g, c) => {
        const age = ages[c]!;
        g.alpha = age === null ? 0 : Math.min(1, age / PULSE_SECONDS);
        g.visible = age !== null;
      });
      rooms.forEach(({ flood, spill, lamps, appliances }, i) => {
        const light = lights[i]!;
        const age = ages[Math.floor(i / layout.columns)] ?? 0;
        flood.alpha = spill.alpha = light.flood * (0.4 + 0.6 * light.lamps);
        flood.visible = spill.visible = light.flood > 0;
        for (const g of lamps) {
          g.alpha = light.lamps;
          g.visible = light.lamps > 0;
          g.rotation = swayAt(Math.max(0, age - PULSE_SECONDS));
        }
        appliances.forEach((g, a) => {
          g.alpha = light.appliances[a]!;
          g.visible = g.alpha > 0;
        });
      });
      let used = 0;
      for (const { kind, x, y } of houseGlows(state)) {
        const flicker = kind === 'spark' ? 0.85 + 0.15 * Math.sin(time * 43) * Math.sin(time * 29) : kind === 'chewing' ? 0.7 + 0.3 * Math.sin(time * 27) : 1;
        shineAt(used++, kind, x, y, flicker);
      }
      for (const { x, y, strength } of flashes) shineAt(used++, 'flash', x, y, strength);
      // Not first all of them: Pixi would go through the whole map again at every change.
      for (const glow of glows.children.slice(used)) glow.visible = false;
      map.update(camera.x, camera.y);
      bloom.halos.alpha = 1 - 0.75 * gloom;
      bloom.update(camera.x, camera.y);
    },
    destroy() {
      map.destroy();
      bloom.destroy();
    },
  };
}
