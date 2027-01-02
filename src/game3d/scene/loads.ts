// Heavy things that lie about in the land until somebody tows them home. Their hook points to +z, and they stand on 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, hills, luck, noise, smooth } from '../rules/noise';
import { slide, type Load } from '../rules/rope';
import type { World } from '../world';
import { COLOURS, glue, paint, put, windowPaint, type Model } from './models';
import { Furrow } from './rope';

const box = (w: number, h: number, d: number, r = 0.12) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const can = (a: number, b: number, h: number, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r: number, n = 16) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const ring = (r: number, t: number, n = 24) => new THREE.TorusGeometry(r, t, 8, n);
const steel = () => paint(COLOURS.steel, { metal: 0.55, rough: 0.35 });
const strapPaint = () => paint(COLOURS.orange, { rough: 0.8 });

/** A shackle that the rope is tied to. */
function shackle(g: Model, y: number, z: number) {
  put(g, ring(0.24, 0.07), steel(), { y, z: z + 0.16, ry: Math.PI / 2 });
  put(g, can(0.13, 0.17, 0.2, 12), steel(), { y, z: z - 0.06, rx: Math.PI / 2 });
  g.userData.ring = new THREE.Vector3(0, y, z + 0.34);
}
/** A band that goes all the way round, where the thing is so wide and so high. */
function strap(g: THREE.Object3D, high: number, long: number, x: number, side: boolean, wide = 0.26, y0 = 0) {
  const t = 0.07;
  const turn = side ? Math.PI / 2 : 0;
  const s = new THREE.Group();
  s.rotation.y = turn;
  for (const z of [-1, 1]) put(s, box(wide, high, t, 0.03), strapPaint(), { x, y: y0 + high / 2, z: (z * long) / 2 });
  put(s, box(wide, t, long + t, 0.03), strapPaint(), { x, y: y0 + high });
  g.add(s);
}

/** The golden nose of Percival's ship, torn off at the edge. */
function nose(): Model {
  const g = new THREE.Group() as Model;
  const gold = paint('#ffc03a', { rough: 0.24, metal: 0.42 });
  const violet = paint(COLOURS.violet, { rough: 0.4 });
  const tip = new THREE.Group();
  tip.rotation.x = -0.1;
  tip.position.y = 0.02;
  // Round like a bell, and a little pointed.
  const line: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    line.push(new THREE.Vector2(1.82 * Math.pow(1 - Math.pow(t, 2.3), 0.62) + 0.001, 0.42 + t * 2.75));
  }
  put(tip, new THREE.LatheGeometry(line, 40), gold, {});
  put(tip, can(1.9, 1.98, 0.5, 40), violet, { y: 0.36 });
  put(tip, ring(1.9, 0.1, 44), gold, { y: 0.62, rx: Math.PI / 2 });
  put(tip, ring(1.62, 0.07, 40), violet, { y: 1.72, rx: Math.PI / 2 });
  // Where it tore, the skin stands out in points.
  const roll = luck(31);
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * 6.283 + roll() * 0.2;
    if (Math.abs(Math.sin(a / 2 + Math.PI / 2)) > 0.985) continue;
    const s = 0.55 + roll() * 0.6;
    put(tip, new THREE.ConeGeometry(0.33 * s, 0.75 * s, 4), i % 3 ? violet : gold, { x: Math.sin(a) * 1.96, z: Math.cos(a) * 1.96, y: 0.14, rz: Math.PI + (roll() - 0.5) * 0.7, ry: a, s: [1, 1, 0.25] });
  }
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const w = new THREE.Group();
    w.rotation.y = a;
    put(w, can(0.38, 0.38, 0.2, 24), windowPaint, { y: 1.28, z: 1.68, rx: Math.PI / 2 - 0.2 });
    put(w, ring(0.4, 0.085, 26), violet, { y: 1.3, z: 1.76, rx: -0.2 });
    tip.add(w);
  }
  put(tip, can(0.32, 0.4, 0.14, 24), violet, { y: 3.12 });
  // An aerial that did not survive the landing.
  put(tip, can(0.035, 0.045, 0.7, 8), gold, { x: 0.22, y: 3.45, rz: -0.25 });
  put(tip, can(0.03, 0.035, 0.6, 8), gold, { x: 0.58, y: 3.72, rz: -1.3 });
  put(tip, ball(0.1, 12), paint(COLOURS.orange, { glow: 0.5 }), { x: 0.88, y: 3.64 });
  g.add(tip);
  const seat = new THREE.Object3D();
  seat.position.set(-0.1, 3.2, -0.1);
  g.add(seat);
  shackle(g, 0.62, 2.06);
  put(g, ring(2.03, 0.07, 44), strapPaint(), { y: 0.5, rx: Math.PI / 2 - 0.1 });
  glue(g, [seat]);
  g.userData.seat = seat;
  return g;
}

