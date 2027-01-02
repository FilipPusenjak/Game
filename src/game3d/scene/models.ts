// Everything that stands, drives or walks, built out of simple round shapes like a wooden toy.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { luck } from '../rules/noise';

export const COLOURS = { cream: '#fbf0e2', white: '#ffffff', orange: '#e4572e', amber: '#ffb52e', teal: '#1f8a9c', dark: '#3a2b38', steel: '#a9a5a8', stone: '#d9bfa8', violet: '#7b3fc4', gold: '#ffc54a', green: '#4f9a3f', glass: '#bfe6f2' };

const paints = new Map<string, THREE.MeshStandardMaterial>();
export function paint(color: string, { rough = 0.62, metal = 0, glow = 0 } = {}): THREE.MeshStandardMaterial {
  const key = `${color}${rough}${metal}${glow}`;
  let m = paints.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : '#000', emissiveIntensity: glow });
    paints.set(key, m);
  }
  return m;
}
/** Windows and lamps that light up in the evening. */
export const windowPaint = new THREE.MeshStandardMaterial({ color: '#6d8ea3', roughness: 0.18, metalness: 0.2, emissive: '#ffb45e', emissiveIntensity: 0 });
export const growPaint = new THREE.MeshStandardMaterial({ color: '#f7e9ff', emissive: '#ff6fb8', emissiveIntensity: 0.1 });
export const glassPaint = new THREE.MeshStandardMaterial({ color: '#d5f2f7', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
export const visorPaint = new THREE.MeshStandardMaterial({ color: '#2b2130', roughness: 0.12, metalness: 0.6, emissive: '#ffb45e', emissiveIntensity: 0.06 });
export function lampsAt(x: number) {
  windowPaint.emissiveIntensity = x * 2.6;
  growPaint.emissiveIntensity = 0.1 + x * 1.9;
}

type At = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number]; shadow?: boolean };
export function put(into: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, a: At = {}): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(a.x ?? 0, a.y ?? 0, a.z ?? 0);
  mesh.rotation.set(a.rx ?? 0, a.ry ?? 0, a.rz ?? 0);
  if (a.s !== undefined) Array.isArray(a.s) ? mesh.scale.set(...a.s) : mesh.scale.setScalar(a.s);
  mesh.castShadow = a.shadow !== false && !m.transparent;
  mesh.receiveShadow = true;
  into.add(mesh);
  return mesh;
}
const box = (w: number, h: number, d: number, r = 0.18) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const can = (a: number, b: number, h: number, n = 28) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r: number, n = 24) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const dome = (r: number, n = 32) => new THREE.SphereGeometry(r, n, 14, 0, Math.PI * 2, 0, Math.PI / 2);
const ring = (r: number, t: number, n = 36) => new THREE.TorusGeometry(r, t, 10, n);
const pill = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 16);

/** A building with its moving parts. */
export interface Model extends THREE.Group { userData: { move?: (time: number, dt: number) => void; hatch?: THREE.Object3D; [k: string]: unknown } }
const group = () => new THREE.Group() as Model;

