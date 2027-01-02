// The great shape of the land: a high plain, a canyon two and a half kilometres deep on one side of it, and a wall of rock on the other.
// It is worked out once, rained on for a few million years, and then only asked.
import { clamp, dice, fbm, mix, noise, ridges, smooth } from './noise';

export const N = 1024;
export const SIZE = 36000;
const CELL = SIZE / N;

/** How deep one stands after so many metres beyond the edge: first a cliff, then loose stones, then the floor. */
const WALL: [number, number][] = [[-400, 0], [0, -18], [90, -230], [240, -560], [520, -760], [1500, -1500], [3100, -2230], [5200, -2520], [9000, -2600]];
/** The same for the rock wall behind the plain, upwards. */
const SCARP: [number, number][] = [[-900, 0], [0, 45], [700, 330], [1150, 620], [1330, 1080], [1700, 1190], [4000, 1290], [9000, 1330]];
function along(line: [number, number][], x: number) {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) if (x < line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); }
  return line[line.length - 1][1];
}
function shape(x: number, z: number) {
  const k = fbm(x / 6100 + 3.1, z / 6100, 4) * 2300 + fbm(x / 1500, z / 1500 + 8.4, 3) * 420;
  // Side valleys eat into the edges.
  const bite = ridges(x / 2900 + 1.7, z / 2900, 3) - 0.62;
  const into = -1900 - z + k * 0.8 + bite * 1500 * smooth(-200, 1500, -1900 - z + k * 0.8);
  const back = 13200 - into + fbm(x / 3400, 7.7, 4) * 2600;
  let h = Math.max(along(WALL, into), along(WALL, back));
  // A few tables of rock are left standing in the canyon.
  const table = smooth(0.2, 0.34, noise(x / 3300 + 5.3, z / 3300 + 2.2)) * smooth(2600, 4300, into) * smooth(2600, 4300, back);
  h += table * 1150;
  const up = z - 3300 + fbm(x / 4700 + 9, z / 4700, 4) * 2400 + (ridges(x / 2100, z / 2100 + 4, 3) - 0.6) * 1100;
  h += along(SCARP, up) * smooth(1500, 3600, z);
  h += fbm(x / 2600, z / 2600 + 1.3, 5) * 120 * (1 + 0.8 * smooth(-50, -800, h));
  return h;
}

function rain(map: Float32Array, drops: number) {
  const r = dice(21);
  const silt = new Float32Array(N * N);
  for (let n = 0; n < drops; n++) {
    let [x, y] = [1 + r() * (N - 3), 1 + r() * (N - 3)];
    let [dx, dy, speed, water, load] = [0, 0, 1, 1, 0];
    for (let step = 0; step < 48; step++) {
      const [i, j] = [x | 0, y | 0];
      const k = j * N + i;
      const [fx, fy] = [x - i, y - j];
      const [a, b, c, d] = [map[k], map[k + 1], map[k + N], map[k + N + 1]];
      const gx = (b - a) * (1 - fy) + (d - c) * fy;
      const gy = (c - a) * (1 - fx) + (d - b) * fx;
      const old = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
      dx = dx * 0.12 - gx * 0.88;
      dy = dy * 0.12 - gy * 0.88;
      const l = Math.hypot(dx, dy);
      if (l < 1e-6) break;
      dx /= l; dy /= l;
      x += dx; y += dy;
      if (x < 1 || y < 1 || x >= N - 2 || y >= N - 2) break;
      const [p, q] = [x | 0, y | 0];
      const m = q * N + p;
      const [gx2, gy2] = [x - p, y - q];
      const now = map[m] * (1 - gx2) * (1 - gy2) + map[m + 1] * gx2 * (1 - gy2) + map[m + N] * (1 - gx2) * gy2 + map[m + N + 1] * gx2 * gy2;
      const fall = now - old;
      const can = Math.max(-fall, 0.25) * speed * water * 0.055;
      const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      const at = [k, k + 1, k + N, k + N + 1];
      if (load > can || fall > 0) {
        const put = fall > 0 ? Math.min(fall, load) : (load - can) * 0.25;
        load -= put;
        for (let t = 0; t < 4; t++) { map[at[t]] += put * w[t]; silt[at[t]] += put * w[t]; }
      } else {
        const take = Math.min((can - load) * 0.42, -fall);
        load += take;
        for (let t = 0; t < 4; t++) { map[at[t]] -= take * w[t]; silt[at[t]] = Math.max(0, silt[at[t]] - take * w[t]); }
      }
      speed = Math.min(9, Math.sqrt(Math.max(0, speed * speed - fall * 0.35)));
      water *= 0.985;
    }
  }
  return silt;
}

/** Beyond its edge the land is its own mirror image, so it never ends. */
const fold = (u: number) => { const w = N - 5; const t = (((u - 2) % (2 * w)) + 2 * w) % (2 * w); return 2 + Math.min(w - 0.001, t < w ? t : 2 * w - t); };

