import { DT } from '../constants';
import { approach, playerBody } from '../player';
import { sweepX, type Terrain } from '../terrain';
import { TIERS, tierFloor, type SewerLayout } from './layout';
import type { SewerState } from './step';

/** Height of its deck: where the flooded tier would have its floor, a bit above the water. */
export const DECK_Y = tierFloor(TIERS);
export const RAFT_W = 160;
export const RAFT_SPEED = 120;
/** Seconds that it lies at each ladder. */
export const RAFT_WAIT = 1.5;

/** Drifts back and forth between the two ladders of the crossing. */
export interface Raft {
  /** Middle of the deck. */
  x: number;
  y: number;
  /** Where it goes, or will go when it has waited. */
  facing: 1 | -1;
  /** Seconds left of waiting. */
  timer: number;
  /** Whether the player goes along: from when he stands on it until he stands or holds on elsewhere, so also in a jump. */
  carries: boolean;
}

export const createRaft = ({ crossing }: SewerLayout): Raft | null =>
  crossing && { x: crossing[0], y: DECK_Y, facing: 1, timer: RAFT_WAIT, carries: false };

/** Moves the raft by one DT, and the player with it. To be called before he moves himself. */
export function stepRaft({ player, layout: { terrain, crossing } }: SewerState, raft: Raft): void {
  const from = raft.x;
  if (raft.timer > 0) raft.timer -= DT;
  else {
    const end = crossing![raft.facing > 0 ? 1 : 0];
    raft.x = approach(from, end, RAFT_SPEED * DT);
    if (raft.x === end) Object.assign(raft, { facing: -raft.facing, timer: RAFT_WAIT });
  }
  // Someone whose battery has run out on it stays there.
  raft.carries = ['ground', 'dead'].includes(player.mode) ? player.y === raft.y : raft.carries && player.mode === 'air';
  if (raft.carries) player.x = sweepX(terrain, playerBody(player), raft.x - from);
}

/** The terrain with the raft as one more floor. */
export const withRaft = (terrain: Terrain, raft: Raft | null): Terrain =>
  raft ? { ...terrain, platforms: [...terrain.platforms, { x1: raft.x - RAFT_W / 2, x2: raft.x + RAFT_W / 2, y: raft.y }] } : terrain;
