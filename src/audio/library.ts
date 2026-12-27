import { PIECES, type PieceName } from './pieces';
import { render, type Take } from './render';

/** All that can be heard, once it has been rendered: one piece after the other, those needed first at first. Null if the browser knows no WebAudio. */
export function createLibrary() {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const takes = new Map<PieceName, Take>();
  const ready = (async () => {
    for (const name of Object.keys(PIECES) as PieceName[]) takes.set(name, await render(PIECES[name]));
  })();
  ready.catch((error: unknown) => console.warn('Some sounds are missing', error));
  return { ready, take: (name: PieceName): Take | undefined => takes.get(name) };
}

export type Library = NonNullable<ReturnType<typeof createLibrary>>;
