/**
 * The free music of the video export. Every track is an original loop written
 * here as notes and played by a small synth in the browser: there is no audio
 * file to host and no licence to clear.
 */

const SAMPLE_RATE = 44100;

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

type Voice = {
  wave: OscillatorType;
  gain: number;
  attack: number;
  /** Seconds to fall from the peak towards `sustain`. */
  decay: number;
  /** Level held after the decay, as a share of the peak. */
  sustain: number;
  release: number;
  /** Low-pass cutoff in Hz. */
  cutoff?: number;
  /** Extra oscillators, in cents from the note. */
  detune?: number[];
  /** Share sent to the echo, 0 to 1. */
  echo?: number;
};

const PIANO: Voice = { wave: "triangle", gain: 0.22, attack: 0.004, decay: 1.1, sustain: 0, release: 0.25, cutoff: 3200, echo: 0.18 };
const KEYS: Voice = { wave: "triangle", gain: 0.15, attack: 0.008, decay: 1.6, sustain: 0.1, release: 0.3, cutoff: 1500, echo: 0.12 };
const PLUCK: Voice = { wave: "triangle", gain: 0.24, attack: 0.002, decay: 0.28, sustain: 0, release: 0.12, cutoff: 4200, echo: 0.3 };
const BELL: Voice = { wave: "sine", gain: 0.1, attack: 0.002, decay: 0.8, sustain: 0, release: 0.3, detune: [1900], echo: 0.3 };
const PAD: Voice = { wave: "sawtooth", gain: 0.03, attack: 0.5, decay: 2, sustain: 0.8, release: 0.9, cutoff: 1100, detune: [-9, 8], echo: 0.1 };
const SOFT_PAD: Voice = { wave: "sine", gain: 0.06, attack: 0.4, decay: 2, sustain: 0.9, release: 0.8 };
const BASS: Voice = { wave: "triangle", gain: 0.4, attack: 0.006, decay: 0.5, sustain: 0.55, release: 0.08, cutoff: 600 };
const SYNTH_BASS: Voice = { wave: "sawtooth", gain: 0.2, attack: 0.004, decay: 0.2, sustain: 0.4, release: 0.05, cutoff: 520 };
const STAB: Voice = { wave: "sawtooth", gain: 0.055, attack: 0.004, decay: 0.18, sustain: 0.2, release: 0.1, cutoff: 2600, detune: [10], echo: 0.25 };
const LEAD: Voice = { wave: "triangle", gain: 0.16, attack: 0.01, decay: 0.6, sustain: 0.5, release: 0.2, cutoff: 3000, echo: 0.3 };
const WARM_LEAD: Voice = { ...LEAD, gain: 0.18, cutoff: 1600, echo: 0.2 };

/** Instruments placed on a beat grid. `at` and `beats` are counted in beats from the start of the loop. */
class Kit {
  /** Where the loop starts in the render, in seconds. */
  origin = 0;
  private buses = new Map<string, AudioNode>();

  constructor(
    private ctx: OfflineAudioContext,
    private dry: AudioNode,
    private wet: AudioNode,
    private noise: AudioBuffer,
    private beat: number,
  ) {}

  private time(at: number) {
    return this.origin + at * this.beat;
  }

