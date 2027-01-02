// Finding a good way over open land, and following it with or without something heavy behind.
import type { Feet, Rover } from './drive';
import type { Land } from './land';
import { LIMIT } from './land';
import { clamp } from './noise';
import type { Load, Rope } from './rope';

export type Way = [number, number][];
const GRID = 8;

/** A way from here to there that goes round rocks and steep places. Null when there is none. */
export function findWay(land: Land, from: { x: number; z: number }, to: { x: number; z: number }): Way | null {
  const n = Math.floor((LIMIT * 2) / GRID) + 1;
  const place = (i: number) => i * GRID - LIMIT;
  const cell = (v: number) => clamp(Math.round((v + LIMIT) / GRID), 1, n - 2);
  const a = cell(from.z) * n + cell(from.x);
  const b = cell(to.z) * n + cell(to.x);
  const high = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) high[j * n + i] = land.at(place(i), place(j));
  const rocks = new Float32Array(n * n);
  for (const r of land.boulders) {
    const wide = Math.ceil((r.r + 6) / GRID);
    const ci = cell(r.x);
    const cj = cell(r.z);
    for (let j = cj - wide; j <= cj + wide; j++) for (let i = ci - wide; i <= ci + wide; i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const d = Math.sqrt((place(i) - r.x) * (place(i) - r.x) + (place(j) - r.z) * (place(j) - r.z)) - r.r;
      if (d < 6) rocks[j * n + i] += (6 - d) * 1.2;
    }
  }
  const cost = new Float64Array(n * n).fill(Infinity);
  const before = new Int32Array(n * n).fill(-1);
  const done = new Uint8Array(n * n);
  // A heap of places to look at next, the cheapest one on top.
  const heap: [number, number][] = [];
  const add = (c: number, k: number) => {
    let i = heap.push([c, k]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= heap[i][0]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const take = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let s = i;
        for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c][0] < heap[s][0]) s = c;
        if (s === i) break;
        [heap[s], heap[i]] = [heap[i], heap[s]];
        i = s;
      }
    }
    return top[1];
  };
  const left = (k: number) => {
    const di = (k % n) - (b % n);
    const dj = Math.floor(k / n) - Math.floor(b / n);
    return Math.sqrt(di * di + dj * dj) * GRID;
  };
  cost[a] = 0;
  add(left(a), a);
  while (heap.length) {
    const k = take();
    if (done[k]) continue;
    if (k === b) break;
    done[k] = 1;
    const i = k % n;
    const j = (k - i) / n;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if ((!di && !dj) || i + di < 1 || j + dj < 1 || i + di > n - 2 || j + dj > n - 2) continue;
      const m = (j + dj) * n + i + di;
      if (done[m]) continue;
      const d = di && dj ? GRID * 1.4142 : GRID;
      const up = (high[m] - high[k]) / d;
      // Halfway between two places there may be a step, and beside them a drop.
      const mid = (land.at(place(i + di * 0.5), place(j + dj * 0.5)) - high[k]) / (d / 2);
      const lean = Math.abs(high[m + (di ? n : 1)] - high[m - (di ? n : 1)]) / (GRID * 2);
      const worst = Math.max(up, mid, 2 * up - mid);
      const steep = Math.max(0, worst) * 2.2 + Math.max(0, worst - 0.3) * 40 + Math.max(0, worst - 0.55) * 300 + Math.max(0, -up - 0.35) * 14 + Math.max(0, lean - 0.3) * 12;
      const c = cost[k] + d * (1 + steep + rocks[m]);
      if (c >= cost[m]) continue;
      cost[m] = c;
      before[m] = k;
      add(c + left(m), m);
    }
  }
  if (before[b] < 0) return a === b ? [[to.x, to.z]] : null;
  const way: Way = [];
  for (let k = b; k >= 0; k = before[k]) way.push([place(k % n), place(Math.floor(k / n))]);
  way.reverse();
  way[0] = [from.x, from.z];
  way[way.length - 1] = [to.x, to.z];
  // Corners of a grid are taken off, so that it looks like a road.
  for (let pass = 0; pass < 3; pass++) for (let i = 1; i < way.length - 1; i++) {
    way[i] = [(way[i - 1][0] + way[i][0] * 2 + way[i + 1][0]) / 4, (way[i - 1][1] + way[i][1] * 2 + way[i + 1][1]) / 4];
  }
  return way;
}

/** The place on the way that lies so many metres ahead of whoever is near it. */
export function aheadOn(way: Way, x: number, z: number, metres: number): { x: number; z: number; left: number; off: number } {
  let best = Infinity;
  let at = 0;
  let px = way[0][0];
  let pz = way[0][1];
  for (let i = 0; i < way.length - 1; i++) {
    const [ax, az] = way[i];
    const dx = way[i + 1][0] - ax;
    const dz = way[i + 1][1] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    // Where the way comes past twice, the later part counts.
    if (ex * ex + ez * ez <= best) { best = ex * ex + ez * ez; at = i; px = ax + dx * t; pz = az + dz * t; }
  }
  let rest = metres;
  let left = 0;
  let aim: [number, number] | null = null;
  for (let i = at; i < way.length - 1; i++) {
    const dx = way[i + 1][0] - px;
    const dz = way[i + 1][1] - pz;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (!aim && d >= rest) aim = [px + (dx / d) * rest, pz + (dz / d) * rest];
    rest -= d;
    left += d;
    [px, pz] = way[i + 1];
  }
  aim ??= way[way.length - 1];
  return { x: aim[0], z: aim[1], left, off: Math.sqrt(best) };
}

