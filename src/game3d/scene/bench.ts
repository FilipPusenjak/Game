// Uma's bench: a long table under a string of lamps, with four boxes that open one after the other like presents.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Land } from '../rules/land';
import { clamp, luck, smooth } from '../rules/noise';
import { buildingOf } from '../rules/town';
import type { Dust } from './dust';
import { makeBuilding } from './houses';
import { COLOURS, glue, paint, put, type Model } from './models';
import { makePatch } from './soil';

/** It stands between the town and the ship, and looks away from the town. */
export const BENCH = { x: -56, z: 46, turn: Math.atan2(-56, 46) };
const TOP = 1.5;
const GAP = 2.75;
const [W, H, D] = [2, 1.25, 1.75];
const box = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

interface Present { g: THREE.Group; lid: THREE.Group; toy: Model; base: number; turn: number; open: number; up: number; away: number; x: number }

/** A cardboard box with a ribbon. The lid turns round its back edge. */
function makePresent(id: string, seed: number): Pick<Present, 'g' | 'lid' | 'toy' | 'base'> {
  const g = new THREE.Group();
  // Coloured paper and a cream ribbon. Light paper gets a red one.
  const colour = new THREE.Color(buildingOf(id).wrap);
  const light = colour.getHSL({ h: 0, s: 0, l: 0 }).l > 0.9;
  const card = paint(buildingOf(id).wrap, { rough: 0.72 });
  const wrap = paint(light ? COLOURS.orange : '#f6dfc4', { rough: 0.5 });
  const inside = paint('#e2bd94', { rough: 0.95 });
  const body = new THREE.Group();
  put(body, box(W, 0.1, D), card, { y: 0.05 });
  for (const s of [-1, 1]) {
    put(body, box(W, H, 0.1, 0.04), card, { y: H / 2, z: (s * (D - 0.1)) / 2 });
    put(body, box(0.1, H, D, 0.04), card, { y: H / 2, x: (s * (W - 0.1)) / 2 });
    put(body, box(0.34, H + 0.01, 0.06, 0.02), wrap, { y: H / 2, z: s * (D / 2 + 0.005) });
    put(body, box(0.06, H + 0.01, 0.34, 0.02), wrap, { y: H / 2, x: s * (W / 2 + 0.005) });
  }
  // Curls of paper, so that nothing breaks on the way.
  const roll = luck(seed * 31 + 7);
  const curl = new THREE.TorusGeometry(0.17, 0.035, 5, 10, 4.4);
  const straw = ['#ffe3ae', '#f9cf8a', '#ffd9c4'].map(c => paint(c, { rough: 0.9 }));
  for (let i = 0; i < 46; i++) put(body, curl, straw[i % 3], { x: (roll() - 0.5) * (W - 0.4), z: (roll() - 0.5) * (D - 0.4), y: H - 0.18 + roll() * 0.16, rx: roll() * 6, ry: roll() * 6, rz: roll() * 6 });
  put(body, box(W - 0.2, 0.1, D - 0.2), straw[0], { y: H - 0.3 });
  for (const s of [-1, 1]) {
    put(body, box(W - 0.2, H - 0.1, 0.03, 0.01), inside, { y: H / 2, z: s * (D / 2 - 0.115) });
    put(body, box(0.03, H - 0.1, D - 0.2, 0.01), inside, { y: H / 2, x: s * (W / 2 - 0.115) });
  }
  glue(body);
  const lid = new THREE.Group();
  lid.position.set(0, H, -D / 2);
  const top = new THREE.Group();
  top.position.set(0, 0.09, D / 2);
  put(top, box(W + 0.12, 0.24, D + 0.12, 0.07), card);
  put(top, box(W, 0.04, D, 0.02), inside, { y: -0.12 });
  put(top, box(0.34, 0.27, D + 0.15, 0.04), wrap);
  put(top, box(W + 0.15, 0.27, 0.34, 0.04), wrap);
  for (const s of [-1, 1]) {
    put(top, new THREE.TorusGeometry(0.24, 0.085, 8, 18), wrap, { x: s * 0.28, y: 0.3, rz: s * 0.5, ry: 0.35 * s, s: [1.25, 0.8, 1] });
    put(top, box(0.15, 0.05, 0.5, 0.02), wrap, { x: s * 0.2, y: 0.16, z: 0.3, ry: s * 0.5 });
  }
  put(top, new THREE.SphereGeometry(0.15, 12, 10), wrap, { y: 0.27 });
  lid.add(top);
  glue(lid);
  const lays = buildingOf(id).lays;
  const toy = lays ? makePatch(lays) : makeBuilding(id, seed);
  const s = 0.162;
  toy.scale.setScalar(s);
  const hold = new THREE.Group() as Model;
  hold.add(toy);
  hold.userData = toy.userData;
  g.add(body, lid, hold);
  return { g, lid, toy: hold, base: H - 0.06 };
}

