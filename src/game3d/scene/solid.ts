// What one bumps into and stands on. Every model is looked at from above once, and its shape is remembered as a small
// map of heights. So whoever builds a new house or a new rock gets its walls and its roof for nothing.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { isBeside, middle, type Stands } from '../rules/town';
import type { Wall } from '../rules/walk';
import { makeBuilding, tunnelClay } from './houses';

/** One point of the map is this wide, the same as the points with which the pilot feels. */
const GRID = 0.25;
const NOTHING = -50;
export interface Shape { /** half as many points across as the map has */ n: number; high: Float32Array; /** without masts and wires */ bulk: Float32Array; r: number; most: number }

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
/** Looks at a model from above. The heights are measured from the model's own ground. */
export function shapeOf(o: THREE.Object3D, reach = 9): Shape {
  o.updateWorldMatrix(true, true);
  const back = o.matrixWorld.clone().invert();
  const n = Math.ceil(reach / GRID);
  const high = new Float32Array(n * n * 4).fill(NOTHING);
  const m = new THREE.Matrix4();
  const one = new THREE.Matrix4();
  const mesh = (x: THREE.Mesh) => {
    const p = x.geometry.attributes.position as THREE.BufferAttribute;
    const index = x.geometry.index;
    const many = index ? index.count : p.count;
    for (let copy = 0; copy < (x instanceof THREE.InstancedMesh ? x.count : 1); copy++) {
      m.multiplyMatrices(back, x.matrixWorld);
      if (x instanceof THREE.InstancedMesh) { x.getMatrixAt(copy, one); m.multiply(one); }
      for (let i = 0; i < many; i += 3) {
        const v = (k: number, to: THREE.Vector3) => to.fromBufferAttribute(p, index ? index.getX(i + k) : i + k).applyMatrix4(m);
        fill(high, n, v(0, A), v(1, B), v(2, C));
      }
    }
  };
  const look = (x: THREE.Object3D) => {
    if (!x.visible || x.userData.air) return;
    // Light, fire and glow are nothing that one could stand on.
    if (x instanceof THREE.Mesh && x.material instanceof THREE.MeshStandardMaterial) mesh(x as THREE.Mesh);
    x.children.forEach(look);
  };
  look(o);
  let r = 0;
  let most = 0;
  for (let j = 0; j < n * 2; j++) for (let i = 0; i < n * 2; i++) {
    const h = high[j * n * 2 + i];
    if (h === NOTHING) continue;
    r = Math.max(r, Math.hypot(i + 0.5 - n, j + 0.5 - n) * GRID + GRID);
    most = Math.max(most, h);
  }
  return { n, high, bulk: withoutThin(high, n * 2), r, most };
}
/** Paints one triangle into the map, as if seen from above. The higher one wins. */
function fill(high: Float32Array, n: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  if (Math.max(a.y, b.y, c.y) < 0.05) return;
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  const at = (v: number) => v / GRID + n - 0.5;
  const i0 = Math.max(0, Math.ceil(at(Math.min(a.x, b.x, c.x)) - 0.5));
  const i1 = Math.min(n * 2 - 1, Math.floor(at(Math.max(a.x, b.x, c.x)) + 0.5));
  const j0 = Math.max(0, Math.ceil(at(Math.min(a.z, b.z, c.z)) - 0.5));
  const j1 = Math.min(n * 2 - 1, Math.floor(at(Math.max(a.z, b.z, c.z)) + 0.5));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = (i + 0.5 - n) * GRID;
    const z = (j + 0.5 - n) * GRID;
    // The nearest point of the triangle, so that nothing thin falls between two points of the map.
    let u = Math.abs(d) < 1e-9 ? 0.34 : ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
    let v = Math.abs(d) < 1e-9 ? 0.33 : ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
    if (u < 0 || v < 0 || u + v > 1) {
      u = Math.max(0, u);
      v = Math.max(0, v);
      const s = Math.max(1, u + v);
      u /= s;
      v /= s;
      const w = 1 - u - v;
      if (Math.abs(a.x * u + b.x * v + c.x * w - x) > GRID / 2 || Math.abs(a.z * u + b.z * v + c.z * w - z) > GRID / 2) continue;
    }
    const y = a.y * u + b.y * v + c.y * (1 - u - v);
    const k = j * n * 2 + i;
    if (y > high[k]) high[k] = y;
  }
}
/** Takes away whatever is thinner than about a metre. */
function withoutThin(high: Float32Array, n: number): Float32Array {
  const pass = (from: Float32Array, pick: (a: number, b: number) => number, dx: number, dz: number) => {
    const to = new Float32Array(from.length);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let h = from[j * n + i];
      for (let k = -2; k <= 2; k++) {
        const [a, b] = [i + k * dx, j + k * dz];
        h = pick(h, a < 0 || b < 0 || a >= n || b >= n ? NOTHING : from[b * n + a]);
      }
      to[j * n + i] = h;
    }
    return to;
  };
  return pass(pass(pass(pass(high, Math.min, 1, 0), Math.min, 0, 1), Math.max, 1, 0), Math.max, 0, 1);
}