  private bus(cutoff = 0, echo = 0) {
    const key = `${cutoff}:${echo}`;
    const known = this.buses.get(key);
    if (known) return known;
    const input = this.ctx.createGain();
    let tail: AudioNode = input;
    if (cutoff) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = cutoff;
      filter.Q.value = 0.5;
      input.connect(filter);
      tail = filter;
    }
    tail.connect(this.dry);
    if (echo) {
      const send = this.ctx.createGain();
      send.gain.value = echo;
      tail.connect(send);
      send.connect(this.wet);
    }
    this.buses.set(key, input);
    return input;
  }

  play(voice: Voice, at: number, note: number, beats: number, level = 1) {
    const start = this.time(at);
    const end = Math.max(start + beats * this.beat, start + voice.attack + 0.01);
    const peak = voice.gain * level;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + voice.attack);
    env.gain.setTargetAtTime(peak * voice.sustain, start + voice.attack, voice.decay / 3);
    env.gain.setTargetAtTime(0, end, voice.release / 3);
    env.connect(this.bus(voice.cutoff, voice.echo));
    for (const cents of [0, ...(voice.detune ?? [])]) {
      const osc = this.ctx.createOscillator();
      osc.type = voice.wave;
      osc.frequency.value = hz(note);
      osc.detune.value = cents;
      osc.connect(env);
      osc.start(start);
      osc.stop(end + voice.release * 2);
    }
  }

  chord(voice: Voice, at: number, notes: number[], beats: number, level = 1) {
    for (const note of notes) this.play(voice, at, note, beats, level);
  }

  /** A sine falling in pitch (kick) or a short fixed tone (rim, snare body). */
  private thump(at: number, from: number, to: number, gain: number, decay: number, wave: OscillatorType = "sine") {
    const start = this.time(at);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + decay * 0.35);
    env.gain.setValueAtTime(gain, start);
    env.gain.exponentialRampToValueAtTime(0.0008, start + decay);
    osc.connect(env);
    env.connect(this.dry);
    osc.start(start);
    osc.stop(start + decay + 0.02);
  }

  /** A burst of filtered noise: hats, shakers, snares, claps. */
  private hiss(at: number, filter: BiquadFilterType, freq: number, gain: number, decay: number, attack = 0.001) {
    const start = this.time(at);
    const source = this.ctx.createBufferSource();
    const shape = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    source.buffer = this.noise;
    shape.type = filter;
    shape.frequency.value = freq;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(gain, start + attack);
    env.gain.exponentialRampToValueAtTime(0.0008, start + attack + decay);
    source.connect(shape);
    shape.connect(env);
    env.connect(this.dry);
    source.start(start, (at * 0.137) % 0.5);
    source.stop(start + attack + decay + 0.02);
  }

  kick(at: number, level = 1) {
    this.thump(at, 140, 45, 0.9 * level, 0.32);
  }
  snare(at: number, level = 1) {
    this.hiss(at, "bandpass", 1900, 0.34 * level, 0.16);
    this.thump(at, 185, 185, 0.16 * level, 0.09, "triangle");
  }
  clap(at: number, level = 1) {
    this.hiss(at, "bandpass", 1300, 0.3 * level, 0.14);
  }
  rim(at: number, level = 1) {
    this.thump(at, 820, 820, 0.22 * level, 0.035, "triangle");
  }
  hat(at: number, level = 1, decay = 0.04) {
    this.hiss(at, "highpass", 7500, 0.12 * level, decay);
  }
  shaker(at: number, level = 1) {
    this.hiss(at, "bandpass", 5200, 0.09 * level, 0.06, 0.012);
  }
}

type Chord = { bass: number; notes: number[] };

function douceur(k: Kit) {
  const chords: Chord[] = [
    { bass: 48, notes: [60, 64, 67] },
    { bass: 47, notes: [59, 62, 67] },
    { bass: 45, notes: [57, 60, 64] },
    { bass: 41, notes: [57, 60, 65] },
  ];
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    const { bass, notes } = chords[bar % 4];
    const [low, mid, high] = notes;
    k.play(PIANO, b, bass, 3.5);
    [low, mid, high, low + 12, high, mid, high].forEach((note, i) => k.play(PIANO, b + 0.5 + i * 0.5, note, 1, i === 3 ? 0.95 : 0.75));
    k.chord(SOFT_PAD, b, notes.map((n) => n - 12), 4);
  }
  const melody: [number, number, number][] = [[16, 76, 2], [18, 74, 2], [20, 74, 2], [22, 71, 2], [24, 72, 3], [27, 76, 1], [28, 69, 3], [31, 67, 1]];
  for (const [at, note, beats] of melody) k.play(BELL, at, note, beats);
}

