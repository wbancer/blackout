import type { Heard } from './hearing';
import type { SoundName } from './recipes';

/** One sound that is to be heard now. Its volume comes on top of how loud it is by itself. */
export interface Cue extends Heard {
  sound: SoundName;
  /** 1: as it is written. */
  pitch: number;
  /** Seconds until it begins. */
  wait?: number;
}
