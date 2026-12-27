import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { BRANCH_CLEAR, FURNISHING_H, houseLook, LAMP_ROOM, PATTERNS, WALL_ART } from '../src/render/house-look';
import { FURNISHING_W } from '../src/sim/house/def';
import { CABLE_H, CORRIDOR_H, HOUSE_LEFT, HOUSE_RIGHT, SLAB_H } from '../src/sim/house/layout';
import { createHouse } from '../src/sim/house/step';

const looks = HOUSES.map((def) => ({ def, state: createHouse(def), look: houseLook(def) }));
const apart = (a: { x: number; w: number }, b: { x: number; w: number }) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2;

describe.each(looks)('house $def.number', ({ def, state, look }) => {
  it('looks the same every time', () => {
    expect(houseLook(def)).toEqual(look);
  });

  it('is grey, with a tint', () => {
    const [r, g, b] = [look.tint >> 16, (look.tint >> 8) & 255, look.tint & 255];
    expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThanOrEqual(26);
    expect(Math.max(r!, g!, b!)).toBeGreaterThan(200);
  });

  it('never has the same wallpaper in two rooms beside or above each other', () => {
    look.rooms.forEach(({ pattern }, i) => {
      expect(PATTERNS).toContain(pattern);
      expect(pattern).not.toBe(look.rooms[i + def.columns]?.pattern);
      if (def.columns === 2 && i % 2 === 0) expect(pattern).not.toBe(look.rooms[i + 1]!.pattern);
    });
  });

  it('has its number and two more things on the roof, side by side', () => {
    expect(look.roof.filter((r) => r.kind === 'sign')).toHaveLength(1);
    expect(look.roof).toHaveLength(3);
    look.roof.forEach((a, i) => {
      expect(a.x - a.w / 2).toBeGreaterThanOrEqual(HOUSE_LEFT);
      expect(a.x + a.w / 2).toBeLessThanOrEqual(HOUSE_RIGHT);
      for (const b of look.roof.slice(i + 1)) expect(apart(a, b)).toBe(true);
    });
  });

  it('hangs things on the walls of its rooms only where nothing hides them', () => {
    const height = state.layout.rooms[0]!.h - 2 * SLAB_H;
    def.rooms.forEach((room, i) => {
      const { x: left, w: width } = state.layout.rooms[i]!;
      const { art } = look.rooms[i]!;
      expect(art.length).toBeLessThanOrEqual(3);
      for (const a of art) {
        const { w, h } = WALL_ART[a.kind];
        expect(a.x - w / 2).toBeGreaterThan(left + SLAB_H);
        expect(a.x + w / 2).toBeLessThan(left + width - SLAB_H);
        expect(a.up + h).toBeLessThan(height);
        for (const x of room.lamps) expect(Math.abs(x - a.x)).toBeGreaterThanOrEqual(w / 2 + LAMP_ROOM);
        for (const f of [...room.furniture, ...room.appliances]) {
          if (!apart({ x: f.x, w: FURNISHING_W[f.kind] }, { x: a.x, w })) expect(a.up).toBeGreaterThan(FURNISHING_H[f.kind]);
        }
      }
      art.forEach((a, k) => {
        for (const b of art.slice(k + 1)) expect(apart({ x: a.x, w: WALL_ART[a.kind].w }, { x: b.x, w: WALL_ART[b.kind].w })).toBe(true);
      });
    });
  });

  it('keeps what is on the walls of the corridors away from sockets, branches and the cable', () => {
    look.corridors.forEach((details, c) => {
      for (const { x, w, up, h } of details) {
        expect(up).toBeGreaterThanOrEqual(0);
        expect(up + h).toBeLessThanOrEqual(CORRIDOR_H);
        expect(up > CABLE_H + 14 || up + h < CABLE_H - 14).toBe(true);
        for (const socket of state.corridors[c]!.sockets) {
          const onItsSide = socket.side === 'up' ? up > CABLE_H : up < CABLE_H;
          if (onItsSide) expect(Math.abs(socket.x - x)).toBeGreaterThanOrEqual(w / 2 + BRANCH_CLEAR);
        }
      }
      details.forEach((a, k) => {
        for (const b of details.slice(k + 1)) expect(apart(a, b) || a.up + a.h <= b.up || b.up + b.h <= a.up).toBe(true);
      });
    });
  });
});

it('no two houses have the same face', () => {
  const faces = looks.map(({ look }) => JSON.stringify([look.tint, look.roof.map((r) => r.kind)]));
  expect(new Set(faces).size).toBe(HOUSES.length);
});

it('nearly every room has something on the wall', () => {
  const rooms = looks.flatMap(({ look }) => look.rooms);
  expect(rooms.filter((r) => r.art.length === 0).length).toBeLessThanOrEqual(rooms.length / 8);
});
