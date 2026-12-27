import { ATTACK_SECONDS, LEAD_SECONDS, secondsOfPiece, type Glide, type Layer, type Piece } from './piece';

export const SAMPLE_RATE = 44_100;
/** Above this, everything gets softer. */
const CEILING_HZ = 5200;
/** What is left of a layer when it is over: too little to be heard. */
const SILENCE = 0.001;

/** A piece as it is played. One that is endless begins again at `loop.end`, from `loop.start` on. */
export interface Take {
  buffer: AudioBuffer;
  loop: { start: number; end: number } | null;
}

function glide(param: AudioParam, value: Glide, from: number, to: number, isEven = false) {
  if (typeof value === 'number') return void (param.value = value);
  param.setValueAtTime(value[0], from);
  if (isEven) param.linearRampToValueAtTime(value[1], to);
  else param.exponentialRampToValueAtTime(value[1], to);
}

/** Noise that begins again after so many seconds without a seam. */
function createNoise(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
  return buffer;
}

function addLayer(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, layer: Layer, at: number, end: number) {
  const { wave, hz, seconds, attack = ATTACK_SECONDS, hold = 0, gain, filter, pan, wobble } = layer;
  const stop = seconds === undefined ? end : at + seconds;
  let source: AudioScheduledSourceNode;
  if (wave === 'noise') {
    source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
    // Not the same piece of noise each time.
    (source as AudioBufferSourceNode).start(at, seconds === undefined ? 0 : Math.random() * noise.duration);
  } else {
    source = new OscillatorNode(ctx, { type: wave });
    glide((source as OscillatorNode).frequency, hz!, at, stop);
    source.start(at);
  }
  source.stop(stop);

  let last: AudioNode = source;
  const then = <T extends AudioNode>(node: T): T => (last = last.connect(node)) as T;
  if (filter) {
    const node = then(new BiquadFilterNode(ctx, { type: filter.type, Q: filter.q ?? 0 }));
    glide(node.frequency, filter.hz, at, stop);
  }
  const strength = then(new GainNode(ctx, { gain })).gain;
  if (seconds !== undefined) {
    const full = Math.min(at + attack + hold, stop - 0.004);
    strength.setValueAtTime(0, at);
    strength.linearRampToValueAtTime(gain, at + attack);
    strength.setValueAtTime(gain, full);
    strength.exponentialRampToValueAtTime(gain * SILENCE, stop);
  }
  if (wobble) {
    const node = then(new GainNode(ctx, { gain: 1 - wobble.depth / 2 }));
    const wave = new OscillatorNode(ctx, { frequency: wobble.hz });
    wave.connect(new GainNode(ctx, { gain: wobble.depth / 2 })).connect(node.gain);
    wave.start(at);
    wave.stop(stop);
  }
  if (pan !== undefined) glide(then(new StereoPannerNode(ctx)).pan, pan, at, stop, true);
  last.connect(out);
}

/** Many notes at once take long, however short they are. So a long piece is rendered in slices of this length first. */
const SLICE_SECONDS = 2;

/** All layers that begin within the same slice, from its beginning until the last of them is over. */
async function renderSlice(layers: readonly Layer[], from: number, channels: number): Promise<{ buffer: AudioBuffer; from: number }> {
  const end = Math.max(...layers.map(({ at = 0, seconds = 0 }) => at + seconds)) - from;
  const ctx = new OfflineAudioContext(channels, Math.ceil(end * SAMPLE_RATE), SAMPLE_RATE);
  const noise = createNoise(ctx, 1);
  for (const layer of layers) addLayer(ctx, ctx.destination, noise, layer, layer.at! - from, end);
  return { buffer: await ctx.startRendering(), from };
}

/** Turns the plain data of a piece into sound, faster than it is heard and beside everything else. */
export async function render(piece: Piece): Promise<Take> {
  const { layers, gain, period, echo } = piece;
  const seconds = secondsOfPiece(piece);
  const end = period === undefined ? seconds : LEAD_SECONDS + period;
  const channels = layers.some((layer) => layer.pan !== undefined) ? 2 : 1;
  // What an endless piece begins with is heard again after its end.
  const passing = layers.flatMap((layer) => {
    if (layer.seconds === undefined) return [];
    const { at = 0 } = layer;
    return Array.from({ length: Math.ceil((end - at) / seconds) }, (_, i) => ({ ...layer, at: at + i * seconds }));
  });
  const slices = Array.from({ length: Math.ceil(end / SLICE_SECONDS) }, (_, i) => {
    const from = i * SLICE_SECONDS;
    return { from, layers: passing.filter(({ at }) => at >= from && at < from + SLICE_SECONDS) };
  });
  // One after the other: to prepare all of them at once would hold up the picture for too long.
  const rendered: Awaited<ReturnType<typeof renderSlice>>[] = [];
  for (const slice of slices) if (slice.layers.length > 0) rendered.push(await renderSlice(slice.layers, slice.from, channels));

  const ctx = new OfflineAudioContext(channels, Math.ceil(end * SAMPLE_RATE), SAMPLE_RATE);
  const out = new GainNode(ctx, { gain });
  const ceiling = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: CEILING_HZ, Q: 0 });
  out.connect(ceiling).connect(ctx.destination);
  if (echo) {
    const delay = new DelayNode(ctx, { delayTime: echo.seconds });
    out.connect(delay).connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2200, Q: 0 })).connect(new GainNode(ctx, { gain: echo.feedback })).connect(delay);
    delay.connect(new GainNode(ctx, { gain: echo.feedback })).connect(ceiling);
  }
  for (const { buffer, from } of rendered) {
    const source = new AudioBufferSourceNode(ctx, { buffer });
    source.connect(out);
    source.start(from);
  }
  const lasting = layers.filter((layer) => layer.seconds === undefined);
  if (lasting.length > 0) {
    const noise = createNoise(ctx, seconds);
    for (const layer of lasting) addLayer(ctx, out, noise, layer, 0, end);
  }
  return { buffer: await ctx.startRendering(), loop: period === undefined ? null : { start: LEAD_SECONDS, end } };
}
