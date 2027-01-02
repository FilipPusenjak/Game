// Sitting on a bench. One may look about, and throw pebbles down the slope. Nothing else is to be done here.
import * as THREE from 'three';
import type { Play } from '../play';
import { clamp, mix, smooth } from '../rules/noise';
import { paint } from '../scene/models';
import { toss, tock } from '../story/wishes/sounds';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

interface Pebble { x: number; y: number; z: number; vx: number; vy: number; vz: number; hops: number; rests: boolean; mesh: THREE.Mesh }
export interface Seat {
  x: number; z: number;
  /** where the two on the bench look */
  turn: number;
  /** two things that one can look at from here, as directions: the camera goes from the first to the second and then sees both */
  first: number; second: number; rise: number;
  /** for so many seconds nothing is explained */
  quiet: number;
  goal: (best: number) => string | null;
  /** for a throw that was really good */
  far: () => void;
}
const FALLS = 3.7;

export class Sitting extends Mode<string> {
  private yaw = 0;
  private tip = 0;
  private alone = 9;
  private arm = 0;
  private thrown: Pebble[] = [];
  private best = 0;
  private sitsIn = 0;
  constructor(p: Play, private o: Seat) { super(p); }
  end() { this.thrown.forEach(s => this.w.scene.remove(s.mesh)); }
  press(code: string) { if ((code === 'KeyE' || code === 'KeyF') && !this.p.talk.busy && this.t > 1) this.answer = 'up'; }
  drag(dx: number, dy: number) {
    this.yaw = clamp(this.yaw - dx * 0.004, -1.5, 1.5);
    this.tip = clamp(this.tip + dy * 0.0025, -0.35, 0.3);
    this.alone = 0;
  }
  private fling() {
    const { w, o } = this;
    const hard = 0.25 + this.arm * 0.75;
    this.arm = 0;
    const way = o.turn + this.yaw * 0.6 + (Math.random() - 0.5) * 0.12;
    const s = 4 + hard * 8.5;
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + Math.random() * 0.05, 0), paint('#7a4a38', { rough: 0.9 }));
    mesh.castShadow = true;
    const at = V(o.x, w.land.at(o.x, o.z) + 2, o.z).add(V(Math.sin(way) * 0.9 - Math.cos(way) * 0.6, 0, Math.cos(way) * 0.9 + Math.sin(way) * 0.6));
    this.thrown.push({ x: at.x, y: at.y, z: at.z, vx: Math.sin(way) * s, vy: 2.5 + hard * 2.6, vz: Math.cos(way) * s, hops: 0, rests: false, mesh });
    w.scene.add(mesh);
    if (this.thrown.length > 24) w.scene.remove(this.thrown.shift()!.mesh);
    w.pilot.do('wave', 0.4);
    this.sitsIn = 0.4;
    toss();
  }
  move(dt: number): Noise {
    const { w, hands: h, o } = this;
    this.alone = h.dragging ? 0 : this.alone + dt;
    if (this.sitsIn > 0 && (this.sitsIn -= dt) <= 0) w.pilot.do('sit');
    const holds = h.is('Space') && !this.p.talk.busy && this.t > 1;
    if (holds) this.arm = Math.min(1, this.arm + dt / 1.1);
    else if (this.arm > 0) this.fling();
    for (const s of this.thrown) {
      if (s.rests) continue;
      s.vy -= FALLS * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.mesh.rotation.x += dt * 9; s.mesh.rotation.z += dt * 6;
      const g = w.land.at(s.x, s.z) + 0.07;
      if (s.y < g) {
        // It hops down the slope, and every hop is a little smaller.
        const n = V(...w.land.up(s.x, s.z));
        const v = V(s.vx, s.vy, s.vz);
        const into = v.dot(n);
        v.addScaledVector(n, -1.55 * into).multiplyScalar(0.74);
        [s.vx, s.vy, s.vz] = [v.x, v.y, v.z];
        s.y = g;
        if (into < -0.5) { s.hops++; tock(clamp(-into / 7), s.hops); w.dust.puff({ at: V(s.x, g, s.z), speed: V(v.x * 0.15, 0.5, v.z * 0.15), spread: 0.3, size: 0.25, grows: 1.4, life: 0.8, a: 0.4, color: '#d98a5c', drag: 2 }); }
        if (v.length() < 0.7 || s.hops > 26) {
          s.rests = true;
          const far = Math.hypot(s.x - o.x, s.z - o.z);
          this.best = Math.max(this.best, far);
          if (far > 60) o.far();
        }
      }
      s.mesh.position.set(s.x, s.y, s.z);
    }
    return { wind: 0.12 };
  }
  goal() { return this.best ? this.o.goal(Math.round(this.best)) : null; }
  card(): Card {
    // While the sun goes down, there is nothing to read.
    const hints: [string, string][] = this.t > this.o.quiet || this.best ? [['Space', 'hold it, and throw a pebble'], ['drag', 'look round'], ['E', 'get up']] : [['E', 'get up']];
    return { kind: 'hand', hints, bar: this.arm || null, pilot: null, helper: '', mine: '' };
  }
  shoot(shot: Shot, dt: number) {
    const { o, t, w } = this;
    if (this.alone > 4) { const k = 1 - Math.exp(-0.5 * dt); this.yaw -= this.yaw * k; this.tip -= this.tip * k; }
    // First to the town, then to the star, and then back until both are in the picture.
    const look = mix(mix(o.first, o.second, smooth(3.5, 9, t)), (o.first + o.second) / 2, smooth(13, 19, t));
    const a = look + this.yaw;
    const back = mix(6.3, 7, smooth(3.5, 9, t));
    const y = w.land.at(o.x, o.z);
    shot.eye = V(o.x - Math.sin(a) * back, y + 2.5, o.z - Math.cos(a) * back);
    shot.eye.y = Math.max(shot.eye.y, w.land.at(shot.eye.x, shot.eye.z) + 0.8);
    const up = mix(-0.02, o.rise, smooth(3.5, 9, t) * (1 - smooth(13, 19, t) * 0.55)) - this.tip;
    shot.aim = V(shot.eye.x + Math.sin(a) * 30, shot.eye.y + up * 30, shot.eye.z + Math.cos(a) * 30);
    shot.wide = mix(44, 54, smooth(13, 19, t));
    shot.model = 0.15;
    shot.shadows = 30;
    shot.light = V(o.x, y, o.z);
    shot.speed = t < 0.3 ? 4000 : 2.4;
  }
}
