// The road for the soup. On both sides of it the cook has stuck all the ladles into the sand, with a light in each.
// Whoever comes near lights them one after the other, and each of them rings: the next note of a tune that everybody knows.
import * as THREE from 'three';
import type { Play } from '../../play';
import type { Rover } from '../../rules/drive';
import { startle } from '../../rules/hens';
import { smooth } from '../../rules/noise';
import { HENS, LONG, onRoad, PLANKS, roadAt } from '../../rules/soup';
import { puffTexture } from '../../scene/dust';
import { Flock } from '../../scene/hens';
import { COLOURS, glue, paint, put } from '../../scene/models';
import { ball, box, can, ring } from '../../scene/shapes';
import { V } from '../../world';
import { words } from '../words';
import { leave } from './left';
import { sign } from './sign';
import { BEATS, cluck, flutter, pan, plank, TUNE } from './sounds';

/** Metres for one beat of the tune. At a speed that is good for soup it is a slow one. */
const BEAT = 11.5;
const SIDE = 6;
/** They light up so far ahead. */
const AHEAD = 30;
const LADLES = (() => {
  const all: { at: number; x: number; z: number; note: number; turn: number }[] = [];
  for (let at = 12, i = 0; at < LONG - 16; at += BEAT * BEATS[i % TUNE.length], i++) all.push({ at, ...roadAt(at, i % 2 ? SIDE : -SIDE), note: TUNE[i % TUNE.length] });
  return all;
})();
const TALL = 2.3;
const BIG = 1.55;