function makeTable(): THREE.Group {
  const g = new THREE.Group();
  const wood = paint('#c98d57', { rough: 0.7 });
  const dark = paint('#9a6238', { rough: 0.8 });
  const long = GAP * 4 + 0.7;
  for (let i = 0; i < 4; i++) put(g, box(long, 0.16, 0.6, 0.05), i % 2 ? wood : paint('#d49c66', { rough: 0.7 }), { y: TOP - 0.08, z: -0.93 + i * 0.62 });
  put(g, box(long - 0.5, 0.22, 0.14), dark, { y: TOP - 0.27, z: 1 });
  put(g, box(long - 0.5, 0.22, 0.14), dark, { y: TOP - 0.27, z: -1 });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) put(g, box(0.24, TOP - 0.1, 0.24), dark, { x: x * (long / 2 - 0.9), y: (TOP - 0.1) / 2, z: z * 0.85, rx: -z * 0.09 });
    put(g, box(0.16, 0.16, 1.7), dark, { x: x * (long / 2 - 0.9), y: 0.5 });
  }
  // A shelf below with what an engineer needs.
  put(g, box(long - 2, 0.1, 1.4), wood, { y: 0.55 });
  put(g, box(1.5, 0.75, 0.9, 0.12), paint(COLOURS.orange), { x: -3.4, y: 0.98 });
  put(g, new THREE.TorusGeometry(0.36, 0.06, 8, 16, Math.PI), paint(COLOURS.dark), { x: -3.4, y: 1.35 });
  for (let i = 0; i < 3; i++) put(g, new THREE.CylinderGeometry(0.28, 0.28, 0.8, 16), paint([COLOURS.teal, COLOURS.cream, COLOURS.amber][i]), { x: 1.5 + i * 0.75, y: 1 });
  put(g, new THREE.TorusGeometry(0.5, 0.16, 8, 20), paint(COLOURS.dark), { x: -1, y: 0.75, rx: Math.PI / 2 });
  // Two poles and a string of lamps.
  const pole = paint(COLOURS.cream, { rough: 0.6 });
  const [half, high, back] = [long / 2 + 0.5, 6.2, -1.9];
  for (const s of [-1, 1]) {
    put(g, new THREE.CylinderGeometry(0.1, 0.13, high, 10), pole, { x: s * half, y: high / 2, z: back });
    put(g, new THREE.SphereGeometry(0.2, 12, 10), paint(COLOURS.orange), { x: s * half, y: high, z: back });
    put(g, new THREE.CylinderGeometry(0.5, 0.6, 0.3, 16), paint(COLOURS.stone), { x: s * half, y: 0.12, z: back });
  }
  const colours = [COLOURS.amber, '#ff8a5c', '#ffe3ae', '#7fd6d8'];
  const hang = (t: number) => high - 0.15 - Math.sin(t * Math.PI) * 0.95;
  const wire = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3((i / 6 - 1) * half, hang(i / 12), back)));
  put(g, new THREE.TubeGeometry(wire, 40, 0.03, 5), paint(COLOURS.dark), { shadow: false });
  for (let i = 1; i < 14; i++) put(g, new THREE.SphereGeometry(0.15, 12, 10), paint(colours[i % 4], { glow: 1.5 }), { x: (i / 7 - 1) * half, y: hang(i / 14) - 0.19, z: back, s: [1, 1.25, 1], shadow: false });
  glue(g);
  return g;
}

