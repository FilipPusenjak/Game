// The camera that follows whoever one plays: the mouse turns it, and if nobody touches the mouse it comes round behind them.
import * as THREE from 'three';
import { clamp } from './noise';
import { outOf, type Solid } from './rules/land';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export interface Follow {
  /** what it looks at */
  at: THREE.Vector3;
  far: number;
  /** where it wants to stand, and how high. Without "yaw" it stays where it is */
  yaw?: number; pitch: number;
  /** how quickly it comes round, and how many seconds after the last touch of the mouse */
  quick: number; rest: number;
  fov: number; side?: number; near?: number;
  /** how far above the ground it stays, and how far above its goal it looks */
  floor: number; over?: number;
  solids?: Solid[];
}
export class Chase {
  yaw = 0; pitch = 0.16; calm = 9;
  private far = 4; private close = 4; private up = 0; private at = V();
  /** what is left of a small jump, when somebody gets in or out */
  private slip = V();
  constructor(private high: (x: number, z: number) => number) {}
  /** It stands somewhere else at once. */
  jump(yaw: number, pitch = 0.16) { this.yaw = yaw; this.pitch = pitch; this.calm = 9; this.at.set(1e6, 0, 0); }
  /** What the mouse does. */
  look(l: { x: number; y: number }, k: number, dt: number, lo = -0.25, hi = 1.15) {
    if (l.x || l.y) { this.calm = 0; this.yaw -= l.x * 0.0023 * k; this.pitch = clamp(this.pitch + l.y * 0.0019 * k, lo, hi); } else this.calm += dt;
  }
  move(c: THREE.PerspectiveCamera, f: Follow, dt: number) {
    const { high } = this;
    if (this.calm > f.rest) { if (f.yaw !== undefined) this.yaw += turnTo(this.yaw, f.yaw) * Math.min(1, dt * f.quick); this.pitch += (f.pitch - this.pitch) * Math.min(1, dt * Math.min(1.6, f.quick)); }
    const jump = this.at.distanceTo(f.at) > 12;
    const leap = V(this.at.x - f.at.x, 0, this.at.z - f.at.z);
    if (jump) this.slip.set(0, 0, 0); else if (leap.length() > 0.9 + dt * 40) this.slip.add(leap); else this.slip.multiplyScalar(Math.exp(-dt * 4.5));
    this.at.set(f.at.x, jump ? f.at.y : this.at.y + (f.at.y - this.at.y) * Math.min(1, dt * 9), f.at.z);
    this.far += (f.far - this.far) * Math.min(1, dt * 3.2);
    if (jump) { this.far = this.close = f.far; this.up = 0; }
    const [sn, cs, sp, cp] = [Math.sin(this.yaw), Math.cos(this.yaw), Math.sin(this.pitch), Math.cos(this.pitch)];
    const side = f.side ?? 0;
    const from = V(this.at.x + this.slip.x - cs * side, this.at.y, this.at.z + this.slip.z + sn * side);
    // Nothing solid between the eye and whoever is being followed
    let d = this.far;
    for (let i = 1; i <= 8 && f.solids; i++) { const q = (this.far * i) / 8; const [x, z, y] = [from.x - sn * cp * q, from.z - cs * cp * q, from.y + sp * q]; if (f.solids.some(s => outOf(s, x, z)[2] < 0.35 && (s.high === undefined || y < high(s.x, s.z) + s.high + 0.4))) { d = Math.max(0.9, q - this.far / 8); break; } }
    if (side && d < 2.8 && this.calm > 0.6) this.pitch += (0.72 - this.pitch) * Math.min(1, dt * 3);
    this.close += (d - this.close) * Math.min(1, dt * (d < this.close ? 14 : 3));
    d = this.close;
    c.position.set(from.x - sn * cp * d, from.y + sp * d, from.z - cs * cp * d);
    const floor = high(c.position.x, c.position.z) + f.floor;
    this.up += (Math.max(0, floor - c.position.y) - this.up) * Math.min(1, dt * 12);
    c.position.y = Math.max(c.position.y + this.up, floor - 0.1);
    c.lookAt(from.x + sn * 20 * cp, from.y - sp * 20 + (f.over ?? 0.2), from.z + cs * 20 * cp);
    c.fov += (f.fov - c.fov) * Math.min(1, dt * 3);
    c.near = f.near ?? 0.3;
    c.updateProjectionMatrix();
  }
}
