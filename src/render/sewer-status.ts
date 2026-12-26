import { Container, Graphics } from 'pixi.js';
import type { Creature } from '../sim/sewer/creature';
import type { Crocodile } from '../sim/sewer/crocodile';
import { lampLight } from '../sim/sewer/lamp';
import { COLUMN_W, tierAt, tierFloor, TIERS } from '../sim/sewer/layout';
import { RAFT_W } from '../sim/sewer/raft';
import { houseAtHatch, houseOverhead, type SewerState } from '../sim/sewer/step';
import { createLabel, LINES, PLACE_X } from './bar';
import { AMBER, CREAM } from './paint';

/** How near to a wall he is told what to do about it. */
const NEAR_WALL = 60;

/** From here on a crocodile that comes towards him counts as near. */
const NEAR_CROCODILE = 420;
/** Soon enough to be read before the light falls on the egg. */
const NEAR_EGG = 700;
/** So long altogether he is told about eggs. */
const HINT_SECONDS = 6;
const CREATURE_NEAR = 700;
/** How near to the ladder down to the raft he is told about it. */
const NEAR_LADDER = 60;

/** What cannot wait. */
function urgent({ player, crocodiles, creatures, bulbs }: SewerState): string | null {
  if (player.mode === 'dead') return null;
  const isHere = (y: number) => tierAt(y) === tierAt(player.y);
  const comes = (thing: Crocodile | Creature, reach: number) => {
    const ahead = (player.x - thing.x) * thing.facing;
    return isHere(thing.y) && ahead > 0 && ahead < reach;
  };
  if (player.mode !== 'ladder' && creatures.some((c) => comes(c, CREATURE_NEAR))) return 'Duck!';
  if (crocodiles.some((c) => comes(c, NEAR_CROCODILE))) return 'Crocodile! Take a run and jump over its jaws';
  return bulbs.length > 0 ? 'Catch the bulb: extra life!' : null;
}

/** What he has to do at the ladder down to the raft, or on the raft. The way always leads to the right. */
function raftHint({ player, layout: { crossing }, raft }: SewerState): string | null {
  if (!crossing || !raft || player.y < tierFloor(TIERS - 1)) return null;
  const isBelow = Math.abs(raft.x - crossing[0]) < RAFT_W / 2;
  if (raft.carries || (isBelow && Math.abs(player.x - crossing[0]) < NEAR_LADDER)) return 'Ride across, then hold Up at the ladder';
  return Math.abs(player.x - crossing[0]) < NEAR_LADDER ? 'Wait for the raft' : null;
}

/** What the player needs to know right now. */
function message(state: SewerState): string {
  const { player, layout, charge } = state;
  const { number, x } = layout.goal;
  if (player.mode === 'dead') return '';
  if (houseAtHatch(state)) return `Locked: your key fits house ${number}`;
  const hint = raftHint(state);
  if (hint) return hint;
  if (player.mode === 'ladder') return 'Up/Down: climb    Left/Right at a floor: step off';
  if (player.y === tierFloor(0) && Math.abs(x - player.x) < COLUMN_W) return `House ${number}! Climb up and open it`;
  const light = lampLight(player, layout, charge);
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

  let hintLeft = HINT_SECONDS;

  function eggHint({ player, eggs }: SewerState, seconds: number): string | null {
    if (hintLeft <= 0 || player.mode !== 'ground' || !eggs.some((e) => e.y === player.y && Math.abs(e.x - player.x) < NEAR_EGG)) return null;
    hintLeft -= seconds;
    return 'An egg: light it, if you dare';
  }

  return {
    view,
    hints: 'Move: arrows    Jump: Space    Down: duck\nUp/Down at a ladder: climb',
    /** Returns the message for the player. `news` can wait only for what is urgent. */
    update(state: SewerState, seconds: number, news: string | null): string {
      key.text = String(state.layout.goal.number);
      house.text = String(houseOverhead(state).number);
      return urgent(state) ?? news ?? eggHint(state, seconds) ?? message(state);
    },
  };
}
