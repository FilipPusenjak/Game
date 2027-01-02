// How a body stands, walks, sits, sweeps and dances, as plain numbers: where the hands and feet are and where the head looks.
// Hands are measured from the hips of whoever it is, feet from the ground below them. Left is +x, right is -x, ahead is +z.
import { clamp, mix, smooth } from '../rules/noise';

export interface Stance {
  /** the hips */
  px: number; py: number; pz: number;
  /** the back: ahead, round, sideways */
  lean: number; twist: number; tilt: number;
  /** the head: down, round, sideways */
  nod: number; look: number; cock: number;
  /** left and right hand, and how far the elbows stand out (0 down, 1 out) */
  lx: number; ly: number; lz: number; le: number;
  rx: number; ry: number; rz: number; re: number;
  /** left and right foot */
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  /** the whole body: on its back (-1.57), turned, on its side */
  over: number; spin: number; roll: number;
  /** the face: eyes shut, brows (-1 sad to 1 cross), mouth (-1 to 1), open mouth */
  shut: number; brow: number; smile: number; open: number;
  /** how awake the eyes of a robot are */
  eyes: number;
}
export const HIPS = 0.8;
export const standing = (): Stance => ({
  px: 0, py: HIPS, pz: 0, lean: 0, twist: 0, tilt: 0, nod: 0, look: 0, cock: 0,
  lx: 0.47, ly: -0.1, lz: 0.09, le: 0.12, rx: -0.47, ry: -0.1, rz: 0.09, re: 0.12,
  ax: 0.18, ay: 0.1, az: 0, bx: -0.18, by: 0.1, bz: 0,
  over: 0, spin: 0, roll: 0, shut: 0, brow: 0, smile: 0.45, open: 0, eyes: 1,
});
const KEYS = Object.keys(standing()) as (keyof Stance)[];
/** Somewhere between two ways of standing. Writes into the first. */
export function blend(a: Stance, b: Stance, t: number): Stance {
  if (t <= 0) return a;
  for (const k of KEYS) a[k] += (b[k] - a[k]) * Math.min(1, t);
  return a;
}

export interface Act {
  /** seconds since it began */
  on: number;
  /** a number of their own, so that no two do it in step */
  own: number;
  /** how high the seat is */
  seat: number;
  /** what they play */
  plays?: string;
  helmet?: boolean;
}
const { sin, cos, abs, PI } = Math;
/** 0, then up to 1 and down again, as after a jump where little pulls one down */
const arc = (u: number) => 4 * u * (1 - u);
const loop = (t: number, every: number) => t / every - Math.floor(t / every);
const hands = (s: Stance, x: number, y: number, z: number, e = 0.3) => { s.lx = x; s.rx = -x; s.ly = s.ry = y; s.lz = s.rz = z; s.le = s.re = e; };
const left = (s: Stance, x: number, y: number, z: number, e = s.le) => { s.lx = x; s.ly = y; s.lz = z; s.le = e; };
const right = (s: Stance, x: number, y: number, z: number, e = s.re) => { s.rx = x; s.ry = y; s.rz = z; s.re = e; };
/** Both feet leave the ground together. */
const hop = (s: Stance, h: number) => { s.py += h; s.ay += h; s.by += h; };