export class Relief {
  private map = new Float32Array(N * N);
  private silt: Float32Array;
  private lit = new Float32Array(N * N).fill(1);
  private open = new Float32Array(N * N).fill(1);
  constructor() {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.map[j * N + i] = shape((i - N / 2) * CELL, (j - N / 2) * CELL);
    this.silt = rain(this.map, 420000);
    // Around the landing place the ground is nearly level, as the ones who chose it wished.
    const middle = this.get(this.map, 0, 0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [x, z] = [(i - N / 2) * CELL, (j - N / 2) * CELL];
      const t = smooth(1500, 350, Math.hypot(x, z));
      this.map[j * N + i] = mix(this.map[j * N + i], middle * (1 - t) + 0, t) ;
    }
    this.sky();
  }
  private get(m: Float32Array, x: number, z: number) {
    const u = fold(x / CELL + N / 2);
    const v = fold(z / CELL + N / 2);
    const [i, j] = [u | 0, v | 0];
    const [fx, fy] = [u - i, v - j];
    const k = j * N + i;
    return (m[k] * (1 - fx) + m[k + 1] * fx) * (1 - fy) + (m[k + N] * (1 - fx) + m[k + N + 1] * fx) * fy;
  }
  /** Soft between the points, or one would see them as corners. */
  private soft(x: number, z: number) {
    const m = this.map;
    const u = fold(x / CELL + N / 2);
    const v = fold(z / CELL + N / 2);
    const [i, j] = [u | 0, v | 0];
    const w = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const [a, b] = [w(u - i), w(v - j)];
    let sum = 0;
    for (let q = 0; q < 4; q++) { const k = (j + q - 1) * N + i - 1; sum += b[q] * (a[0] * m[k] + a[1] * m[k + 1] + a[2] * m[k + 2] + a[3] * m[k + 3]); }
    return sum;
  }
  /** How high the land is. "fine" is the size of the smallest thing that matters here, in metres. */
  height(x: number, z: number, fine = 0): number {
    let out = this.wild(x, z, fine);
    if (this.carved) out = this.carved.height(x, z, out, fine);
    for (const p of this.pads) { const t = smooth(p.r * 2.6, p.r, Math.hypot(x - p.x, z - p.z)); if (t > 0) out = mix(out, p.h + (fine < 2 ? this.ripples(x, z) * 0.6 : 0), t); }
    return out;
  }
  /** gullies and walls that belong to one mission */
  carved?: { height(x: number, z: number, h: number, fine: number): number; c: unknown };
  /** Places that somebody has made level, to land there. */
  pads: { x: number; z: number; r: number; h: number }[] = [];
  level(x: number, z: number, r: number) { const old = this.pads; this.pads = []; const h = this.wild(x, z, 2); this.pads = [...old, { x, z, r, h }]; return h; }
  private wild(x: number, z: number, fine: number): number {
    const h = this.soft(x, z);
    const e = 24;
    const steep = Math.hypot(this.soft(x + e, z) - h, this.soft(x, z + e) - h) / e;
    const rock = smooth(0.26, 0.66, steep);
    let out = h;
    if (rock > 0) {
      // Hard layers stand out as steps, and everything between them crumbles.
      const layer = (h + noise(x / 900, z / 900) * 60) / 84;
      const f = layer - Math.floor(layer);
      out += 84 * (smooth(0.3, 0.78, f) - f) * 0.62 * rock;
      if (fine < 14) {
        // Smaller steps between the great ones, broken off unevenly, with gullies between them.
        const l2 = (h + noise(x / 130, z / 130) * 26) / 15.5;
        const g = l2 - Math.floor(l2);
        out += 15.5 * (smooth(0.35, 0.72, g) - g) * 0.8 * rock * smooth(-0.3, 0.35, noise(x / 75 + 9, z / 75));
        if (fine < 1.8) { const l3 = (h + noise(x / 31, z / 31) * 7) / 3.1; const q = l3 - Math.floor(l3); out += 3.1 * (smooth(0.4, 0.66, q) - q) * 0.75 * rock; out += (ridges(x / 17, z / 17, 3) - 0.6) * 2.6 * rock; }
      }
      const s = fine > 60 ? 1 : fine > 20 ? 3 : fine > 5 ? 4 : 6;
      out += (ridges(x / 210, z / 210, s) - 0.6) * 62 * rock;
    }
    const flat = 1 - rock;
    if (flat > 0) {
      const away = smooth(60, 420, Math.hypot(x, z));
      out += noise(x / 170, z / 170) * mix(0.9, 7, away) * flat;
      if (fine < 30) out += fbm(x / 41, z / 41, 3) * mix(0.35, 1.5, away) * flat;
      if (fine < 2) out += this.ripples(x, z) * flat;
    }
    return out;
  }
  private ripples(x: number, z: number) {
    const k = noise(x / 26, z / 26);
    const line = (x * 0.42 + z * 0.9) / 1.9 + k * 2.2 + noise(x / 5.5, z / 5.5) * 0.45;
    const w = line - Math.floor(line);
    const crest = w < 0.68 ? w / 0.68 : (1 - w) / 0.32;
    return (crest * crest * (3 - 2 * crest)) * 0.075 * smooth(-0.15, 0.45, noise(x / 61 + 4, z / 61)) + noise(x / 1.7, z / 1.7) * 0.018;
  }
  /** Loose things that have gathered here, 0 to 1 */
  sand(x: number, z: number) { return smooth(0, 9, this.get(this.silt, x, z)); }
  lightAt(x: number, z: number) { return this.get(this.lit, x, z); }
  skyAt(x: number, z: number) { return this.get(this.open, x, z); }

