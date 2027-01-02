// A piece of ice: a tall tooth of it stands in front of the white wall. Ram its foot, get out of the way, and tow home what falls.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { Driving, outOfTheIce } from '../../modes/driving';
import { Film, type Shot } from '../../modes/mode';
import { ding } from '../../music';
import type { Play } from '../../play';
import { give } from '../../rules/game';
import type { Boulder } from '../../rules/land';
import { fall, falls, newTooth, ram, rammer, type Piece, type Tooth } from '../../rules/icefall';
import { clamp, hills, luck, mix, smooth } from '../../rules/noise';
import { newLoad } from '../../rules/rope';
import { Bits } from '../../scene/bits';
import { glue, paint, put } from '../../scene/models';
import { icePaint } from '../../scene/places';
import { ball } from '../../scene/shapes';
import { V } from '../../world';
import { placeAll } from '../bench';
import { dress } from '../home';
import { roam } from '../roam';
import { lines, words } from '../words';
import type { Wish } from './index';
import { leave } from './left';
import { goalOf, home, say } from './ride';
import { sign } from './sign';
import { crack, crash, groan } from './sounds';

const AT = { x: 30, z: -434 };
const HOME = { x: 30, z: -66, r: 20, name: 'the town' };

const PALE = new THREE.Color('#e6f6fb');
const MID = new THREE.Color('#7fc0da');
const DEEP = new THREE.Color('#1f6f96');
/** Ice from the foot to the crown: thick below, thin in the middle, and heavy on top. "to" says how much of it still stands. */
const wide = (v: number) => mix(3.3, 1.75, smooth(0, 0.5, v)) + 1.1 * smooth(0.62, 0.86, v) * (1 - smooth(0.93, 1, v) * 0.75);
function column(high: number, to: number) {
  const [n, m] = [22, 18];
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const c = new THREE.Color();
  for (let j = 0; j <= m + 1; j++) for (let i = 0; i <= n; i++) {
    const v = Math.min(1, j / m) * to;
    const a = (i / n) * 6.2832;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    const rib = 0.82 + 0.34 * Math.abs(Math.sin(a * 2.5 + v * 1.4)) + (hills(s * 1.7 + 4, k * 1.7 + v * 6 + 4, 71, 2) - 0.5) * 0.5;
    const torn = to < 1 && j >= m ? (hills(s * 2 + 7, k * 2 + 7, 13, 2) - 0.5) * 3 : 0;
    const r = j > m ? 0 : wide(v) * rib;
    pos.push(s * r + v * v * 0.9, v * high - 0.8 + torn * (j > m ? 0.3 : 1) + (j > m ? 0.3 : 0), k * r);
    c.copy(DEEP).lerp(MID, clamp(0.25 + rib * 0.35 + v * 0.3)).lerp(PALE, clamp(smooth(0.35, 1, v) * 0.7 + (rib - 1) * 0.7 + (to < 1 && j >= m ? 0.5 : 0)));
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function lump(seed: number) {
  const g = new THREE.BoxGeometry(1.7, 1.5, 1.6, 2, 2, 2).toNonIndexed();
  const q = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(q.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
    const k = 0.84 + hills(x * 1.3 + seed, z * 1.3 + y * 1.7 + seed, seed, 2) * 0.34 - (Math.abs(x) > 0.8 && Math.abs(y) > 0.7 ? 0.12 : 0);
    q.setXYZ(i, x * k, y * k, z * k);
    c.copy(MID).lerp(PALE, clamp(0.4 + y * 0.45)).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** What sits on top: a heavy lump that the wind has been at, with snow on its shoulders and teeth of its own. "at" is its middle. */
function crownOf(): THREE.Group {
  const g = new THREE.Group();
  const roll = luck(29);
  const lumps: THREE.Mesh[] = [];
  for (const [x, y, z, s, ry] of [[0, 0, 0, 2.5, 0.3], [-1.25, -0.5, 0.6, 1.6, 1.1], [1.3, -0.35, -0.3, 1.75, 2.2], [0.3, 1.1, -0.2, 1.5, 0.8]]) {
    const m = new THREE.Mesh(lump(3 + s), icePaint);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.scale.set(s, s * 0.85, s);
    m.castShadow = true;
    g.add(m);
    lumps.push(m);
  }
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 6.283;
    const l = 0.7 + roll() * 1.5;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.13 + l * 0.06, l, 6).translate(0, -l / 2, 0), tip);
    c.position.set(Math.sin(a) * (2 + roll() * 0.3), -1.1, Math.cos(a) * (1.9 + roll() * 0.3));
    c.castShadow = true;
    g.add(c);
  }
  const snow = paint('#f6fafc', { rough: 0.8 });
  put(g, ball(1, 16), snow, { x: 0.1, y: 2.1, s: [1.5, 0.5, 1.4] });
  put(g, ball(1, 14), snow, { x: -1.3, y: 0.75, z: 0.5, s: [1, 0.36, 0.95] });
  put(g, ball(1, 14), snow, { x: 1.5, y: 1.05, z: -0.2, s: [0.95, 0.36, 0.95] });
  // Gluing would take the blue out of the lumps.
  glue(g, lumps);
  return g;
}
const tip = paint('#bfe8f7', { rough: 0.12, glow: 0.08 });
/** Dark lines that climb up the front, one bundle for every bang. */
function cracks(high: number): THREE.Group[] {
  const ink = paint('#0c3b57', { rough: 0.5 });
  const roll = luck(17);
  return [0, 1, 2].map(n => {
    const g = new THREE.Group();
    for (let k = 0; k < 3 + n; k++) {
      let a = (roll() - 0.5) * 1.9;
      let v = 0.05 + n * 0.1 + roll() * 0.1;
      let from = 0.11 + n * 0.03;
      const point = () => { const r = wide(v) * 1.07; return V(Math.sin(a) * r + v * v * 0.9, v * high - 0.8, Math.cos(a) * r); };
      let old = point();
      for (let i = 0; i < 7 + n * 2; i++) {
        a += (roll() - 0.5) * 0.62;
        v += 0.02 + roll() * 0.055;
        const p = point();
        const long = p.distanceTo(old);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(from * 0.8, from, long * 1.1, 5), ink);
        m.position.copy(p).lerp(old, 0.5);
        m.quaternion.setFromUnitVectors(V(0, 1, 0), p.clone().sub(old).normalize());
        g.add(m);
        from *= 0.82;
        old = p;
      }
    }
    glue(g);
    return g;
  });
}