/** Words with the hands: every few moments another gesture. */
function gestures(s: Stance, t: number, own: number, how = 1) {
  const n = Math.floor(t / 1.15 + own * 3);
  const u = smooth(0, 0.3, loop(t + own * 3.45, 1.15));
  const at = (k: number): [V, V] => TALK[abs(Math.floor(k * 7 + own * 13)) % TALK.length];
  const [a, b] = [at(n - 1), at(n)];
  const beat = sin(t * 7.4) * 0.035;
  const go = (from: number, x: V, y: V, i: 0 | 1 | 2) => mix(from, mix(x[i], y[i], u), how);
  left(s, go(s.lx, a[0], b[0], 0), go(s.ly, a[0], b[0], 1) + beat, go(s.lz, a[0], b[0], 2), 0.45);
  right(s, -go(-s.rx, a[1], b[1], 0), go(s.ry, a[1], b[1], 1) - beat, go(s.rz, a[1], b[1], 2), 0.45);
  s.nod = sin(t * 3.1) * 0.07;
  s.cock = sin(t * 1.3 + own) * 0.1;
  s.open = clamp(0.35 + 0.5 * sin(t * 17) * sin(t * 6.3 + own));
}
type V = [number, number, number];
const TALK: [V, V][] = [
  [[0.34, 0.34, 0.4], [0.34, 0.34, 0.4]], [[0.62, 0.42, 0.28], [0.5, 0.05, 0.1]], [[0.3, 0.5, 0.42], [0.62, 0.3, 0.2]],
  [[0.64, 0.5, 0.2], [0.64, 0.5, 0.2]], [[0.48, 0.05, 0.1], [0.3, 0.62, 0.44]], [[0.2, 0.3, 0.44], [0.2, 0.26, 0.46]], [[0.5, 0.1, 0.12], [0.58, 0.36, 0.36]],
];

