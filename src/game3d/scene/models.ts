// Everything that stands, drives or walks, built out of simple round shapes like a wooden toy.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { luck } from '../rules/noise';
import { alone, Heap } from './clay';
import { makePerson } from './doll';
import { box as soft, ring as ringOf } from './shapes';

export { makeBiscuit, makePercival, makePerson } from './doll';

export const COLOURS = { cream: '#fbf0e2', white: '#ffffff', orange: '#e4572e', amber: '#ffb52e', teal: '#1f8a9c', dark: '#3a2b38', steel: '#a9a5a8', stone: '#d9bfa8', violet: '#7b3fc4', gold: '#ffc54a', green: '#4f9a3f', glass: '#bfe6f2' };

const paints = new Map<string, THREE.MeshStandardMaterial>();
export function paint(color: string, { rough = 0.5, metal = 0, glow = 0 } = {}): THREE.MeshStandardMaterial {
  const key = `${color}${rough}${metal}${glow}`;
  let m = paints.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : '#000', emissiveIntensity: glow });
    paints.set(key, m);
  }
  return m;
}
/** Windows and lamps that light up in the evening. */
export const windowPaint = new THREE.MeshStandardMaterial({ color: '#5d8299', roughness: 0.12, metalness: 0.25, emissive: '#ffae52', emissiveIntensity: 0 });
export const growPaint = new THREE.MeshStandardMaterial({ color: '#f7e9ff', emissive: '#ff6fb8', emissiveIntensity: 0.1 });
export const glassPaint = new THREE.MeshStandardMaterial({ color: '#d5f2f7', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
export const visorPaint = new THREE.MeshStandardMaterial({ color: '#6a3d22', roughness: 0.1, metalness: 0.85, emissive: '#ffb45e', emissiveIntensity: 0.02 });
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

/** A building with its moving parts. */
export interface Model extends THREE.Group { userData: { move?: (time: number, dt: number) => void; hatch?: THREE.Object3D; [k: string]: unknown } }
const group = () => new THREE.Group() as Model;

/** A crate from Earth. The colour of its straps says what is inside. */
export function makeCrate(color: string): THREE.Group {
  const g = new THREE.Group();
  const h = new Heap();
  h.put(soft(2.8, 2.8, 2.8, 0.14), '#c98f56', { y: 1.5, of: 'wood', uv: [1.8, 1] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.put(soft(0.36, 3, 0.36, 0.08), COLOURS.cream, { x: x * 1.32, z: z * 1.32, y: 1.5 });
  for (const y of [0.18, 2.82]) for (let i = 0; i < 4; i++) h.put(soft(2.9, 0.36, 0.36, 0.08), COLOURS.cream, { y, x: Math.sin((i * Math.PI) / 2) * 1.32, z: Math.cos((i * Math.PI) / 2) * 1.32, ry: (i * Math.PI) / 2 });
  for (const s of [-1, 1]) h.put(soft(0.42, 3.02, 3.02, 0.08), color, { x: s * 0.62, y: 1.52 });
  h.put(ringOf(0.3, 0.07, 14), COLOURS.steel, { y: 3.2, metal: 0.4 });
  g.add(h.mesh());
  return g;
}

/** Four small propellers that carry a crate. */
export function makeDrone(): Model {
  const g = group();
  const h = new Heap();
  h.put(soft(2, 0.55, 2, 0.24), COLOURS.cream, {}).put(soft(1.3, 0.3, 1.3, 0.14), COLOURS.orange, { y: 0.34 });
  h.put(ball(0.3, 12), '#ffb52e', { y: -0.05, z: 1.02, of: 'steady', glow: 1.6 }).put(ball(0.1, 8), COLOURS.dark, { y: -0.05, z: 1.3 });
  const b = new Heap();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    h.put(can(0.1, 0.1, 2.1, 8), COLOURS.dark, { x, z, rz: Math.PI / 2, ry: x * z * 0.785 });
    h.put(ringOf(0.95, 0.1, 22), COLOURS.orange, { x: x * 1.9, z: z * 1.9, y: 0.2, rx: Math.PI / 2 });
  }
  b.put(soft(1.7, 0.05, 0.22, 0.02), COLOURS.cream, {});
  const one = b.done();
  const blades = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => { const m = alone(one); m.position.set(x * 1.9, 0.2, z * 1.9); m.castShadow = false; return m; });
  g.userData.move = t => blades.forEach((m, i) => { m.rotation.y = t * (34 + i); });
  g.add(h.mesh(), ...blades);
  return g;
}

/** How far the door of the ship reaches to each side, as an angle. */
const DOOR = Math.PI / 8;
/** The wall of the ship, with a hole where its door is. */
function doorway(g: THREE.BufferGeometry) {
  const at = g.attributes.position;
  const inside = (i: number) => at.getZ(i) > 0 && Math.abs(Math.atan2(at.getX(i), at.getZ(i))) < DOOR + 0.01 && at.getY(i) > 0.32 && at.getY(i) < 4.28;
  const all = [...g.index!.array];
  const left: number[] = [];
  for (let i = 0; i < all.length; i += 3) if (!(inside(all[i]) && inside(all[i + 1]) && inside(all[i + 2]))) left.push(all[i], all[i + 1], all[i + 2]);
  g.setIndex(left);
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
  put(hull, doorway(new THREE.LatheGeometry(new THREE.SplineCurve(line.slice(1, -1)).getPoints(64), 48)), cream, {});
  // The red stripe stops on both sides of the door.
  put(hull, new THREE.TorusGeometry(2.92, 0.16, 10, 48, Math.PI * 2 - DOOR * 2), red, { y: 3.1, rx: Math.PI / 2, rz: Math.PI / 2 + DOOR });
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
  // Behind it is a small room for the air, with a second door that has a round window.
  for (const s of [-1, 1]) put(hull, box(0.34, 3.96, 0.56, 0.1), cream, { x: s * 1.02, y: 2.3, z: 2.7 });
  for (const s of [-1, 1]) put(hull, box(2.38, 0.34, 0.56, 0.1), cream, { y: 2.3 + s * 1.82, z: 2.7 });
  const room = new THREE.BoxGeometry(1.9, 3.5, 1.7);
  room.index!.array.reverse();
  for (let i = 0, n = room.attributes.normal; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  // The side towards the open air is left out. It is the fifth of the six, so the second after turning them round.
  room.setIndex([...room.index!.array].filter((_, i) => i < 6 || i >= 12));
  put(hull, room, paint('#c9b3a6', { rough: 0.8 }), { y: 2.3, z: 1.85, shadow: false });
  put(hull, box(1.36, 2.9, 0.16, 0.07), red, { y: 2.06, z: 1.1, shadow: false });
  put(hull, ring(0.34, 0.07, 22), cream, { y: 2.72, z: 1.2, shadow: false });
  put(hull, can(0.33, 0.33, 0.06, 20), paint('#ffc27a', { glow: 0.9 }), { y: 2.72, z: 1.18, rx: Math.PI / 2, shadow: false });
  put(hull, box(0.14, 0.5, 0.1, 0.04), dark, { x: 0.48, y: 1.95, z: 1.22, shadow: false });
  put(hull, box(1.2, 0.08, 0.3, 0.03), paint('#fff1d2', { glow: 1.1 }), { y: 4.0, z: 1.9, shadow: false });
  for (const s of [-1, 1]) put(hull, box(0.1, 1.2, 0.1, 0.05), paint('#ffb52e', { rough: 0.4 }), { x: s * 0.86, y: 2.1, z: 2.3, shadow: false });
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
  if (root.userData.doll) return;
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const piles = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean; order: number }>();
  const gone: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    // Figures are made of many copies of a few shapes and are quick already.
    if (moving.includes(o) || o.userData.doll) return;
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
  const driver = makePerson(COLOURS.cream, 0.82, { thing: 'scarf' });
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
