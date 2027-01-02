// The pilot: a cream suit, one thick orange ring, a scarf that flies, and a bedroll, because nobody has a bed for them.
// All movements are worked out from how the pilot moves. There are no recorded ones.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from '../rules/noise';
import type { Walker } from '../rules/walk';
import type { Dust } from './dust';
import { COLOURS, paint, visorPaint } from './models';

const SIZE = 1.1;
/** From the hip to the knee, from the knee to the ankle, and from there to the ground. */
const THIGH = 0.37;
const SHIN = 0.37;
const ANKLE = 0.1;
const HIP = 0.81;
const TAU = Math.PI * 2;
const SCARF = '#17a2ad';

// ---------- the body ----------

const BONES = ['hips', 'chest', 'head', 'whip', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'] as const;
type Bone = (typeof BONES)[number];
const HANGS: Record<Bone, [Bone | null, number, number, number]> = {
  hips: [null, 0, HIP, 0], chest: ['hips', 0, 0.24, 0], head: ['chest', 0, 0.82, 0.02], whip: ['chest', 0.24, 0.66, -0.5],
  armL: ['chest', 0.45, 0.42, 0], foreL: ['armL', 0, -0.27, 0], armR: ['chest', -0.45, 0.42, 0], foreR: ['armR', 0, -0.27, 0],
  legL: ['hips', 0.19, 0, 0], shinL: ['legL', 0, -THIGH, 0], footL: ['shinL', 0, -SHIN, 0], legR: ['hips', -0.19, 0, 0], shinR: ['legR', 0, -THIGH, 0], footR: ['shinR', 0, -SHIN, 0],
};

type At = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: [number, number, number] };
/** Painted pieces that hang on bones, glued into one mesh, so that the whole figure is drawn at once. */
class Skin {
  private all: THREE.BufferGeometry[] = [];
  add(bone: Bone, g: THREE.BufferGeometry, color: string, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = [1, 1, 1] }: At = {}) {
    const p = g.index ? g.toNonIndexed() : g;
    p.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s)));
    const n = p.attributes.position.count;
    const c = new THREE.Color(color);
    const k = BONES.indexOf(bone);
    p.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    p.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : k)), 4));
    p.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    for (const name of Object.keys(p.attributes)) if (!['position', 'normal', 'color', 'skinIndex', 'skinWeight'].includes(name)) p.deleteAttribute(name);
    this.all.push(p);
  }
  mesh(skeleton: THREE.Skeleton, rough = 0.68): THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
    const m = paint('#ffffff', { rough }).clone();
    m.vertexColors = true;
    const mesh = new THREE.SkinnedMesh(mergeGeometries(this.all), m);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}
const ball = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const pill = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 14);
const can = (a: number, b: number, h: number, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
const ring = (r: number, t: number, n = 30, arc = TAU) => new THREE.TorusGeometry(r, t, 9, n, arc);
const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);

function dress(skin: Skin) {
  const cream = COLOURS.cream;
  const { orange, dark, stone, amber } = COLOURS;
  skin.add('hips', ball(0.37), cream, { y: 0.07, s: [1.02, 0.86, 0.94] });
  skin.add('hips', ring(0.34, 0.055), stone, { y: 0.1, rx: Math.PI / 2, s: [1.04, 0.96, 1] });
  skin.add('chest', pill(0.4, 0.2), cream, { y: 0.24, s: [1.04, 1, 0.9] });
  skin.add('chest', ring(0.4, 0.1, 36), orange, { y: 0.27, rx: Math.PI / 2, s: [1.06, 0.94, 1.05] });
  // The pack, with the ring going round it, and the bedroll below.
  skin.add('chest', box(0.66, 0.68, 0.34, 0.13), '#f1dfc9', { y: 0.34, z: -0.47 });
  skin.add('chest', box(0.71, 0.2, 0.4, 0.09), orange, { y: 0.27, z: -0.47 });
  skin.add('chest', box(0.4, 0.17, 0.08, 0.035), stone, { y: 0.52, z: -0.64 });
  for (const x of [-0.11, 0, 0.11]) skin.add('chest', ball(0.035, 8), x ? dark : amber, { x, y: 0.52, z: -0.685 });
  skin.add('chest', can(0.15, 0.15, 0.78), amber, { y: -0.1, z: -0.47, rz: Math.PI / 2 });
  for (const x of [-0.385, 0.385]) skin.add('chest', can(0.075, 0.075, 0.03), '#d98a12', { x, y: -0.1, z: -0.47, rz: Math.PI / 2 });
  for (const x of [-0.2, 0.2]) skin.add('chest', ring(0.155, 0.028, 18), dark, { x, y: -0.1, z: -0.47, ry: Math.PI / 2 });
  skin.add('chest', can(0.155, 0.17, 0.1, 22), dark, { y: 0.27, z: 0.455, rx: Math.PI / 2 });
  skin.add('chest', ring(0.3, 0.14), SCARF, { y: 0.56, z: 0, rx: Math.PI / 2 - 0.12, s: [1.06, 1, 0.9] });
  skin.add('chest', ball(0.13, 12), SCARF, { x: 0.2, y: 0.6, z: -0.28 });
  skin.add('whip', can(0.014, 0.022, 0.55, 6), dark, { y: 0.27 });
  skin.add('whip', ball(0.055, 10), orange, { y: 0.56 });
  skin.add('head', ball(0.5, 30), cream, { s: [1, 0.96, 1] });
  skin.add('head', ring(0.5, 0.05, 30, Math.PI), orange, { ry: Math.PI / 2, s: [1, 0.96, 1] });
  skin.add('head', ring(0.405, 0.062, 30), orange, { z: 0.265, s: [1.03, 0.82, 1] });
  skin.add('head', new THREE.TorusGeometry(0.27, 0.021, 7, 12, 0.75), '#fff8ec', { z: 0.478, y: 0.0, rz: 0.75, ry: 0, s: [1.08, 0.9, 1] });
  skin.add('head', ball(0.024, 8), '#fff8ec', { x: 0.262, y: 0.105, z: 0.47 });
  for (const x of [-1, 1]) {
    skin.add('head', can(0.17, 0.19, 0.12, 20), stone, { x: x * 0.49, rz: (-x * Math.PI) / 2 });
    skin.add('head', can(0.09, 0.09, 0.14, 16), orange, { x: x * 0.5, rz: (-x * Math.PI) / 2 });
  }
  for (const s of ['L', 'R'] as const) {
    skin.add(`arm${s}`, ball(0.17, 14), cream, {});
    skin.add(`arm${s}`, pill(0.13, 0.2), cream, { y: -0.14 });
    skin.add(`fore${s}`, pill(0.128, 0.17), cream, { y: -0.12 });
    skin.add(`fore${s}`, ring(0.118, 0.04, 16), orange, { y: -0.21, rx: Math.PI / 2 });
    skin.add(`fore${s}`, ball(0.15, 14), dark, { y: -0.34, s: [0.95, 1.05, 1.05] });
    skin.add(`fore${s}`, ball(0.065, 10), dark, { x: s === 'L' ? -0.1 : 0.1, y: -0.29, z: 0.1 });
    skin.add(`leg${s}`, pill(0.168, 0.2), cream, { y: -0.17 });
    skin.add(`shin${s}`, pill(0.155, 0.16), cream, { y: -0.13 });
    skin.add(`shin${s}`, ball(0.115, 12), stone, { y: 0, z: 0.09, s: [1, 1.1, 0.72] });
  }
}
function boots(skin: Skin) {
  for (const s of ['L', 'R'] as const) {
    skin.add(`foot${s}`, can(0.165, 0.18, 0.16, 18), '#fffaf4', { y: 0.06 });
    skin.add(`foot${s}`, ball(0.185, 18), '#fffaf4', { y: -0.005, z: 0.07, s: [0.96, 0.62, 1.42] });
    skin.add(`foot${s}`, box(0.34, 0.075, 0.54, 0.035), '#8d7468', { y: -0.066, z: 0.065 });
  }
}

