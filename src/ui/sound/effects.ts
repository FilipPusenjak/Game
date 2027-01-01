// Every sound in the game, made out of tones and hiss while the game runs. There are no sound files.
import { MOODS, type MoodName, type Note } from './tunes';

/** Where sounds go: "dry" is heard as it is, and "hall" gives it an echo as in a large room. */
export interface Room {
  ctx: BaseAudioContext;
  dry: AudioNode;
  hall: AudioNode;
  hiss: AudioBuffer;
}

const hertz = (key: number) => 440 * 2 ** ((key - 69) / 12);

/** Two seconds of hiss, and a hall that dies away. Both are made once. */
export function hissFor(ctx: BaseAudioContext): AudioBuffer {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
export function hallFor(ctx: BaseAudioContext): AudioBuffer {
  const long = 2.6;
  const b = ctx.createBuffer(2, ctx.sampleRate * long, ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const d = b.getChannelData(side);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      // Each step keeps some of the one before, which takes the sharp top off the echo.
      last = last * 0.62 + (Math.random() * 2 - 1) * 0.38;
      d[i] = last * (1 - t) ** 3.2 * Math.min(1, i / (ctx.sampleRate * 0.012));
    }
  }
  return b;
}

interface Shape { loud: number; long: number; /** seconds until it is at its loudest */ rise?: number; /** how much goes into the hall */ echo?: number; /** the part of the time that it stays at its loudest */ stay?: number }

/** Opens a gate at a moment and lets it close softly. Sounds are sent into what it returns. */
function gate(r: Room, t: number, { loud, long, rise = 0.005, echo = 0, stay = 0 }: Shape): GainNode {
  const g = r.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(loud, t + rise);
  if (stay > 0) g.gain.setValueAtTime(loud, t + rise + (long - rise) * stay);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(long, rise + 0.03));
  g.connect(r.dry);
  if (echo > 0) {
    const e = r.ctx.createGain();
    e.gain.value = echo;
    g.connect(e).connect(r.hall);
  }
  return g;
}

function tone(r: Room, t: number, key: number, shape: Shape & { kind?: OscillatorType; to?: number; bend?: number }): void {
  const o = r.ctx.createOscillator();
  o.type = shape.kind ?? 'sine';
  o.frequency.setValueAtTime(hertz(key), t);
  if (shape.to !== undefined) o.frequency.exponentialRampToValueAtTime(hertz(shape.to), t + (shape.bend ?? shape.long));
  o.connect(gate(r, t, shape));
  o.start(t);
  o.stop(t + shape.long + 0.05);
}

/** A soft bell, like a kalimba: a clear tone with a short bright start. */
function bell(r: Room, t: number, key: number, loud: number, long = 1.4, echo = 0.28): void {
  const f = hertz(key);
  const o = r.ctx.createOscillator();
  const bite = r.ctx.createOscillator();
  const much = r.ctx.createGain();
  o.frequency.value = f;
  bite.frequency.value = f * 3.01;
  much.gain.setValueAtTime(f * 0.9, t);
  much.gain.exponentialRampToValueAtTime(f * 0.01, t + 0.16);
  bite.connect(much).connect(o.frequency);
  o.connect(gate(r, t, { loud, long, rise: 0.004, echo }));
  for (const x of [o, bite]) { x.start(t); x.stop(t + long + 0.05); }
}

/** Hiss through a filter that moves: wind, smoke, engines, footsteps. */
function hiss(r: Room, t: number, shape: Shape & { from: number; to?: number; sharp?: number; kind?: BiquadFilterType }): void {
  const n = r.ctx.createBufferSource();
  const f = r.ctx.createBiquadFilter();
  n.buffer = r.hiss;
  n.loop = true;
  f.type = shape.kind ?? 'lowpass';
  f.Q.value = shape.sharp ?? 0.6;
  f.frequency.setValueAtTime(shape.from, t);
  if (shape.to) f.frequency.exponentialRampToValueAtTime(shape.to, t + shape.long);
  n.connect(f).connect(gate(r, t, shape));
  n.start(t, Math.random());
  n.stop(t + shape.long + 0.05);
}

