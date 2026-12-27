import { chance, createRng, int, pick, range, shuffled, type Rng } from '../sim/rng';
import { FURNISHING_W, type FurnishingKind, type HouseDef, type RoomDef } from '../sim/house/def';
import { buildHouse, CABLE_H, CORRIDOR_H, HOUSE_LEFT, HOUSE_RIGHT, SLAB_H } from '../sim/house/layout';
import type { Rect } from '../sim/terrain';

// What gives each house a face of its own. All of it follows from the building number.

export const PATTERNS = ['stripes', 'dots', 'panels', 'tiles', 'diamonds'] as const;
export type Pattern = (typeof PATTERNS)[number];

/** Things on the walls of the rooms, with their size. */
export const WALL_ART = {
  window: { w: 96, h: 84 },
  picture: { w: 62, h: 46 },
  clock: { w: 40, h: 40 },
  shelf: { w: 84, h: 34 },
};
export type WallArtKind = keyof typeof WALL_ART;
/** x: its middle; `up`: its lower edge above the floor of the room. */
export interface WallArt {
  kind: WallArtKind;
  x: number;
  up: number;
}

export interface RoomLook {
  pattern: Pattern;
  art: WallArt[];
}

/** How high each furnishing is, steam and aerials included. */
export const FURNISHING_H: Record<FurnishingKind, number> = {
  tv: 126,
  fridge: 130,
  coffee: 146,
  stereo: 92,
  computer: 124,
  washer: 106,
  sofa: 90,
  table: 96,
  bed: 92,
  plant: 102,
};

/** Free space on each side of a lamp. */
export const LAMP_ROOM = 36;
/** The same around a branch of the cable and its socket. */
export const BRANCH_CLEAR = 34;

/** On the wall of a corridor, x being its middle and `up` its lower edge above the floor. */
export interface WallDetail {
  kind: 'bricks' | 'vent' | 'box' | 'pipe' | 'crack';
  x: number;
  w: number;
  up: number;
  h: number;
  /** For the small irregularities. */
  seed: number;
}

/** Things on the roof, with their width. */
const ROOF = { sign: 130, chimney: 96, tank: 130, aerial: 110, dish: 100 };
export type RoofKind = keyof typeof ROOF;
export interface RoofPiece {
  kind: RoofKind;
  x: number;
  w: number;
}

export interface HouseLook {
  /** What the grey of the shell is multiplied by. */
  tint: number;
  rooms: RoomLook[];
  /** From the attic to the basement. */
  corridors: WallDetail[][];
  roof: RoofPiece[];
}

/** Greys: cool, green, warm, violet, sand, blue, rose, olive. */
const TINTS = [0xe4e8f2, 0xdcecdf, 0xf4e8dc, 0xe6dcf0, 0xf0ead6, 0xd8e4f2, 0xf2dede, 0xe6e8d2];

export function houseLook(def: HouseDef): HouseLook {
  const rng = createRng(1000 + def.number * 77);
  const { rooms } = buildHouse(def);
  const patterns = pickPatterns(rng, def);
  return {
    tint: TINTS[(def.number * 5) % TINTS.length]!,
    rooms: def.rooms.map((room, i) => ({ pattern: patterns[i]!, art: hangArt(rng, room, rooms[i]!) })),
    corridors: Array.from({ length: def.rows + 1 }, (_, c) => decorate(rng, def, c)),
    roof: furnishRoof(rng),
  };
}

/** Never the same one in two rooms that share a wall or a corridor. */
function pickPatterns(rng: Rng, { rooms, columns }: HouseDef): Pattern[] {
  const patterns: Pattern[] = [];
  rooms.forEach((_, i) => {
    const taken = [patterns[i - columns], i % columns === 0 ? undefined : patterns[i - 1]];
    patterns.push(pick(rng, PATTERNS.filter((p) => !taken.includes(p))));
  });
  return patterns;
}

const overlaps = (a: { x: number; w: number }, b: { x: number; w: number }, gap: number) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap;

