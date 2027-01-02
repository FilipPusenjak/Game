// Everything that stands on the plain in the first night: the ship, its lamps, the wreck, the reactor, the rover, and the people.
import * as THREE from 'three';
import type { Lamp } from '../engine';
import { beam, lump } from '../fx';
import { Props } from '../game';
import { Kit, slab } from '../hardware';
import { clamp, dice, mix } from '../noise';
import { doors, type Doing } from '../doing';
import { gait } from '../gait';
import type { Foot } from '../rules/foot';
import type { Stone } from '../rules/field';
import type { Land } from '../rules/land';
import { CAR } from '../rules/rover';
import { ROPE, SLED } from '../rules/tow';
import { BANDS, camp, CORE, CRATES, NOSE, PIECES, TAIL } from '../rules/place';
import { decks, type Night } from '../rules/night';
import { doorOf, type Errand } from '../rules/errand';
import { Ship } from '../ship';
import { Glows, Strand } from '../small';
import { Person, type Pose } from '../suit';
import { crate, mast, reactor, rover, stuff } from '../things';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type High = (x: number, z: number) => number;
const NONE: Pose = { low: 0.03, left: [0.12, 0.04], right: [0.14, -0.05], lean: [0.02, 0] };
const FLAT = [0, 0, 0, 0, 0, 0];
/** Somebody of the crew who works near the ship. "id" is who that is, and "does" what they are busy with. */
interface Hand { id: string; who: Person; x: number; z: number; turn: number; does: 'look' | 'work' | 'wave'; seed: number }

