import { Container, Graphics } from 'pixi.js';
import { WORLD_W } from '../sim/constants';
import { CABLE_H, corridorAt, corridorFloor, CORRIDOR_H, HATCH, HOUSE_LEFT, HOUSE_RIGHT, MAINS_X, ROOMS_LEFT, ROOMS_RIGHT, SLAB_H, type HouseLayout } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { socketInReach, type Corridor, type Socket } from '../sim/house/wiring';
import { drawCorridor, socketY } from './corridor';
import { AMBER, CABLE_LIVE, createText, drawGlow, LIVE_GREEN } from './paint';
import { drawRoom } from './room';

const WALL = 0x464b57;
const SHELL = 0x9da3af;
const SHELL_SHADE = 0x757b88;
const GROUND = 0x24222b;
const LADDER = 0x4fc06a;

/** Underside of the roof. */
export const ROOF_Y = corridorFloor(0) - CORRIDOR_H;

const FLASH_SECONDS = 0.7;

/** The socket the player could connect from where he stands. */
export function reachableSocket({ player, corridors, layout }: HouseState): Socket | undefined {
  const c = player.mode === 'ground' ? corridorAt(layout, player.y) : null;
  const corridor = c === null ? undefined : corridors[c];
  return corridor && (socketInReach(corridor, player.x, 'down') ?? socketInReach(corridor, player.x, 'up'));
}

/** Picture of the house in level coordinates. Parts are redrawn only when their wiring changes. */
export function createHouseView({ def, layout }: HouseState) {
  const view = new Container();
  const rooms = layout.rooms.map(() => new Graphics());
  const corridors = Array.from({ length: layout.rows + 1 }, () => new Graphics());
  const flashes = corridors.map((_, c) => createFlash(layout, c));
  const hatch = new Graphics();
  const hatchLabel = createText({ fontSize: 24, fontWeight: 'bold', fill: LIVE_GREEN });
  hatchLabel.text = '▼ Open hatch: press Down';
  hatchLabel.anchor.set(0.5, 0);
  hatchLabel.position.set(HATCH.x, corridorFloor(layout.rows) + 34);
  const prompt = createPrompt();
  view.addChild(createShell(layout), ...rooms, ...corridors, ...flashes, hatch, hatchLabel, prompt.view);

  let drawn: (Corridor | undefined)[] = [];
  let exitOpen: boolean | undefined;

  return {
    view,
    update(state: HouseState, seconds: number) {
      const changed = state.corridors.map((c, i) => c !== drawn[i]);
      const switched = state.corridors.map((c, i) => c.live !== drawn[i]?.live);
      state.corridors.forEach((corridor, c) => {
        if (changed[c]) drawCorridor(corridors[c]!, corridor, corridorFloor(c));
        const flash = flashes[c]!;
        flash.alpha = corridor.live && drawn[c]?.live === false ? 1 : Math.max(0, flash.alpha - seconds / FLASH_SECONDS);
      });
      rooms.forEach((g, i) => {
        const row = Math.floor(i / layout.columns);
        if (!switched[row] && !switched[row + 1]) return;
        drawRoom(g, layout.rooms[i]!, def.rooms[i]!, state.corridors[row]!.live, state.corridors[row + 1]!.live);
      });
      drawn = [...state.corridors];

      if (isExitOpen(state) !== exitOpen) {
        exitOpen = isExitOpen(state);
        drawHatch(hatch, corridorFloor(layout.rows), exitOpen);
        hatchLabel.visible = exitOpen;
      }
      prompt.update(reachableSocket(state), corridorFloor(corridorAt(layout, state.player.y) ?? 0), seconds);
    },
  };
}

/** The house and all that stands around it. */
function createShell(layout: HouseLayout): Graphics {
  const { height, rows, terrain } = layout;
  const g = new Graphics();
  const ground = corridorFloor(rows);
  drawShell(g, layout);
  g.rect(0, ground, WORLD_W, height - ground).fill(GROUND);
  g.rect(0, ground, WORLD_W, 7).fill(SHELL_SHADE);
  drawMains(g, layout);
  for (const { x, top, bottom } of terrain.ladders) {
    for (const side of [-18, 18]) g.moveTo(x + side, top - 6).lineTo(x + side, bottom);
    for (let y = top + 12; y < bottom; y += 24) g.moveTo(x - 18, y).lineTo(x + 18, y);
  }
  g.stroke({ width: 6, color: LADDER });
  return g;
}

