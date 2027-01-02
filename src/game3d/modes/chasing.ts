// Five hens that have just found out that they can fly. One runs after them, jumps, and wears whatever one has caught as a hat.
import * as THREE from 'three';
import type { Play } from '../play';
import { chaser, dodge, grasp, lift, newRunner, scares, soar, tires, type Runner } from '../rules/chase';
import { newHen, startle, type Hen, type Yard } from '../rules/hens';
import { clamp, luck } from '../rules/noise';
import { heightAt } from '../rules/walk';
import { Bits } from '../scene/bits';
import { Flock } from '../scene/hens';
import { COLOURS, paint } from '../scene/models';
import type { Somebody } from '../scene/people';
import { caught, cluck, flutter } from '../story/wishes/sounds';
import { Walking, type Thing } from './walking';
import type { Shot } from './mode';

export interface Hunt {
  goal: string;
  /** what stands on the screen when only one is left */
  last: string;
  says: string;
  /** where they are: the middle, and how far they go */
  yard: { x: number; z: number; r: number };
  count: number;
  /** people on whose hats they may land */
  hats: () => Somebody[];
  /** "first", "fourth", "margaret", "front", "high", "hat" */
  tells: (what: string) => void;
  /** where the pilot stands at first. The hens stand in front of them */
  from: { x: number; z: number };
}
interface Sway { x: number; z: number; vx: number; vz: number }

/** A feather: a thin leaf. */
const feather = () => new THREE.SphereGeometry(0.5, 7, 4).scale(0.32, 0.05, 1);

export class Chasing extends Walking {
  flock: Flock;
  /** in the order in which they sit on the pilot's head */
  held: number[] = [];
  private runners: Runner[];
  private sways: Sway[] = [];
  private bits: Bits;
  private perch = new Map<number, { who: Somebody; left: number }>();
  private stops: (() => void)[] = [];
  private slow = 0;
  private spent = 0;
  private alone = 0;
  private noisy = 0;
  constructor(p: Play, public o: Hunt) {
    super(p, { goal: o.goal, talk: false, noBuild: true, from: { ...o.from, turn: Math.atan2(o.yard.x - o.from.x, o.yard.z - o.from.z) } });
    const w = p.world;
    const floor = w.openLand;
    const yard: Yard = {
      ...o.yard,
      // She never lands on something that is far above her.
      at: (x, z) => { const h = this.nearestTo(x, z); return heightAt(floor, x, z, h ? h.y + 0.9 : Infinity); },
      blocked: (x, z) => { const h = this.nearestTo(x, z); return !!h && Math.abs(heightAt(floor, x, z) - h.y) > 0.7; },
    };
    this.flock = new Flock(yard, o.count, 11, true);
    this.flock.size = 1.3;
    this.runners = this.flock.hens.map((_, i) => newRunner(i));
    this.flock.onFlutter = h => { flutter(0.7); cluck(0.9); this.feathers(h.x, h.y + 0.5, h.z, 5, 1); };
    this.bits = new Bits(feather(), paint(COLOURS.cream, { rough: 0.9 }), 90, w.land.at);
    this.trip.things = () => this.hens();
    this.trip.use = id => { const i = Number(id.split(':')[1]); if (Number.isInteger(i)) this.catch(i); return true; };
    this.trip.air = () => ({ lift: lift(this.held.length) });
    this.trip.pilot = chaser(() => this.flock.hens, this.flock.yard.at, () => w.floor);
  }
  private nearestTo(x: number, z: number): Hen | null {
    let best: Hen | null = null;
    let far = 9;
    for (const h of this.flock?.hens ?? []) { const d = (h.x - x) ** 2 + (h.z - z) ** 2; if (d < far) { far = d; best = h; } }
    return best;
  }
  get free() { return this.flock.hens.map((h, i) => ({ h, i })).filter(({ h }) => h.what !== 'held'); }

  begin() {
    super.begin();
    const { w, o } = this;
    // They stand about in front of whoever comes, and nobody starts inside a wall.
    const roll = luck(23);
    const ahead = w.me.turn;
    this.flock.hens.forEach((_, i) => {
      for (let k = 0; k < 30; k++) {
        const a = ahead + (i - 2) * 0.34 + (roll() - 0.5) * 0.2;
        const far = 6.5 + ((i * 2) % 5) * 2 + roll() * 1.5;
        const [x, z] = [o.from.x + Math.sin(a) * far, o.from.z + Math.cos(a) * far];
        if (heightAt(w.openLand, x, z) - w.land.at(x, z) > 0.4) continue;
        this.flock.hens[i] = { ...newHen(x, z, this.flock.yard, roll), x, z, y: w.land.at(x, z) };
        break;
      }
    });
    w.scene.add(this.flock.group, this.bits.mesh);
  }
  end() {
    super.end();
    this.stops.forEach(f => f());
    this.w.scene.remove(this.flock.group, this.bits.mesh);
  }

