// The cave under the end of the canyon, and how it breathes. No pictures, no browser, no clock, no chance.
// Places in here are counted from the crack (u to the east, v to the south) and heights from the shore of the lake.
// The walls, the floor and the steps are a list of simple shapes. The feet and the picture both read that same list.
import { clamp, hills, mix, smooth } from './noise';
import { BODY, FALLS, noSteps, type Air, type Floor, type Steps, type Walker, type Wall } from './walk';

/** So deep lies the shore of the lake under the crack. */
export const DEEP = 44;
export type P = [number, number];

// ---------- shapes ----------

const len = (x: number, y: number) => Math.sqrt(x * x + y * y);
/** Two distances become one, with a round edge where they meet. */
const smin = (a: number, b: number, k: number) => { const h = clamp(0.5 + (b - a) / (2 * k)); return mix(b, a, h) - k * h * (1 - h); };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
/** How far it is to a line of corners, and how far along it that is. */
function toLine(line: P[], u: number, v: number): { off: number; way: number } {
  let off = Infinity;
  let way = 0;
  let gone = 0;
  for (let i = 1; i < line.length; i++) {
    const [[au, av], [bu, bv]] = [line[i - 1], line[i]];
    const [du, dv] = [bu - au, bv - av];
    const l = len(du, dv);
    const t = clamp(((u - au) * du + (v - av) * dv) / (l * l));
    const d = len(u - au - du * t, v - av - dv * t);
    if (d < off) { off = d; way = gone + t * l; }
    gone += l;
  }
  return { off, way };
}
/** A point so many metres along a line. */
export function alongLine(line: P[], way: number): P {
  for (let i = 1; i < line.length; i++) {
    const [[au, av], [bu, bv]] = [line[i - 1], line[i]];
    const l = len(bu - au, bv - av);
    if (way <= l || i === line.length - 1) { const t = clamp(way / l); return [mix(au, bu, t), mix(av, bv, t)]; }
    way -= l;
  }
  return line[0];
}
export const lengthOf = (line: P[]) => line.slice(1).reduce((n, [u, v], i) => n + len(u - line[i][0], v - line[i][1]), 0);

// ---------- the plan of the cave ----------

/** The first room is long and has two steps. The second is round and has three ledges. */
const FIRST: P[] = [[-137, -40], [-111, -40]];
export const ROUND = { u: -94, v: -41, r: 13.5 };
/** The dark passage, from the last ledge to the balcony over the lake. */
export const PASSAGE: P[] = [[-82.5, -38.5], [-72, -45], [-58, -50], [-44, -47.5], [-32, -41.5], [-25, -40]];
const passes = (way: number) => mix(21, 9, smooth(5, 52, way) * 0.35 + clamp((way - 5) / 47) * 0.65);
export const HALL = { u: 0, v: -37, ru: 31, rv: 25, high: 34 };
export const LAKE = { u: -3, v: -38, ru: 18, rv: 14, y: -0.5 };
const ramp = (a: number): P => [28.5 * Math.cos(a), HALL.v - 23 * Math.sin(a)];
/** A way down from the balcony along the wall. */
export const RAMP: P[] = [[-25.5, -42], ...[20, 40, 60, 80, 100, 116].map(d => ramp(Math.PI - (d * Math.PI) / 180))];
/** A flat stone at the shore, and two lower ones beside it. */
export const TABLE = { u: 13.2, v: -32.5, turn: 0.42, half: [2.3, 1.05] as P, high: 0.82 };
export const SEAT = { u: 15.3, v: -30.4, r: 0.85, high: 0.5 };
export const SHAFT = { r: 11, orbit: 9.2 };
/** The steps of the chimney: where they stand, and how high they are. */
export const COLUMNS = [5.5, 11.3, 17.3, 23.3, 29.3].map((high, i) => {
  const a = Math.PI + ((56 + 62 * i) * Math.PI) / 180;
  return { u: Math.sin(a) * SHAFT.orbit, v: Math.cos(a) * SHAFT.orbit, r: 3.45, high, a };
});
/** The three ledges of the round room, and the two steps before it. */
export const LEDGES = { one: { u: -126.5, high: 8.4 }, two: { u: -115.5, high: 13.8 }, end: -104.5, a: { u: -99, v: -31.5, r: 4.2, high: 9 }, b: { u: -89.5, v: -31, r: 4.2, high: 15 }, c: { u: -82.5, v: -38.5, r: 5, high: 21 } };
/** Rock that fills the gaps in which somebody who falls would be wedged: behind the second ledge, and behind the last column. */
const FILLS = [{ u: -84.6, v: -32.6, r: 3.6, high: 15 }, { u: 6.9, v: -9, r: 1.6, high: 29.3 }];
/** The second way down, from the fallen rock over the blocks, along the dry shore and up to the throat. */
export const COLD_WAY: P[] = [[-58, -50], [-44, -47.5], [-32, -41.5], [-23.5, -43], [-19, -46], [-15.5, -50], [-11, -52.4], [-6.4, -53.4], [2, -55], [11, -51.5], [18, -44], [20.5, -35], [18.5, -27], [10, -23], [3.2, -22.8], [0.4, -18], [0.4, -13.6], [0, -8]];
/** What has fallen down by the time of the second visit: round blocks, each low enough to jump on. */
export const RUBBLE: { u: number; v: number; r: number; high: number }[] = [
  // in the passage: how high they stand over its floor is added below
  ...[[13, -1, 1.5], [15.5, 1.2, 2.1], [24, 0.9, 1.9], [26.5, -1.3, 1.6], [37, -0.6, 2.1], [39.5, 1.6, 1.3]].map(([way, side, high]) => {
    const [a, b] = [alongLine(PASSAGE, way - 0.5), alongLine(PASSAGE, way + 0.5)];
    const [du, dv] = [b[0] - a[0], b[1] - a[1]];
    return { u: (a[0] + b[0]) / 2 - dv * side * 1.3, v: (a[1] + b[1]) / 2 + du * side * 1.3, r: 2.5, high: passes(way) + high };
  }),
  // down from the balcony
  { u: -19.5, v: -46, r: 2.7, high: 7 }, { u: -15.5, v: -50, r: 2.6, high: 5 }, { u: -11, v: -52.4, r: 2.5, high: 3.1 }, { u: -6.4, v: -53, r: 2.2, high: 1.5 },
  // and small ones in the cracks between them, so that nobody is wedged there
  { u: -21, v: -43.4, r: 1.5, high: 6.4 }, { u: -13.2, v: -51.2, r: 1.3, high: 4 },
  // in front of the chimney
  { u: 2.6, v: -22.6, r: 2.4, high: 1.9 }, { u: -2.9, v: -21.4, r: 2.3, high: 1.7 }, { u: 0.2, v: -18, r: 3.4, high: 3.5 }, { u: -3.4, v: -16.6, r: 2.6, high: 3.6 }, { u: 3.6, v: -16.3, r: 2.6, high: 3.4 }, { u: 0.4, v: -13.6, r: 2.8, high: 1.8 },
];

