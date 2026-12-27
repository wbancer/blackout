import { Container, Graphics } from 'pixi.js';
import { WORLD_H } from '../sim/constants';
import { CABLE_H, corridorAt, corridorFloor, CORRIDOR_H, HATCH, SLAB_H } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { socketInReach, type Corridor, type Socket } from '../sim/house/wiring';
import { drawCorridor, drawCurrent, drawLivePlugs, drawPulse, HALO_STROKES, LIVE_STROKES } from './corridor';
import { PULSE_SECONDS, swayAt } from './going-live';
import type { RoomLight } from './house-lights';
import type { HouseLook } from './house-look';
import { ALARM, AMBER, createStill, createText, LIVE_GREEN, shade } from './paint';
import { createRoof } from './roof';
import { createRoomView } from './room';
import { drawEdges, drawGround, drawLadders, drawMains, drawShell, MAINS_HALO, traceMains } from './shell';
import { socketY } from './socket';

/** The socket the player could connect from where he stands. */
export function reachableSocket({ player, corridors, layout }: HouseState): Socket | undefined {
  const c = player.mode === 'ground' ? corridorAt(layout, player.y) : null;
  const corridor = c === null ? undefined : corridors[c];
  return corridor && (socketInReach(corridor, player.x, 'down') ?? socketInReach(corridor, player.x, 'up'));
}

/** Pictures of the house in level coordinates. Parts are redrawn only when their wiring changes. */
export function createHouseView({ def, layout }: HouseState, look: HouseLook) {
  const ground = corridorFloor(layout.rows);
  const surroundings = new Graphics();
  drawGround(surroundings, layout);
  drawLadders(surroundings, layout);
  const shell = new Graphics();
  drawShell(shell, layout, look);
  shell.tint = look.tint;
  const roof = createRoof(def.number, look);
  const rooms = layout.rooms.map((outer, i) => createRoomView(outer, def.rooms[i]!, look.rooms[i]!));
  const edges = new Graphics();
  drawEdges(edges, layout);
  const mains = new Graphics();
  drawMains(mains, layout);
  const mainsHalo = new Graphics();
  traceMains(mainsHalo, ground);
  mainsHalo.stroke(MAINS_HALO);
  const corridors = Array.from({ length: layout.rows + 1 }, (_, c) => createCorridorView(corridorFloor(c)));
  const hatch = new Graphics();
  const hatchHalo = new Graphics().rect(HATCH.x - HATCH.halfW, ground, 2 * HATCH.halfW, 14).fill(LIVE_GREEN);

  const scenery = new Container();
  scenery.addChild(createStill(surroundings, roof.view, shell, ...rooms.map((r) => r.view)), ...rooms.map((r) => r.running));
  const wiring = createStill(edges, mains, ...corridors.map((c) => c.view), hatch);
  const shine = createStill(mainsHalo, ...corridors.map((c) => c.halo), ...rooms.map((r) => r.shine), hatchHalo);
  const hatchLabel = createText({ fontSize: 24, fontWeight: 'bold', fill: LIVE_GREEN });
  hatchLabel.text = '▼ Open hatch: press Down';
  hatchLabel.anchor.set(0.5, 0);
  hatchLabel.position.set(HATCH.x, ground + 34);
  const prompt = createPrompt();
  const signs = new Container();
  signs.addChild(hatchLabel, prompt.view);

  let exitOpen: boolean | undefined;

  return {
    /** The house and all that stands around it, to be lit like a room. */
    scenery,
    /** The cables, the way out and the edges of the floors, which stand out more. */
    wiring,
    /** What helps the player, always in full light. */
    signs,
    /** What gives a halo. */
    shine,
    /** `ages`: of the live corridors, see `createLiveClock`. */
    update(state: HouseState, ages: readonly (number | null)[], lights: readonly RoomLight[], cameraY: number, time: number, seconds: number) {
      const isSeen = (top: number, bottom: number) => bottom > cameraY && top < cameraY + WORLD_H;
      state.corridors.forEach((corridor, c) => {
        const floor = corridorFloor(c);
        const { view, halo } = corridors[c]!;
        view.visible = halo.visible = isSeen(floor - CORRIDOR_H - SLAB_H, floor + SLAB_H + 10);
        corridors[c]!.update(corridor, ages[c]!);
      });
      rooms.forEach((room, i) => {
        const { y, h } = layout.rooms[i]!;
        room.view.visible = room.running.visible = room.shine.visible = isSeen(y, y + h);
        if (!room.view.visible) return;
        const age = ages[Math.floor(i / layout.columns)] ?? 0;
        room.update(lights[i]!, swayAt(Math.max(0, age - PULSE_SECONDS)), time);
      });

      if (isExitOpen(state) !== exitOpen) {
        exitOpen = isExitOpen(state);
        drawHatch(hatch, ground, exitOpen);
        hatchLabel.visible = hatchHalo.visible = exitOpen;
        roof.light(exitOpen);
      }
      prompt.update(reachableSocket(state), corridorFloor(corridorAt(layout, state.player.y) ?? 0), seconds);
    },
  };
}

/** The cable of a corridor and its sockets, without and with current. */
function createCorridorView(floor: number) {
  const [dead, current, plugs, pulse, halo] = [new Graphics(), new Graphics(), new Graphics(), new Graphics(), new Graphics()];
  const view = new Container();
  view.addChild(dead, current, plugs, pulse);
  let drawn: Corridor | undefined;
  /** Whether the picture of the current is final. */
  let isDone = false;
  return {
    view,
    halo,
    update(corridor: Corridor, age: number | null) {
      if (corridor !== drawn) drawCorridor(dead, corridor, floor);
      drawn = corridor;
      if (age === null || isDone) return;
      isDone = age >= PULSE_SECONDS;
      for (const [g, strokes] of [[current, LIVE_STROKES], [halo, HALO_STROKES]] as const) {
        g.clear();
        drawCurrent(g, corridor, floor, age, strokes);
      }
      pulse.clear();
      if (isDone) drawLivePlugs(plugs, corridor, floor);
      else {
        drawPulse(pulse, corridor, floor, age);
        drawPulse(halo, corridor, floor, age);
      }
    },
  };
}

/** The way out of the house. */
export function drawHatch(g: Graphics, floor: number, open: boolean) {
  const { x, halfW } = HATCH;
  const [left, w] = [x - halfW, 2 * halfW];
  g.clear();
  g.roundRect(left - 9, floor - 3, w + 18, 27, 4).fill(0x20232c);
  g.roundRect(left - 7, floor - 1, w + 14, 23, 3).fill(0x7a8294).rect(left - 5, floor - 1, w + 10, 2).fill(0xc4ccdd);
  for (const dx of [-halfW - 3.5, halfW + 3.5]) g.circle(x + dx, floor + 11, 1.8).fill(0x3a3e48);
  if (open) {
    g.rect(left, floor + 1, w, 18).fill(LIVE_GREEN).rect(left, floor + 1, w, 5).fill(0xc9ffd8);
    // Rungs, on the way down.
    for (const dx of [-14, 14]) g.rect(x + dx - 2, floor + 1, 4, 18);
    g.rect(x - 14, floor + 9, 28, 3.5).fill(shade(LIVE_GREEN, -0.5));
    return;
  }
  g.rect(left, floor + 1, w, 18).fill(0x3a3e48);
  for (let i = -3; i <= 3; i++) g.poly([x + i * 12 - 5, floor + 18, x + i * 12 + 1, floor + 18, x + i * 12 + 7, floor + 2, x + i * 12 + 1, floor + 2]);
  g.fill(shade(ALARM, -0.2));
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
