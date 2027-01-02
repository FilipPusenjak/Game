// The instruments, calculated note by note, as a stone is ground. There are no recordings. Every sample is made once,
// in a few thousandths of a second, and then played higher or lower for the notes beside it.
import { luck, mix, smooth } from '../rules/noise';
import type { Who } from './score';

/** Numbers for one second of sound. The instruments are soft, so they need no more. */
export const RATE = 32000;
export const hertz = (key: number) => 440 * 2 ** ((key - 69) / 12);

/** Everything that rings after one blow: each part of the tone has its own height, loudness and time. */
function ring(seconds: number, parts: [hz: number, loud: number, fades: number][], rise = 0.004): Float32Array {
  const out = new Float32Array(Math.floor(seconds * RATE));
  for (const [hz, loud, fades] of parts) {
    if (hz > RATE * 0.45 || loud < 1e-4) continue;
    const w = (2 * Math.PI * hz) / RATE;
    const d = Math.exp(-1 / (fades * RATE));
    const [c, s] = [Math.cos(w) * d, Math.sin(w) * d];
    let x = 0;
    let y = loud;
    const end = Math.min(out.length, Math.floor(fades * RATE * Math.log(loud / 2e-5)));
    for (let i = 0; i < end; i++) {
      out[i] += x;
      const n = x * c + y * s;
      y = y * c - x * s;
      x = n;
    }
  }
  const up = Math.max(1, Math.floor(rise * RATE));
  for (let i = 0; i < up && i < out.length; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / up);
  const tail = Math.floor(0.08 * RATE);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  return out;
}
/** A puff of noise, such as a hammer in felt or a finger on a string. "dull" from 0 to 1 takes its sharpness away. */
function puff(out: Float32Array, at: number, seconds: number, loud: number, dull: number, seed: number, thin = 0) {
  const r = luck(seed);
  const n = Math.floor(seconds * RATE);
  const from = Math.floor(at * RATE);
  let last = 0;
  let low = 0;
  for (let i = 0; i < n && from + i < out.length; i++) {
    last += (r() * 2 - 1 - last) * (1 - dull);
    low += (last - low) * thin;
    const t = i / n;
    out[from + i] += (last - (thin ? low : 0)) * loud * Math.min(1, i / 30) * (1 - t) ** 2.4;
  }
}
/** Makes the loudest moment as loud as this. */
function even(a: Float32Array, peak = 0.9): Float32Array {
  let top = 0;
  for (const x of a) top = Math.max(top, Math.abs(x));
  if (top > 0) for (let i = 0; i < a.length; i++) a[i] *= peak / top;
  return a;
}

/** The sum of many waves, all at once (a Fourier transform, n is a power of two). */
function unfold(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const a = (2 * Math.PI) / size;
    const [wr, wi] = [Math.cos(a), Math.sin(a)];
    const half = size >> 1;
    for (let k = 0; k < half; k++) {
      // Each column has its own turn, worked out fresh now and then, so that small mistakes do not grow.
      const [cr, ci] = k % 64 === 0 ? [Math.cos(a * k), Math.sin(a * k)] : turn;
      for (let i = k; i < n; i += size) {
        const j = i + half;
        const xr = re[j] * cr - im[j] * ci;
        const xi = re[j] * ci + im[j] * cr;
        re[j] = re[i] - xr;
        im[j] = im[i] - xi;
        re[i] += xr;
        im[i] += xi;
      }
      turn = [cr * wr - ci * wi, cr * wi + ci * wr];
    }
  }
}
let turn: [number, number] = [1, 0];

/** Places in the throat, or in the wood, where a tone gets stronger: [hertz, how wide, how much]. */
type Body = [number, number, number][];
const through = (body: Body, f: number) => body.reduce((s, [at, wide, much]) => s + much / (1 + ((f - at) / wide) ** 2), 0);

