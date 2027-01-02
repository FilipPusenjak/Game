// Everybody who walks about. They find their own way round buildings and look busy.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { makeBiscuit, makePercival, makePerson, type Model } from './models';

const SUITS: Record<string, string> = { rosa: '#e4572e', uma: '#1f8a9c', ben: '#4f9a3f', ada: '#fffaf4', tom: '#ffb52e', noor: '#a3265f', jun: '#46506e', olga: '#c9764a' };
export interface Round { x: number; z: number; r: number }

export class Somebody {
  model: Model;
  x = 0;
  z = 0;
  turn = 0;
  speed = 3.6;
  pose = '';
  /** seconds until the pose ends by itself */
  poseFor = 0;
  private goal: { x: number; z: number } | null = null;
  private then: (() => void) | null = null;
  private step = Math.random() * 6;
  private walks = 0;
  private wait = Math.random() * 4;
  /** false while a story needs them to stay where they are */
  free = true;

  constructor(public id: string) {
    this.model = id === 'biscuit' ? makeBiscuit() : id === 'percival' ? makePercival() : makePerson(SUITS[id] ?? '#e4572e', 1 + ((id.length * 7) % 5) * 0.025);
    if (id === 'biscuit') this.speed = 4;
    this.model.visible = false;
    (this.model.userData.hit as THREE.Object3D).userData.who = this;
  }
  put(x: number, z: number, turn = this.turn) {
    this.x = x;
    this.z = z;
    this.turn = turn;
    this.goal = null;
    this.model.visible = true;
  }
  hide() { this.model.visible = false; this.goal = null; }
  go(x: number, z: number, then: (() => void) | null = null) { this.goal = { x, z }; this.then = then; }
  do(pose: string, seconds = 1e9) { this.pose = pose; this.poseFor = seconds; }
  get walking() { return this.goal !== null; }
  face(x: number, z: number) { this.turn = Math.atan2(x - this.x, z - this.z); }

  move(dt: number, time: number, land: Land, rounds: Round[], places: { x: number; z: number; work: boolean }[]) {
    if (!this.model.visible) return;
    this.poseFor -= dt;
    if (this.poseFor <= 0) this.pose = '';
    if (this.goal) {
      const dx = this.goal.x - this.x;
      const dz = this.goal.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.5) {
        this.goal = null;
        const t = this.then;
        this.then = null;
        t?.();
      } else {
        let vx = dx / d;
        let vz = dz / d;
        // Goes round whatever stands in the way.
        for (const r of rounds) {
          const ex = this.x - r.x;
          const ez = this.z - r.z;
          const e = Math.hypot(ex, ez);
          const inGoal = Math.hypot(this.goal.x - r.x, this.goal.z - r.z) < r.r;
          if (e > r.r + 2.4 || inGoal) continue;
          const k = Math.min(2.4, (r.r + 2.4 - e) * 0.8);
          const side = Math.sign(ex * vz - ez * vx) || 1;
          vx += (ex / e) * k * 0.7 + (ez / e) * side * -k;
          vz += (ez / e) * k * 0.7 + (-ex / e) * side * -k;
        }
        const l = Math.hypot(vx, vz) || 1;
        vx /= l;
        vz /= l;
        // Whoever has a long way runs.
        const pace = this.speed * (1 + Math.min(1, Math.max(0, d - 14) / 20));
        this.x += vx * pace * dt;
        this.z += vz * pace * dt;
        const want = Math.atan2(vx, vz);
        this.turn += Math.atan2(Math.sin(want - this.turn), Math.cos(want - this.turn)) * Math.min(1, dt * 8);
        this.step += dt * pace * 2.7;
      }
    } else if (this.free && places.length) {
      this.wait -= dt;
      if (this.wait <= 0) {
        const p = places[Math.floor(Math.random() * places.length)];
        const a = Math.random() * 6.283;
        const r = p.work ? 7.6 : 2 + Math.random() * 6;
        this.go(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, () => {
          this.wait = 3 + Math.random() * 7;
          if (p.work) {
            this.face(p.x, p.z);
            this.do('work', this.wait - 1);
          } else this.do(Math.random() < 0.4 ? 'look' : '', this.wait);
        });
      }
    }
    this.walks += ((this.goal ? 1 : 0) - this.walks) * Math.min(1, dt * 9);
    const m = this.model;
    m.position.set(this.x, land.at(this.x, this.z), this.z);
    m.rotation.y = this.turn;
    (m.userData.pose as (s: number, w: number, what: string, t: number) => void)(this.step, this.walks, this.goal ? '' : this.pose, time + this.id.length * 1.7);
  }
}