/** A lump of iron that fell from the sky: black, full of thumbprints, rusty where it sticks out. */
function iron(): Model {
  const g = new THREE.Group() as Model;
  const round = new THREE.IcosahedronGeometry(1, 22);
  round.deleteAttribute('normal');
  round.deleteAttribute('uv');
  const shape = mergeVertices(round);
  const p = shape.attributes.position as THREE.BufferAttribute;
  const tint = new Float32Array(p.count * 3);
  const roll = luck(5);
  const thumbs = Array.from({ length: 64 }, () => {
    const y = roll() * 2 - 1;
    const a = roll() * 6.283;
    const c = Math.sqrt(1 - y * y);
    return { d: new THREE.Vector3(Math.cos(a) * c, y, Math.sin(a) * c), r: 0.16 + roll() * 0.2 };
  });
  const v = new THREE.Vector3();
  const black = new THREE.Color('#2b2531');
  const grey = new THREE.Color('#6d6672');
  const rust = new THREE.Color('#a8481f');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let k = 0.84 + 0.42 * hills(v.x * 1.1 + 7, v.z * 1.1 + v.y * 1.6 + 3, 9, 2);
    let deep = 0;
    for (const t of thumbs) {
      const d = v.distanceTo(t.d) / t.r;
      if (d < 1) deep = Math.max(deep, (1 - d * d) * t.r * 0.46);
    }
    k -= deep;
    p.setXYZ(i, v.x * k * 1.55, v.y * k * 1.12, v.z * k * 1.4);
    // The edges between the dents are polished by the air, and below the rust has begun.
    const edge = smooth(0.1, 0, deep) * smooth(0.92, 1.1, k);
    const old = smooth(0.45, 0.62, noise(v.x * 3.1 + 9, v.z * 3.1 + v.y * 3.7, 4)) * 0.8 + smooth(-0.2, -0.9, v.y) * 0.6;
    c.copy(black).lerp(grey, edge * 0.7).lerp(rust, clamp(old) * (0.35 + edge * 0.65));
    tint.set([c.r, c.g, c.b], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  shape.computeVertexNormals();
  put(g, shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }), { y: 1.02 });
  // A chain, because nothing else would hold it.
  const link = new THREE.TorusGeometry(0.11, 0.038, 6, 12);
  const chain = (at: (a: number) => [number, number, number], n: number) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at((i / n) * 6.283);
      const [x2, y2, z2] = at(((i + 1) / n) * 6.283);
      const m = put(g, link, steel(), { x, y, z, s: [1.5, 1, 1] });
      m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(x2 - x, y2 - y, z2 - z).normalize());
      if (i % 2) m.rotateX(Math.PI / 2);
    }
  };
  chain(a => [Math.sin(a) * 1.58, 0.92, Math.cos(a) * 1.5], 44);
  chain(a => [Math.sin(a) * 0.3 + 0.1, 1.02 + Math.sin(a) * 1.16, Math.cos(a) * 1.46], 40);
  shackle(g, 0.95, 1.5);
  const big = g.children[0];
  glue(g, [big]);
  return g;
}