// ---------- poses ----------

/** hy: how high the hips are. Then how the body leans and turns, then the chest, the head, the arms (swing, out to the side, elbow) and where the feet are. */
const STAND = {
  hx: 0, hy: HIP - 0.015, hz: 0, pitch: 0, roll: 0, yaw: 0, cp: 0, cr: 0, cy: 0, np: 0, nr: 0, ny: 0,
  lx: 0, lz: 0.2, le: 0.28, rx: 0, rz: 0.2, re: 0.28,
  ax: 0.2, ay: 0, az: 0.02, ap: 0, bx: -0.2, by: 0, bz: 0.02, bp: 0,
};
type Pose = typeof STAND;
type Part = Partial<Pose>;
const KEYS = Object.keys(STAND) as (keyof Pose)[];
const pose = (p: Part): Pose => ({ ...STAND, ...p });
const blend = (a: Pose, b: Pose, k: number): Pose => {
  if (k <= 0.001) return a;
  if (k >= 0.999) return b;
  const r = { ...a };
  for (const n of KEYS) r[n] = mix(a[n], b[n], k);
  return r;
};
const plus = (a: Pose, b: Part): Pose => {
  const r = { ...a };
  for (const n of Object.keys(b) as (keyof Pose)[]) r[n] += b[n]!;
  return r;
};
/** Up quickly, stays, and down again. */
const hill = (s: number, a = 0.2, b = 0.8) => smooth(0, a, s) * (1 - smooth(b, 1, s));

/** Little things that one does when nothing happens. Each gets how far it is, from 0 to 1, and the time. */
const HABITS: Record<string, { long: number; pose: (s: number, t: number) => Part }> = {
  sky: { long: 5, pose: (s, t) => { const k = hill(s, 0.16, 0.84); return { np: -0.6 * k, cp: -0.17 * k, ny: Math.sin(t * 0.7) * 0.4 * k, rx: -2.3 * k, rz: -0.2 * k, re: 0.05 * k, hz: 0.05 * k, lz: 0.12 * k }; } },
  stone: { long: 1.7, pose: s => { const back = hill(s, 0.28, 0.42); const kick = smooth(0.38, 0.5, s) * (1 - smooth(0.66, 1, s)); return { az: -0.34 * back + 0.52 * kick, ay: 0.14 * back + 0.2 * kick, ap: 0.7 * back - 0.45 * kick, cp: 0.1 * back - 0.16 * kick, hx: -0.07 * hill(s), roll: 0.05 * hill(s), rx: -0.5 * kick + 0.3 * back, lx: 0.5 * kick - 0.3 * back, lz: 0.3 * hill(s), rz: 0.3 * hill(s), np: 0.25 * hill(s) }; } },
  knees: { long: 2.9, pose: (s, t) => { const k = hill(s, 0.16, 0.8); const q = Math.sin(t * 13) * k; return { pitch: 0.34 * k, cp: 0.5 * k, hy: -0.1 * k, hz: -0.12 * k, lx: (-0.85 + 0.25 * q) * k, rx: (-0.85 - 0.25 * q) * k, le: -0.2 * k, re: -0.2 * k, lz: -0.14 * k, rz: -0.14 * k, np: -0.25 * k }; } },
  heels: { long: 3.4, pose: (s, t) => { const k = hill(s); const q = Math.sin(t * 3.4); return { pitch: 0.07 * q * k, hz: 0.07 * q * k, hy: 0.02 * k, ap: (q > 0 ? 0.3 : 0.22) * q * k, bp: (q > 0 ? 0.3 : 0.22) * q * k, lx: 0.55 * k, rx: 0.55 * k, lz: -0.05 * k, rz: -0.05 * k, le: 0.3 * k, re: 0.3 * k, ny: Math.sin(t * 0.9) * 0.4 * k }; } },
  hops: { long: 2.1, pose: s => { const u = (s * 3) % 1; const k = s < 0.97 ? 1 : 0; const up = Math.sin(Math.min(1, u * 1.25) * Math.PI) * k; const low = (1 - smooth(0, 0.16, u) + smooth(0.84, 1, u)) * k; return { hy: up * 0.2 - low * 0.11, ay: up * 0.17, by: up * 0.17, ap: up * 0.45, bp: up * 0.45, lz: up * 0.6, rz: up * 0.6, cp: low * 0.12 }; } },
};
const HABIT_NAMES = Object.keys(HABITS);
/** What a story can ask for. */
const POSES: Record<string, (t: number) => Part> = {
  wave: t => ({ rz: 2.45 + Math.sin(t * 9) * 0.3, re: 0.35, cr: 0.06, nr: -0.08 }),
  cheer: t => { const q = Math.abs(Math.sin(t * 5.5)); return { lz: 2.5 + Math.sin(t * 11) * 0.2, rz: 2.5 - Math.sin(t * 11) * 0.2, hy: q * 0.24 - 0.06, ay: q * 0.22, by: q * 0.22, ap: q * 0.5, bp: q * 0.5, np: -0.2 }; },
  sit: t => ({ hy: 0.3 - HIP, hz: -0.1, az: 0.5, bz: 0.5, ap: -0.15, bp: -0.15, pitch: -0.06, cp: 0.08, lx: -0.55, rx: -0.55, le: 0.5, re: 0.5, lz: -0.05, rz: -0.05, ny: Math.sin(t * 0.5) * 0.3 }),
  // Sitting, one arm up towards the sky.
  show: t => ({ hy: 0.3 - HIP, hz: -0.1, az: 0.5, bz: 0.5, ap: -0.15, bp: -0.15, pitch: -0.06, cp: 0.08, rx: -0.5, re: 0.5, rz: -0.05, lx: -2.55 + Math.sin(t * 1.3) * 0.02, lz: 0.62, le: 0, np: -0.3, cy: -0.12 }),
  kneel: () => ({ hy: -0.34, az: 0.28, bz: -0.3, bp: 1.1, cp: 0.3, np: 0.2, lx: -0.7, rx: -0.8, le: 0.5, re: 0.5 }),
  hold: t => ({ lx: -0.75, rx: -0.75, le: 0.85, re: 0.85, lz: -0.25, rz: -0.25, cp: 0.04, np: 0.12 + Math.sin(t) * 0.03 }),
  push: t => ({ pitch: 0.42, hz: -0.12, hy: -0.1, lx: -1.75, rx: -1.75, le: 0.35, re: 0.35, lz: -0.06, rz: -0.06, az: 0.16 + Math.sin(t * 21) * 0.02, bz: -0.42, bp: 0.35, np: -0.2, cp: Math.sin(t * 17) * 0.02 }),
  work: t => ({ cp: 0.24, rx: -1.3 + Math.sin(t * 11) * 0.5, re: 0.6, lx: -0.8, le: 0.5, np: 0.2 }),
  // Hangs on something over their head, and the legs swing.
  hang: t => ({ lx: -2.75, rx: -2.85, lz: -0.3, rz: -0.34, le: 0.35, re: 0.2, np: -0.1 + Math.sin(t * 0.6) * 0.1, ny: Math.sin(t * 0.37) * 0.45, pitch: 0.06 + Math.sin(t * 1.3) * 0.05, roll: Math.sin(t * 0.9) * 0.05, az: -0.02 + Math.sin(t * 1.7) * 0.12, bz: -0.02 - Math.sin(t * 1.7) * 0.12, ap: 0.5, bp: 0.5, ay: -0.02, by: -0.02 }),
  // Against the wind: low, with wide feet and one arm in front of the window of the helmet.
  brace: t => ({ hy: -0.2, pitch: 0.34, cp: 0.22, np: 0.2, az: 0.34, bz: -0.38, ax: 0.08, bx: -0.08, rx: -1.9, rz: -0.35, re: 1.1, lx: -0.5, lz: 0.1, le: 0.9, roll: Math.sin(t * 15) * 0.02, hx: Math.sin(t * 19) * 0.012 }),
  // One hand and one foot after the other. Here "t" counts the steps.
  climb: t => { const q = Math.sin(t * Math.PI); return { lx: -2.35 - 0.32 * q, rx: -2.35 + 0.32 * q, le: 0.42 + 0.22 * q, re: 0.42 - 0.22 * q, lz: -0.02, rz: -0.02, az: 0.2, bz: 0.2, ay: 0.2 + 0.2 * q, by: 0.2 - 0.2 * q, hy: -0.03, pitch: 0.05, np: -0.3, roll: 0.05 * q }; },
  point: () => ({ rx: -1.5, rz: -0.05, re: -0.25, cy: 0.2, ny: 0 }),
  // Both hands hold on to something over the head, and everything else flaps behind like a flag.
  flag: t => { const q = Math.sin(t * 17); return { lz: 2.72, rz: 2.72, le: 0.06, re: 0.06, np: -0.5, cp: -0.12 + Math.sin(t * 17 - 1) * 0.06, pitch: 0.05 * q, az: -0.1 + q * 0.24, bz: -0.1 - q * 0.24, ay: 0.12, by: 0.12, ap: 1.1, bp: 1.1 }; },
  // On a lid that rides on a fountain.
  surf: t => ({ hy: -0.2, pitch: 0.16, yaw: -0.5, cy: 0.1, az: 0.3, bz: -0.28, ax: 0.26, bx: -0.26, lz: 1.45 + Math.sin(t * 7) * 0.22, rz: 1.45 - Math.sin(t * 7) * 0.22, le: 0.25, re: 0.25, lx: -0.15, rx: -0.15, np: 0.16 }),
  // Hand over hand up a ladder, by the clock, and the other foot follows.
  ladder: t => { const q = Math.sin(t * 8.5); return { lx: -2.25 - q * 0.4, rx: -2.25 + q * 0.4, le: 0.5 + q * 0.3, re: 0.5 - q * 0.3, lz: -0.08, rz: -0.08, az: 0.16, bz: 0.16, ay: 0.16 - q * 0.15, by: 0.16 + q * 0.15, ap: 0.2, bp: 0.2, np: -0.3, hz: 0.06, roll: q * 0.05 }; },
};