function floor(g: THREE.Group, w = 11.4, d = 11.4) {
  put(g, box(w, 0.5, d, 0.22), paint(COLOURS.stone, { rough: 0.9 }), { y: 0.16 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(g, can(0.16, 0.16, 0.5, 10), paint(COLOURS.amber, { glow: 0.25 }), { x: (x * (w - 1)) / 2, z: (z * (d - 1)) / 2, y: 0.55 });
}

function home(seed: number): Model {
  const g = group();
  floor(g);
  const trim = paint([COLOURS.orange, COLOURS.teal, COLOURS.amber][seed % 3]);
  const cream = paint(COLOURS.cream);
  put(g, can(4.05, 4.25, 1.9, 40), cream, { x: -0.7, y: 1.3, z: -0.5 });
  put(g, dome(4.05, 40), cream, { x: -0.7, y: 2.25, z: -0.5, s: [1, 0.82, 1] });
  put(g, ring(4.1, 0.24, 48), trim, { x: -0.7, y: 2.25, z: -0.5, rx: Math.PI / 2 });
  put(g, ring(1.15, 0.2), trim, { x: -0.7, y: 5.45, z: -0.5, rx: Math.PI / 2 });
  put(g, dome(1.1, 20), windowPaint, { x: -0.7, y: 5.4, z: -0.5, s: [1, 0.6, 1] });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    if (Math.abs(a - 0.35 - 0.7) < 0.3) continue;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    const w = put(g, can(0.62, 0.62, 0.3, 20), windowPaint, { x: -0.7 + sx * 4.12, y: 1.5, z: -0.5 + sz * 4.12 });
    w.lookAt(w.position.x + sx, 1.5, w.position.z + sz);
    w.rotateX(Math.PI / 2);
    const f = put(g, ring(0.66, 0.13, 20), trim, { x: -0.7 + sx * 4.22, y: 1.5, z: -0.5 + sz * 4.22 });
    f.lookAt(f.position.x + sx, 1.5, f.position.z + sz);
  }
  // The porch, with a door towards the middle of the town.
  const porch = new THREE.Group();
  porch.position.set(3.1, 0.35, 3.1);
  porch.rotation.y = Math.PI / 4;
  put(porch, can(1.45, 1.45, 3, 28), cream, { y: 1.25, z: -0.4, rx: Math.PI / 2 });
  put(porch, ring(1.42, 0.2), trim, { y: 1.25, z: 1.1 });
  put(porch, can(1.25, 1.25, 0.16, 24), paint(COLOURS.dark), { y: 1.25, z: 1.1, rx: Math.PI / 2 });
  put(porch, can(0.5, 0.5, 0.2, 18), windowPaint, { y: 1.5, z: 1.14, rx: Math.PI / 2 });
  g.add(porch);
  put(g, can(0.07, 0.07, 2.6, 8), paint(COLOURS.steel, { metal: 0.6 }), { x: -2.7, y: 6, z: -2 });
  put(g, ball(0.2, 12), paint(COLOURS.orange, { glow: 0.9 }), { x: -2.7, y: 7.3, z: -2 });
  put(g, box(1.7, 1, 1.1), paint(COLOURS.steel, { metal: 0.3 }), { x: 4, y: 0.9, z: -3.7 });
  return g;
}

function iceWorks(): Model {
  const g = group();
  floor(g);
  const steel = paint(COLOURS.steel, { metal: 0.55, rough: 0.35 });
  const blue = paint('#8fd0e2', { rough: 0.35 });
  for (const [x, z, h] of [[-3.2, -3, 4.2], [-3.2, 1.2, 3.4]] as const) {
    put(g, can(1.75, 1.75, h, 32), blue, { x, z, y: 0.5 + h / 2 });
    put(g, dome(1.75, 28), paint(COLOURS.cream), { x, z, y: 0.5 + h, s: [1, 0.5, 1] });
    put(g, ring(1.78, 0.13, 32), paint(COLOURS.cream), { x, z, y: 0.5 + h * 0.5, rx: Math.PI / 2 });
    put(g, ball(0.25, 10), paint(COLOURS.orange, { glow: 0.4 }), { x, z, y: 1.5 + h });
  }
  // The drill, in a small tower.
  const tower = new THREE.Group();
  tower.position.set(2.2, 0.4, -1);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = put(tower, can(0.15, 0.2, 8.4, 10), paint(COLOURS.orange), { x: x * 1.2, z: z * 1.2, y: 4.1 });
    leg.rotation.set(-z * 0.09, 0, x * 0.09);
  }
  for (const y of [2, 4.2, 6.2]) put(tower, ring(1.52 - y * 0.08, 0.11, 4), paint(COLOURS.orange), { y, rx: Math.PI / 2, ry: 0, rz: Math.PI / 4 });
  put(tower, box(1.9, 0.7, 1.9), paint(COLOURS.cream), { y: 8.4 });
  const bit = new THREE.Group();
  put(bit, can(0.24, 0.24, 6, 12), steel, { y: 0 });
  for (let i = 0; i < 7; i++) put(bit, ring(0.42, 0.09, 14), steel, { y: -2.8 + i * 0.5, rx: Math.PI / 2 + 0.25 });
  put(bit, box(1, 1, 1), paint(COLOURS.amber), { y: 2.9 });
  bit.position.y = 4;
  tower.add(bit);
  g.add(tower);
  put(g, can(1.3, 1.5, 0.7, 24), paint(COLOURS.dark), { x: 2.2, y: 0.6, z: -1 });
  put(g, box(3.6, 1.8, 2.3, 0.4), paint(COLOURS.cream), { x: 2.3, y: 1.2, z: 3.4 });
  put(g, box(1.2, 0.7, 0.1), windowPaint, { x: 1.6, y: 1.4, z: 4.56 });
  put(g, box(0.8, 1.2, 0.1), paint(COLOURS.teal), { x: 3.2, y: 1, z: 4.56 });
  for (const z of [-3, 1.2]) put(g, can(0.24, 0.24, 4.2, 12), steel, { x: -0.6, y: 1.4, z, rz: Math.PI / 2 });
  g.userData.move = t => {
    bit.position.y = 3.6 + Math.abs(Math.sin(t * 1.9)) * 1.9;
    bit.rotation.y = t * 7;
  };
  g.userData.moving = [bit];
  g.userData.puff = new THREE.Vector3(-3.2, 5.6, -3);
  return g;
}