interface Room { line: P[]; r: number; /** the round part begins here */ from: (way: number) => number; high: number; flat?: number }
const ROOMS: Room[] = [
  { line: FIRST, r: 8.6, from: () => 5, high: 22 },
  { line: [[ROUND.u, ROUND.v], [ROUND.u + 0.01, ROUND.v]], r: ROUND.r, from: () => 5, high: 31 },
  { line: PASSAGE, r: 3.5, from: w => passes(w) + 2.4, high: 4.3 },
  { line: [[HALL.u, HALL.v], [HALL.u + 0.01, HALL.v]], r: HALL.ru, from: () => 1, high: HALL.high - 1, flat: HALL.ru / HALL.rv },
  { line: [[0, -19], [0, -9]], r: 4.4, from: () => 4, high: 5.6 },
];
/** Noise that is measured once, every metre or so, and then only looked up. Minus one to one. */
function waves(fine: number, seed: number, layers: number, size: number) {
  const [nu, nv] = [Math.ceil(190 / size) + 2, Math.ceil(90 / size) + 2];
  let all: Float32Array | null = null;
  return (u: number, v: number) => {
    if (!all) {
      all = new Float32Array(nu * nv);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) all[j * nu + i] = (hills((i * size - 150) * fine + 40, (j * size - 70) * fine + 90, seed, layers) - 0.5) * 2;
    }
    const a = clamp((u + 150) / size, 0, nu - 1.001);
    const b = clamp((v + 70) / size, 0, nv - 1.001);
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const k = j * nu + i;
    return mix(mix(all[k], all[k + 1], a - i), mix(all[k + nu], all[k + nu + 1], a - i), b - j);
  };
}
const shake = waves(0.13, 11, 2, 1);
const rough = waves(0.45, 11, 2, 0.4);
const dunesAt = waves(0.16, 5, 3, 0.8);
/** The uneven edge of a step. Far from the edge nobody sees it, and it would only take time. */
const edge = (d: number, u: number, v: number, much: number) => (Math.abs(d) > much * 2 ? d : d + rough(u, v) * much);
const fourth = (x: number) => Math.sqrt(Math.sqrt(x));

/** How far one is from the middle line of a room, as a part of its width, and where its roof begins. */
function inRoom(room: Room, u: number, v: number, wobble = shake(u, v)) {
  const [, [, v0]] = room.line;
  const { off, way } = room.flat ? { off: len(u - room.line[0][0], (v - v0) * room.flat), way: 0 } : toLine(room.line, u, v);
  return { part: Math.max(0, off + wobble * (room.r > 5 ? 1.1 : 0.5)) / room.r, from: room.from(way) };
}
/** How wide the chimney is at a height. At the top it ends in the crack. */
export const shaftAt = (y: number) => mix(SHAFT.r, 4.3, smooth(33, 43, y));
const inShaft = (u: number, v: number, wobble = shake(u, v)) => len(u, v) + wobble * 0.8;

/** The soft ground under everything. */
export function groundAt(u: number, v: number): number {
  const dunes = dunesAt(u, v) * 0.45;
  const hall = len((u - HALL.u) / HALL.ru, (v - HALL.v) / HALL.rv);
  const lake = len((u - LAKE.u) / LAKE.ru, (v - LAKE.v) / LAKE.rv) + shake(u, v) * 0.1;
  const shore = 0.25 + 1.3 * smooth(0.72, 1, hall) * (1 - smooth(16, 8, len(u, v))) + dunes * 0.5 * smooth(1, 1.4, lake) - 2.5 * smooth(1.08, 0.5, lake);
  // In the middle of the chimney is the throat.
  const throat = 1.5 * smooth(5, 1.2, len(u, v));
  return mix(4 + dunes, shore - throat, smooth(-78, -40, u));
}

