// Bringing a ship down by hand.
import * as THREE from 'three';
import { play as sound } from '../../ui/sound/player';
import { autopilot, fly, heightOver, landingStars, newFlight, type Flight, type Hands, type Pad } from '../rules/flight';
import { PAD } from '../rules/land';
import { clamp, mix, smooth } from '../rules/noise';
import type { Line } from '../flow';
import type { Play } from '../play';
import type { CardOf } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

export interface Trip {
  pad?: Pad;
  from?: Partial<Flight>;
  /** said once: when the legs come out, when the ring is far away, when the fuel is low */
  legs?: Line; side?: Line; fuel?: Line;
  goal?: string;
  /** the ship that flies, if it is not the first one */
  more?: (f: Flight, dt: number) => void;
}
export interface Landed { how: 'down' | 'far' | 'broken'; stars: number; speed: number; off: number; /** seconds in the air */ time: number }

export class Landing extends Mode<Landed> {
  protected pad: Pad;
  /** the white ring under the ship, and the thread up to it */
  protected shadow = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85, depthWrite: false }));
  protected thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.35 }));
  protected from: Flight;
  constructor(p: Play, protected trip: Trip = {}) {
    super(p);
    this.pad = trip.pad ?? PAD;
    this.from = { ...newFlight(this.pad), ...trip.from };
  }
  begin() {
    const w = this.w;
    w.f = { ...this.from };
    w.legs = w.hatch = 0;
    w.hatchOpens = false;
    w.shipTurn = Math.atan2(-this.pad.x, -this.pad.z);
    w.ship.visible = true;
    w.target.visible = true;
    w.target.position.set(this.pad.x, w.land.at(this.pad.x, this.pad.z), this.pad.z);
    this.thread.frustumCulled = false;
    w.scene.add(this.shadow, this.thread);
  }
  end() {
    this.w.scene.remove(this.shadow, this.thread);
  }
  /** The camera always looks along the way from where the ship began to the ring, so the keys never change their direction. */
  protected heading() {
    const [dx, dz] = [this.pad.x - this.from.x, this.pad.z - this.from.z];
    const d = Math.hypot(dx, dz) || 1;
    return { fx: dx / d, fz: dz / d };
  }
  protected auto(f: Flight): Hands { return autopilot(f, this.w.land, this.pad); }
  /** A push of the wind as one sees it on the screen: to the right and upwards. */
  protected onScreen(x: number, z: number) {
    const { fx, fz } = this.heading();
    return { x: -x * fz + z * fx, y: x * fx + z * fz };
  }

  /** After every small step of the flight. */
  protected every(_f: Flight): void {}

  move(dt: number): Noise {
    const w = this.w;
    const h = this.hands;
    const { fx, fz } = this.heading();
    const real = dt * this.pace;
    const n = Math.max(1, Math.ceil(real / 0.0167));
    if (!this.answer) for (let i = 0; i < n && w.f.how === 'flying'; i++) {
      const own = { engine: h.is('Space') || h.held ? 1 : 0, x: fx * h.ahead - fz * h.right, z: fz * h.ahead + fx * h.right };
      w.f = fly(w.f, this.pilot ? this.auto(w.f) : own, w.land, real / n, this.pad);
      this.every(w.f);
    }
    const f = w.f;
    const high = heightOver(f, w.land);
    const { talk } = this.p;
    if (high < 62) {
      w.legs = Math.min(1, w.legs + dt * 0.8);
      if (this.trip.legs) talk.once('legs', this.trip.legs, 3);
    }
    if (this.trip.side && high < 120 && Math.hypot(f.x - this.pad.x, f.z - this.pad.z) > 60) talk.once('side', this.trip.side, 3.5);
    if (this.trip.fuel && f.fuel < 0.25) talk.once('fuel', this.trip.fuel, 4);
    if (f.burn > 0.1 && high < 46) {
      const k = f.burn * (1 - high / 46);
      if (Math.random() < k * dt * 90) {
        const a = Math.random() * 6.283;
        w.dust.puff({ at: w.ground(f.x + Math.cos(a) * 3, f.z + Math.sin(a) * 3, 0.5), speed: V(Math.cos(a) * 24 * k, 2.5, Math.sin(a) * 24 * k), n: 2, spread: 3, size: 2.5, grows: 8, life: 1.7, a: 0.34, color: '#e0986a', drag: 1.3 });
      }
    }
    if (f.burn > 0.2 && Math.random() < dt * 40) w.dust.puff({ at: V(f.x, f.y - 7, f.z), speed: V(f.vx, f.vy - 26, f.vz), spread: 2, size: 2, grows: 4, life: 0.9, a: 0.16, color: '#fff0e0', drag: 1 });
    if (f.burn > 0.3) w.shake = Math.max(w.shake, 0.12);
    if (f.how !== 'flying' && !this.answer) this.down();
    this.marks();
    this.trip.more?.(f, dt);
    return { fire: f.burn, wind: clamp(Math.abs(f.vy) / 50) * 0.5 };
  }

  protected stars(hit: NonNullable<Flight['hit']>, _time: number) { return landingStars(hit); }
  protected down() {
    const w = this.w;
    const f = w.f;
    const hit = f.hit!;
    if (f.how === 'broken') {
      w.flashes = 1;
      w.shake = 2.4;
      sound('bigLoss');
      w.dust.puff({ at: V(f.x, f.y + 3, f.z), n: 130, spread: 30, size: 5, grows: 12, life: 2.6, color: '#c9683e', a: 0.7, drag: 2 });
      w.dust.puff({ at: V(f.x, f.y + 3, f.z), n: 60, spread: 22, size: 3, grows: 7, life: 1.2, color: '#ffc06a', a: 0.9, drag: 2 });
      w.ship.visible = false;
    } else {
      sound('land');
      w.shake = 0.3 + hit.speed * 0.16;
      w.dust.puff({ at: V(f.x, f.y + 0.5, f.z), n: 90, spread: 24, size: 4, grows: 8, life: 2.4, color: '#e0986a', a: 0.5, drag: 1.6 });
      w.shipTurn = Math.atan2(-f.x, -f.z);
    }
    const how = f.how as Landed['how'];
    this.answer = { how, stars: how === 'broken' ? 0 : how === 'far' ? 1 : this.stars(hit, f.time), speed: hit.speed, off: hit.off, time: f.time };
  }

  protected marks() {
    const w = this.w;
    const f = w.f;
    this.shadow.visible = this.thread.visible = f.how === 'flying';
    if (!this.shadow.visible) return;
    const g = w.land.at(f.x, f.z);
    this.shadow.position.set(f.x, g + 0.5, f.z);
    this.shadow.material.color.set(Math.hypot(f.x - this.pad.x, f.z - this.pad.z) < this.pad.r ? '#7be06a' : '#ffffff');
    this.shadow.scale.setScalar(1 + (f.y - g) * 0.013);
    const p = this.thread.geometry.attributes.position as THREE.BufferAttribute;
    p.setXYZ(0, f.x, g + 0.4, f.z);
    p.setXYZ(1, f.x, f.y, f.z);
    p.needsUpdate = true;
  }

  shoot(shot: Shot, _dt = 0) {
    const f = this.w.f;
    const high = heightOver(f, this.w.land);
    const { fx, fz } = this.heading();
    const k = smooth(8, 130, high);
    const back = mix(37, 48, k);
    shot.eye = V(f.x - fx * back, f.y + mix(25, 40, k), f.z - fz * back);
    // The eye goes to the ring while the ship is high, and to the ship when it is low.
    shot.aim = V(mix(f.x, this.pad.x, 0.3 * k), mix(f.y + 4, (f.y + 6) * 0.7, k), mix(f.z, this.pad.z, 0.3 * k));
    shot.speed = 4.5;
    shot.wide = 52;
    shot.model = 0.15;
    shot.shadows = 130;
    shot.light = V(mix(f.x, this.pad.x, 0.5), 0, mix(f.z, this.pad.z, 0.5));
  }

  goal() { return this.trip.goal ?? 'Land softly inside the ring'; }
  card(): CardOf<'flight'> {
    const f = this.w.f;
    const high = heightOver(f, this.w.land);
    const falls = Math.max(0, -f.vy);
    return {
      kind: 'flight', high, sink: falls, side: Math.hypot(f.vx, f.vz), off: Math.hypot(f.x - this.pad.x, f.z - this.pad.z), fuel: f.fuel,
      // The engine needs this far to stop the fall, and people need a moment to think.
      burn: falls > 3.5 && high < ((falls * falls) / (2 * 7.2)) * 1.3 + falls * 0.45 + 2, pilot: this.pilot,
    };
  }
}