const BITS = 120;
export class Bench {
  group = new THREE.Group();
  presents: Present[] = [];
  /** which one the mouse is on */
  over: number | null = null;
  /** how many seconds the boxes have been opening, or null while they are shut */
  private opens: number | null = null;
  private paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), BITS);
  private bits: { p: THREE.Vector3; v: THREE.Vector3; spin: THREE.Vector3; age: number }[] = [];
  private nextBit = 0;
  onOpen: (k: number) => void = () => {};

  constructor(land: Land, private dust: Dust) {
    this.group.position.set(BENCH.x, land.at(BENCH.x, BENCH.z), BENCH.z);
    this.group.rotation.y = BENCH.turn;
    this.paper.count = 0;
    this.paper.frustumCulled = false;
    this.group.add(makeTable(), this.paper);
    this.group.visible = false;
  }
  /** Four boxes on the table, shut. */
  fill(ids: string[], seed = 1) {
    for (const p of this.presents) this.group.remove(p.g);
    this.presents = ids.map((id, k) => {
      const x = (k - (ids.length - 1) / 2) * GAP;
      const it = makePresent(id, seed + k);
      it.g.position.set(x, TOP, 0);
      it.toy.visible = false;
      this.group.add(it.g);
      return { ...it, x, turn: -0.5 + k * 0.3, open: 0, up: 0, away: 0 };
    });
    this.opens = null;
    this.group.visible = true;
  }
  /** the table belongs to the camp, and stands there also when nobody looks at the boxes */
  stays = false;
  clear() { this.fill([]); this.group.visible = this.stays; this.paper.count = 0; this.bits = []; }
  open(at = 0) { if (this.opens === null) this.opens = at; }
  /** 0 to 1: all of them are open */
  get isOpen() { return this.opens !== null && this.opens > this.presents.length * 0.35 + 0.7; }
  /** A place on the table in the world, such as the front of a box. */
  at(k: number, up = 0, front = 0): THREE.Vector3 {
    return this.group.localToWorld(new THREE.Vector3(this.presents[k]?.x ?? 0, TOP + up, front));
  }

  private throwPaper(k: number) {
    const colours = [buildingOf('home').wrap, COLOURS.amber, COLOURS.cream, COLOURS.teal, '#ff9fb2'].map(c => new THREE.Color(c));
    for (let i = 0; i < 22; i++) {
      const n = this.nextBit++ % BITS;
      const a = Math.random() * 6.283;
      const out = 0.5 + Math.random() * 1.6;
      this.bits[n] = { p: new THREE.Vector3(this.presents[k].x + Math.cos(a) * 0.5, TOP + H, Math.sin(a) * 0.4), v: new THREE.Vector3(Math.cos(a) * out, 2.8 + Math.random() * 2.4, Math.sin(a) * out + 0.5), spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), age: 0 };
      this.paper.setColorAt(n, colours[i % colours.length]);
    }
    this.paper.count = this.bits.length;
    if (this.paper.instanceColor) this.paper.instanceColor.needsUpdate = true;
  }

  move(dt: number, time: number, taken: boolean[] = []) {
    if (!this.group.visible) return;
    if (this.opens !== null) this.opens += dt;
    this.presents.forEach((p, k) => {
      const start = k * 0.35;
      const t = this.opens === null ? 0 : this.opens - start;
      const gone = taken[k] ?? false;
      const was = p.open;
      const to = t > 0 && !gone ? 1 : 0;
      p.open = clamp(p.open + Math.sign(to - p.open) * dt * (to ? 2.1 : 3));
      if (to && was === 0) {
        this.throwPaper(k);
        this.dust.puff({ at: this.at(k, H), n: 7, spread: 2.4, size: 0.4, grows: 1.1, life: 0.7, color: '#ffe3ae', a: 0.22, drag: 2 });
        this.onOpen(k);
      }
      p.up += ((p.open > 0.45 && !gone ? 1 : 0) - p.up) * Math.min(1, dt * 7);
      p.away += ((gone ? 1 : 0) - p.away) * Math.min(1, dt * 6);
      const hover = this.over === k && !gone ? 1 : 0;
      // It shakes a little before it opens, as if somebody in there could not wait.
      const shakes = this.opens !== null && t > -0.45 && t < 0 ? Math.sin(time * 60) * 0.05 : 0;
      const spring = p.up + Math.sin(clamp(p.up) * Math.PI) * 0.22;
      p.g.position.set(p.x, TOP + hover * 0.14 * smooth(0, 1, p.up) + Math.sin(p.away * Math.PI) * 0.5, p.away * 0.35);
      p.g.rotation.z = shakes;
      p.lid.rotation.x = -smooth(0, 1, p.open) * 2.72;
      p.toy.visible = p.up > 0.03;
      p.toy.position.y = p.base - (1 - spring) * 1.1;
      p.toy.scale.setScalar(Math.max(0.01, (0.55 + 0.45 * spring) * (1 + hover * 0.1)));
      p.turn += dt * (0.35 + hover * 1.1);
      p.toy.rotation.y = p.turn;
      p.toy.userData.move?.(time, dt);
    });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    this.bits.forEach((b, i) => {
      b.age += dt;
      b.v.y -= 3.7 * dt;
      b.v.multiplyScalar(1 - dt * 0.9);
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.05) { b.p.y = 0.05; b.v.set(0, 0, 0); b.spin.set(0, 0, 0); }
      q.setFromEuler(new THREE.Euler(b.p.y < 0.06 ? Math.PI / 2 : b.age * b.spin.x, b.age * b.spin.y, b.age * b.spin.z));
      this.paper.setMatrixAt(i, m.compose(b.p, q, one));
    });
    this.paper.instanceMatrix.needsUpdate = true;
  }
}
