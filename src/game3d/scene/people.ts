// One of those who walk about. The story says where they go and what they do; how it looks is in poses.ts, and who talks with whom in crowd.ts.
import * as THREE from 'three';
import { blocks, findPath, inside, type Place } from '../rules/paths';
import { clamp, luck, mix, smooth } from '../rules/noise';
import type { Spot } from '../rules/town';
import { Doll } from './doll';
import { lookOf, type Look } from './looks';
import type { Model } from './models';
import { blend, gait, glide, holding, POSES, standing, stride, type Stance } from './poses';

export interface Round { x: number; z: number; r: number }
/** Something that comes along: the rover, or the player. */
export interface Mover { x: number; z: number; vx: number; vz: number; r: number }
export type Holds = 'lamp' | 'bigLamp' | 'orange' | 'blue' | 'broom' | 'bowl' | 'flask' | 'suitcase' | 'box' | 'violin' | 'accordion' | 'drum' | 'trumpet' | 'baby' | 'tool' | 'own' | null;
export interface Ground { at(x: number, z: number): number }

/** Nobody holds a lamp while doing one of these. */
const TWO_HANDS = ['laugh', 'sleep', 'shiver', 'bow', 'push', 'hug', 'clap', 'dance', 'kneel', 'give'];

let stands: Spot[] = [];
let walls: ReturnType<typeof blocks> = [];
const turnTo = (from: number, to: number, most: number) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -most, most); };

export class Somebody {
  model: Model;
  doll: Doll;
  kind: 'person' | 'biscuit' | 'percival';
  look: Look;
  x = 0;
  z = 0;
  turn = 0;
  speed = 3.4;
  /** false while a story needs them to stay where they are */
  free = true;
  pose = '';
  /** seconds until the pose ends by itself */
  poseFor = 0;
  /** what is in their hands */
  holds: Holds = null;
  /** without it one sees hair and ears, and no heavy pack on the back */
  helmet = true;
  /** 0 to 1 */
  pregnant = 0;
  /** -1 sad to 1 glad. Shows when they do nothing special */
  mood: number;
  /** seconds for which they go on speaking */
  talks = 0;
  /** where they look, if the story wants it */
  sees: { x: number; y?: number; z: number } | null = null;
  /** something else to stand on than the land, such as the floor of a cave */
  floor: Ground | null = null;
  /** a cable runs from Percival to here */
  cable: THREE.Vector3 | null = null;
  /** who they talk with, and whom they look at. The crowd takes care of it */
  eyesOn: Somebody | null = null;
  /** 0 to 1: how much they run */
  run = 0;
  /** how fast they really move */
  pace = 0;
  seat: { high: number; floor: number } | null = null;
  own: number;
  /** something that caught their eye, for the crowd */
  glance: Place | null = null;
  /** carries a small lamp because it is dark */
  nightLamp = false;
  /** runs, however near it is */
  hurry = false;
  private way: Place[] = [];
  private then: (() => void) | null = null;
  private step: number;
  private walks = 0;
  /** the pose before, and how much of the new one shows already */
  private last = '';
  private was = '';
  private mixed = 1;
  private since = 0;
  private wasSince = 0;
  private gaze = { yaw: 0, pitch: 0 };
  private nextBlink = 1;
  private blink = 0;
  private aside = { x: 0, z: 0, vx: 0, vz: 0 };
  private time = 0;
  private s = standing();
  private roll: () => number;