/** A block sawn out of the ice cliff. */
function ice(): Model {
  const g = new THREE.Group() as Model;
  const clear = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05, emissive: '#2f9fd0', emissiveIntensity: 0.16, flatShading: true });
  const snow = paint('#f4fbff', { rough: 0.8 });
  const block = (w: number, h: number, d: number, seed: number) => {
    const s = new THREE.BoxGeometry(w, h, d, 4, 3, 4);
    const p = s.attributes.position as THREE.BufferAttribute;
    const tint = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      // Saws are not exact, and corners break off.
      const edge = (Math.abs(x) / (w / 2)) ** 6 * (Math.abs(z) / (d / 2)) ** 6 + (Math.abs(y) / (h / 2)) ** 6 * ((Math.abs(x) / (w / 2)) ** 6 + (Math.abs(z) / (d / 2)) ** 6) * 0.5;
      const k = 1 - clamp(edge) * 0.11 + (noise(x * 1.9 + seed, z * 1.9 + y * 2.3, seed) - 0.5) * 0.1;
      p.setXYZ(i, x * k, y * k, z * k);
      // Deep blue below, and white where the air has been at it.
      c.set('#58b7dc').lerp(new THREE.Color('#e9f9ff'), clamp(0.5 + y / h + (noise(x * 2.3 + seed, z * 2.3 + y * 3, 5) - 0.5) * 0.7));
      tint.set([c.r, c.g, c.b], i * 3);
    }
    s.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    s.computeVertexNormals();
    return s;
  };
  const blocks = new THREE.Group();
  put(blocks, block(2.7, 1.9, 2.5, 3), clear, { y: 0.98, ry: 0.03 });
  put(blocks, block(1.1, 0.55, 1.2, 8), clear, { x: -0.55, y: 2.05, z: -0.35, ry: 0.4 });
  g.add(blocks);
  // Old layers of dust inside, and frost on top.
  const dust = paint('#7fb9cf', { rough: 0.3 });
  put(g, box(2.48, 0.09, 2.3, 0.03), dust, { y: 0.62, rz: 0.03, ry: 0.03 });
  put(g, box(2.46, 0.05, 2.28, 0.02), dust, { y: 1.3, rz: -0.02, ry: 0.03 });
  put(g, box(1.5, 0.12, 1.7, 0.06), snow, { x: 0.55, y: 1.95, z: 0.2, ry: 0.2 });
  const roll = luck(12);
  for (let i = 0; i < 12; i++) put(g, ball(0.16 + roll() * 0.2, 9), snow, { x: (roll() - 0.5) * 3, z: (roll() - 0.5) * 2.9, y: 0.08, s: [1.3, 0.6, 1.3] });
  for (const x of [-0.75, 0.75]) strap(g, 1.96, 2.56, x, false);
  strap(g, 1.94, 2.78, 0.1, true, 0.22);
  shackle(g, 0.9, 1.34);
  glue(g, [blocks]);
  return g;
}

/** A real little grand piano, wrapped in blankets by somebody who loves it, on a board with runners. */
function piano(): Model {
  const g = new THREE.Group() as Model;
  const wood = paint('#a8683f', { rough: 0.7 });
  const black = paint('#241b26', { rough: 0.18, metal: 0.15 });
  for (const x of [-0.95, 0.95]) {
    put(g, box(0.28, 0.24, 3.4, 0.1), wood, { x, y: 0.14 });
    put(g, can(0.12, 0.12, 0.28, 12), wood, { x, y: 0.28, z: 1.66, rz: Math.PI / 2 });
  }
  put(g, box(2.7, 0.14, 3, 0.05), wood, { y: 0.34 });
  // The case has one straight side and one that swings in.
  const outline = (grow: number) => {
    const s = new THREE.Shape();
    const a = 1.18 + grow;
    s.moveTo(-a, -1.15 - grow);
    s.lineTo(a, -1.15 - grow);
    s.lineTo(a, 0.05);
    s.bezierCurveTo(a, 0.75, 0.2 + grow, 0.55, 0.12 + grow, 1.15);
    s.bezierCurveTo(0.05 + grow, 1.62 + grow, -a * 0.8, 1.62 + grow, -a, 1.15);
    s.closePath();
    return s;
  };
  const slab = (grow: number, high: number, round = 0.03) => new THREE.ExtrudeGeometry(outline(grow), { depth: high, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelSegments: 3, curveSegments: 14 }).rotateX(-Math.PI / 2).rotateY(Math.PI);
  const p = new THREE.Group();
  p.position.set(0, 0.42, 0.1);
  for (const [x, z] of [[0.95, 0.85], [-0.95, 0.85], [0.5, -1.05]]) put(p, can(0.13, 0.08, 0.72, 14), black, { x, y: 0.36, z });
  put(p, slab(0, 0.42), black, { y: 0.72 });
  // The keys look out from under the blanket.
  put(p, box(2.16, 0.1, 0.42, 0.02), paint('#fffdf6', { rough: 0.3 }), { y: 0.98, z: 1.34 });
  put(p, box(2.42, 0.34, 0.14, 0.05), black, { y: 0.83, z: 1.55 });
  for (const x of [-1.16, 1.16]) put(p, box(0.14, 0.34, 0.5, 0.05), black, { x, y: 0.92, z: 1.32 });
  for (let i = 0; i < 14; i++) if (![2, 6, 9, 13].includes(i)) put(p, box(0.075, 0.08, 0.24, 0.02), black, { x: -0.98 + i * 0.148, y: 1.06, z: 1.26 });
  // Three blankets that did not match at home either.
  const quilt = (color: string, grow: number, y: number, high: number) => put(p, slab(grow, high, 0.09), paint(color, { rough: 0.95 }), { y, z: -0.16 });
  quilt('#2f8f9a', 0.1, 0.86, 0.36);
  quilt(COLOURS.cream, 0.02, 1.2, 0.1);
  quilt(COLOURS.amber, -0.3, 1.34, 0.1);
  // Patches, and a fringe that hangs down at the sides.
  const patch = ['#e4572e', '#f3c14b', '#fbf0e2'];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    if (s < 0 && i > 2) continue;
    put(p, box(0.05, 0.34 + (i % 2) * 0.1, 0.4, 0.02), paint(patch[(i + (s > 0 ? 1 : 0)) % 3], { rough: 0.95 }), { x: s * 1.37, y: 0.92 - (i % 2) * 0.05, z: 0.75 - i * 0.5 });
  }
  const pillow = put(p, ball(0.42, 18), paint('#f7d9c4', { rough: 0.95 }), { x: -0.35, y: 1.58, z: 0.2, s: [1.3, 0.42, 1], ry: 0.4 });
  pillow.name = 'pillow';
  g.add(p);
  for (const z of [0.55, -0.75]) strap(g, 1.5, 2.84, z, true, 0.16, 0.36);
  shackle(g, 0.42, 1.72);
  glue(g);
  return g;
}