/** Reads the map softly between its points. */
function read(map: Float32Array, n: number, x: number, z: number): number {
  const u = x / GRID + n - 0.5;
  const v = z / GRID + n - 0.5;
  const i = Math.floor(u);
  const j = Math.floor(v);
  if (i < 0 || j < 0 || i >= n * 2 - 1 || j >= n * 2 - 1) return NOTHING;
  const fx = u - i;
  const fz = v - j;
  const k = j * n * 2 + i;
  const [a, b, c, d] = [map[k], map[k + 1], map[k + n * 2], map[k + n * 2 + 1]];
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}

/** A wall with this shape, standing here and turned like this. The place may move: then give functions instead of numbers. */
export function wallOf(shape: Shape, place: { x: number; z: number; turn?: number }, lift = 0): Wall {
  const local = (map: Float32Array) => (x: number, z: number) => {
    const a = place.turn ?? 0;
    const dx = x - place.x;
    const dz = z - place.z;
    if (!a) return read(map, shape.n, dx, dz) + lift;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    return read(map, shape.n, dx * c - dz * s, dx * s + dz * c) + lift;
  };
  return { get x() { return place.x; }, get z() { return place.z; }, r: shape.r, high: shape.most + lift, top: local(shape.high), bulk: local(shape.bulk) };
}

/** Makes something that stands in the scene solid: put it into world.solids, and take it out again when it goes. */
export const solid = (o: THREE.Object3D, reach = 6): Wall => wallOf(shapeOf(o, reach), { x: o.position.x, z: o.position.z, turn: o.rotation.y });

const shapes = new Map<string, Shape>();
/** buildings that look the same at every hour, once that has been seen */
const still = new Set<string>();
/** A shape that is measured only once, and then used for everything of the same kind. */
export function known(key: string, make: () => THREE.Object3D, reach = 8.5): Shape {
  let s = shapes.get(key);
  if (!s) shapes.set(key, (s = shapeOf(make(), reach)));
  return s;
}
/** Solar panels follow the sun, and so does what one stands on. */
function building(s: Stands, sun: THREE.Vector3): Shape {
  // No two homes have the same roof, and red houses are a little rounder than cream ones.
  const own = `${s.id}${s.red ? 'red' : ''}${s.id === 'home' ? s.n : ''}`;
  const make = () => makeBuilding(s.id, s.n, s.red);
  if (still.has(s.id)) return known(own, make);
  const now = known(shapes.has(own) ? `${own} ${Math.round(sun.x * 6)},${Math.round(sun.z * 6)}` : own, () => {
    const m = make();
    m.userData.sunX = Math.max(-0.6, Math.min(0.6, sun.z * 0.8));
    m.userData.sunZ = Math.max(-0.7, Math.min(0.7, -sun.x * 0.9));
    m.userData.move?.(0, 0);
    return m;
  });
  if (now !== shapes.get(own) && now.high.every((h, i) => Math.abs(h - shapes.get(own)!.high[i]) < 0.02)) still.add(s.id);
  return now;
}
/** All houses of the town, and the tunnels between them. */
export function townWalls(stands: Stands[], land: Land, sun: THREE.Vector3): Wall[] {
  const all = stands.map(s => wallOf(building(s, sun), middle(s)));
  const high = (s: Stands) => { const { x, z } = middle(s); return land.at(x, z); };
  stands.forEach((a, k) => stands.slice(k + 1).forEach(b => {
    if (!isBeside(a, b) || Math.abs(high(a) - high(b)) > 1) return;
    const [p, q] = [middle(a), middle(b)];
    const shape = known('tunnel', () => new THREE.Mesh(tunnelClay(false)), 4);
    all.push(wallOf(shape, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, turn: p.x === q.x ? Math.PI / 2 : 0 }));
  }));
  return all;
}

/** Every big rock, just as it is drawn. Each is looked at only when somebody comes near. */
export function rockWalls(land: Land, ...drawn: THREE.Object3D[]): Wall[] {
  const rocks = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4 }>();
  const key = (x: number, z: number) => `${Math.round(x * 20)},${Math.round(z * 20)}`;
  for (const d of drawn) d.traverse(o => {
    if (!(o instanceof THREE.InstancedMesh)) return;
    for (let i = 0; i < o.count; i++) {
      const m = new THREE.Matrix4();
      o.getMatrixAt(i, m);
      rocks.set(key(m.elements[12], m.elements[14]), { g: o.geometry, m });
    }
  });
  return land.boulders.map(b => {
    const rock = rocks.get(key(b.x, b.z));
    const ground = land.at(b.x, b.z);
    let wall: Wall | null = null;
    const shape = () => {
      if (wall || !rock) return wall;
      const o = new THREE.Group();
      const mesh = new THREE.Mesh(rock.g, new THREE.MeshStandardMaterial());
      mesh.applyMatrix4(rock.m);
      mesh.position.sub(new THREE.Vector3(b.x, ground, b.z));
      o.add(mesh);
      return (wall = wallOf(shapeOf(o, b.r * 1.7), { x: b.x, z: b.z }));
    };
    const round = (x: number, z: number) => b.r * 1.1 * Math.sqrt(Math.max(0, 1 - ((x - b.x) ** 2 + (z - b.z) ** 2) / (b.r * b.r * 1.3))) || -50;
    const top = (x: number, z: number) => shape()?.top!(x, z) ?? round(x, z);
    return { x: b.x, z: b.z, r: b.r * 1.5, high: b.r * 1.7, top, bulk: top };
  });
}
