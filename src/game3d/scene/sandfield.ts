// Sand that one can dig in, as one sees it: a net over the ground that sinks, lumps that fly, and a shovel.
import * as THREE from 'three';
import { Drift, MANY, NET } from '../rules/digging';
import { smooth } from '../rules/noise';
import { V, type World } from '../world';
import { pureSand } from './townView';
import { COLOURS, glue, paint, put } from './models';
import { ball, box, can } from './shapes';

const LUMPS = 700;
interface Lump { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; spin: number; low: number }
const SAND = '#9c6240';
/** Dust with the sun behind it. */
export const LIT = '#f0a46c';

export class SandField {
  drifts: Drift[] = [];
  private nets = new Map<Drift, THREE.Mesh>();
  private lumps: Lump[] = [];
  private mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private stop: () => void;
  constructor(private w: World) {
    this.mesh = new THREE.InstancedMesh(ball(0.09, 7), paint(SAND, { rough: 1 }), LUMPS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    w.scene.add(this.mesh);
    this.stop = w.also(dt => this.move(dt));
    w.tidy.add(this.remove);
  }
  add(d: Drift) {
    const g = new THREE.PlaneGeometry((MANY - 1) * NET, (MANY - 1) * NET, MANY - 1, MANY - 1).rotateX(-Math.PI / 2);
    pureSand(g);
    const mesh = new THREE.Mesh(g, this.w.town.sandPaint);
    mesh.position.set(d.mid.x, 0, d.mid.z);
    mesh.receiveShadow = mesh.castShadow = true;
    this.w.scene.add(mesh);
    this.drifts.push(d);
    this.nets.set(d, mesh);
    this.shape(d);
  }
  /** All the sand that lies here. Between two neighbours there is some of both. */
  under(x: number, z: number): Drift[] { return this.drifts.filter(d => Math.abs(x - d.mid.x) < 10.2 && Math.abs(z - d.mid.z) < 10.2); }
  /** How high the sand is here, far below the ground where there is none. */
  at = (x: number, z: number) => {
    let h = -999;
    for (const d of this.drifts) if (Math.abs(x - d.mid.x) < 10.4 && Math.abs(z - d.mid.z) < 10.4) h = Math.max(h, d.at(x, z));
    return h;
  };
  /** Sand flies. "way" is where most of it goes. */
  throws(at: THREE.Vector3, way: THREE.Vector3, much: number, spread = 2) {
    const n = Math.min(110, Math.ceil(much * 34));
    for (let i = 0; i < n; i++) {
      if (this.lumps.length >= LUMPS) this.lumps.shift();
      const r = () => (Math.random() - 0.5) * 2;
      this.lumps.push({ x: at.x + r() * 0.5, y: at.y + Math.random() * 0.4, z: at.z + r() * 0.5, vx: way.x + r() * spread, vy: way.y * (0.6 + Math.random() * 0.6) + Math.random(), vz: way.z + r() * spread, size: 0.22 + Math.random() ** 4 * 1.2, spin: Math.random() * 9, low: 0 });
    }
    this.w.dust.puff({ at, n: Math.min(14, Math.ceil(much * 5)), speed: way.clone().multiplyScalar(0.7), spread: spread * 0.8, size: 0.6, grows: 2, life: 1.3, a: 0.42, color: LIT, falls: 1.4, drag: 1 });
  }
  private shape(d: Drift) {
    const g = this.nets.get(d)!.geometry;
    const p = g.attributes.position as THREE.BufferAttribute;
    const q = g.attributes.normal as THREE.BufferAttribute;
    const { h } = d;
    for (let k = 0; k < h.length; k++) p.setY(k, h[k]);
    for (let j = 0; j < MANY; j++) for (let i = 0; i < MANY; i++) {
      const k = j * MANY + i;
      const dx = h[i ? k - 1 : k] - h[i < MANY - 1 ? k + 1 : k];
      const dz = h[j ? k - MANY : k] - h[j < MANY - 1 ? k + MANY : k];
      const l = Math.hypot(dx, dz, NET * 2);
      q.setXYZ(k, dx / l, (NET * 2) / l, dz / l);
    }
    p.needsUpdate = q.needsUpdate = true;
    d.moved = false;
  }
  private move(dt: number) {
    for (const d of this.drifts) { d.settle(dt); if (d.moved) this.shape(d); }
    const { land } = this.w;
    const eye = this.w.stage.camera.position;
    this.lumps = this.lumps.filter(l => {
      l.vy -= 5.2 * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.z += l.vz * dt;
      return l.vy > 0 || l.y > Math.max(land.at(l.x, l.z), this.at(l.x, l.z)) - 0.1;
    });
    this.lumps.forEach((l, i) => {
      // Right in front of the camera a grain would be a rock.
      const s = l.size * smooth(3, 7, Math.hypot(l.x - eye.x, l.y - eye.y, l.z - eye.z));
      this.m.makeRotationY(l.spin + l.y).scale(V(s, s * 0.8, s)).setPosition(l.x, l.y, l.z);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.count = this.lumps.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  remove = () => {
    this.stop();
    this.w.tidy.delete(this.remove);
    for (const m of this.nets.values()) { m.removeFromParent(); m.geometry.dispose(); }
    this.mesh.removeFromParent();
    this.mesh.dispose();
  };
}

export function makeShovel(): THREE.Group {
  const g = new THREE.Group();
  put(g, can(0.045, 0.045, 1.25, 8), paint('#c98f56', { rough: 0.7 }), { y: -0.2 });
  put(g, box(0.34, 0.07, 0.08, 0.03), paint(COLOURS.dark), { y: 0.44 });
  put(g, box(0.46, 0.5, 0.06, 0.05), paint(COLOURS.orange, { rough: 0.4 }), { y: -0.98, rx: -0.16 });
  glue(g);
  return g;
}

/** What they made in the dark, small enough to be held in two hands. */
const MADE: Record<string, (g: THREE.Group) => void> = {
  // Something green, in a soup bowl.
  rosa: g => {
    put(g, can(0.3, 0.17, 0.2, 18), paint(COLOURS.cream, { rough: 0.35 }), { y: 0.1 });
    put(g, can(0.27, 0.27, 0.04, 18), paint('#4a2c22', { rough: 1 }), { y: 0.19 });
    put(g, can(0.022, 0.03, 0.34, 7), paint('#8fd44a', { glow: 0.25 }), { y: 0.36 });
    for (const s of [-1, 1]) put(g, ball(0.16, 12), paint('#6ad13a', { glow: 0.35, rough: 0.5 }), { x: s * 0.15, y: 0.55, rz: s * 0.5, s: [1.1, 0.24, 0.62] });
  },
  haddads: g => {
    put(g, ball(0.42, 16), paint('#d18a3c', { rough: 0.75 }), { y: 0.24, s: [1.5, 0.72, 0.95] });
    for (const x of [-0.3, 0, 0.3]) put(g, box(0.07, 0.05, 0.42, 0.02), paint('#f6d9a4', { rough: 0.9 }), { x, y: 0.52, ry: 0.5 });
  },
  lindqvists: g => {
    const wood = paint('#c98f56', { rough: 0.7 });
    put(g, box(0.62, 0.07, 0.58, 0.02), wood, { y: 0.42 });
    for (const x of [-0.26, 0.26]) { put(g, box(0.07, 0.42, 0.07, 0.02), wood, { x, y: 0.2, z: 0.24 }); put(g, box(0.07, 1.02, 0.07, 0.02), wood, { x, y: 0.5, z: -0.25 }); }
    for (const y of [0.68, 0.9]) put(g, box(0.56, 0.11, 0.05, 0.02), wood, { y, z: -0.25 });
  },
  engineers: g => {
    for (const s of [-1, 1]) {
      put(g, can(0.25, 0.25, 0.12, 22), paint(s < 0 ? COLOURS.teal : COLOURS.gold, { rough: 0.35 }), { x: s * 0.28, y: 0.3, rx: Math.PI / 2 });
      put(g, can(0.2, 0.2, 0.13, 22), paint(COLOURS.cream, { glow: 0.15 }), { x: s * 0.28, y: 0.3, z: 0.01, rx: Math.PI / 2 });
      put(g, box(0.03, 0.15, 0.02, 0.01), paint(COLOURS.dark), { x: s * 0.28, y: 0.36, z: 0.085 });
      put(g, box(0.1, 0.03, 0.02, 0.01), paint(COLOURS.dark), { x: s * 0.28 + 0.04, y: 0.3, z: 0.085 });
    }
  },
  football: g => { for (let i = 0; i < 9; i++) put(g, ball(0.16, 9), paint(['#e4572e', '#fbf0e2', '#1f8a9c', '#ffc54a'][i % 4], { rough: 1 }), { x: Math.sin(i * 2.4) * 0.17, y: 0.3 + (i / 9 - 0.5) * 0.36, z: Math.cos(i * 2.4) * 0.17 }); },
  bees: g => { put(g, can(0.15, 0.16, 0.26, 14), paint('#ffb02e', { glow: 0.5, rough: 0.2 }), { y: 0.15 }); put(g, can(0.17, 0.17, 0.07, 14), paint(COLOURS.cream), { y: 0.31 }); },
  night: g => { for (let i = 0; i < 3; i++) put(g, box(0.8, 0.1, 0.56, 0.04), paint(['#7b3fc4', '#fbf0e2', '#e4572e'][i], { rough: 1 }), { y: 0.1 + i * 0.1 }); },
};
export function madeInTheDark(household: string): THREE.Group | null {
  const make = MADE[household];
  if (!make) return null;
  const g = new THREE.Group();
  make(g);
  glue(g);
  return g;
}
