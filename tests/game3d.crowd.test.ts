import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import looks from '../src/game3d/data/looks.json';
import { FALL, landing, moveHen, newHen, startle, type Yard } from '../src/game3d/rules/hens';
import { makeLand } from '../src/game3d/rules/land';
import { luck } from '../src/game3d/rules/noise';
import { blocks, clear, findPath, inside } from '../src/game3d/rules/paths';
import { middle, type Stands } from '../src/game3d/rules/town';
import { Crowd } from '../src/game3d/scene/crowd';
import { Somebody, type Holds } from '../src/game3d/scene/people';
import { POSES, standing } from '../src/game3d/scene/poses';

const TOWN: Stands[] = ([['iceWorks', -2, -1], ['greenhouse', -1, -1], ['home', 0, 0], ['home', -1, 1], ['home', 1, 0], ['home', 1, 2], ['solarField', 2, -2], ['radioMast', 1, -2], ['greenhouse', 2, 1], ['home', 3, 1], ['home', 2, 2], ['home', -2, 1]] as [string, number, number][]).map(([id, i, j], n) => ({ id, i, j, n }));
const NEW = ['amir', 'salma', 'nadia', 'sami', 'ilse', 'bo', 'femi', 'kai', 'maja', 'sten', 'pip', 'lotte', 'mo', 'dina', 'paco', 'wes', 'clem', 'yara', 'otis', 'wren', 'grace', 'marek', 'lupe', 'tess', 'walter', 'irma', 'hugo', 'bea'];
const CREW = ['rosa', 'uma', 'ben', 'ada', 'tom', 'noor', 'jun', 'olga'];

describe('the way on foot', () => {
  const all = blocks(TOWN);
  it('goes round every building and always arrives', () => {
    const roll = luck(3);
    for (let n = 0; n < 200; n++) {
      const [a, b] = [0, 1].map(() => ({ x: (roll() - 0.5) * (n % 2 ? 120 : 300), z: (roll() - 0.5) * (n % 2 ? 120 : 300) }));
      if (all.some(k => inside(a, k) || inside(b, k))) continue;
      const way = findPath(a, b, TOWN);
      expect(way[way.length - 1]).toEqual(b);
      let at = a;
      for (const p of way) { expect(clear(at, p, all), `${JSON.stringify(at)} to ${JSON.stringify(p)}`).toBe(true); at = p; }
      expect(way.length).toBeLessThan(12);
    }
  });
  it('comes out of a building first, and goes in at the end', () => {
    const [a, b] = [middle(TOWN[2]), middle(TOWN[6])];
    const way = findPath(a, b, TOWN);
    expect(way.length).toBeGreaterThan(2);
    expect(way[way.length - 1]).toEqual(b);
    for (const p of way.slice(0, -1)) expect(all.some(k => inside(p, k))).toBe(false);
  });
});

describe('the looks', () => {
  it('has one for everybody who will live here', () => {
    for (const id of [...CREW, ...NEW, 'vane', 'pilot']) expect(looks, id).toHaveProperty(id);
  });
});

describe('the body', () => {
  it('has a place for every joint in every pose, with everything in the hands', () => {
    for (const id of ['rosa', 'pip', 'vane', 'percival', 'biscuit']) for (const pose of Object.keys(POSES)) for (const holds of [null, 'orange', 'broom', 'box', 'violin', 'accordion'] as Holds[]) {
      const s = new Somebody(id);
      s.put(0, 0);
      s.holds = holds;
      s.do(pose);
      for (let i = 0; i < 8; i++) { s.move(0.13, i * 0.37, { at: () => 0 }); s.shape(); }
      for (const b of s.doll.bones) for (const v of b.elements) expect(Number.isFinite(v), `${id} ${pose} ${holds}`).toBe(true);
    }
  });
  it('knows all poses and things that were agreed', () => {
    for (const p of ['', 'wave', 'cheer', 'work', 'look', 'sit', 'kneel', 'sweep', 'carry', 'bow', 'sad', 'dance', 'play', 'sleep', 'shiver', 'point']) { expect(POSES).toHaveProperty(p); POSES[p](standing(), 1, { on: 1, own: 0.5, seat: 0.5 }); }
  });
});