const leafPaints = ['#4f9a3f', '#6fb04a', '#3f8a46', '#8cbf4f'].map(c => paint(c, { rough: 0.8 }));
function greenhouse(seed: number): Model {
  const g = group();
  floor(g);
  const cream = paint(COLOURS.cream);
  const long = 9.8;
  put(g, box(8.6, 1, long + 0.3, 0.2), cream, { y: 0.8 });
  const shell = new THREE.CylinderGeometry(4, 4, long, 40, 1, true, -Math.PI / 2, Math.PI);
  const glass = put(g, shell, glassPaint, { y: 1.2, rx: -Math.PI / 2, ry: 0 });
  glass.renderOrder = 3;
  for (let i = 0; i <= 5; i++) put(g, new THREE.TorusGeometry(4.02, 0.11, 8, 30, Math.PI), cream, { y: 1.2, z: -long / 2 + (i * long) / 5 });
  put(g, can(0.11, 0.11, long, 8), cream, { y: 5.2, rx: Math.PI / 2 });
  for (const s of [-1, 1]) put(g, can(0.09, 0.09, long, 8), cream, { x: s * 2.85, y: 4.03, rx: Math.PI / 2 });
  for (const z of [-long / 2, long / 2]) {
    const end = put(g, new THREE.CircleGeometry(4, 32, 0, Math.PI), glassPaint, { y: 1.2, z });
    end.renderOrder = 3;
  }
  put(g, box(1.9, 2.7, 0.5, 0.3), paint(COLOURS.green), { y: 1.8, z: long / 2 + 0.1 });
  put(g, can(0.42, 0.42, 0.14, 16), windowPaint, { y: 2.2, z: long / 2 + 0.4, rx: Math.PI / 2 });
  // Rows of plants, each of them a little different.
  const roll = luck(seed * 31 + 5);
  const leaves = new THREE.IcosahedronGeometry(0.52, 1);
  for (let row = 0; row < 3; row++) {
    put(g, box(1.7, 0.5, long - 1, 0.15), paint('#6b3a28', { rough: 1 }), { x: -2.35 + row * 2.35, y: 1.4 });
    for (let i = 0; i < 9; i++) {
      const s = 0.75 + roll() * 0.55;
      const x = -2.35 + row * 2.35 + (roll() - 0.5) * 0.4;
      const z = -long / 2 + 1 + i * 0.98;
      put(g, leaves, leafPaints[(row + Math.floor(roll() * 2)) % 4], { x, y: 1.75 + s * 0.35, z, s: [s, s * (row === 1 ? 1.5 : 1), s], ry: roll() * 6 });
      if (row !== 1 && roll() < 0.55) put(g, ball(0.17, 10), paint(row ? COLOURS.orange : COLOURS.amber), { x: x + 0.4, y: 2 + s * 0.45, z: z + 0.25 });
    }
  }
  for (const x of [-1.2, 1.2]) put(g, box(0.28, 0.16, long - 1.4, 0.06), growPaint, { x, y: 4.1 });
  return g;
}

function solarField(): Model {
  const g = group();
  floor(g);
  const cell = panelPaint();
  const tilts: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = -2.75 + i * 5.5;
    const z = -2.7 + j * 5.4;
    put(g, can(0.2, 0.3, 2.3, 12), paint(COLOURS.steel, { metal: 0.5 }), { x, z, y: 1.4 });
    const tilt = new THREE.Group();
    tilt.position.set(x, 2.7, z);
    put(tilt, box(4.9, 0.18, 4.2, 0.08), paint(COLOURS.cream), {});
    put(tilt, box(4.6, 0.1, 3.9, 0.04), cell, { y: 0.1 });
    g.add(tilt);
    tilts.push(tilt);
  }
  g.userData.moving = tilts;
  put(g, box(1.4, 1.5, 1.4), paint(COLOURS.amber), { y: 1 });
  g.userData.move = () => {
    for (const t of tilts) t.rotation.set(g.userData.sunX as number ?? 0.4, 0, g.userData.sunZ as number ?? 0);
  };
  return g;
}
let cells: THREE.MeshStandardMaterial | null = null;
function panelPaint(): THREE.MeshStandardMaterial {
  if (cells) return cells;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#16305c';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    x.fillStyle = (i + j) % 2 ? '#1f4583' : '#1b3c74';
    x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cells = new THREE.MeshStandardMaterial({ map: t, roughness: 0.16, metalness: 0.35 });
  return cells;
}

function radioMast(): Model {
  const g = group();
  floor(g, 9.4, 9.4);
  const orange = paint(COLOURS.orange);
  const cream = paint(COLOURS.cream);
  put(g, box(4.4, 2.2, 3.6, 0.5), cream, { x: -1.4, y: 1.4, z: -1.6 });
  put(g, box(1.5, 0.8, 0.12), windowPaint, { x: -2, y: 1.7, z: 0.24 });
  // A tower of four slim legs that lean together, with rings that hold them.
  const wide = (y: number) => 1.25 - y * 0.066;
  for (let i = 0; i < 7; i++) {
    const [y0, y1] = [0.4 + i * 2.1, 2.5 + i * 2.1];
    const m = i % 2 ? cream : orange;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const [a, b] = [new THREE.Vector3(2 + sx * wide(y0), y0, 1.6 + sz * wide(y0)), new THREE.Vector3(2 + sx * wide(y1), y1, 1.6 + sz * wide(y1))];
      const leg = put(g, can(0.1, 0.1, a.distanceTo(b) + 0.05, 8), m);
      leg.position.copy(a).add(b).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      const c = new THREE.Vector3(2 + (sx === sz ? -sx : sx) * wide(y1), y1, 1.6 + (sx === sz ? sz : -sz) * wide(y1));
      const cross = put(g, can(0.05, 0.05, a.distanceTo(c), 6), m);
      cross.position.copy(a).add(c).multiplyScalar(0.5);
      cross.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
    }
  }
  put(g, can(0.1, 0.1, 4, 8), cream, { x: 2, z: 1.6, y: 16.6 });
  const lamp = put(g, ball(0.32, 14), new THREE.MeshStandardMaterial({ color: '#ff4a2e', emissive: '#ff3a1e', emissiveIntensity: 1 }), { x: 2, z: 1.6, y: 18.7 });
  const dish = new THREE.Group();
  dish.position.set(-1.4, 2.6, -1.6);
  put(dish, can(0.2, 0.3, 1.4, 12), paint(COLOURS.steel, { metal: 0.5 }), { y: 0.5 });
  const plate = new THREE.Group();
  plate.position.y = 1.9;
  plate.rotation.x = -0.75;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(2.5, 30, 10, 0, Math.PI * 2, 0, 0.85), new THREE.MeshStandardMaterial({ color: COLOURS.cream, side: THREE.DoubleSide, roughness: 0.5 }));
  bowl.rotation.x = Math.PI;
  bowl.position.y = 2.5;
  bowl.castShadow = true;
  plate.add(bowl);
  put(plate, can(0.06, 0.06, 2, 8), orange, { y: 1 });
  put(plate, ball(0.2, 10), orange, { y: 2 });
  dish.add(plate);
  g.add(dish);
  g.userData.moving = [dish, lamp];
  g.userData.move = t => {
    dish.rotation.y = Math.sin(t * 0.23) * 1.2;
    (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.sin(t * 2.6) > 0.2 ? 4 : 0.3;
  };
  return g;
}

