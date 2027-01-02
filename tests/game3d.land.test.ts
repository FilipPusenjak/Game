// The open country round the town on Mars: what must not change, and that everybody gets everywhere and back.
import { describe, expect, it } from 'vitest';
import { drive, newRover, type Rover } from '../src/game3d/rules/drive';
import { along, FLAGS, GAPS, HALF, LIMIT, makeLand, MIRROR, PLACES, WAYS, type Place } from '../src/game3d/rules/land';
import { clamp } from '../src/game3d/rules/noise';
import old from './game3d.land.heights.json';

const land = makeLand();
const slope = (x: number, z: number) => Math.hypot(land.at(x + 2, z) - land.at(x - 2, z), land.at(x, z + 2) - land.at(x, z - 2)) / 4;
const places = Object.keys(PLACES) as Place[];

/** Looks at the next point of the way, and slows down in bends and where it is narrow. Gives the seconds, or Infinity. */
function go(way: [number, number][], quick = 1): { seconds: number; r: Rover } {
  const [[x, z], [nx, nz]] = way;
  const end = way[way.length - 1];
  let r = newRover(x, z, Math.atan2(nx - x, nz - z), land);
  const step = 1 / 30;
  for (let t = 0; t < 120; t += step) {
    if (Math.hypot(r.x - end[0], r.z - end[1]) < 7) return { seconds: t, r };
    const [ax, az] = along(way, r.x, r.z, 9 + r.speed * 0.4);
    const want = Math.atan2(ax - r.x, az - r.z) - r.turn;
    const off = Math.atan2(Math.sin(want), Math.cos(want));
    const top = 20 * (1 - Math.min(0.75, Math.abs(off)));
    r = drive(r, { gas: r.speed < top ? 1 : 0, turn: clamp(off * 2.6, -1, 1), brake: r.speed > top + 4 }, land, step, 0, t, { quick });
  }
  return { seconds: Infinity, r };
}

describe('the land', () => {
  it('has not changed in the town, at the landing ring and in the canyon', () => {
    let worst = 0;
    for (let i = 0; i < old.length; i += 3) worst = Math.max(worst, Math.abs(land.at(old[i], old[i + 1]) - old[i + 2] / 100));
    expect(old.length / 3).toBeGreaterThan(900);
    expect(worst).toBeLessThan(0.03);
  });

  it('is the same every time', () => {
    const again = makeLand();
    expect(again.heights).toEqual(land.heights);
    expect(again.boulders).toEqual(land.boulders);
  });

  it('has six wide and gentle gaps in the rim of the crater', () => {
    expect(GAPS).toHaveLength(6);
    for (const g of GAPS) for (let out = -45; out <= 60; out += 3) for (let side = -12; side <= 12; side += 3) {
      const x = g.x + Math.sin(g.turn) * out + Math.cos(g.turn) * side;
      const z = g.z + Math.cos(g.turn) * out - Math.sin(g.turn) * side;
      expect(slope(x, z), `gap to ${g.to}, ${out} m out, ${side} m beside`).toBeLessThan(0.28);
      for (const b of land.boulders) expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(b.r);
    }
  });

  it('has a way from the town to every place and back, also with something heavy', () => {
    for (const p of places) {
      const way = WAYS[p];
      const home = [...way].reverse();
      for (const quick of [1, 0.55]) for (const [name, w] of [['out', way], ['home', home]] as const) expect(go(w, quick).seconds, `${p} ${name} ${quick}`).toBeLessThan(110);
    }
  });

  it('ends at mountains that nobody can climb, and every place lies inside', () => {
    const by = 4;
    const n = (HALF * 2) / by;
    const seen = new Uint8Array(n * n);
    const todo = [Math.floor((16 + HALF) / by) * n + Math.floor((58 + HALF) / by)];
    seen[todo[0]] = 1;
    const at = (k: number): [number, number] => [(k % n) * by - HALF, Math.floor(k / n) * by - HALF];
    let furthest = 0;
    while (todo.length) {
      const k = todo.pop()!;
      const [x, z] = at(k);
      furthest = Math.max(furthest, Math.abs(x), Math.abs(z));
      if (Math.abs(x) >= LIMIT || Math.abs(z) >= LIMIT) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const l = Math.hypot(dx, dz);
        const q = k + dz * n + dx;
        if (seen[q]) continue;
        // As the rover does it: 2.2 m ahead it may not be steeper than this, neither at the beginning nor at the end.
        const climbs = (sx: number, sz: number) => (land.at(sx + (dx / l) * 2.2, sz + (dz / l) * 2.2) - land.at(sx, sz)) / 2.2;
        // And where it is as steep as a wall nobody creeps along.
        if (climbs(x, z) > 0.95 || climbs(x + dx * by * 0.5, z + dz * by * 0.5) > 0.95 || slope(x + dx * by, z + dz * by) > 1.5) continue;
        seen[q] = 1;
        todo.push(q);
      }
    }
    expect(furthest).toBeLessThan(LIMIT - 20);
    for (const p of places) expect(seen[Math.floor((PLACES[p].z + HALF) / by) * n + Math.floor((PLACES[p].x + HALF) / by)], p).toBe(1);
  });

  it('has a salt plain as flat as a table, 200 m long and 130 m wide', () => {
    for (let u = -1; u <= 1; u += 0.05) for (let v = -1; v <= 1; v += 0.05) {
      // Round corners, like a tray.
      if (u ** 4 + v ** 4 > 0.96) continue;
      const [x, z] = [MIRROR.x + u * MIRROR.long, MIRROR.z + v * MIRROR.wide];
      expect(land.at(x, z)).toBeCloseTo(MIRROR.y, 4);
      expect(land.soil(x, z).salt).toBeGreaterThan(0.9);
    }
  });

  it('has room at every place, and no rock in the way', () => {
    for (const p of places) for (const b of land.boulders) expect(Math.hypot(b.x - PLACES[p].x, b.z - PLACES[p].z), p).toBeGreaterThan(b.r + 4);
  });

  it('has flags with few words, and nobody drives into them', () => {
    expect(FLAGS.length).toBeGreaterThanOrEqual(8);
    expect(FLAGS.length).toBeLessThanOrEqual(10);
    for (const f of FLAGS) {
      expect(f.says.length, f.says).toBeLessThan(45);
      expect(slope(f.x, f.z), f.says).toBeLessThan(0.6);
      for (const p of places) for (let i = 0; i + 1 < WAYS[p].length; i++) {
        const [ax, az] = WAYS[p][i];
        const [dx, dz] = [WAYS[p][i + 1][0] - ax, WAYS[p][i + 1][1] - az];
        const t = clamp(((f.x - ax) * dx + (f.z - az) * dz) / (dx * dx + dz * dz));
        expect(Math.hypot(f.x - ax - dx * t, f.z - az - dz * t), `${f.says} on the way to ${p}`).toBeGreaterThan(4);
      }
    }
  });
});