/**
 * A tone that can last for ever, because its end fits its beginning. Each part of it is spread a little ("cents"), which
 * turns one singer into twenty. "air" adds the breath of a whistler.
 */
function lasting(key: number, size: number, cents: number, loud: (n: number, f: number) => number, seed: number, air = 0): Float32Array {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const r = luck(seed);
  const f0 = hertz(key);
  const bin = RATE / size;
  const put = (k: number, a: number) => { const turnBy = r() * 2 * Math.PI; re[k] += a * Math.cos(turnBy); im[k] += a * Math.sin(turnBy); };
  for (let n = 1; n * f0 < 7500 && n < 60; n++) {
    const f = n * f0;
    const a = loud(n, f);
    if (a < 1e-4) continue;
    const wide = Math.max(0.5, ((2 ** (cents / 1200) - 1) * f) / bin);
    const mid = f / bin;
    for (let k = Math.max(1, Math.floor(mid - wide * 2.6)); k <= mid + wide * 2.6; k++) put(k, (a * Math.exp(-(((k - mid) / wide) ** 2))) / Math.sqrt(wide));
  }
  if (air) for (let k = Math.floor((f0 * 0.75) / bin); k < (f0 * 1.9) / bin; k++) put(k, air * Math.exp(-(((k * bin) / f0 - 1.05) ** 2) * 9) * Math.sqrt(bin));
  unfold(re, im);
  let sum = 0;
  for (const x of re) sum += x * x;
  const k = 0.2 / Math.sqrt(sum / size);
  return Float32Array.from(re, x => x * k);
}

/** A voice: a tone that rises and falls, in a mouth that opens and closes. Everything may change with the time. */
function voice(seconds: number, seed: number, at: (t: number) => { hz: number; loud: number; body: Body; rough?: number; air?: number }): Float32Array {
  const out = new Float32Array(Math.floor(seconds * RATE));
  const r = luck(seed);
  const MANY = 22;
  const now = new Float64Array(MANY);
  const next = new Float64Array(MANY);
  let phase = 0;
  let shake = 0;
  let wind = 0;
  const STEP = 64;
  for (let i = 0; i < out.length; i += STEP) {
    const { hz, loud, body, rough = 0, air = 0 } = at(i / RATE);
    shake = shake * 0.8 + (r() - 0.5) * 0.02;
    const f = hz * (1 + shake);
    for (let n = 0; n < MANY; n++) {
      const g = (n + 1) * f;
      next[n] = g > 9000 ? 0 : (loud * through(body, g)) / (n + 1) ** 0.75;
    }
    const w = (2 * Math.PI * f) / RATE;
    for (let j = 0; j < STEP && i + j < out.length; j++) {
      phase += w;
      const c = 2 * Math.cos(phase);
      let a = 0;
      let b = Math.sin(phase);
      let sum = 0;
      const k = j / STEP;
      for (let n = 0; n < MANY; n++) {
        sum += b * (now[n] + (next[n] - now[n]) * k);
        [a, b] = [b, c * b - a];
      }
      if (rough) sum *= 1 - rough * (0.5 + 0.5 * Math.sin(phase * 0.5));
      wind += (r() * 2 - 1 - wind) * 0.55;
      out[i + j] = sum + wind * air;
    }
    now.set(next);
  }
  return out;
}

