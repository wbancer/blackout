import { Container, type Renderer } from 'pixi.js';
import type { Start } from './address';
import { HOUSES } from './data/houses';
import { addScore, isBest, scoreOf } from './high-scores';
import { createLoop } from './loop';
import { createHud } from './render/hud';
import { createScene, type Scene } from './render/scene';
import type { SaveFile, Settings } from './save';
import { createGame, stepGame, win, type GameEvent, type GameState } from './sim/game';
import type { Input } from './sim/types';
import type { Words } from './ui/words';

interface Game {
  start: Start;
  state: GameState;
  scene: Scene;
  advance: ReturnType<typeof createLoop>;
  /** Whether its last score is the best of all. */
  isBest: boolean;
}

/** The game, if one is being played: its state and its picture, and what is saved of it. Nothing of it moves but by `update`. */
export function createPlay(renderer: Renderer, save: SaveFile, readInput: () => Input, hear: (state: GameState, events: readonly GameEvent[]) => void) {
  const view = new Container();
  const hud = createHud();
  view.addChild(hud.view);
  view.visible = false;
  let game: Game | null = null;
  let settings: Settings | undefined;

  function showScene(current: Game) {
    current.scene.destroy();
    current.scene = createScene(current.state, renderer, settings!);
    view.addChildAt(current.scene.view, 0);
  }

  /** A house counts as reached when it is entered. */
  function saveReached({ state: { stage }, start }: Game) {
    if (start.isSaved && stage.kind === 'house' && stage.def.number > save.data.reached) save.change({ reached: stage.def.number });
  }

  function saveScore(current: Game) {
    if (!current.start.isSaved) return;
    const { scores } = save.data;
    const entry = scoreOf(current.state, new Date());
    current.isBest = isBest(scores, entry);
    save.change({ scores: addScore(scores, entry) });
  }

  function react(current: Game, event: GameEvent) {
    const { type } = event;
    if (type === 'gameOver' || type === 'won') saveScore(current);
    if (type === 'houseStarted') saveReached(current);
    if (type === 'houseStarted' || type === 'sewerStarted' || type === 'won') showScene(current);
    else current.scene.react(event);
  }

  /** Ends the game. Given up, its score counts as well. */
  function leave() {
    if (!game) return;
    if (game.state.status === 'playing' || game.state.status === 'houseComplete') saveScore(game);
    game.scene.destroy();
    game = null;
    view.visible = false;
  }

  function begin(start: Start, seed: number) {
    leave();
    const state = createGame(HOUSES, seed, start.index, start.kind);
    if (start.isEnding) win(state);
    const scene = createScene(state, renderer, settings!);
    view.addChildAt(scene.view, 0);
    view.visible = true;
    const begun: Game = {
      start,
      state,
      scene,
      advance: createLoop(() => {
        begun.scene.remember();
        const events = stepGame(state, readInput());
        hear(state, events);
        for (const event of events) react(begun, event);
      }),
      isBest: false,
    };
    game = begun;
    saveReached(begun);
  }

  return {
    view,
    get state(): GameState | null {
      return game?.state ?? null;
    },
    /** What is seen of it, or null: a new one for each place. */
    get scene(): object | null {
      return game?.scene ?? null;
    },
    begin,
    /** Begins once more where the last game began. */
    again(seed: number) {
      if (game) begin(game.start, seed);
    },
    leave,
    /** The picture stays, without the words over it. */
    pause: (isPaused: boolean) => hud.showOverlay(!isPaused),
    use(next: Settings) {
      const isSeen = next.quality !== settings?.quality || next.shake !== settings.shake;
      settings = next;
      if (!game || !isSeen) return;
      showScene(game);
      // It may stand still from here on.
      game.scene.update(0, 0);
    },
    update(seconds: number, words: Words) {
      if (!game) return;
      // First, because it may replace the scene.
      const alpha = game.advance(seconds);
      hud.update(game.state, seconds, words, game.isBest);
      const { scene } = game;
      scene.view.visible = !hud.hidesLevel();
      if (scene.view.visible) scene.update(alpha, seconds);
    },
  };
}