/** Walls, roof and slabs. */
export function drawShell(g: Graphics, { rows, rooms, terrain }: HouseLayout): void {
  const ground = corridorFloor(rows);

  // On the roof: chimney and aerial.
  g.rect(560, ROOF_Y - 90, 64, 80).fill(SHELL_SHADE).rect(550, ROOF_Y - 98, 84, 12).fill(SHELL);
  g.moveTo(1350, ROOF_Y).lineTo(1350, ROOF_Y - 104).moveTo(1312, ROOF_Y - 92).lineTo(1388, ROOF_Y - 92);
  g.moveTo(1324, ROOF_Y - 74).lineTo(1376, ROOF_Y - 74).stroke({ width: 4, color: SHELL_SHADE });

  g.rect(HOUSE_LEFT, ROOF_Y, HOUSE_RIGHT - HOUSE_LEFT, ground - ROOF_Y).fill(WALL);
  g.rect(HOUSE_LEFT, ROOF_Y - SLAB_H, HOUSE_RIGHT - HOUSE_LEFT, SLAB_H).fill(SHELL);
  g.rect(HOUSE_LEFT, ROOF_Y - 5, HOUSE_RIGHT - HOUSE_LEFT, 5).fill(SHELL_SHADE);

  for (const { x, y, w, h } of rooms) {
    g.rect(x, y, w, h).fill(SHELL);
    g.rect(x, y + h - 5, w, 5).fill(SHELL_SHADE);
  }
  for (const { x1, x2, y } of terrain.platforms) {
    g.rect(x1, y, x2 - x1, SLAB_H).fill(SHELL);
    g.rect(x1, y + SLAB_H - 5, x2 - x1, 5).fill(SHELL_SHADE);
  }
}

/** The live mains on both sides. */
export function drawMains(g: Graphics, { rows }: HouseLayout): void {
  for (const { width, alpha, color } of [
    { width: 26, alpha: 0.15, color: CABLE_LIVE },
    { width: 10, alpha: 1, color: 0xd646bb },
    { width: 3, alpha: 1, color: 0xffc4f3 },
  ]) {
    for (const x of MAINS_X) g.moveTo(x, ROOF_Y).lineTo(x, corridorFloor(rows));
    g.stroke({ width, alpha, color });
  }
}

/** Bright wash over a corridor that has just gone live, and over the rooms it feeds. */
function createFlash({ rows }: HouseLayout, c: number): Graphics {
  const top = corridorFloor(c) - (c === 0 ? CORRIDOR_H : CORRIDOR_H + 200);
  const bottom = corridorFloor(c) + (c === rows ? 0 : 200);
  const g = new Graphics()
    .rect(ROOMS_LEFT, top, ROOMS_RIGHT - ROOMS_LEFT, bottom - top)
    .fill({ color: 0xfff2d0, alpha: 0.35 })
    .rect(MAINS_X[0], corridorFloor(c) - CABLE_H - 24, MAINS_X[1] - MAINS_X[0], 48)
    .fill({ color: 0xffffff, alpha: 0.6 });
  g.alpha = 0;
  return g;
}

function drawHatch(g: Graphics, floor: number, open: boolean) {
  const { x, halfW } = HATCH;
  g.clear();
  if (open) drawGlow(g, x, floor + 8, 130, LIVE_GREEN);
  g.roundRect(x - halfW - 8, floor - 2, 2 * halfW + 16, 26, 4).fill(0x6a707c);
  g.rect(x - halfW, floor, 2 * halfW, 20).fill(open ? LIVE_GREEN : 0x3a3e48);
  if (open) return;
  for (let i = -3; i <= 3; i++) g.poly([x + i * 12 - 5, floor + 18, x + i * 12 + 1, floor + 18, x + i * 12 + 7, floor + 2, x + i * 12 + 1, floor + 2]);
  g.fill(0xc9502f);
}

/** Arrow and frame at the socket in reach. */
function createPrompt() {
  const frame = new Graphics().roundRect(-29, -20, 58, 40, 9).stroke({ width: 4, color: 0xffffff });
  const arrow = new Graphics()
    .circle(0, 0, 19)
    .fill(AMBER)
    .poly([-4, -11, 4, -11, 4, 0, 11, 0, 0, 12, -11, 0, -4, 0])
    .fill(0x241a08);
  const view = new Container();
  view.addChild(frame, arrow);
  let time = 0;
  return {
    view,
    update(socket: Socket | undefined, floor: number, seconds: number) {
      view.visible = socket !== undefined;
      if (!socket) return;
      time += seconds;
      const down = socket.side === 'down';
      frame.position.set(socket.x, socketY(floor, socket.side) + (down ? 7 : -7));
      frame.alpha = 0.65 + 0.35 * Math.sin(time * 9);
      // Between the cable and the ceiling, where neither the player nor the socket hides it.
      arrow.position.set(socket.x + (down ? 0 : 44), floor - CABLE_H - 24 + 2.5 * Math.sin(time * 9));
      arrow.rotation = down ? 0 : Math.PI;
    },
  };
}
