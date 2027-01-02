// Once, and only once, one is Percival: three metres tall, under a top hat, with sand in the joints and all the time that there is.
// W walks along the dark street. One can look about, raise one's hat to whoever is still up, and there is a broom that leans crooked.
import * as THREE from 'three';
import { creak, stepOf } from '../darkSound';
import { ding } from '../music';
import type { Play } from '../play';
import { strollAt, type Stroll } from '../rules/dark';
import { clamp, mix, smooth } from '../rules/noise';
import { Brim, type Darkness } from '../scene/darkness';
import { Heap } from '../scene/clay';
import { COLOURS } from '../scene/models';
import { ball, box, can, cone, ring } from '../scene/shapes';
import { call, goal, scene, words } from '../story/words';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

/** Where his joints stick, as parts of the way, and for how long. */
const STICKS: [at: number, seconds: number][] = [[0.3, 0.7], [0.68, 1.1], [0.88, 1.5]];
const EYES = 2.95;

/** Somebody with a lamp, or a face in a window: where on the way one passes them, where they are, and what they do when they are greeted. */
export interface Greet { s: number; x: number; y: number; z: number; done: boolean; answers: () => void }

export class Stately extends Mode<'there'> {
  s = 0;
  /** where the light is that he walks to: on the last steps he looks at nothing else */
  last: { x: number; z: number } | null = null;
  private v = 0;
  private look = { yaw: 0, pitch: 0, want: 0 };
  private phase = 0;
  private stuck = 0;
  private stick = 0;
  private bow = 0;
  private broom = new THREE.Group();
  private raise = 0;
  private to: Greet | null = null;
  private hats = 0;
  private straight = 0;
  private asked = false;
  private brim = new Brim();
  private light = new THREE.SpotLight('#ae98ff', 0, 60, 0.66, 1, 0.75);
  private hand: THREE.Mesh;
  private hat: THREE.Mesh;
  private moved = 0;
  private sway = 0;
  /** "pass" is called with the metres that he has walked, for whoever looks out of the windows */
  constructor(p: Play, private d: Darkness, private way: Stroll, private greets: Greet[], private pass: (s: number) => void) {
    super(p);
    const h = new Heap();
    h.put(can(0.07, 0.08, 2.7, 8), '#c98d52', { y: 1.35, of: 'wood' });
    h.put(ring(0.14, 0.05, 12), COLOURS.orange, { y: 2.35, rx: Math.PI / 2 });
    h.put(box(0.7, 0.16, 0.24, 0.06), COLOURS.orange, { y: 2.5 });
    for (let i = 0; i < 9; i++) h.put(cone(0.07, 0.62, 5), '#e9c067', { x: (i - 4) * 0.078, y: 2.86, rz: Math.PI + (i - 4) * -0.05 });
    const b = way.broom;
    this.broom.add(h.mesh(0.2));
    this.broom.position.set(b.x, p.world.land.at(b.x, b.z), b.z);
    const a = new Heap();
    a.put(can(0.085, 0.1, 0.9, 12), '#6a35ab', { z: 0.45, rx: Math.PI / 2 });
    a.put(ring(0.105, 0.035, 16), COLOURS.gold, { z: -0.02 });
    a.put(ball(0.12, 14), '#f4ead8', { z: -0.14, s: [1, 0.8, 1.2] });
    for (let i = 0; i < 4; i++) a.put(box(0.045, 0.05, 0.2, 0.02), '#f4ead8', { x: (i - 1.5) * 0.055, y: 0.01, z: -0.3, rx: 0.35 });
    this.hand = a.mesh();
    const t = new Heap();
    t.put(can(0.4, 0.4, 0.035, 32), '#3a2050', {}).put(ring(0.4, 0.022, 32), '#7a48c4', { rx: Math.PI / 2 });
    t.put(can(0.27, 0.235, 0.42, 28), '#3a2050', { y: 0.22 }).put(can(0.245, 0.242, 0.09, 28), COLOURS.gold, { y: 0.07 });
    this.hat = t.mesh();
    this.hat.position.set(-0.06, 0.03, -0.46);
    this.hat.rotation.set(-0.75, 0, 0.25);
    this.hand.add(this.hat);
    this.hand.visible = false;
  }

