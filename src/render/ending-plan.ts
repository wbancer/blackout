import type { HouseShape } from '../sim/house/def';

// What is to be seen in the ending so many seconds after it has begun, and nothing else decides about it.

/** When the current gets to the first house, and how long it takes from there to each next one. */
export const FIRST_HOUSE = 0.8;
export const PER_HOUSE = 0.48;
/** In so many seconds a house lights up from the bottom to the top. */
const HOUSE_SECONDS = 0.6;
/** When the electrician begins to jump. */
const JOY = 5;
const JUMP_SECONDS = 0.5;
const REST_SECONDS = 0.15;

/** Where the head of the current is, counted in houses: 0 is the first one. */
export const currentAt = (seconds: number): number => (seconds - FIRST_HOUSE) / PER_HOUSE;

/** How many rooms of the house at `index` have light. */
export function litRooms(rooms: number, index: number, seconds: number): number {
  const share = (seconds - FIRST_HOUSE - index * PER_HOUSE) / HOUSE_SECONDS;
  return Math.ceil(rooms * Math.min(1, Math.max(0, share)));
}

/** Part of the windows of the city that have light: it wakes up with the houses. */
const AWAKE = 0.25;
export const cityShare = (houses: number, seconds: number): number =>
  AWAKE + (1 - AWAKE) * Math.min(1, Math.max(0, seconds - FIRST_HOUSE) / (houses * PER_HOUSE));

/** Whether a room, counted from the top as in the house data, is among the first `count` ones from the bottom. */
export function isRoomLit({ rows, columns }: HouseShape, room: number, count: number): boolean {
  const row = Math.floor(room / columns);
  return (rows - 1 - row) * columns + (room % columns) < count;
}

export const isJumping = (seconds: number): boolean => seconds >= JOY;

/** Height of his jump: 0 on the ground, 1 at the most. */
export function jumpAt(seconds: number): number {
  if (!isJumping(seconds)) return 0;
  const t = Math.min(1, ((seconds - JOY) % (JUMP_SECONDS + REST_SECONDS)) / JUMP_SECONDS);
  return 4 * t * (1 - t);
}