interface Step { d: (u: number, v: number) => number; top: (u: number, v: number) => number; round: number; /** it is drawn by itself, because it is too fine for the big picture of the rock */ own?: boolean }
const disc = ({ u, v, r, high }: { u: number; v: number; r: number; high: number }, much = 0.35): Step =>
  ({ d: (a, b) => edge(len(a - u, b - v) - r, a, b, much), top: () => high, round: 0.5 });
function stepsOf(fallen: boolean): Step[] {
  const slab = (high: number, from: number, to: number): Step => ({ d: (u, v) => Math.max(from - u + rough(u, v) * 0.7, u - to + rough(u + 9, v) * 0.6, Math.abs(v + 40) - 20), top: () => high, round: 0.55 });
  const [c, s] = [Math.cos(TABLE.turn), Math.sin(TABLE.turn)];
  return [
    slab(LEDGES.one.high, LEDGES.one.u, LEDGES.two.u + 2),
    slab(LEDGES.two.high, LEDGES.two.u, LEDGES.end),
    disc(LEDGES.a), disc(LEDGES.b), disc(LEDGES.c), ...FILLS.map(f => disc(f, 0.2)),
    { d: (u, v) => edge(toLine(PASSAGE, u, v).off - 5, u, v, 0.3), top: (u, v) => passes(toLine(PASSAGE, u, v).way), round: 0.5 },
    ...(fallen ? RUBBLE.map(r => disc(r, 0.5)) : [{ d: (u: number, v: number) => edge(toLine(RAMP, u, v).off - 3.2, u, v, 0.3), top: (u: number, v: number) => mix(9, 0.5, clamp((toLine(RAMP, u, v).way - 4) / (lengthOf(RAMP) - 7))), round: 0.5 }]),
    ...COLUMNS.map(k => disc(k, 0.3)),
    {
      d: (u, v) => {
        const [x, y] = [(u - TABLE.u) * c - (v - TABLE.v) * s, (u - TABLE.u) * s + (v - TABLE.v) * c];
        const [a, b] = [Math.abs(x) - TABLE.half[0] + 0.45, Math.abs(y) - TABLE.half[1] + 0.45];
        return edge(len(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.45, u, v, 0.12);
      },
      top: () => groundAt(TABLE.u, TABLE.v) + TABLE.high, round: 0.16, own: true,
    },
    { ...disc({ ...SEAT, high: groundAt(SEAT.u, SEAT.v) + SEAT.high }, 0.12), round: 0.2, own: true },
  ];
}

// ---------- the cave as one thing ----------

const SIZE = 0.25;
const AREA = { u0: -148, u1: 36, v0: -66, v1: 16 };
const MID: P = [-56, -25];
/** On the second visit the passage ends here in fallen rock. */
const SHUT = -77;
const ROCK = 99;
const OPEN = 999;

export interface Cave extends Floor {
  /** the crack, and how high the shore of the lake lies */
  x: number; y: number; z: number;
  fallen: boolean;
  /** how far it is from a place to the nearest rock, below zero inside it. In metres from the crack */
  rock(u: number, v: number, y: number): number;
  /** how high the ground or the step is there */
  top(u: number, v: number): number;
  /** how high the roof hangs there */
  over(u: number, v: number): number;
  /** the three stones that are wedged in the throat */
  stones: Stone[];
}
/** The cave under a crack at x, z. "land" is how high the ground is there. */
export function makeCave(x: number, z: number, land: number, fallen = false): Cave {
  const y0 = land - DEEP;
  const steps = stepsOf(fallen);
  const nu = Math.ceil((AREA.u1 - AREA.u0) / SIZE);
  const nv = Math.ceil((AREA.v1 - AREA.v0) / SIZE);
  const wall = (u: number, v: number) => {
    const n = shake(u, v);
    let d = inShaft(u, v, n) - SHAFT.r;
    for (const r of ROOMS) d = Math.min(d, (inRoom(r, u, v, n).part - 1) * r.r);
    return fallen ? Math.max(d, SHUT - u) : d;
  };
  const roofOf = (u: number, v: number) => {
    if (inShaft(u, v) < SHAFT.r) return OPEN;
    let h = 0;
    for (const r of ROOMS) { const { part, from } = inRoom(r, u, v); if (part < 1.3) h = Math.max(h, from + r.high * fourth(Math.max(0, 1 - part ** 4))); }
    return h;
  };
  // Steps and walls as the feet feel them: measured once, every 25 cm. The roof is measured every metre.
  const high = new Float32Array(nu * nv).fill(ROCK);
  const SAME = 8;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u = AREA.u0 + (i + 0.5) * SIZE;
    const v = AREA.v0 + (j + 0.5) * SIZE;
    // Deep in the rock nobody has to look closely.
    if (i % SAME === 0 && wall(u + 1, v + 1) > 2.6) {
      let all = true;
      for (let b = j - (j % SAME); b < j - (j % SAME) + SAME && all; b += SAME - 1) if (wall(u + 1, AREA.v0 + b * SIZE) < 1.4) all = false;
      if (all) { i += SAME - 1; continue; }
    }
    let h = -ROCK;
    if (wall(u, v) > -0.05) h = ROCK;
    else for (const s of steps) if (s.d(u, v) < 0) h = Math.max(h, s.top(u, v));
    high[j * nu + i] = h;
  }
  const ru = Math.ceil(AREA.u1 - AREA.u0) + 1;
  const rv = Math.ceil(AREA.v1 - AREA.v0) + 1;
  const roofs = new Float32Array(ru * rv);
  for (let j = 0; j < rv; j++) for (let i = 0; i < ru; i++) roofs[j * ru + i] = roofOf(AREA.u0 + i, AREA.v0 + j);
  const over = (u: number, v: number) => {
    const a = clamp(u - AREA.u0, 0, ru - 1.001);
    const b = clamp(v - AREA.v0, 0, rv - 1.001);
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const at = (p: number, q: number) => roofs[q * ru + p];
    const four = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    // At the edge of the chimney the open sky does not reach into the next room.
    return Math.max(...four) >= OPEN ? (inShaft(u, v) < SHAFT.r ? OPEN : Math.max(...four.filter(h => h < OPEN), 0)) : mix(mix(four[0], four[1], a - i), mix(four[2], four[3], a - i), b - j);
  };
  const step = (u: number, v: number) => {
    const i = Math.floor((u - AREA.u0) / SIZE);
    const j = Math.floor((v - AREA.v0) / SIZE);
    return i < 0 || j < 0 || i >= nu || j >= nv ? ROCK : high[j * nu + i];
  };
  const mid = groundAt(...MID);
  const all: Wall = { x: x + MID[0], z: z + MID[1], r: 130, high: ROCK, top: (a, b) => step(a - x, b - z) - mid };
  const stones = fallen ? makeStones(x, z) : [];
  // Nobody falls into the hole between the stones, and nobody can stand on it.
  const hole: Wall[] = fallen ? [{ x, z, r: 1.75, high: 60 }] : [];
  const walls = () => [all, ...hole, ...stones.filter(s => !s.gone)];
  const at = (a: number, b: number) => y0 + groundAt(a - x, b - z);
  const rock = (u: number, v: number, y: number) => {
    // Air: inside one of the rooms, or in the chimney
    const n = shake(u, v);
    let air = -(inShaft(u, v, n) - shaftAt(y)) * (y > 33 ? 0.72 : 1);
    for (const r of ROOMS) {
      const { part, from } = inRoom(r, u, v, n);
      const up = Math.max(0, y - from) / r.high;
      const q = up > 0 ? fourth(part ** 4 + up ** 4) : part;
      air = smax(air, (1 - q) * Math.min(r.r / (r.flat ?? 1), r.high), 0.9);
    }
    if (fallen) air = smin(air, u - SHUT + rough(u + y * 2, v - y) * 0.8, 1);
    let d = smin(air, y - groundAt(u, v), 0.5);
    for (const s of steps) {
      if (s.own) continue;
      const e = s.d(u, v);
      if (e > 6) continue;
      d = smin(d, smax(e, y - s.top(u, v), s.round), 0.22);
    }
    return d;
  };
  return {
    x, y: y0, z, fallen, stones, rock, over, reach: 600,
    top: (u, v) => Math.max(groundAt(u, v), step(u, v)),
    at,
    up: (a, b) => {
      const [p, q] = [(at(a + 0.6, b) - at(a - 0.6, b)) / 1.2, (at(a, b + 0.6) - at(a, b - 0.6)) / 1.2];
      const l = Math.sqrt(p * p + q * q + 1);
      return [-p / l, 1 / l, -q / l];
    },
    roof: (a, b) => y0 + over(a - x, b - z),
    get walls() { return walls(); },
  };
}

