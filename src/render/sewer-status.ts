import { Container, Graphics } from 'pixi.js';
import { lampLight } from '../sim/sewer/lamp';
import { COLUMN_W, tierFloor } from '../sim/sewer/layout';
import { houseAtHatch, houseOverhead, type SewerState } from '../sim/sewer/step';
import { createLabel, LINES, PLACE_X } from './bar';
import { AMBER, CREAM } from './paint';

/** How near to a wall he is told what to do about it. */
const NEAR_WALL = 60;

/** What the player needs to know right now. */
function message(state: SewerState): string {
  const { player, layout } = state;
  const { number, x } = layout.goal;
  if (player.mode === 'dead') return '';
  if (houseAtHatch(state)) return `Locked: your key fits house ${number}`;
  if (player.mode === 'ladder') return 'Up/Down: climb    Left/Right at a floor: step off';
  if (player.y === tierFloor(0) && Math.abs(x - player.x) < COLUMN_W) return `House ${number}! Climb up and open it`;
  const light = lampLight(player, layout);
  if (light?.wall != null && light.reach < NEAR_WALL) return 'Dead end? Try another ladder';
  return `Find house ${number}`;
}

function drawKey(g: Graphics) {
  g.circle(9, 0, 8).stroke({ width: 5, color: AMBER });
  g.rect(16, -2.5, 23, 5).rect(28, 0, 4, 9).rect(35, 0, 4, 11).fill(AMBER);
}

function drawHouseIcon(g: Graphics) {
  g.poly([0, -2, 19, -15, 38, -2]).rect(5, -2, 28, 15).fill(CREAM);
  g.rect(15, 3, 9, 10).fill(0x4a2b08);
}

/** What the status bar shows of a sewer: the number on the key, and the one of the building overhead. */
export function createSewerStatus() {
  const view = new Container();
  const [key, house] = [drawKey, drawHouseIcon].map((draw, line) => {
    const icon = new Graphics();
    draw(icon);
    icon.position.set(PLACE_X, LINES[line]!);
    const number = createLabel(PLACE_X + 54, LINES[line]!, 32, line === 0 ? AMBER : CREAM);
    view.addChild(icon, number);
    return number;
  }) as [ReturnType<typeof createLabel>, ReturnType<typeof createLabel>];

  return {
    view,
    hints: 'Move: arrows    Jump: Space    Down: duck    Up/Down at a ladder: climb',
    /** Returns the message for the player. */
    update(state: SewerState): string {
      key.text = String(state.layout.goal.number);
      house.text = String(houseOverhead(state).number);
      return message(state);
    },
  };
}