  begin() {
    const { w, d } = this;
    w.pilot.visible = false;
    w.person('percival').hide();
    d.own(this.broom);
    d.own(this.brim.group, () => this.brim.remove());
    d.own(this.light);
    d.own(this.light.target);
    d.own(this.hand);
    this.lean();
    // The camera is where it will be, so now the brim, the lamp and the hand go where his head is.
    d.look = s => {
      const c = s.camera;
      // The hat comes off, one sees it in his hand for a moment, and it goes back where it belongs.
      const up = smooth(0, 0.24, this.raise) * smooth(1, 0.8, this.raise);
      const down = smooth(0.08, 0.42, this.raise) * smooth(0.95, 0.66, this.raise);
      this.brim.at(c, this.sway, up);
      const on = V(0, 0, -1).applyQuaternion(c.quaternion);
      this.light.position.copy(c.position).add(V(0, -0.35, 0));
      this.light.target.position.copy(c.position).addScaledVector(on, 10).add(V(0, -2.6, 0));
      this.light.target.updateMatrixWorld();
      const k = Math.sin(clamp(this.bow) * Math.PI);
      this.hat.visible = this.raise > 0;
      this.hand.visible = k > 0.01 || this.raise > 0;
      this.hand.position.copy(c.position).add((this.raise > 0 ? V(0.72 - 0.06 * down, 0.95 - 1.28 * down, -1.5) : V(0.34 - 0.1 * k, -1.25 + 0.95 * k, -1.35 - 0.25 * k)).applyQuaternion(c.quaternion));
      this.hand.quaternion.copy(c.quaternion);
      if (this.raise > 0) this.hand.rotateY(0.35).rotateX(0.75 - 0.5 * (1 - down)); else this.hand.rotateX(0.5 - 0.3 * k);
    };
    this.light.intensity = 24;
    this.p.cutTo();
  }
  end() { this.d.look = null; for (const o of [this.brim.group, this.hand, this.light, this.light.target]) o.removeFromParent(); }

  /** Crooked against the wall, and later quite straight. */
  private lean() {
    const k = this.straight + Math.sin(clamp(this.straight) * Math.PI * 3) * 0.04;
    const b = this.way.broom;
    this.broom.rotation.set(mix(-0.16, -0.06, k), b.turn, mix(0.62, 0, k), 'YXZ');
  }
  /** Whoever he could greet now. */
  private get meets(): Greet | null { return this.raise > 0 || this.bow > 0 ? null : this.greets.find(g => !g.done && this.s > g.s - 6.5 && this.s < g.s + 0.6) ?? null; }
  private get near() { const b = this.way.broom; return this.straight === 0 && !this.asked && this.s > b.s - 4.5 && this.s < b.s + 2.6; }

  move(dt: number): Noise {
    const { w, hands: h, way } = this;
    const before = this.s;
    if (h.ahead || h.right) { this.pilot = false; this.moved += dt; }
    const wants = this.pilot ? 1 : Math.max(0, h.ahead);
    const meets = this.meets;
    if (this.pilot && (this.near ? this.s > way.broom.s - 2.3 : meets && this.s > meets.s - 4.5)) this.press('KeyE');
    // He gets slower and slower.
    let pace = mix(2.35, 1.25, smooth(0.15, 1, this.s / way.long)) * wants;
    if (this.bow > 0) { this.bow += dt / 1.7; pace = 0; if (this.bow > 1) this.bow = 0; }
    if (this.raise > 0) {
      const was = this.raise;
      this.raise += dt / 1.5;
      pace *= 0.35;
      if (was < 0.4 && this.raise >= 0.4) this.to?.answers();
      if (this.raise > 1) this.raise = 0;
    }
    if (this.asked) { this.straight = Math.min(1, this.straight + dt * (this.bow > 0.3 || this.bow === 0 ? 1.3 : 0)); this.lean(); }
    const st = STICKS[this.stick];
    if (st && this.s > st[0] * way.long && this.stuck <= 0) {
      this.stuck = st[1];
      this.stick++;
      creak(this.stick / 3);
      if (this.stick === 2) this.later();
    }
    if (this.stuck > 0) { this.stuck -= dt * (wants ? 1 : 0.5); pace = 0; if (this.stuck <= 0) creak(0.2); }
    this.v += (pace - this.v) * (1 - Math.exp(-dt * (pace < this.v ? 7 : 3)));
    this.s = Math.min(way.long, this.s + this.v * dt);
    // Left, right. Every step is a small ceremony.
    const was = Math.floor(this.phase);
    this.phase += ((this.s - before) / 0.92);
    if (Math.floor(this.phase) > was) {
      stepOf(1);
      w.shake = Math.max(w.shake, 0.03);
      const p = strollAt(way, this.s);
      const side = was % 2 ? 0.35 : -0.35;
      const at = V(p.x + Math.cos(p.turn) * side + Math.sin(p.turn) * 0.9, 0, p.z - Math.sin(p.turn) * side + Math.cos(p.turn) * 0.9);
      at.y = w.land.at(at.x, at.z) + 0.1;
      w.dust.puff({ at, n: 3, spread: 0.6, size: 0.4, grows: 1.4, life: 0.9, a: 0.2, color: '#8a5a68', speed: V(0, 0.3, 0) });
    }
    this.look.want = this.pilot ? this.sees() : clamp(this.look.want * (h.dragging || h.right ? 1 : 1 - dt * 0.5) - h.right * dt * 1.5, -1.15, 1.15);
    // While he straightens it, he looks at the broom, wherever he stands.
    if (this.bow > 0 || (this.asked && this.straight < 1)) this.look.want = this.turnTo(way.broom.x, way.broom.z, 2);
    if (this.raise > 0 && this.to) this.look.want = this.turnTo(this.to.x, this.to.z, 1.25);
    this.look.yaw += (this.look.want - this.look.yaw) * (1 - Math.exp(-dt * 3.4));
    if (!h.dragging) this.look.pitch *= 1 - Math.min(1, dt * 0.5);
    this.pass(this.s);
    if (this.s >= way.long - 0.05) this.answer = 'there';
    return { wind: 0.22 };
  }
  private later() { const l = scene(this.p, 'slow')[0]; if (l) this.p.talk.call(l, 4.6); }
  /** Whoever lets him walk sees what he would look at: the broom, and the faces in the windows. */
  private sees() {
    const b = this.way.broom;
    if (this.near && this.s > b.s - 3.4) return this.turnTo(b.x, b.z);
    if (this.s > this.way.long - 12) return 0;
    const g = this.greets.find(q => q.s > this.s - 0.5 && q.s < this.s + 7);
    if (g) return this.turnTo(g.x, g.z, 0.9);
    const h = this.way.houses.find(q => q.s > this.s - 1 && q.s < this.s + 7);
    return h ? -h.side * 0.42 : 0;
  }
  private turnTo(x: number, z: number, most = 1.1) { const p = strollAt(this.way, this.s); const a = Math.atan2(x - p.x, z - p.z) - p.turn; return clamp(Math.atan2(Math.sin(a), Math.cos(a)), -most, most); }