// ---------- the instruments ----------

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** A piano with felt between the hammers and the strings, late in the evening. */
function piano(key: number) {
  const f0 = hertz(key);
  const stiff = 0.00032 * 2 ** ((key - 60) / 15);
  const long = 2.5 * 2 ** (-(key - 60) / 24);
  const parts = upTo(14).flatMap(n => {
    const f = f0 * n * Math.sqrt(1 + stiff * n * n);
    const a = n ** -1.05 * Math.exp(-f / 1950) * Math.abs(Math.sin(Math.PI * n * 0.14)) * 2.2;
    const t = long / (1 + 0.3 * (n - 1));
    // Two strings that are not quite the same: one fades soon, and the other one sings on.
    return [[f, a * 0.62, t * 0.45], [f + 0.16 + n * 0.05, a * 0.38, t * 1.7]] as [number, number, number][];
  });
  const a = ring(Math.min(6, 2.2 + long * 1.5), [...parts, [92, 0.1, 0.035]], 0.0055);
  puff(a, 0, 0.05, 0.16, 0.9, key);
  puff(a, 0.002, 0.014, 0.075, 0.4, key + 100);
  return even(a);
}
function marimba(key: number) {
  const f = hertz(key);
  const k = 2 ** (-(key - 67) / 15);
  const a = ring(0.5 + 2.2 * k, [[f, 1, 0.5 * k], [f * 1.002, 0.3, 0.8 * k], [f * 3.93, 0.24, 0.13 * k], [f * 9.3, 0.09, 0.035]], 0.003);
  puff(a, 0, 0.02, 0.1, 0.8, key);
  return even(a);
}
function glass(key: number) {
  const f = hertz(key);
  const k = 2 ** (-(key - 76) / 26);
  const a = ring(1 + 4 * k, [[f, 1, 1.25 * k], [f * 1.0013, 0.34, 2 * k], [f * 2.01, 0.13, 0.9 * k], [f * 3.02, 0.17, 0.46 * k], [f * 5.42, 0.13, 0.18 * k], [f * 8.9, 0.07, 0.06]], 0.0035);
  return even(a);
}
function pluck(key: number) {
  const f0 = hertz(key);
  const long = 1.05 * 2 ** (-(key - 60) / 19);
  const a = ring(0.6 + long * 3, upTo(16).map(n => [f0 * n * (1 + 0.00006 * n * n), (Math.abs(Math.sin(Math.PI * n * 0.29)) / n ** 1.05) * Math.exp((-n * f0) / 3600), long / (1 + 0.24 * (n - 1) ** 1.2)]), 0.0022);
  puff(a, 0, 0.012, 0.16, 0.45, key);
  return even(a);
}
function bass(key: number) {
  const f0 = hertz(key);
  const a = ring(3.4, [1, 0.8, 0.5, 0.26, 0.15, 0.09, 0.05, 0.03].map((loud, i) => [f0 * (i + 1), loud, 1.35 / (1 + 0.36 * i)]), 0.011);
  puff(a, 0, 0.03, 0.1, 0.92, key);
  return even(a);
}
const OO: Body = [[340, 110, 1], [760, 150, 0.42], [2500, 420, 0.11]];
const MM: Body = [[270, 90, 1], [620, 120, 0.16], [2100, 260, 0.03]];
const WOOD: Body = [[290, 120, 0.9], [480, 160, 0.8], [1050, 380, 0.5], [2500, 700, 0.22]];
const LASTING: Partial<Record<Who, (key: number) => Float32Array>> = {
  choir: key => lasting(key, 1 << 17, 26, (n, f) => through(OO, f) / n ** 0.9, key),
  strings: key => lasting(key, 1 << 16, 13, (n, f) => ((through(WOOD, f) + 0.15) / n ** 0.95) * Math.exp(-f / 4800), key + 1),
  melodica: key => lasting(key, 1 << 15, 2.5, (n, f) => ((n % 2 ? 1 : 0.62) / n ** 0.95) * (0.5 + through([[1150, 420, 0.8]], f)) * Math.exp(-f / 2300), key + 2, 0.002),
  accordion: key => lasting(key, 1 << 15, 3, (n, f) => (n ** -0.8) * (0.5 + through([[900, 500, 0.8]], f)) * Math.exp(-f / 2500), key + 3),
  fiddle: key => lasting(key, 1 << 15, 4, (n, f) => (n ** -0.85) * (0.25 + through([[520, 160, 0.8], [1250, 400, 0.7], [2700, 700, 0.35]], f)) * Math.exp(-f / 3600), key + 4),
  brass: key => lasting(key, 1 << 15, 3, (n, f) => (n ** -0.5) * (0.2 + through([[620, 260, 0.9], [1500, 420, 0.7]], f)) * Math.exp(-f / 2100), key + 5),
  whistle: key => lasting(key, 1 << 15, 3, n => [0, 1, 0.05, 0.012][n] ?? 0, key + 6, 0.016),
  singer: key => lasting(key, 1 << 15, 7, (n, f) => through(MM, f) / n ** 0.8, key + 7, 0.0015),
};
const STRUCK: Partial<Record<Who, (key: number) => Float32Array>> = {
  piano, marimba, glass, pluck, bass,
  /** a hand on a frame drum */
  drum: () => { const a = ring(0.5, [[104, 1, 0.07], [88, 0.8, 0.12], [171, 0.4, 0.05], [262, 0.2, 0.03]], 0.002); puff(a, 0, 0.03, 0.5, 0.62, 5); return even(a); },
  /** something very large and soft is touched. The higher parts are there for small loudspeakers. */
  boom: () => { const a = ring(1.8, [[49, 1, 0.34], [55, 0.5, 0.16], [98, 0.42, 0.16], [147, 0.2, 0.08], [196, 0.1, 0.05]], 0.009); puff(a, 0, 0.07, 0.3, 0.955, 6); return even(a); },
  shaker: () => { const a = new Float32Array(0.09 * RATE); puff(a, 0, 0.085, 1, 0.1, 7, 0.45); return even(a); },
  block: () => { const a = ring(0.16, [[870, 1, 0.018], [1390, 0.6, 0.012], [2210, 0.2, 0.006]], 0.0008); return even(a); },
};