const thud = (r: Room, t: number, loud: number, key = 40) => {
  tone(r, t, key, { loud, long: 0.34, to: key - 14, bend: 0.12 });
  hiss(r, t, { loud: loud * 0.4, long: 0.12, from: 900, to: 200 });
};

/** An engine: a deep rumble and a roar above it, that swells, stays and goes. */
function engine(r: Room, t: number, long: number, loud: number, { rise = 0.5, far = 260 }: { rise?: number; far?: number } = {}): void {
  const roar = r.ctx.createGain();
  roar.gain.setValueAtTime(0.0001, t);
  roar.gain.exponentialRampToValueAtTime(loud, t + rise);
  roar.gain.setValueAtTime(loud, t + rise + (long - rise) * 0.35);
  roar.gain.exponentialRampToValueAtTime(0.0001, t + long);
  roar.connect(r.dry);
  const e = r.ctx.createGain();
  e.gain.value = 0.25;
  roar.connect(e).connect(r.hall);
  for (const [open, shut, much] of [[190, 70, 1.5], [1700, far, 0.72]] as const) {
    const n = r.ctx.createBufferSource();
    const f = r.ctx.createBiquadFilter();
    const g = r.ctx.createGain();
    n.buffer = r.hiss;
    n.loop = true;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(open * 0.4, t);
    f.frequency.exponentialRampToValueAtTime(open, t + rise);
    f.frequency.setValueAtTime(open, t + rise + (long - rise) * 0.3);
    f.frequency.exponentialRampToValueAtTime(shut, t + long);
    g.gain.value = much;
    n.connect(f).connect(g).connect(roar);
    n.start(t, Math.random());
    n.stop(t + long + 0.05);
  }
  // A slow flutter, so that it sounds like fire and not like rain.
  const o = r.ctx.createOscillator();
  const g = r.ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(31, t);
  o.frequency.linearRampToValueAtTime(24, t + long);
  g.gain.value = 0.16;
  const f = r.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 120;
  o.connect(f).connect(g).connect(roar);
  o.start(t);
  o.stop(t + long + 0.05);
}

/** Soft brass for the great moments: a chord that opens. */
function horns(r: Room, t: number, keys: number[], long: number, loud: number): void {
  for (const key of keys) for (const off of [-0.05, 0.05]) {
    const o = r.ctx.createOscillator();
    const f = r.ctx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.value = hertz(key + off);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(1500, t + Math.min(0.22, long * 0.4));
    f.frequency.linearRampToValueAtTime(500, t + long);
    o.connect(f).connect(gate(r, t, { loud: (loud / keys.length) * 0.5, long, rise: 0.05, echo: 0.6, stay: 0.3 }));
    o.start(t);
    o.stop(t + long + 0.05);
  }
}

/** When things happen in the big scenes, in seconds. The pictures (Show.tsx) follow the same clock. */
export const LAUNCH = { fire: 1.7, off: 2.2, sky: 4.9, end: 8.4 };
export const LANDING = { fire: 1.7, down: 4.5, out: 5.3, end: 8.4 };
export const CRISIS = { hit: 2.3, end: 8 };
export const GLOW = { dark: 1.5, end: 8.6 };
export const SILENCE = { hit: 3.2, end: 8.6 };

const chime = (r: Room, t: number, keys: number[], gap: number, loud: number, long = 1.5) => keys.forEach((k, i) => bell(r, t + i * gap, k, loud, long));