/** Everything that somebody can do on the spot. */
export const POSES: Record<string, (s: Stance, t: number, k: Act) => void> = {
  '': (s, t, k) => {
    // They breathe, shift their weight, and now and then put their hands on their hips.
    const w = sin(t * 0.43 + k.own * 9);
    s.px = w * 0.035;
    s.tilt = -w * 0.03;
    s.py += sin(t * 1.9 + k.own * 5) * 0.01;
    s.ly += sin(t * 1.9 + k.own * 5) * 0.014;
    s.ry += sin(t * 1.9 + k.own * 5) * 0.014;
    s.look = sin(t * 0.31 + k.own * 20) * 0.3;
    s.cock = sin(t * 0.27 + k.own * 11) * 0.06;
    const rest = smooth(0.35, 0.6, sin(t * 0.19 + k.own * 40));
    left(s, mix(s.lx, 0.46, rest), mix(s.ly, 0.13, rest), mix(s.lz, 0.02, rest), mix(0.12, 1, rest));
    if (k.own > 0.5) right(s, mix(s.rx, -0.46, rest), mix(s.ry, 0.13, rest), mix(s.rz, 0.02, rest), mix(0.12, 1, rest));
  },
  wave: (s, t) => {
    right(s, -0.78 - sin(t * 7.5) * 0.12, 0.92 + cos(t * 7.5) * 0.02, 0.14, 0.5);
    s.tilt = 0.07; s.cock = 0.12; s.smile = 1; s.open = 0.3;
    hop(s, arc(loop(t, 1.5)) * 0.05);
  },
  /** Flies through the air and holds on to a hat. */
  hat: (s, t) => {
    right(s, -0.14, 1.02, 0.04, 0.9);
    left(s, 0.74, 0.3 + sin(t * 9) * 0.06, 0.05, 0.3);
    s.nod = -0.2; s.cock = -0.1; s.smile = 0.8; s.open = 0.4; s.brow = 0.2;
    s.az = 0.16 + sin(t * 6) * 0.05; s.bz = -0.2 - sin(t * 6) * 0.05; s.ay += 0.1; s.by += 0.16;
  },
  cheer: (s, t, k) => {
    const u = loop(t + k.own, 1.25);
    const h = u < 0.72 ? arc(u / 0.72) * 0.5 : 0;
    const down = u < 0.72 ? 0 : sin(((u - 0.72) / 0.28) * PI);
    hands(s, 0.7, 0.96 + h * 0.1 - down * 0.5, 0.12, 0.6);
    s.lx += sin(t * 10) * 0.07; s.rx += sin(t * 10) * 0.07;
    s.nod = -0.16; s.smile = 1; s.open = 0.85; s.shut = smooth(0.1, 0.4, h) * 0.9;
    hop(s, h);
    s.py -= down * 0.13; s.ax = 0.22 + h * 0.12; s.bx = -0.22 - h * 0.12;
  },
  work: (s, t, k) => {
    // Something low in front of them: turning a screw, knocking, and a look at how it is going.
    const look = smooth(0.84, 0.9, loop(t + k.own * 5, 6)) * smooth(1, 0.96, loop(t + k.own * 5, 6));
    const q = Math.floor(t / 3 + k.own * 5) % 2;
    s.py -= 0.13; s.az = 0.16; s.bz = -0.14; s.ax = 0.22; s.bx = -0.22;
    s.lean = 0.34 - look * 0.3; s.nod = 0.12 - look * 0.1; s.cock = look * 0.2;
    left(s, 0.2, 0.28, 0.5, 0.5);
    if (q) right(s, -0.12 + cos(t * 6) * 0.07, 0.36 + sin(t * 6) * 0.07, 0.52, 0.7);
    else right(s, -0.16, 0.34 + Math.max(0, sin(t * 7.5)) * 0.3, 0.5, 0.6);
    s.brow = 0.35; s.smile = 0.15;
  },
  look: (s, t, k) => {
    s.nod = -0.42; s.lean = -0.12; s.look = sin(t * 0.4 + k.own * 8) * 0.3;
    if (k.own > 0.55) right(s, -0.5, 0.86, 0.42, 0.9);
    else left(s, 0.44, 0.13, 0.02, 1);
    s.brow = -0.15; s.smile = 0.5; s.open = 0.25;
  },
  sit: (s, t, k) => {
    s.py = k.seat + 0.15;
    s.ax = 0.17; s.bx = -0.17; s.az = 0.44; s.bz = 0.44 + 0.04 * sin(k.own * 30);
    // Whoever is too short for the chair lets the feet hang and swing.
    const hang = Math.max(0, s.py - 0.66);
    s.ay = 0.1 + hang; s.by = 0.1 + hang;
    if (hang > 0.04) { s.az += sin(t * 2.6 + k.own * 9) * 0.12; s.bz -= sin(t * 2.6 + k.own * 9) * 0.12; }
    hands(s, 0.24, 0.2, 0.42, 0.55);
    s.lean = 0.05 + sin(t * 0.5 + k.own * 7) * 0.03;
    s.py += sin(t * 1.8 + k.own * 7) * 0.006;
  },
  eat: (s, t, k) => {
    POSES.sit(s, t, k);
    if (k.helmet) {
      // Both hands hold the flask, and now and then they lift it a little.
      const up = smooth(0.2, 0.9, sin(t * 0.9 + k.own * 12)) * 0.05;
      hands(s, 0.15, 0.27 + up, 0.43, 0.7);
      s.nod = 0.1 - up * 2;
      return;
    }
    const u = loop(t + k.own * 6, 2.7);
    const up = smooth(0.1, 0.35, u) * smooth(0.72, 0.55, u);
    left(s, 0.12, 0.26, 0.4, 0.6);
    right(s, mix(-0.12, -0.05, up), mix(0.24, 0.62, up), mix(0.42, 0.48, up), 0.75);
    s.nod = 0.26 - up * 0.16; s.lean = 0.16;
    s.open = smooth(0.25, 0.4, u) * smooth(0.6, 0.5, u) * 0.8;
    s.shut = smooth(0.58, 0.66, u) * smooth(0.95, 0.85, u); s.smile = 0.6;
  },
  kneel: (s, t, k) => {
    s.py = 0.47; s.pz = 0.04;
    s.ax = 0.17; s.ay = 0.07; s.az = -0.34;
    s.bx = -0.19; s.by = 0.1; s.bz = 0.3;
    s.lean = 0.2 + sin(t * 1.7 + k.own) * 0.012; s.nod = 0.26;
    left(s, 0.14, 0.14, 0.46, 0.4); right(s, -0.14, 0.17, 0.48, 0.4);
  },
  sweep: (s, t) => {
    const a = t * 2.6;
    const q = sin(a);
    s.twist = -0.12 + q * 0.34; s.px = q * 0.05; s.lean = 0.16;
    left(s, 0.02 + q * 0.03, 0.52, 0.36, 0.7);
    right(s, -0.16 + q * 0.06, 0.1, 0.5, 0.35);
    s.nod = 0.24; s.look = -q * 0.12; s.smile = 0.5; s.ax = 0.22; s.bx = -0.22; s.az = 0.08; s.bz = -0.08;
  },
  carry: s => { hands(s, 0.33, 0.24, 0.42, 0.5); s.lean = -0.08; s.py -= 0.04; },
  bow: s => {
    s.lean = 0.95; s.nod = 0.3; s.pz = -0.1; s.shut = 1; s.smile = 0.5;
    right(s, -0.08, 0.3, 0.34, 0.6); left(s, 0.34, 0.2, -0.34, 0.7);
  },
  sad: (s, t, k) => {
    s.lean = 0.17; s.nod = 0.42; s.py -= 0.03 - sin(t * 1.1 + k.own) * 0.012;
    hands(s, 0.09, 0.0, 0.32, 0.25);
    s.brow = -1; s.smile = -0.75; s.shut = 0.35; s.look = sin(t * 0.3 + k.own * 7) * 0.12;
  },
  dance: (s, t, k) => {
    const a = t * 4.4 + Math.floor(k.own * 4) * PI;
    const q = sin(a);
    const how = Math.floor(k.own * 4);
    s.smile = 1; s.open = 0.35 + 0.3 * abs(sin(a * 0.5)); s.cock = q * 0.16;
    s.px = q * 0.09; s.tilt = -q * 0.1; s.twist = q * 0.28;
    hop(s, abs(sin(a)) ** 2 * (how === 3 ? 0.3 : 0.12));
    s.ay += Math.max(0, q) * 0.16; s.by += Math.max(0, -q) * 0.16;
    if (how === 0) { left(s, 0.68, 0.5 + q * 0.36, 0.2, 0.6); right(s, -0.68, 0.5 - q * 0.36, 0.2, 0.6); }
    else if (how === 1) { hands(s, 0.66, 0.9 + abs(q) * 0.06, 0.16, 0.6); s.lx += q * 0.14; s.rx += q * 0.14; }
    else if (how === 2) { left(s, 0.3 + q * 0.12, 0.38, 0.4, 0.9); right(s, -0.3 + q * 0.12, 0.38, 0.4, 0.9); s.spin = loop(t + k.own * 9, 7) > 0.86 ? smooth(0.86, 1, loop(t + k.own * 9, 7)) * PI * 2 : 0; }
    else { hands(s, 0.46, 0.13, 0.02, 1); }
  },
  play: (s, t, k) => {
    s.tilt = sin(t * 1.3 + k.own) * 0.07; s.px = sin(t * 1.3 + k.own) * 0.03; s.shut = smooth(-0.1, 0.4, sin(t * 0.55 + k.own * 5));
    s.smile = 0.7; s.nod = 0.08 + sin(t * 2.6) * 0.05;
    const q = sin(t * 5.2);
    if (k.plays === 'accordion') { const w = 0.3 + 0.16 * sin(t * 2.6); left(s, w, 0.26, 0.4, 0.5); right(s, -w, 0.26, 0.4, 0.5); s.look = -0.3; }
    else if (k.plays === 'drum') { left(s, 0.2, 0.34 + Math.max(0, q) * 0.22, 0.5, 0.7); right(s, -0.2, 0.34 + Math.max(0, -q) * 0.22, 0.5, 0.7); s.nod = 0.2; }
    else if (k.plays === 'trumpet') { left(s, 0.1, 0.6, 0.6, 0.8); right(s, -0.1, 0.62 + sin(t * 13) * 0.012, 0.66, 0.8); s.nod = -0.12 + sin(t * 1.3) * 0.1; s.smile = 0; }
    else { left(s, 0.46, 0.5, 0.42, 0.35); right(s, -0.14 + q * 0.17, 0.5 - q * 0.1, 0.5, 0.8); s.cock = 0.22; s.look = 0.25; }
  },
  sleep: (s, t, k) => {
    s.over = -PI / 2; s.py = 0.38; s.shut = 1; s.smile = 0.3; s.open = 0.12 + 0.12 * sin(t * 1.2 + k.own);
    hands(s, 0.14, 0.2 + sin(t * 1.2 + k.own) * 0.02, 0.36, 0.6);
    s.look = 0.25 * (k.own > 0.5 ? 1 : -1); s.ax = 0.16; s.bx = -0.16;
  },
  shiver: (s, t, k) => {
    const q = sin(t * 44 + k.own * 9) * 0.014;
    s.px = q; s.twist = q * 2; s.lean = 0.14; s.nod = 0.2; s.py -= 0.06;
    left(s, -0.1, 0.34 + q, 0.34, 0.6); right(s, 0.1, 0.26 - q, 0.37, 0.6);
    s.brow = -0.7; s.smile = -0.2; s.open = 0.18 + abs(q) * 14; s.ax = 0.12; s.bx = -0.12;
  },
  point: (s, t) => {
    right(s, -0.34, 0.66 + sin(t * 2.2) * 0.02, 0.66, 0.2); left(s, 0.46, 0.13, 0.02, 1);
    s.twist = 0.18; s.look = -0.2; s.nod = -0.08; s.lean = 0.07; s.az = -0.12; s.bz = 0.12; s.smile = 0.5; s.open = 0.3;
  },
  // ---------- and some more that the story may use ----------
  talk: (s, t, k) => { POSES[''](s, t, k); gestures(s, t, k.own); s.smile = 0.5 + 0.3 * sin(t * 0.7); },
  tell: (s, t, k) => { POSES.sit(s, t, k); gestures(s, t, k.own); },
  listen: (s, t, k) => {
    POSES[''](s, t, k);
    s.nod = 0.05 + 0.12 * Math.max(0, sin(t * 5)) * smooth(0.6, 0.8, sin(t * 0.8 + k.own * 9)); s.cock = 0.12 * sin(k.own * 50 + t * 0.2);
    if (k.own < 0.3) { left(s, -0.06, 0.3, 0.35, 0.6); right(s, 0.06, 0.24, 0.37, 0.6); }
  },
  /** A lamp as high as one can reach, so that somebody far up sees it. */
  lift: (s, t, k) => { const u = smooth(0, 0.9, k.on); right(s, mix(-0.5, -0.9, u) - sin(t * 1.7 + k.own * 9) * 0.05, mix(0.3, 1.2, u), 0.04, 0.5); s.nod = -0.36; s.lean = -0.08; s.smile = 0.6; s.open = 0.15; },
  laugh: (s, t, k) => {
    const q = abs(sin(t * 9 + k.own * 5));
    s.lean = -0.16 + q * 0.05; s.nod = -0.2; s.py += q * 0.03; s.shut = 1; s.smile = 1; s.open = 0.6 + q * 0.4;
    hands(s, 0.2, 0.16 + q * 0.03, 0.37, 0.7);
  },
  clap: (s, t, k) => { const q = abs(sin(t * 8 + k.own * 4)); hands(s, 0.07 + q * 0.2, 0.46, 0.46, 0.6); s.smile = 1; s.open = 0.3; s.py += q * 0.02; },
  give: (s, t) => { hands(s, 0.15, 0.38 + sin(t * 1.4) * 0.01, 0.56, 0.3); s.lean = 0.1; s.smile = 0.7; s.az = 0.12; s.bz = -0.1; },
  push: (s, t) => {
    const q = sin(t * 19) * 0.012;
    s.lean = 0.5; s.py -= 0.14; s.pz = -0.08 + q; hands(s, 0.22, 0.58, 0.58, 0.35); s.az = 0.1; s.bz = -0.52; s.nod = -0.25; s.brow = 0.9; s.smile = -0.3; s.open = 0.2;
  },
  hug: s => { left(s, 0.14, 0.52, 0.5, 0.8); right(s, -0.14, 0.44, 0.54, 0.8); s.lean = 0.12; s.cock = 0.22; s.shut = 1; s.smile = 0.8; },
  /** holds a small child and rocks it */
  rock: (s, t) => { const q = sin(t * 1.5); left(s, 0.22, 0.3, 0.34, 0.6); right(s, -0.2, 0.22, 0.4, 0.5); s.tilt = q * 0.06; s.px = q * 0.04; s.nod = 0.34; s.look = 0.2; s.smile = 0.8; s.shut = 0.3; },
  // ---------- Biscuit ----------
  /** lies on the side and waits for somebody to be sorry */
  hurt: (s, t) => {
    s.roll = 1.25 + sin(t * 1.3) * 0.02; s.py += 0.34; s.px = -0.2;
    const peek = smooth(0.7, 0.76, loop(t, 5)) * smooth(0.96, 0.9, loop(t, 5));
    s.nod = 0.4 - peek * 0.5; s.look = peek * 0.9; s.shut = 0.55 - peek * 0.55; s.eyes = peek > 0.5 ? 1 : 0.45 + 0.3 * sin(t * 11);
  },
  /** once round, slowly, so that everybody can see */
  proud: (s, t, k) => { const u = clamp(k.on / 2.6); s.spin = smooth(0, 1, u) * PI * 2; s.nod = -0.35; s.py += abs(sin(t * 9)) * 0.05 * (1 - u); s.cock = sin(t * 4) * 0.12; },
  // ---------- Percival ----------
  /** switched off: the head sinks and the eyes go out */
  off: (s, t, k) => { const u = smooth(0.2, 1.7, k.on); s.nod = 0.62 * u; s.lean = 0.14 * u; s.look = 0; hands(s, 0.42, -0.02, 0.16 * u, 0.1); s.eyes = k.on < 0.9 ? 1 - u * 0.5 + 0.4 * sin(k.on * 30) * u : Math.max(0, 0.35 - (k.on - 0.9) * 0.4); s.shut = u * 0.4; },
  /** comes back: a flicker, and then the head */
  wake: (s, _t, k) => { const u = smooth(0.9, 2.6, k.on); s.nod = 0.62 * (1 - u) - 0.05 * u; s.lean = 0.14 * (1 - u); s.look = sin(clamp((k.on - 2.6) / 2) * PI * 2) * 0.45; s.eyes = k.on < 0.25 ? 0 : k.on < 1 ? (sin(k.on * 47) > 0.2 ? 0.8 : 0.05) : 1; s.shut = 0.5 * (1 - u); },
  /** bends down to the wall and plugs himself in */
  plug: (s, t) => { s.lean = 0.42; right(s, -0.2, 0.3, 0.6, 0.3); left(s, 0.34, 0.1, 0.1, 0.5); s.nod = 0.3; s.eyes = 0.75 + 0.25 * sin(t * 3); },
  /** the same two, sitting on the ground beside a wall */
  plugSits: (s, t, k) => { POSES.sit(s, t, k); s.ay = s.by = 0.1; POSES.plug(s, t, k); },
  offSits: (s, t, k) => { POSES.sit(s, t * 0, k); s.ay = s.by = 0.1; POSES.off(s, t, k); },
  /** lies still and gives away his light */
  lies: (s, t) => { s.over = -PI / 2; s.py = 0.72; hands(s, 0.2, 0.2, 0.34, 0.5); s.shut = 0.45; s.eyes = 0.3 + 0.22 * sin(t * 1.4); s.look = 0.3; },
};