describe('the crowd', () => {
  it('lives for some minutes without walking through a house', () => {
    const people = new Map<string, Somebody>();
    const crowd = new Crowd(people, new THREE.PerspectiveCamera());
    const all = blocks(TOWN);
    const scene = new THREE.Scene();
    scene.add(crowd.group);
    [...CREW, ...NEW].forEach((id, i) => { const s = new Somebody(id); s.put(Math.cos(i) * (30 + i), Math.sin(i) * (30 + i)); people.set(id, s); scene.add(s.model); });
    const land = makeLand();
    let [bad, talks, works, runs] = [0, 0, 0, 0];
    const was = new Map([...people].map(([id, s]) => [id, s.x]));
    for (let t = 0; t < 150; t += 1 / 30) {
      crowd.move(1 / 30, t, { land, town: TOWN, rounds: [], movers: [], spots: [], lamps: 0 });
      for (const s of people.values()) {
        // The first moments are for those who begin inside of a house.
        if (t > 12 && all.some(k => inside(s, { x0: k.x0 + 0.9, x1: k.x1 - 0.9, z0: k.z0 + 0.9, z1: k.z1 - 0.9 }))) bad++;
        if (s.talks > 0) talks++;
        if (s.pose === 'work') works++;
        if (s.look.child && s.hurry) runs++;
      }
    }
    // Now and then a shoulder touches a wall when many pass at once.
    expect(bad / (150 * 30 * people.size)).toBeLessThan(0.001);
    expect(talks).toBeGreaterThan(3000);
    expect(works).toBeGreaterThan(3000);
    expect(runs).toBeGreaterThan(3000);
    for (const [id, s] of people) expect(Math.abs(s.x - was.get(id)!), id).toBeGreaterThan(0.01);
    scene.updateMatrixWorld();
  });
  it('steps aside for the rover', () => {
    const s = new Somebody('ben');
    s.put(0.4, 0);
    s.free = false;
    let near = 99;
    for (let t = 0; t < 4; t += 1 / 60) {
      const z = -20 + t * 10;
      s.move(1 / 60, t, { at: () => 0 }, [], [{ x: 0, z, vx: 0, vz: 10, r: 2 }]);
      near = Math.min(near, Math.hypot(s.model.position.x, s.model.position.z - z));
    }
    expect(near).toBeGreaterThan(1.7);
  });
});

describe('hens', () => {
  const yard: Yard = { x: 5, z: -3, r: 8, at: () => 2 };
  it('stay in their yard and always come down again', () => {
    const roll = luck(9);
    const hens = Array.from({ length: 12 }, () => newHen(5, -3, yard, roll));
    let [flew, high] = [0, 0];
    for (let t = 0; t < 120; t += 1 / 30) for (const h of hens) {
      moveHen(h, 1 / 30, yard, [{ x: 5 + Math.sin(t) * 4, z: -3, speed: 4 }], roll);
      expect(Math.hypot(h.x - 5, h.z + 3)).toBeLessThan(8.2);
      expect(h.y).toBeGreaterThanOrEqual(2);
      if (h.what === 'flies') { flew++; high = Math.max(high, h.y - 2); }
    }
    expect(flew).toBeGreaterThan(500);
    expect(high).toBeGreaterThan(2);
    expect(high).toBeLessThan(7);
  });
  it('fly for some seconds, and one can tell where they land', () => {
    const roll = luck(2);
    const h = newHen(5, -3, yard, roll);
    startle(h, 5, -4, 1, yard, roll);
    const l = landing(h, 2);
    expect(l.seconds).toBeGreaterThan(2.5);
    expect(l.seconds).toBeLessThan(7);
    while (h.what === 'flies') moveHen(h, 1 / 30, { ...yard, r: 99 }, [], roll);
    expect(Math.hypot(h.x - l.x, h.z - l.z)).toBeLessThan(0.3);
    expect(FALL).toBeLessThan(9.8);
  });
});