export function makeBuilding(id: string, seed = 0): Model {
  const kinds: Record<string, () => Model> = { home: () => home(seed), iceWorks, greenhouse: () => greenhouse(seed), solarField, radioMast };
  const g = (kinds[id] ?? kinds.home)();
  glue(g, (g.userData.moving as THREE.Object3D[]) ?? []);
  return g;
}

/** A tunnel between two buildings that stand side by side. */
export function makeTunnel(): THREE.Group {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(1, 1, 5, 24), paint(COLOURS.cream), { y: 1.25, rz: Math.PI / 2 });
  for (const x of [-1.5, 0, 1.5]) put(g, ring(1.03, 0.12, 24), paint(COLOURS.stone), { x, y: 1.25, ry: Math.PI / 2 });
  return g;
}

export function makeCrate(color: string): THREE.Group {
  const g = new THREE.Group();
  put(g, box(3, 3, 3, 0.3), paint(COLOURS.cream), { y: 1.5 });
  for (const s of [-1, 1]) {
    put(g, box(0.45, 3.1, 3.1, 0.15), paint(color), { x: s * 0.95, y: 1.5 });
  }
  put(g, box(1, 1, 3.14, 0.1), paint(color), { y: 1.6 });
  return g;
}

/** Four small propellers that carry a crate. */
export function makeDrone(): Model {
  const g = group();
  put(g, box(2, 0.5, 2, 0.24), paint(COLOURS.dark), {});
  put(g, ball(0.3, 14), paint(COLOURS.amber, { glow: 1.4 }), { y: -0.1, z: 1.05 });
  const blades: THREE.Mesh[] = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    put(g, can(0.1, 0.1, 2.1, 8), paint(COLOURS.steel), { x: x * 1, z: z * 1, rz: Math.PI / 2, ry: x * z * 0.785 });
    put(g, ring(0.95, 0.09, 24), paint(COLOURS.orange), { x: x * 1.9, z: z * 1.9, y: 0.2, rx: Math.PI / 2 });
    blades.push(put(g, box(1.7, 0.04, 0.2, 0.02), paint(COLOURS.cream), { x: x * 1.9, z: z * 1.9, y: 0.2 }));
  }
  g.userData.move = t => blades.forEach((b, i) => { b.rotation.y = t * (34 + i); });
  return g;
}

