// Pressing a lid on a hole that blows: both hands hold on, the stream throws the rest about, and A and D bring one back to the middle.
// On the third hole one rides on top of the stream, high over the roofs, and presses it down with one's own weight.
import * as THREE from 'three';
import { ding } from '../music';
import type { Play } from '../play';
import { blown, lidOn } from '../leakSound';
import { easier, grip, holds, holdsOn, rideHigh, ROUGH, thrown, type Hold } from '../rules/leaks';
import { clamp, mix, smooth } from '../rules/noise';
import { heightAt, newWalker } from '../rules/walk';
import type { LeakView } from '../scene/stones';
import { makePatch } from '../scene/stones';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

/** How far up the hands are, when somebody hangs on them. */
const HANDS = 2.24;

export class Patching extends Mode<'shut' | 'off'> {
  h: Hold = grip();
  private lid = makePatch();
  private auto = holdsOn(0.12);
  private ends = 0;
  /** where the camera looks from, as an angle */
  private yaw: number;
  private shown = 0;
  private from: THREE.Vector3;
  constructor(p: Play, private view: LeakView, private o: { tries: number; seed: number; helper: string; yaw?: number; more?: (h: Hold, dt: number) => void }) {
    super(p);
    const { d, kind } = view.l;
    // A wall one sees from outside, a little from the side, and the stream comes towards the eye. On a roof one looks along with it, out over the town.
    this.yaw = kind === 'top' ? o.yaw ?? 0 : kind === 'wall' ? Math.atan2(-d[0], -d[2]) + this.clear([0.34, -0.34, 0.7, -0.7, 0]) : Math.atan2(d[0], d[2]) + this.clear([0.3, -0.3, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7, 2.3]);
    const me = p.world.me;
    this.from = V(me.x, me.y, me.z);
  }
  private eye(yaw: number) {
    const { at, l } = this.view;
    const [back, up] = l.kind === 'wall' ? [7.6, 1.5] : [6.4, 3.3];
    return V(at.x - Math.sin(yaw) * back, at.y + up, at.z - Math.cos(yaw) * back);
  }
  /** The first of these turns from which nothing stands between the eye and the hole: no parasol, no chimney, no gnome. */
  private clear(turns: number[]): number {
    const { l } = this.view;
    const base = Math.atan2(l.d[0], l.d[2]) + (l.kind === 'wall' ? Math.PI : 0);
    const free = (add: number) => {
      const from = this.eye(base + add);
      for (let k = 0; k < 0.86; k += 0.05) if (heightAt(this.w.openLand, mix(from.x, l.x, k), mix(from.z, l.z, k)) > mix(from.y, l.y + 0.5, k) - 0.35) return false;
      return true;
    };
    return turns.find(free) ?? turns[0];
  }
  begin() {
    const w = this.w;
    w.pilot.visible = true;
    w.pilot.wind = { x: 0, z: 0 };
    w.scene.add(this.lid);
    w.tidy.add(this.away);
    w.pilot.do(this.view.l.kind === 'top' ? 'surf' : 'flag');
  }
  private away = () => { this.lid.removeFromParent(); this.w.pilot.carried = null; this.w.pilot.do(''); this.w.tidy.delete(this.away); };
  end() { this.away(); }
  private get right() { return V(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }

  move(dt: number): Noise {
    const { w, view, o } = this;
    const l = view.l;
    const top = l.kind === 'top';
    if (this.answer === null && !this.ends) {
      const { right } = this.hands;
      if (right) this.pilot = false;
      const way = this.pilot ? this.auto(this.h) : right;
      // The hands need a moment to get there.
      if (this.t > (top ? 0.2 : 0.4)) this.h = holds(this.h, way, easier(ROUGH[l.kind], o.tries), o.seed + o.tries * 17, dt);
      o.more?.(this.h, dt);
      w.shake = Math.max(w.shake, (top ? 0.05 : 0.1) * (1 - this.h.done));
      if (this.h.done >= 1) {
        this.ends = 0.001;
        view.shut();
        this.lid.visible = false;
        lidOn();
        w.shake = Math.max(w.shake, 0.3);
        w.dust.puff({ at: view.at, n: 16, spread: 5, size: 0.4, grows: 1.5, life: 0.8, a: 0.4, color: '#dfeaff', drag: 3 });
      } else if (this.h.off) { this.fly(); return {}; }
    } else if (this.ends) this.ends += dt;
    this.shown += (this.h.lean - this.shown) * Math.min(1, dt * 14);
    if (top) this.rides(); else this.hangs();
    if (this.ends > (top ? 0.9 : 0.55)) this.stands();
    return { wind: 0.25 * (1 - this.h.done) };
  }

  /** Both hands on the lid, everything else in the stream. */
  private hangs() {
    const { w, view, h } = this;
    const { at, d } = view;
    const shake = Math.sin(w.time * 31) * 0.06 + Math.sin(w.time * 19) * 0.05;
    const grabs = smooth(0, 0.4, this.t);
    const falls = this.ends ? smooth(0, 0.5, this.ends) : 0;
    const feet = d.clone().addScaledVector(this.right, (this.shown * 1.25 + shake * 0.5)).add(V(0, shake + (view.l.kind === 'wall' ? 0.1 : 0), 0)).lerp(V(0, -1, 0), falls * (view.l.kind === 'wall' ? 0.96 : 0.2)).normalize();
    const y = feet.clone().negate();
    const z = V(0, -1, 0).addScaledVector(d, -0.25).addScaledVector(y, -y.dot(V(0, -1, 0).addScaledVector(d, -0.25)));
    if (z.lengthSq() < 0.01) z.copy(d).negate().addScaledVector(y, y.dot(d));
    z.normalize();
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    // The lid comes closer with every moment that one holds still.
    const gap = mix(0.55, 0.06, h.done) + Math.abs(shake) * 0.4 * (1 - h.done);
    const hands = at.clone().addScaledVector(d, gap);
    const pos = hands.clone().addScaledVector(y, -HANDS);
    const floor = heightAt(w.floor, pos.x, pos.z, at.y + 1) + 0.25;
    if (pos.y < floor) pos.y = mix(pos.y, floor, 1 - falls);
    pos.lerp(this.from, 1 - grabs);
    w.pilot.carried = { at: pos, turn };
    this.lid.position.copy(hands);
    this.lid.quaternion.copy(view.patch.quaternion);
    w.me = { ...w.me, x: pos.x, y: pos.y, z: pos.z, vx: 0, vy: 0, vz: 0, ground: true, hit: 0, sprang: false, stumble: 0 };
  }
  /** On the lid, on the top of the fountain. */
  private rides() {
    const { w, view, h } = this;
    const high = (h.done >= 1 ? 0 : rideHigh(h)) + 0.16;
    view.lid = high;
    const bob = Math.sin(w.time * 5.2) * 0.18 * clamp(high / 3);
    const pos = view.at.clone().add(V(0, high + bob, 0)).addScaledVector(this.right, this.shown * 1.15);
    if (this.t < 0.3) pos.lerp(this.from, 1 - this.t / 0.3);
    const axis = V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const tilt = new THREE.Quaternion().setFromAxisAngle(axis, this.shown * 0.62 + Math.sin(w.time * 9) * 0.05);
    w.pilot.carried = { at: pos.clone().add(V(0, 0.17, 0)), turn: tilt.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw + 0.25)) };
    this.lid.position.copy(pos);
    this.lid.quaternion.copy(tilt).multiply(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(0, 1, 0)));
    w.me = { ...w.me, x: pos.x, y: pos.y, z: pos.z, vx: 0, vy: 0, vz: 0, ground: true, hit: 0, sprang: false, stumble: 0 };
  }
  /** It sticks. Down on one's own feet. */
  private stands() {
    const { w, view } = this;
    const { l, d } = view;
    if (l.kind === 'wall') w.me = { ...newWalker(l.x + d.x * 1.6, l.z + d.z * 1.6, Math.atan2(-d.x, -d.z), w.floor) };
    else {
      const at = l.kind === 'top' ? { x: l.x, z: l.z } : { x: l.x - d.x * 1.2, z: l.z - d.z * 1.2 };
      const y = heightAt(w.floor, at.x, at.z, l.y + 2);
      w.me = { ...newWalker(w.me.x, w.me.z, l.kind === 'top' ? this.yaw : Math.atan2(d.x, d.z), { ...w.floor, walls: [] }), x: at.x, y: y + 0.02, z: at.z };
    }
    w.pilot.jumpCut();
    this.answer = 'shut';
  }
  /** It was stronger. */
  private fly() {
    const { w, view } = this;
    const { l, d } = view;
    const v = thrown(l, this.h.lean);
    const me = { ...w.me, ...v, ground: false, air: 0.2, sprung: true, wants: 0, hold: 9, cut: 0, turn: Math.atan2(v.vx, v.vz) };
    if (l.kind === 'wall') { me.x = l.x + d.x * 1.5; me.z = l.z + d.z * 1.5; me.y = heightAt(w.floor, me.x, me.z, l.y) + 0.5; }
    if (l.kind === 'roof') { me.x = l.x + d.x; me.z = l.z + d.z; me.y = l.y + 1.2; }
    w.me = me;
    view.lid = null;
    w.shake = Math.max(w.shake, 0.5);
    blown();
    ding('blown');
    this.answer = 'off';
  }

  card(): Card {
    const { h } = this;
    const to = h.lean + h.v * 0.35;
    return { kind: 'hold', lean: h.lean, done: h.done, press: this.ends || Math.abs(to) < 0.13 ? 0 : -Math.sign(to), pilot: this.pilot, helper: this.o.helper, off: h.off };
  }
  goal() { return this.view.l.kind === 'top' ? 'Press it down. Stay in the middle' : 'Hold on. Stay in the middle'; }

  shoot(shot: Shot, dt: number) {
    const { view, w } = this;
    const { l, at } = view;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    if (l.kind === 'top') {
      // High up one sees the town below the boots, and the sky behind.
      this.yaw += dt * 0.05;
      const high = clamp((w.me.y - at.y) / 11);
      const back = mix(7.5, 10.5, high);
      shot.eye = V(at.x - sin * back, w.me.y + mix(2, 1.2, high), at.z - cos * back);
      shot.aim = V(at.x + sin * 2, w.me.y + mix(1.1, -0.3, high), at.z + cos * 2);
      shot.wide = mix(50, 66, high);
      shot.speed = Math.min(60, 4 + this.t * 7);
      shot.model = 0.15;
      shot.shadows = 48;
      return;
    }
    const wall = l.kind === 'wall';
    shot.eye = this.eye(this.yaw);
    shot.aim = V(at.x + sin * (wall ? -1.6 : 1.4), at.y + (wall ? 0.1 : 0.5), at.z + cos * (wall ? -1.6 : 1.4));
    shot.wide = wall ? 44 : 54;
    shot.speed = Math.min(40, 5 + this.t * 8);
    shot.model = 0.25;
    shot.shadows = 40;
  }
}
