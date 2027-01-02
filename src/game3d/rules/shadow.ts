// The little night: the shadow of a moon runs over the land, and whoever stays in it finds stones that shine.
// Where it runs, where the stones lie, when they are awake, and how somebody calm would drive.
import type { Feet, Rover } from './drive';
import type { Land } from './land';
import { clamp, luck, mix, smooth } from './noise';

/** hurry: so much faster it is at the end, when it runs home. */
export const NIGHT = { r: 52, speed: 16.5, hurry: 3 };
/** The line that the middle of the shadow follows: a place for every metre. */
export interface Curve { long: number; at(s: number): { x: number; z: number; turn: number } }
export interface Stone { x: number; z: number; /** how far along the curve it lies */ s: number; worth: 1 | 3 }

/** Round the crater, where the land is open: from the plain in the north over the western dunes to the white floor in the south. */
const ROUND: [number, number][] = [[150, -330], [95, -338], [20, -352], [-62, -345], [-135, -292], [-196, -214], [-285, -112], [-338, -8], [-334, 104], [-280, 206], [-192, 300], [-86, 372], [20, 385], [60, 385]];
const STEP = 3;
/** It comes over the hills long before the curve begins, and leaves over the mountains after its end. */
export const BEFORE = 330;
export const AFTER = 420;

const NODE = 14;
const ASIDE = 7;
const SIDES = 15;
/** How badly one drives here: over steep dunes, and between rocks. */
function rough(land: Land, x: number, z: number, turn: number): number {
  let n = 0;
  for (const k of [-22, -11, 0, 11, 22]) {
    const [ax, az] = [x + Math.cos(turn) * k, z - Math.sin(turn) * k];
    const up = land.up(ax, az)[1];
    n += (up < 0.72 ? 3 : up < 0.82 ? 1.2 : 0) * (k ? 1 : 1.6);
  }
  for (const b of land.boulders) {
    const d = Math.sqrt((b.x - x) * (b.x - x) + (b.z - z) * (b.z - z)) - b.r;
    if (d < 26) n += d < 9 ? 2.5 : 0.8;
  }
  return n;
}
/** A soft line through these points. */
function bend(pts: [number, number][], many: number): { x: number; z: number }[] {
  const line: { x: number; z: number }[] = [];
  for (let i = 1; i < pts.length - 2; i++) for (let k = 0; k < many; k++) {
    const t = k / many;
    const [a, b, c, d] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const f = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
    line.push({ x: f(0), z: f(1) });
  }
  return line;
}
/** What the land is like to the left and to the right of the way. It is the same for every seed, and looked up only once. */
let known: { land: Land; nodes: { x: number; z: number; turn: number }[]; cost: number[][] } | null = null;
function look(land: Land) {
  if (known?.land === land) return known;
  const line = bend(ROUND, 200);
  const nodes: { x: number; z: number; turn: number }[] = [];
  let last = line[0];
  for (const q of line) {
    if (nodes.length && (q.x - last.x) * (q.x - last.x) + (q.z - last.z) * (q.z - last.z) < NODE * NODE) continue;
    nodes.push({ ...q, turn: 0 });
    last = q;
  }
  nodes.forEach((q, i) => {
    const [a, b] = [nodes[Math.max(0, i - 1)], nodes[Math.min(nodes.length - 1, i + 1)]];
    q.turn = Math.atan2(b.x - a.x, b.z - a.z);
  });
  const cost = nodes.map(q => Array.from({ length: SIDES }, (_, k) => { const o = (k - (SIDES - 1) / 2) * ASIDE; return rough(land, q.x + Math.cos(q.turn) * o, q.z - Math.sin(q.turn) * o, q.turn); }));
  return (known = { land, nodes, cost });
}