class Ramming extends Driving {
  tooth: Tooth = newTooth(AT.x, AT.z);
  hitBy = 0;
  private foot = this.w.land.at(AT.x, AT.z);
  private model = new THREE.Group();
  private crown: THREE.Group;
  private lines: THREE.Group[];
  private lumps: THREE.InstancedMesh;
  private spots: THREE.InstancedMesh;
  private rings: THREE.InstancedMesh;
  private splinters: Bits;
  private rock: Boulder = { x: AT.x, z: AT.z, r: 3.4, turn: 0, kind: 'ice' };
  private calm = 0;
  private landed = 0;
  constructor(p: Play) {
    super(p, { goal: goalOf('ice', 'ram'), free: true, quiet: true });
    this.trip.pilot = rammer(() => this.tooth);
    const body = new THREE.Mesh(column(this.tooth.high, 0.84), icePaint);
    body.castShadow = body.receiveShadow = true;
    this.crown = new THREE.Group();
    this.crown.add(crownOf());
    this.crown.position.set(0.8, this.tooth.high - 1.2, 0);
    this.lines = cracks(this.tooth.high);
    this.lines.forEach(l => { l.visible = false; });
    this.model.add(body, this.crown, ...this.lines);
    this.lumps = new THREE.InstancedMesh(lump(5), icePaint, 40);
    this.lumps.castShadow = true;
    const dark = new THREE.MeshBasicMaterial({ color: '#16303f', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const line = new THREE.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.spots = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), dark, 40);
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), line, 40);
    for (const m of [this.lumps, this.spots, this.rings]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.splinters = new Bits(new THREE.TetrahedronGeometry(0.7), new THREE.MeshStandardMaterial({ roughness: 0.15, flatShading: true, emissive: '#2f9fd0', emissiveIntensity: 0.12 }), 110, this.w.land.at);
  }
  begin() {
    super.begin();
    this.model.position.set(AT.x, this.foot, AT.z);
    this.w.scene.add(this.model, this.lumps, this.spots, this.rings, this.splinters.mesh);
    this.w.land.boulders.push(this.rock);
    this.draw();
  }
  end() {
    super.end();
    this.w.scene.remove(this.model, this.crown, this.lumps, this.spots, this.rings, this.splinters.mesh);
    const i = this.w.land.boulders.indexOf(this.rock);
    if (i >= 0) this.w.land.boulders.splice(i, 1);
  }
  get crownPiece(): Piece | undefined { return this.tooth.pieces.find(q => q.crown); }
  move(real: number) {
    const dt = real * this.pace;
    const noise = super.move(dt);
    const { w } = this;
    const r = w.r;
    this.calm -= dt;
    if (r.bump > 0.08 && this.calm < 0 && Math.hypot(r.x - AT.x, r.z - AT.z) < 8.5 && !this.tooth.down) {
      this.calm = 0.7;
      this.tooth = ram(this.tooth, Math.max(0.1, r.bump), r);
      this.bang(r.bump);
    }
    const was = this.tooth.pieces;
    const done = fall(this.tooth, dt, w.land.at, r);
    this.tooth = done.tooth;
    done.tooth.pieces.forEach((q, i) => {
      if (q.hit && !was[i].hit) this.meets(q);
      if (q.thud > 0.05) this.lands(q);
    });
    this.splinters.move(dt);
    this.draw();
    const c = this.crownPiece;
    // While the crown comes down, everybody has a little more time.
    this.pace = c && !c.rests && c.waits <= 0 && c.y > this.foot + 2.4 ? 0.5 : 1;
    if (c?.rests) { this.landed += dt; if (this.landed > 1.1 && this.answer === null) this.answer = 'there'; }
    return noise;
  }
  private bang(hard: number) {
    const { w, tooth } = this;
    crack(0.7 + hard);
    groan(clamp(tooth.hits / 3));
    w.shake = Math.max(w.shake, 0.4 + hard * 0.6);
    this.lines.forEach((l, i) => { if (i < tooth.hits || tooth.crack > 0.3 + i * 0.28) l.visible = true; });
    const from = V(w.r.x - AT.x, 0, w.r.z - AT.z).normalize();
    for (let i = 0; i < 26; i++) this.splinters.add({ x: AT.x + from.x * 2.9, y: this.foot + 0.6 + Math.random() * 1.6, z: AT.z + from.z * 2.9, vx: from.x * (1 + Math.random() * 4) + (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 4, vz: from.z * (1 + Math.random() * 4) + (Math.random() - 0.5) * 6, size: 0.1 + Math.random() * 0.26, color: Math.random() < 0.5 ? '#dff4fb' : '#8fd0e6', life: 3.5 });
    for (let i = 0; i < 10; i++) w.dust.puff({ at: V(AT.x + (Math.random() - 0.5) * 5, this.foot + 9 + Math.random() * 6, AT.z + Math.random() * 3), speed: V(0, -1, 0.6), spread: 1, size: 1, grows: 2.5, life: 2.4, a: 0.35, color: '#eaf7fc', drag: 0.6, falls: 0.8 });
    if (tooth.down) { this.model.remove(this.crown); w.scene.add(this.crown); say(this.p, 'ice', 'crown', 4); } else if (tooth.hits === 1) say(this.p, 'ice', 'groan'); else if (tooth.hits === 2) say(this.p, 'ice', 'two');
  }
  /** Right on the head. */
  private meets(q: Piece) {
    this.hitBy++;
    crack(0.5 + q.r * 0.4);
    this.w.shake = Math.max(this.w.shake, 0.3 + q.r * 0.3);
    this.w.bounce(0.3 + q.r * 0.5);
    for (let i = 0; i < 12; i++) this.splinters.add({ x: q.x, y: q.y, z: q.z, vx: (Math.random() - 0.5) * 6, vy: 1 + Math.random() * 3, vz: (Math.random() - 0.5) * 6, size: 0.08 + Math.random() * 0.2, color: '#dff4fb', life: 2.5 });
    say(this.p, 'ice', 'hit');
  }
  private lands(q: Piece) {
    const { w } = this;
    if (q.crown) { crash(1); w.shake = 1.2; } else crash(0.12 + q.thud * 0.35);
    const n = q.crown ? 40 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      const fast = (q.crown ? 7 : 2.4) * (0.6 + Math.random() * 0.7);
      w.dust.puff({ at: V(q.x + Math.sin(a) * q.r, q.y - q.r * 0.6, q.z + Math.cos(a) * q.r), speed: V(Math.sin(a) * fast, 1 + Math.random() * 2, Math.cos(a) * fast), spread: 0.8, size: q.crown ? 1.8 : 0.8, grows: 3.5, life: q.crown ? 2.4 : 1.2, a: 0.34, color: i % 3 ? '#eaf7fc' : '#fbd6b8', drag: 1.3 });
    }
    for (let i = 0; i < (q.crown ? 40 : 4); i++) this.splinters.add({ x: q.x, y: q.y, z: q.z, vx: (Math.random() - 0.5) * 9 * q.r, vy: 1 + Math.random() * 3 * q.r, vz: (Math.random() - 0.5) * 9 * q.r, size: 0.08 + Math.random() * 0.22 * q.r, color: '#cfeefa', life: 4 });
  }
  getOut = () => { /* Not under falling ice. */ };
  /** A good run-up. */
  protected back() { return { x: AT.x + 5, z: AT.z + 30, turn: Math.PI + 0.165 }; }
  card() { const c = super.card(); return c.kind === 'drive' ? { ...c, free: false } : c; }
  private draw() {
    const t = this.tooth;
    const away = Math.atan2(this.w.r.x - t.x, this.w.r.z - t.z);
    this.model.rotation.set(Math.cos(away) * -t.lean * 0.16, 0, Math.sin(away) * t.lean * 0.16);
    const m = new THREE.Matrix4();
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    const q = new THREE.Quaternion();
    for (let i = 0; i < 40; i++) {
      const p = t.pieces[i];
      const there = p && p.waits <= 0 && !p.crown;
      if (p?.crown && p.waits <= 0) { this.crown.position.set(p.x, p.y, p.z); this.crown.rotation.set(p.turned, p.turned * 0.7, p.turned * 0.4); this.crown.scale.setScalar(0.85); }
      const s = p?.r ?? 0;
      this.lumps.setMatrixAt(i, there ? m.compose(V(p.x, p.y, p.z), q.setFromEuler(new THREE.Euler(p.turned, p.turned * 0.7, p.turned * 0.4)), V(s, s, s)) : none);
      const falling = p && !p.rests && p.waits < 0.7;
      if (!falling) { this.spots.setMatrixAt(i, none); this.rings.setMatrixAt(i, none); continue; }
      const g = this.w.land.at(p.x, p.z);
      const left = Math.max(0, falls(p, g));
      const at = V(p.x + p.vx * left * 0.8, 0, p.z + p.vz * left * 0.8);
      at.y = this.w.land.at(at.x, at.z) + 0.1;
      q.setFromUnitVectors(V(0, 1, 0), V(...this.w.land.up(at.x, at.z)));
      const r = p.r * 1.35 + 0.35;
      this.rings.setMatrixAt(i, m.compose(at, q, V(r, 1, r)));
      const k = r * clamp(1 - left / 3.4);
      this.spots.setMatrixAt(i, m.compose(at, q, V(k, 1, k)));
    }
    for (const x of [this.lumps, this.spots, this.rings]) x.instanceMatrix.needsUpdate = true;
  }
  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    const { r } = this.w;
    const d = Math.hypot(r.x - AT.x, r.z - AT.z);
    const near = smooth(70, 26, d);
    const c = this.crownPiece;
    const top = V(AT.x, this.foot + (c && c.waits <= 0 ? c.y - this.foot : 8), AT.z);
    if (c && c.waits <= 0) top.set(c.x, c.y, c.z);
    shot.eye.y = mix(shot.eye.y, r.y + 4.2, near * 0.6);
    shot.eye.add(V(r.x - AT.x, 0, r.z - AT.z).normalize().multiplyScalar(near * 6));
    shot.aim.lerp(top, near * (c ? 0.6 : 0.5));
    shot.wide = mix(shot.wide, 64, near);
    outOfTheIce(shot.eye, r);
    if (!c || c.waits > 0) return;
    // The great moment from below, from beside the rover.
    const way = V(r.x - AT.x, 0, r.z - AT.z).normalize();
    shot.eye = V(r.x, 0, r.z).addScaledVector(way, 9.5).add(V(way.z * 6.5, 0, -way.x * 6.5));
    outOfTheIce(shot.eye, r);
    shot.eye.y = this.w.land.at(shot.eye.x, shot.eye.z) + 2.4;
    shot.aim = V(c.x, c.y, c.z).lerp(V(r.x, r.y + 2, r.z), 0.5);
    shot.wide = 62;
    shot.speed = 2.6;
  }
}

