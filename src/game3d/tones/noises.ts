// Every short sound of Mars: bells, boots, doors, hens. Each one is a small recipe.
import { buffer, ready } from './band';
import { hen, holds, iron, make, nearest, newborn } from './samples';
import { ASKS, EVENING, WHOLE, type Who } from './score';
import { gate, hiss, tape, tone, type Room } from './tools';

const some = (a: number, b: number) => a + Math.random() * (b - a);
/** One note of an instrument. */
function note(r: Room, t: number, who: Who, pitch: number, loud: number, { long = 1.2, echo = 0.4 }: { long?: number; echo?: number } = {}) {
  const key = nearest(who, pitch);
  const s = r.ctx.createBufferSource();
  s.buffer = buffer(`${who}${key}`, () => make(who, key));
  s.playbackRate.value = 2 ** ((pitch - key) / 12);
  s.loop = holds(who);
  s.connect(gate(r, t, { loud: loud * 0.5, long, rise: holds(who) ? Math.min(0.4, long * 0.3) : 0.002, echo, stay: 0.45 }));
  s.start(t, holds(who) ? Math.random() * 0.9 : 0);
  s.stop(t + long + 0.05);
}
const notes = (r: Room, t: number, who: Who, keys: number[], gap: number, loud: number, o: { long?: number; echo?: number } = {}) => keys.forEach((k, i) => note(r, t + i * gap, who, k, loud, o));

/** Something is hit: metal rings at heights that do not fit together, and wood hardly rings at all. */
const clink = (r: Room, t: number, hz: number, loud: number, long = 0.25, echo = 0.2) => [1, 1.52, 2.44, 3.37].forEach((k, i) => tone(r, t, hz * k, { loud: loud / (1 + i), long: long / (1 + i * 0.5), rise: 0.001, echo }));
const tock = (r: Room, t: number, hz: number, loud: number) => { tone(r, t, hz * 1.3, { to: hz, bend: 0.03, loud, long: 0.09, rise: 0.001, echo: 0.1 }); hiss(r, t, { from: hz * 3, loud: loud * 0.5, long: 0.03, sharp: 1.5 }); };
const thud = (r: Room, t: number, loud: number, hz = 88, long = 0.24) => { tone(r, t, hz * 1.5, { to: hz * 0.5, bend: long * 0.6, loud, long, rise: 0.003 }); hiss(r, t, { kind: 'lowpass', from: 620, to: 180, loud: loud * 0.5, long: long * 0.5 }); };
const sand = (r: Room, t: number, loud: number, hz = 1500, long = 0.1) => hiss(r, t, { from: hz, to: hz * 0.6, loud, long, rise: long * 0.2, sharp: 0.8 });

const count = new Map<string, { n: number; t: number }>();
/** 0, 1, 2 and so on, as long as the same thing happens again and again. After a pause it begins anew. */
function nth(name: string, t: number, pause: number): { n: number; after: number; before: number } {
  const was = count.get(name);
  const after = was ? t - was.t : 99;
  const n = was && after >= 0 && after < pause ? was.n + 1 : 0;
  count.set(name, { n, t });
  return { n, after, before: was?.n ?? 0 };
}
/** What takes a moment to make. It is made before it is needed, or the picture would stop for a blink, and the child must not stutter. */
const TAPES: [string, () => Float32Array][] = [...[0, 1, 2, 3, 4].map((i): [string, () => Float32Array] => [`iron${i}`, () => iron(i)]), ['newborn', newborn], ...[0, 1, 2, 3].map((i): [string, () => Float32Array] => [`hen${i}`, () => hen(i)])];
/** Makes the next one of them. False when all are there. */
export function prepare(): boolean {
  const next = TAPES.find(([name]) => !ready(name));
  if (next) buffer(...next);
  return next !== undefined;
}
const ring = (r: Room, t: number, place: number, loud: number) => tape(r, t, buffer(`iron${place}`, () => iron(place)), { loud, echo: 0.34 });