/** Hangs up to three different things where neither lamps nor furniture are in front of them. */
function hangArt(rng: Rng, room: RoomDef, { x, w: width, h: height }: Rect): WallArt[] {
  const ceiling = height - 2 * SLAB_H;
  const [left, right] = [x + SLAB_H, x + width - SLAB_H];
  const standing = [...room.furniture, ...room.appliances].map((f) => ({ x: f.x, w: FURNISHING_W[f.kind], h: FURNISHING_H[f.kind] }));
  const art: WallArt[] = [];
  const wanted: WallArtKind[] = ['window', ...shuffled(rng, ['picture', 'clock', 'shelf'] as const)];
  for (const kind of wanted) {
    if (art.length === (width > 600 ? 3 : 2)) break;
    const { w, h } = WALL_ART[kind];
    const places: WallArt[] = [];
    for (let at = left + w / 2 + 14; at <= right - w / 2 - 14; at += 6) {
      const here = { x: at, w };
      if (room.lamps.some((lamp) => Math.abs(lamp - at) < w / 2 + LAMP_ROOM)) continue;
      if (art.some((a) => overlaps(here, { x: a.x, w: WALL_ART[a.kind].w }, 30))) continue;
      const below = Math.max(62, ...standing.filter((s) => overlaps(here, s, 4)).map((s) => s.h + 4));
      const space = ceiling - 12 - h - below;
      if (space > 0) places.push({ kind, x: at, up: below + space * 0.6 });
    }
    if (places.length > 0) art.push(pick(rng, places));
  }
  return art;
}

const DETAILS: Record<WallDetail['kind'], { w: [number, number]; h: number; /** Where it may be. */ zone: 'low' | 'high' | 'any' }> = {
  bricks: { w: [90, 190], h: 52, zone: 'any' },
  vent: { w: [58, 58], h: 34, zone: 'high' },
  box: { w: [38, 38], h: 46, zone: 'high' },
  pipe: { w: [120, 300], h: 30, zone: 'high' },
  crack: { w: [50, 90], h: 50, zone: 'any' },
};
/** Things on one corridor wall. */
const DETAILS_PER_CORRIDOR = 7;

function decorate(rng: Rng, { rooms, columns }: HouseDef, c: number): WallDetail[] {
  const row = (r: number) => (r < 0 ? [] : rooms.slice(r * columns, (r + 1) * columns));
  const branches = {
    low: row(c).flatMap((r) => r.lamps),
    high: row(c - 1).flatMap((r) => r.appliances.map((a) => a.x)),
  };
  const details: WallDetail[] = [];
  const kinds = ['bricks', 'pipe', 'vent', 'crack', 'bricks', 'box', 'bricks'] as const;
  for (let tries = 0; tries < 60 && details.length < DETAILS_PER_CORRIDOR; tries++) {
    const kind = kinds[details.length % kinds.length]!;
    const { w: [min, max], h, zone } = DETAILS[kind];
    const w = int(rng, min, max);
    const high = zone === 'any' ? chance(rng, 0.5) : zone === 'high';
    const x = range(rng, HOUSE_LEFT + 50 + w / 2, HOUSE_RIGHT - 50 - w / 2);
    // Below the skirting board nothing would be seen, and right under the ceiling is the shadow of the slab.
    const up = high ? (kind === 'pipe' ? CORRIDOR_H - h : range(rng, CABLE_H + 18, CORRIDOR_H - h - 10)) : range(rng, 12, CABLE_H - 18 - h);
    const detail = { kind, x, w, up, h, seed: int(rng, 0, 1e6) };
    if (branches[high ? 'high' : 'low'].some((b) => Math.abs(b - x) < w / 2 + BRANCH_CLEAR)) continue;
    if (details.some((d) => overlaps(d, detail, 24) && d.up < up + h && up < d.up + d.h)) continue;
    details.push(detail);
  }
  return details;
}

/** The sign and two more pieces, each in a third of the roof. */
function furnishRoof(rng: Rng): RoofPiece[] {
  const others = shuffled(rng, ['chimney', 'tank', 'aerial', 'dish'] as const).slice(0, 2);
  const kinds = shuffled(rng, ['sign' as const, ...others]);
  const third = (HOUSE_RIGHT - HOUSE_LEFT) / 3;
  return kinds.map((kind, i) => {
    const w = ROOF[kind];
    return { kind, w, x: Math.round(HOUSE_LEFT + i * third + range(rng, 20 + w / 2, third - 20 - w / 2)) };
  });
}