/** A ladle as tall as a person: its handle in the sand, and a light where the soup should be. */
function makeLadle() {
  const g = new THREE.Group();
  const cream = paint(COLOURS.cream, { rough: 0.35 });
  put(g, can(0.055, 0.07, TALL, 8), cream, { y: TALL / 2 });
  put(g, new THREE.SphereGeometry(0.46, 14, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cream, { x: 0.36, y: TALL + 0.36 });
  put(g, ring(0.46, 0.05, 14), paint(COLOURS.orange), { x: 0.36, y: TALL + 0.36, rx: Math.PI / 2 });
  put(g, can(0.085, 0.085, 0.3, 8), paint(COLOURS.orange), { y: TALL * 0.62 });
  glue(g);
  return g;
}
const DARK = new THREE.Color('#8d6a5c');
const LIT = new THREE.Color('#ffc45e');

/** All of them together are four drawings. */
export class Ladles {
  group = new THREE.Group();
  lit = LADLES.map(() => false);
  private parts: THREE.InstancedMesh[] = [];
  private lamps: THREE.InstancedMesh;
  private glow: THREE.Points;
  private shakes = LADLES.map(() => 0);
  private foot: number[];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  constructor(at: (x: number, z: number) => number) {
    this.foot = LADLES.map(l => at(l.x, l.z));
    for (const c of makeLadle().children as THREE.Mesh[]) this.parts.push(new THREE.InstancedMesh(c.geometry, c.material, LADLES.length));
    this.lamps = new THREE.InstancedMesh(ball(0.33, 9).clone().translate(0.36, TALL + 0.42, 0), new THREE.MeshBasicMaterial(), LADLES.length);
    for (const p of [...this.parts, this.lamps]) { p.castShadow = p !== this.lamps; p.frustumCulled = false; this.group.add(p); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(LADLES.flatMap(() => [0, 0, 0]), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(LADLES.length * 3).fill(0), 3));
    this.glow = new THREE.Points(g, new THREE.PointsMaterial({ map: puffTexture(), size: 6.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.glow.frustumCulled = false;
    this.group.add(this.glow);
    LADLES.forEach((_, i) => { this.stand(i, 0); this.light(i, false); });
  }
  private stand(i: number, lean: number) {
    const l = LADLES[i];
    const odd = Math.sin(i * 7.3);
    this.q.setFromEuler(new THREE.Euler(odd * 0.05 + lean, l.turn + (i % 2 ? 0 : Math.PI) + odd * 0.3, Math.cos(i * 4.1) * 0.06 + lean * 0.6));
    this.m.compose(V(l.x, this.foot[i] - 0.1 + odd * 0.12, l.z), this.q, V(BIG, BIG, BIG));
    for (const p of [...this.parts, this.lamps]) { p.setMatrixAt(i, this.m); p.instanceMatrix.needsUpdate = true; }
    const at = V(0.36, TALL + 0.5, 0).applyMatrix4(this.m);
    const glow = this.glow.geometry.attributes.position as THREE.BufferAttribute;
    glow.setXYZ(i, at.x, at.y, at.z);
    glow.needsUpdate = true;
  }
  light(i: number, on: boolean) {
    this.lit[i] = on;
    this.lamps.setColorAt(i, on ? LIT : DARK);
    this.lamps.instanceColor!.needsUpdate = true;
    const c = this.glow.geometry.attributes.color as THREE.BufferAttribute;
    if (on) c.setXYZ(i, 1, 0.62, 0.26); else c.setXYZ(i, 0, 0, 0);
    c.needsUpdate = true;
  }
  all(on: boolean) { this.waits = []; LADLES.forEach((_, i) => this.light(i, on)); }
  ring(i: number) { this.light(i, true); this.shakes[i] = 1; pan(LADLES[i].note); }
  /** Who comes next, and how long until then. Two never ring together. */
  private waits: number[] = [];
  private rest = 0;
  soon(i: number) { if (!this.lit[i] && !this.waits.includes(i)) this.waits.push(i); }
  move(dt: number, time: number, dusk: number) {
    if ((this.rest -= dt) <= 0 && this.waits.length) { this.ring(this.waits.shift()!); this.rest = 0.3; }
    (this.glow.material as THREE.PointsMaterial).opacity = 0.3 + dusk * 0.6;
    this.shakes.forEach((s, i) => {
      if (s <= 0) return;
      this.shakes[i] = Math.max(0, s - dt * 0.8);
      this.stand(i, Math.sin(time * 17) * 0.16 * this.shakes[i] ** 2);
    });
  }
}
/** A bridge, or at least its planks. */
function makePlanks(at: (x: number, z: number) => number) {
  const n = Math.floor((PLANKS.to - PLANKS.from) / PLANKS.each);
  const g = new THREE.Group();
  const wood = ['#c98f56', '#a5693f', '#b87b48'].map(c => paint(c, { rough: 0.85 }));
  for (let i = 0; i < n; i++) {
    const p = roadAt(PLANKS.from + (i + 0.5) * PLANKS.each);
    const m = put(g, box(7.2 + Math.sin(i * 5.1) * 0.7, 0.16, 0.62, 0.05), wood[i % 3], { x: p.x, y: at(p.x, p.z) + 0.07, z: p.z });
    m.rotation.set(0, p.turn + Math.sin(i * 3.7) * 0.07, Math.sin(i * 2.3) * 0.012, 'YXZ');
  }
  glue(g);
  return g;
}

let ladles: Ladles | null = null;
let planks: THREE.Group | null = null;
const signs = words.wishes.soup as unknown as { bridge: string; hens: string };
/** What stands along it. All ladles are dark or all are lit. */
export function road(p: Play, lit: boolean): Ladles {
  const w = p.world;
  const l = ladles ??= new Ladles(w.land.at);
  l.all(lit);
  leave(p, { model: l.group, move: (dt, time) => l.move(dt, time, p.stage.lamps) });
  leave(p, { model: planks ??= makePlanks(w.land.at) });
  for (const [text, at] of [[signs.hens, HENS - 24], [signs.bridge, PLANKS.from - 7]] as const) { const s = roadAt(at, -6.4); sign(p, text, s.x, s.z, s.turn + Math.PI + 0.35); }
  return l;
}

/** Five hens with somewhere to go, and right in front of a rover that must not brake. The last one likes the smell. */
export class Crossing {
  flock: Flock;
  /** which one sits on the edge of the pot, and since when she has been on her way there */
  private hops = -1;
  seat: THREE.Vector3 | null = null;
  private from = V(0, 0, 0);
  private goes = false;
  constructor(p: Play, aboard: boolean) {
    const c = roadAt(HENS);
    const { land } = p.world;
    const at = (x: number, z: number) => (this.seat && Math.hypot(x - this.seat.x, z - this.seat.z) < 0.5 ? this.seat.y : land.at(x, z));
    this.flock = new Flock({ x: c.x, z: c.z, r: 26, at }, 5, 61, true);
    this.flock.hens.forEach((h, i) => Object.assign(h, { ...roadAt(HENS + Math.sin(i * 9) * 0.5, 8.5 + i * 1.9), y: 0, turn: c.turn - Math.PI / 2, what: 'stands', left: 1 + i }));
    this.flock.onFlutter = h => { flutter(0.6); cluck(0.9); for (let k = 0; k < 7; k++) p.world.dust.puff({ at: V(h.x, h.y + 0.5, h.z), speed: V(0, 1.2, 0), spread: 2, size: 0.28, grows: 1.1, life: 1.6, a: 0.9, color: k % 2 ? '#fffaf2' : '#f2d3a0', falls: 0.8, drag: 1.5 }); };
    if (aboard) this.hops = 9;
  }
  get aboard() { return this.hops > 1.7; }
  /** Somebody walks over the road right here. */
  blocks(r: Rover) {
    const c = roadAt(HENS);
    const far = Math.hypot(r.x - c.x, r.z - c.z);
    return far < 24 && onRoad(r.x, r.z).at < HENS && this.flock.hens.some((h, i) => (i < 4 || this.hops < 0) && h.what !== 'flies' && onRoad(h.x, h.z).off < 4.6);
  }
  /** "edge": where the edge of the pot is now. "lean": how much the soup does. */
  move(dt: number, time: number, r: Rover, edge: THREE.Vector3, lean: number) {
    const { hens } = this.flock;
    const c = roadAt(HENS);
    const far = Math.hypot(r.x - c.x, r.z - c.z);
    if (far < 64) this.goes = true;
    if (this.goes && this.hops < 0 && (far < 9.5 || (far < 30 && onRoad(r.x, r.z).at > HENS))) { this.hops = 0; this.from.set(hens[4].x, hens[4].y, hens[4].z); flutter(1); cluck(1); }
    hens.forEach((h, i) => {
      if (i === 4 && this.hops >= 0) return;
      // Rather rude than flat.
      if (h.what !== 'flies' && Math.hypot(h.x - r.x, h.z - r.z) < 3.6) startle(h, r.x, r.z, 0.7, this.flock.yard, Math.random);
      // One behind the other, and nobody looks to the left.
      if (this.goes && h.what !== 'flies' && ((h.x - c.x) * Math.cos(c.turn) - (h.z - c.z) * Math.sin(c.turn)) > -8) { h.what = 'walks'; h.left = 1; h.turn = c.turn - Math.PI / 2 + Math.sin(time * 1.3 + i) * 0.12; h.alarm = Math.max(h.alarm, 0.35); }
    });
    const she = hens[4];
    if (this.hops >= 0) {
      this.hops += dt;
      const k = smooth(0, 1, this.hops / 1.7);
      const a = this.from.clone().lerp(edge, k);
      a.y += Math.sin(k * Math.PI) * 2.6;
      this.seat = this.aboard ? edge : null;
      Object.assign(she, { x: a.x, y: a.y, z: a.z, vx: 0, vy: 0, vz: 0, turn: r.turn + Math.PI / 2, left: 5, alarm: Math.min(1, lean * 1.3) });
      // Now and then she has a taste. In a bend she needs both wings.
      she.what = !this.aboard ? 'held' : time % 6.5 < 1.5 && lean < 0.3 ? 'pecks' : 'stands';
    }
    this.flock.move(dt, time, (_, i) => (i === 4 && this.hops >= 0 ? [] : [{ x: r.x, z: r.z, speed: Math.abs(r.speed) }]));
  }
}
/** Lights whatever the rover comes near. */
export function rings(l: Ladles, at: number, off: number) {
  if (off < 14) LADLES.forEach((s, i) => { if (s.at > at - 5 && s.at < at + AHEAD) l.soon(i); });
}
/** The planks knock once for every one of them. */
export const knocks = (was: number, at: number) => { const on = (m: number) => Math.floor(Math.max(PLANKS.from, Math.min(PLANKS.to, m)) / PLANKS.each); if (on(was) !== on(at)) { plank(on(at)); return true; } return false; };