  hint() { return this.p.talk.busy || this.answer !== null ? null : this.near ? words.labels.broom : this.meets ? words.labels.hat : null; }
  press(code: string) {
    if (!['KeyE', 'Space', 'Enter'].includes(code) || this.answer !== null) return;
    if (!this.near) {
      const g = this.meets;
      if (!g) return;
      g.done = true;
      this.to = g;
      this.raise = 0.01;
      ding('tap');
      // He says something only to the first two. After that the hat is enough.
      const says = ['hat1', 'hat2'][this.hats++];
      const l = says ? scene(this.p, says)[0] : null;
      if (l && !this.p.talk.line) this.p.talk.call(l, 3.2);
      return;
    }
    this.asked = true;
    this.bow = 0.01;
    ding('tap');
    const l = scene(this.p, 'broom')[0] ?? call(this.p, 'broom');
    if (l) this.p.talk.call(l, 3);
  }
  drag(dx: number, dy: number) { this.look.want = clamp(this.look.want - dx * 0.004, -1.15, 1.15); this.look.pitch = clamp(this.look.pitch + dy * 0.003, -0.35, 0.4); }
  goal() { return goal(this.p, 'walk'); }
  card(): Card { return { kind: 'dark', at: 'walk', keys: this.moved < 2 && !this.pilot, pilot: this.pilot }; }

  shoot(shot: Shot) {
    const { w, way, look } = this;
    const p = strollAt(way, this.s);
    // His head already turns into the bend when his feet are not there yet.
    const on = strollAt(way, this.s + 2.6);
    let turn = Math.atan2(on.x - p.x, on.z - p.z) || p.turn;
    if (this.last) { const a = Math.atan2(this.last.x - p.x, this.last.z - p.z); turn += Math.atan2(Math.sin(a - turn), Math.cos(a - turn)) * smooth(way.long - 9, way.long - 3, this.s); }
    const t = this.phase * Math.PI;
    const walks = clamp(this.v / 1.2);
    const sways = Math.sin(t) * walks;
    let y = w.land.at(p.x, p.z) + EYES + Math.abs(Math.cos(t)) * 0.1 * walks - 0.05 * clamp(this.stuck * 4);
    for (const h of way.humps) y += 1.7 * (1 - smooth(1.2, 3.4, Math.abs(this.s - h)));
    const yaw = this.smoothTurn(turn) + look.yaw;
    const pitch = -0.1 - look.pitch - 0.05 * clamp(this.stuck * 3);
    shot.eye = V(p.x + Math.cos(turn) * sways * 0.1, y, p.z - Math.sin(turn) * sways * 0.1);
    shot.aim = V(shot.eye.x + Math.sin(yaw) * Math.cos(pitch) * 8, y + Math.sin(pitch) * 8, shot.eye.z + Math.cos(yaw) * Math.cos(pitch) * 8);
    this.sway = sways * 0.022 + 0.03 * Math.sin(w.time * 0.7);
    shot.speed = 30;
    shot.wide = 58;
    shot.model = 0.12;
    shot.shadows = 34;
    shot.light = V(p.x + Math.sin(turn) * 10, w.land.at(p.x, p.z), p.z + Math.cos(turn) * 10);
  }
  private turned: number | null = null;
  private smoothTurn(to: number) {
    const a = this.turned ?? to;
    return (this.turned = a + Math.atan2(Math.sin(to - a), Math.cos(to - a)) * 0.05);
  }
}