function* fetch(p: Play): Scene<boolean> {
  const w = p.world;
  const hour = w.stage.hour;
  const later = hour < 12 ? hour + 2 : hour;
  const stump = showTooth(p, false);
  const no = function* (): Scene<boolean> { yield* home(p, hour); return false; };
  // In the rover at once, or on foot if somebody really wants to.
  const there = yield* roam(p, { goal: goalOf('ice', 'go'), to: { x: AT.x, z: AT.z, r: 52, name: 'the wall' }, alone: true, leave: 'Not now' });
  if (there === 'left') return yield* no();
  say(p, 'ice', 'see');
  if (w.pilot.visible) { w.pilot.visible = false; w.r = { ...w.r, x: AT.x + 6, z: AT.z + 42, y: w.land.at(AT.x + 6, AT.z + 42), turn: Math.PI, speed: 0, slide: 0, vy: 0, ground: true }; }
  stump();
  const ramming = new Ramming(p);
  p.leave = 'Not now';
  const how: string = yield* p.play(ramming);
  p.leave = null;
  if (how === 'left') return yield* no();
  const q = ramming.crownPiece!;
  const ice = newLoad('ice', q.x, q.z, w.land, Math.atan2(w.r.x - q.x, w.r.z - q.z));
  const broken = showTooth(p, true);
  w.loads.show(ice);
  let whole = 1;
  let cried = 0;
  const chips = new Bits(new THREE.TetrahedronGeometry(0.7), new THREE.MeshStandardMaterial({ roughness: 0.15, flatShading: true, emissive: '#2f9fd0', emissiveIntensity: 0.12 }), 60, w.land.at);
  const swept = leave(p, { model: chips.mesh, move: dt => chips.move(dt) });
  let hooked = false;
  const towed = yield* roam(p, {
    goal: goalOf('ice', 'tow'), drive: true, alone: true, leave: 'Not now', loads: [ice], home: HOME,
    more: (_, dt) => {
      cried -= dt;
      if (!hooked && w.rope.on) { hooked = true; say(p, 'ice', 'hooked', 5); }
      if (!ice.bump || ice.bump < 0.12) return;
      const off = Math.min(whole - 0.7, ice.bump * 0.05);
      whole -= Math.max(0, off);
      w.loads.model(ice)?.scale.setScalar(mix(0.82, 1, (whole - 0.7) / 0.3));
      for (let i = 0; i < 3 + ice.bump * 14; i++) chips.add({ x: ice.x, y: ice.y + 1, z: ice.z, vx: ice.vx * 0.6 + (Math.random() - 0.5) * 6, vy: 1 + Math.random() * 3, vz: ice.vz * 0.6 + (Math.random() - 0.5) * 6, size: 0.1 + Math.random() * 0.25, color: '#cfeefa', life: 5 });
      if (cried < 0) { crack(0.3 + ice.bump * 0.5); cried = 0.4; if (ice.bump > 0.3) say(p, 'ice', 'bump'); }
    },
  });
  if (towed === 'left') { w.loads.take(ice); swept(); broken(); return yield* no(); }
  ding('thump');
  say(p, 'ice', 'home');
  yield 1.8;
  yield* home(p, later, () => { w.loads.take(ice); swept(); }, 'ice');
  const off = lick(p);
  const end = words.wishes.ice.end as Record<string, Line[]>;
  yield* p.say(lines(p, whole > 0.95 ? end.whole : end.all));
  off();
  p.game = give(p.game!, 'iceGround', 'iceGround');
  dress(p);
  yield* placeAll(p, goalOf('ice', 'lay'));
  return true;
}

