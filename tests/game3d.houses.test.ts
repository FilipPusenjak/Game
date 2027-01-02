// The buildings of the town, as far as they can be checked without a screen.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeLand } from '../src/game3d/rules/land';
import { middle, type Stands } from '../src/game3d/rules/town';
import type { Dust } from '../src/game3d/scene/dust';
import { clay, Pile } from '../src/game3d/scene/clay';
import { KIND_NAMES, makeBuilding, SLAB, tunnelClay } from '../src/game3d/scene/houses';
import { TownView } from '../src/game3d/scene/townView';
import { YARD_KINDS } from '../src/game3d/scene/yards';
import { BIG_TOWN, townFrom, yardsOf } from '../src/game3d/tryouts/houses';

const meshes = (o: THREE.Object3D) => { const out: THREE.Mesh[] = []; o.traverse(m => { if (m instanceof THREE.Mesh) out.push(m); }); return out; };
const shapesOf = (o: THREE.Object3D) => meshes(o).map(m => m.userData.shape as THREE.BufferGeometry);
const bad = (g: THREE.BufferGeometry) => Object.entries(g.attributes).filter(([, a]) => Array.from(a.array).some(v => !Number.isFinite(v))).map(([n]) => n);
const faces = (o: THREE.Object3D) => shapesOf(o).reduce((a, g) => a + g.index!.count / 3, 0);

const land = makeLand();
// Dust needs a browser to paint its clouds, and nobody would see them here.
const dust = { puff() {} } as unknown as Dust;
const SUN = new THREE.Vector3(0.3, 0.8, 0.5).normalize();
function play(town: TownView, seconds: number, lamps = 1, from = 0) {
  for (let t = 0; t < seconds; t += 1 / 20) town.move(1 / 20, from + t, SUN, lamps);
}

describe('the buildings', () => {
  it('always find room in the pile, also when the last one that came has gone again', () => {
    const shape = (n: number) => new THREE.PlaneGeometry(1, 1, n, 1);
    const names = Object.keys(shape(1).attributes);
    const pile = new Pile(clay, names, 100);
    pile.add(shape(10));
    pile.add(shape(30)).drop();
    expect(() => pile.add(shape(25))).not.toThrow();
    expect(() => pile.add(shape(200))).not.toThrow();
  });
  it('can all be built, from Earth and from Mars, and stay small', () => {
    for (const id of KIND_NAMES) for (const red of [false, true]) for (const n of id === 'home' ? [0, 1, 2, 3, 4] : [7]) {
      const b = makeBuilding(id, n, red);
      for (const g of shapesOf(b)) expect([id, red, n, bad(g)]).toEqual([id, red, n, []]);
      expect([id, red, n, faces(b) < 11500]).toEqual([id, red, n, true]);
      // At most one thing of clay, one of glass and what moves.
      expect(meshes(b).length).toBeLessThanOrEqual(7);
    }
    for (const red of [false, true]) expect(bad(tunnelClay(red))).toEqual([]);
  });
  it('stand on their stones, and nobody has to come out of the door into a wall', () => {
    for (const id of KIND_NAMES) for (const red of [false, true]) {
      const { bodies, door, pools } = makeBuilding(id, 3, red).facts;
      expect([id, bodies.length > 0, pools.length > 0]).toEqual([id, true, true]);
      for (const b of bodies) {
        expect([id, b.x, b.z, b.r, Math.abs(b.x) + b.r < SLAB.half + 0.6 && Math.abs(b.z) + b.r < SLAB.half + 0.6]).toEqual([id, b.x, b.z, b.r, true]);
        expect([id, red, Math.hypot(b.x - door.x, b.z - door.z) > b.r + 0.3]).toEqual([id, red, true]);
      }
    }
  });
  it('has homes that differ from one another', () => {
    for (const red of [false, true]) expect(new Set([0, 1, 2, 3, 4].map(n => faces(makeBuilding('home', n, red)))).size).toBe(5);
  });
});