// ---------- the breath ----------

/** Seconds from one breath to the next, and how long it breathes out. */
export const EVERY = 11;
export const LONG = 4;
/** How hard the air pushes: a jump goes 8 m high instead of 2.4. */
export const LIFT = 2.6;
/** In the round room it does not keep anybody waiting as long as at the beginning. */
const ROUNDS: [number, number][] = [[EVERY, LONG], [9.5, 4], [8.5, 4], [EVERY, LONG]];
/** In the chimney it breathes faster with every step. */
const QUICKER: [number, number][] = [[8, 4], [6.8, 3.7], [5.8, 3.3], [5, 3], [4.4, 2.8], [5.8, 2.8]];
/** On the last step it holds its breath for so long. */
const HOLDS = 2.5;

export type Part = 'steps' | 'round' | 'passage' | 'hall' | 'chimney';
export interface Breath {
  /** seconds since it began to breathe out */
  t: number;
  every: number;
  long: number;
  part: Part;
  /** the highest step so far: 1 to 5, in the round room and in the chimney */
  best: number;
  /** it catches somebody who fell */
  catches: boolean;
  /** the last breath, which throws one out */
  last: boolean;
  out: boolean;
  /** it breathes softly in the chimney too, because nobody is to leave yet */
  holds: boolean;
  /** jumps in vain, next to the breath, and whether somebody stood on the ground a moment ago */
  tries: number; stood: boolean;
  /** the highest step ever, also if one fell down since */
  far: number;
  /** how often somebody fell */
  falls: number;
}
export const newBreath = (t = 0): Breath => ({ t, every: EVERY, long: LONG, part: 'steps', best: 0, catches: false, last: false, out: false, holds: false, falls: 0, tries: 0, stood: false, far: 0 });
/** How strongly it breathes out just now, 0 to 1. */
export const blows = (b: Breath) => smooth(0, 0.35, b.t) * (1 - smooth(b.long - 0.3, b.long + 0.25, b.t));
/** How much it draws air in just now, 0 to 1. That is the sign that it will breathe out at once. */
export const draws = (b: Breath) => smooth(b.every - 1.5, b.every - 0.25, b.t);