/** Every seed has another curve. Half of them run the other way round. It looks for a way between the steepest dunes and the rocks. */
export function curveOf(seed: number, land: Land): Curve {
  const roll = luck(seed * 131 + 7);
  const back = roll() < 0.5;
  const { nodes, cost } = look(land);
  const [f1, f2, p1, p2] = [0.05 + roll() * 0.06, 0.14 + roll() * 0.1, roll() * 6.283, roll() * 6.283];
  // Where this seed would like to be, if nothing stood in its way.
  const wish = (i: number) => (Math.sin(i * f1 * 2 + p1) * 30 + Math.sin(i * f2 * 2 + p2) * 15) * smooth(0, 6, i) * smooth(nodes.length - 1, nodes.length - 7, i);
  const side = (k: number) => (k - (SIDES - 1) / 2) * ASIDE;
  let sums = cost[0].map((_, k) => Math.abs(side(k)) * 0.2);
  const from: number[][] = [];
  for (let i = 1; i < nodes.length; i++) {
    const now: number[] = [];
    from.push([]);
    for (let k = 0; k < SIDES; k++) {
      let best = Infinity;
      for (let j = Math.max(0, k - 1); j <= Math.min(SIDES - 1, k + 1); j++) {
        const c = sums[j] + (j === k ? 0 : 0.5);
        if (c < best) { best = c; from[i - 1][k] = j; }
      }
      now[k] = best + cost[i][k] + Math.abs(side(k) - wish(i)) * 0.05;
    }
    sums = now;
  }
  let k = sums.indexOf(Math.min(...sums));
  const off = nodes.map(() => 0);
  for (let i = nodes.length - 1; i >= 0; i--) { off[i] = side(k); if (i > 0) k = from[i - 1][k]; }
  // Without corners: every place is the middle of its neighbours.
  const pts = nodes.map((q, i) => {
    let sum = 0;
    let n = 0;
    for (let j = -3; j <= 3; j++) if (off[i + j] !== undefined) { const much = 4 - Math.abs(j); sum += off[i + j] * much; n += much; }
    return [q.x + Math.cos(q.turn) * (sum / n), q.z - Math.sin(q.turn) * (sum / n)] as [number, number];
  });
  const line = bend(back ? pts.reverse() : pts, 8);
  // The same line again with places that are all equally far apart.
  const even = [line[0]];
  let left = STEP;
  for (let i = 1; i < line.length; i++) {
    let a = line[i - 1];
    const b = line[i];
    let d = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z));
    while (d >= left) {
      a = { x: mix(a.x, b.x, left / d), z: mix(a.z, b.z, left / d) };
      even.push(a);
      d -= left;
      left = STEP;
    }
    left -= d;
  }
  const long = (even.length - 1) * STEP;
  const turnAt = (i: number) => {
    const a = even[clamp(i - 4, 0, even.length - 1)];
    const b = even[clamp(i + 4, 0, even.length - 1)];
    return Math.atan2(b.x - a.x, b.z - a.z);
  };
  return {
    long,
    at(s) {
      if (s < 0 || s > long) {
        // Before and after it runs straight on.
        const end = s < 0 ? even[0] : even[even.length - 1];
        const turn = turnAt(s < 0 ? 0 : even.length - 1);
        const far = s < 0 ? s : s - long;
        return { x: end.x + Math.sin(turn) * far, z: end.z + Math.cos(turn) * far, turn };
      }
      const i = Math.min(even.length - 2, Math.floor(s / STEP));
      const k = s / STEP - i;
      const [a, b] = [even[i], even[i + 1]];
      const [p, q] = [turnAt(i), turnAt(i + 1)];
      return { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), turn: p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k };
    },
  };
}
/** To the left of the curve, in metres. Right is below zero. */
const beside = (c: Curve, s: number, off: number) => { const p = c.at(s); return { x: p.x + Math.cos(p.turn) * off, z: p.z - Math.sin(p.turn) * off }; };