/** The ship. Its feet stand at 0. */
export function makeShip(body = COLOURS.cream, trim = COLOURS.orange): Model {
  const g = group();
  const cream = paint(body, { rough: 0.42 });
  const red = paint(trim, { rough: 0.45 });
  const dark = paint(COLOURS.dark, { metal: 0.3, rough: 0.5 });
  const hull = new THREE.Group();
  hull.position.y = 3;
  const line = [[0, 0], [2.3, 0], [2.75, 0.8], [2.9, 3], [2.9, 9], [2.6, 11.6], [1.95, 13.8], [1, 15.5], [0.3, 16.2], [0, 16.3]].map(([x, y]) => new THREE.Vector2(x, y));
  put(hull, new THREE.LatheGeometry(new THREE.SplineCurve(line.slice(1, -1)).getPoints(40), 48), cream, {});
  put(hull, ring(2.92, 0.16, 48), red, { y: 3.1, rx: Math.PI / 2 });
  put(hull, can(2.96, 2.96, 1.5, 48), red, { y: 8.7 });
  put(hull, new THREE.LatheGeometry([[1.98, 13.75], [1.55, 14.7], [1.02, 15.52], [0.32, 16.24], [0, 16.35]].map(([x, y]) => new THREE.Vector2(x, y)), 40), red, {});
  for (let i = 0; i < 3; i++) {
    const a = -0.5 + i * 0.5;
    put(hull, can(0.48, 0.48, 0.3, 20), windowPaint, { x: Math.sin(a) * 2.78, z: Math.cos(a) * 2.78, y: 10.9, rx: Math.PI / 2, rz: -a });
    put(hull, ring(0.52, 0.12, 20), red, { x: Math.sin(a) * 2.86, z: Math.cos(a) * 2.86, y: 10.9, ry: a });
  }
  put(hull, can(2.2, 2.3, 0.5, 36), dark, { y: -0.2 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    put(hull, can(0.45, 0.95, 1.3, 20), dark, { x: Math.sin(a) * 1.15, z: Math.cos(a) * 1.15, y: -0.9 });
  }
  // The hatch is a part of the wall that swings down and becomes a ramp.
  const hatch = new THREE.Group();
  hatch.position.set(0, 0.5, 2.9);
  put(hatch, box(2, 3.6, 0.26, 0.1), red, { y: 1.8 });
  for (let i = 0; i < 5; i++) put(hatch, box(1.7, 0.12, 0.1, 0.04), dark, { y: 0.5 + i * 0.65, z: -0.16 });
  hull.add(hatch);
  put(hull, box(2.3, 3.9, 0.9, 0.16), cream, { y: 2.3, z: 2.42 });
  put(hull, box(1.7, 3.3, 0.3, 0.1), paint('#2a1b26'), { y: 2.3, z: 2.76 });
  const legs: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Group();
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    leg.rotation.y = a;
    const joint = new THREE.Group();
    joint.position.set(0, 1.2, 2.7);
    put(joint, can(0.2, 0.26, 4.6, 12), dark, { y: -2, z: 0.75, rx: -0.34 });
    put(joint, can(0.13, 0.13, 3.6, 10), paint(COLOURS.steel, { metal: 0.5 }), { y: -1.5, z: -0.1, rx: -0.75 });
    put(joint, can(0.9, 1, 0.24, 20), red, { y: -4.1, z: 1.5 });
    leg.add(joint);
    hull.add(leg);
    legs.push(joint);
  }
  g.add(hull);
  const fire = new THREE.Group();
  fire.position.y = 1.6;
  const flame = (r: number, l: number, inner: string, outer: string, opacity: number) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 24, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { inner: { value: new THREE.Color(inner) }, outer: { value: new THREE.Color(outer) }, a: { value: opacity } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform vec3 inner; uniform vec3 outer; uniform float a; void main(){ float e = pow(abs(dot(vN, vV)), 1.3); float l = 1.0 - vUv.y; gl_FragColor = vec4(mix(outer, inner, e * l) * 1.9, a * e * smoothstep(0.0, 0.55, l)); }',
    }));
    m.rotation.x = Math.PI;
    m.position.y = -l / 2;
    m.renderOrder = 7;
    fire.add(m);
  };
  flame(2.1, 14, '#ff9a2e', '#ff4a12', 0.85);
  flame(1.3, 9, '#ffe08a', '#ff8a1e', 0.95);
  flame(0.7, 5, '#ffffff', '#fff0b0', 1);
  const shine = new THREE.PointLight('#ffa04a', 0, 60, 1.8);
  shine.position.y = -4;
  fire.add(shine);
  g.add(fire);
  g.userData.hatch = hatch;
  /** legs: 0 folded, 1 out. burn: 0 to 1 */
  g.userData.set = (burn: number, out: number, time: number) => {
    fire.visible = burn > 0.03;
    const jitter = 0.9 + 0.1 * Math.sin(time * 71) + 0.06 * Math.sin(time * 113);
    fire.scale.set(0.6 + burn * 0.5, burn * 1.15 * jitter, 0.6 + burn * 0.5);
    shine.intensity = burn * 420 * jitter;
    for (const j of legs) j.rotation.x = -2.5 * (1 - out);
  };
  return g;
}

/** Glues all parts of a model that never move into one piece for each colour. The picture stays the same and is drawn much faster. */
export function glue(root: THREE.Object3D, moving: THREE.Object3D[] = []) {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const piles = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean; order: number }>();
  const gone: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (moving.includes(o)) return;
    if (o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material instanceof THREE.MeshStandardMaterial) {
      const g = (o.geometry as THREE.BufferGeometry).index ? (o.geometry as THREE.BufferGeometry).toNonIndexed() : (o.geometry as THREE.BufferGeometry).clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      g.applyMatrix4(back.clone().multiply(o.matrixWorld));
      const p = piles.get(o.material) ?? { g: [], cast: o.castShadow, order: o.renderOrder };
      p.g.push(g);
      piles.set(o.material, p);
      gone.push(o);
    }
    o.children.forEach(walk);
  };
  root.children.forEach(walk);
  gone.forEach(m => m.removeFromParent());
  for (const [m, p] of piles) {
    const mesh = new THREE.Mesh(mergeGeometries(p.g), m);
    mesh.castShadow = p.cast;
    mesh.receiveShadow = true;
    mesh.renderOrder = p.order;
    root.add(mesh);
  }
}