const teeth = new Map<boolean, THREE.Object3D>();
let gone: () => void = () => {};
/** The tooth before, and what is left of it afterwards. */
function showTooth(p: Play, broken: boolean) {
  gone();
  let g = teeth.get(broken);
  if (!g) {
    g = new THREE.Group();
    const body = new THREE.Mesh(column(15, broken ? 0.3 : 0.84), icePaint);
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    if (!broken) {
      const crown = crownOf();
      crown.position.set(0.8, 13.8, 0);
      g.add(crown);
    } else {
      const roll = luck(3);
      for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(lump(5), icePaint); const a = (roll() - 0.5) * 3; const far = 5 + roll() * 5; m.position.set(Math.sin(a) * far, 0.2, Math.cos(a) * far); m.rotation.set(roll() * 6, roll() * 6, roll() * 6); m.scale.setScalar(0.3 + roll() * 0.5); m.castShadow = true; g.add(m); }
    }
    teeth.set(broken, g);
  }
  g.position.set(AT.x, p.world.land.at(AT.x, AT.z), AT.z);
  const rock: Boulder = { x: AT.x, z: AT.z, r: 3.4, turn: 0, kind: 'ice' };
  p.world.land.boulders.push(rock);
  return gone = leave(p, { model: g, wall: { x: AT.x, z: AT.z, r: 3.4, high: broken ? 4 : 15 }, undo: () => { const k = p.world.land.boulders.indexOf(rock); if (k >= 0) p.world.land.boulders.splice(k, 1); } });
}
const BLOCK = { x: -56, z: 21.5 };
/** Everybody has come to look at it. Ben stands a little too near. */
function lick(p: Play): () => void {
  const w = p.world;
  const y = w.land.at(BLOCK.x, BLOCK.z);
  // As seen in the picture: to the right, and further away.
  const side = -2.62;
  const beside = (id: string, right: number, far: number, does: string) => { const s = w.person(id); s.put(BLOCK.x + Math.cos(side) * right - Math.sin(side) * far, BLOCK.z - Math.sin(side) * right - Math.cos(side) * far); s.face(BLOCK.x, BLOCK.z); s.free = false; s.do(does); return s; };
  const ben = beside('ben', 1.5, 0.1, 'look');
  const u = w.person('uma');
  const was = { x: u.x, z: u.z, turn: u.turn };
  const uma = beside('uma', -0.5, 2, 'proud');
  w.pilot.visible = false;
  p.enter(new Film(p, (shot, t) => {
    const a = side + Math.min(t, 12) * 0.02;
    shot.eye = V(BLOCK.x + Math.sin(a) * 6.4, y + 1.9, BLOCK.z + Math.cos(a) * 6.4);
    shot.aim = V(BLOCK.x, y + 1.25, BLOCK.z);
    shot.wide = 42; shot.model = 0.5; shot.shadows = 20; shot.speed = 2;
  }));
  p.cutTo();
  return () => { ben.free = true; ben.do(''); uma.do(''); uma.put(was.x, was.z, was.turn); w.pilot.visible = true; };
}
/** The stump stays out there. A corner of the block lies in the town, and somebody has put a sign beside it. */
function stays(p: Play) {
  showTooth(p, true);
  const w = p.world;
  const m = new THREE.Mesh(lump(9), icePaint);
  const at = BLOCK;
  m.scale.setScalar(0.85);
  m.castShadow = m.receiveShadow = true;
  m.position.set(at.x, w.land.at(at.x, at.z) + 0.5, at.z);
  m.rotation.y = 0.5;
  leave(p, { model: m, wall: { ...at, r: 0.8, high: 1.1 } });
  sign(p, (words.signs as Record<string, string>).ice, at.x + 2, at.z - 0.2, -2.5);
}

export const wish: Wish = {
  go: fetch,
  always: p => { if (!p.game?.wishes.includes('ice')) showTooth(p, false); },
  stays,
};