  move(real: number) {
    this.pace = this.slow > 0 ? 0.38 : 1;
    this.slow = Math.max(0, this.slow - real);
    const dt = real * this.pace;
    const noise = super.move(dt);
    const { w, flock } = this;
    const me = w.me;
    const speed = Math.hypot(me.vx, me.vz);
    const was = flock.hens.map(h => h.what);
    for (const { h, i } of this.free) {
      const r = this.perch.has(i) ? this.runners[i] : dodge(h, this.runners[i], me, Math.random);
      if (r !== this.runners[i]) { this.runners[i] = r; flock.onFlutter(h); }
      this.guide(h, dt);
    }
    flock.move(dt, w.time, (h, i) => (this.perch.has(i) ? [] : scares(h, this.runners[i], { x: me.x, z: me.z, speed })));
    // The first ones show at once what they have found out.
    for (const [i, t] of [[2, 0.9], [0, 1.9], [4, 2.5]]) if (this.t - dt < t && this.t >= t && !this.runners[i].flights && flock.hens[i].what !== 'held') { const h = flock.hens[i]; startle(h, me.x, me.z, 0.9, flock.yard, Math.random); flock.onFlutter(h); }
    this.runners = this.runners.map((r, i) => tires(r, was[i], flock.hens[i].what, dt));
    this.sit(dt);
    this.stack(dt);
    this.bits.move(dt);
    for (const { h, i } of this.free) {
      const k = grasp(h, me);
      if (k === 'sure' && this.answer === null) { this.catch(i); break; }
      // She is in the air, so is the pilot, and both have all the time in the world.
      const d = Math.hypot(h.x - me.x, h.z - me.z);
      if (h.what === 'flies' && !me.ground && d < 5 && Math.abs(h.y - me.y - 1) < 3 && this.slow <= 0 && this.spent <= 0) { this.slow = 0.9; this.spent = 3; }
      if (h.what === 'flies' && h.y > me.y + 2.6 && d < 8) this.o.tells('high');
      if (was[i] !== 'flies' && h.what === 'flies') { soar(h, this.runners[i]); if (d < 7) this.o.tells('front'); }
    }
    this.spent = Math.max(0, this.spent - real);
    this.noisy -= dt;
    if (this.noisy < 0) { this.noisy = 1.2 + Math.random() * 2.4; if (this.free.length) cluck(Math.random() * 0.5); }
    this.calls(dt);
    return noise;
  }
  /** Houses are hard. She sees them late, turns round in the air, and looks for a hat to land on. */
  private guide(h: Hen, dt: number) {
    if (h.what !== 'flies') return;
    const floor = this.w.openLand;
    const ahead = heightAt(floor, h.x + h.vx * 0.35, h.z + h.vz * 0.35);
    if (ahead > h.y + 0.9) { h.vx *= -0.7; h.vz *= -0.7; h.turn += Math.PI; h.vy = Math.max(h.vy, 1); cluck(1); return; }
    if (h.vy > 0) return;
    for (const s of this.o.hats()) {
      const [dx, dz] = [s.x - h.x, s.z - h.z];
      const d = Math.hypot(dx, dz);
      const top = s.model.position.y + 2;
      if (d > 4.5 || h.y < top || [...this.perch.values()].some(q => q.who === s)) continue;
      h.vx += (dx / (d || 1)) * 5 * dt;
      h.vz += (dz / (d || 1)) * 5 * dt;
      if (d < 0.7 && h.y < top + 0.7) { this.perch.set(this.flock.hens.indexOf(h), { who: s, left: 4.5 }); Object.assign(h, { what: 'stands', left: 9, vx: 0, vy: 0, vz: 0 }); cluck(0.6); this.o.tells('hat'); }
      return;
    }
  }
  /** On somebody's hat. They do not dare to move. */
  private sit(dt: number) {
    for (const [i, q] of this.perch) {
      const h = this.flock.hens[i];
      q.left -= dt;
      if (h.what === 'held') { this.perch.delete(i); continue; }
      Object.assign(h, { x: q.who.x, z: q.who.z, y: q.who.model.position.y + 1.98, what: h.what === 'pecks' ? 'pecks' : 'stands', left: 1 });
      if (q.left > 0) continue;
      this.perch.delete(i);
      startle(h, h.x - Math.sin(h.turn), h.z - Math.cos(h.turn), 0.5, this.flock.yard, Math.random);
    }
  }
  /** What one has caught sits on one's head, one on top of the other, and the tower has its own ideas in every bend. */
  private stack(dt: number) {
    const me = this.w.me;
    const top = me.y + me.soft + 1.92;
    let [x, z] = [me.x, me.z];
    this.held.forEach((i, k) => {
      const s = this.sways[k];
      const [wx, wz] = [-me.vx * 0.03 * (k + 1), -me.vz * 0.03 * (k + 1)];
      const stiff = 70 - k * 9;
      s.vx += ((wx - s.x) * stiff - s.vx * 5) * dt;
      s.vz += ((wz - s.z) * stiff - s.vz * 5) * dt;
      s.x = clamp(s.x + s.vx * dt, -0.5, 0.5);
      s.z = clamp(s.z + s.vz * dt, -0.5, 0.5);
      x = me.x + s.x; z = me.z + s.z;
      this.flock.place(i, x, top + k * 0.72 + (me.ground ? 0 : 0.05), z, me.turn + Math.sin(k * 2.1) * 0.5);
      this.flock.hens[i].alarm = me.ground ? 0.2 : 1;
    });
  }
  catch(i: number) {
    const h = this.flock.hens[i];
    if (h.what === 'held' || this.answer !== null) return;
    const { w, o } = this;
    const air = !w.me.ground || h.what === 'flies';
    this.perch.delete(i);
    this.flock.take(i);
    this.held.push(i);
    this.sways.push({ x: h.x - w.me.x, z: h.z - w.me.z, vx: 0, vz: 0 });
    this.feathers(h.x, h.y + 0.5, h.z, air ? 26 : 14, 2.2);
    caught();
    this.slow = air ? 0.7 : 0.25;
    w.shake = Math.max(w.shake, 0.12);
    w.pilot.do('cheer', 0.9);
    this.alone = 0;
    const n = this.held.length;
    if (n === 1) o.tells('first');
    if (n === o.count - 1) o.tells('fourth');
    if (n === o.count) { o.tells('margaret'); this.stops.push(() => {}); this.answer = 'all'; }
  }
  private feathers(x: number, y: number, z: number, n: number, fast: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      this.bits.add({ x, y: y + Math.random() * 0.4, z, vx: Math.cos(a) * fast * Math.random(), vy: 0.6 + Math.random() * fast, vz: Math.sin(a) * fast * Math.random(), size: 0.14 + Math.random() * 0.12, color: ['#fffaf2', '#fffaf2', '#f2d3a0', '#8a4a2c', '#4a3a44'][i % 5], life: 5, sways: 0.7, falls: 0.7, drag: 1.4 });
    }
  }
  /** Nobody hunts hens all day. After a while they come by themselves, and look as if that had been their idea. */
  private calls(dt: number) {
    if (this.pilot) return;
    this.alone += dt;
    if (this.alone < 24) return;
    const me = this.w.me;
    const q = this.free.filter(({ h }) => h.what !== 'flies').sort((a, b) => (a.h.x - me.x) ** 2 + (a.h.z - me.z) ** 2 - (b.h.x - me.x) ** 2 - (b.h.z - me.z) ** 2)[0];
    if (!q) return;
    this.runners[q.i] = { flights: 9, rests: 2, flaps: 0 };
    const [dx, dz] = [me.x - q.h.x, me.z - q.h.z];
    const d = Math.hypot(dx, dz);
    if (d < 1.2) return;
    if (heightAt(this.w.openLand, q.h.x, q.h.z) - this.w.land.at(q.h.x, q.h.z) > 0.6) { startle(q.h, q.h.x - dx, q.h.z - dz, 0.3, this.flock.yard, Math.random); return; }
    Object.assign(q.h, { what: 'walks', turn: Math.atan2(dx, dz), left: 0.5 });
  }
  private hens(): Thing[] {
    const me = this.w.me;
    return this.free.map(({ h, i }) => ({ id: `hen:${i}`, x: h.x, z: h.z, y: Math.abs(h.y - this.w.me.y) < 2.4 ? this.w.me.y : h.y, r: 2.5, says: this.o.says, lamp: Math.hypot(h.x - me.x, h.z - me.z) > 13 ? 'blue' as const : undefined, high: 2 + Math.max(0, h.y - this.w.me.y) }));
  }

  goal() {
    const n = this.held.length;
    return n === this.o.count - 1 ? this.o.last : n ? `${this.o.goal}: ${n}` : this.o.goal;
  }
  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    // The tower on one's head belongs into the picture.
    const k = this.held.length;
    shot.aim.y += k * 0.16;
    shot.eye.y += k * 0.2;
    if (this.slow > 0) shot.wide -= 7;
  }
}