export const SOUNDS = {
  tap: (r: Room, t: number) => { tone(r, t, 81, { loud: 0.14, long: 0.06, to: 74 }); },
  more: (r: Room, t: number) => { tone(r, t, 83, { loud: 0.14, long: 0.07, to: 86 }); },
  fewer: (r: Room, t: number) => { tone(r, t, 79, { loud: 0.14, long: 0.07, to: 74 }); },
  /** a building stands: a thump, a few hammer blows and a little shine */
  build: (r: Room, t: number) => {
    thud(r, t, 0.5);
    for (const [at, key] of [[0.13, 76], [0.23, 78], [0.31, 76]]) {
      tone(r, t + at, key, { loud: 0.09, long: 0.07, kind: 'triangle' });
      hiss(r, t + at, { loud: 0.07, long: 0.05, from: 2600, kind: 'bandpass', sharp: 2 });
    }
    bell(r, t + 0.44, 79, 0.11, 0.9);
    bell(r, t + 0.52, 84, 0.1, 1.1);
  },
  crate: (r: Room, t: number) => { thud(r, t, 0.26, 45); hiss(r, t + 0.09, { loud: 0.07, long: 0.16, from: 1800, to: 600 }); },
  /** a paper is signed */
  sign: (r: Room, t: number) => {
    hiss(r, t, { loud: 0.08, long: 0.09, from: 3200, kind: 'bandpass', sharp: 1.4 });
    hiss(r, t + 0.1, { loud: 0.09, long: 0.13, from: 2600, kind: 'bandpass', sharp: 1.4 });
    thud(r, t + 0.29, 0.34, 47);
  },
  choose: (r: Room, t: number) => { bell(r, t, 72, 0.13, 0.7); bell(r, t + 0.08, 79, 0.11, 0.9); },
  join: (r: Room, t: number) => chime(r, t, [67, 71, 74, 79], 0.09, 0.1, 1),
  idea: (r: Room, t: number) => chime(r, t, [72, 76, 79, 83, 88], 0.085, 0.095, 1.5),
  coins: (r: Room, t: number) => {
    for (const [at, key, loud] of [[0, 88, 0.09], [0.07, 93, 0.1], [0.17, 95, 0.05]]) {
      tone(r, t + at, key, { loud, long: 0.42, echo: 0.3 });
      tone(r, t + at, key + 19.2, { loud: loud * 0.25, long: 0.16 });
    }
  },
  /** a rocket far away on the map */
  launch: (r: Room, t: number) => engine(r, t, 3.1, 0.34, { rise: 0.35 }),
  land: (r: Room, t: number) => {
    engine(r, t, 2.5, 0.24, { rise: 1.2 });
    thud(r, t + 2.35, 0.36, 38);
    chime(r, t + 2.6, [67, 74, 79], 0.1, 0.12, 1.4);
  },
  /** the two big scenes, as long as their pictures */
  bigLaunch: (r: Room, t: number) => {
    for (const [i, at] of [0.15, 0.65, 1.15].entries()) tone(r, t + at, 74, { loud: 0.13 + i * 0.01, long: 0.16, kind: 'triangle', echo: 0.3 });
    hiss(r, t, { loud: 0.06, long: 1.9, rise: 0.8, from: 5200, kind: 'highpass' });
    thud(r, t + LAUNCH.fire, 0.6, 38);
    engine(r, t + LAUNCH.fire - 0.05, 5, 0.62, { rise: 0.7, far: 90 });
    // Above the air it becomes quiet, and the stars come out.
    horns(r, t + LAUNCH.sky - 0.3, [48, 55, 60, 64], 3.2, 0.36);
    chime(r, t + LAUNCH.sky + 0.35, [76, 79, 83, 86, 91], 0.24, 0.1, 2.4);
  },
  bigLanding: (r: Room, t: number) => {
    hiss(r, t, { loud: 0.2, long: 2.3, rise: 1.1, from: 500, to: 2400, kind: 'bandpass', sharp: 0.8, echo: 0.2 });
    engine(r, t + LANDING.fire, LANDING.down - LANDING.fire + 0.15, 0.56, { rise: 0.6, far: 700 });
    thud(r, t + LANDING.down, 0.7, 36);
    hiss(r, t + LANDING.down, { loud: 0.12, long: 1.5, from: 1400, to: 200, echo: 0.2 });
    chime(r, t + LANDING.out, [67, 71, 74, 79, 83], 0.13, 0.1, 1.8);
    horns(r, t + LANDING.out + 0.1, [43, 55, 59, 62], 2.6, 0.3);
  },
  /** a ship that does not arrive: nothing loud, only what is missing */
  bigLoss: (r: Room, t: number) => {
    hiss(r, t, { loud: 0.18, long: 1.6, rise: 1.2, from: 500, to: 2400, kind: 'bandpass', sharp: 0.8 });
    thud(r, t + 1.6, 0.6, 34);
    hiss(r, t + 1.6, { loud: 0.3, long: 2.4, from: 900, to: 80, echo: 0.5 });
    [64, 60, 57].forEach((k, i) => bell(r, t + 3 + i * 0.75, k, 0.17, 2.6, 0.9));
  },
  /** the day a great crisis comes: something rolls nearer, strikes, and leaves a cold chord behind */
  bigCrisis: (r: Room, t: number) => {
    hiss(r, t, { loud: 0.26, long: CRISIS.hit + 0.2, rise: CRISIS.hit, from: 90, to: 1500, echo: 0.3 });
    [0, 0.8, 1.5].forEach((d, i) => thud(r, t + d, 0.3 + i * 0.08, 34));
    horns(r, t + 0.2, [36, 43], 2.2, 0.3);
    thud(r, t + CRISIS.hit, 0.8, 30);
    hiss(r, t + CRISIS.hit, { loud: 0.34, long: 2.8, from: 1800, to: 70, echo: 0.5 });
    horns(r, t + CRISIS.hit, [38, 45, 50, 53], 2.4, 0.6);
    horns(r, t + CRISIS.hit + 1.9, [36, 43, 51, 55], 3, 0.42);
    [70, 67, 63, 62].forEach((k, i) => bell(r, t + CRISIS.hit + 2.2 + i * 0.6, k, 0.13, 2.4, 0.9));
  },
  /** everybody hears that something is coming */
  warning: (r: Room, t: number) => {
    horns(r, t, [45, 52], 0.9, 0.44);
    horns(r, t + 0.8, [44, 51], 1.5, 0.44);
    hiss(r, t, { loud: 0.09, long: 2.2, rise: 1.2, from: 120, to: 420 });
    bell(r, t + 1.2, 68, 0.12, 2.2, 0.8);
  },
  /** it is over */
  relief: (r: Room, t: number) => { horns(r, t, [50, 57, 62], 1.1, 0.3); horns(r, t + 0.7, [55, 59, 62, 67], 2.2, 0.36); chime(r, t + 0.8, [74, 79, 83, 86], 0.14, 0.11, 1.8); },
  /** the night when the jars begin to glow: a switch, silence, and then something very small answers */
  bigGlow: (r: Room, t: number) => {
    hiss(r, t, { loud: 0.035, long: GLOW.dark, from: 240, to: 220 });
    thud(r, t + GLOW.dark - 0.05, 0.3, 52);
    [0, 1, 2, 3, 4, 5, 6].forEach(i => bell(r, t + GLOW.dark + 0.7 + i * 0.34, [68, 75, 73, 80, 78, 85, 87][i], 0.1 + i * 0.006, 2.8, 0.95));
    horns(r, t + GLOW.dark + 2.6, [37, 49, 56, 61, 64], 4, 0.26);
    chime(r, t + GLOW.dark + 3.4, [80, 85, 87, 92], 0.3, 0.07, 3);
  },
  /** Earth hangs up: the telephone hums, somebody puts it down, and then there is only the night */
  bigQuiet: (r: Room, t: number) => {
    for (const k of [57, 61]) tone(r, t, k, { loud: 0.05, long: SILENCE.hit, rise: 0.3, stay: 0.94, kind: 'triangle' });
    thud(r, t + SILENCE.hit, 0.36, 50);
    bell(r, t + SILENCE.hit + 0.02, 83, 0.1, 1.2, 0.9);
    horns(r, t + SILENCE.hit + 1, [38, 50, 57, 62], 4, 0.3);
    [69, 74, 77, 74].forEach((k, i) => bell(r, t + SILENCE.hit + 1.6 + i * 0.7, k, 0.11, 2.6, 0.95));
  },
  /** the line goes dead: the hum breaks off, and nothing takes its place for a while */
  bigDead: (r: Room, t: number) => {
    for (const k of [57, 61]) tone(r, t, k, { loud: 0.06, long: SILENCE.hit, rise: 0.2, stay: 0.98, kind: 'triangle' });
    [0.9, 1.7, 2.3, 2.8].forEach(d => hiss(r, t + d, { loud: 0.12, long: 0.16, from: 3000, kind: 'bandpass', sharp: 0.9 }));
    thud(r, t + SILENCE.hit, 0.7, 31);
    tone(r, t + SILENCE.hit + 0.1, 33, { loud: 0.14, long: 5, rise: 1.4, echo: 0.5 });
    [62, 58].forEach((k, i) => bell(r, t + SILENCE.hit + 2 + i * 1.1, k, 0.12, 3, 0.95));
  },
  /** every telephone rings at once */
  bigCalls: (r: Room, t: number) => {
    bell(r, t + 0.5, 81, 0.08, 2, 0.9);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 16; i++) bell(r, t + SILENCE.hit + ring * 1.7 + i * 0.065, i % 2 ? 88 : 84, 0.075, 0.3, 0.5);
    horns(r, t + SILENCE.hit + 1.1, [43, 55, 62, 67], 1.6, 0.34);
    horns(r, t + SILENCE.hit + 2.6, [48, 55, 60, 64, 72], 3, 0.56);
    chime(r, t + SILENCE.hit + 2.8, [76, 79, 84, 88, 91, 96], 0.13, 0.11, 2.4);
  },
  /** an explorer comes to a new world */
  bigArrival: (r: Room, t: number) => {
    horns(r, t + 0.3, [41, 53, 57, 60], 3.4, 0.3);
    horns(r, t + 3.1, [48, 55, 60, 64, 67], 3.6, 0.42);
    chime(r, t + 3.3, [72, 76, 79, 84, 88, 91], 0.16, 0.13, 2.6);
  },
  window: (r: Room, t: number) => { horns(r, t, [55, 62], 0.55, 0.36); horns(r, t + 0.42, [60, 64, 67], 1.7, 0.46); },
  question: (r: Room, t: number) => { bell(r, t, 69, 0.16, 0.9); bell(r, t + 0.17, 74, 0.15, 0.9); bell(r, t + 0.4, 71, 0.13, 1.3); },
  /** the other company was first: a brass band that is a little too pleased with itself */
  taunt: (r: Room, t: number) => {
    [[60, 0], [60, 0.16], [60, 0.32], [64, 0.48], [62, 0.8], [66, 1.02]].forEach(([k, d]) => horns(r, t + d, [k, k + 4], 0.2, 0.34));
    horns(r, t + 1.3, [55, 59, 65], 1.3, 0.36);
    chime(r, t + 1.36, [77, 74, 71, 65], 0.13, 0.09, 1.4);
  },
  ding: (r: Room, t: number) => { bell(r, t, 76, 0.13, 1.1); bell(r, t + 0.12, 81, 0.11, 1.3); },
  alarm: (r: Room, t: number) => {
    for (let i = 0; i < 3; i++) {
      horns(r, t + i * 0.62, [62, 65], 0.34, 0.42);
      horns(r, t + 0.3 + i * 0.62, [57, 60], 0.36, 0.42);
    }
  },
  team: (r: Room, t: number) => {
    hiss(r, t, { loud: 0.09, long: 0.08, from: 2200, kind: 'bandpass', sharp: 3 });
    tone(r, t + 0.07, 76, { loud: 0.08, long: 0.09, kind: 'triangle' });
    hiss(r, t + 0.14, { loud: 0.3, long: 0.5, rise: 0.12, from: 700, to: 2000, kind: 'bandpass', sharp: 0.7 });
  },
  hour: (r: Room, t: number) => { thud(r, t, 0.3, 36); thud(r, t + 0.3, 0.2, 36); },
  calm: (r: Room, t: number) => { chime(r, t, [62, 66, 69, 74], 0.12, 0.11, 1.6); horns(r, t + 0.36, [50, 57, 62, 66], 1.8, 0.22); },
  loss: (r: Room, t: number) => {
    thud(r, t, 0.5, 34);
    hiss(r, t, { loud: 0.14, long: 1.3, from: 600, to: 80, echo: 0.4 });
    [64, 60, 57].forEach((k, i) => bell(r, t + 0.35 + i * 0.36, k, 0.15, 2, 0.8));
  },
  triumph: (r: Room, t: number) => {
    horns(r, t, [60, 64, 67], 0.3, 0.4);
    horns(r, t + 0.24, [60, 64, 67], 0.24, 0.34);
    horns(r, t + 0.44, [65, 69, 72], 0.62, 0.42);
    horns(r, t + 0.98, [48, 55, 64, 67, 72, 76], 2.8, 0.62);
    chime(r, t + 1.05, [79, 84, 88, 91, 96], 0.1, 0.12, 2.2);
  },
  /** a boat leaves: a small horn, and a slow wave against the shore */
  splash: (r: Room, t: number) => {
    horns(r, t, [55, 62], 0.5, 0.26);
    hiss(r, t + 0.3, { loud: 0.12, long: 1.1, rise: 0.35, from: 300, to: 900, echo: 0.3 });
    hiss(r, t + 1, { loud: 0.08, long: 1.3, rise: 0.4, from: 800, to: 250, echo: 0.3 });
  },
  drive: (r: Room, t: number) => {
    engine(r, t, 1.3, 0.12, { rise: 0.25, far: 500 });
    tone(r, t, 40, { loud: 0.1, long: 1.1, rise: 0.2, to: 47, kind: 'triangle' });
  },
  /** every ship is held back: one long, low horn */
  /** the first train, or the first freighter, is proud of itself */
  whistle: (r: Room, t: number) => {
    for (const [at, long] of [[0, 0.28], [0.42, 0.95]]) for (const note of [74, 77, 81]) tone(r, t + at, note, { loud: 0.055, long, to: note + 0.4 });
    hiss(r, t + 0.05, { loud: 0.05, long: 1.3, from: 3200, to: 1400 });
  },
  /** a large and friendly ship */
  horn: (r: Room, t: number) => { horns(r, t, [43, 50], 1.3, 0.5); horns(r, t + 1.5, [43, 50, 55], 1.9, 0.55); chime(r, t + 2.1, [74, 79, 83], 0.12, 0.07, 1.6); },
  hold: (r: Room, t: number) => { horns(r, t, [38, 45, 50], 3.4, 0.55); bell(r, t + 0.9, 69, 0.14, 2.6, 0.9); bell(r, t + 1.7, 65, 0.12, 2.8, 0.9); },
};
export type SoundName = keyof typeof SOUNDS;