/** Somebody in a space suit, 2.3 m tall with the helmet. */
export function makePerson(suit: string, big = 1): Model {
  const g = group();
  const s = paint(suit, { rough: 0.75 });
  const cream = paint(COLOURS.cream, { rough: 0.5 });
  const dark = paint(COLOURS.dark);
  const body = new THREE.Group();
  body.position.y = 0.72;
  put(body, pill(0.4, 0.42), s, { y: 0.36, s: [1, 1, 0.86] });
  put(body, box(0.66, 0.78, 0.36, 0.14), cream, { y: 0.45, z: -0.42 });
  put(body, box(0.34, 0.2, 0.08, 0.04), paint(COLOURS.amber, { glow: 0.3 }), { y: 0.48, z: 0.36 });
  const head = new THREE.Group();
  head.position.y = 1.18;
  put(head, ball(0.52, 26), cream, { s: [1, 0.96, 1] });
  put(head, ball(0.43, 24), visorPaint, { z: 0.17, y: 0.01, s: [1, 0.78, 0.92] });
  put(head, ring(0.42, 0.06, 26), s, { z: 0.26, s: [1.02, 0.8, 1] });
  body.add(head);
  const limb = (x: number, y: number, r: number, l: number, m: THREE.Material, end: THREE.Material) => {
    const j = new THREE.Group();
    j.position.set(x, y, 0);
    put(j, pill(r, l), m, { y: -l / 2 - r * 0.4 });
    put(j, ball(r * 1.22, 12), end, { y: -l - r * 0.9, z: 0.04, s: [1, 0.8, 1.25] });
    body.add(j);
    return j;
  };
  const arms = [limb(-0.5, 0.68, 0.135, 0.4, s, cream), limb(0.5, 0.68, 0.135, 0.4, s, cream)];
  const legs = [limb(-0.2, 0, 0.165, 0.36, s, dark), limb(0.2, 0, 0.165, 0.36, s, dark)];
  g.add(body);
  g.scale.setScalar(big * 1.12);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.8, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.3;
  g.add(hit);
  g.userData.hit = hit;
  g.userData.head = head;
  g.userData.pose = (step: number, walks: number, what: string, time: number) => {
    const sw = Math.sin(step) * 0.75 * walks;
    legs[0].rotation.x = sw;
    legs[1].rotation.x = -sw;
    arms[0].rotation.set(-sw * 0.8, 0, -0.16);
    arms[1].rotation.set(sw * 0.8, 0, 0.16);
    body.position.y = 0.72 + Math.abs(Math.cos(step)) * 0.07 * walks + Math.sin(time * 2) * 0.012;
    body.rotation.set(0.1 * walks, 0, 0);
    head.rotation.set(0, Math.sin(time * 0.7) * 0.25 * (1 - walks), 0);
    if (what === 'wave') arms[1].rotation.set(0, 0, 2.65 + Math.sin(time * 9) * 0.35);
    if (what === 'cheer') {
      arms[0].rotation.set(0, 0, -2.7 + Math.sin(time * 11) * 0.25);
      arms[1].rotation.set(0, 0, 2.7 - Math.sin(time * 11) * 0.25);
      body.position.y += Math.abs(Math.sin(time * 6.5)) * 0.32;
    }
    if (what === 'work') {
      arms[1].rotation.set(-1.5 + Math.sin(time * 10) * 0.65, 0, 0);
      arms[0].rotation.set(-0.9, 0, 0);
      body.rotation.x = 0.25;
    }
    if (what === 'look') head.rotation.set(-0.45, Math.sin(time * 0.5) * 0.3, 0);
    if (what === 'sit') {
      legs[0].rotation.x = legs[1].rotation.x = -1.45;
      arms[0].rotation.set(-1, 0, -0.1);
      arms[1].rotation.set(-1, 0, 0.1);
      body.position.y = 0.4;
    }
  };
  (g.userData.pose as (...a: unknown[]) => void)(0, 0, 'stand', 0);
  return g;
}

/** Biscuit, a tin on two tracks with one eye. */
export function makeBiscuit(): Model {
  const g = group();
  put(g, box(1.15, 0.95, 0.95, 0.24), paint(COLOURS.amber), { y: 0.95 });
  put(g, box(1.2, 0.2, 1, 0.08), paint(COLOURS.cream), { y: 0.72 });
  for (const x of [-0.58, 0.58]) put(g, box(0.34, 0.55, 1.3, 0.26), paint(COLOURS.dark), { x, y: 0.3 });
  const head = new THREE.Group();
  head.position.y = 1.72;
  put(head, can(0.1, 0.1, 0.4, 10), paint(COLOURS.steel), { y: -0.25 });
  put(head, pill(0.34, 0.32), paint(COLOURS.cream), { rz: Math.PI / 2 });
  put(head, can(0.27, 0.27, 0.16, 22), paint(COLOURS.dark), { z: 0.32, rx: Math.PI / 2 });
  const eye = put(head, can(0.15, 0.15, 0.1, 18), new THREE.MeshStandardMaterial({ color: '#7fe9ff', emissive: '#4fd8ff', emissiveIntensity: 2.2 }), { z: 0.39, rx: Math.PI / 2 });
  put(head, can(0.025, 0.025, 0.55, 6), paint(COLOURS.steel), { x: 0.3, y: 0.5 });
  put(head, ball(0.085, 10), paint(COLOURS.orange, { glow: 1.5 }), { x: 0.3, y: 0.8 });
  g.add(head);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.2;
  g.add(hit);
  g.userData.hit = hit;
  g.userData.pose = (_s: number, walks: number, what: string, time: number) => {
    head.rotation.y = Math.sin(time * 1.1) * 0.5;
    head.position.y = 1.72 + Math.sin(time * 3) * 0.03;
    eye.scale.z = Math.sin(time * 0.9) > 0.985 ? 0.1 : 1;
    g.userData.tip = walks * 0.08;
    if (what === 'cheer' || what === 'wave') head.position.y += Math.abs(Math.sin(time * 8)) * 0.25;
  };
  return g;
}