const partOf = (u: number, v: number): Part =>
  len(u, v) < SHAFT.r + 1 ? 'chimney' : u < -105 ? 'steps' : u < -80 && len(u - ROUND.u, v - ROUND.v) < ROUND.r + 1 ? 'round' : u < -30 ? 'passage' : 'hall';
/** Which step of the round room or the chimney somebody stands on. */
function stepUnder(part: Part, u: number, v: number, h: number): number {
  const all = part === 'chimney' ? COLUMNS : part === 'round' ? [LEDGES.a, LEDGES.b, LEDGES.c] : [];
  return 1 + all.findIndex(c => Math.abs(h - c.high) < 0.5 && len(u - c.u, v - c.v) < c.r + 1);
}
/** One moment of breathing. It changes b, and says what blows at the feet of this walker. */
export function breathe(b: Breath, me: Walker, cave: Cave, dt: number): Air {
  const [u, v, h] = [me.x - cave.x, me.z - cave.z, me.y - cave.y];
  const part = partOf(u, v);
  if (part !== b.part) { b.part = part; b.best = b.far = b.tries = 0; b.catches = b.last = false; }
  const n = me.ground ? stepUnder(part, u, v, h) : 0;
  b.t += dt;
  if (n > b.best) { b.best = n; if (n > b.far) { b.far = n; b.tries = Math.min(b.tries, 2); } if (part === 'chimney') b.t = Math.min(b.t, QUICKER[n][0]); if (part === 'chimney' && n === COLUMNS.length && !b.holds) b.t = QUICKER[n][0] - HOLDS; }
  // Whoever does not see the rhythm gets help: after three jumps in vain it breathes along with the next one.
  let helps = false;
  if (b.stood && !me.ground && me.vy > 1 && (part === 'steps' || part === 'round' || part === 'chimney')) {
    if (blows(b) < 0.2) b.tries += 1;
    if (b.tries > 3 && b.t > b.long + 0.3) { b.t = Math.max(b.t, b.every); helps = true; }
  }
  b.stood = me.ground;
  // Whoever falls down to the sand does not wait long: it draws breath again at once.
  if (me.hit > 3 && n < b.best && part === 'round') { b.falls += 1; b.best = n; b.t = b.t < b.long * 0.35 ? b.t : Math.max(b.t, b.every - 2); }
  const [every, long] = part === 'chimney' ? QUICKER[b.holds ? 0 : b.best] : part === 'round' ? ROUNDS[b.best] : [EVERY, LONG];
  if (b.t > b.long + 0.3) { b.every = every; if (b.t >= b.every) { b.t = helps ? 0.2 : 0; b.long = long; if (part === 'chimney' && b.best === COLUMNS.length && !b.holds) b.last = true; } }
  // Only the last breath reaches the sky.
  const soft = { lift: LIFT * blows(b) * (part === 'chimney' ? 1 - smooth(34, 39, h) : 1) };
  if (part !== 'chimney') return soft;
  if (b.last) {
    // Up and out, towards the middle.
    if (h > DEEP + 0.5) b.out = true;
    const k = smooth(27, 34, h);
    return { lift: FALLS + clamp((13 - me.vy) * 2.2, -3, 11) * smooth(0, 0.3, b.t), windX: -u * 1.6 * k, windZ: -v * 1.6 * k };
  }
  // Whoever falls past the step before is carried up again.
  const goal = COLUMNS[b.best - 1]?.high ?? 0;
  const before = COLUMNS[b.best - 2]?.high ?? 0;
  if (!b.holds && !b.catches && b.best > 1 && h < before - 1.2) { b.catches = true; b.falls += 1; }
  if (b.catches && (h > goal + 1.6 || (me.ground && n >= b.best - 1))) { b.catches = false; b.t = 0; }
  if (!b.catches) return soft;
  return { lift: FALLS + clamp((9 - me.vy) * 2, -3, 9), windX: -u * 0.5, windZ: -v * 0.5 };
}

/** Where the next step is for somebody at this height, or null if there is none. */
export function nextStep(b: Breath, h: number): { u: number; v: number; r: number; high: number } | null {
  if (b.part === 'steps') return h < 7.6 ? { u: LEDGES.one.u + 3.6, v: -40, r: 4.4, high: LEDGES.one.high } : h < 12.9 ? { u: LEDGES.two.u + 3.6, v: -40, r: 4.4, high: LEDGES.two.high } : null;
  if (b.part === 'round') return [LEDGES.a, LEDGES.b, LEDGES.c][b.best] ?? null;
  return b.part === 'chimney' && !b.holds ? COLUMNS[b.best] ?? null : null;
}