  /** The three things that the picture wants to know about every place, as a small image. */
  paint(): Uint8Array {
    const out = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { out[i * 4] = this.lit[i] * 255; out[i * 4 + 1] = this.open[i] * 255; out[i * 4 + 2] = clamp(this.silt[i] / 9) * 255; out[i * 4 + 3] = 255; }
    return out;
  }
  /** Ready-made, so that one need not wait for the rain again. */
  static from(map: Float32Array, silt: Float32Array, half?: Uint8Array) {
    const r = Object.create(Relief.prototype) as Relief;
    Object.assign(r, { map, silt, pads: [], lit: new Float32Array(N * N).fill(1), open: new Float32Array(N * N).fill(1) });
    if (half) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) r.open[j * N + i] = half[(j >> 1) * (N / 2) + (i >> 1)] / 255;
    else r.sky();
    return r;
  }
  /** Only the shape, for somebody who works out heights and never looks at a picture. */
  static bare(map: Float32Array) { const r = Object.create(Relief.prototype) as Relief; Object.assign(r, { map, pads: [] }); return r; }
  skyOf(i: number, j: number) { return this.open[j * N + i]; }
  litAll() { return this.lit; }
  /** Which places the sun reaches, from the file. */
  setLit(d: Uint8Array) { for (let i = 0; i < d.length; i++) this.lit[i] = d[i] / 255; }
  raw() { return [this.map, this.silt]; }

  /** Which parts of the great land lie in the shadow of other parts. */
  sun(dir: { x: number; y: number; z: number }) {
    const flat = Math.hypot(dir.x, dir.z) || 1e-6;
    const [sx, sz, climb] = [dir.x / flat, dir.z / flat, (dir.y / flat) * CELL];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const h = this.map[j * N + i];
      let free = 1;
      for (let s = 1.5, k = 0; k < 64; k++, s *= 1.075) {
        const [u, v] = [i + sx * s, j + sz * s];
        if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) break;
        const over = h + climb * s - this.map[(v | 0) * N + (u | 0)];
        free = Math.min(free, 0.5 + (over / (s * CELL)) * 38);
        if (free <= 0) break;
      }
      this.lit[j * N + i] = clamp(free);
    }
  }
  /** How high the sun has to stand before it reaches a place, if it comes up straight on one side: 0 is 4 degrees below the edge of the land, and ten steps are one degree.
   * So the shadow of the wall can move while one looks at it. */
  rise(turn: number): Uint8Array {
    const [sx, sz] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    const out = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const h = this.map[j * N + i] + 6;
      let top = -0.07;
      for (let s = 1.6, k = 0; k < 74; k++, s *= 1.075) {
        const [u, v] = [i + sx * s, j + sz * s];
        if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) break;
        const [a, b] = [u | 0, v | 0];
        const [fx, fy] = [u - a, v - b];
        const q = b * N + a;
        const m = this.map;
        top = Math.max(top, ((m[q] * (1 - fx) + m[q + 1] * fx) * (1 - fy) + (m[q + N] * (1 - fx) + m[q + N + 1] * fx) * fy - h) / (s * CELL));
      }
      out[j * N + i] = Math.round(clamp(Math.atan(top) * (180 / Math.PI) * 10 + 40, 0, 255));
    }
    return out;
  }
  /** How much of the sky one sees from every place. In a canyon it is less, and darker. */
  private sky() {
    for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) {
      const h = this.map[j * N + i];
      let sum = 0;
      for (let a = 0; a < 8; a++) {
        const [cx, cy] = [Math.cos(a * 0.785), Math.sin(a * 0.785)];
        let top = 0;
        for (let s = 2; s < 130; s *= 1.9) {
          const [u, v] = [i + cx * s, j + cy * s];
          if (u < 0 || v < 0 || u >= N || v >= N) break;
          top = Math.max(top, (this.map[(v | 0) * N + (u | 0)] - h) / (s * CELL));
        }
        sum += 1 - top / Math.sqrt(1 + top * top);
      }
      const o = sum / 8;
      this.open[j * N + i] = this.open[j * N + i + 1] = this.open[(j + 1) * N + i] = this.open[(j + 1) * N + i + 1] = o;
    }
  }
}