/** One note of the music. */
export function playNote(r: Room, name: MoodName, t: number, x: Note): void {
  const m = MOODS[name];
  const { loud } = x;
  if (x.voice === 'bell') bell(r, t, x.pitch, loud * 0.17, x.long, 0.6);
  else if (x.voice === 'bass') {
    // Small loudspeakers cannot play the lowest notes, so the key above it is there too.
    tone(r, t, x.pitch, { loud: loud * 0.16, long: x.long, rise: 0.12 });
    tone(r, t, x.pitch + 12, { loud: loud * 0.07, long: x.long, rise: 0.16, kind: 'triangle' });
  } else if (x.voice === 'thump') {
    tone(r, t, x.pitch + 6, { loud: loud * 0.2, long: x.long, to: x.pitch - 4, bend: 0.08 });
    tone(r, t, x.pitch + 12, { loud: loud * 0.05, long: x.long * 0.6, kind: 'triangle' });
  } else {
    const f = r.ctx.createBiquadFilter();
    const g = r.ctx.createGain();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(m.bright * 0.45, t);
    f.frequency.linearRampToValueAtTime(m.bright, t + x.long * 0.45);
    f.frequency.linearRampToValueAtTime(m.bright * 0.4, t + x.long);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(loud * 0.052, t + x.long * 0.34);
    g.gain.setValueAtTime(loud * 0.052, t + x.long * 0.62);
    g.gain.linearRampToValueAtTime(0.0001, t + x.long + 0.7);
    f.connect(g).connect(r.dry);
    const e = r.ctx.createGain();
    e.gain.value = 0.55;
    g.connect(e).connect(r.hall);
    for (const [off, kind] of [[-0.05, 'sawtooth'], [0.05, 'triangle'], [0.02, 'triangle']] as const) {
      const o = r.ctx.createOscillator();
      o.type = kind;
      o.frequency.value = hertz(x.pitch + off);
      o.connect(f);
      o.start(t);
      o.stop(t + x.long + 0.75);
    }
  }
}