/** How far one step takes them, walking and running. Little pulls them down, so it is far. */
export const stride = (run: number) => mix(1.75, 4.1, run);
/** Walking and running. "step" counts the steps and "run" goes from 0 to 1. */
export function gait(s: Stance, step: number, run: number, own: number) {
  const on = mix(0.42, 0.24, run);
  const f = step - Math.floor(step);
  const air = clamp((f - on) / (1 - on));
  const h = arc(air) * mix(0.15, 0.58, run) * (0.92 + own * 0.16);
  const press = f < on ? sin((f / on) * PI) : 0;
  s.py += h - press * mix(0.06, 0.15, run);
  const reach = (stride(run) * on) / 2 * 0.72;
  const foot = (late: number): [number, number] => {
    const q = (((step + late) % 2) + 2) % 2;
    if (q < on) return [0.1, reach * (1 - (2 * q) / on)];
    const v = (q - on) / (2 - on);
    return [0.1 + h * 0.96 + sin(v * PI) * mix(0.2, 0.34, run), mix(-reach - 0.22 * run * sin(v * PI), reach * 1.05, smooth(0.05, 0.85, v))];
  };
  [s.ay, s.az] = foot(0);
  [s.by, s.bz] = foot(1);
  s.ax = 0.14; s.bx = -0.14;
  const c = cos(step * PI);
  const swing = mix(0.24, 0.36, run);
  const float = h * mix(0.5, 0.75, run);
  left(s, 0.5 + float * 0.3, 0.1 + run * 0.16 + float + Math.max(0, c) * 0.06, 0.1 - c * swing, 0.5);
  right(s, -0.5 - float * 0.3, 0.1 + run * 0.16 + float + Math.max(0, -c) * 0.06, 0.1 + c * swing, 0.5);
  s.lean = mix(0.09, 0.26, run) - press * 0.03;
  s.twist = c * mix(0.1, 0.17, run);
  s.nod = -s.lean * 0.6;
  s.smile = 0.5 + run * 0.3; s.open = run * 0.25;
}
/** Robots do not bounce. One rolls and shakes, the other one glides and leans a little. */
export function glide(s: Stance, t: number, run: number, rattles: boolean) {
  if (rattles) { s.py += abs(sin(t * 17)) * 0.02 * (0.5 + run); s.lean = 0.05 + 0.08 * run; s.nod = -0.05; s.cock = sin(t * 9) * 0.04; }
  else { s.py += 0.03 + sin(t * 5) * 0.012; s.lean = 0.1 + 0.16 * run; s.nod = -0.1; hands(s, 0.46, 0.06, -0.06 - run * 0.2, 0.4); }
}

