// Small solid things that fly about and fall slowly: crumbs of dust, drops of soup, carrots, feathers, splinters of ice.
// All of one kind are one drawing.
import * as THREE from 'three';

export interface Bit {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  size?: number;
  color?: string;
  /** seconds until it is gone */
  life?: number;
  /** a feather swings on its way down */
  sways?: number;
  falls?: number;
  drag?: number;
}
interface Flying extends Required<Bit> { age: number; rx: number; ry: number; rz: number; spin: number; rests: boolean }

export class Bits {
  mesh: THREE.InstancedMesh;
  private all: (Flying | null)[];
  private next = 0;
  private c = new THREE.Color();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  constructor(g: THREE.BufferGeometry, paint: THREE.Material, private many = 80, private ground: ((x: number, z: number) => number) | null = null) {
    this.mesh = new THREE.InstancedMesh(g, paint, many);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.all = Array.from({ length: many }, () => null);
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < many; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c.set('#fff')); }
  }
  add(b: Bit) {
    const i = this.next;
    this.next = (i + 1) % this.many;
    const r = () => Math.random() * 6.283;
    this.all[i] = { vx: 0, vy: 0, vz: 0, size: 0.1, color: '#ffffff', life: 2.5, sways: 0, falls: 3.7, drag: 0.1, ...b, age: 0, rx: r(), ry: r(), rz: r(), spin: (Math.random() - 0.5) * 7, rests: false };
    this.mesh.setColorAt(i, this.c.set(this.all[i]!.color));
    this.mesh.instanceColor!.needsUpdate = true;
  }
  move(dt: number) {
    for (let i = 0; i < this.many; i++) {
      const b = this.all[i];
      if (!b) continue;
      b.age += dt;
      if (b.age > b.life) { this.all[i] = null; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); continue; }
      if (!b.rests) {
        const k = Math.exp(-b.drag * dt);
        b.vx *= k; b.vz *= k;
        b.vy = (b.vy - b.falls * dt) * (b.vy < 0 ? k : 1);
        const s = b.sways ? Math.sin(b.age * 3.1 + b.rx) * b.sways : 0;
        b.x += (b.vx + s) * dt;
        b.y += b.vy * dt;
        b.z += (b.vz + s * Math.cos(b.ry)) * dt;
        b.rx += b.spin * dt * (b.sways ? 0.3 : 1);
        b.rz += b.spin * 0.7 * dt * (b.sways ? 0.3 : 1);
        const g = this.ground?.(b.x, b.z) ?? -1e9;
        if (b.y < g + b.size * 0.4) { b.y = g + b.size * 0.4; if (b.vy < -2 && !b.sways) { b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; } else b.rests = true; }
      }
      const s = b.size * Math.min(1, (b.life - b.age) * 2.5, b.age * 14);
      this.m.compose(new THREE.Vector3(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(b.rx, b.ry, b.rz)), new THREE.Vector3(s, s, s));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