/** From which key to which, and how many keys share a sample. */
const GRID: Record<Who, [from: number, to: number, step: number]> = {
  piano: [37, 85, 4], marimba: [55, 91, 6], glass: [62, 98, 6], pluck: [43, 79, 4], bass: [36, 52, 4], choir: [48, 72, 4], strings: [43, 75, 4],
  melodica: [62, 82, 5], whistle: [72, 92, 5], singer: [55, 70, 5], brass: [55, 80, 5], fiddle: [60, 88, 4], accordion: [38, 86, 4],
  drum: [60, 60, 1], boom: [60, 60, 1], shaker: [60, 60, 1], block: [60, 60, 1],
};
/** The key of the sample that is nearest to this note. */
export function nearest(who: Who, pitch: number): number {
  const [from, to, step] = GRID[who];
  return Math.min(to, Math.max(from, from + step * Math.round((pitch - from) / step)));
}
export const holds = (who: Who) => who in LASTING;
export const make = (who: Who, key: number): Float32Array => (LASTING[who] ?? STRUCK[who])!(key);

// ---------- things that are not instruments ----------

/** Where the iron star can be hit. Each place has its own note, and together they are the breath. */
export const PLACES_TO_HIT = [62, 64, 69, 66, 64];
/** Four tonnes of iron that fell from the sky: it rings, but it growls, too. */
export function iron(place: number): Float32Array {
  const key = PLACES_TO_HIT[place % PLACES_TO_HIT.length];
  const f = hertz(key);
  const a = ring(7, [
    // what every blow has in common
    [73.1, 0.5, 2.6], [73.9, 0.3, 3.2], [110.6, 0.34, 1.8], [146.2, 0.5, 2.2], [147.6, 0.4, 2.5], [220.9, 0.22, 1.2],
    // the note of this place, with a rough edge
    [f, 0.66, 1.7], [f * 1.0042, 0.42, 1.9], [f * 2.003, 0.2, 0.9], [f * 2.011, 0.16, 0.7],
    // iron
    [f * 2.74, 0.16, 0.5], [507, 0.13, 0.42], [811, 0.12, 0.3], [1034, 0.11, 0.2], [1377, 0.1, 0.13], [1990, 0.08, 0.07], [2740, 0.05, 0.04],
  ], 0.0025);
  puff(a, 0, 0.09, 0.5, 0.88, 40 + place);
  puff(a, 0, 0.02, 0.26, 0.4, 50 + place);
  return even(a);
}