// ---------- the figure ----------

export interface Around {
  /** how high the ground or the roof is, at most this high */
  height: (x: number, z: number, below: number) => number;
  land: (x: number, z: number) => number;
  dust: Dust;
  eye: THREE.Vector3;
  /** how dark it is, 0 to 1 */
  dark: number;
  /** how far light gets from here in this direction before something stands in its way, at most this far */
  free?: (from: THREE.Vector3, way: THREE.Vector3, far: number) => number;
  /** a sound */
  ding?: (name: 'step' | 'jump' | 'thump') => void;
}

export class Pilot extends THREE.Group {
  /** The lamp on the chest, 0 to 1. */
  lamp = 0;
  /** Somebody else decides where the figure is and how it is turned, for example a stream of air. "at" is where its boots would be. */
  carried: { at: THREE.Vector3; turn: THREE.Quaternion } | null = null;
  /** one stroke of the shovel, 0 to 1, or null */
  stroke: number | null = null;
  private tool: THREE.Object3D | null = null;
  /** Something in the right hand, or nothing. */
  takes(o: THREE.Object3D | null) {
    this.tool?.removeFromParent();
    this.tool = o;
    if (!o) return;
    o.position.set(0.1, -0.34, 0.16);
    o.rotation.set(0.95, 0, 0.12);
    this.bones.foreR.add(o);
  }
  /** a wind that it leans into, in metres a second */
  wind = { x: 0, z: 0 };
  /** Hand over hand along a rope: which hand is ahead, -1 the left one and 1 the right one. 0 is no rope. */
  haul: -1 | 0 | 1 = 0;
  /** White boots get red with the metres. */
  dusty = 0;
  /** both arms hold something in front of it, also while it walks */
  carries = false;
  /** how far a pose has come, if it does not follow the clock. A ladder has steps, and no seconds. */
  beat: number | null = null;
  private loaded = 0;
  /** somebody or something that it looks at */
  watch: { x: number; y: number; z: number } | null = null;
  /** The scarf and the prints in the sand do not hang on the figure. They have to be put into the scene beside it. */
  loose = new THREE.Group();
  prints = new Prints();
  private bones = {} as Record<Bone, THREE.Bone>;
  private boots: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private glow: THREE.MeshStandardMaterial;
  private stripe: THREE.MeshStandardMaterial;
  private spot: THREE.SpotLight;
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private scarf: [Ribbon, Ribbon];
  private under = new Under();

  private phase = 0;
  private was = new THREE.Vector3();
  private went = { x: 0, z: 0 };
  private pull = { ahead: 0, side: 0 };
  private going = 0;
  private flying = 0;
  /** how much it is folded together, and how fast that changes. Below zero it is stretched. */
  private fold = 0;
  private folds = 0;
  private held = 0;
  private lead: 1 | -1 = 1;
  private down = [false, false];
  private quiet = 0;
  private habit: { name: string; t: number } | null = null;
  private nextHabit = 4;
  private gaze = { yaw: 0, pitch: 0, to: 0, wait: 1 };
  private whip = { x: 0, z: 0, vx: 0, vz: 0 };
  private asked: { name: string; left: number } | null = null;
  private asking = 0;
  private hauls = { much: 0, side: 0 };
  private askedPose: Pose = STAND;
  private lit = 0;
  private reach = { beam: 40, spot: 40 };
  private fresh = true;