/** In the warm air one stops when one lets go of the keys, and does not fly on past the next step. */
export function calm(me: Walker, steers: boolean, b: Breath, dt: number) {
  // Whoever jumped a moment too early is carried all the same.
  if (!me.ground && (blows(b) > 0.05 || draws(b) > 0.6)) me.cut = 0;
  if (me.ground || steers || b.last) return;
  const k = Math.exp(-2.4 * dt);
  me.vx *= k;
  me.vz *= k;
}

// ---------- somebody who finds the way alone ----------

/** One leap on the breath: from where, and to where. */
interface Leap { from: P; to: P; high: number }
const between = (a: { u: number; v: number; r: number }, b: { u: number; v: number }, back = 2.4): P => {
  const d = len(b.u - a.u, b.v - a.v);
  return [a.u + ((b.u - a.u) / d) * (a.r - back), a.v + ((b.v - a.v) / d) * (a.r - back)];
};
const past = (a: { u: number; v: number; r: number }, b: { u: number; v: number }, far: number): P => between({ ...a, r: a.r + far }, b, 0);
const LEAPS: Record<'steps' | 'round' | 'chimney', Leap[]> = {
  steps: [{ from: [LEDGES.one.u - 1.7, -40], to: [LEDGES.one.u + 3.4, -40], high: LEDGES.one.high }, { from: [LEDGES.two.u - 1.7, -40], to: [LEDGES.two.u + 3.4, -40], high: LEDGES.two.high }],
  round: [
    { from: past(LEDGES.a, { u: -95, v: -42 }, 1.3), to: [LEDGES.a.u, LEDGES.a.v], high: LEDGES.a.high },
    { from: between(LEDGES.a, LEDGES.b), to: [LEDGES.b.u, LEDGES.b.v], high: LEDGES.b.high },
    { from: between(LEDGES.b, LEDGES.c), to: [LEDGES.c.u, LEDGES.c.v], high: LEDGES.c.high },
  ],
  chimney: COLUMNS.map((c, i) => ({ from: i ? between(COLUMNS[i - 1], c) : past(c, { u: 0, v: 0 }, 1.3), to: [c.u, c.v] as P, high: c.high })),
};
/** What somebody does who wants to go up: run to the edge, wait for the breath, jump, and steer to the next step. "rest" is how long a breath must still last. */
export function climber(cave: Cave, b: Breath, rest = 2.2, near = 0.55): (me: Walker) => Steps {
  let leap: Leap | null = null;
  let held = 0;
  return me => {
    const [u, v, h] = [me.x - cave.x, me.z - cave.z, me.y - cave.y];
    const go = (to: P, run: boolean, jump = false): Steps => {
      const [du, dv] = [to[0] - u, to[1] - v];
      const d = len(du, dv) || 1;
      const pace = clamp(d / 1.2, 0, 1);
      return { ahead: (dv / d) * pace, right: (-du / d) * pace, run, jump, cam: 0 };
    };
    held = Math.max(0, held - 1);
    if (!me.ground) return leap ? go(leap.to, len(leap.to[0] - u, leap.to[1] - v) > 4, held > 0) : go(b.part === 'chimney' ? [0, 0] : [u, v], false);
    const part = b.part;
    let next: Leap | undefined;
    if (part === 'steps') next = h < 7 ? LEAPS.steps[0] : h < 12 ? LEAPS.steps[1] : undefined;
    else if (part === 'round') next = h > 19 ? undefined : LEAPS.round[h > 13.5 ? 2 : h > 7.5 ? 1 : 0];
    else if (part === 'chimney') next = LEAPS.chimney[COLUMNS.filter(c => h > c.high - 1).length];
    if (!next) {
      leap = null;
      if (part === 'steps') return go([LEDGES.end + 4, -41], true);
      if (part === 'round' && h > 10 && u < -103) return go([-98, -42], true);
      if (part === 'chimney') return noSteps();
      // Through the passage to the balcony, and down the ramp into the hall.
      const line = h > 8.4 && u < -22 ? PASSAGE : RAMP;
      const { way } = toLine(line, u, v);
      if (part === 'passage' || h > 1.6) return go(alongLine(line, way + 3), part === 'passage');
      return noSteps();
    }
    const d = len(next.from[0] - u, next.from[1] - v);
    if (d > near) return go(next.from, d > 4);
    const now = blows(b) > 0.3 && b.long - b.t > rest;
    if (now) { leap = next; held = 30; }
    return now ? go(next.to, false, true) : go(next.from, false);
  };
}

/**
 * The way to a place from everywhere in the cave, over blocks that one can jump on.
 * It is worked out backwards from the place, so that nobody who has lost the path is ever without a next step.
 */