/** So many metres before the end the night begins to run, and one long chain of stones leads after it. */
export const LAST = 215;
/** Stones lie in rows that lead through the night from side to side, and now and then a big one lies by itself. */
export function stonesOn(land: Land, c: Curve, seed: number): Stone[] {
  const roll = luck(seed * 977 + 3);
  const all: Stone[] = [];
  const near = land.boulders.filter(b => b.r > 0.6);
  const good = (x: number, z: number, room: number) => land.up(x, z)[1] > 0.84 && !near.some(b => (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) < (b.r + 5) * (b.r + 5))
    && !all.some(q => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < room * room);
  const lay = (s: number, off: number, worth: 1 | 3) => {
    const { x, z } = beside(c, s, off);
    if (good(x, z, worth > 1 && s < c.long - LAST ? 14 : 7)) all.push({ x, z, s, worth });
  };
  // The big ones first, so that the rows leave room for them.
  for (let s = 130; s < c.long - LAST; s += 84 + roll() * 46) lay(s, (roll() < 0.5 ? -1 : 1) * (9 + roll() * 17), 3);
  let off = 0;
  for (let s = 62; s < c.long - LAST - 30;) {
    const to = clamp(off + (roll() - 0.5) * 52, -27, 27);
    const n = 3 + Math.floor(roll() * 3);
    for (let i = 0; i < n; i++, s += 10.5) lay(s, mix(off, to, smooth(0, n - 1, i)), 1);
    off = to;
    s += 12 + roll() * 16;
  }
  const way = roll() < 0.5 ? -1 : 1;
  for (let s = c.long - LAST + 30, i = 1; s < c.long - 12; s += 8.5, i++) lay(s, way * Math.sin(i * 0.33) * mix(6, 13, smooth(0, 8, i)), i % 5 ? 1 : 3);
  return all.sort((a, b) => a.s - b.s);
}

// ---------- what happens in every moment ----------

export interface Dark {
  /** how far its middle has come */
  s: number;
  speed: number;
  /** how far along the curve the rover is, measured at the nearest place */
  me: number;
  /** seconds since the rover fell out, 0 while it is inside */
  out: number;
  /** seconds for which the rover has hardly moved */
  still: number;
}
export const newDark = (): Dark => ({ s: -BEFORE, speed: 46, me: 0, out: 0, still: 0 });

/** Where on the curve this place lies. It looks only near the last answer, because the land on the other side of a bend is not meant. */
export function alongCurve(c: Curve, r: { x: number; z: number }, near: number): number {
  let best = near;
  let d = Infinity;
  for (let s = near - 60; s <= near + 60; s += 4) {
    const p = c.at(s);
    const e = (p.x - r.x) * (p.x - r.x) + (p.z - r.z) * (p.z - r.z);
    if (e < d) { d = e; best = s; }
  }
  return best;
}
/** How deep a place is in the night: 0 outside, 1 a few metres in. */
export function inNight(c: Curve, d: Dark, x: number, z: number): number {
  const p = c.at(d.s);
  const far = Math.sqrt((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z));
  return 1 - smooth(NIGHT.r - 9, NIGHT.r + 1, far);
}
/** The night moves on. It hurries when it comes and when it goes, and it waits a little for whoever has fallen behind. */
export function moveDark(d: Dark, c: Curve, r: { x: number; z: number; speed: number }, dt: number): Dark {
  const me = alongCurve(c, r, d.me);
  const behind = d.s - me;
  const inside = inNight(c, d, r.x, r.z) > 0.3;
  const wants = d.s < -40 ? 46 : d.s > c.long ? 44 : (NIGHT.speed + NIGHT.hurry * smooth(c.long - LAST, c.long - LAST + 40, d.s)) * (1 - 0.68 * smooth(NIGHT.r - 16, NIGHT.r + 24, behind));
  const speed = d.speed + clamp(wants - d.speed, -24 * dt, 12 * dt);
  return { s: d.s + speed * dt, speed, me, out: inside || d.s < 0 || d.s > c.long ? 0 : d.out + dt, still: d.s < 0 || Math.abs(r.speed) > 1.5 ? 0 : d.still + dt };
}
/** After so many seconds in the sun, or after some time at a rock, Noor knows a short cut, and then one is back near the middle of the night. */
export const LOST = 13;
export const isLost = (d: Dark) => d.out > LOST || d.still > (d.out > 0 ? 3.5 : 6);
export const shortCut = (c: Curve, d: Dark) => c.at(d.s + 12);
/** How bright a stone shines: nothing by day. The big ones wake up when the night comes, and soon fall asleep again. */
export function shines(stone: Stone, d: Dark, dark: number): number {
  if (stone.worth === 1) return dark;
  // So many metres has the front edge gone over it.
  const over = d.s + NIGHT.r - stone.s;
  return dark * (1 - 0.94 * smooth(36, 46, over));
}
/** From this near the rover takes it. */
export const TAKES = 6.2;
export const AWAKE = 0.35;