function soleil(k: Kit) {
  const chords: Chord[] = [
    { bass: 45, notes: [69, 72, 76] },
    { bass: 41, notes: [69, 72, 77] },
    { bass: 48, notes: [67, 72, 76] },
    { bass: 43, notes: [67, 71, 74] },
  ];
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    const { bass, notes } = chords[bar % 4];
    k.kick(b);
    k.kick(b + 2, 0.9);
    if (bar % 2) k.kick(b + 3.5, 0.6);
    for (const at of [0.75, 1.5, 2.75, 3.5]) k.rim(b + at);
    for (let i = 0; i < 16; i++) k.shaker(b + i * 0.25, [1, 0.4, 0.7, 0.4][i % 4]);
    k.play(BASS, b, bass, 0.75);
    k.play(BASS, b + 1.5, bass, 0.5, 0.85);
    k.play(BASS, b + 2.5, bass, 0.5, 0.85);
    k.play(BASS, b + 3, bass + 7, 0.5, 0.8);
    const pattern: [number, number][] = bar % 2 ? [[0, 2], [0.5, 1], [1.5, 0], [2.25, 1], [3, 2]] : [[0, 0], [0.75, 1], [1.5, 2], [2.5, 1], [3, 2], [3.5, 0]];
    for (const [at, index] of pattern) k.play(PLUCK, b + at, notes[index], 0.5);
    if (bar >= 4) k.chord(PAD, b, notes.map((n) => n - 12), 4);
  }
  const melody: [number, number, number][] = [[16, 81, 1.5], [17.5, 79, 0.5], [18, 76, 2], [20, 77, 1.5], [21.5, 76, 0.5], [22, 72, 2], [24, 79, 1.5], [25.5, 76, 0.5], [26, 72, 2], [28, 74, 1.5], [29.5, 76, 0.5], [30, 79, 2]];
  for (const [at, note, beats] of melody) k.play(LEAD, at, note, beats, 0.7);
}

function fete(k: Kit) {
  const chords: Chord[] = [
    { bass: 41, notes: [65, 68, 72] },
    { bass: 37, notes: [65, 68, 73] },
    { bass: 44, notes: [63, 68, 72] },
    { bass: 39, notes: [63, 67, 70] },
  ];
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    const { bass, notes } = chords[bar % 4];
    for (let beat = 0; beat < 4; beat++) {
      k.kick(b + beat);
      k.hat(b + beat + 0.5, 1, 0.12);
      k.play(SYNTH_BASS, b + beat + 0.5, beat === 3 ? bass + 12 : bass, 0.4);
    }
    k.clap(b + 1);
    k.clap(b + 3);
    for (const at of [0, 0.75, 1.5, 2.5, 3.25]) k.chord(STAB, b + at, notes, 0.3);
    if (bar >= 4) {
      for (let i = 0; i < 16; i++) k.hat(b + i * 0.25, 0.35);
      const [low, mid, high] = notes;
      [low + 12, high, mid + 12, high, low + 12, high, mid + 12, high].forEach((note, i) => k.play(PLUCK, b + i * 0.5, note, 0.4, 0.6));
    }
  }
}

function lofi(k: Kit) {
  const swing = 0.62;
  const chords: Chord[] = [
    { bass: 38, notes: [53, 57, 60, 64] },
    { bass: 43, notes: [53, 57, 59, 64] },
    { bass: 36, notes: [52, 55, 59, 62] },
    { bass: 45, notes: [52, 55, 60, 64] },
  ];
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    const { bass, notes } = chords[bar % 4];
    k.chord(KEYS, b, notes, 1.75);
    k.chord(KEYS, b + 2 + swing, notes, 1.2, 0.8);
    k.play(BASS, b, bass, 1.4);
    k.play(BASS, b + 2 + swing, bass, 0.35, 0.8);
    k.play(BASS, b + 3, bass, 0.8, 0.9);
    k.kick(b, 0.85);
    k.kick(b + 2 + swing, 0.7);
    k.snare(b + 1, 0.6);
    k.snare(b + 3, 0.6);
    for (let beat = 0; beat < 4; beat++) {
      k.hat(b + beat, 0.5);
      k.hat(b + beat + swing, 0.3);
    }
  }
  const melody: [number, number, number][] = [
    [1.62, 69, 0.4], [2, 72, 1.5],
    [5.62, 71, 0.4], [6, 69, 1.5],
    [9, 67, 0.9], [10, 64, 1.6],
    [14.62, 67, 0.4], [15, 69, 0.9],
    [17.62, 72, 0.4], [18, 76, 1.5],
    [21.62, 74, 0.4], [22, 71, 1.5],
    [25, 71, 0.9], [26, 67, 1.6],
    [30, 64, 1.8],
  ];
  for (const [at, note, beats] of melody) k.play(WARM_LEAD, at, note, beats);
}

