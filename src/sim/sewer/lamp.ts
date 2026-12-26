import { LOW_CHARGE } from '../battery';
import { DUCK_H, PLAYER_H, type Player } from '../player';
import { SEWER_SLAB_H, TIER_H, tierAt, tierFloor, type SewerLayout } from './layout';

export const LAMP_REACH = 420;
/** The same at the very end of a charge. */
export const LAMP_REACH_EMPTY = 160;
/** Where the lamp sits: below the top of the helmet, and in front of its middle. */
const LAMP_DOWN = 7;
const LAMP_FORWARD = 12;
/** Angle between the middle of the cone and its edge. */
const SPREAD = 0.35;
/** Rays that make up the outline: enough to look round. */
const RAYS = 25;
/** Makes up for rounding where the light ends on a floor. */
const TOLERANCE = 1e-6;

interface Point {
  x: number;
  y: number;
}

/** The cone of light of the headlamp. It stays within one tier. */
export interface Light {
  /** The lamp. */
  x: number;
  y: number;
  facing: 1 | -1;
  tier: number;
  /** Ceiling and floor of the tier. */
  top: number;
  bottom: number;
  /** How far it gets where nothing is in its way. */
  range: number;
  /** How far it gets straight ahead. */
  reach: number;
  /** Index of the wall it falls on. */
  wall: number | null;
}

/** A low battery makes the light shorter. */
const rangeAt = (charge: number) => LAMP_REACH_EMPTY + (LAMP_REACH - LAMP_REACH_EMPTY) * Math.min(1, charge / LOW_CHARGE);

/** What the lamp of the player shines on, with so much left in the battery; null when it is out. */
export function lampLight({ x: feet, y, facing, ducking, mode }: Player, { walls, width }: SewerLayout, charge: number): Light | null {
  if (mode === 'dead') return null;
  const x = feet + facing * LAMP_FORWARD;
  const height = y - (ducking ? DUCK_H : PLAYER_H) + LAMP_DOWN;
  const tier = tierAt(height);
  const bottom = tierFloor(tier);
  const top = bottom - TIER_H + SEWER_SLAB_H;
  const range = rangeAt(charge);
  const light: Light = {
    x,
    y: Math.max(height, top),
    facing,
    tier,
    top,
    bottom,
    range,
    reach: Math.min(range, facing > 0 ? width - x : x),
    wall: null,
  };
  walls.forEach((wall, i) => {
    const distance = facing > 0 ? wall.x - x : x - (wall.x + wall.w);
    if (wall.y !== top || distance < 0 || distance > light.reach) return;
    light.reach = distance;
    light.wall = i;
  });
  return light;
}

/** How far the light gets at an angle, which is positive below the middle of the cone. */
function rayLength({ y, top, bottom, range, reach }: Light, angle: number): number {
  const toSlab = angle === 0 ? Infinity : (angle > 0 ? bottom - y : y - top) / Math.sin(Math.abs(angle));
  return Math.min(range, reach / Math.cos(angle), toSlab);
}

/** Whether light falls on a point. */
export function isLit(light: Light, { x, y }: Point): boolean {
  const ahead = light.facing * (x - light.x);
  const angle = Math.atan2(y - light.y, ahead);
  return Math.abs(angle) <= SPREAD && Math.hypot(ahead, y - light.y) <= rayLength(light, angle) + TOLERANCE;
}

/** Border of all that is lit, beginning at the lamp; or of a narrower cone, with a `share` of the angle. */
export function lightOutline(light: Light, share = 1): Point[] {
  const rays = Array.from({ length: RAYS }, (_, i) => {
    const angle = share * SPREAD * ((2 * i) / (RAYS - 1) - 1);
    const length = rayLength(light, angle);
    return { x: light.x + light.facing * length * Math.cos(angle), y: light.y + length * Math.sin(angle) };
  });
  return [{ x: light.x, y: light.y }, ...rays];
}
