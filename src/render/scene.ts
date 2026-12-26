import type { Container, Renderer } from 'pixi.js';
import type { GameEvent, Stage } from '../sim/game';
import { createHouseScene } from './house-scene';
import { createSewerScene } from './sewer-scene';

/** Picture of one stage, with everything that belongs to it. It keeps the state that it was made for. */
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

export const createScene = (stage: Stage, renderer: Renderer): Scene =>
  stage.kind === 'house' ? createHouseScene(stage) : createSewerScene(stage, renderer);
