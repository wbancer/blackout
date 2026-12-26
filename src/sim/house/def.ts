/** Everything that stands on a room's floor, with its width. */
export const FURNISHING_W = {
  tv: 110,
  fridge: 90,
  coffee: 110,
  stereo: 200,
  computer: 150,
  washer: 100,
  sofa: 240,
  table: 220,
  bed: 260,
  plant: 60,
};

export type FurnishingKind = keyof typeof FURNISHING_W;
export type FurnitureKind = 'sofa' | 'table' | 'bed' | 'plant';
export type ApplianceKind = Exclude<FurnishingKind, FurnitureKind>;

/** All x are centres in level coordinates. */
export interface RoomDef {
  /** Wall colour once lit. */
  color: number;
  /** Connected from the corridor above the room. */
  lamps: number[];
  /** Connected from the corridor below the room. */
  appliances: { kind: ApplianceKind; x: number }[];
  furniture: { kind: FurnitureKind; x: number }[];
}

export interface HouseShape {
  rows: number;
  columns: 1 | 2;
}

export interface HouseDef extends HouseShape {
  /** Building number. */
  number: number;
  /** Top row first, left to right. */
  rooms: RoomDef[];
}