const hump = (t: number, a: number, b: number, up = 0.18, down = 0.35) => smooth(a, a + (b - a) * up, t) * (1 - smooth(b - (b - a) * down, b, t));
/** A newborn child. Two small calls with a breath between them, and then something that is almost content. */
export function newborn(): Float32Array {
  const shut: Body = [[430, 120, 0.8], [1250, 260, 0.14], [3000, 500, 0.05]];
  const open: Body = [[1020, 230, 0.9], [1950, 330, 0.42], [3500, 600, 0.14]];
  const out = voice(3.5, 11, t => {
    const one = hump(t, 0.02, 0.62);
    const two = hump(t, 0.86, 1.72, 0.14, 0.45);
    const three = hump(t, 2.02, 2.38, 0.25, 0.5);
    const coo = hump(t, 2.72, 3.25, 0.4, 0.55);
    const loud = one * 0.62 + two * 0.85 + three * 0.42 + coo * 0.26;
    const wide = Math.min(1, one * 0.8 + two + three * 0.55 + coo * 0.1);
    const body = open.map((o, i) => [mix(shut[i][0], o[0], wide), mix(shut[i][1], o[1], wide), mix(shut[i][2], o[2], wide)]) as Body;
    const bow = (a: number, b: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (t - a) / (b - a))) ** 0.8);
    const hz = t < 0.75 ? 395 + 95 * bow(0, 0.66) : t < 1.9 ? 418 + 112 * bow(0.84, 1.78) : t < 2.55 ? 400 + 34 * bow(2, 2.4) : 318 + 42 * bow(2.7, 3.3);
    return { hz: hz * (1 + 0.016 * Math.sin(t * 46) * wide), loud, body, rough: 0.12 * two, air: 0.012 * loud };
  });
  // It has to learn breathing, too.
  puff(out, 0.66, 0.17, 0.05, 0.3, 12, 0.3);
  puff(out, 1.78, 0.2, 0.045, 0.3, 13, 0.3);
  return even(out, 0.8);
}

const BEAK: Body = [[820, 200, 0.9], [1750, 300, 0.6], [3100, 500, 0.2]];
/** What a hen has to say. There are four of them, and all four are complaints. */
export function hen(which: number): Float32Array {
  type Call = [at: number, long: number, from: number, top: number, to: number, loud: number];
  const calls: Call[][] = [
    [[0.01, 0.09, 430, 480, 300, 0.6], [0.2, 0.1, 440, 500, 310, 0.7]],
    [[0.01, 0.08, 420, 460, 320, 0.5], [0.15, 0.08, 430, 480, 320, 0.55], [0.3, 0.46, 420, 930, 560, 1]],
    [[0.01, 0.5, 330, 420, 760, 0.7]],
    [[0.01, 0.07, 470, 520, 380, 0.5], [0.12, 0.07, 480, 540, 380, 0.5], [0.23, 0.07, 500, 560, 390, 0.55], [0.34, 0.3, 480, 760, 470, 0.8]],
  ];
  const own = calls[which % calls.length];
  const last = own[own.length - 1];
  return even(voice(last[0] + last[1] + 0.06, 60 + which, t => {
    const c = own.find(x => t < x[0] + x[1]) ?? last;
    const k = Math.min(1, Math.max(0, (t - c[0]) / c[1]));
    const hz = k < 0.45 ? mix(c[2], c[3], smooth(0, 0.45, k)) : mix(c[3], c[4], smooth(0.45, 1, k));
    return { hz, loud: c[5] * hump(t, c[0], c[0] + c[1], 0.12, 0.4), body: BEAK, rough: 0.55, air: 0.02 * hump(t, c[0], c[0] + c[1]) };
  }), 0.8);
}