type Noise = (r: Room, t: number) => void;
export type NoiseName =
  | 'bell' | 'supper' | 'hiss' | 'patch' | 'hook' | 'unhook' | 'rope' | 'thump' | 'step' | 'jump' | 'touchdown' | 'land' | 'hen' | 'henCatch' | 'lampOn' | 'lampOff'
  | 'hatch' | 'breathIn' | 'breathOut' | 'stone' | 'thunder' | 'knock' | 'door' | 'present' | 'yard' | 'golden' | 'paper' | 'cry' | 'ship' | 'phone'
  | 'wipe' | 'sweep' | 'dig' | 'slide' | 'drop' | 'splash' | 'crack' | 'spit' | 'soup' | 'spark' | 'glow' | 'type' | 'sign' | 'plug' | 'sleep'
  | 'fuse' | 'flicker' | 'switch' | 'radio' | 'nothing' | 'boost' | 'gate' | 'ready' | 'go' | 'wobble' | 'flap' | 'lantern' | 'win' | 'oops'
  | 'choose' | 'crate' | 'build' | 'join' | 'relief' | 'triumph' | 'idea' | 'bigArrival' | 'bigCrisis' | 'morning' | 'allIn';
export const NOISES: Record<NoiseName, Noise> = {
  /** The iron star. Every stroke hits another place, so whoever goes on ringing plays the breath of the ground. */
  bell: (r, t) => ring(r, t, nth('bell', t, 16).n % ASKS.length, 0.62),
  /** Tom rings for supper: five strokes, always the same. */
  supper: (r, t) => [0, 0.6, 1.2, 2.4, 3.1].forEach((at, i) => ring(r, t + at, i, [0.46, 0.42, 0.56, 0.46, 0.38][i])),
  /** a leak: something says "sss" that should not say anything */
  hiss: (r, t) => {
    hiss(r, t, { kind: 'highpass', from: 2600, loud: 0.1, long: 1.5, rise: 0.02, stay: 0.5, echo: 0.1 });
    hiss(r, t, { from: 2300, to: 1900, loud: 0.24, long: 1.5, rise: 0.02, stay: 0.5, sharp: 14 });
  },
  patch: (r, t) => {
    hiss(r, t, { from: 2600, to: 420, bend: 0.14, loud: 0.34, long: 0.2, sharp: 1.6 });
    thud(r, t + 0.05, 0.42, 110, 0.18);
    tone(r, t + 0.07, 210, { to: 120, loud: 0.16, long: 0.14, kind: 'triangle' });
    notes(r, t + 0.3, 'marimba', [69, 74], 0.11, 0.22);
  },
  hook: (r, t) => { clink(r, t, 1180, 0.15, 0.32); tock(r, t + 0.02, 420, 0.26); clink(r, t + 0.11, 1540, 0.1, 0.5); thud(r, t + 0.12, 0.2, 130, 0.1); },
  unhook: (r, t) => { clink(r, t, 1540, 0.1, 0.18); tock(r, t + 0.07, 330, 0.2); sand(r, t + 0.16, 0.12, 900, 0.22); },
  /** the rope gets tight */
  rope: (r, t) => {
    for (let i = 0; i < 9; i++) { const at = t + 0.5 * (1 - 0.86 ** i) * 1.5; hiss(r, at, { from: 520 + i * 45, loud: 0.16 + i * 0.012, long: 0.03, sharp: 7 }); tone(r, at, 150 + i * 9, { loud: 0.07, long: 0.035, kind: 'sawtooth' }); }
    tone(r, t + 0.58, 92, { to: 84, loud: 0.3, long: 0.5, rise: 0.008, kind: 'triangle' });
  },
  /** a heavy thing, or two boots, come down */
  thump: (r, t) => { thud(r, t, 0.46, some(74, 84), 0.26); sand(r, t + 0.01, 0.2, 900, 0.2); },
  step: (r, t) => {
    // Left and right do not sound the same, and no grain of sand does.
    const { n } = nth('step', t, 2);
    const k = (n % 2 ? 1 : 0.9) * some(0.94, 1.07);
    tone(r, t, 112 * k, { to: 62, loud: 0.15, long: 0.075, rise: 0.003 });
    sand(r, t + 0.004, 0.14 * some(0.8, 1.15), 1350 * k, 0.075);
    sand(r, t + some(0.05, 0.07), 0.075, 2100 * k, 0.06);
  },
  jump: (r, t) => {
    sand(r, t, 0.2, 1100, 0.1);
    hiss(r, t + 0.01, { from: 420, to: 1500, loud: 0.2, long: 0.32, rise: 0.06, sharp: 0.9 });
    tone(r, t, 168, { to: 300, loud: 0.07, long: 0.2, rise: 0.02, kind: 'triangle' });
  },
  /** a whole ship comes down on its four iron feet */
  touchdown: (r, t) => {
    thud(r, t, 0.6, 46, 0.5);
    thud(r, t + 0.09, 0.34, 58, 0.34);
    [0, 0.05, 0.13, 0.2].forEach((at, i) => clink(r, t + at, 210 + i * 46, 0.09, 0.5, 0.4));
    hiss(r, t + 0.04, { from: 900, to: 260, loud: 0.3, long: 2.4, rise: 0.06, echo: 0.4 });
    notes(r, t + 1.1, 'pluck', [50, 57, 62, 66], 0.11, 0.2, { long: 2.2, echo: 0.7 });
  },
  land: (r, t) => { thud(r, t, 0.26, 92, 0.16); sand(r, t + 0.008, 0.16, 1000, 0.17); sand(r, t + 0.07, 0.06, 1900, 0.14); },
  hen: (r, t) => { const i = (nth('hen', t, 60).n + 1) % 4; tape(r, t, buffer(`hen${i}`, () => hen(i)), { loud: 0.17, echo: 0.12, rate: some(0.94, 1.08) }); },
  /** somebody has one under the arm */
  henCatch: (r, t) => { tape(r, t, buffer('hen1', () => hen(1)), { loud: 0.2, echo: 0.12, rate: 1.16 }); for (let i = 0; i < 6; i++) hiss(r, t + 0.04 + i * 0.055, { from: some(1400, 2400), loud: 0.1, long: 0.05, sharp: 1 }); notes(r, t + 0.5, 'marimba', [74, 78, 81], 0.08, 0.24); },
  /**
   * A window gets light. One after the other they play the song of the town, as a music box would.
   * The one that comes after a pause is the pilot's, and has a low note of its own, which stays a question.
   */
  lampOn: (r, t) => {
    const { n, after, before } = nth('lampOn', t, 0.7);
    tock(r, t, 950, 0.05);
    if (n === 0 && before >= 3 && after < 6) {
      count.set('lampOn', { n: 0, t });
      note(r, t + 0.05, 'piano', 64, 0.34, { long: 4, echo: 0.6 });
      note(r, t + 0.09, 'glass', 76, 0.12, { long: 3, echo: 0.9 });
      return;
    }
    const k = EVENING[n % EVENING.length];
    note(r, t + 0.01, 'glass', k + 12, 0.15, { long: 1.6, echo: 0.7 });
    note(r, t + 0.01, 'marimba', k + 12, 0.11, { long: 0.6 });
  },
  /** and dark again: the song goes down, one step for every house */
  lampOff: (r, t) => {
    const { n } = nth('lampOff', t, 30);
    tock(r, t, 620, 0.1);
    note(r, t + 0.02, 'marimba', [74, 71, 69, 66, 64, 62][n % 6] - (n % 12 > 5 ? 7 : 0), 0.2, { long: 0.9, echo: 0.5 });
  },
  hatch: (r, t) => {
    clink(r, t, 520, 0.1, 0.12);
    hiss(r, t + 0.06, { kind: 'highpass', from: 1800, loud: 0.12, long: 0.7, rise: 0.03 });
    tone(r, t + 0.24, 118, { to: 176, loud: 0.11, long: 0.9, rise: 0.1, stay: 0.7, kind: 'triangle' });
    tone(r, t + 0.24, 237, { to: 353, loud: 0.035, long: 0.9, rise: 0.1, stay: 0.7, kind: 'sawtooth' });
    thud(r, t + 1.12, 0.38, 78, 0.24);
    clink(r, t + 1.13, 410, 0.06, 0.3);
  },
  /** the ground: one feels it more than one hears it */
  breathIn: (r, t) => {
    hiss(r, t, { kind: 'lowpass', from: 120, to: 300, loud: 0.34, long: 3.4, rise: 2.5, echo: 0.3 });
    hiss(r, t, { from: 330, to: 620, loud: 0.1, long: 3.3, rise: 2.5, sharp: 1.4, echo: 0.5 });
    tone(r, t, 43, { to: 49, loud: 0.26, long: 3.4, rise: 2.3 });
    tone(r, t, 86, { to: 98, loud: 0.07, long: 3.4, rise: 2.3 });
  },
  breathOut: (r, t) => {
    hiss(r, t, { kind: 'lowpass', from: 460, to: 90, loud: 0.42, long: 5, rise: 0.9, stay: 0.22, echo: 0.3 });
    hiss(r, t, { from: 700, to: 240, loud: 0.16, long: 4.6, rise: 0.8, stay: 0.22, sharp: 1.2, echo: 0.5 });
    tone(r, t, 55, { to: 36.7, loud: 0.3, long: 5, rise: 1, stay: 0.25 });
    tone(r, t, 110, { to: 73.4, loud: 0.1, long: 4.8, rise: 1, stay: 0.25 });
  },
  /** a small stone from the sky hits a roof */
  stone: (r, t) => {
    const f = some(700, 1900);
    tock(r, t, f * 0.5, some(0.05, 0.13));
    clink(r, t, f, some(0.02, 0.05), some(0.1, 0.24));
    if (Math.random() < 0.4) tock(r, t + some(0.08, 0.16), f * 0.55, 0.035);
  },
  /** a storm behind the hills */
  thunder: (r, t) => {
    hiss(r, t, { kind: 'lowpass', from: 210, to: 60, loud: 0.5, long: 3.4, rise: 0.25, echo: 0.5 });
    [0.3, 0.75, 1.4, 1.9].forEach((at, i) => hiss(r, t + at + some(-0.08, 0.08), { kind: 'lowpass', from: 260 - i * 35, to: 70, loud: 0.34 - i * 0.06, long: 1.1, rise: 0.08, echo: 0.4 }));
    hiss(r, t + 0.25, { from: 420, to: 170, loud: 0.22, long: 1.5, rise: 0.05, sharp: 0.7, echo: 0.6 });
    tone(r, t + 0.1, 52, { to: 34, loud: 0.3, long: 2.4, rise: 0.2 });
  },
  knock: (r, t) => [0, 0.19, 0.42].forEach((at, i) => { tock(r, t + at, 230 + i * 9, 0.3); thud(r, t + at, 0.16, 120, 0.09); }),
  door: (r, t) => {
    tock(r, t, 480, 0.16);
    for (let i = 0; i < 7; i++) tone(r, t + 0.1 + i * 0.05 * (1 + i * 0.05), 300 + i * 26, { to: 320 + i * 30, loud: 0.022, long: 0.05, kind: 'sawtooth' });
    thud(r, t + 0.62, 0.26, 96, 0.16);
    tock(r, t + 0.66, 360, 0.1);
  },
  /** a box opens, and there is something in it */
  present: (r, t) => {
    tock(r, t, 520, 0.2); tock(r, t + 0.1, 640, 0.18);
    hiss(r, t + 0.16, { from: 1200, to: 3200, loud: 0.1, long: 0.25, rise: 0.08 });
    notes(r, t + 0.26, 'pluck', [62, 69, 74, 76, 81], 0.07, 0.3);
    notes(r, t + 0.3, 'glass', [86, 88, 93], 0.14, 0.13, { long: 1.8, echo: 0.8 });
  },
  /** a glass roof unfolds, one pane after the other */
  yard: (r, t) => {
    hiss(r, t, { from: 500, to: 1600, loud: 0.12, long: 1.1, rise: 0.5, echo: 0.2 });
    [74, 76, 81, 78, 86].forEach((k, i) => { tock(r, t + i * 0.17, 700 + i * 60, 0.1); note(r, t + 0.02 + i * 0.17, 'glass', k, 0.18, { long: 1.9, echo: 0.8 }); });
    clink(r, t + 0.92, 1900, 0.05, 0.5, 0.5);
    notes(r, t + 0.95, 'choir', [62, 66, 69], 0, 0.1, { long: 2.4, echo: 0.8 });
  },
  /** the windows of a house turn golden */
  golden: (r, t) => {
    notes(r, t, 'glass', [81, 86, 90], 0.16, 0.13, { long: 2.6, echo: 0.9 });
    note(r, t + 0.3, 'singer', 69, 0.09, { long: 1.6, echo: 0.8 });
    note(r, t, 'piano', 62, 0.2, { long: 2.6, echo: 0.5 });
  },
  paper: (r, t) => [0, 0.07, 0.12, 0.21, 0.26].forEach(at => hiss(r, t + at, { from: some(2600, 4600), loud: some(0.08, 0.15), long: some(0.05, 0.11), rise: 0.012, sharp: 1 })),
  /** the smallest voice on Mars */
  cry: (r, t) => tape(r, t, buffer('newborn', newborn), { loud: 0.17, echo: 0.34 }),
  /** a ship, very far away */
  ship: (r, t) => {
    hiss(r, t, { kind: 'lowpass', from: 130, to: 340, bend: 3, loud: 0.4, long: 7, rise: 3, echo: 0.5 });
    hiss(r, t, { from: 420, to: 260, loud: 0.1, long: 6.6, rise: 2.6, echo: 0.6 });
    tone(r, t, 61, { to: 46, loud: 0.2, long: 6.8, rise: 2.8 });
  },
  /** the good line. Of course it has a bell of its own. */
  phone: (r, t) => [0, 0.72].forEach(at => {
    for (let i = 0; i < 9; i++) { const k = i % 2 ? 1 : 0; note(r, t + at + i * 0.046, 'glass', k ? 93 : 90, 0.11 - i * 0.004, { long: 0.5, echo: 0.5 }); }
  }),

  // Hands, tools and small things
  wipe: (r, t) => hiss(r, t, { from: some(1500, 1900), to: 2700, loud: 0.1, long: 0.2, rise: 0.08, sharp: 1.1 }),
  sweep: (r, t) => { hiss(r, t, { from: 1900, to: 3300, loud: 0.07, long: 0.34, rise: 0.14, sharp: 0.9 }); sand(r, t + 0.24, 0.05, 1500, 0.16); },
  dig: (r, t) => { tock(r, t, 300, 0.09); sand(r, t + 0.01, 0.26, 1000, 0.16); hiss(r, t + 0.19, { from: 1700, to: 800, loud: 0.13, long: 0.34, rise: 0.05, sharp: 0.6 }); },
  /** a lot of sand slides down */
  slide: (r, t) => hiss(r, t, { from: 1100, to: 420, loud: 0.22, long: 0.9, rise: 0.16, stay: 0.2, sharp: 0.6, echo: 0.1 }),
  drop: (r, t) => { const k = some(0.9, 1.25); tone(r, t, 620 * k, { to: 1250 * k, bend: 0.05, loud: 0.13, long: 0.08, rise: 0.002, echo: 1 }); tone(r, t + 0.09, 900 * k, { to: 1500 * k, loud: 0.035, long: 0.06, echo: 1 }); },
  splash: (r, t) => { hiss(r, t, { from: 900, to: 420, loud: 0.26, long: 0.5, rise: 0.02, echo: 0.5 }); [0.06, 0.13, 0.24, 0.3].forEach(at => tone(r, t + at, some(380, 700), { to: some(800, 1300), loud: 0.06, long: 0.07, echo: 0.8 })); },
  crack: (r, t) => { hiss(r, t, { kind: 'highpass', from: 1500, loud: 0.34, long: 0.05, rise: 0.001, echo: 0.6 }); clink(r, t, 880, 0.08, 0.3, 0.6); thud(r, t + 0.02, 0.34, 70, 0.4); hiss(r, t + 0.07, { from: 2400, to: 900, loud: 0.1, long: 0.35, echo: 0.4 }); },
  /** the fire under the pot */
  spit: (r, t) => { hiss(r, t, { from: some(900, 2600), loud: some(0.05, 0.12), long: some(0.012, 0.03), rise: 0.001, sharp: 1.6 }); },
  soup: (r, t) => { tone(r, t, 190, { to: 330, loud: 0.2, long: 0.14, rise: 0.02, echo: 0.1 }); hiss(r, t + 0.02, { from: 520, to: 900, loud: 0.1, long: 0.18, rise: 0.05, sharp: 2 }); },
  /** a stone that shines in the dark is picked up: each one is a step of the breath, higher every time round */
  spark: (r, t) => { const { n } = nth('spark', t, 12); const k = ASKS[n % 5] + 12 + 12 * Math.min(1, Math.floor(n / 5)); note(r, t, 'glass', k, 0.24, { long: 2, echo: 0.8 }); note(r, t + 0.09, 'glass', k + 12 > 98 ? k : k + 12, 0.07, { long: 1.6, echo: 0.9 }); },
  glow: (r, t) => { notes(r, t, 'glass', [74, 76, 81], 0.3, 0.13, { long: 3, echo: 0.95 }); note(r, t, 'choir', 62, 0.14, { long: 3.4, echo: 0.9 }); },
  type: (r, t) => tock(r, t, some(560, 700), 0.13),
  sign: (r, t) => { tock(r, t, 250, 0.3); tock(r, t + 0.21, 262, 0.3); tock(r, t + 0.4, 256, 0.34); notes(r, t + 0.62, 'pluck', [62, 69, 78], 0.05, 0.28); },
  /** Percival sits down and plugs himself in */
  plug: (r, t) => { tock(r, t, 410, 0.24); clink(r, t + 0.02, 900, 0.05, 0.2); tone(r, t + 0.1, 98, { to: 146.8, loud: 0.1, long: 1.6, rise: 0.7, kind: 'triangle', echo: 0.3 }); note(r, t + 0.9, 'glass', 69, 0.1, { long: 3, echo: 0.9 }); },
  /** he gets slower, and then he sleeps */
  sleep: (r, t) => [66, 64, 62, 57].forEach((k, i) => note(r, t + i * (0.34 + i * 0.12), 'accordion', k, 0.3 - i * 0.05, { long: 0.34 + i * 0.16, echo: 0.5 })),
  /** the whole town flickers, and Uma's fuse goes */
  fuse: (r, t) => { hiss(r, t, { kind: 'highpass', from: 2400, loud: 0.24, long: 0.07, rise: 0.001 }); tock(r, t, 190, 0.4); tone(r, t + 0.02, 196, { to: 49, bend: 0.9, loud: 0.16, long: 1, kind: 'sawtooth', rise: 0.01 }); },
  flicker: (r, t) => [0, 0.06, 0.17].forEach(at => { tock(r, t + at, 900, 0.04); tone(r, t + at, 99, { loud: 0.07, long: 0.05, kind: 'sawtooth' }); }),
  switch: (r, t) => { tock(r, t, 760, 0.18); tock(r, t + 0.05, 420, 0.12); },
  /** the radio is switched on */
  radio: (r, t) => { tock(r, t, 900, 0.07); hiss(r, t + 0.02, { from: 1800, loud: 0.12, long: 0.16, rise: 0.01, stay: 0.5, sharp: 1.2 }); },
  /** an engine that would like to start and does not */
  nothing: (r, t) => { for (let i = 0; i < 4; i++) tone(r, t + i * 0.23, 74, { to: 58, loud: 0.2, long: 0.16, kind: 'triangle' }); tone(r, t + 1, 70, { to: 30, loud: 0.18, long: 0.9, kind: 'triangle' }); tock(r, t + 1.9, 300, 0.1); },

  // Games
  boost: (r, t) => { hiss(r, t, { from: 500, to: 2600, bend: 0.3, loud: 0.3, long: 0.7, rise: 0.03, sharp: 0.9 }); tone(r, t, 146, { to: 440, bend: 0.3, loud: 0.13, long: 0.5, kind: 'sawtooth' }); notes(r, t, 'pluck', [74, 81, 86], 0.04, 0.24); },
  gate: (r, t) => { const { n } = nth('gate', t, 20); notes(r, t, 'marimba', [ASKS[n % 5] + 12, ASKS[n % 5] + 19], 0.07, 0.2); },
  /** three, two, one (and "go") */
  ready: (r, t) => { note(r, t, 'melodica', 69, 0.5, { long: 0.34, echo: 0.3 }); tock(r, t, 420, 0.14); },
  go: (r, t) => { notes(r, t, 'melodica', [74, 78, 81], 0, 0.24, { long: 0.8, echo: 0.4 }); tock(r, t, 560, 0.18); },
  /** her car loses its thread */
  wobble: (r, t) => { for (let i = 0; i < 5; i++) tone(r, t + i * 0.13, 420 - i * 34, { to: 300 - i * 24, loud: 0.1, long: 0.14, kind: 'triangle' }); clink(r, t, 610, 0.07, 0.2); },
  /** a dust devil puts on a shirt */
  flap: (r, t) => [0, 0.08, 0.15, 0.25].forEach(at => hiss(r, t + at, { from: 700, to: 340, loud: 0.34, long: 0.07, rise: 0.006, sharp: 0.8 })),
  lantern: (r, t) => { hiss(r, t, { from: 300, to: 700, loud: 0.16, long: 0.6, rise: 0.12 }); note(r, t + 0.14, 'glass', [81, 78, 86, 88][nth('lantern', t, 9).n % 4], 0.1, { long: 2.4, echo: 0.9 }); },
  win: (r, t) => { notes(r, t, 'pluck', [62, 66, 69, 74], 0.08, 0.34); notes(r, t + 0.34, 'melodica', [74, 78, 81], 0, 0.17, { long: 1.5, echo: 0.5 }); notes(r, t + 0.36, 'glass', [86, 90, 93], 0.09, 0.14, { long: 2, echo: 0.8 }); note(r, t + 0.34, 'bass', 38, 0.4, { long: 1.4 }); },
  /** it went wrong, and nobody is to blame */
  oops: (r, t) => { notes(r, t, 'marimba', [67, 66, 64], 0.15, 0.3); note(r, t + 0.48, 'brass', 57, 0.13, { long: 0.7 }); },

  // What the first game had already, but in the key of this music, so that nothing rubs
  choose: (r, t) => { tock(r, t, 620, 0.1); notes(r, t, 'pluck', [74, 81], 0.07, 0.15); },
  crate: (r, t) => { thud(r, t, 0.36, 76, 0.26); sand(r, t + 0.05, 0.14, 1300, 0.22); tock(r, t + 0.02, 240, 0.12); },
  build: (r, t) => { thud(r, t, 0.34, 84, 0.2); [0.13, 0.23, 0.31].forEach((at, i) => tock(r, t + at, [640, 720, 640][i], 0.16)); notes(r, t + 0.42, 'marimba', [69, 74], 0.09, 0.3); note(r, t + 0.52, 'glass', 86, 0.12, { long: 1.8, echo: 0.7 }); },
  join: (r, t) => { notes(r, t, 'marimba', [62, 66, 69, 74], 0.09, 0.3); note(r, t + 0.28, 'glass', 86, 0.1, { long: 1.6, echo: 0.8 }); },
  relief: (r, t) => { for (const k of [50, 57, 62, 66]) note(r, t, 'strings', k, 0.3, { long: 3.2, echo: 0.6 }); notes(r, t + 0.7, 'pluck', [69, 74, 78, 81], 0.12, 0.24); },
  triumph: (r, t) => NOISES.win(r, t),
  idea: (r, t) => NOISES.spark(r, t),
  bigArrival: (r, t) => NOISES.glow(r, t),
  bigCrisis: (r, t) => NOISES.thunder(r, t),

  /** good morning */
  morning: (r, t) => { notes(r, t, 'piano', [62, 64, 69], 0.32, 0.34, { long: 2.6, echo: 0.5 }); notes(r, t + 0.96, 'glass', [78, 81], 0.24, 0.13, { long: 2.4, echo: 0.9 }); note(r, t, 'choir', 57, 0.1, { long: 3.4, echo: 0.8 }); },
  /**
   * "All in." For the very last moment: the breath of the ground once, and this time all of it. Ten seconds.
   * It fits over the music called home, and over silence.
   */
  allIn: (r, t) => {
    const at = [0, 0.95, 1.9, 4, 6.1];
    WHOLE.forEach((k, i) => {
      note(r, t + at[i], 'piano', k, 0.5, { long: i === 4 ? 7 : 3.4, echo: 0.6 });
      note(r, t + at[i], 'glass', k + 12, 0.17, { long: i === 4 ? 6 : 3, echo: 0.9 });
    });
    for (const [when, keys, long] of [[0, [43, 59, 62], 3.9], [3.9, [45, 55, 61], 2.3], [6.1, [38, 54, 57, 62], 6.4]] as const) for (const k of keys) {
      note(r, t + when, 'choir', Math.max(48, k), 0.15, { long: long + 0.5, echo: 0.8 });
      if (k < 48) note(r, t + when, 'bass', k, 0.4, { long });
    }
    ring(r, t + 6.1, 0, 0.16);
  },
};
/** Seconds that must lie between two of the same kind, and how loudly the music makes room. */
export const GAPS: Partial<Record<NoiseName, number>> = { step: 0.09, thump: 0.12, land: 0.12, stone: 0.02, lampOn: 0.05, lampOff: 0.05, type: 0.03, drop: 0.05, spark: 0.06, wipe: 0.12, hen: 0.15 };
export const HUSH: Partial<Record<NoiseName, [much: number, seconds: number]>> = { supper: [0.45, 5], bell: [0.6, 2.5], cry: [0.25, 4], allIn: [0.1, 10], breathOut: [0.6, 4], phone: [0.5, 1.5], thunder: [0.7, 2] };
