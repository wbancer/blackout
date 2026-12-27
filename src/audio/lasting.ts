import type { GameState } from '../sim/game';
import { corridorFloor, HOUSE_LEFT, HOUSE_RIGHT } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { tierFloor, WATER_Y } from '../sim/sewer/layout';
import type { SewerState } from '../sim/sewer/step';
import { hearFrom, loudest, type Heard } from './hearing';
import type { LastingName } from './recipes-lasting';

export interface Level extends Heard {
  pitch: number;
}
export type Levels = Partial<Record<LastingName, Level>>;

interface Thing {
  x: number;
  y: number;
}

/** Dangers are heard some seconds before they are there. */
const DANGER_REACH = 1000;
/** Feet are heard only close by, and a connection that is being chewed all over the house. */
const SCRATCH_REACH = 520;
const GNAW_REACH = 1700;
const RAFT_REACH = 1300;
/** Through a floor, vermin is not heard any more, and a crocodile neither: what is on another tier does him no harm. */
const THROUGH_FLOORS = { house: 1.6, vermin: 3, sewer: 3.4 } as const;

/** So deep inside the house the wind is as quiet as it gets. */
const WALL = 240;
const DRAUGHT = 0.18;
/** Of the hum, what comes from the number of live corridors, and what from the nearest one. It reaches so far. */
const HUM = { all: 0.45, near: 0.55, reach: 900 } as const;
/** With an empty battery the house goes dark, and nearly silent. */
const GLOOM = 0.2;

const everywhere = (volume: number): Level => ({ volume, pan: 0, pitch: 1 });

/** Of all things of a kind only the one that is heard best. */
function nearest(ear: Thing, things: readonly Thing[], reach: number, heights: number, pitch = 1, share = 1): Level | undefined {
  const heard = loudest(things.map((thing) => hearFrom(ear, thing, reach, heights)));
  return heard && { ...heard, volume: heard.volume * share, pitch };
}

function hum({ corridors, player }: HouseState): number {
  const live = corridors.flatMap((c, i) => (c.live ? [i] : []));
  if (live.length === 0) return 0;
  const distance = Math.min(...live.map((c) => Math.abs(corridorFloor(c) - player.y)));
  return (HUM.all * live.length) / corridors.length + HUM.near * Math.max(0, 1 - distance / HUM.reach);
}

/** The house itself, whatever moves in it. */
function ofHouse(house: HouseState): Levels {
  const { player } = house;
  const inside = Math.min(player.x - HOUSE_LEFT, HOUSE_RIGHT - player.x) / WALL;
  const power = player.deathCause === 'battery' ? GLOOM : 1;
  return {
    wind: everywhere(Math.min(1, Math.max(DRAUGHT, 1 - (1 - DRAUGHT) * inside))),
    hum: everywhere(power * hum(house)),
    choir: everywhere(isExitOpen(house) ? power : 0),
  };
}

function ofEnemies({ enemies, player }: HouseState): Levels {
  const { house, vermin } = THROUGH_FLOORS;
  const bat = enemies.find((e) => e.kind === 'bat' && e.mode !== 'away');
  const feet = enemies.filter((e) => e.kind !== 'bat' && e.kind !== 'spark' && (e.mode === 'walking' || e.mode === 'climbing' || e.mode === 'lowering'));
  return {
    spark: nearest(player, enemies.filter((e) => e.kind === 'spark'), DANGER_REACH, house),
    // In a hurry with him in its claws.
    wings: bat && nearest(player, [bat], DANGER_REACH, house, bat.mode === 'carrying' ? 1.35 : 1),
    scratch: nearest(player, feet, SCRATCH_REACH, vermin),
    gnaw: nearest(player, enemies.filter((e) => e.mode === 'chewing'), GNAW_REACH, 1),
  };
}

function ofSewer({ player, crocodiles, creatures, raft }: SewerState): Levels {
  const { sewer } = THROUGH_FLOORS;
  const depth = Math.min(1, Math.max(0, (player.y - tierFloor(0)) / (WATER_Y - tierFloor(0))));
  return {
    drips: everywhere(1),
    water: everywhere(0.05 + 0.95 * depth ** 2),
    crocodile: nearest(player, crocodiles, DANGER_REACH, sewer),
    // Smaller than a bat, and faster.
    wings: nearest(player, creatures, DANGER_REACH, sewer, 1.3),
    raft: raft ? nearest(player, [raft], RAFT_REACH, 2, 1, raft.timer > 0 ? 0.35 : 1) : undefined,
  };
}

/** Everything that goes on where the player is, and how loud. What is not named is silent. */
export function lastingOf(state: Pick<GameState, 'status' | 'stage'> | null): Levels {
  if (!state || state.status === 'gameOver' || state.status === 'won') return {};
  const { status, stage } = state;
  if (stage.kind === 'sewer') return ofSewer(stage);
  return { ...ofHouse(stage), ...(status === 'playing' && ofEnemies(stage)) };
}