function souvenirs(k: Kit) {
  const chords: Chord[] = [
    { bass: 40, notes: [52, 59, 64, 67, 71] },
    { bass: 36, notes: [48, 55, 60, 64, 67] },
    { bass: 43, notes: [55, 59, 62, 67, 71] },
    { bass: 38, notes: [50, 57, 62, 66, 69] },
  ];
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    const { bass, notes } = chords[bar % 4];
    [0, 1, 2, 3, 4, 3, 2, 1].forEach((index, i) => k.play(PIANO, b + i * 0.5, notes[index], 1.2, i % 2 ? 0.7 : 0.9));
    k.play(BASS, b, bass, 3.8, 0.8);
    k.chord(PAD, b, notes.slice(1, 4), 4);
    if (bar >= 4) {
      k.kick(b, 0.6);
      k.kick(b + 2, 0.5);
      for (let i = 0; i < 8; i++) k.shaker(b + i * 0.5, i % 2 ? 0.7 : 0.4);
    }
  }
  const melody: [number, number, number][] = [[16, 71, 3], [19, 67, 1], [20, 76, 2], [22, 72, 2], [24, 74, 3], [27, 71, 1], [28, 69, 2], [30, 66, 2]];
  for (const [at, note, beats] of melody) k.play(LEAD, at, note, beats, 0.8);
}

function elan(k: Kit) {
  const chords: Chord[] = [
    { bass: 38, notes: [62, 66, 69] },
    { bass: 45, notes: [61, 64, 69] },
    { bass: 47, notes: [62, 66, 71] },
    { bass: 43, notes: [62, 67, 71] },
  ];
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    const { bass, notes } = chords[bar % 4];
    [0, 1, 2, 1, 0, 1, 2, 1].forEach((index, i) => k.play(PLUCK, b + i * 0.5, notes[index] - 12, 0.4, i % 2 ? 0.6 : 0.85));
    k.play(BASS, b, bass, 1.4);
    k.play(BASS, b + 1.5, bass, 0.4, 0.8);
    k.play(BASS, b + 2, bass, 1.4);
    k.play(BASS, b + 3.5, bass, 0.4, 0.8);
    k.chord(PAD, b, notes, 4);
    for (let beat = 0; beat < 4; beat++) {
      if (bar >= 4 || beat % 2 === 0) k.kick(b + beat, 0.8);
      k.hat(b + beat + 0.5, 0.7);
    }
    k.clap(b + 3, bar >= 4 ? 0.9 : 0.6);
    if (bar >= 4) k.clap(b + 1, 0.9);
  }
  const melody: [number, number, number][] = [[16, 78, 1.5], [17.5, 76, 0.5], [18, 74, 2], [20, 73, 1.5], [21.5, 76, 0.5], [22, 69, 2], [24, 74, 1.5], [25.5, 78, 0.5], [26, 71, 2], [28, 71, 1], [29, 74, 1], [30, 79, 2]];
  for (const [at, note, beats] of melody) k.play(BELL, at, note, beats);
}

