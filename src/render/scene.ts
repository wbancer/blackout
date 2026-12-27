import type { Container, Renderer } from 'pixi.js';
import type { Settings } from '../save';
import type { GameEvent, GameState } from '../sim/game';
import { createEndingScene } from './ending-scene';
import { createHouseScene } from './house-scene';
import { createSewerScene } from './sewer-scene';

/** Picture of one stage or of the ending, with everything that belongs to it. It keeps the state that it was made for. */
export interface Scene {
  view: Container;
  /** To be called before each step of the simulation. */
  remember(): void;
  /** Shows what has just happened. */
  react(event: GameEvent): void;
  /** `alpha`: how far the display is between the last step and the next one. */
  update(alpha: number, seconds: number): void;
  /** Shared gradients are kept: `destroy(true)` would take them away from the next scene. */
  destroy(): void;
}

/** Picture of where the game is now. */
export function createScene({ status, stage, houses }: GameState, renderer: Renderer, { quality, shake }: Settings): Scene {
  if (status === 'won') return createEndingScene(houses, renderer, quality);
  return stage.kind === 'house' ? createHouseScene(stage, renderer, quality, shake) : createSewerScene(stage, houses, renderer, quality);
}
