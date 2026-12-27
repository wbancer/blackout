import type { Cue } from './cue';
import type { Heard } from './hearing';
import type { Level, Levels } from './lasting';
import type { Library } from './library';
import { PIECES, type PieceName } from './pieces';
import type { LastingName } from './recipes-lasting';
import type { Volumes } from './sound';
import type { TuneName } from './tunes';
import { createVoices } from './voices';

/** How quickly what lasts follows its place and its distance, and how quickly music and volumes change. */
const FOLLOW_SECONDS = 0.06;
const FADE_SECONDS = 0.12;
/** After so many times that, nothing of it is left. */
const GONE = 7;
/** Smaller changes are not heard. */
const TINY = 0.004;

/** Room for everything at once. The compressor makes all of it louder by itself, which is taken back. */
const COMPRESSOR = { threshold: -14, knee: 14, ratio: 10, attack: 0.004, release: 0.2 };
const AFTER = 0.9;

interface Playing {
  source: AudioBufferSourceNode;
  gain: GainNode;
  panner: StereoPannerNode;
}

/** Plays what the library holds, in any context. Nothing else is needed for the whole game than one of these. */
export function createMixer(ctx: BaseAudioContext, library: Library) {
  const compressor = new DynamicsCompressorNode(ctx, COMPRESSOR);
  const master = new GainNode(ctx, { gain: AFTER });
  compressor.connect(master).connect(ctx.destination);
  const buses = { sound: new GainNode(ctx, { gain: 0 }), music: new GainNode(ctx, { gain: 0 }) };
  for (const bus of Object.values(buses)) bus.connect(compressor);
  const voices = createVoices();
  const lasting = new Map<LastingName, Playing>();
  /** Where each of their values goes. */
  const goals = new WeakMap<AudioParam, number>();
  let music: { name: TuneName | null; playing: Playing | null } = { name: null, playing: null };

  /** Begins a piece, or does nothing as long as it is not ready. */
  function begin(name: PieceName, { volume, pan }: Heard, bus: GainNode, { pitch = 1, wait = 0, from = 0 } = {}): Playing | null {
    const take = library.take(name);
    if (!take || from >= take.buffer.duration) return null;
    const { buffer, loop } = take;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: pitch });
    if (loop) Object.assign(source, { loop: true, loopStart: loop.start, loopEnd: loop.end });
    const [gain, panner] = [new GainNode(ctx, { gain: volume }), new StereoPannerNode(ctx, { pan })];
    source.connect(gain).connect(panner).connect(bus);
    source.onended = () => panner.disconnect();
    source.start(ctx.currentTime + wait, from);
    return { source, gain, panner };
  }

  function end({ source, gain }: Playing, seconds: number) {
    gain.gain.setTargetAtTime(0, ctx.currentTime, seconds);
    source.stop(ctx.currentTime + GONE * seconds);
  }

  function follow(param: AudioParam, goal: number) {
    if (Math.abs(goal - (goals.get(param) ?? param.value)) < TINY) return;
    goals.set(param, goal);
    param.setTargetAtTime(goal, ctx.currentTime, FOLLOW_SECONDS);
  }

  return {
    play({ sound, volume, pan, pitch, wait = 0 }: Cue) {
      const seconds = wait + (library.take(sound)?.buffer.duration ?? 0) / pitch;
      const place = voices.ask({ sound, loudness: volume * PIECES[sound].gain, seconds }, ctx.currentTime, lasting.size);
      const playing = place && begin(sound, { volume, pan }, buses.sound, { pitch, wait });
      if (playing) place({ stop: () => end(playing, 0.01) });
    },
    hush: voices.stopAll,
    hold(levels: Levels) {
      const isHeard = (level: Level | undefined): level is Level => level !== undefined && level.volume >= TINY;
      for (const [name, playing] of lasting) {
        if (isHeard(levels[name])) continue;
        end(playing, FADE_SECONDS);
        lasting.delete(name);
      }
      for (const [name, level] of Object.entries(levels) as [LastingName, Level | undefined][]) {
        if (!isHeard(level)) continue;
        const playing = lasting.get(name) ?? begin(name, { ...level, volume: 0 }, buses.sound, level);
        if (!playing) continue;
        lasting.set(name, playing);
        follow(playing.gain.gain, level.volume);
        follow(playing.panner.pan, level.pan);
        follow(playing.source.playbackRate, level.pitch);
      }
    },
    turn(name: TuneName | null, seconds: number) {
      if (name !== music.name) {
        if (music.playing) end(music.playing, FADE_SECONDS);
        music = { name, playing: null };
      }
      if (name && !music.playing) music.playing = begin(name, { volume: 1, pan: 0 }, buses.music, { from: seconds });
    },
    /** All of it: 1 or nothing. */
    fade(to: 0 | 1, seconds: number) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(AFTER * to, ctx.currentTime, seconds);
    },
    volumes(volumes: Volumes) {
      for (const name of ['sound', 'music'] as const) buses[name].gain.setTargetAtTime(volumes[name], ctx.currentTime, FADE_SECONDS / 4);
    },
  };
}
