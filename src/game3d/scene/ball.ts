// A football in a third of the gravity. Whoever runs into it kicks it, and the club keeps it in play.
import { ding as sound } from '../music';
import * as THREE from 'three';
import { around } from '../rules/walk';
import { clamp } from '../rules/noise';
import type { World } from '../world';
import type { Somebody } from './people';
import type { Props } from './props';

const R = 0.42;
const FALLS = 3.7;

function makeBall(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fbf0e2';
  x.fillRect(0, 0, 256, 128);
  // Dark spots, like an old football, and smaller towards the poles of the picture.
  for (const [u, v, r] of [[32, 64, 17], [96, 64, 17], [160, 64, 17], [224, 64, 17], [64, 26, 15], [192, 26, 15], [0, 102, 15], [128, 102, 15], [256, 102, 15]]) {
    x.fillStyle = '#e4572e';
    x.beginPath();
    x.ellipse(u, v, r / Math.sin((v / 128) * Math.PI), r, 0, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }));
  m.castShadow = true;
  return m;
}

export class Ball {
  mesh = makeBall();
  at: THREE.Vector3;
  v = new THREE.Vector3();
  /** how often somebody has kicked it */
  kicks = 0;
  /** nobody of the club plays before this is true */
  live = false;
  private rest = 0;
  private wait = 0;
  private last: string | null = null;
  private axis = new THREE.Vector3();
  constructor(private w: World, props: Props, x: number, z: number, private club: Somebody[], private field: { x: number; z: number; r: number }) {
    this.at = new THREE.Vector3(x, w.land.at(x, z) + R, z);
    props.add(this.mesh, this.at.x, this.at.y, this.at.z);
    props.also(dt => this.move(dt));
  }
  kick(vx: number, vy: number, vz: number) {
    this.v.set(vx, vy, vz);
    this.at.y += 0.05;
    this.rest = 0.35;
    this.kicks++;
    sound('crate', { loud: 0.55 });
    this.w.dust.puff({ at: this.w.ground(this.at.x, this.at.z, 0.1), n: 5, spread: 1.4, size: 0.35, grows: 1.1, life: 0.8, a: 0.35, color: '#e0986a', drag: 2 });
  }
  /** Towards a place, so that it comes down there. */
  pass(x: number, z: number, high = 3.4) {
    const t = (2 * high) / FALLS;
    this.kick((x - this.at.x) / t, high, (z - this.at.z) / t);
  }
  private move(dt: number) {
    const { w, at, v } = this;
    const n = Math.max(1, Math.ceil(dt / 0.017));
    for (let i = 0; i < n; i++) this.moment(dt / n);
    const flat = Math.hypot(v.x, v.z);
    if (flat > 0.05) this.mesh.rotateOnWorldAxis(this.axis.set(v.z / flat, 0, -v.x / flat), (flat * dt) / R);
    this.mesh.position.copy(at);
    this.rest = Math.max(0, this.rest - dt);
    const me = w.me;
    const near = Math.hypot(at.x - me.x, at.z - me.z);
    const high = at.y - me.y;
    if (w.pilot.visible && this.rest === 0 && near < 1.05 && high > -0.3 && high < 2.9) {
      const speed = Math.hypot(me.vx, me.vz);
      const [dx, dz] = speed > 1 ? [me.vx / speed, me.vz / speed] : [(at.x - me.x) / (near || 1), (at.z - me.z) / (near || 1)];
      const hard = Math.max(2, speed * 1.45) * (high > 1.7 ? 1.25 : 1);
      this.last = 'you';
      this.kick(dx * hard, high > 1.7 ? 2.6 : 1.6 + speed * 0.42, dz * hard);
    }
    if (this.live) this.team(dt);
  }
  private moment(dt: number) {
    const { w, at, v } = this;
    v.y -= FALLS * dt;
    at.addScaledVector(v, dt);
    const g = w.land.at(at.x, at.z) + R;
    if (at.y < g) {
      at.y = g;
      if (v.y < -0.7) { v.y *= -0.62; if (v.y > 1) sound('tap', { loud: 0.5 }); } else v.y = 0;
      const [ux, , uz] = w.land.up(at.x, at.z);
      const k = Math.exp(-dt * (v.y > 0.5 ? 0.4 : 1.1));
      v.x = (v.x + ux * 2.2 * dt) * k;
      v.z = (v.z + uz * 2.2 * dt) * k;
    }
    // Houses, ships and the edge of the field send it back.
    for (const { w: o, base } of around(w.openLand, at.x, at.z, 1)) {
      const [dx, dz] = [at.x - o.x, at.z - o.z];
      const d = Math.hypot(dx, dz);
      const top = base + (o.top ? o.top(at.x, at.z) : o.high);
      if (d > o.r + R || at.y - R > top || d < 0.01) continue;
      const into = (v.x * dx + v.z * dz) / d;
      if (into < 0) { v.x -= (dx / d) * into * 1.7; v.z -= (dz / d) * into * 1.7; }
    }
    const f = this.field;
    const far = Math.hypot(at.x - f.x, at.z - f.z);
    if (far > f.r) { v.x -= ((at.x - f.x) / far) * 7 * dt; v.z -= ((at.z - f.z) / far) * 7 * dt; }
  }
  /** Whoever is nearest runs to the ball, and plays it to somebody else. Every other time that is the pilot. */
  private team(dt: number) {
    const { at, w } = this;
    this.wait -= dt;
    const who = [...this.club].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).find(c => c.id !== this.last) ?? this.club[0];
    if (!who) return;
    if (Math.hypot(who.x - at.x, who.z - at.z) < 1.5 && at.y - w.land.at(at.x, at.z) < 1.6 && this.rest === 0) {
      const me = w.me;
      const mine = this.kicks % 2 === 0 && w.pilot.visible && Math.hypot(me.x - at.x, me.z - at.z) < 26;
      const to = mine ? { x: me.x + me.vx * 0.8, z: me.z + me.vz * 0.8 } : this.club[(this.club.indexOf(who) + 1 + (this.kicks % Math.max(1, this.club.length - 1))) % this.club.length];
      this.last = who.id;
      who.face(to.x, to.z);
      this.pass(to.x, to.z, clamp(1.7 + Math.hypot(to.x - at.x, to.z - at.z) * 0.13, 2, 4.4));
      this.wait = 0.5;
      return;
    }
    if (this.wait > 0) return;
    this.wait = 0.45;
    who.go(at.x + this.v.x * 0.5, at.z + this.v.z * 0.5);
    for (const c of this.club) if (c !== who && !c.walking) c.face(at.x, at.z);
  }
}