/** Percival, who belongs to the other company: tall, violet, and very polite. */
export function makePercival(): Model {
  const g = group();
  const violet = paint(COLOURS.violet, { rough: 0.35 });
  const gold = paint(COLOURS.gold, { rough: 0.3, metal: 0.5 });
  put(g, can(0.62, 0.78, 0.35, 24), gold, { y: 0.25 });
  put(g, can(0.34, 0.5, 1.3, 24), violet, { y: 1.05 });
  put(g, ring(0.38, 0.06, 24), gold, { y: 1.68, rx: Math.PI / 2 });
  const head = new THREE.Group();
  head.position.y = 2.1;
  put(head, ball(0.42, 24), violet, { s: [1, 0.9, 1] });
  put(head, ring(0.19, 0.04, 20), gold, { x: 0.16, z: 0.37 });
  const eyes = new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffd25e', emissiveIntensity: 2 });
  put(head, ball(0.1, 12), eyes, { x: 0.16, z: 0.36 });
  put(head, ball(0.1, 12), eyes, { x: -0.16, z: 0.36 });
  put(head, can(0.46, 0.46, 0.07, 24), paint(COLOURS.dark), { y: 0.36 });
  put(head, can(0.29, 0.29, 0.5, 24), paint(COLOURS.dark), { y: 0.62 });
  put(head, can(0.3, 0.3, 0.1, 24), gold, { y: 0.45 });
  g.add(head);
  const arms = [-1, 1].map(s => {
    const j = new THREE.Group();
    j.position.set(s * 0.42, 1.5, 0);
    put(j, pill(0.085, 0.6), gold, { y: -0.35 });
    put(j, ball(0.15, 12), violet, { y: -0.75 });
    j.rotation.z = s * 0.35;
    g.add(j);
    return j;
  });
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.4;
  g.add(hit);
  g.userData.hit = hit;
  g.userData.pose = (_s: number, _w: number, what: string, time: number) => {
    head.rotation.set(0, Math.sin(time * 0.8) * 0.35, Math.sin(time * 0.6) * 0.08);
    arms[1].rotation.z = what === 'wave' || what === 'cheer' ? 2.5 + Math.sin(time * 7) * 0.3 : 0.35;
  };
  return g;
}

