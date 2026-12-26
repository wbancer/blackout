import type { Graphics } from 'pixi.js';
import { VERMIN } from '../../sim/house/enemies/vermin';
import { BAT_H } from '../../sim/house/enemies/bat';
import type { EnemyKind } from '../../sim/house/def';
import { PLAYER_H } from '../../sim/player';
import { drawCap } from './player';

const BONE = 0xffffff;
const BODY = 0x0b0a14;
const RIBS = 5;

/** What is seen of enemies while the current runs through them. Origin and facing as for the living. */
export function drawSkeleton(g: Graphics, kind: EnemyKind, facing: 1 | -1): void {
  switch (kind) {
    case 'spark':
      return;
    case 'bat':
      return drawBatBones(g);
    case 'spider':
      return drawSpiderBones(g);
  }
  const { halfW, h } = VERMIN[kind];
  const mid = -h * 0.55;
  const neck = halfW * 0.45;
  g.scale.x = facing;
  g.ellipse(-6, mid, halfW + 4, h / 2 + 4).circle(neck + 14, mid - 6, 19).fill(BODY);

  g.moveTo(-halfW, mid + 2).quadraticCurveTo(-halfW / 3, mid - 12, neck, mid - 4);
  if (kind === 'rat') g.moveTo(-halfW, mid + 2).quadraticCurveTo(-halfW - 22, mid + 8, -halfW - 42, mid - 16);
  g.stroke({ width: 4, color: BONE, cap: 'round' });
  for (let i = 0; i < RIBS; i++) {
    const x = -halfW + 6 + (i * (neck + halfW - 8)) / (RIBS - 1);
    g.moveTo(x, mid - 5).quadraticCurveTo(x + 6, mid + 4, x, -3);
  }
  g.stroke({ width: 3, color: BONE, cap: 'round' });

  g.circle(neck + 14, mid - 7, 13).roundRect(neck + 8, mid + 1, 18, 9, 3).fill(BONE);
  g.circle(neck + 11, mid - 8, 4).circle(neck + 21, mid - 8, 3.5).fill(BODY);
  for (const dx of [12, 17, 22]) g.rect(neck + dx, mid + 4, 1.8, 6).fill(BODY);
}

function drawSkull(g: Graphics, x: number, y: number, r: number) {
  g.circle(x, y, r + 4).fill(BODY);
  g.circle(x, y, r).roundRect(x - r * 0.65, y + r * 0.6, r * 1.3, r * 0.7, 2).fill(BONE);
  for (const side of [-1, 1]) g.circle(x + side * r * 0.4, y, r * 0.3);
  g.fill(BODY);
}

/** Dark flesh with bones in it: both along the same lines. */
function strokeBones(g: Graphics, lines: number[][], width = 3.5) {
  for (const style of [{ width: width + 9, color: BODY }, { width, color: BONE }]) {
    for (const line of lines) g.poly(line, false);
    g.stroke({ ...style, cap: 'round', join: 'round' });
  }
}

function drawBatBones(g: Graphics) {
  const mid = -BAT_H / 2;
  const wings = [-1, 1].flatMap((side) => [
    [0, mid, side * 34, mid - 24, side * 64, mid - 6],
    [side * 34, mid - 24, side * 46, mid + 14],
    [side * 34, mid - 24, side * 27, mid + 14],
  ]);
  strokeBones(g, [[0, mid - 8, 0, mid + 14], ...wings]);
  drawSkull(g, 0, mid - 8, 11);
}

function drawSpiderBones(g: Graphics) {
  const mid = -VERMIN.spider.h / 2;
  const legs = [-1, 1].flatMap((side) =>
    [26, 37, 48, 58].map((reach, i) => [0, mid, side * (reach * 0.55 + 6), mid + 20 - i * 5, side * reach, mid - 20]),
  );
  strokeBones(g, legs);
  drawSkull(g, 0, mid, 14);
}

/** The electrician while a spark goes through him: arms and legs flung out. The cap stays on. */
export function drawPlayerBones(g: Graphics, facing: 1 | -1): void {
  g.scale.x = facing;
  const limbs = [-1, 1].flatMap((side) => [
    [0, -34, side * 13, -18, side * 17, -2],
    [0, -56, side * 17, -58, side * 26, -76],
  ]);
  const ribs = [-54, -48, -42].map((y) => [-9, y + 2, 0, y - 1, 9, y + 2]);
  strokeBones(g, [[0, -58, 0, -34], ...limbs, ...ribs]);
  drawSkull(g, 0, -PLAYER_H + 14, 11);
  drawCap(g, -PLAYER_H);
}
