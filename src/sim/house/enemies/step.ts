import type { Rng } from '../../rng';
import type { EnemyDef, HouseDef } from '../def';
import type { HouseEvent, HouseState } from '../step';
import { createBat, stepBat, type Bat } from './bat';
import { stepCaterpillar } from './caterpillar';
import { pushPlayer, stepRat } from './rat';
import { createSpark, stepSpark, type Spark } from './spark';
import { createSpider, stepSpider } from './spider';
import { createVermin, type Vermin } from './vermin';

export type Enemy = Vermin | Bat | Spark;

export const createEnemies = ({ enemies }: HouseDef): Enemy[] => enemies.map(createEnemy);

function createEnemy(def: EnemyDef): Enemy {
  switch (def.kind) {
    case 'caterpillar':
    case 'rat':
      return createVermin(def);
    case 'spider':
      return createSpider(def);
    case 'bat':
      return createBat();
    case 'spark':
      return createSpark(def);
  }
}

/** Moves all enemies by one DT and lets them meet the player. */
export function stepEnemies(state: HouseState, rng: Rng): HouseEvent[] {
  const events = state.enemies.flatMap((enemy) => stepEnemy(state, enemy, rng));
  state.enemies = state.enemies.filter((enemy) => enemy.mode !== 'gone');
  return [...events, ...pushPlayer(state)];
}

function stepEnemy(state: HouseState, enemy: Enemy, rng: Rng): HouseEvent[] {
  switch (enemy.kind) {
    case 'caterpillar':
      return stepCaterpillar(state, enemy);
    case 'rat':
      return stepRat(state, enemy);
    case 'spider':
      return stepSpider(state, enemy, rng);
    case 'bat':
      return stepBat(state, enemy, rng);
    case 'spark':
      return stepSpark(state, enemy, rng);
  }
}