/** The rover. Its nose points to +z. */
export function makeRover(): Model {
  const g = group();
  const body = new THREE.Group();
  const cream = paint(COLOURS.cream, { rough: 0.45 });
  const red = paint(COLOURS.orange, { rough: 0.45 });
  const dark = paint(COLOURS.dark);
  put(body, box(2.7, 0.75, 5.3, 0.35), cream, { y: 1.25 });
  put(body, box(2.8, 0.26, 5.4, 0.12), red, { y: 1.05 });
  put(body, box(2.2, 0.55, 1.5, 0.25), red, { y: 1.55, z: 1.95 });
  const bubble = put(body, ball(1.25, 30), glassPaint, { y: 1.75, z: 0.35, s: [1, 0.98, 1.1] });
  bubble.renderOrder = 3;
  put(body, ring(1.2, 0.1, 30), red, { y: 1.7, z: 0.35, rx: Math.PI / 2, s: [1, 1.1, 1] });
  put(body, box(0.9, 0.7, 0.3, 0.12), dark, { y: 1.9, z: -0.35 });
  const driver = makePerson(COLOURS.orange, 0.82);
  driver.position.set(0, 1.05, 0.2);
  (driver.userData.pose as (...a: unknown[]) => void)(0, 0, 'sit', 0);
  body.add(driver);
  put(body, box(2.3, 0.14, 1.7, 0.06), dark, { y: 1.75, z: -1.75 });
  for (const x of [-1.1, 1.1]) put(body, can(0.06, 0.06, 1.7, 8), red, { x, y: 2.15, z: -1.75, rx: Math.PI / 2 });
  for (const [x, z] of [[-1.1, -0.95], [1.1, -0.95], [-1.1, -2.55], [1.1, -2.55]]) put(body, can(0.06, 0.06, 0.5, 8), red, { x, y: 1.95, z });
  const whip = new THREE.Group();
  whip.position.set(-1.1, 1.8, -2.4);
  put(whip, can(0.03, 0.05, 2.9, 6), dark, { y: 1.45 });
  const flag = put(whip, new THREE.PlaneGeometry(0.85, 0.5), new THREE.MeshStandardMaterial({ color: COLOURS.orange, side: THREE.DoubleSide }), { y: 2.6, z: -0.45, ry: Math.PI / 2 });
  body.add(whip);
  const beams: THREE.SpotLight[] = [];
  for (const x of [-0.85, 0.85]) {
    put(body, can(0.27, 0.27, 0.16, 18), paint('#fff3d6', { glow: 1.8 }), { x, y: 1.5, z: 2.72, rx: Math.PI / 2 });
    put(body, can(0.15, 0.15, 0.1, 14), paint('#ff3a2a', { glow: 1.1 }), { x, y: 1.35, z: -2.68, rx: Math.PI / 2 });
  }
  const spot = new THREE.SpotLight('#ffe9c4', 0, 110, 0.5, 0.9, 1.2);
  spot.position.set(0, 2.1, 2.6);
  spot.target.position.set(0, -0.4, 26);
  body.add(spot, spot.target);
  beams.push(spot);
  g.add(body);
  const wheels: { arm: THREE.Group; roll: THREE.Group; x: number; z: number }[] = [];
  const tyre = new THREE.CylinderGeometry(0.72, 0.72, 0.6, 22);
  for (const x of [-1, 1]) for (const z of [-1, 0, 1]) {
    const arm = new THREE.Group();
    arm.position.set(x * 1.62, 0.72, z * 1.85);
    const roll = new THREE.Group();
    put(roll, tyre, dark, { rz: Math.PI / 2 });
    put(roll, can(0.36, 0.36, 0.64, 16), red, { rz: Math.PI / 2 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      put(roll, box(0.62, 0.12, 0.2, 0.04), dark, { y: Math.cos(a) * 0.73, z: Math.sin(a) * 0.73, rx: a });
    }
    arm.add(roll);
    g.add(arm);
    wheels.push({ arm, roll, x: x * 1.62, z: z * 1.85 });
  }
  g.userData = { body, wheels, whip, flag, spot, driver };
  return g;
}

/** What is left of the other company's lander. */
export function makeWreck(): THREE.Group {
  const g = new THREE.Group();
  const violet = paint(COLOURS.violet, { rough: 0.4 });
  const gold = paint(COLOURS.gold, { rough: 0.3, metal: 0.5 });
  const hull = new THREE.Group();
  hull.rotation.set(0.25, 0.4, 1.12);
  hull.position.y = 1.9;
  put(hull, can(2.4, 2.7, 4.2, 32), violet, {});
  put(hull, dome(2.4, 30), gold, { y: 2.1, s: [1, 0.7, 1] });
  put(hull, ring(2.55, 0.2, 36), gold, { y: -0.6, rx: Math.PI / 2 });
  for (let i = 0; i < 3; i++) put(hull, can(0.14, 0.18, 3.6, 10), gold, { x: Math.sin(i * 2.1) * 3, z: Math.cos(i * 2.1) * 3, y: -2.6, rx: -Math.cos(i * 2.1) * 0.5, rz: Math.sin(i * 2.1) * 0.5 });
  put(hull, can(0.7, 0.7, 0.4, 20), paint('#231a30'), { z: 2.5, y: 0.6, rx: Math.PI / 2 });
  g.add(hull);
  const roll = luck(8);
  for (let i = 0; i < 9; i++) put(g, box(0.5 + roll(), 0.12, 0.4 + roll() * 0.7, 0.05), i % 2 ? violet : gold, { x: (roll() - 0.5) * 13, z: (roll() - 0.5) * 11, y: 0.15, ry: roll() * 6, rx: roll() * 0.5 });
  // The flag that was to be planted, still rolled up in a hurry.
  put(g, can(0.07, 0.07, 4.4, 8), gold, { x: 4.4, y: 1.8, z: 3, rz: 0.35 });
  put(g, new THREE.PlaneGeometry(2.1, 1.25, 6, 1), new THREE.MeshStandardMaterial({ color: COLOURS.violet, side: THREE.DoubleSide, roughness: 0.8 }), { x: 4.6, y: 3.1, z: 3.05, rz: 0.35 });
  return g;
}

export function makeCrystal(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#8fe3ff', emissive: '#39b8ff', emissiveIntensity: 1.7, roughness: 0.15, flatShading: true });
  const shape = new THREE.OctahedronGeometry(1, 0);
  put(g, shape, m, { y: 1.5, s: [0.55, 1.25, 0.55] });
  put(g, shape, m, { y: 0.95, x: 0.55, rz: -0.4, s: [0.3, 0.75, 0.3] });
  put(g, shape, m, { y: 0.9, x: -0.45, z: 0.25, rz: 0.45, s: [0.27, 0.65, 0.27] });
  return g;
}

/** A pillar of light that shows the way. */
export function makePillar(color: string, r = 2.4, h = 130): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { color: { value: new THREE.Color(color) }, time: { value: 0 }, show: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform vec3 color; uniform float time; uniform float show; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float a = pow(1.0 - vUv.y, 1.7) * edge * (0.75 + 0.25 * sin(vUv.y * 60.0 - time * 5.0)); gl_FragColor = vec4(color * 1.6, a * 0.62 * show); }',
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28, 1, true), m);
  mesh.position.y = h / 2;
  mesh.renderOrder = 5;
  return mesh;
}

/** Four lamps and a striped ring where the ship should come down. */
export function makeTarget(r: number): Model {
  const g = group();
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  x.translate(256, 256);
  for (let i = 0; i < 24; i++) {
    x.beginPath();
    x.arc(0, 0, 246, (i / 24) * 6.283, ((i + 1) / 24) * 6.283);
    x.arc(0, 0, 212, ((i + 1) / 24) * 6.283, (i / 24) * 6.283, true);
    x.fillStyle = i % 2 ? '#e4572e' : '#fffaf4';
    x.fill();
  }
  x.strokeStyle = 'rgba(255,250,244,.95)';
  x.lineWidth = 11;
  for (const q of [62, 140]) { x.beginPath(); x.arc(0, 0, q, 0, 6.3); x.stroke(); }
  for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.fillStyle = '#fffaf4'; x.fillRect(-6, 80, 12, 48); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mark = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.12;
  mark.receiveShadow = true;
  g.add(mark);
  const lamps: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.785;
    const m = new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ff9a3e', emissiveIntensity: 2 });
    lamps.push(m);
    put(g, can(0.25, 0.4, 1.2, 12), paint(COLOURS.dark), { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.6 });
    put(g, ball(0.45, 14), m, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 1.4 });
  }
  g.userData.move = time => lamps.forEach((m, i) => { m.emissiveIntensity = Math.sin(time * 5 - i * 1.57) > 0.3 ? 6 : 0.8; });
  return g;
}