/** Three stars for whoever found much, two for a good drive, and one for having been there. */
export const shadowStars = (found: number, all: number) => (found >= all * 0.57 ? 3 : found >= all * 0.32 ? 2 : 1);
export const MANY = 0.32;
/** So many lamp posts come out of it. */
export const lampsOf = (found: number) => Math.min(16, Math.max(4, Math.round(found / 3.6)));

/** Whether a rock or a steep dune stands in this direction. */
function blocked(land: Land, r: Rover, turn: number, rocks: Land['boulders']): number {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  let n = 0;
  for (const b of rocks) {
    const [dx, dz] = [b.x - r.x, b.z - r.z];
    const ahead = dx * sin + dz * cos;
    if (ahead > -1 && ahead < 20 && Math.abs(dx * cos - dz * sin) < b.r + 2.6) n += 1.6 - ahead * 0.03;
  }
  let was = r.y;
  for (const far of [3, 6, 9, 13]) {
    const y = land.at(r.x + sin * far, r.z + cos * far);
    if (y - was > (far > 9 ? 4 : 3) * 0.72) n += 1.2;
    was = y;
  }
  return n;
}
/** What Noor does at the wheel: from stone to stone, near the front, round the rocks, and never out into the sun. */
export function shadowPilot(land: Land, c: Curve, d: Dark, r: Rover, stones: Stone[], taken: (i: number) => boolean): Feet {
  const sin = Math.sin(r.turn);
  const cos = Math.cos(r.turn);
  const me = d.me;
  const goal = c.at(Math.max(d.s, 0) + 24);
  let to = { x: goal.x, z: goal.z };
  let best = Infinity;
  stones.forEach((q, i) => {
    if (taken(i) || q.s < me - 4 || q.s > d.s + NIGHT.r + 12) return;
    const [dx, dz] = [q.x - r.x, q.z - r.z];
    const far = Math.sqrt(dx * dx + dz * dz);
    const ahead = (dx * sin + dz * cos) / (far || 1);
    if (ahead < 0.55 || far > 46) return;
    // A big one that is asleep again is not worth the way.
    if (q.worth === 3 && d.s + (far / 22) * d.speed + NIGHT.r - q.s > 40) return;
    const cost = far * (1.9 - ahead) * (q.worth === 3 ? 0.6 : 1);
    if (cost < best) { best = cost; to = q; }
  });
  const aim = Math.atan2(to.x - r.x, to.z - r.z);
  const rocks = land.boulders.filter(b => (b.x - r.x) * (b.x - r.x) + (b.z - r.z) * (b.z - r.z) < 700);
  let turn = aim;
  let least = Infinity;
  for (const k of [0, 0.22, -0.22, 0.45, -0.45, 0.75, -0.75, 1.15, -1.15]) {
    const cost = Math.abs(k) + blocked(land, r, aim + k, rocks);
    if (cost < least - 0.01) { least = cost; turn = aim + k; }
  }
  // Right in front of a rock one first has to go back a little.
  if (Math.abs(r.speed) < 3.5) for (const b of rocks) {
    const [dx, dz] = [b.x - r.x, b.z - r.z];
    const ahead = dx * sin + dz * cos;
    if (ahead > 0 && ahead < b.r + 4.6 && Math.abs(dx * cos - dz * sin) < b.r + 1.6) return { gas: -1, turn: dx * cos - dz * sin > 0 ? 1 : -1, brake: false };
  }
  const want = turn - r.turn;
  const off = Math.atan2(Math.sin(want), Math.cos(want));
  const lead = me - d.s;
  const top = clamp(d.speed + (22 - lead) * 0.5, 6, 25) * (1 - 0.5 * clamp(Math.abs(off) - 0.25));
  return { gas: r.speed < top ? 1 : 0, turn: clamp(off * 2.8, -1, 1), brake: r.speed > top + 5 };
}

/** Where lamp posts stand, the most useful ones first: from the ship past the pot into the middle of the town, always at the corners of squares, where no house can be. */
const POSTS: [number, number][] = [[-80, 20], [-75, 13.5], [-70.5, 9], [-63, 7], [-49, 7], [-35, 7], [-21, 7], [-7, 7], [-73, 31], [-49, 21], [-63, -7], [-35, 21], [-49, -7], [-21, 21], [-35, -7], [7, 7]];
export const lampPlaces = (n: number) => POSTS.slice(0, Math.max(0, n)).map(([x, z]) => ({ x, z }));