export function wayFrom(cave: Cave, to: P, leap = 1.9): (w: Walker) => Steps {
  const [u0, v0, nu, nv] = [-82, -66, 112, 70];
  const at = (k: number): P => [u0 + (k % nu), v0 + Math.floor(k / nu)];
  const cell = (u: number, v: number) => clamp(Math.round(v) - v0, 0, nv - 1) * nu + clamp(Math.round(u) - u0, 0, nu - 1);
  const tops = new Float32Array(nu * nv);
  /** rough places, close to a wall or to the foot of a block */
  const tight = new Uint8Array(nu * nv);
  for (let k = 0; k < tops.length; k++) {
    const [u, v] = at(k);
    tops[k] = cave.top(u, v);
    for (const [a, b] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) if (cave.top(u + a, v + b) > tops[k] + leap) tight[k] = 1;
  }
  const next = new Int32Array(nu * nv).fill(-1);
  const cost = new Float32Array(nu * nv).fill(1e9);
  const goal = cell(...to);
  cost[goal] = 0;
  let edge = [goal];
  while (edge.length) {
    const more = new Set<number>();
    for (const q of edge) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const [i, j] = [(q % nu) + a, Math.floor(q / nu) + b];
      const k = j * nu + i;
      if ((!a && !b) || i < 0 || j < 0 || i >= nu || j >= nv || tops[k] > 90) continue;
      const rise = tops[q] - tops[k];
      // No short cut past the corner of something high
      const wall = Math.max(tops[j * nu + (q % nu)], tops[Math.floor(q / nu) * nu + i]) - Math.max(tops[k], tops[q]);
      if (rise > leap || (a && b && wall > 1)) continue;
      const c = cost[q] + (a && b ? 1.42 : 1) * (1 + 3 * Math.max(0, rise - 0.4) + 5 * tight[k]);
      if (c < cost[k] - 1e-4) { cost[k] = c; next[k] = q; more.add(k); }
    }
    edge = [...more];
  }
  let stuck = 0;
  return me => {
    const [u, v, h] = [me.x - cave.x, me.z - cave.z, me.y - cave.y];
    let k = cell(u, v);
    // Inside the edge of a wall there is no next step, but one cell further on there is.
    if (next[k] < 0) for (const q of [k - 1, k + 1, k - nu, k + nu]) if (next[q] >= 0 && cost[q] < cost[k]) k = q;
    for (let i = 0; i < 2 && next[k] >= 0 && (i === 0 || Math.abs(tops[next[k]] - tops[k]) < 0.5); i++) k = next[k];
    const [a, b] = k === goal ? to : at(k);
    const cam = Math.atan2(a - u, b - v);
    const ahead = Math.max(cave.top(u + Math.sin(cam) * 1.2, v + Math.cos(cam) * 1.2), cave.top(u + Math.sin(cam) * 0.6, v + Math.cos(cam) * 0.6));
    stuck = Math.hypot(me.vx, me.vz) < 0.3 ? stuck + 1 : Math.max(0, stuck - 2);
    return { ahead: Math.hypot(a - u, b - v) < 0.3 ? 0 : 1, right: stuck > 40 ? (stuck % 160 > 80 ? 0.8 : -0.8) : 0, run: false, jump: !me.ground || ((ahead > h + 0.4 || stuck > 60) && ahead < h + 20 && !me.held), cam };
  };
}

// ---------- the three stones ----------

/** A stone that is wedged in the throat. It rocks, and whoever pushes it in its own rhythm gets it loose. */
export interface Stone extends Wall {
  /** how far it leans away from whoever pushes it, and how fast */
  lean: number; speed: number;
  /** seconds for one swing there and back */
  swing: number;
  /** which way it falls */
  turn: number;
  /** good pushes that it takes, those so far, and all of them */
  takes: number; good: number; all: number;
  /** seconds until one can push again */
  rest: number;
  /** it is loose and falls: for how many seconds */
  falls: number;
  gone: boolean;
  /** seconds since the last good push, while somebody stands beside it */
  waits: number;
}
const TIPS = 0.5;
const makeStones = (x: number, z: number): Stone[] => [[3.7, 1.5, 2.5, 1.7, 3], [1.6, 1.62, 2.7, 2, 4], [-0.5, 1.75, 3, 2.4, 5]].map(([a, r, high, swing, takes]) => ({
  x: x + Math.sin(a) * 2.1, z: z + Math.cos(a) * 2.1, r, high: high - 1.1, lean: 0, speed: 0, swing, turn: a, takes, good: 0, all: 0, rest: 0, falls: 0, gone: false, waits: 0,
}));
/** This is a good moment to push: it leans away, or it stands still. */
export const ripe = (s: Stone) => s.rest <= 0 && !s.falls && (s.speed > 0.02 || (Math.abs(s.speed) <= 0.02 && Math.abs(s.lean) < 0.03));
export function pushStone(s: Stone): boolean {
  if (s.rest > 0 || s.falls) return false;
  const good = ripe(s);
  const w = (2 * Math.PI) / s.swing;
  const wide = Math.sqrt(s.lean * s.lean + (s.speed / w) * (s.speed / w));
  s.rest = s.swing * 0.55;
  s.all += 1;
  // A push along with the swing makes it wider, and one against it takes a little away. Whoever has tried for long gets help.
  const help = Math.max(0, s.all - 8) * 0.012;
  const to = Math.max(0, wide + (good ? TIPS / (s.takes - 0.35) + help : -0.05 + help));
  if (good) { s.good += 1; s.waits = 0; }
  if (wide < 0.03) s.speed = w * to; else { s.lean *= to / wide; s.speed *= to / wide; }
  return good;
}
/** For whoever stands beside it and never finds the moment, a stone rocks more and more slowly. */
function waitFor(s: Stone, dt: number) {
  s.waits += dt;
  if (s.waits < 5 || s.swing > 4) return;
  const k = 1 + 0.06 * dt;
  s.swing *= k;
  s.speed /= k;
}
/** One moment of rocking. Says "falls" in the moment when it gets loose, and "gone" when it has fallen into the deep. */
export function rockStone(s: Stone, dt: number, near = false): 'falls' | 'gone' | null {
  if (s.gone) return null;
  if (near && !s.falls) waitFor(s, dt);
  s.rest = Math.max(0, s.rest - dt);
  if (s.falls) {
    s.falls += dt;
    if (s.falls < 1.5) return null;
    s.gone = true;
    return 'gone';
  }
  const w = (2 * Math.PI) / s.swing;
  s.speed += (-w * w * s.lean - 0.05 * s.speed) * dt;
  s.lean += s.speed * dt;
  if (s.lean <= TIPS) return null;
  s.falls = dt;
  return 'falls';
}
/** Where one stands to push a stone: outside, with the stone between oneself and the throat. */
export const behind = (s: Stone, cave: Cave): { x: number; z: number } => {
  const [u, v] = [s.x - cave.x, s.z - cave.z];
  const k = (len(u, v) + s.r + BODY + 0.25) / len(u, v);
  return { x: cave.x + u * k, z: cave.z + v * k };
};