  constructor() {
    super();
    for (const name of BONES) this.bones[name] = new THREE.Bone();
    for (const name of BONES) {
      const [on, x, y, z] = HANGS[name];
      const b = this.bones[name];
      b.position.set(x, y, z);
      b.rotation.order = 'YXZ';
      (on ? this.bones[on] : this).add(b);
    }
    for (const a of ['armL', 'armR'] as const) this.bones[a].rotation.order = 'XYZ';
    const skeleton = new THREE.Skeleton(BONES.map(n => this.bones[n]), BONES.map(() => new THREE.Matrix4()));
    const suit = new Skin();
    dress(suit);
    const feet = new Skin();
    boots(feet);
    this.boots = feet.mesh(skeleton, 0.8);
    this.add(suit.mesh(skeleton), this.boots);
    // A round window that lies on the helmet and bulges out a little, with a painted gleam, like on a toy.
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.505, 36, 14, 0, TAU, 0, 0.96).rotateX(Math.PI / 2), visorPaint);
    visor.position.z = 0.055;
    visor.scale.set(1.03, 0.85, 1);
    this.bones.head.add(visor);
    this.glow = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffd27a', emissiveIntensity: 0.3, roughness: 0.3 });
    const lens = new THREE.Mesh(can(0.1, 0.115, 0.09), this.glow);
    lens.position.set(0, 0.27, 0.485);
    lens.rotation.x = Math.PI / 2;
    this.bones.chest.add(lens);
    // By night the orange ring shines, so that one always finds oneself in the picture.
    this.stripe = new THREE.MeshStandardMaterial({ color: COLOURS.orange, emissive: '#ff5a24', emissiveIntensity: 0, roughness: 0.5 });
    const stripe = new THREE.Mesh(mergeGeometries([ring(0.488, 0.022, 36).rotateX(Math.PI / 2).scale(1.065, 1, 0.95).toNonIndexed(), box(0.72, 0.045, 0.41, 0.02).translate(0, 0, -0.47)]), this.stripe);
    stripe.position.y = 0.27;
    this.bones.chest.add(stripe);
    this.spot = new THREE.SpotLight('#ffe2b4', 0, 55, 0.56, 0.75, 0.85);
    this.spot.position.set(0, 1.35, 0.5);
    this.spot.target.position.set(0, 0.35, 9);
    this.beam = makeBeam();
    this.beam.position.copy(this.spot.position);
    this.beam.lookAt(this.spot.target.position);
    this.add(this.spot, this.spot.target, this.beam);
    const cloth = paint(SCARF, { rough: 0.85 }).clone();
    cloth.side = THREE.DoubleSide;
    cloth.emissive.set(SCARF);
    cloth.emissiveIntensity = 0.16;
    this.scarf = [new Ribbon(cloth, 14, 1.35, 0.24, 0.31), new Ribbon(cloth, 10, 0.85, 0.22, 0.26)];
    this.loose.add(this.scarf[0].mesh, this.scarf[1].mesh, this.prints.mesh, this.under.mesh);
    this.scale.setScalar(SIZE);
  }

  /** Strikes a pose for some seconds: wave, cheer, sit, show, kneel, hold, push, work, brace, point, climb, ladder. Nothing ends it. */
  do(name: string, seconds = 1e9) { this.asked = POSES[name] ? { name, left: seconds } : null; }
  /** Stands somewhere else at once. */
  jumpCut() { this.fresh = true; }

  move(dt: number, time: number, w: Walker, a: Around) {
    this.loose.visible = true;
    for (const s of this.scarf) s.mesh.visible = this.visible;
    this.under.mesh.visible = this.visible;
    if (!this.visible || dt <= 0) return;
    const [sin, cos] = [Math.sin(w.turn), Math.cos(w.turn)];
    const speed = Math.hypot(w.vx, w.vz);
    if (this.fresh || this.was.distanceTo(new THREE.Vector3(w.x, w.y, w.z)) > 4) {
      this.fresh = true;
      this.went = { x: w.vx, z: w.vz };
      this.fold = this.folds = this.held = this.going = 0;
      this.flying = w.ground ? 0 : 1;
      this.habit = null;
    }
    // What it feels of speeding up, braking and bends.
    const ease = (k: number) => 1 - Math.exp(-k * dt);
    const [ax, az] = [(w.vx - this.went.x) / dt, (w.vz - this.went.z) / dt];
    this.went = { x: w.vx, z: w.vz };
    this.pull.ahead += (clamp(ax * sin + az * cos, -40, 40) - this.pull.ahead) * ease(11);
    this.pull.side += (clamp(ax * cos - az * sin, -40, 40) - this.pull.side) * ease(7);
    const moving = w.ground && speed > 0.25;
    this.going += ((moving ? clamp(speed / 2.6) : 0) - this.going) * ease(moving ? 16 : 11);
    this.flying += ((w.ground ? 0 : 1) - this.flying) * ease(w.ground ? 26 : 17);

    if (w.sprang) {
      this.lead = Math.cos(this.phase * TAU) > 0 ? 1 : -1;
      this.fold = 0.85;
      this.folds = -9;
      a.ding?.('jump');
      if (w.y - a.land(w.x, w.z) < 0.6) this.puffs(w, a, 5 + speed, 2.4, 0.5);
    }
    if (w.hit > 0.8) {
      this.folds += Math.min(w.hit, 11) * mix(2.5, 1.3, this.going);
      if (w.hit > 2.4) a.ding?.('thump');
      if (w.y - a.land(w.x, w.z) < 0.6) this.puffs(w, a, 5 + w.hit * 2.3, 1.2 + w.hit * 0.45, 0.35 + w.hit * 0.07);
      this.phase = 0.02;
    }
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const d = Math.min(left, 1 / 120);
      this.folds += (-this.fold * 190 - this.folds * 13) * d;
      this.fold = clamp(this.fold + this.folds * d, -0.35, 1.05);
    }

    const walking = this.gait(dt, speed, w, a);
    let p = blend(this.idle(dt, time, w, a, speed), walking, this.going);
    p = blend(p, this.inTheAir(w, speed, a), this.flying);
    if (w.slips && this.flying < 0.5) p = blend(p, pose({ hy: HIP - 0.2, pitch: -0.25, az: 0.42, bz: 0.25, ap: -0.3, bp: -0.3, lz: 1.15, rz: 1.15, lx: -0.3, rx: -0.3, cp: 0.25, np: 0.15 }), 0.85);
    if (w.stumble > 0) p = this.stumbles(p, w.stumble, time);
    this.asking += ((this.asked && this.going < 0.3 ? 1 : 0) - this.asking) * ease(9);
    if (this.asked) {
      this.askedPose = plus(STAND, POSES[this.asked.name](this.beat ?? time));
      if ((this.asked.left -= dt) <= 0) this.asked = null;
    }
    p = blend(p, this.askedPose, this.asking);
    if (this.stroke !== null) {
      // Down into the sand, and then over the left shoulder. The legs go on with what they were doing.
      const s = this.stroke;
      const down = smooth(0, 0.28, s) * (1 - smooth(0.36, 0.62, s));
      const up = smooth(0.36, 0.64, s) * (1 - smooth(0.74, 1, s));
      const k = smooth(0, 0.12, s) * (1 - smooth(0.88, 1, s));
      const arms = { lx: -1.0 + down * 0.45 - up * 1.35, rx: -0.75 + down * 0.5 - up * 1.3, lz: -0.28, rz: -0.28, le: 0.5 - down * 0.3, re: 0.45 - down * 0.25 };
      p = blend(p, { ...p, ...arms, pitch: p.pitch + down * 0.5 - up * 0.1, cp: 0.3 * down - 0.2 * up, cy: -0.35 * down + 0.75 * up, hy: p.hy - 0.13 * down, np: -0.15 * down }, k);
    }
    this.hauls.much += ((this.haul ? 1 : 0) - this.hauls.much) * ease(8);
    this.hauls.side += (this.haul - this.hauls.side) * ease(12);
    if (this.hauls.much > 0.01) { const q = this.hauls.side; p = blend(p, { ...p, pitch: p.pitch + 0.16, cp: 0.12, cy: -0.34 * q, ny: 0.2 * q, lx: -1.05 + 0.55 * q, rx: -1.05 - 0.55 * q, lz: -0.1, rz: -0.1, le: 0.6 + 0.5 * q, re: 0.6 - 0.5 * q }, this.hauls.much); }
    this.loaded += ((this.carries ? 1 : 0) - this.loaded) * ease(8);
    if (this.loaded > 0.01) p = blend(p, { ...p, lx: -0.95, rx: -0.95, le: 0.72, re: 0.72, lz: -0.2, rz: -0.2, cp: p.cp * 0.5 - 0.06 }, this.loaded);
    // Folded together after a landing, and like a spring before a jump.
    const f = this.fold * (w.stumble > 0 ? 0.5 : 1);
    p = plus(p, { hy: -0.3 * Math.max(0, f) + 0.03 * Math.min(0, f), pitch: 0.16 * Math.max(0, f), cp: 0.3 * Math.max(0, f), np: -0.2 * f, lx: 0.55 * f, rx: 0.55 * f, lz: 0.3 * Math.max(0, f), rz: 0.3 * Math.max(0, f) });
    // Into the bend, forward when it speeds up, backward when it brakes.
    const inAir = this.flying;
    const bend = clamp(this.pull.side * 0.03, -0.34, 0.34) * mix(1, 0.5, inAir);
    p = plus(p, { pitch: clamp(this.pull.ahead * 0.011, -0.3, 0.26) * (1 - inAir * 0.7), roll: bend, nr: -bend * 0.6 });
    const blows = [this.wind.x * sin + this.wind.z * cos, this.wind.x * cos - this.wind.z * sin];
    p = plus(p, { pitch: clamp(-blows[0] * 0.03, -0.35, 0.62), cp: clamp(-blows[0] * 0.008, -0.1, 0.16), roll: clamp(-blows[1] * 0.03, -0.5, 0.5) });
    this.look(dt, w, p, speed);
    this.strike(p, w, a, dt);

    const squash = clamp(f, -0.3, 1);
    this.scale.set(SIZE * (1 + squash * 0.075), SIZE * (1 - squash * 0.13), SIZE * (1 + squash * 0.075));
    // The first tenth of a second it still pushes itself off, and then it flies off all the quicker.
    if (w.ground) this.held = 0;
    else if (w.sprung && w.air < 0.11 && w.vy > 2) this.held = w.vy * w.air * (1 - smooth(0.02, 0.11, w.air));
    else this.held = 0;
    this.position.set(w.x, w.y + w.soft - this.held, w.z);
    this.rotation.set(0, w.turn, 0);
    if (this.carried) { this.position.copy(this.carried.at); this.quaternion.copy(this.carried.turn); }
    this.updateMatrixWorld(true);
    this.cloth(dt, time, w);
    this.under.move(w, a);

    this.dusty = clamp(this.dusty + (w.ground ? speed * dt : 0) / 420);
    this.boots.material.color.set('#ffffff').lerp(C.set('#c0643c'), this.dusty * 0.85);
    this.lit += (this.lamp - this.lit) * ease(5);
    this.spot.intensity = this.lit * 62;
    if (this.lit > 0.02) this.shines(ease(14), a);
    this.glow.emissiveIntensity = 0.45 + this.lit * 5;
    this.stripe.emissiveIntensity = smooth(0.35, 0.9, a.dark) * 2.2;
    this.beam.visible = this.lit > 0.02;
    this.beam.material.uniforms.a.value = this.lit * 0.1 * clamp(a.dark + 0.1);
    this.was.set(w.x, w.y, w.z);
    this.fresh = false;
  }

  /** The light ends where it meets a wall. Before, it came out again on the other side of the ship. */
  private shines(ease: number, a: Around) {
    if (!a.free) return;
    this.spot.getWorldPosition(FROM);
    const look = (side: number) => a.free!(FROM, this.spot.target.getWorldPosition(WAY).sub(FROM).normalize().applyAxisAngle(UP, side), 40);
    const ahead = look(0);
    // Whoever stands at the corner of a house still lights the way beside it.
    const most = Math.max(ahead, look(0.3), look(-0.3));
    const k = this.fresh ? 1 : ease;
    this.reach.beam += (ahead - this.reach.beam) * (ahead < this.reach.beam ? 1 : k);
    this.reach.spot += (most - this.reach.spot) * k;
    this.beam.material.uniforms.end.value = this.reach.beam / SIZE;
    this.spot.distance = Math.min(55, this.reach.spot * 1.25 + 2);
  }

  // ---------- what the body does ----------

  /** Walking is a soft bounce, running a row of long leaps. */
  private gait(dt: number, speed: number, w: Walker, a: Around): Pose {
    const run = smooth(4.7, 7, speed);
    const long = mix(2.9, 6.1, run) * mix(0.55, 1, clamp(speed / 4));
    const before = this.phase;
    if (w.ground) this.phase += (speed * dt) / long;
    const duty = Math.min(0.5, (0.78 / long) * mix(1, 0.95, run));
    const A_ = (duty * long) / 2 / SIZE;
    const q = (((this.phase * 2 - duty) % 1) + 1) % 1;
    const up = Math.sin(q * Math.PI);
    const dip = 1 - smooth(0, duty * 1.7, Math.min(q, 1 - q));
    const bounce = mix(0.13, 0.31, run) * up;
    const leg = (i: number) => {
      const u = (((this.phase + i * 0.5) % 1) + 1) % 1;
      const was = (((before + i * 0.5) % 1) + 1) % 1;
      if (w.ground && speed > 1 && (u < was || (u < 0.03 && !this.down[i]))) this.steps(i, run, w, a);
      this.down[i] = u < 0.5;
      const swings = Math.cos((u - duty / 2) * TAU);
      if (u < duty) { const s = u / duty; return { z: A_ * (1 - 2 * s), y: 0, p: mix(-0.22, 0.35, s * s), swings }; }
      const s = (u - duty) / (1 - duty);
      const sn = Math.sin(s * Math.PI);
      const carried = smooth(0, 0.14, s) * (1 - smooth(0.86, 1, s));
      return {
        z: -A_ * Math.cos(s * Math.PI) * (1 + mix(0.35, 0.75, run) * sn), swings,
        y: bounce * carried + mix(0.15, 0.27, run) * sn ** 1.4 + mix(0.05, 0.16, run) * carried * (1 - smooth(0.2, 0.5, s)),
        p: mix(0.35, mix(0.8, 1.15, run), smooth(0, 0.16, s)) * (1 - smooth(0.3, 0.68, s)) - 0.32 * smooth(0.55, 0.8, s) * (1 - smooth(0.9, 1, s) * 0.3),
      };
    };
    const [l, r] = [leg(0), leg(1)];
    const arm = mix(0.62, 1.02, run);
    const tilt = mix(0.045, 0.03, run);
    return pose({
      hy: HIP - 0.07 - dip * mix(0.035, 0.09, run) + bounce, hx: l.swings * -0.018,
      pitch: mix(0.07, 0.2, run), cp: mix(0.03, 0.12, run) - up * 0.06, roll: r.swings * tilt, cr: -r.swings * tilt * 1.5,
      yaw: -l.swings * 0.13, cy: l.swings * mix(0.26, 0.36, run), ny: -l.swings * 0.13, np: mix(-0.02, -0.16, run) + up * 0.05, nr: -r.swings * 0.03,
      lx: l.swings * arm - 0.12 - run * 0.1, rx: r.swings * arm - 0.12 - run * 0.1, lz: mix(0.27, 0.34, run) + up * mix(0.2, 0.34, run), rz: mix(0.27, 0.34, run) + up * mix(0.2, 0.34, run),
      le: mix(0.55, 1.15, run) - l.swings * 0.25, re: mix(0.55, 1.15, run) - r.swings * 0.25,
      ax: mix(0.17, 0.12, run), ay: l.y, az: l.z, ap: l.p, bx: -mix(0.17, 0.12, run), by: r.y, bz: r.z, bp: r.p,
    });
  }
  /** A foot comes down: a print, a little dust and a sound. */
  private steps(i: number, run: number, w: Walker, a: Around) {
    a.ding?.('step');
    const s = i ? -1 : 1;
    const [sin, cos] = [Math.sin(w.turn), Math.cos(w.turn)];
    const x = w.x + cos * 0.17 * s + sin * 0.25;
    const z = w.z - sin * 0.17 * s + cos * 0.25;
    if (w.y - a.land(w.x, w.z) > 0.12) return;
    this.prints.add(x, z, w.turn, s, a.land, 1);
    if (Math.random() < 0.35 + run * 0.65) this.puff(a, x, a.land(x, z) + 0.12, z, { n: 2 + Math.round(run * 4), size: 0.3 + run * 0.15, grows: 1.3, life: 0.7 + run * 0.4, a: 0.16 + run * 0.1, speed: new THREE.Vector3(-w.vx * 0.08, 0.5, -w.vz * 0.08), spread: 0.8 });
  }

  /** Arms out like wings. From a run it is one long step through the air. */
  private inTheAir(w: Walker, speed: number, a: Around): Pose {
    const fast = smooth(3.4, 7.5, speed);
    const t = w.air;
    const falls = smooth(1.2, -2.6, w.vy);
    const above = w.y - a.height(w.x + w.vx * 0.3, w.z + w.vz * 0.3, w.y + 0.4);
    const near = w.vy < 0 ? 1 - smooth(0.25, 1.5, above) : 0;
    const open = smooth(0, 0.34, t);
    // Whoever flies for long begins to paddle.
    const paddle = smooth(0.9, 1.6, t) * (1 - near);
    const q = t * 4.2;
    const split = open * (1 - falls * 0.72) * (1 - paddle * 0.5);
    const foot = (front: number) => {
      const lead = front * split * mix(0.26, 0.56, fast) + Math.cos(q + (front > 0 ? 0 : Math.PI)) * 0.2 * paddle + front * 0.07 + near * 0.06;
      return { z: lead, y: (0.1 + (front > 0 ? 0.3 : mix(0.02, 0.17, fast)) * open) * (1 - near) * (1 - falls * 0.45) + Math.max(0, Math.sin(q + (front > 0 ? 0 : Math.PI))) * 0.13 * paddle, p: front > 0 ? -0.1 + falls * 0.25 : mix(0.5, 0.95, fast) * (1 - falls * 0.6) * (1 - near) };
    };
    const [l, r] = [foot(this.lead), foot(-this.lead)];
    const flap = Math.sin(t * 10.5) * (0.07 + 0.15 * falls) * (1 - fast * 0.5);
    // Up they go with the jump, then they spread, and on the way down they flap.
    const rise = smooth(0.04, 0.26, t) * (1 - smooth(0.2, 1, falls));
    const wing = mix(0.35, mix(1.5, 1.35, fast), open) + rise * mix(0.75, 0.35, fast) + falls * 0.25;
    const reach = this.lead * split * mix(0.25, 0.75, fast);
    return pose({
      hy: HIP - 0.02, pitch: mix(0.05, 0.25, fast) * (1 - falls * 0.55) - near * 0.08, cp: -0.08 * open + 0.05 * falls, np: 0.02 + falls * 0.28 - fast * 0.1,
      yaw: this.lead * -0.16 * split, cy: this.lead * 0.26 * split,
      lx: -0.25 + reach, rx: -0.25 - reach, lz: wing + flap, rz: wing - flap * 0.6, le: 0.22 + falls * 0.25, re: 0.3 + falls * 0.25, roll: this.lead * 0.05 * split, nr: this.lead * -0.05 * split,
      ax: 0.2, ay: l.y, az: l.z, ap: l.p, bx: -0.2, by: r.y, bz: r.z, bp: r.p,
    });
  }

  private stumbles(p: Pose, left: number, time: number): Pose {
    const s = 1 - left / 0.75;
    const k = smooth(0, 0.12, s) * (1 - smooth(0.62, 1, s));
    const q = Math.sin(time * 19);
    return blend(p, pose({ hy: HIP - 0.24, pitch: 0.34, cp: 0.34, np: -0.3, nr: q * 0.1, lx: -1.5 + q * 0.5, rx: -1.5 - q * 0.5, lz: 0.5, rz: 0.5, le: 0.15, re: 0.15, az: 0.32 + q * 0.12, bz: -0.2 - q * 0.12, bp: 0.8, ay: Math.max(0, q) * 0.08, by: Math.max(0, -q) * 0.08, cr: q * 0.08 }), k);
  }

  private idle(dt: number, time: number, w: Walker, a: Around, speed: number): Pose {
    this.quiet = w.ground && speed < 0.2 && !this.asked ? this.quiet + dt : 0;
    const breath = Math.sin(time * 1.9);
    const shift = Math.sin(time * 0.43) * 0.8 + Math.sin(time * 0.19) * 0.4;
    let p = pose({ hy: HIP - 0.02 + breath * 0.008, hx: shift * 0.045, roll: -shift * 0.03, cr: shift * 0.035, cp: breath * 0.014, lz: 0.19 + breath * 0.018, rz: 0.19 + breath * 0.018, lx: Math.sin(time * 0.8) * 0.05, rx: -Math.sin(time * 0.8) * 0.05 });
    if (!this.quiet) { this.habit = null; this.nextHabit = 3.2 + Math.random() * 3; return p; }
    if (!this.habit && this.quiet > this.nextHabit) {
      const all = HABIT_NAMES.filter(n => n !== this.last);
      this.habit = { name: all[Math.floor(Math.random() * all.length)], t: 0 };
      this.last = this.habit.name;
    }
    const h = this.habit;
    if (!h) return p;
    const { long, pose: part } = HABITS[h.name];
    const s0 = h.t / long;
    h.t += dt;
    const s = h.t / long;
    p = plus(p, part(Math.min(1, s), time));
    const at = (x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z); return this.localToWorld(v); };
    if (h.name === 'stone' && s0 < 0.47 && s >= 0.47 && w.y - a.land(w.x, w.z) < 0.3) {
      const v = at(0.2, 0.15, 0.5);
      const d = new THREE.Vector3(Math.sin(w.turn) * 4.2, 2.6, Math.cos(w.turn) * 4.2);
      this.prints.stone(v, d);
      this.puff(a, v.x, v.y, v.z, { n: 6, size: 0.35, grows: 1.1, life: 0.9, a: 0.45, speed: d.multiplyScalar(0.3), spread: 0.8 });
      a.ding?.('step');
    }
    if (h.name === 'knees' && s > 0.2 && s < 0.8 && Math.random() < dt * 9) { const v = at((Math.random() < 0.5 ? -1 : 1) * 0.2, 0.45, 0.25); this.puff(a, v.x, v.y, v.z, { n: 2, size: 0.25, grows: 0.9, life: 0.9, a: 0.3, speed: new THREE.Vector3(0, 0.1, 0), spread: 0.5 }); }
    if (h.name === 'hops' && Math.floor(s0 * 3) !== Math.floor(s * 3)) a.ding?.('step');
    if (s >= 1) { this.habit = null; this.nextHabit = this.quiet + 4 + Math.random() * 7; }
    return p;
  }
  private last = '';
  /** For trying them out: begins one of the habits now. */
  habitNow(name: string) { this.habit = { name, t: 0 }; }

  /** The head looks at whoever is near, into a bend, or just round. */
  private look(dt: number, w: Walker, p: Pose, speed: number) {
    const g = this.gaze;
    let yaw = clamp(this.pull.side * 0.02, -0.45, 0.45);
    let pitch = 0;
    if (this.watch) {
      const to = Math.atan2(this.watch.x - w.x, this.watch.z - w.z) - w.turn;
      const off = Math.atan2(Math.sin(to), Math.cos(to));
      if (Math.abs(off) < 2) {
        yaw = clamp(off, -0.95, 0.95);
        pitch = clamp(-Math.atan2(this.watch.y - w.y - 2, Math.hypot(this.watch.x - w.x, this.watch.z - w.z)), -0.6, 0.5);
      }
    } else if (speed < 0.2 && !this.habit) {
      g.wait -= dt;
      if (g.wait < 0) { g.wait = 1.2 + Math.random() * 3; g.to = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.5; }
      yaw = g.to;
    }
    const k = 1 - Math.exp(-dt * 5);
    g.yaw += (yaw - g.yaw) * k;
    g.pitch += (pitch - g.pitch) * k;
    p.ny += g.yaw * 0.75;
    p.cy += g.yaw * 0.22;
    p.np += g.pitch;
  }

  /** Puts all joints where the pose wants them. The feet stand on the ground, also when it is not flat. */
  private strike(p: Pose, w: Walker, a: Around, dt: number) {
    const b = this.bones;
    E.set(p.pitch, 0, -p.roll, 'XZY');
    Q.setFromEuler(E);
    V.set(p.hx, p.hy, p.hz).applyQuaternion(Q);
    b.hips.position.copy(V);
    b.hips.quaternion.copy(Q).multiply(R.setFromAxisAngle(UP, p.yaw));
    const back = R.copy(b.hips.quaternion).invert();
    b.chest.rotation.set(p.cp, p.cy, -p.cr);
    b.head.rotation.set(p.np, p.ny, -p.nr);
    b.armL.rotation.set(p.lx, 0, p.lz);
    b.armR.rotation.set(p.rx, 0, -p.rz);
    b.foreL.rotation.set(-p.le, 0, 0);
    b.foreR.rotation.set(-p.re, 0, 0);
    const [sin, cos] = [Math.sin(w.turn), Math.cos(w.turn)];
    const foot = (x: number, y: number, z: number, tip: number, s: 'L' | 'R', i: number) => {
      const stands = (1 - this.flying) * (1 - clamp(y * 6));
      let g = 0;
      if (stands > 0.05) {
        const [wx, wz] = [w.x + (cos * x + sin * z) * SIZE, w.z + (-sin * x + cos * z) * SIZE];
        g = clamp((a.height(wx, wz, w.y + 0.5) - w.y) / SIZE, -0.3, 0.3) * stands;
      }
      this.feet[i] += (g - this.feet[i]) * (1 - Math.exp(-dt * 22));
      T.set(x, y + ANKLE + this.feet[i], z).sub(b.hips.position).applyQuaternion(back).sub(b[`leg${s}`].position);
      const far = clamp(T.length(), 0.24, THIGH + SHIN - 0.004);
      const knee = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN), -1, 1));
      const thigh = Math.acos(clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far), -1, 1));
      const swing = -Math.atan2(T.z, Math.hypot(T.y, T.x)) - thigh;
      b[`leg${s}`].rotation.set(swing, 0, Math.atan2(T.x, -T.y), 'ZXY');
      b[`shin${s}`].rotation.set(knee, 0, 0);
      b[`foot${s}`].rotation.set(tip - swing - knee - p.pitch, 0, 0);
    };
    foot(p.ax, p.ay, p.az, p.ap, 'L', 0);
    foot(p.bx, p.by, p.bz, p.bp, 'R', 1);
    // The wire on the pack is always a little late.
    const q = this.whip;
    q.vx += (-q.x * 160 - q.vx * 5 - this.pull.ahead * 2.2 + this.folds * 1.4) * dt;
    q.vz += (-q.z * 160 - q.vz * 5 + this.pull.side * 2.2) * dt;
    q.x = clamp(q.x + q.vx * dt, -0.8, 0.8);
    q.z = clamp(q.z + q.vz * dt, -0.8, 0.8);
    b.whip.rotation.set(q.x - 0.12, 0, q.z - 0.1);
  }
  private feet = [0, 0];

  private cloth(dt: number, time: number, w: Walker) {
    const chest = this.bones.chest;
    const mid = V.set(0, 0.4, -0.16).applyMatrix4(chest.matrixWorld).clone();
    this.scarf.forEach((s, i) => {
      const from = V.set(0.2 + i * 0.03, 0.6, -0.35).applyMatrix4(chest.matrixWorld);
      const way = T.set(0.55 - i * 0.25, 0.22, -1).transformDirection(chest.matrixWorld);
      s.move(dt, time + i * 1.7, from, way, w, mid, this.fresh);
    });
  }

  // ---------- dust ----------

  /** The dust in the picture gets thin close to the eye. Here it is always close, so it is laid on thicker. */
  private puff(a: Around, x: number, y: number, z: number, o: { n: number; size: number; grows: number; life: number; a: number; speed: THREE.Vector3; spread: number }) {
    const at = new THREE.Vector3(x, y, z);
    const thin = Math.max(0.12, smooth(1.5, 16, at.distanceTo(a.eye)));
    a.dust.puff({ at, color: `#${C.set('#efae86').lerp(NIGHT, a.dark * 0.85).getHexString()}`, drag: 2.2, ...o, a: Math.min(2.4, o.a / thin) });
  }
  /** A ring of dust that runs away from the feet. */
  private puffs(w: Walker, a: Around, n: number, fast: number, much: number) {
    for (let i = 0; i < n; i++) {
      const b = (i / n) * TAU + Math.random() * 0.5;
      const [x, z] = [w.x + Math.sin(b) * 0.4, w.z + Math.cos(b) * 0.4];
      this.puff(a, x, w.y + 0.12, z, { n: 2, size: 0.34, grows: 1.7, life: 1.1, a: much * 0.34, speed: new THREE.Vector3(Math.sin(b) * fast + w.vx * 0.15, 0.3 + Math.random() * 0.4, Math.cos(b) * fast + w.vz * 0.15), spread: 0.3 });
    }
  }
}
const V = new THREE.Vector3();
const T = new THREE.Vector3();
const Q = new THREE.Quaternion();
const R = new THREE.Quaternion();
const E = new THREE.Euler();
const C = new THREE.Color();
const NIGHT = new THREE.Color('#3b2434');
const UP = new THREE.Vector3(0, 1, 0);
const FROM = new THREE.Vector3();
const WAY = new THREE.Vector3();