export type MusicTrack = { id: string; name: string; mood: string; bpm: number; bars: number; compose: (kit: Kit) => void };

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: "soleil", name: "Soleil", mood: "Afro, chaleureux", bpm: 104, bars: 8, compose: soleil },
  { id: "douceur", name: "Douceur", mood: "Piano calme", bpm: 76, bars: 8, compose: douceur },
  { id: "fete", name: "Fête", mood: "Dance, énergique", bpm: 122, bars: 8, compose: fete },
  { id: "lofi", name: "Lo-fi", mood: "Détendu", bpm: 78, bars: 8, compose: lofi },
  { id: "souvenirs", name: "Souvenirs", mood: "Nostalgique", bpm: 92, bars: 8, compose: souvenirs },
  { id: "elan", name: "Élan", mood: "Pop, positif", bpm: 112, bars: 8, compose: elan },
];

function noiseBuffer(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, SAMPLE_RATE, SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = seed / 1073741823.5 - 1;
  }
  return buffer;
}

async function renderLoop(track: MusicTrack) {
  const beat = 60 / track.bpm;
  const length = Math.round(track.bars * 4 * beat * SAMPLE_RATE);
  // The loop is played twice and the second pass is kept: it starts with the
  // echoes and tails of the first, so it repeats without a gap.
  const ctx = new OfflineAudioContext(2, length * 2, SAMPLE_RATE);

  const dry = ctx.createGain();
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -14;
  squeeze.ratio.value = 3;
  squeeze.attack.value = 0.005;
  squeeze.release.value = 0.15;
  dry.connect(squeeze);
  squeeze.connect(ctx.destination);

  const wet = ctx.createGain();
  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = beat * 0.75;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 2600;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const back = ctx.createGain();
  back.gain.value = 0.6;
  wet.connect(delay);
  delay.connect(tone);
  tone.connect(feedback);
  feedback.connect(delay);
  tone.connect(back);
  back.connect(dry);

  const kit = new Kit(ctx, dry, wet, noiseBuffer(ctx), beat);
  for (const origin of [0, length / SAMPLE_RATE]) {
    kit.origin = origin;
    track.compose(kit);
  }

  const rendered = await ctx.startRendering();
  const passes = [0, 1].map((channel) => rendered.getChannelData(channel).subarray(length, length * 2));
  let peak = 0;
  for (const data of passes) for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const scale = peak > 0 ? 0.85 / peak : 1;
  const loop = ctx.createBuffer(2, length, SAMPLE_RATE);
  passes.forEach((data, channel) => {
    const out = loop.getChannelData(channel);
    for (let i = 0; i < length; i++) out[i] = data[i] * scale;
  });
  return loop;
}

const loops = new Map<string, Promise<AudioBuffer>>();

/** The loop of a track, rendered once and kept. */
export function trackLoop(id: string): Promise<AudioBuffer> {
  const track = MUSIC_TRACKS.find((t) => t.id === id);
  if (!track) return Promise.reject(new Error("Musique inconnue"));
  let loop = loops.get(id);
  if (!loop) {
    loop = renderLoop(track);
    loops.set(id, loop);
    loop.catch(() => loops.delete(id));
  }
  return loop;
}

/** Decodes a music file picked by the user (MP3, M4A, WAV…). It never leaves the browser. */
export async function decodeMusic(file: File): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  return ctx.decodeAudioData(await file.arrayBuffer());
}

/** Repeats (or cuts) a piece of music to exactly `seconds`, with a fade at the end. */
export async function soundtrack(music: AudioBuffer, seconds: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const source = ctx.createBufferSource();
  source.buffer = music;
  source.loop = true;
  const level = ctx.createGain();
  const fade = Math.min(1.5, seconds / 4);
  level.gain.setValueAtTime(0, 0);
  level.gain.linearRampToValueAtTime(1, 0.04);
  level.gain.setValueAtTime(1, seconds - fade);
  level.gain.linearRampToValueAtTime(0, seconds);
  source.connect(level);
  level.connect(ctx.destination);
  source.start(0);
  return ctx.startRendering();
}