  constructor(public id: string, look?: Partial<Look>) {
    this.kind = id === 'biscuit' ? 'biscuit' : id === 'percival' ? 'percival' : 'person';
    this.look = { ...lookOf(id), ...look };
    this.doll = new Doll(this.kind, this.look);
    this.roll = luck([...id].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 7));
    this.own = this.roll();
    this.step = this.roll() * 6;
    this.mood = this.look.mood ?? 0.45;
    if (this.kind === 'biscuit') this.speed = 4;
    if (this.kind === 'percival') this.speed = 2.8;
    if (this.look.child) this.speed = 3.8;
    if ((this.look.age ?? 0) > 66) this.speed = 2.3;
    this.model = new THREE.Group() as Model;
    this.model.scale.setScalar(this.doll.size);
    const high = this.kind === 'percival' ? 3 : 2.5;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, high, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = high / 2;
    hit.userData.who = this;
    this.model.add(hit);
    this.model.userData.hit = hit;
    this.model.visible = false;
  }

  // ---------- what the story says to them ----------

  put(x: number, z: number, turn = this.turn) {
    this.x = x;
    this.z = z;
    this.turn = turn;
    this.stay();
    this.walks = 0;
    this.aside = { x: 0, z: 0, vx: 0, vz: 0 };
    this.model.visible = true;
  }
  private stay() {
    this.way = [];
    this.then = null;
    if (this.seat) { this.seat = null; if (this.pose === 'sit' || this.pose === 'eat') this.pose = ''; }
  }
  hide() { this.model.visible = false; this.stay(); }
  /** Away, with empty hands and nothing on their mind, as at the beginning of a story. */
  reset() {
    this.hide();
    this.seat = null;
    this.do('');
    this.free = this.helmet = true;
    this.holds = this.sees = this.floor = this.cable = this.eyesOn = null;
    this.hurry = false;
    this.talks = this.pregnant = 0;
    this.mood = this.look.mood ?? 0.45;
  }
  /** Walks there and goes round the buildings of this town. Whoever has a long way runs. */
  go(x: number, z: number, then: (() => void) | null = null, town: Spot[] = Somebody.town) {
    this.stay();
    this.way = findPath(this, { x, z }, town);
    this.then = then;
  }
  /** Goes from one of these places to the next, in straight lines. */
  walkBy(places: { x: number; z: number }[], then: (() => void) | null = null) { this.stay(); this.way = [...places]; this.then = then; }
  /** Runs straight to a place nearby. */
  dash(x: number, z: number) { this.way = [{ x, z }]; this.then = null; }
  /** The buildings that stand now, for everybody. The crowd keeps it up to date. */
  static set town(all: Spot[]) { stands = all; walls = blocks(all); }
  static get town() { return stands; }
  do(pose: string, seconds = 1e9) { if (pose !== this.pose) this.since = 0; this.pose = pose; this.poseFor = seconds; }
  get walking() { return this.way.length > 0; }
  face(x: number, z: number) { this.turn = Math.atan2(x - this.x, z - this.z); }
  /** Sits down here. "y" is how high the seat is above the ground, or above "floor", if there is one. */
  sit(x: number, z: number, turn: number, y = 0.5, floor = 0) {
    this.put(x, z, turn);
    this.seat = { high: y, floor };
    this.do('sit');
  }

  /** Other clothes for a while, and their own again with null. */
  wears(look: Partial<Look> | null) {
    this.look = { ...lookOf(this.id), ...look };
    this.doll.wears(this.look);
  }

  // ---------- every moment ----------

  move(dt: number, time: number, land: Ground, rounds: Round[] = [], movers: Mover[] = [], others: Somebody[] = []) {
    if (!this.model.visible) return;
    this.time = time + this.own * 40;
    this.poseFor -= dt;
    this.talks = Math.max(0, this.talks - dt);
    if (this.poseFor <= 0 && this.pose) this.do(this.seat ? 'sit' : '');
    this.walk(dt, rounds, others);
    this.stepAside(dt, movers);
    this.walks += ((this.way.length ? 1 : 0) - this.walks) * Math.min(1, dt * 8);
    // One way of standing melts into the next.
    const now = this.doing;
    if (now !== this.last) {
      this.was = this.last;
      this.wasSince = this.since;
      this.last = now;
      this.since = 0;
      this.mixed = 0;
    }
    this.since += dt;
    this.wasSince += dt;
    this.mixed = Math.min(1, this.mixed + dt * 3.4);
    this.lookAbout(dt);
    const m = this.model;
    const [x, z] = [this.x + this.aside.x, this.z + this.aside.z];
    m.position.set(x, (this.floor ?? land).at(x, z) + (this.seat?.floor ?? 0), z);
    m.rotation.y = this.turn;
  }
  /** The pose that one sees. Whoever speaks uses their hands. */
  private get doing() {
    if (this.pose === 'sit') return this.talks > 0 && !this.holds ? 'tell' : 'sit';
    return this.pose || (this.talks > 0 ? 'talk' : '');
  }

  private walk(dt: number, rounds: Round[], others: Somebody[]) {
    const to = this.way[0];
    if (!to) { this.pace = 0; this.run *= 1 - Math.min(1, dt * 6); return; }
    const [dx, dz] = [to.x - this.x, to.z - this.z];
    const d = Math.hypot(dx, dz);
    if (d < (this.way.length > 1 ? 0.6 : 0.35)) {
      this.way.shift();
      if (this.way.length) return;
      const t = this.then;
      this.then = null;
      t?.();
      return;
    }
    let [vx, vz] = [dx / d, dz / d];
    // Goes round whatever stands in the way.
    for (const r of rounds) {
      const [ex, ez] = [this.x - r.x, this.z - r.z];
      const e = Math.hypot(ex, ez);
      if (e > r.r + 2.4 || Math.hypot(to.x - r.x, to.z - r.z) < r.r) continue;
      const k = Math.min(2.4, (r.r + 2.4 - e) * 0.8);
      const side = Math.sign(ex * vz - ez * vx) || 1;
      vx += (ex / e) * k * 0.7 + (ez / e) * side * -k;
      vz += (ez / e) * k * 0.7 + (-ex / e) * side * -k;
    }
    // And round each other, always to the same side.
    for (const o of others) {
      if (o === this || d < 1.6) continue;
      const [ex, ez] = [this.x - o.x, this.z - o.z];
      const e = Math.hypot(ex, ez);
      if (e > 1.9 || e < 0.01 || ex * vx + ez * vz > 0) continue;
      const k = (1.9 - e) * 0.9;
      vx += (ex / e) * k + vz * -k;
      vz += (ez / e) * k + vx * k;
    }
    const l = Math.hypot(vx, vz) || 1;
    vx /= l;
    vz /= l;
    let far = d;
    for (let i = 1; i < this.way.length; i++) far += Math.hypot(this.way[i].x - this.way[i - 1].x, this.way[i].z - this.way[i - 1].z);
    const old = (this.look.age ?? 0) > 66 ? 0.25 : 1;
    const heavy = this.holds === 'box' || this.holds === 'bowl' || this.holds === 'baby' || this.pregnant > 0.4 ? 0 : 1;
    const run = this.hurry ? 1 : clamp((far - 12) / 22) * old * heavy;
    this.run += (run - this.run) * Math.min(1, dt * 2.5);
    this.pace = this.speed * (1 + this.run * (this.kind === 'person' ? 1.1 : 0.7)) * (d < 1 && this.way.length === 1 ? 0.45 + d * 0.55 : 1);
    this.x += vx * this.pace * dt;
    this.z += vz * this.pace * dt;
    this.turn = turnTo(this.turn, Math.atan2(vx, vz), dt * 7);
    // Nobody is pushed through a wall. Whoever goes into a house or comes out of one is not held back.
    const goal = this.way[this.way.length - 1];
    for (const b of walls) {
      if (!inside(this, b) || inside(goal, b)) continue;
      const [w, e, n, s] = [this.x - b.x0, b.x1 - this.x, this.z - b.z0, b.z1 - this.z];
      const least = Math.min(w, e, n, s);
      if (least > 1.5) continue;
      const out = Math.min(least, dt * 5);
      if (least === w) this.x -= out; else if (least === e) this.x += out; else if (least === n) this.z -= out; else this.z += out;
    }
    this.step += (dt * this.pace) / (stride(this.run) * (this.look.child ? 0.62 : 1));
  }

  /** One quick step to the side when the rover or the player comes along, and back again. */
  private stepAside(dt: number, movers: Mover[]) {
    const a = this.aside;
    let [fx, fz] = [-a.x * 7, -a.z * 7];
    for (const m of this.seat ? [] : movers) {
      // Where it will be in a moment matters, not only where it is.
      for (const t of [0, 0.35, 0.8]) {
        const [ex, ez] = [this.x + a.x - m.x - m.vx * t, this.z + a.z - m.z - m.vz * t];
        const e = Math.hypot(ex, ez) || 0.01;
        const near = m.r + 0.9 - e;
        if (near <= 0) continue;
        const v = Math.hypot(m.vx, m.vz);
        // Out of its way, and not along it.
        const side = v > 0.5 ? Math.sign(ex * -m.vz + ez * m.vx) || 1 : 0;
        fx += (ex / e) * near * 30 + (v > 0.5 ? (-m.vz / v) * side * near * 55 : 0);
        fz += (ez / e) * near * 30 + (v > 0.5 ? (m.vx / v) * side * near * 55 : 0);
      }
    }
    a.vx += (fx - a.vx * 6) * dt;
    a.vz += (fz - a.vz * 6) * dt;
    const v = Math.hypot(a.vx, a.vz);
    if (v > 7) { a.vx *= 7 / v; a.vz *= 7 / v; }
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    const d = Math.hypot(a.x, a.z);
    if (d > 4) { a.x *= 4 / d; a.z *= 4 / d; }
  }

  private lookAbout(dt: number) {
    const at = this.sees ?? (this.glance ? { ...this.glance, y: undefined } : null) ?? (this.eyesOn ? { x: this.eyesOn.model.position.x, z: this.eyesOn.model.position.z, y: this.eyesOn.model.position.y + 1.8 * this.eyesOn.doll.size } : null);
    let [yaw, pitch] = [0, 0];
    if (at) {
      const p = this.model.position;
      const [dx, dz] = [at.x - p.x, at.z - p.z];
      const want = Math.atan2(dx, dz) - this.turn;
      yaw = Math.atan2(Math.sin(want), Math.cos(want));
      if (Math.abs(yaw) > 1.9) yaw = 0;
      else pitch = clamp(-Math.atan2((at.y ?? p.y + 1.9) - p.y - 1.9 * this.doll.size, Math.hypot(dx, dz)), -0.9, 0.6);
    }
    const k = Math.min(1, dt * 5);
    this.gaze.yaw += (yaw - this.gaze.yaw) * k;
    this.gaze.pitch += (pitch - this.gaze.pitch) * k;
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = this.roll() < 0.2 ? 0.3 : 1.6 + this.roll() * 4; }
    this.blink = Math.max(0, this.blink - dt * 6.5);
  }

  private stand(what: string, since: number): Stance {
    const s = standing();
    s.smile = this.mood * 0.9;
    s.brow = this.mood < 0 ? this.mood : 0;
    (POSES[what] ?? POSES[''])(s, this.time, { on: since, own: this.own, seat: (this.seat?.high ?? 0.5) / this.doll.size, plays: this.holds ?? this.look.plays, helmet: this.helmet });
    return s;
  }
  /** Works out where every part of the body is. Only needed when a picture is painted. */
  shape() {
    const s = this.stand(this.last, this.since);
    if (this.mixed < 1) blend(s, this.stand(this.was, this.wasSince), 1 - smooth(0, 1, this.mixed));
    if (this.walks > 0.01) {
      const w = standing();
      w.smile = this.mood;
      if (this.kind === 'person') gait(w, this.step, this.run, this.own);
      else glide(w, this.time, this.run, this.kind === 'biscuit');
      blend(s, w, this.walks);
    }
    const what = this.inHand;
    if (what) holding(s, what, this.last, this.time, this.walks);
    if (this.talks > 0) s.open = Math.max(s.open, clamp(0.35 + 0.5 * Math.sin(this.time * 17) * Math.sin(this.time * 6.3)));
    // The head turns to what they look at, and the eyes go a little ahead of it.
    const g = this.gaze;
    const much = this.last === 'sleep' || this.last.startsWith('off') || this.last === 'bow' ? 0 : 1;
    const own = smooth(0, 0.5, Math.abs(g.yaw) + Math.abs(g.pitch));
    s.look = mix(s.look, clamp(g.yaw - s.twist, -1.05, 1.05), own * much);
    s.nod += (g.pitch - s.lean * 0.5 * own) * much * (this.last === 'sad' ? 0.3 : 0.8);
    s.shut = Math.max(s.shut, smooth(0, 0.5, this.blink));
    this.doll.dress(this.helmet, what, this.pregnant);
    this.doll.pose(s);
    const f = this.doll.face.faceB;
    f[0] = clamp(g.yaw * 1.1, -1, 1);
    f[1] = clamp(-g.pitch * 1.4, -1, 1);
    this.s = s;
  }
  /** What one sees in the hands ("own" is something that the story itself puts between them): what the story gave them, or what they need for what they do. */
  private get inHand(): Holds {
    if (this.holds) return this.holds;
    if (this.last === 'work' && this.kind === 'person') return 'tool';
    if (this.last === 'play') return (this.look.plays as Holds) ?? 'violin';
    if (this.last === 'sweep') return 'broom';
    if (this.last === 'carry') return 'box';
    // Nobody gets a spoon into a helmet. Outside the soup comes through a hose.
    if (this.last === 'eat') return this.helmet && this.kind === 'person' ? 'flask' : 'bowl';
    if (this.last === 'rock') return 'baby';
    return this.nightLamp && !TWO_HANDS.includes(this.last) ? 'lamp' : null;
  }
  /** How high the whole body is above its feet, for a puff of dust when it comes down. */
  get height() { return this.s.py; }
  get steps() { return this.step; }
}
