// The pilot on foot: how far one gets, and that nobody ever gets stuck.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeLand, HIGH, CELL } from '../src/game3d/rules/land';
import { luck } from '../src/game3d/rules/noise';
import { allSpots, GOOD_TOWN, isBeside, middle, type Spot } from '../src/game3d/rules/town';
import { findWay, type Floor, heightAt, newWalker, noSteps, STEP, type Steps, TALL, walk, type Walker, type Wall, walkTo } from '../src/game3d/rules/walk';
import { shapeOf, townWalls, wallOf } from '../src/game3d/scene/solid';

const land = makeLand();
const flat: Floor = { at: () => 0, up: () => [0, 1, 0], walls: [] };
const go = (x: Partial<Steps>): Steps => ({ ...noSteps(), ...x });
const play = (w: Walker, f: Floor, seconds: number, how: (w: Walker, t: number) => Steps, dt = 1 / 60, air = {}) => {
  let high = w.y;
  for (let t = 0; t < seconds - 1e-9; t += dt) { w = walk(w, how(w, t), f, dt, air); high = Math.max(high, w.y); }
  return { w, high };
};

/** A house as it really is: a square plate, and round walls with a dome on top of it. */
const house = ({ i, j }: Spot): Wall => {
  const { x, z } = middle({ i, j });
  return {
    x, z, r: 8.1, high: 5.6,
    top: (px, pz) => {
      const d = Math.hypot(px - x, pz - z);
      const plate = Math.abs(px - x) < 5.7 && Math.abs(pz - z) < 5.7 ? 0.41 : -5;
      return d < 4.2 ? 2.25 + 3.3 * Math.sqrt(Math.max(0, 1 - (d / 4.2) ** 2)) : plate;
    },
  };
};
const block = ({ i, j }: Spot): Wall => ({ ...middle({ i, j }), r: 5.6, high: 5 });
const tunnel = (a: Spot, b: Spot): Wall => {
  const [p, q] = [middle(a), middle(b)];
  const [x, z] = [(p.x + q.x) / 2, (p.z + q.z) / 2];
  const along = p.x === q.x;
  return { x, z, r: 2.8, high: 2.25, top: (px, pz) => { const [u, v] = along ? [pz - z, px - x] : [px - x, pz - z]; return Math.abs(u) < 2.5 && Math.abs(v) < 1 ? 1.25 + Math.sqrt(1 - v * v) : -5; } };
};
const townOf = (spots: Spot[], one: (s: Spot) => Wall): Wall[] => [
  ...spots.map(one),
  ...spots.flatMap((a, k) => spots.slice(k + 1).filter(b => isBeside(a, b)).map(b => tunnel(a, b))),
];
const full = allSpots.filter((s, k) => k % 3 !== 1 || Math.abs(s.i) + Math.abs(s.j) > 4);

