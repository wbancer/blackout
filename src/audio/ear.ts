import { LOW_CHARGE } from '../sim/battery';
import { STOREY } from '../sim/constants';
import type { GameEvent, GameState, Stage } from '../sim/game';
import { corridorFloor } from '../sim/house/layout';
import { webHolding } from '../sim/house/web';
import type { DeathCause, Player } from '../sim/player';
import type { Cue } from './cue';
import { isFootDown } from './feet';
import { hearFrom } from './hearing';
import type { SoundName } from './recipes';
import { LIVE_CHORDS } from './recipes-live';

/** How far what happens is heard, and how loud it is at least where it matters wherever it is. */
const REACH = 1400;
const LEAST = 0.3;
/** A fall that is deeper than a jump. */
const DEEP = 200;
/** Falls below this are none: he has only been put down. */
const NO_FALL = 8;
/** The last corridor has its own great moment before the hatch opens. */
const EXIT_WAIT = 1.7;
/** How much sounds that come often vary in pitch. */
const VARIATION = 0.08;

const DEATHS: Record<DeathCause, SoundName> = {
  fall: 'deathFall',
  rats: 'deathBite',
  spider: 'deathBite',
  croc: 'deathBite',
  creature: 'deathBite',
  water: 'deathSplash',
  spark: 'deathZap',
  battery: 'deathDark',
};

/** What the player himself does. */
const own = (sound: SoundName, more: Partial<Cue> = {}): Cue => ({ sound, volume: 1, pan: 0, pitch: 1, ...more });

const from = (sound: SoundName, player: Player, at: { x: number; y: number }, more: Partial<Cue> = {}): Cue => {
  const { volume, pan } = hearFrom(player, at, REACH);
  return own(sound, { volume: LEAST + (1 - LEAST) * volume, pan, ...more });
};

/** What an event sounds like. `varied` gives a pitch that is a bit different each time. */
function cuesOf(event: GameEvent, stage: Stage, varied: () => number): Cue[] {
  const { player } = stage;
  const there = (sound: SoundName, more?: Partial<Cue>) => ('x' in event && 'y' in event ? [from(sound, player, event, more)] : [own(sound, more)]);
  switch (event.type) {
    case 'cableLaid':
      return [own('coil', { pitch: varied() })];
    case 'socketConnected':
      return [own('connected')];
    case 'socketLost':
      return [from('chewed', player, { x: event.x, y: corridorFloor(event.corridor) })];
    case 'corridorLive':
      return stage.kind === 'house' ? [own(chordOf(stage.corridors.length, stage.corridors.filter((c) => c.live).length))] : [];
    case 'exitOpened':
      return [own('exit', { wait: EXIT_WAIT })];
    case 'electrocuted':
      return there('zap', { pitch: varied() });
    case 'stomped':
      return there('stomp', { pitch: event.kind === 'rat' ? 1.2 : 1 });
    case 'kicked':
      return there('kick');
    case 'bounced':
      return there('spring');
    case 'grabbed':
      return there('grab');
    case 'dropped':
      return there('drop');
    case 'webTorn':
      return there('tear');
    case 'tvAwake':
    case 'tvCaught':
    case 'bulbCaught':
      return there(event.type);
    case 'wallFound':
      return there('scrape', { pitch: varied() });
    case 'gateLocked':
      return there('locked');
    case 'tvEscaped':
      return [own('tvEscaped')];
    case 'sewerComplete':
      return [own('bell')];
    case 'eggLaid':
      return there('plop');
    case 'hatched':
      return [...there('crack'), ...there(event.into === 'bulb' ? 'bulb' : 'hiss')];
    case 'creatureGone':
      return there('splat');
    case 'died':
      return [own(DEATHS[event.cause])];
    // Music tells of some of these, and the rest matters to nobody.
    default:
      return [];
  }
}

/** Small houses begin further up, so that each ends with the last chord. */
const chordOf = (corridors: number, live: number) => `live${LIVE_CHORDS.length - corridors + live}` as SoundName;

/** What is remembered of a moment, to notice what has changed since. */
interface Moment {
  stage: Stage;
  player: Player;
  charge: number;
  isHeld: boolean;
  trembling: readonly object[];
}

const momentOf = (stage: Stage): Moment => ({
  stage,
  player: { ...stage.player },
  charge: stage.charge,
  isHeld: stage.kind === 'house' && webHolding(stage) !== undefined,
  trembling: stage.kind === 'house' ? stage.enemies.filter((e) => e.mode === 'trembling') : [],
});

/** What the ground under his feet sounds like. */
function footing(stage: Stage): SoundName {
  if (stage.player.mode === 'ladder') return 'rung';
  return stage.kind === 'sewer' && stage.player.y === stage.raft?.y ? 'plank' : 'step';
}

/** The feet of the player: steps, jumps and landings. */
function motion(before: Player, stage: Stage, events: readonly GameEvent[], varied: () => number): Cue[] {
  const { player } = stage;
  const pitch = varied();
  if (isFootDown(before, player)) return [own(footing(stage), { pitch })];
  if (player.mode === 'air') {
    const isThrown = events.some((e) => e.type === 'stomped' || e.type === 'bounced');
    const rose = before.mode === 'air' && before.vy < 0;
    return player.vy < 0 && !rose && !isThrown ? [own('jump', { pitch })] : [];
  }
  if (before.mode !== 'air') return [];
  if (player.mode === 'ladder') return [own('rung')];
  const depth = player.y - before.fallFrom;
  if (player.mode !== 'ground' || depth < NO_FALL) return [];
  const volume = Math.min(1, 0.4 + depth / (2 * STOREY));
  if (depth > DEEP) return [own('thud', { volume })];
  return [own(footing(stage) === 'plank' ? 'plank' : 'land', { volume, pitch })];
}

/** Listens to the game: what happens in it, and what can only be noticed by comparing. */
export function createEar(random: () => number = Math.random) {
  const varied = () => 1 + VARIATION * (2 * random() - 1);
  let last: Moment | null = null;
  return {
    /** To be called after each step of the game, with its events. */
    hear({ stage }: GameState, events: readonly GameEvent[]): Cue[] {
      const [before, now] = [last, momentOf(stage)];
      last = now;
      const cues = events.flatMap((event) => cuesOf(event, stage, varied));
      if (!before) return cues;
      // A charge lasts for more than one place.
      if (before.charge >= LOW_CHARGE && now.charge < LOW_CHARGE) cues.push(own('batteryLow'));
      if (before.stage !== stage) return cues;
      cues.push(...motion(before.player, stage, events, varied));
      if (now.isHeld && !before.isHeld) cues.push(own('tangle'));
      for (const spider of now.trembling) if (!before.trembling.includes(spider)) cues.push(from('tremble', stage.player, spider as { x: number; y: number }));
      return cues;
    },
  };
}