export class Camp {
  props: Props;
  ship = new Ship('01', 'RESOLUTE', { dust: 1 });
  rover = rover();
  /** what the player's hands are busy with */
  doing?: Doing;
  private door = doors(this.rover);
  core = reactor();
  me = new Person('#b5431c', 0.55, 14, 1, true);
  park = new Person('#3f6f8f', 1, 10, 2, true);
  glows = new Glows();
  rope: Strand;
  cable: Strand;
  hands: Hand[] = [];
  tail: Ship;
  nose: Ship;
  ember = V();
  private straps: THREE.Group[] = [];
  private masts: { at: THREE.Vector3; cone: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; strong: number }[] = [];
  private lights: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private lights2: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private posts: THREE.Vector3[] = [];
  private pieces: THREE.Vector3[] = [];
  place: ReturnType<typeof camp>;
  /** how brightly the lamps of the rover burn. They are turned down while somebody walks in front of them */
  beam = 1;
  constructor(scene: THREE.Scene, s: { x: number; z: number }, private high: High) {
    const p = (this.props = new Props(scene));
    const c = (this.place = camp(s));
    this.ship.group.position.set(s.x, high(s.x, s.z), s.z);
    this.ship.group.rotation.y = Math.PI / 3;
    p.add(this.ship.group);
    // The wreck
    const lay = (x: Ship, at: typeof TAIL, roll: number, sink: number, tip: number) => {
      const g = x.group;
      const mid = [at.x + Math.sin(at.turn) * (at.from + at.to) * 0.5, at.z + Math.cos(at.turn) * (at.from + at.to) * 0.5];
      g.position.set(at.x, high(mid[0], mid[1]) + sink, at.z);
      g.quaternion.setFromEuler(new THREE.Euler(0, at.turn, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + tip, 0, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll));
      p.add(g); g.updateMatrixWorld(true);
    };
    this.tail = new Ship('04', 'AMITY', { legs: false, part: [-99, 36.5], dust: 1.1, lamps: false });
    lay(this.tail, TAIL, -1.35, 3.6, -0.06);
    this.nose = new Ship('04', 'AMITY', { legs: false, part: [39, 99], dust: 1.1, lamps: false });
    lay(this.nose, NOSE, 2.6, 2.4, 0.05);
    this.ember.copy(this.tail.group.localToWorld(V(0, 33, 0)));
    for (const q of CRATES) { const g = crate(q.seed, 0.9 + (q.seed % 3) * 0.12); this.on(g, q.x, q.z, q.turn, 0.06); g.rotateZ(((q.seed * 37) % 10) * 0.05 - 0.22); p.add(g); }
    // Pieces that still glow
    for (const [i, q] of PIECES.entries()) {
      const g = new THREE.IcosahedronGeometry(1, 2);
      const a = g.getAttribute('position') as THREE.BufferAttribute;
      const k = dice(i * 17 + 3);
      const seen = new Map<string, number>();
      for (let j = 0; j < a.count; j++) { const key = [a.getX(j), a.getY(j), a.getZ(j)].map(x => x.toFixed(2)).join(); const o = seen.get(key) ?? 0.62 + k() * 0.55; seen.set(key, o); a.setXYZ(j, a.getX(j) * o * q.r, a.getY(j) * o * q.r * 0.42, a.getZ(j) * o * q.r * 0.8); }
      const m = new THREE.Mesh(g, lump(0.55));
      const y = high(q.x, q.z) + q.r * 0.12;
      m.position.set(q.x, y, q.z); m.rotation.y = i * 1.9;
      p.add(m);
      this.pieces.push(V(q.x, y + q.r * 0.5, q.z));
    }
    // The floor plate of the reactor, and three bands over its feet
    const m = stuff();
    const plate = new Kit().add(m.grey, slab(3.5, 0.14, 4.2, 0.05), 0, 0.03, -0.1).add(m.dark, slab(3.1, 0.04, 3.8, 0.02), 0, 0.11, -0.1).build();
    this.on(plate, CORE.x, CORE.z, CORE.turn); p.add(plate);
    for (const b of BANDS) {
      const [dx, dz] = [b.x - CORE.x, b.z - CORE.z];
      const d = Math.hypot(dx, dz);
      const g = new THREE.Group();
      const k = new Kit();
      // It starts at the plate and reaches over the shoulder of the reactor.
      k.hose(m.orange, [[0, 0, 0], [0, 0.75, -d * 0.16], [0, 1.45, -d * 0.44], [0, 1.95, -d * 0.66]], 0.055).add(m.steel, slab(0.26, 0.3, 0.2, 0.03), 0, 0.14, 0);
      g.add(k.build());
      const r = (d * 0.86) / d;
      g.position.set(CORE.x + dx * r, high(b.x, b.z) + 0.12, CORE.z + dz * r);
      g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(dx, dz);
      p.add(g); this.straps.push(g);
    }
    p.add(this.core); p.add(this.rover); p.add(this.me.group); p.add(this.park.group); p.add(this.glows.mesh);
    this.rope = new Strand(m.orange, 0.042); this.cable = new Strand(m.dark, 0.05);
    p.add(this.rope.mesh); p.add(this.cable.mesh);
    // The lamps of the rover, as one sees them in dust
    this.lights = beam(46, 0.36, [1, 0.9, 0.74], 1); this.lights2 = beam(30, 0.3, [1, 0.9, 0.74], 1);
    p.add(this.lights); p.add(this.lights2);
    // Lamps on masts: one for the ring, two for the ship
    for (const [x, z, h, tx, tz, strong] of [[c.ring.x + 10.5, c.ring.z + 7, 6.2, c.ring.x - 1, c.ring.z - 1, 1], [s.x - 15, s.z + 20, 6.8, s.x, s.z, 0.8], [s.x + 21, s.z - 17, 6.2, s.x + 3, s.z, 0.8]]) {
      const q = mast(h);
      const y = high(x, z);
      q.group.position.set(x, y, z); q.group.rotation.y = Math.atan2(tx - x, tz - z);
      p.add(q.group);
      const at = V(x, y + h, z);
      const to = V(tx, high(tx, tz) + (strong < 1 ? 7 : 0.6), tz);
      const cone = beam(at.distanceTo(to) * 1.5, 0.44, [1, 0.74, 0.46], 1);
      cone.position.copy(at); cone.quaternion.setFromUnitVectors(V(0, -1, 0), to.sub(at).normalize());
      p.add(cone);
      this.masts.push({ at, cone, strong });
    }
    // Little lamps that mark the ring
    const ring = new Kit();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; const [x, z] = [c.ring.x + Math.sin(a) * 7.2, c.ring.z + Math.cos(a) * 7.2]; const y = high(x, z); ring.add(m.dark, new THREE.CylinderGeometry(0.1, 0.16, 0.16, 12), x, y + 0.06, z).add(m.lamp, new THREE.CylinderGeometry(0.06, 0.06, 0.07, 10), x, y + 0.17, z); this.posts.push(V(x, y + 0.2, z)); }
    p.add(ring.build());
    // The drum with the cable
    const drum = new Kit();
    for (const x of [-0.5, 0.5]) drum.add(m.orange, new THREE.CylinderGeometry(0.72, 0.72, 0.07, 30).rotateZ(Math.PI / 2), x, 0.72, 0);
    drum.add(m.dark, new THREE.CylinderGeometry(0.56, 0.56, 0.94, 30).rotateZ(Math.PI / 2), 0, 0.72, 0).add(m.steel, new THREE.CylinderGeometry(0.06, 0.06, 1.3, 10).rotateZ(Math.PI / 2), 0, 0.72, 0);
    this.on(p.add(drum.build()), c.plug.x - 1.3, c.plug.z - 0.3, 0.5);
    for (const [x, z, t, n] of [[s.x + 19, s.z + 12, 0.4, 11], [s.x + 21.6, s.z + 12.6, 0.52, 12], [s.x + 15, s.z - 9, 1.3, 13]]) this.on(p.add(crate(n, 0.95)), x, z, t);
    const crew = (id: string, x: number, z: number, turn: number, does: Hand['does'], stripe: string, seed: number) => { const who = new Person(stripe, 0.7, 12, 2, true); p.add(who.group); this.hands.push({ id, who, x, z, turn, does, seed }); };
    crew('weir', c.ring.x - 5.5, c.ring.z + 7.5, 2.2, 'wave', '#c98a1d', 1);
    crew('tuilagi', c.plug.x + 0.4, c.plug.z - 1.9, -0.3, 'work', '#4f7a52', 2);
    crew('strand', c.plug.x + 2.2, c.plug.z - 2.6, -1.0, 'look', '#7b5a8c', 3);
  }
  /** Puts something down so that it lies as the ground does. */
  /** the stones that lie around a place */
  stones: Land['stones'] = () => [];
  private ride = V();
  /** how bright the lamp at the back is: it lights whatever hangs on the rope */
  private rear = 0;
  private hop = 0;
  /** How high a wheel stands on the small rocks here. */
  private onRock(list: Stone[], x: number, z: number) {
    let up = 0;
    for (const s of list) { const d = Math.hypot(s.x - x, s.z - z) / (s.size * 1.05 + 0.25); if (d < 1) up = Math.max(up, s.high * 0.8 * (1 - d * d)); }
    return up;
  }
  private on(g: THREE.Object3D, x: number, z: number, turn: number, sink = 0) {
    const h = this.high;
    const n = V(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1)).normalize();
    g.position.set(x, h(x, z) - sink, z);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn));
  }
  clear() { this.props.clear(); }
  /** How strongly the lamps at the ship burn: they need the same batteries as the heaters. */
  power(n: Night, t: number) { return n.start.on ? 1 : n.warm > 0 ? 0.75 + 0.25 * (n.warm / n.had) : Math.max(0, 0.16 * (1 - n.cold / 60)) * (Math.sin(t * 23) > -0.2 ? 1 : 0.4); }

  /** One picture of all of it. "walks" is who the player is, "t" the time. */
  show(e: Errand, t: number, dt: number, storm: number, eye: THREE.Vector3, kneel: number, lamps: Lamp[], lit: number) {
    const { high } = this;
    const c = e.car;
    const g = this.rover;
    // The wheels climb over small rocks, and the body rides along with them.
    const near = this.stones(c.x, c.z, 5).filter(s => s.size < CAR.over);
    const rocks = near.length ? g.wheels.map(w => V(w.position.x, 0, w.position.z).applyMatrix4(g.matrixWorld)).map(a => this.onRock(near, a.x, a.z)) : FLAT;
    const up = (list: number[]) => list.reduce((a, i) => a + rocks[i], 0) / list.length;
    const [lift, nose, lean] = [up([0, 1, 2, 3, 4, 5]), (up([2, 5]) - up([0, 3])) / 4.3, (up([3, 4, 5]) - up([0, 1, 2])) / 3.24];
    const soft = Math.min(1, dt * 14);
    this.ride.lerp(V(lift, nose, lean), soft);
    g.position.set(c.x, c.y + this.ride.x, c.z);
    g.rotation.order = 'YXZ';
    g.rotation.set(c.pitch - this.ride.y, c.turn, c.roll + this.ride.z);
    g.updateMatrixWorld(true);
    g.wheels.forEach((w, i) => {
      w.rotation.x = c.drove / 0.62;
      w.rotation.y = (i % 3 === 0 ? -0.42 : i % 3 === 2 ? 0.3 : 0) * c.wheel * -1;
      const a = V(w.position.x, 0, w.position.z).applyMatrix4(g.matrixWorld);
      const want = c.ground ? clamp(high(a.x, a.z) + rocks[i] - a.y, -0.3, 0.42) : -0.2;
      w.position.y += (0.62 + want - w.position.y) * Math.min(1, dt * 18);
    });
    // The reactor on its sledge
    this.on(this.core, e.core.x, e.core.z, e.core.turn);
    if (e.core.y > this.core.position.y + 0.05) this.core.position.y = e.core.y;
    this.hop += (this.onRock(this.stones(e.core.x, e.core.z, 3).filter(s => s.size < SLED.over), e.core.x, e.core.z) - this.hop) * soft;
    this.core.position.y += this.hop;
    this.core.updateMatrixWorld(true);
    this.straps.forEach((s, i) => { const b = e.n.bands[i]; s.rotation.x += ((b >= 1 ? 1.45 : 0) - s.rotation.x) * Math.min(1, dt * 7); s.rotation.z = b > 0 && b < 1 ? Math.sin(t * 40) * 0.02 : 0; });
    // The player
    const me = this.me;
    const busy = e.mode !== 'car' || this.doing?.now?.what === 'in' && !this.doing.now.done;
    me.group.visible = busy;
    this.door(this.doing?.door ?? { k: 0, side: 1 });
    if (me.group.visible) {
      const make = (f: Foot) => gait(f, t, e.mode === 'rods' ? 'hands' : kneel > 0.02 ? 'kneels' : e.carry ? 'holds' : 'free', kneel);
      const a = this.doing?.show(e.foot, g, make, high);
      if (a) me.stand(a.pose, a.ground); else me.stand(make(e.foot), high);
    }
    const hand = V(-0.04, -0.1, 0.02).applyMatrix4(me.bones.wristR.matrixWorld);
    // Yuna Park
    const q = e.n.park;
    this.park.group.visible = q === 'waits' || q === 'walks' || q === 'dead';
    if (this.park.group.visible) {
      const pose = gait(e.park, t, q === 'walks' ? 'free' : 'sits');
      if (q === 'dead') pose.bones!.head = [0.55, 0.25, 0.1];
      if (q === 'walks') { pose.lean = [(pose.lean?.[0] ?? 0) + 0.12, Math.sin(e.park.steps * Math.PI) * 0.13]; }
      this.park.stand(pose, high);
      // Nobody walks through the camera.
      if (Math.hypot(e.park.x - eye.x, e.park.y + 1.3 - eye.y, e.park.z - eye.z) < 1.3 || Math.hypot(e.park.x - eye.x, e.park.z - eye.z) > 400) this.park.group.visible = false;
    }
    for (const h of this.hands) {
      const near = Math.hypot(h.x - eye.x, h.z - eye.z);
      const out = e.n.dead.includes(h.id) || (e.n.warm <= 0 && !e.n.start.on && near > 90);
      if (out) h.who.group.visible = false; else if (near > 90 || e.n.start.on) h.who.group.visible = true;
      if (!h.who.group.visible || near > 400) continue;
      const to = h.does === 'work' ? h.turn : Math.atan2(c.x - h.x, c.z - h.z);
      const k = Math.sin(t * 0.7 + h.seed * 2);
      const pose: Pose = { ...NONE, at: [h.x, high(h.x, h.z), h.z], turn: h.does === 'work' ? h.turn : mix(h.turn, h.turn + clamp(Math.atan2(Math.sin(to - h.turn), Math.cos(to - h.turn)), -1.1, 1.1), 0.7), bones: { chest: [0.02 + Math.sin(t * 1.8 + h.seed) * 0.012, 0, 0], head: [-0.03, k * 0.18, 0], shoulderL: [0.03, 0, -0.2], elbowL: [-0.25, 0, 0], shoulderR: [0.03, 0, 0.2], elbowR: [-0.25, 0, 0] } };
      if (h.does === 'work') { pose.low = 0.3; pose.lean = [0.5, 0]; pose.left = [0.15, 0.22]; pose.right = [0.14, -0.2, 0.06]; pose.bones = { head: [-0.25, 0, 0], shoulderL: [-1 + k * 0.1, 0, 0.05], elbowL: [-0.5 - k * 0.15, 0.2, 0], shoulderR: [-1.1 - k * 0.1, 0, -0.05], elbowR: [-0.45 + k * 0.15, -0.2, 0] }; }
      if (h.does === 'wave' && near < 130 && e.rope.on) pose.bones!.shoulderR = [0, 0, 2.5 + Math.sin(t * 5) * 0.3];
      h.who.stand(pose, high);
    }
    // Ropes
    const back = V(0, 0.95, -CAR.back).applyMatrix4(g.matrixWorld);
    const hook = V(0, 0.55, 1.78).applyMatrix4(this.core.matrixWorld);
    this.rope.mesh.visible = e.rope.on || e.carry === 'rope';
    if (e.rope.on) this.rope.hang(back, hook, Math.max(ROPE.long - 1.2, back.distanceTo(hook) + 0.004), high, e.rope.tight > 2 ? Math.sin(t * 60) * 0.3 : 0);
    else if (this.rope.mesh.visible) this.rope.hang(back, hand, back.distanceTo(hand) * 1.05 + 0.4, high);
    const plug = V(this.place.plug.x - 0.7, high(this.place.plug.x, this.place.plug.z) + 0.5, this.place.plug.z);
    this.cable.mesh.visible = e.n.plug !== 'ship';
    if (this.cable.mesh.visible) { const end = e.n.plug === 'hand' ? hand : V(0, 0.8, -1.05).applyMatrix4(this.core.matrixWorld); this.cable.hang(plug, end, plug.distanceTo(end) * 1.06 + 1, high); }
    // ------------------------------------------------ light
    const on = this.power(e.n, t);
    for (const m of this.masts) { m.cone.visible = on > 0.02; (m.cone.material.uniforms.uCol.value as THREE.Vector3).set(1, 0.74, 0.46).multiplyScalar(on * m.strong * lit * (0.1 + storm * 0.25)); if (on > 0.02) lamps.push({ at: m.at, color: [1, 0.74, 0.46], power: 330 * on * m.strong, reach: 60 }); }
    const drives = e.mode === 'car' || Math.hypot(e.foot.x - c.x, e.foot.z - c.z) < 400;
    for (const [b, y, z, aim, k] of [[this.lights, 3.28, 1.7, -0.13, 1], [this.lights2, 1.72, 3.05, -0.05, 0.6]] as [typeof this.lights, number, number, number, number][]) {
      b.visible = drives && lit > 0.05;
      b.position.copy(V(0, y, z).applyMatrix4(g.matrixWorld));
      b.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, aim, 1).normalize().transformDirection(g.matrixWorld));
      (b.material.uniforms.uCol.value as THREE.Vector3).set(1, 0.9, 0.74).multiplyScalar(lit * k * this.beam * (0.035 + storm * 0.5));
    }
    // A lamp at the back, for whoever pulls something
    this.rear += ((e.rope.on ? 1 : 0) - this.rear) * Math.min(1, dt * 2);
    lamps.push({ at: V(0, mix(4.2, 5.2, this.rear), mix(-5.6, -8.2, this.rear)).applyMatrix4(g.matrixWorld), color: [1, 0.72 + 0.1 * this.rear, 0.5 + 0.16 * this.rear], power: mix(34, 120, this.rear) * lit, reach: 28 });
    const flick = 0.75 + 0.18 * Math.sin(t * 7.3) + 0.12 * Math.sin(t * 17.1);
    lamps.push({ at: this.ember, color: [1, 0.36, 0.1], power: 700 * flick, reach: 60 });
    for (const [i, x] of this.pieces.entries()) if (Math.hypot(x.x - eye.x, x.z - eye.z) < 160) lamps.push({ at: V(x.x, x.y + 1.2, x.z), color: [1, 0.34, 0.08], power: 26 * PIECES[i].r, reach: 26 });
    if (e.n.plug === 'in') { const k = e.n.start.on ? 1.2 : e.n.start.power; lamps.push({ at: V(e.core.x, e.core.y + 2.7, e.core.z), color: [0.5, 0.78, 1], power: 50 * k * k, reach: 24 }); }
    // ------------------------------------------------ points of light, far away
    const s = this.glows;
    s.begin();
    for (const m of this.masts) s.add(m.at.x, m.at.y, m.at.z, 1.5, on, on * 0.76, on * 0.5);
    for (const p of this.posts) s.add(p.x, p.y, p.z, 0.32, on * 0.9, on * 0.7, on * 0.45);
    for (const [i, x] of this.pieces.entries()) { const k = (0.65 + 0.35 * Math.sin(t * 3 + i * 2)) * Math.min(1, PIECES[i].r * 0.5); s.add(x.x, x.y, x.z, PIECES[i].r * 0.9, 0.8 * k, 0.2 * k, 0.04 * k); }
    if (e.rope.on) { const at = V(0, 2.75, 0).applyMatrix4(this.core.matrixWorld); const k = 0.5 + 0.5 * Math.max(0, Math.sin(t * 5)); s.add(at.x, at.y, at.z, 0.8, k, k * 0.62, k * 0.16); }
    s.add(this.ember.x, this.ember.y, this.ember.z, 5, 0.5 * flick, 0.14 * flick, 0.03 * flick);
    const wink = t % 1.6 < 0.14 ? 1 : 0;
    s.add(this.ember.x, this.ember.y + 5.2, this.ember.z, 1.1, wink, wink * 0.1, wink * 0.06);
    const top = this.ship.group.position;
    if (on > 0.1) { const k = t % 2.2 < 0.16 ? 1 : 0.1; s.add(top.x, top.y + 54, top.z, 1.4, k, k * 0.14, k * 0.08); }
    // Lamps of the rover shine at whoever stands in front of it.
    for (const x of [-0.75, -0.25, 0.25, 0.75, -0.92, 0.92]) {
      const low = Math.abs(x) > 0.8;
      const at = V(x, low ? 1.72 : 3.28, low ? 3.05 : 1.7).applyMatrix4(g.matrixWorld);
      const k = clamp(eye.clone().sub(at).normalize().dot(V(0, 0, 1).transformDirection(g.matrixWorld))) ** 2;
      if (k > 0.02) s.add(at.x, at.y, at.z, 0.5 + 0.4 * this.beam, k, k * 0.9, k * 0.74);
    }
    const head = (p: Person, k: number) => { const at = V(0, 0.27, 0.16).applyMatrix4(p.bones.head.matrixWorld); const f = clamp(eye.clone().sub(at).normalize().dot(V(0, -0.15, 1).transformDirection(p.bones.head.matrixWorld)) * 1.3); s.add(at.x, at.y, at.z, 0.34, k * f, k * f * 0.95, k * f * 0.85); };
    for (const h of this.hands) if (h.who.group.visible) head(h.who, 0.9);
    if (q === 'waits' || q === 'walks') head(this.park, 0.9);
    if (q === 'waits') { const k = t % 2 < 0.2 ? 1 : 0.12; const at = V(0, 0.5, 0).applyMatrix4(this.park.bones.chest.matrixWorld); s.add(at.x, at.y, at.z, 0.7, 0.4 * k, 0.8 * k, k); }
    s.end();
    this.ship.decks.value = this.ship.decks.value + (this.lightsUp(e.n) - this.ship.decks.value) * Math.min(1, dt * 30);
  }
  /** After the start the decks come back one by one, so the film says how many are lit. */
  back = -1;
  private lightsUp(n: Night) { return n.start.on ? clamp(this.back, 0, 5) : decks(n); }
}
export { doorOf };