describe('on foot', () => {
  it('is quick to start and quick to stop', () => {
    const a = play(newWalker(0, 0, 0, flat), flat, 0.25, () => go({ ahead: 1 })).w;
    expect(a.vz).toBeGreaterThan(4.4);
    const b = play(newWalker(0, 0, 0, flat), flat, 2, () => go({ ahead: 1, run: true })).w;
    expect(b.vz).toBeCloseTo(7.5, 1);
    const c = play(b, flat, 0.5, () => go({})).w;
    expect(Math.abs(c.vz)).toBeLessThan(0.01);
    expect(c.z - b.z).toBeLessThan(1.4);
  });

  it('jumps 2.4 m from standing, higher and much farther from a run, and lower with a short press', () => {
    const jump = (run: boolean, hold: number) => {
      let w = newWalker(0, 0, 0, flat);
      if (run) w = play(w, flat, 1, () => go({ ahead: 1, run: true })).w;
      const from = w.z;
      let high = 0;
      for (let t = 0; t < 4; t += 1 / 60) {
        w = walk(w, go({ ahead: run ? 1 : 0, run, jump: t < hold }), flat, 1 / 60);
        high = Math.max(high, w.y);
        if (t > 0.1 && w.ground) return { high, far: w.z - from, t, hit: w.hit };
      }
      throw new Error('never came down');
    };
    const still = jump(false, 1);
    const long = jump(true, 1);
    const tap = jump(false, 0.05);
    expect(still.high).toBeGreaterThan(2.35);
    expect(still.high).toBeLessThan(2.45);
    expect(still.t).toBeGreaterThan(2.1);
    expect(long.high).toBeGreaterThan(2.95);
    expect(long.far).toBeGreaterThan(18);
    expect(long.far).toBeLessThan(25);
    expect(tap.high).toBeGreaterThan(0.6);
    expect(tap.high).toBeLessThan(1.3);
    expect(jump(false, 0.16).high).toBeGreaterThan(tap.high + 0.3);
    expect(jump(false, 0.34).high).toBeCloseTo(still.high, 1);
  });

  it('forgives a press that comes a little too early or a little too late', () => {
    let w = play(newWalker(0, 0, 0, flat), flat, 2.15, (_, t) => go({ jump: t < 0.5 })).w;
    expect(w.ground).toBe(false);
    let again = false;
    for (let i = 0; i < 20; i++) { w = walk(w, go({ jump: i < 3 }), flat, 1 / 60); again ||= w.sprang; }
    expect(again).toBe(true);
    const shelf: Floor = { ...flat, walls: [{ x: 0, z: 0, r: 3, high: 3 }] };
    w = { ...newWalker(20, 20, 0, shelf), x: 0, y: 3, z: 0 };
    while (w.ground) w = walk(w, go({ ahead: 1 }), shelf, 1 / 60);
    for (let i = 0; i < 4; i++) w = walk(w, go({ ahead: 1 }), shelf, 1 / 60);
    expect(walk(w, go({ ahead: 1, jump: true }), shelf, 1 / 60).sprang).toBe(true);
    for (let i = 0; i < 8; i++) w = walk(w, go({ ahead: 1 }), shelf, 1 / 60);
    expect(walk(w, go({ ahead: 1, jump: true }), shelf, 1 / 60).sprang).toBe(false);
  });

  it('flies 8 m high on the breath of the cave', () => {
    const { high } = play(newWalker(0, 0, 0, flat), flat, 6, (_, t) => go({ jump: t < 0.1 }), 1 / 60, { lift: 2.6 });
    expect(high).toBeGreaterThan(7.4);
    expect(high).toBeLessThan(8.6);
    expect(play(newWalker(0, 0, 0, flat), flat, 2, () => go({}), 1 / 60, { lift: 2.6 }).high).toBe(0);
    expect(play(newWalker(0, 0, 0, flat), flat, 2, () => go({}), 1 / 60, { lift: 9 }).high).toBeGreaterThan(5);
  });

  it('moves the same on a slow and on a fast computer', () => {
    const floor: Floor = { ...land, walls: townOf(GOOD_TOWN, house) };
    const how = (_: Walker, t: number): Steps => go({ ahead: 1, right: Math.sin(t * 0.7), run: t % 5 > 2, jump: t % 3 > 2.5, cam: t * 0.4 });
    const all = [1 / 30, 1 / 60, 1 / 120].map(dt => play(newWalker(6, 15, 0, floor), floor, 6, how, dt).w);
    expect(Math.hypot(all[1].x - all[2].x, all[1].y - all[2].y, all[1].z - all[2].z)).toBeLessThan(0.25);
    const jump = [1 / 60, 1 / 120].map(dt => play(newWalker(0, 0, 0, flat), flat, 1.5, (_, t) => go({ ahead: 1, run: true, jump: t > 0.499 }), dt).w);
    expect(Math.hypot(jump[0].y - jump[1].y, jump[0].z - jump[1].z)).toBeLessThan(0.08);
  });
});