/** What a calm driver does who follows a way, with nothing behind. */
export function follow(r: Rover, way: Way, calm = 19): Feet {
  const a = aheadOn(way, r.x, r.z, 7 + Math.abs(r.speed) * 0.5);
  const want = Math.atan2(a.x - r.x, a.z - r.z) - r.turn;
  const off = Math.atan2(Math.sin(want), Math.cos(want));
  const top = calm * (1 - Math.min(0.7, Math.abs(off)));
  return { gas: r.speed < top ? 1 : 0, turn: clamp(off * 2.6, -1, 1), brake: r.speed > top + 5 };
}

/** Somebody who knows how to tow: gas on the way up, slowly on the way down, and out of the way when the load comes too near. */
export function towPilot(way: Way, land: Land, calm = 11): (r: Rover, l: Load | null, rope: Rope | null) => Feet {
  let back = 0;
  let side = 1;
  let slow = 0;
  let drove = 0;
  return (r, l, rope) => {
    const fast = Math.abs(r.speed);
    slow = r.drove - drove < 0.012 && !rope?.winds ? slow + 1 : 0;
    drove = r.drove;
    if (back > 0) {
      back--;
      return { gas: -1, turn: side * 0.7, brake: false };
    }
    // Two seconds without getting anywhere: back a little, and try it from another side.
    if (slow > 120) {
      slow = 0;
      back = 70;
      side = -side;
    }
    const a = aheadOn(way, r.x, r.z, 6 + fast * 0.55);
    const want = Math.atan2(a.x - r.x, a.z - r.z) - r.turn;
    const off = Math.atan2(Math.sin(want), Math.cos(want));
    const sx = Math.sin(r.turn);
    const sz = Math.cos(r.turn);
    const falls = (land.at(r.x, r.z) - land.at(r.x + sx * 9, r.z + sz * 9)) / 9;
    let top = calm * (1 - Math.min(0.6, Math.abs(off)));
    if (falls > 0.1) top = Math.min(top, calm * clamp(1.1 - falls * 1.8, 0.4, 1));
    let turn = clamp(off * 2.4, -1, 1);
    if (l && rope) {
      const dx = l.x - r.x;
      const dz = l.z - r.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const near = (dx * sx + dz * sz) / (d || 1);
      const comes = Math.sqrt(l.vx * l.vx + l.vz * l.vz) - fast;
      // It comes from behind: a little to the side, and it slides past.
      if (d < 7.5 && near < -0.2 && comes > 0.5) turn = clamp(turn + (-dx * sz + dz * sx > 0 ? 1 : -1) * 0.5, -1, 1);
    }
    return { gas: r.speed < top ? 1 : 0, turn, brake: r.speed > top + 4 };
  };
}

/** Somebody who fetches things without help: drives to the nearest one, says when to hook it, and brings it home. */
export function fetcher(land: Land, home: { x: number; z: number }) {
  let way: Way = [];
  let goes = '';
  let tows: ReturnType<typeof towPilot> | null = null;
  return (r: Rover, loads: Load[], on: Load | null, rope: Rope): { feet: Feet; hook: boolean } => {
    const far = (l: { x: number; z: number }) => (l.x - r.x) * (l.x - r.x) + (l.z - r.z) * (l.z - r.z);
    const l = on ?? [...loads].sort((a, b) => far(a) - far(b))[0];
    if (!l) return { feet: { gas: 0, turn: 0, brake: true }, hook: false };
    const errand = (on ? 'home with ' : 'to ') + l.id;
    if (errand !== goes || aheadOn(way, r.x, r.z, 0).off > 30) {
      goes = errand;
      way = findWay(land, r, on ? home : l) ?? [[r.x, r.z], on ? [home.x, home.z] : [l.x, l.z]];
      const [bx, bz] = way[way.length - 1];
      const [ax, az] = way[Math.max(0, way.length - 3)];
      const d = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) || 1;
      // The load comes behind, so the rover has to go a little further than home.
      if (on) way.push([bx + ((bx - ax) / d) * 16, bz + ((bz - az) / d) * 16]);
      // And it stops beside what it wants to hook, not on top of it.
      else way[way.length - 1] = [bx + ((bz - az) / d) * (l.r + 3.2), bz - ((bx - ax) / d) * (l.r + 3.2)];
      tows = towPilot(way, land, on ? 11 : 15);
    }
    if (on) return { feet: tows!(r, on, rope), hook: false };
    const near = Math.sqrt(far(l));
    const feet = tows!(r, null, null);
    if (near < 24) {
      const top = near < 11 ? 4.5 : 8;
      feet.gas = r.speed < top ? Math.max(0, feet.gas) : 0;
      feet.brake = r.speed > top + 2;
    }
    return { feet, hook: near < l.r + 8 };
  };
}