// ---------- sailing home under an umbrella ----------

export interface Sail { x: number; y: number; z: number; turn: number; vy: number; speed: number; bank: number; t: number }
/** Hanging under an umbrella, high over the dust. "sea" is how high the dust stands. Whoever gets down to it is carried along on it. */
export function sail(s: Sail, side: number, ahead: number, sea: number, dt: number): Sail {
  const bank = s.bank + (side * 0.62 - s.bank) * (1 - Math.exp(-2.6 * dt));
  const turn = s.turn - bank * 0.95 * dt;
  const fast = ahead > 0 ? 21 : ahead < 0 ? 10 : 15;
  const speed = s.speed + (fast - s.speed) * (1 - Math.exp(-1.1 * dt));
  // Leaning ahead is quick and goes down. Leaning back is slow and nearly floats.
  const sink = ahead > 0 ? -3.6 : ahead < 0 ? -0.5 : -1.5;
  const near = smooth(6, 1.5, s.y - sea);
  const vy = s.vy + (mix(sink - Math.abs(bank) * 1.2, clamp((sea + 2.2 - s.y) * 1.8, -2, 6), near) - s.vy) * (1 - Math.exp(-2.2 * dt));
  return { x: s.x + Math.sin(turn) * speed * dt, y: Math.max(sea + 0.6, s.y + vy * dt), z: s.z + Math.cos(turn) * speed * dt, turn, vy, speed, bank, t: s.t + dt };
}

/** A place where the ground blows up through the dust every few seconds. Whoever sails through it is carried up. */
export interface Plume { x: number; z: number; r: number; every: number; from: number }
export const blowing = (p: Plume, t: number) => { const q = (t + p.from) % p.every; return smooth(0, 0.5, q) * (1 - smooth(2.9, 3.7, q)); };
/** Some of them stand left and right of the straight way home. */
export function plumesTo(from: { x: number; z: number }, home: { x: number; z: number }): Plume[] {
  const [dx, dz] = [home.x - from.x, home.z - from.z];
  const d = len(dx, dz);
  return [[0.2, 20, 0], [0.33, -34, 2.2], [0.46, 30, 4.1], [0.56, -16, 1], [0.68, 44, 3]].map(([k, side, t]) => ({ x: from.x + dx * k + (dz / d) * side, z: from.z + dz * k - (dx / d) * side, r: 15, every: 6.4, from: t }));
}
const round = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The wind knows where home is. The longer one flies about the more it pushes, and over the town one sinks slowly down, in circles if one likes. */
export function carried(s: Sail, home: { x: number; z: number; r: number }, ground: number, plumes: Plume[], dt: number): Sail {
  const [dx, dz] = [home.x - s.x, home.z - s.z];
  const d = len(dx, dz);
  const over = smooth(home.r + 6, home.r - 14, d);
  const k = Math.max(smooth(26, 60, s.t), smooth(480, 620, d), over * smooth(home.r * 0.45, home.r * 0.75, d));
  const turn = s.turn + round(Math.atan2(dx, dz) - s.turn) * (1 - Math.exp(-1.5 * k * dt));
  let { vy } = s;
  for (const p of plumes) vy += (11 - vy) * (1 - Math.exp(-3 * blowing(p, s.t) * smooth(p.r + 4, p.r - 5, len(p.x - s.x, p.z - s.z)) * dt));
  const sink = -mix(1.9, 7.5, smooth(1, 26, s.y - ground));
  vy += (sink - vy) * (1 - Math.exp(-2.6 * over * dt));
  const speed = s.speed + (Math.min(s.speed, 10.5) - s.speed) * (1 - Math.exp(-1.6 * over * dt));
  return { ...s, turn, vy, speed };
}