describe('walls, roofs and rocks', () => {
  it('cannot be walked through, whatever one does', () => {
    for (const one of [house, block]) {
      const walls = townOf(full, one);
      const floor: Floor = { ...land, walls };
      const roll = luck(5);
      for (let who = 0; who < 14; who++) {
        let w = newWalker((roll() - 0.5) * 90, (roll() - 0.5) * 90, 0, floor);
        let s = noSteps();
        for (let k = 0; k < 2400; k++) {
          if (k % 40 === 0) s = { ahead: roll() * 2 - 1, right: roll() * 2 - 1, run: roll() < 0.6, jump: roll() < 0.4, cam: roll() * 6.28 };
          const was = w;
          w = walk(w, s, floor, 1 / 60);
          expect(Number.isFinite(w.x + w.y + w.z + w.vx + w.vy + w.vz)).toBe(true);
          expect(w.y).toBeGreaterThanOrEqual(land.at(w.x, w.z) - 1e-4);
          // Never in a wall, and never somewhere else at once.
          expect(heightAt(floor, w.x, w.z)).toBeLessThanOrEqual(w.y + STEP + 1e-3);
          expect(Math.hypot(w.x - was.x, w.z - was.z)).toBeLessThan(0.75);
        }
      }
    }
  });

  it('let one stand on them, and a tunnel can be jumped over', () => {
    const floor: Floor = { ...flat, walls: [block({ i: 0, j: 0 }), tunnel({ i: 1, j: 0 }, { i: 2, j: 0 })] };
    let w: Walker = { ...newWalker(0, 20, 0, floor), x: 0, z: 0, y: 12, ground: false };
    w = play(w, floor, 4, () => go({})).w;
    expect(w.y).toBeCloseTo(5, 2);
    w = newWalker(21, 4, Math.PI, floor);
    w = play(w, floor, 1.5, () => go({ ahead: -1 })).w;
    expect(w.z).toBeGreaterThan(1.3);
    w = play(w, floor, 4, (_, t) => go({ ahead: -1, jump: t < 1 })).w;
    expect(w.z).toBeLessThan(-3);
  });

  it('let one climb a house by way of a tunnel, and leap from roof to roof', () => {
    const floor: Floor = { ...flat, walls: townOf([{ i: 0, j: 0 }, { i: 1, j: 0 }], house) };
    // Up on the tunnel, and from there on the dome.
    let w: Walker = { ...newWalker(0, 20, 0, floor), x: 7, z: 0, y: 2.3 };
    w = play(w, floor, 3, (v, t) => go({ right: v.x > 1.5 ? 0.8 : 0, jump: t < 0.5 })).w;
    expect(w.y).toBeGreaterThan(4.5);
    w = play(w, floor, 4, v => go({ right: v.x < 8 ? -1 : v.vx > 0.5 ? 1 : 0, run: true, jump: v.x > 1.8 && v.x < 6 })).w;
    expect(w.y).toBeGreaterThan(4.5);
    expect(w.x).toBeGreaterThan(10);
  });

  it('have a ceiling that stops a jump', () => {
    const cave: Floor = { ...flat, roof: (x) => (x > 5 ? 2 : 4) };
    const a = play(newWalker(0, 0, 0, cave), cave, 1.5, () => go({ jump: true }));
    expect(a.high).toBeLessThanOrEqual(4 - TALL + 1e-6);
    const b = play(newWalker(0, 0, 0, cave), cave, 4, () => go({ right: -1, run: true }));
    expect(b.w.x).toBeLessThan(5.01);
    expect(b.w.x).toBeGreaterThan(4);
  });

  it('never keep anybody: there is always a way out from between the houses', () => {
    for (const one of [house, block]) {
      const floor: Floor = { ...land, walls: townOf(full, one) };
      for (const s of allSpots) {
        const { x, z } = middle(s);
        for (const [a, b] of [[0, 0], [CELL / 2, CELL / 2], [CELL / 2, 2.2]]) {
          let w = newWalker(x + a, z + b, 0, floor);
          const out = { x: 78, z: 8 };
          const steps = walkTo(out, floor);
          let t = 0;
          for (; t < 60 && Math.hypot(w.x - out.x, w.z - out.z) > 1.5; t += 1 / 60) w = walk(w, steps(w), floor, 1 / 60);
          expect(t, `${s.i} ${s.j} ${a} ${b}`).toBeLessThan(40);
        }
      }
    }
  }, 300000);
});