/** A crate with holes. Whoever looks out of them is not pleased. */
function hens(): Model {
  const g = new THREE.Group() as Model;
  const wood = paint('#d9a066', { rough: 0.8 });
  const dark = paint('#4a2c22', { rough: 0.9 });
  const edge = paint('#b97b45', { rough: 0.8 });
  const [w, h, d] = [2.1, 1.5, 1.9];
  put(g, box(w - 0.16, h - 0.1, d - 0.16, 0.05), dark, { y: 0.2 + h / 2 });
  for (let i = 0; i < 4; i++) {
    const y = 0.38 + i * 0.37;
    if (i !== 2) for (const s of [-1, 1]) {
      put(g, box(w, 0.27, 0.09, 0.03), wood, { y, z: (s * d) / 2 });
      put(g, box(0.09, 0.27, d, 0.03), wood, { y, x: (s * w) / 2 });
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(g, box(0.2, h + 0.14, 0.2, 0.05), edge, { x: (x * w) / 2, z: (z * d) / 2, y: 0.2 + h / 2 });
  for (let i = 0; i < 5; i++) put(g, box(w + 0.16, 0.1, 0.34, 0.03), wood, { y: 0.26 + h, z: -0.82 + i * 0.41 });
  put(g, box(0.9, 0.05, 0.5, 0.02), paint(COLOURS.cream), { y: 0.33 + h, x: 0.3, z: 0.1, ry: 0.15 });
  for (const x of [-0.75, 0.75]) put(g, box(0.24, 0.2, 2.5, 0.08), edge, { x, y: 0.1 });
  const white = paint('#fffaf0', { rough: 0.95 });
  const feather = new THREE.SphereGeometry(0.11, 8, 6);
  const roll = luck(3);
  for (let i = 0; i < 12; i++) {
    const s = i % 4;
    const at = (roll() - 0.5) * 1.5;
    put(g, feather, white, { x: s < 2 ? at : (s === 2 ? 1 : -1) * 1.1, z: s < 2 ? (s ? 1 : -1) * 1.0 : at, y: 0.5 + roll() * 1.1, rz: roll() * 3, ry: roll() * 3, s: [0.35, 1.5, 0.8] });
  }
  for (const [x, z] of [[0.3, 0.2], [-0.5, -0.4], [0.1, -0.7]]) put(g, feather, white, { x, z, y: 0.34 + h, rz: 1.4, ry: x * 9, s: [0.35, 1.5, 0.8] });
  shackle(g, 0.3, 1.24);
  const heads = ([[0.35, 1, 0], [-0.45, -1, 0], [0.3, 0, 1], [-0.3, 0, -1]] as const).map(([at, z, x], i) => {
    const hen = new THREE.Group();
    const out = new THREE.Group();
    put(out, new THREE.CapsuleGeometry(0.15, 0.3, 5, 12), white, { rx: Math.PI / 2, z: -0.16 });
    put(out, ball(0.19, 14), white, { y: 0.06, z: 0.1 });
    put(out, new THREE.ConeGeometry(0.075, 0.2, 10), paint(COLOURS.amber), { y: 0.03, z: 0.34, rx: Math.PI / 2 });
    for (let k = 0; k < 3; k++) put(out, ball(0.075, 8), paint('#d8352a'), { y: 0.25 - Math.abs(k - 1) * 0.03, z: 0.02 + k * 0.08 });
    for (const s of [-1, 1]) put(out, ball(0.035, 8), paint('#1d1418', { rough: 0.2 }), { x: s * 0.155, y: 0.1, z: 0.2 });
    hen.add(out);
    hen.position.set(x ? x * 1.02 : at, 1.14, z ? z * 0.92 : at);
    hen.rotation.y = z ? (z > 0 ? 0 : Math.PI) : x * (Math.PI / 2);
    glue(out);
    g.add(hen);
    return { out, i };
  });
  glue(g, heads.map(x => x.out.parent!));
  g.userData.move = time => heads.forEach(({ out, i }) => {
    // They take turns, and stay a little longer when nobody is looking.
    const t = time * 0.55 + i * 1.7;
    const look = smooth(0.1, 0.35, Math.sin(t)) * (0.9 + 0.1 * Math.sin(time * 9 + i));
    out.position.z = -0.42 + look * 0.5;
    out.rotation.set(Math.sin(time * 7 + i) * 0.1 * look, Math.sin(time * 2.3 + i * 2) * 0.55 * look, 0);
  });
  return g;
}

/** Only a stand-in: the real one is made with the places. */
function statue(): Model {
  const g = new THREE.Group() as Model;
  const stone = paint('#cdb9c9', { rough: 0.8 });
  const gold = paint(COLOURS.gold, { rough: 0.3, metal: 0.5 });
  const all = new THREE.Group();
  all.rotation.x = Math.PI / 2 - 0.12;
  all.position.set(0, 0.85, -1.5);
  put(all, box(1.7, 0.7, 1.5, 0.1), stone, { y: 0.35 });
  put(all, can(0.5, 0.75, 1.5), stone, { y: 1.4 });
  put(all, ball(0.5), stone, { y: 2.5 });
  put(all, can(0.85, 0.85, 0.08), gold, { y: 2.85 });
  put(all, can(0.45, 0.45, 0.4), gold, { y: 3.02 });
  g.add(all);
  put(g, ring(0.82, 0.07), strapPaint(), { y: 0.85, z: -0.2 });
  shackle(g, 0.6, 1.75);
  glue(g);
  return g;
}

const KINDS: Record<string, () => Model> = { nose, iron, ice, piano, hens, statue };
export const makeLoad = (id: string): Model => (KINDS[id] ?? iron)();

interface Shown { load: Load; model: Model; /** nobody else moves it, so it slides to a stop by itself */ alone: boolean; tilt: THREE.Quaternion; dip: number; dipV: number; lean: number }
/** Everything heavy that lies about. The models follow the numbers of each load, whoever moves it. */
export class Loads {
  private all = new Map<Load, Shown>();
  private furrow = new Furrow();
  private ploughs: Load | null = null;
  constructor(private w: World) {
    w.scene.add(this.furrow.mesh);
    w.also((dt, time) => this.move(dt, time));
  }
  /** Puts it into the world, if it is not there yet. */
  show(load: Load, model?: Model): Model {
    const old = this.all.get(load);
    if (old) return old.model;
    const s: Shown = { load, model: model ?? makeLoad(load.id), alone: false, tilt: new THREE.Quaternion(), dip: 0, dipV: 0, lean: 0 };
    s.tilt.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...this.w.land.up(load.x, load.z)));
    this.all.set(load, s);
    this.w.scene.add(s.model);
    this.place(s, 0);
    return s.model;
  }
  take(load: Load) {
    const s = this.all.get(load);
    if (s) this.w.scene.remove(s.model);
    this.all.delete(load);
  }
  /** Whoever moved these stops doing so. */
  leave(loads: Load[]) { for (const l of loads) { const s = this.all.get(l); if (s) s.alone = true; } }
  /** Somebody else moves these from now on. */
  hold(loads: Load[]) { for (const l of loads) { this.show(l); this.all.get(l)!.alone = false; } }
  clear() { for (const l of [...this.all.keys()]) this.take(l); }
  model(load: Load) { return this.all.get(load)?.model ?? null; }
  /** Where the rope is tied to it. */
  ring(load: Load): THREE.Vector3 {
    const m = this.show(load);
    return m.localToWorld((m.userData.ring as THREE.Vector3).clone());
  }
  private move(dt: number, time: number) {
    this.furrow.light(1 - this.w.stage.lamps * 0.82);
    for (const s of this.all.values()) {
      if (s.alone) {
        Object.assign(s.load, slide(s.load, this.w.land, dt));
        s.alone = !s.load.ground || Math.hypot(s.load.vx, s.load.vz) > 0.05;
        if (!s.alone) Object.assign(s.load, { vx: 0, vy: 0, vz: 0, bump: 0 });
      }
      if (s.load.bump) s.dipV -= s.load.bump * 3.5;
      s.model.userData.move?.(time, dt);
      this.place(s, dt);
      this.sand(s.load, dt);
    }
  }
  /** The ditch it leaves, and the sand it throws up. */
  private sand(l: Load, dt: number) {
    const { dust, land } = this.w;
    const fast = Math.hypot(l.vx, l.vz);
    if (l.bump && l.bump > 0.08) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.283;
        dust.puff({ at: new THREE.Vector3(l.x + Math.sin(a) * l.r, l.y + 0.3, l.z + Math.cos(a) * l.r), speed: new THREE.Vector3(Math.sin(a) * 5 * l.bump + l.vx * 0.4, 1.5 + l.bump * 3, Math.cos(a) * 5 * l.bump + l.vz * 0.4), spread: 1.2, size: 1.3, grows: 3.6, life: 1.3, a: 0.28, color: '#fbc9a2', drag: 1.6 });
      }
      if (l.id === 'hens') dust.puff({ at: new THREE.Vector3(l.x, l.y + 1.8, l.z), speed: new THREE.Vector3(l.vx * 0.5, 2.2, l.vz * 0.5), n: 12, spread: 3.2, size: 0.3, grows: 0, life: 2.6, a: 1, color: '#fffaf0', falls: 1.1, drag: 1.3 });
    }
    const steep = land.up(l.x, l.z)[1] < 0.72;
    if (!l.ground || steep || fast < 0.5) {
      if (this.ploughs === l && (steep || !l.ground)) this.furrow.lift();
      return;
    }
    if (this.ploughs !== l) { this.furrow.lift(); this.ploughs = l; }
    this.furrow.add(l.x, l.z, land, l.r * 1.02, clamp(0.45 + l.mass * 0.28));
    if (Math.random() > fast * dt * 9) return;
    // Like the wave at the bow of a boat.
    const s = Math.random() < 0.5 ? -1 : 1;
    const [dx, dz] = [l.vx / fast, l.vz / fast];
    dust.puff({ at: new THREE.Vector3(l.x - dx * l.r * 0.5 + dz * s * l.r * 1.05, l.y + 0.15, l.z - dz * l.r * 0.5 - dx * s * l.r * 1.05), speed: new THREE.Vector3(dz * s * (0.6 + fast * 0.32) + l.vx * 0.12, 0.7 + fast * 0.1, -dx * s * (0.6 + fast * 0.32) + l.vz * 0.12), spread: 0.7, size: 0.9, grows: 2.9, life: 1.3, a: 0.2, color: '#f6bf98', drag: 1.5 });
  }
  private place(s: Shown, dt: number) {
    const l = s.load;
    const up = new THREE.Vector3(0, 1, 0);
    const want = new THREE.Quaternion().setFromUnitVectors(up, l.ground ? new THREE.Vector3(...this.w.land.up(l.x, l.z)) : up);
    s.tilt.slerp(want, Math.min(1, dt * (l.ground ? 8 : 1.2)));
    s.dipV += (-s.dip * 90 - s.dipV * 9) * dt;
    s.dip = clamp(s.dip + s.dipV * dt, -0.22, 0.3);
    // It rattles over the ground, and leans back while it is fast.
    const fast = Math.hypot(l.vx, l.vz);
    const time = this.w.time;
    const shake = l.ground ? clamp(fast / 9) * 0.022 : 0;
    s.lean += (clamp(fast / 12) * 0.07 - s.lean) * Math.min(1, dt * 4);
    s.model.position.set(l.x, l.y - 0.12 + s.dip * 0.5, l.z);
    s.model.quaternion.copy(s.tilt)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, l.turn))
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-s.lean + Math.sin(time * 31) * shake - s.dip * 0.25, 0, Math.sin(time * 23) * shake + s.dip * 0.2)));
    s.model.updateMatrixWorld();
  }
}