describe('the town one sees', () => {
  const homes = (list: [string, number, number][]): Stands[] => list.map(([id, i, j], n) => ({ id, i, j, n, red: false }));

  it('unfolds, lights its windows one house after the other, and takes back what was asked', () => {
    const town = new TownView(land, dust);
    const stands = homes([['home', 0, 1], ['home', 1, 1], ['greenhouse', 0, 2]]);
    stands.forEach(s => town.add(s, new THREE.Vector3(30, 5, 40)));
    expect(town.busy).toBe(true);
    play(town, 12, 0);
    expect(town.busy).toBe(false);
    const lit = () => stands.map(s => town.lit(s.n));
    expect(Math.max(...lit())).toBe(0);
    play(town, 4, 1);
    expect(Math.min(...lit())).toBeGreaterThan(0.95);
    town.light(0, 0);
    play(town, 4, 1);
    expect(town.lit(0)).toBeLessThan(0.05);
    expect(town.lit(1)).toBeGreaterThan(0.95);
    town.light(0, null);
    play(town, 4, 1);
    expect(town.lit(0)).toBeGreaterThan(0.95);
  });
  it('gives back the space of a house that is moved again and again', () => {
    const town = new TownView(land, dust);
    const [stays, moves] = homes([['home', 0, 1], ['canteen', 1, 1]]);
    town.add(stays, null);
    expect(() => {
      for (let k = 0; k < 150; k++) {
        const s = { ...moves, i: k % 3 };
        town.add(s, null);
        town.remove(s);
      }
    }).not.toThrow();
  });
  it('has room for the largest town that the squares allow', () => {
    const town = new TownView(land, dust);
    const all: Stands[] = town.free.map((s, n) => ({ ...s, id: KIND_NAMES[n % KIND_NAMES.length], n, red: true }));
    expect(all.length).toBeGreaterThan(40);
    expect(() => { all.forEach(s => town.add(s, null)); play(town, 1); }).not.toThrow();
  });
  it('is drawn in very few goes, however large it is', () => {
    const town = new TownView(land, dust);
    const big = townFrom(BIG_TOWN);
    big.forEach(s => town.add(s, null));
    const yards = yardsOf(big, town.free);
    town.yards(yards, [], true);
    play(town, 4);
    expect(big.length).toBe(32);
    expect(yards.length).toBe(4);
    // What the camera does not see has no layer. So this is what is really drawn.
    const drawn: THREE.Object3D[] = [];
    town.group.traverseVisible(o => { if (o instanceof THREE.Mesh && o.layers.mask) drawn.push(o); });
    expect(drawn.length).toBeLessThan(8);
    // When all has gone, nothing is left over.
    big.forEach(s => town.remove(s));
    town.yards([], [], true);
    play(town, 1);
    drawn.length = 0;
    town.group.traverseVisible(o => { if (o instanceof THREE.Mesh && o.layers.mask) drawn.push(o); });
    expect(drawn.length).toBe(0);
  });
  it('has walls one cannot walk through, and doors one can stand at', () => {
    const town = new TownView(land, dust);
    const stands = homes([['home', 0, 1], ['canteen', 1, 1]]);
    stands.forEach(s => town.add(s, null));
    play(town, 3);
    const walls = town.walls();
    expect(walls.length).toBeGreaterThan(3);
    for (const s of stands) {
      const d = town.door(s.n);
      const m = middle(s);
      expect(Math.hypot(d.x - m.x, d.z - m.z)).toBeLessThan(9);
      for (const w of walls) expect(Math.hypot(w.x - d.x, w.z - d.z)).toBeGreaterThan(w.r);
    }
  });
  it('can be buried in sand, and one stands on the sand', () => {
    const town = new TownView(land, dust);
    const s = homes([['home', 0, 1]])[0];
    town.add(s, null);
    play(town, 3);
    const { x, z } = middle(s);
    const before = town.floor(x + 5.9, z);
    town.sand(s.n, 1, true);
    play(town, 1);
    expect(town.floor(x + 5.9, z)).toBeGreaterThan(before + 0.4);
    town.sand(s.n, 0, true);
    play(town, 1);
    expect(town.floor(x + 5.9, z)).toBeCloseTo(before);
  });
  it('has all five yards, which unfold and fold up again', () => {
    const town = new TownView(land, dust);
    const seen: string[] = [];
    town.onYard = y => seen.push(y.kind);
    const list = YARD_KINDS.map((kind, k) => ({ kind, i: k - 2, j: 2 }));
    town.yards(list, []);
    play(town, 5);
    expect(seen.sort()).toEqual([...YARD_KINDS].sort());
    town.yards([], list);
    play(town, 3);
    expect(town.walls().length).toBe(0);
  });
  it('gets red walls without losing its place', () => {
    const town = new TownView(land, dust);
    const s = homes([['home', 0, 1]])[0];
    town.add(s, null);
    play(town, 3);
    s.red = true;
    town.again(s);
    play(town, 3);
    expect(town.busy).toBe(false);
    expect(town.remove(s)).not.toBeNull();
  });
});