/** What the hands do because there is something in them, whatever else is going on. */
export function holding(s: Stance, what: string, pose: string, t: number, walks: number) {
  const q = sin(t * 2.4);
  if (what === 'orange' || what === 'blue') {
    // High up, so that it is seen over everybody's head, and waved a little.
    right(s, -0.66 - q * 0.07 * (1 - walks), 0.86, 0.26, 0.5);
  } else if (what === 'lamp' || what === 'bigLamp') {
    if (pose !== 'cheer' && pose !== 'lift') right(s, -0.5, what === 'lamp' ? 0.3 : 0.44, 0.44, 0.3);
  } else if (what === 'suitcase') right(s, -0.52, -0.06, 0.04, 0.1);
  else if (what === 'box' || what === 'own') hands(s, 0.34, 0.2, 0.44, 0.5);
  else if (what === 'bowl') { if (pose !== 'eat' && pose !== 'give') hands(s, 0.14, 0.3, 0.46, 0.45); }
  else if (what === 'baby') { left(s, 0.22, 0.3, 0.34, 0.6); right(s, -0.2, 0.22, 0.4, 0.5); }
  else if (what === 'broom') { if (pose !== 'sweep' && pose !== 'bow') right(s, -0.5, 0.36, 0.3, 0.35); }
  else if (pose !== 'play') left(s, 0.5, -0.02, 0.1, 0.2);
}