/** A strip of cloth: a chain of points that the wind pulls along. */
class Ribbon {
  mesh: THREE.Mesh;
  private at: THREE.Vector3[];
  private was: THREE.Vector3[];
  private step: number;
  private pos: Float32Array;
  constructor(m: THREE.Material, private n: number, long: number, private wide: number, private end: number) {
    this.step = long / (n - 1);
    this.at = Array.from({ length: n }, () => new THREE.Vector3());
    this.was = Array.from({ length: n }, () => new THREE.Vector3());
    this.pos = new Float32Array(n * 2 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(Array.from({ length: n - 1 }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat());
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  move(dt: number, time: number, from: THREE.Vector3, way: THREE.Vector3, w: Walker, body: THREE.Vector3, fresh: boolean) {
    const { at, was, n, step } = this;
    if (fresh) at.forEach((p, i) => { p.copy(from).addScaledVector(way, i * step * 0.6); p.y -= i * step * 0.7; was[i].copy(p); });
    const calm = 1.3 + Math.sin(time * 0.7) * 0.7;
    const speed = Math.hypot(w.vx, w.vy, w.vz);
    const parts = Math.max(1, Math.ceil(dt * 120 - 1e-6));
    const d = dt / parts;
    const v = new THREE.Vector3();
    for (let q = 0; q < parts; q++) {
      const t = time - dt + d * (q + 1);
      at[0].lerpVectors(at[0], from, 1 / (parts - q));
      was[0].copy(at[0]);
      for (let i = 1; i < n; i++) {
        const p = at[i];
        v.subVectors(p, was[i]).divideScalar(d);
        was[i].copy(p);
        const s = i / (n - 1);
        // Waves run along it, quicker in a quick wind.
        const beat = Math.sin(t * (5 + speed * 1.5) - i * 0.95);
        const beat2 = Math.sin(t * (3.4 + speed * 1.1) - i * 0.6 + 1.3);
        const much = (0.5 + speed * 0.34) * s;
        const pulls = 1 - Math.exp(-(3.4 + speed * 0.5) * d);
        v.x += (calm * 0.8 + way.x * 0.5 + (w.vz / (speed + 1)) * beat2 * much * 1.6 - v.x) * pulls;
        v.y += (0.15 + beat * much * 1.9 + speed * 0.12 - v.y) * pulls - 4.2 * d;
        v.z += (calm * 0.45 + way.z * 0.5 - (w.vx / (speed + 1)) * beat2 * much * 1.6 - v.z) * pulls;
        p.addScaledVector(v, d);
      }
      for (let k = 0; k < 4; k++) {
        for (let i = 1; i < n; i++) {
          v.subVectors(at[i], at[i - 1]);
          const l = v.length() || 1e-6;
          v.multiplyScalar((l - step) / l);
          if (i === 1) at[i].sub(v);
          else { at[i].addScaledVector(v, -0.5); at[i - 1].addScaledVector(v, 0.5); }
        }
        // It lies on the pack and never goes through it.
        for (let i = 1; i < n; i++) {
          v.subVectors(at[i], body);
          v.y *= 0.8;
          const l = v.length() || 1e-6;
          if (l < 0.62) at[i].addScaledVector(v, (0.62 - l) / l);
          if (at[i].y < w.y + 0.12) at[i].y = w.y + 0.12;
        }
      }
    }
    // The strip is turned a little further at every point, so that one always sees some of it.
    const side = new THREE.Vector3(way.z, 0.5, -way.x).normalize();
    const along = new THREE.Vector3();
    const wide = new THREE.Vector3();
    const up = new THREE.Vector3();
    const normal = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      along.subVectors(at[Math.min(n - 1, i + 1)], at[Math.max(0, i - 1)]).normalize();
      const s = i / (n - 1);
      wide.copy(side).applyAxisAngle(along, Math.sin(time * (2.2 + speed * 0.4) - i * 0.5) * 0.38 * s).addScaledVector(along, -side.dot(along)).normalize();
      up.crossVectors(wide, along).normalize();
      const half = (mix(0.13, mix(this.wide, this.end, s), smooth(0, 0.3, s)) / 2) * SIZE;
      for (const k of [0, 1]) {
        const e = k ? half : -half;
        this.pos.set([at[i].x + wide.x * e, at[i].y + wide.y * e, at[i].z + wide.z * e], (i * 2 + k) * 3);
        normal.setXYZ(i * 2 + k, up.x, up.y, up.z);
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = normal.needsUpdate = true;
  }
}

/** A soft cone of light in the dust. */
function makeBeam() {
  const long = 13;
  const g = new THREE.ConeGeometry(long * Math.tan(0.44), long, 30, 1, true).rotateX(-Math.PI / 2).translate(0, 0, long / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { a: { value: 0 }, end: { value: 40 } },
    vertexShader: 'varying float vFar; varying vec3 vN; varying vec3 vV; void main(){ vFar = position.z / 13.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float vFar; varying vec3 vN; varying vec3 vV; uniform float a; uniform float end; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float z = vFar * 13.0; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62), a * e * pow(1.0 - vFar, 1.6) * smoothstep(0.0, 0.06, vFar) * (1.0 - smoothstep(end * 0.6, end, z))); }',
  }));
  m.renderOrder = 5;
  m.visible = false;
  return m;
}

/** The soft dark spot right under the feet. In the air it shows where one will come down. */
class Under {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.MultiplyBlending, premultipliedAlpha: true, uniforms: { a: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float a; void main(){ float d = 1.0 - smoothstep(0.1, 1.0, length(vUv)); gl_FragColor = vec4(mix(vec3(1.0), vec3(0.36, 0.25, 0.27), a * d), 1.0); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  move(w: Walker, a: Around) {
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const mid = a.height(w.x, w.z, w.y + 0.3);
    const up = Math.max(0, w.y - mid);
    const r = 0.62 + Math.min(0.35, up * 0.07);
    for (let j = 0, k = 0; j < 7; j++) for (let i = 0; i < 7; i++, k++) {
      const [x, z] = [w.x + (i / 3 - 1) * r, w.z + (j / 3 - 1) * r];
      const h = a.height(x, z, w.y + 0.3);
      p.setXYZ(k, x, (Math.abs(h - mid) < 0.9 ? h : mid) + 0.02, z);
    }
    p.needsUpdate = true;
    this.mesh.material.uniforms.a.value = mix(0.72, 0.4, clamp(up / 3)) * (1 - clamp((up - 12) / 10));
  }
}

// ---------- prints in the sand ----------

const MANY = 700;
/** Where somebody walked. The oldest prints are used again for new ones. */
class Prints {
  mesh: THREE.Mesh;
  private pos = new Float32Array(MANY * 4 * 3);
  private age = new Float32Array(MANY * 4);
  private k = 0;
  private stones: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  constructor() {
    const g = new THREE.BufferGeometry();
    const uv = new Float32Array(MANY * 4 * 2);
    const index: number[] = [];
    for (let i = 0; i < MANY; i++) {
      uv.set([-1, -1, 1, -1, -1, 1, 1, 1], i * 8);
      index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('much', new THREE.BufferAttribute(this.age, 1));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      vertexShader: 'attribute float much; varying vec2 vUv; varying float vMuch; varying float vD; void main(){ vUv = uv; vMuch = much; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `
        varying vec2 vUv; varying float vMuch; varying float vD;
        void main(){
          // A sole and a heel, with ribs across.
          float wide = mix(0.62, 0.86, smoothstep(-0.9, 0.5, vUv.y));
          float sole = smoothstep(1.06, 0.84, length(vec2(vUv.x / wide, (vUv.y - 0.25) / 0.72)));
          float heel = smoothstep(1.08, 0.8, length(vec2(vUv.x / 0.66, (vUv.y + 0.68) / 0.3)));
          float ribs = 0.82 + 0.18 * smoothstep(-0.2, 0.3, sin(vUv.y * 17.0));
          float a = max(sole, heel) * ribs * vMuch * smoothstep(75.0, 25.0, vD);
          gl_FragColor = vec4(mix(vec3(1.0), vec3(0.5, 0.41, 0.4), a * 0.78), 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  add(x: number, z: number, turn: number, side: number, land: (x: number, z: number) => number, much: number) {
    const a = turn + side * 0.1;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const i = this.k * 4;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([u, v], q) => {
      const px = x + c * u * 0.24 + s * v * 0.35;
      const pz = z - s * u * 0.24 + c * v * 0.35;
      this.pos.set([px, land(px, pz) + 0.035, pz], (i + q) * 3);
    });
    this.age.fill(much, i, i + 4);
    this.k = (this.k + 1) % MANY;
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.much.needsUpdate = true;
  }
  /** A small stone that somebody kicked. */
  stone(from: THREE.Vector3, v: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), paint('#8a4a34', { rough: 0.95 }));
    m.castShadow = true;
    m.position.copy(from);
    this.mesh.parent?.add(m);
    this.stones.push({ m, v: v.clone(), t: 0 });
  }
  move(dt: number, land: (x: number, z: number) => number) {
    this.stones = this.stones.filter(s => {
      s.t += dt;
      s.v.y -= 3.7 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += dt * s.v.length() * 3;
      const h = land(s.m.position.x, s.m.position.z) + 0.07;
      if (s.m.position.y < h) { s.m.position.y = h; s.v.set(s.v.x * 0.6, Math.abs(s.v.y) * 0.4, s.v.z * 0.6); }
      if (s.t < 9) return true;
      s.m.removeFromParent();
      s.m.geometry.dispose();
      return false;
    });
  }
}