describe('the land', () => {
  it('lets one walk up to the high ground and out of the canyon, but not up a cliff', () => {
    const floor: Floor = { ...land, walls: [] };
    const up = play(newWalker(HIGH.x0 - 12, -35, 0, floor), floor, 6, () => go({ right: -1 })).w;
    expect(up.y).toBeGreaterThan(4.5);
    const cliff: Floor = { at: x => Math.max(0, x - 5) * 2.2, up: x => (x > 5 ? [-0.91, 0.414, 0] : [0, 1, 0]), walls: [] };
    const c = play(newWalker(0, 0, 0, cliff), cliff, 8, (_, t) => go({ right: -1, run: true, jump: t % 1 > 0.5 }));
    expect(c.high).toBeLessThan(8);
    expect(play(c.w, cliff, 6, () => go({})).w.y).toBeLessThan(0.1);
  });

  it('can be crossed by somebody who finds the way alone', () => {
    const floor: Floor = { ...land, walls: townOf(GOOD_TOWN, house) };
    for (const [from, to] of [[[-92, 52], [12, 8]], [[12, 8], [-28, -8]], [[0, 30], [44, -44]], [[30, 20], [-20, -45]]]) {
      let w = newWalker(from[0], from[1], 0, floor);
      const steps = walkTo({ x: to[0], z: to[1] }, floor);
      let t = 0;
      for (; t < 60 && Math.hypot(w.x - to[0], w.z - to[1]) > 1.6; t += 1 / 60) w = walk(w, steps(w), floor, 1 / 60);
      expect(t, `${from} ${to}`).toBeLessThan(40);
    }
    expect(findWay(floor, { x: -92, z: 52 }, { x: 12, z: 8 }).length).toBeLessThan(8);
  });

  it('meets everything in the shape in which it is drawn', () => {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial();
    const table = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 2), wood);
    table.position.y = 1;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6), wood);
    mast.position.set(1, 3, 0);
    const light = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9), new THREE.MeshBasicMaterial());
    g.add(table, mast, light);
    g.position.set(50, 7, 50);
    const shape = shapeOf(g, 5);
    const wall = wallOf(shape, { x: 10, z: 20, turn: Math.PI / 2 });
    // It is turned, so the long side lies along z now. The light is nothing to stand on.
    expect(wall.top!(10, 21.6)).toBeCloseTo(2, 2);
    expect(wall.top!(11.6, 20)).toBeLessThan(0);
    // A thin mast is in the way of the feet, but not of the camera.
    expect(wall.top!(10, 19)).toBeGreaterThan(4);
    expect(wall.bulk!(10, 19)).toBeLessThan(2.1);
  });

  it('can climb every house of the real town and comes down again', () => {
    // The cells of the solar panels are painted on a canvas, which only a browser has.
    const town = GOOD_TOWN.filter(s => s.id !== 'solarField');
    const walls = townWalls(town, land, new THREE.Vector3(0.5, 0.6, 0.4));
    const floor: Floor = { ...land, walls };
    expect(walls.length).toBeGreaterThan(town.length);
    for (const s of town) {
      const { x, z } = middle(s);
      const top = heightAt(floor, x, z);
      let w: Walker = { ...newWalker(x, z, 0, floor), x, z, y: top };
      w = play(w, floor, 2, () => go({})).w;
      expect(w.ground, s.id).toBe(true);
      w = play(w, floor, 9, (_, t) => go({ ahead: 1, cam: s.n, run: true, jump: t % 1 > 0.6 })).w;
      expect(Math.hypot(w.x - x, w.z - z), s.id).toBeGreaterThan(9);
      expect(w.y, s.id).toBeGreaterThan(land.at(w.x, w.z) - 0.3);
    }
  });
});
