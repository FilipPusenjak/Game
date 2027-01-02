// Everything that stands and moves on the way to the water: the winch at the edge, the rover with its drill and its tanks, the rope, the rocks, and the wall when it comes down.
import * as THREE from 'three';
import type { Lamp } from '../engine';
import { doors, type Doing } from '../doing';
import { beam } from '../fx';
import { Props } from '../game';
import { gait, type Does } from '../gait';
import { Kit, slab, worn } from '../hardware';
import { clamp, dice, mix, smooth } from '../noise';
import { along, BOULDERS, carved, EDGE, END } from '../rules/deep';
import type { Foot } from '../rules/foot';
import { ANCHOR, HANG, noses } from '../rules/hang';
import type { Rover } from '../rules/rover';
import { jointOf, PUMP, type Water } from '../rules/water';
import { Glows, Strand } from '../small';
import type { Smoke } from '../smoke';
import { Person, type Pose } from '../suit';
import { stone, stoneMaterial } from '../terrain';
import { crate, drillRig, joint, mast, rover, stuff, tank, winch } from '../things';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type High = (x: number, z: number) => number;
/** Stones of one shape, which are put somewhere else in every picture. */
class Rocks {
  mesh: THREE.InstancedMesh;
  private n = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();
  constructor(seed: number, private room: number, material: THREE.Material, fine = 3) { this.mesh = new THREE.InstancedMesh(stone(seed, fine), material, room); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, size: number, a = 0, b = 0, c = 0) { if (this.n >= this.room) return; this.mesh.setMatrixAt(this.n++, this.m.compose(V(x, y, z), this.q.setFromEuler(this.e.set(a, b, c)), V(size, size, size))); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
}
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; spin: number; face: number; kind: number; still: number; /** seconds since it broke out */ age: number; sinks?: boolean }
export interface Look {
  t: number; dt: number; eye: THREE.Vector3; kneel: number; lamps: Lamp[];
  /** how brightly the lamps of the rover burn, and how thick the air is in front of them */
  lit: number; thick: number;
  /** the mast of the drill: 0 lies on the roof, 1 stands on the ground */
  up: number;
  /** in a film the rover stands somewhere else, and so do the people */
  car?: { x: number; z: number; turn: number }; stand?: { me?: Foot; guide?: Foot; does?: Does };
  /** the winch pulls the rover up the gully: the rope lies along it, from so far down */
  pulls?: number;
}
export class Below {
  props: Props;
  rover = rover();
  /** what the player's hands are busy with */
  doing?: Doing;
  private door = doors(this.rover);
  drill = drillRig();
  tanks = [tank(), tank()];
  me = new Person('#b5431c', 0.6, 14, 1, true);
  guide = new Person('#c98a1d', 0.8, 12, 1, true);
  rig = new Person('#4f7a52', 0.6, 12, 2, true);
  eyes = new Person('#3f6f8f', 0.6, 12, 2, true);
  glows = new Glows();
  rope: Strand; tail: Strand; hoses: Strand[];
  joints = [joint(), joint()];
  beam = 1;
  private winch = winch();
  private rolling: Rocks[];
  private heap: THREE.Mesh; private snow: THREE.Mesh;
  private cones: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private masts: { at: THREE.Vector3; cone: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }[] = [];
  private bits: Bit[] = [];
  private r = dice(4711);
  private noses: ReturnType<typeof noses>;
  /** a tank that falls: where, how fast, and which */
  private lost: { i: number; p: THREE.Vector3; v: THREE.Vector3; s: number }[] = [];
  private gone = new Set<number>();
  private pose = { at: V(), q: new THREE.Quaternion(), fresh: true };
  constructor(scene: THREE.Scene, private high: High, private smoke: Smoke) {
    const p = (this.props = new Props(scene));
    const m = stuff();
    // ------------------------------------------------ the rover, and what it carries
    this.drill.group.position.set(-0.35, 3.85, -3.75);
    this.rover.add(this.drill.group);
    this.tanks.forEach((t, i) => { t.position.set(i ? -1.34 : 1.34, 3.62, -0.95); this.rover.add(t); });
    p.add(this.rover); p.add(this.me.group); p.add(this.guide.group); p.add(this.glows.mesh);
    this.rope = new Strand(m.orange, 0.03); this.tail = new Strand(m.orange, 0.03); this.hoses = [new Strand(m.dark, 0.045), new Strand(m.dark, 0.045)];
    for (const s of [this.rope, this.tail, ...this.hoses]) p.add(s.mesh);
    for (const j of this.joints) p.add(j);
    this.cones = [beam(60, 0.36, [1, 0.9, 0.74], 1), beam(36, 0.3, [1, 0.9, 0.74], 1)];
    for (const c of this.cones) p.add(c);
    // What the drill brings up: sand first, and ice at the end
    const pile = (color: string, dust: number) => { const g = new THREE.LatheGeometry([[1.25, 0], [1.0, 0.06], [0.62, 0.24], [0.3, 0.36], [0.14, 0.3], [0.1, 0.05]].map(q => new THREE.Vector2(q[0], q[1])), 30); const a = g.getAttribute('position') as THREE.BufferAttribute; const r = dice(5); for (let i = 0; i < a.count; i++) { const k = 1 + (r() - 0.5) * 0.16; a.setXYZ(i, a.getX(i) * k, a.getY(i) * (1 + (r() - 0.5) * 0.3), a.getZ(i) * k); } g.computeVertexNormals(); const x = new THREE.Mesh(g, worn({ color, rough: 0.95, grain: 0.3, deep: 0.5, dust })); x.castShadow = x.receiveShadow = true; return p.add(x); };
    this.heap = pile('#6e3f24', 0.7); this.snow = pile('#c9cdd2', 0.05);
    // ------------------------------------------------ the edge, and everybody up there
    const w = this.winch;
    const E = EDGE;
    w.frame.position.set(ANCHOR.x, ANCHOR.y - 2.4, ANCHOR.z); p.add(w.frame);
    this.on(w.engine, E.x, E.z + 12, 0); p.add(w.engine);
    w.bolts.forEach((b, i) => { this.on(b, E.x + (i - 1) * 2.1, E.z + 16.5 + (i === 1 ? 0.9 : 0), 0); p.add(b); });
    for (const [x, z, t, n] of [[3.4, 19.8, 0.3, 21], [5.9, 21, 0.9, 22], [-11, 17, 1.9, 23], [-9, 20.5, 1.7, 24]]) { const c = crate(n, 0.9); this.on(c, E.x + x, E.z + z, t); p.add(c); }
    // The sledge with which they brought the winch here
    const sled = new Kit(); for (const s of [-1, 1]) sled.add(m.grey, slab(0.18, 0.2, 4.4, 0.06), s * 0.9, 0.14, 0).rod(m.steel, V(s * 0.9, 0.2, 2.2), V(s * 0.6, 0.7, 2.7), 0.05); for (let i = 0; i < 5; i++) sled.add(m.dark, slab(2.0, 0.08, 0.3, 0.02), 0, 0.3, -1.8 + i * 0.9);
    const sl = sled.build(); this.on(sl, E.x - 8, E.z + 25, 0.5); p.add(sl);
    for (const [x, z, h, tx, tz] of [[-7.5, 8, 5.2, 0, 1], [8, 7, 5.2, 0, 4]]) {
      const q = mast(h);
      const y = high(E.x + x, E.z + z);
      q.group.position.set(E.x + x, y, E.z + z); q.group.rotation.y = Math.atan2(tx - x, tz - z); p.add(q.group);
      const at = V(E.x + x, y + h, E.z + z);
      const to = V(E.x + tx, high(E.x + tx, E.z + tz) + 0.5, E.z + tz);
      const cone = beam(at.distanceTo(to) * 1.5, 0.44, [1, 0.74, 0.46], 1);
      cone.position.copy(at); cone.quaternion.setFromUnitVectors(V(0, -1, 0), to.sub(at).normalize());
      p.add(cone); this.masts.push({ at, cone });
    }
    p.add(this.rig.group); p.add(this.eyes.group);
    // ------------------------------------------------ rocks
    this.noses = noses(high);
    const mat = stoneMaterial();
    const big = [3, 4, 5].map(i => new Rocks(i * 7, 20, mat, 6));
    for (const b of big) b.begin();
    this.noses.forEach((n, i) => big[i % 3].add(n.x, n.high!, n.z, n.r * 1.18, i * 0.7, i * 1.3, i * 2.1));
    BOULDERS.forEach((n, i) => big[(i + 1) % 3].add(n.x, high(n.x, n.z) + n.r * 0.22, n.z, n.r * 1.28, (i % 5) * 0.12, i * 1.9, 0.2));
    for (const b of big) { b.end(); b.mesh.computeBoundingSphere(); p.add(b.mesh); }
    const own = stoneMaterial(true);
    this.rolling = [1, 2, 6].map(i => new Rocks(i * 7, 260, own, 3));
    for (const x of this.rolling) p.add(x.mesh);
  }
  clear() { this.props.clear(); }
  /** Puts something down so that it lies as the ground does. */
  private on(g: THREE.Object3D, x: number, z: number, turn: number, sink = 0) {
    const h = this.high;
    const n = V(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1)).normalize();
    g.position.set(x, h(x, z) - sink, z);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn));
  }
  /** Everybody is where they belong, at once. */
  reset() { this.pose.fresh = true; this.bits = []; this.lost = []; this.gone.clear(); this.tanks.forEach(t => (t.visible = true)); }

  // ------------------------------------------------------------------ the wall comes down
  /** The land that one sees from "eye", looking so many degrees to the side and up. Nothing, if it is too close, too far or too flat. */
  seen(eye: THREE.Vector3, yaw: number, pitch: number, near = 50, far = 460, steep = 0.45): THREE.Vector3 | undefined {
    const d = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    for (let l = near; l < far; l += 7 + l * 0.02) {
      const [x, y, z] = [eye.x + d.x * l, eye.y + d.y * l, eye.z + d.z * l];
      const h = this.high(x, z);
      if (h > y) return l > near && this.down(x, z).length() > steep ? V(x, h, z) : undefined;
    }
    return undefined;
  }
  /** Which way is down, and how steep it is. */
  private down(x: number, z: number) { const h = this.high; return new THREE.Vector2((h(x - 4, z) - h(x + 4, z)) / 8, (h(x, z - 4) - h(x, z + 4)) / 8); }
  /** A piece of the wall breaks out: "much" rocks around a place. */
  breaks(at: THREE.Vector3, much: number, size = 1, quick = 1) {
    const { r } = this;
    for (let i = 0; i < much; i++) {
      // The oldest one that lies still goes, and only if nobody looks at it: it sinks into the sand.
      if (this.bits.length > 230) { const old = this.bits.findIndex(b => b.still > 2 && !b.sinks); if (old >= 0) this.bits[old].sinks = true; if (this.bits.length > 250) break; }
      const [x, z] = [at.x + (r() - 0.5) * 9 * size * Math.sqrt(much), at.z + (r() - 0.5) * 9 * size * Math.sqrt(much)];
      const d = this.down(x, z);
      const v = ((4 + r() * 10) * quick) / Math.max(0.3, d.length());
      const big = (0.5 + r() ** 3 * 3.4) * size;
      this.bits.push({ x, y: this.high(x, z) - big * 0.3, z, vx: d.x * v + (r() - 0.5) * 5, vy: r() * 4, vz: d.y * v + (r() - 0.5) * 5, r: big, spin: 0.6 + r() * 2.4, face: r() * 6, kind: Math.floor(r() * 3), still: 0, age: 0 });
    }
  }
  private tumble(dt: number, eye: THREE.Vector3) {
    this.bits = this.bits.filter(b => !b.sinks || b.y > this.high(b.x, b.z) - b.r * 1.4);
    for (const b of this.bits) {
      b.age += dt;
      if (b.sinks) { b.y -= dt * b.r * 0.5; continue; }
      if (b.still > 2) continue;
      b.vy -= 3.71 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.face += b.spin * dt;
      const y = this.high(b.x, b.z) + b.r * (b.age < 0.7 ? mix(-0.3, 0.55, b.age / 0.7) : 0.55);
      // Only what the rules let fall may touch the rover.
      const c = this.rover.position; const [gx, gz] = [b.x - c.x, b.z - c.z]; const g = Math.hypot(gx, gz); const room = b.r + 6;
      if (g < room) { b.x = c.x + (gx / g) * room; b.z = c.z + (gz / g) * room; b.vx *= 0.4; }
      if (b.y < y) {
        const hard = -b.vy;
        b.y = y; b.vy = hard > 3 ? Math.min(7, hard * 0.34) : 0;
        // It rolls on where the ground falls away, and comes to rest where it is flat.
        const d = this.down(b.x, b.z);
        // The way stays free: what reaches it digs itself in beside it.
        const way = carved.near(b.x, b.z);
        const k = Math.exp(-dt * (way && way.d < 19 + b.r ? 7 : 0.9));
        b.vx = (b.vx + d.x * 7 * dt) * k; b.vz = (b.vz + d.y * 7 * dt) * k;
        const v = Math.hypot(b.vx, b.vz);
        b.spin = Math.min(5, v / b.r);
        if (hard > 5 && b.r > 1.2 && Math.hypot(b.x - eye.x, b.z - eye.z) < 420) this.dust(b.x, y, b.z, 2 + b.r * 1.6, 0.45, b.vx * 0.3, b.vz * 0.3);
        if (v < 1) b.still += dt * 4;
      }
    }
  }
  /** A cloud of dust. */
  dust(x: number, y: number, z: number, size: number, thick: number, vx = 0, vz = 0, life = 5) { const r = this.r; this.smoke.puff({ x, y, z, vx, vz, vy: 1 + r() * size * 0.14, size, grows: size * 0.2, thick, flat: 0.85, drag: 0.35, life: life * (0.7 + r() * 0.6), dark: -0.8 }); }

  // ------------------------------------------------------------------ one picture of all of it
  /** How the rover lies, on wheels or on the rope. */
  private body(w: Water, o: Look) {
    const g = this.rover;
    const at = V();
    const q = new THREE.Quaternion();
    const hangs = (w.part === 'rope' || w.part === 'up') && !o.car;
    if (hangs) {
      const h = w.hang;
      const n = V(h.nx, h.ny, h.nz).normalize();
      const f = V(0, -1, 0).addScaledVector(n, n.y);
      if (f.lengthSq() < 0.02) f.set(0, 0, -1).addScaledVector(n, n.z);
      f.normalize().applyAxisAngle(n, -h.lean * 0.8);
      const x = V().crossVectors(n, f);
      q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, f));
      at.set(h.x, h.y, h.z).addScaledVector(n, -HANG.room);
    } else {
      const c: Pick<Rover, 'x' | 'z' | 'turn' | 'y' | 'pitch' | 'roll'> = o.car ? { ...o.car, ...this.lies(o.car) } : w.car;
      at.set(c.x, c.y, c.z);
      q.setFromEuler(new THREE.Euler(c.pitch, c.turn, c.roll, 'YXZ'));
    }
    const s = this.pose;
    if (s.fresh || s.at.distanceTo(at) > 9) { s.fresh = false; s.at.copy(at); s.q.copy(q); }
    s.at.copy(at); s.q.slerp(q, Math.min(1, o.dt * (hangs ? 7 : 22)));
    g.position.copy(s.at); g.quaternion.copy(s.q);
    g.updateMatrixWorld(true);
    const roll = o.car ? -(o.car.x * Math.sin(o.car.turn) + o.car.z * Math.cos(o.car.turn)) / -0.62 : hangs ? -w.hang.y / 0.62 : w.car.drove / 0.62;
    g.wheels.forEach((k, i) => {
      k.rotation.x = roll;
      k.rotation.y = hangs ? 0 : (i % 3 === 0 ? -0.42 : i % 3 === 2 ? 0.3 : 0) * w.car.wheel * -1;
      const a = V(k.position.x, 0, k.position.z).applyMatrix4(g.matrixWorld);
      const want = hangs ? (w.hang.on ? 0.05 : -0.24) : w.car.ground || o.car ? clamp(this.high(a.x, a.z) - a.y, -0.3, 0.42) : -0.2;
      k.position.y += (0.62 + want - k.position.y) * Math.min(1, o.dt * 18);
    });
  }
  private lies(c: { x: number; z: number; turn: number }) {
    const h = this.high; const [s, k] = [Math.sin(c.turn), Math.cos(c.turn)];
    const at = (l: number, a: number) => h(c.x + k * l + s * a, c.z - s * l + k * a);
    // The steeper it is, the closer together its wheels are, as seen from above.
    let pitch = 0; let y = 0;
    for (let i = 0; i < 6; i++) { const q = 2.1 * Math.cos(pitch); const [f, b] = [at(0, q), at(0, -q)]; pitch = mix(pitch, -Math.atan2(f - b, 2 * q), i ? 0.6 : 1); y = (f + b) / 2; }
    const [l, r] = [at(1.6, 0), at(-1.6, 0)];
    return { y: Math.abs(pitch) > 0.5 ? y + 0.03 : (y * 2 + l + r) / 4 + 0.03, pitch, roll: Math.atan2(l - r, 3.2) };
  }
  show(w: Water, o: Look) {
    const { high, rover: g } = this;
    const { t, dt, eye, lamps } = o;
    this.body(w, o);
    const M = g.matrixWorld;
    // ------------------------------------------------ the drill
    const d = this.drill;
    const [a, b] = [smooth(0, 0.55, o.up), smooth(0.5, 1, o.up)];
    d.mast.rotation.x = (1 - a) * (Math.PI / 2);
    d.slide.position.y = -3.68 * b;
    const at = w.drill.at;
    const under = w.part === 'drill' || w.part === 'pump';
    d.head.position.y = 5.95 - (under && at < 90 ? at % 4.8 : 0) * (o.up > 0.9 ? 1 : 0);
    d.pipe.rotation.y = -w.drill.turns * 6.283;
    if (w.drill.stuck > 0) d.head.rotation.z = Math.sin(t * 50) * 0.02; else d.head.rotation.z = 0;
    const foot = V(-0.35, 0, -4.05).applyMatrix4(M);
    foot.y = high(foot.x, foot.z);
    const hole = w.site && w.part !== 'rope' && w.part !== 'up' ? (under ? foot : this.hole) : undefined;
    if (under) this.hole.copy(foot);
    const deep = w.drill.hole;
    const ice = Math.max(0, deep - (w.site?.ice ?? 99));
    this.heap.visible = !!hole && deep > 0.05; this.snow.visible = !!hole && ice > 0.05;
    if (hole) { const k = Math.min(1.15, 0.25 + deep * 0.16); this.heap.position.copy(hole).setY(hole.y - 0.05); this.heap.scale.set(k, k, k); const q = Math.min(0.95, 0.3 + ice * 0.5); this.snow.position.copy(hole).setY(hole.y + 0.05 * q); this.snow.scale.set(q, q * 1.25, q); }
    // ------------------------------------------------ hoses, joints and tanks
    const hoses = w.part === 'pump' && w.pump.on;
    this.joints.forEach((j, i) => {
      j.visible = hoses; this.hoses[i].mesh.visible = hoses;
      if (!hoses) return;
      const q = jointOf(w.car, i);
      this.on(j, q.x, q.z, w.car.turn + Math.PI / 2 + (i ? 0.3 : -0.2));
      const c = V(q.x, j.position.y + 0.2, q.z);
      const from = V(0, 0.35, 0).add(hole!);
      // From the hole to the joint, and from there up to the tank: two pieces of one hose
      this.hoses[i].hang(i ? V(-1.34, 3.5, -1.9).applyMatrix4(M) : V(1.34, 3.5, -1.9).applyMatrix4(M), c, 4.2, high, w.pump.ice === i ? 0 : Math.sin(t * 30) * 0.05);
      if (i === 0) { this.tail.mesh.visible = true; this.tail.hang(from, c, from.distanceTo(c) * 1.1 + 0.2, high); }
    });
    for (const q of this.lost) { q.v.y -= 3.71 * dt; q.p.addScaledVector(q.v, dt); const y = high(q.p.x, q.p.z) + 0.4; if (q.p.y < y) { q.p.y = y; q.v.multiply(V(0.9, -0.3, 1)); q.p.z -= 0.6; q.v.z = -3.5; this.dust(q.p.x, q.p.y, q.p.z, 1.6, 0.3, 0, -2, 2); } q.s += dt; }
    this.tanks.forEach((k, i) => {
      const f = this.lost.find(q => q.i === i);
      if (f) { k.position.copy(f.p); k.rotation.set(f.s * 2.3, f.s, f.s * 1.1); k.visible = f.s < 14; }
      else if (!this.gone.has(i)) { k.position.set(i ? -1.34 : 1.34, 3.62, -0.95); k.rotation.set(0, 0, 0); }
    });
    // ------------------------------------------------ people
    const me = this.me;
    const film = o.stand;
    me.group.visible = film ? !!film.me : w.mode === 'foot';
    this.door(this.doing?.door ?? { k: 0, side: 1 });
    if (me.group.visible) {
      const make = (f: Foot) => gait(f, t, film?.does ?? (o.kneel > 0.02 ? 'kneels' : 'free'), film?.does ? 1 : o.kneel);
      const a = film ? undefined : this.doing?.show(w.foot, g, make, high);
      if (a) me.stand(a.pose, a.ground); else me.stand(make(film?.me ?? w.foot), high);
    }
    const gu = this.guide;
    gu.group.visible = film ? !!film.guide : w.with === 'works' || w.with === 'runs';
    if (gu.group.visible) {
      const f = film?.guide ?? w.guide;
      gu.stand(gait(f, t, !film && w.with === 'works' ? 'kneels' : 'free'), high);
      if (!film && Math.hypot(f.x - eye.x, f.y + 1.3 - eye.y, f.z - eye.z) < 1.2) gu.group.visible = false;
    }
    const top = Math.hypot(eye.x - EDGE.x, eye.z - EDGE.z) < 420 && eye.y > -260;
    this.rig.group.visible = top && !w.dead.includes(w.cast.rig); this.eyes.group.visible = top && w.cast.eyes !== w.cast.rig && !w.dead.includes(w.cast.eyes);
    const E = EDGE;
    if (this.rig.group.visible) this.rig.stand({ at: [E.x + 2.9, high(E.x + 2.9, E.z + 11.2), E.z + 11.2], turn: 2.6, low: 0.06, left: [0.16, 0.2], right: [0.16, -0.14], lean: [0.16, 0], bones: { chest: [0.06 + Math.sin(t * 1.8) * 0.012, 0, 0], head: [-0.1, Math.sin(t * 0.4) * 0.2, 0], shoulderL: [-0.85, 0, 0.1], elbowL: [-0.5, 0.25, 0], shoulderR: [-0.95 + Math.sin(t * 1.3) * 0.05, 0, -0.1], elbowR: [-0.45, -0.25, 0] } } as Pose, high);
    if (this.eyes.group.visible) this.eyes.stand({ at: [E.x - 4.4, high(E.x - 4.4, E.z + 3.4), E.z + 3.4], turn: 2.95, low: 0.05, left: [0.14, 0.24], right: [0.14, -0.16], lean: [0.24, 0], bones: { chest: [0.04 + Math.sin(t * 1.7 + 2) * 0.012, 0, 0], head: [0.3, Math.sin(t * 0.3) * 0.25, 0], shoulderL: [0.05, 0, -0.3], elbowL: [-0.5, 0, 0], shoulderR: [0.05, 0, 0.25], elbowR: [-0.3, 0, 0] } } as Pose, high);
    // ------------------------------------------------ ropes
    const back = V(0, 0.95, -3.45).applyMatrix4(M);
    const hangs = w.part === 'rope' || w.part === 'up' || (!!o.car && w.part === 'done');
    this.rope.mesh.visible = hangs || !!o.pulls;
    this.winch.frame.visible = this.winch.engine.visible = top;
    if (o.pulls) {
      // It is tight, so it lies a little above the ground, and goes round every bend.
      const line: THREE.Vector3[] = [];
      for (let q = Math.max(2, o.pulls - 170); q < o.pulls - 9; q += 9) { const a = along(q); line.push(V(a.x, high(a.x, a.z) + 0.35, a.z)); }
      this.rope.taut([...line, back], eye);
    } else if (hangs) {
      // As soon as the rover stands on the edge, the rope comes straight from the drum.
      const from = back.z > ANCHOR.z - 1.2 ? this.winch.drum.getWorldPosition(V()).add(V(0, 0.55, -0.1)) : V(ANCHOR.x, ANCHOR.y, ANCHOR.z);
      this.rope.taut(back.z > ANCHOR.z - 1.2 ? [from, back] : [from, ...this.over(from, back), back], eye);
      this.winch.wheel.rotation.x = -w.hang.line / 0.3; this.winch.drum.rotation.x = -w.hang.line / 0.62;
    }
    // In the gully the rope runs out behind the rover, and on the floor its end lies where the gully ends.
    if (o.pulls) this.tail.mesh.visible = false; else if (!hoses) {
      const trails = w.part === 'gully' && !o.car;
      this.tail.mesh.visible = trails || w.part === 'floor' || w.part === 'race';
      if (trails) { const s = carved.near(w.car.x, w.car.z)?.s ?? 20; const q = along(Math.max(1, s - 55)); this.tail.hang(back, V(q.x, high(q.x, q.z) + 0.06, q.z), 54, high); }
      else if (this.tail.mesh.visible) { const q = along(carved.long[0] - 50); this.tail.hang(V(END.x, high(END.x, END.z) + 0.9, END.z), V(q.x, high(q.x, q.z) + 0.06, q.z), 60, high); }
    }
    w.bolts ? this.winch.bolts.forEach((x, i) => { if (i >= 3 - w.bolts) { x.position.y += (this.high(x.position.x, x.position.z) + 0.5 - x.position.y) * Math.min(1, dt * 5); x.rotation.z = 0.9; } }) : 0;
    // ------------------------------------------------ stones
    this.tumble(dt, eye);
    for (const x of this.rolling) x.begin();
    for (const f of w.stones) if (!f.gone) { this.rolling[0].add(f.x, f.y, f.z, f.r * 1.15, f.spin, f.spin * 0.7, 1); if (this.r() < dt * 14) this.dust(f.x, f.y, f.z, 0.9 + this.r(), 0.24, 0, -1, 1.6); }
    for (const f of w.rolling) { const y = high(f.x, f.z) + f.r * mix(-1, 0.75, smooth(0, 0.8, f.t)) + Math.abs(Math.sin(f.t * 4.2)) * f.r * 0.9; this.rolling[1].add(f.x, y, f.z, f.r * 1.2, (f.z / f.r) * 0.9, 0.4, f.t); if (this.r() < dt * 16) this.dust(f.x, y, f.z, 1.4 + f.r, 0.3, f.vx * 0.3, f.vz * 0.25, 2.4); }
    for (const q of this.bits) this.rolling[q.kind].add(q.x, q.y, q.z, q.r, q.face, q.face * 0.6, q.kind);
    for (const x of this.rolling) x.end();
    // ------------------------------------------------ light
    this.cones.forEach((c, i) => {
      c.visible = o.lit > 0.05;
      c.position.copy(V(0, i ? 1.72 : 3.28, i ? 3.05 : 1.7).applyMatrix4(M));
      c.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, i ? -0.05 : -0.13, 1).normalize().transformDirection(M));
      c.material.uniforms.uCol.value.set(1, 0.9, 0.74).multiplyScalar(o.lit * (i ? 0.6 : 1) * this.beam * o.thick);
    });
    for (const m of this.masts) { m.cone.visible = top && o.lit > 0.05; m.cone.material.uniforms.uCol.value.set(1, 0.74, 0.46).multiplyScalar(0.1 * o.lit * smooth(7, 26, m.at.distanceTo(eye))); if (m.cone.visible) lamps.push({ at: m.at, color: [1, 0.74, 0.46], power: 260 * o.lit, reach: 60 }); }
    if (w.mode === 'foot' || w.part === 'drill') lamps.push({ at: V(0.5, 4.6, -6.4).applyMatrix4(M), color: [1, 0.82, 0.62], power: 75 * o.lit, reach: 30 });
    const s = this.glows;
    s.begin();
    for (const m of this.masts) if (top) s.add(m.at.x, m.at.y, m.at.z, 1.5, o.lit, o.lit * 0.76, o.lit * 0.5);
    for (const x of [-0.75, -0.25, 0.25, 0.75, -0.92, 0.92]) {
      const low = Math.abs(x) > 0.8;
      const p = V(x, low ? 1.72 : 3.28, low ? 3.05 : 1.7).applyMatrix4(M);
      const k = clamp(eye.clone().sub(p).normalize().dot(V(0, 0, 1).transformDirection(M))) ** 2 * o.lit;
      if (k > 0.02) s.add(p.x, p.y, p.z, 0.5 + 0.4 * this.beam, k, k * 0.9, k * 0.74);
    }
    for (const q of [this.guide, this.rig, this.eyes]) if (q.group.visible) { const p = V(0, 0.27, 0.16).applyMatrix4(q.bones.head.matrixWorld); const f = 0.9 * clamp(eye.clone().sub(p).normalize().dot(V(0, -0.15, 1).transformDirection(q.bones.head.matrixWorld)) * 1.3); s.add(p.x, p.y, p.z, 0.34, f, f * 0.95, f * 0.85); }
    // A lamp that winks at the end of the rope
    if (w.part === 'floor' || w.part === 'race' || w.part === 'drill' || w.part === 'pump') { const k = t % 1.4 < 0.2 ? 1 : 0.12; s.add(END.x, high(END.x, END.z) + 1.3, END.z, 1.4, k, k * 0.5, k * 0.12); }
    if (hoses && w.pump.ice >= 0) { const q = jointOf(w.car, w.pump.ice); const y = high(q.x, q.z) + 0.3; const k = w.pump.thaw; s.add(q.x, y, q.z, 0.7, 0.3 + 0.7 * k, 0.55 - 0.15 * k, 0.9 - 0.8 * k); lamps.push({ at: V(q.x, y + 0.5, q.z), color: [1, 0.5, 0.2], power: 3 + 16 * k, reach: 9 }); }
    s.end();
  }
  private hole = V();
  /** The rope lies on every edge that stands out between two places. */
  private over(a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3[] {
    const n = 46;
    const out: { k: number; y: number }[] = [{ k: 0, y: a.y }];
    for (let i = 1; i <= n; i++) {
      const k = (i / n) ** 0.8;
      const q = { k, y: i === n ? b.y : Math.min(a.y - 0.2, this.high(mix(a.x, b.x, k), mix(a.z, b.z, k)) + 0.1) };
      while (out.length > 1) { const [p, o] = [out[out.length - 2], out[out.length - 1]]; if ((o.y - p.y) * (q.k - p.k) <= (q.y - p.y) * (o.k - p.k)) out.pop(); else break; }
      out.push(q);
    }
    return out.slice(1, -1).map(q => V(mix(a.x, b.x, q.k), q.y, mix(a.z, b.z, q.k)));
  }
  /** One tank falls. */
  drop() {
    const i = this.gone.has(0) ? 1 : 0;
    if (this.gone.has(i)) return;
    this.gone.add(i);
    const k = this.tanks[i];
    k.updateMatrixWorld(true);
    const p = k.getWorldPosition(V());
    this.props.add(k);
    this.lost.push({ i, p, v: V(i ? -1 : 1, 0, -3), s: 0 });
  }
  /** Brings a tank back that was dropped before the part was played again. */
  whole(tanks: number) { this.lost = []; this.gone.clear(); this.tanks.forEach((k, i) => { this.rover.add(k); k.visible = true; if (tanks <= PUMP.tank && i === 0 && tanks < 0) k.visible = false; }); }
}
