// Everything that stands and moves in the storm: the field with the sails, the rover full of batteries, the posts, the camp beside the ship, the reactor, and the wall of dust.
import * as THREE from 'three';
import type { Lamp } from '../engine';
import { doors, type Doing } from '../doing';
import { beam } from '../fx';
import { Props } from '../game';
import { gait, type Does } from '../gait';
import { worn } from '../hardware';
import { clamp, dice, mix, smooth } from '../noise';
import { battery, box, cooled, dish, garden, onShelf, posts, Sails, shelf, shiner, tower } from '../posts';
import type { Foot } from '../rules/foot';
import { CAMP, FAR, inside, WIND, type Dark, type Helper, type Spots } from '../rules/dark';
import { SWITCHES, type Id } from '../rules/power';
import { Ship } from '../ship';
import { Glows, Strand } from '../small';
import { Person } from '../suit';
import { cable, crate, mast, rover, stuff } from '../things';
import { Wall } from '../wall';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type High = (x: number, z: number) => number;
export interface View {
  t: number; dt: number; eye: THREE.Vector3; lamps: Lamp[];
  /** how deep the eye is in the storm, and how much one needs lamps: both from 0 to 1 */
  storm: number; lit: number;
  /** the player kneels at something, or has one hand on the ground: 0 to 1 */
  kneel: number; ground: number;
  /** how brightly each thing shines that hangs on the switch box */
  on: Record<Id, number>;
  /** how many decks of the ship have light */
  decks: number;
  /** in a film people stand somewhere else */
  stand?: { me?: Foot; others?: { who: Person; foot: Foot; does?: Does }[] };
  /** how bright the air glows before a flash */
  glow: number;
  /** the rope to somebody who is looked for */
  rope: boolean;
  /** how far the wall is, if it is not where the rules say */
  front?: number;
}
export class Haven {
  props: Props;
  rover = rover();
  /** what the player's hands are busy with */
  doing?: Doing;
  private door = doors(this.rover);
  me = new Person('#b5431c', 0.7, 14, 1, true);
  mate = new Person('#4f7a52', 0.7, 12, 2, true);
  hurt = new Person('#3f6f8f', 0.9, 12, 2, true);
  lost = new Person('#7b5a8c', 1.1, 12, 2, true);
  ship = new Ship('01', 'RESOLUTE', { dust: 1.1 });
  sails: Sails;
  wall: Wall;
  glows = new Glows();
  box = box();
  core: ReturnType<typeof cooled>;
  beam = 1;
  /** the storm lights up for a moment here */
  bolt: THREE.Mesh;
  private cells = Array.from({ length: 10 }, battery);
  private garden = garden();
  private tower = tower();
  private dish = dish();
  private sick = shiner('#dfffe9', 7);
  private beds = shiner('#ffc98a', 6);
  private lampOnPost = shiner('#ffd08a', 16);
  private cones: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private masts: { at: THREE.Vector3; cone: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }[] = [];
  private drape: THREE.Mesh;
  private rag = { x: 0, y: 0, z: 0, t: -1 };
  private rope: Strand; private end: Strand;
  private line: THREE.Group; private torn: THREE.Group;
  private camp = new THREE.Group(); private yard = new THREE.Group();
  constructor(scene: THREE.Scene, private at: Spots, private high: High) {
    const p = (this.props = new Props(scene));
    const m = stuff();
    const s = at.ship;
    // ------------------------------------------------ the field
    this.sails = new Sails(at.sails, high);
    this.yard.add(this.sails.group);
    for (const [u, v, n] of [[-9, 24, 31], [-12, 26, 32], [6, -27, 33]]) { const g = crate(n, 0.8); this.on(g, at.field.x + WIND.x * u - WIND.z * v, at.field.z + WIND.z * u + WIND.x * v, n); this.yard.add(g); }
    p.add(this.yard);
    const rack = shelf(); rack.position.set(0, 1.12, -3.86); this.rover.add(rack);
    for (const c of this.cells) p.add(c);
    p.add(posts(at.road, high, { lamp: this.lampOnPost.m }));
    // ------------------------------------------------ the camp
    this.ship.group.position.set(s.x, high(s.x, s.z), s.z); this.ship.group.rotation.y = Math.PI / 3; this.camp.add(this.ship.group);
    const put = (g: THREE.Object3D, x: number, z: number, turn = 0) => { g.position.set(s.x + x, high(s.x + x, s.z + z), s.z + z); g.rotation.y = turn; this.camp.add(g); return g; };
    put(this.garden.group, CAMP.garden.x, CAMP.garden.z); put(this.tower.group, CAMP.tank.x, CAMP.tank.z, 0.5); put(this.dish.group, CAMP.dish.x, CAMP.dish.z, 0.6);
    this.box.group.position.set(at.box.x, high(at.box.x, at.box.z), at.box.z); this.camp.add(this.box.group);
    // Windows: one row for the sick, one for everybody else
    const y = high(s.x, s.z);
    const pane = (a: number, up: number, w: number, h: number, mat: THREE.Material) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat); g.position.set(s.x + Math.sin(a) * 5.68, y + up, s.z + Math.cos(a) * 5.68); g.rotation.y = a; this.camp.add(g); const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.1), m.dark); f.position.copy(g.position); f.rotation.y = a; f.translateZ(-0.04); this.camp.add(f); };
    for (const a of [-0.34, -0.22, -0.1]) pane(a, 7.9, 0.5, 0.5, this.sick.m);
    for (const a of [-0.95, -0.72, -0.49, -0.26, -0.03]) pane(a, 10.3, 0.34, 0.5, this.beds.m);
    for (const [x, z, t, n] of [[6.5, 15.5, 0.4, 41], [8.6, 14.8, 1.1, 42], [7.3, 17.6, 2.0, 43]]) { const g = crate(n, 0.9); this.on(g, s.x + x, s.z + z, t); this.camp.add(g); }
    for (const [x, z, h, tx, tz] of [[4.2, 18.6, 5, -1, 13.6], [-12.5, 18.4, 5.4, -10, 14]]) {
      const q = mast(h); const [mx, mz] = [s.x + x, s.z + z]; const my = high(mx, mz);
      q.group.position.set(mx, my, mz); q.group.rotation.y = Math.atan2(tx - x, tz - z); this.camp.add(q.group);
      const a = V(mx, my + h, mz); const to = V(s.x + tx, high(s.x + tx, s.z + tz) + 0.8, s.z + tz);
      const cone = beam(a.distanceTo(to) * 1.4, 0.46, [1, 0.74, 0.46], 1);
      cone.position.copy(a); cone.quaternion.setFromUnitVectors(V(0, -1, 0), to.sub(a).normalize()); this.camp.add(cone);
      this.masts.push({ at: a, cone });
    }
    p.add(this.camp);
    // ------------------------------------------------ the line to the reactor
    this.line = posts(at.line, high, { rope: true, lamp: this.lampOnPost.m }); this.torn = posts(at.line, high, { rope: true, skip: at.torn, lamp: this.lampOnPost.m });
    this.torn.visible = false; p.add(this.line); p.add(this.torn);
    this.core = cooled(at.core, at.fins, high); p.add(this.core.group);
    p.add(cable([[at.core.x + 1, at.core.z - 1.5], ...at.line.slice().reverse().filter((_, i) => i % 2 === 0).map((q, i) => [q.x + 1.1 + Math.sin(i * 2) * 0.5, q.z] as [number, number]), [at.box.x - 0.6, at.box.z - 0.7]], high, 0.05));
    // ------------------------------------------------ people, and what they hold
    p.add(this.rover); for (const q of [this.me, this.mate, this.hurt, this.lost]) p.add(q.group);
    this.rope = new Strand(m.orange, 0.018); this.end = new Strand(m.orange, 0.016); p.add(this.rope.mesh); p.add(this.end.mesh);
    // A torn sail that has come down over somebody
    const g = new THREE.PlaneGeometry(4.6, 3.2, 46, 32).rotateX(-Math.PI / 2);
    const a = g.getAttribute('position') as THREE.BufferAttribute; const r = dice(91); const o = [r() * 9, r() * 9, r() * 9];
    for (let i = 0; i < a.count; i++) { const [x, z] = [a.getX(i), a.getZ(i)]; const body = Math.exp(-((x / 1.15) ** 2) - ((z / 0.42) ** 2)) * 0.5; const fold = Math.abs(Math.sin(x * 2.9 + Math.sin(z * 2.3 + o[0]) * 1.2)) * 0.09 + Math.abs(Math.sin(z * 4.1 + Math.sin(x * 1.7 + o[1]) * 1.5)) * 0.1 + Math.abs(Math.sin((x + z) * 6.5 + o[2])) * 0.035; a.setXYZ(i, x * (0.9 + 0.06 * Math.sin(z * 5)), 0.03 + body + fold, z * (0.92 + 0.08 * Math.sin(x * 4))); }
    g.computeVertexNormals();
    this.drape = new THREE.Mesh(g, worn({ color: '#141a2b', rough: 0.25, metal: 0.55, grain: 1.2, deep: 0.1, dust: 0.3, side: THREE.DoubleSide, plates: [0.56, 0.42] })); this.drape.castShadow = this.drape.receiveShadow = true; p.add(this.drape);
    // ------------------------------------------------ light in dusty air
    this.cones = [beam(40, 0.36, [1, 0.9, 0.74], 1), beam(26, 0.3, [1, 0.9, 0.74], 1), beam(9, 0.42, [0.9, 0.95, 1], 1)];
    for (const c of this.cones) p.add(c);
    this.bolt = this.flash(); p.add(this.bolt);
    this.wall = new Wall(high); p.add(this.wall.mesh);
    p.add(this.glows.mesh);
  }
  clear() { this.props.clear(); this.wall.clear(); }
  /** Puts something down so that it lies as the ground does. */
  private on(g: THREE.Object3D, x: number, z: number, turn: number, up = 0) {
    const h = this.high;
    const n = V(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1)).normalize();
    g.position.set(x, h(x, z) + up, z);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn));
  }
  // ------------------------------------------------------------------ a flash of lightning
  private flash() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 vQ; attribute vec2 q; void main(){ vQ = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vQ; uniform float uK; void main(){ float d = abs(vQ.x); float a = exp(-d * d * 60.0) * 9.0 + pow(1.0 - d, 3.0) * 0.5; gl_FragColor = vec4(vec3(0.78, 0.84, 1.0) * a * uK * vQ.y, 1.0); }' });
    const x = new THREE.Mesh(new THREE.BufferGeometry(), m); x.frustumCulled = false; x.visible = false; x.renderOrder = 5;
    return x;
  }
  /** It strikes from "a" to "b", with a few branches, seen from "eye". */
  strike(a: THREE.Vector3, b: THREE.Vector3, eye: THREE.Vector3, seed: number) {
    const r = dice(seed); const p: number[] = []; const q: number[] = [];
    const run = (from: THREE.Vector3, to: THREE.Vector3, wide: number, k: number, deep: number) => {
      const n = 14; const long = from.distanceTo(to); const pts = Array.from({ length: n + 1 }, (_, i) => from.clone().lerp(to, i / n).add(i && i < n ? V((r() - 0.5) * long * 0.13, (r() - 0.5) * long * 0.05, (r() - 0.5) * long * 0.13) : V()));
      for (let i = 0; i < n; i++) { const d = pts[i + 1].clone().sub(pts[i]); const s = d.cross(pts[i].clone().sub(eye)).normalize().multiplyScalar(wide); const [u, v, w, x] = [pts[i].clone().add(s), pts[i].clone().sub(s), pts[i + 1].clone().add(s), pts[i + 1].clone().sub(s)]; for (const [c, e] of [[u, 1], [v, -1], [w, 1], [w, 1], [v, -1], [x, -1]] as [THREE.Vector3, number][]) { p.push(c.x, c.y, c.z); q.push(e, k); } }
      if (deep) for (let i = 0; i < 3; i++) { const c = pts[3 + Math.floor(r() * 8)]; run(c, c.clone().add(V((r() - 0.5) * long * 0.7, -r() * long * 0.3, (r() - 0.5) * long * 0.7)), wide * 0.6, k * 0.5, 0); }
    };
    run(a, b, 0.5, 1, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2));
    this.bolt.geometry.dispose(); this.bolt.geometry = g;
  }
  /** The film that covers somebody flies away. */
  fly(h: Helper) { this.rag = { x: h.foot.x, y: h.foot.y, z: h.foot.z, t: 0 }; }

  // ------------------------------------------------------------------ one picture of all of it
  show(e: Dark, o: View) {
    const { high, rover: g, at } = this;
    const { t, dt, eye, lamps } = o;
    const s = at.ship;
    const near = (q: { x: number; z: number }, far: number) => Math.hypot(q.x - eye.x, q.z - eye.z) < far;
    const clear = o.storm < 0.9;
    this.yard.visible = near(at.field, clear ? 2600 : 200);
    this.camp.visible = clear || near(s, 190);
    // ------------------------------------------------ the rover
    const c = e.car;
    g.position.set(c.x, c.y, c.z); g.rotation.order = 'YXZ'; g.rotation.set(c.pitch, c.turn, c.roll); g.updateMatrixWorld(true);
    g.visible = clear || near(c, 90);
    g.wheels.forEach((w, i) => {
      w.rotation.x = c.drove / 0.62; w.rotation.y = (i % 3 === 0 ? -0.42 : i % 3 === 2 ? 0.3 : 0) * c.wheel * -1;
      const a = V(w.position.x, 0, w.position.z).applyMatrix4(g.matrixWorld);
      w.position.y += (0.62 + (c.ground ? clamp(high(a.x, a.z) - a.y, -0.3, 0.42) : -0.2) - w.position.y) * Math.min(1, dt * 18);
    });
    // ------------------------------------------------ the sails
    const gust = e.part === 'field' ? mix(0.1, 1, smooth(0, 100, e.t)) : 1;
    this.sails.gust.value = gust;
    if (e.part === 'field' || e.part === 'race') { const k = e.torn ? 1 : 0; const mine = this.over(e); this.sails.torn[mine] = k; if (e.torn) { this.sails.torn[(mine + 3) % 10] = smooth(2, 3, e.t - 96); this.sails.torn[(mine + 6) % 10] = smooth(9, 10, e.t - 96); this.sails.torn[(mine + 8) % 10] = smooth(17, 18, e.t - 96); } }
    this.sails.step(dt);
    // ------------------------------------------------ people
    const people: [Person, Foot, Does, number?][] = [];
    const walks = (h: Helper): Does => (h.does === 'carries' ? 'carries' : h.does === 'pulls' ? 'kneels' : 'free');
    const lies: Person[] = [];
    const me = o.stand?.me ?? e.foot;
    for (const q of [this.me, this.mate, this.hurt, this.lost]) q.group.visible = false;
    if (o.stand ? o.stand.me : e.mode === 'foot') people.push([this.me, me, o.ground > 0.02 ? 'grounds' : o.kneel > 0.02 ? 'kneels' : e.carry ? 'carries' : e.part === 'box' || e.part === 'black' ? 'hands' : 'free', o.ground > 0.02 ? o.ground : o.kneel]);
    if (o.stand?.others) for (const q of o.stand.others) people.push([q.who, q.foot, q.does ?? 'free']);
    else if (e.part === 'field' || e.part === 'race') for (const [who, h] of [[this.mate, e.mate], [this.hurt, e.hurt]] as const) {
      if (['aboard', 'none'].includes(h.does)) continue;
      if (h.does === 'held') { who.pose(gait({ ...e.foot }, t, 'limp')); lies.push(who); } else if (h.does === 'lies' || h.does === 'dead') { who.pose(gait(h.foot, h.does === 'dead' ? 0 : t, 'lies')); lies.push(who); } else people.push([who, h.foot, walks(h)]);
    }
    if (e.part === 'lost' && !o.stand && e.cast.lost) {
      const gone = e.dead.includes(e.cast.lost);
      if (e.carry === 'lost') { this.lost.pose(gait(e.foot, t, 'limp')); lies.push(this.lost); }
      else if (near(e.who, 40)) { this.lost.pose(gait({ ...e.foot, x: e.who.x, z: e.who.z, y: high(e.who.x, e.who.z), turn: Math.atan2(WIND.x, WIND.z), vx: 0, vz: 0 }, gone ? 0 : t, 'lies')); lies.push(this.lost); }
    }
    this.door(this.doing?.door ?? { k: 0, side: 1 });
    for (const [who, f, does, k] of people) { who.group.visible = near(f, clear ? 700 : 60) && (who === this.me || Math.hypot(f.x - eye.x, f.y + 1.3 - eye.y, f.z - eye.z) > 1.2); if (!who.group.visible) continue; const a = who === this.me && !o.stand ? this.doing?.show(f, g, q => gait(q, t, does, k), high) : undefined; if (a) who.stand(a.pose, a.ground); else who.stand(gait(f, t, does, k), high); }
    for (const q of lies) { q.group.visible = true; q.group.updateMatrixWorld(true); }
    // ------------------------------------------------ batteries: at the sails, in somebody's hands, on the shelf
    const hold = (who: Person) => { const b = who.bones.chest.matrixWorld; return { p: V(0, -0.45, 0.42).applyMatrix4(b), q: new THREE.Quaternion().setFromRotationMatrix(b) }; };
    let n = 0;
    this.cells.forEach((q, i) => {
      const where = e.boxes[i];
      q.visible = true;
      if (where === 'car') { const p = onShelf(n++).add(V(0, 1.12, -3.86)).applyMatrix4(g.matrixWorld); q.position.copy(p); q.quaternion.copy(g.quaternion); q.visible = g.visible && (e.part === 'field' || e.part === 'race'); return; }
      const who = where === 'hand' ? (e.mate.box === i && e.mate.does === 'carries' ? this.mate : e.hurt.box === i && e.hurt.does === 'carries' ? this.hurt : this.me) : undefined;
      if (who) { const a = hold(who); q.position.copy(a.p); q.quaternion.copy(a.q); q.visible = who.group.visible; } else { const f = at.sails[i]; this.on(q, f.x + WIND.x * 0.25, f.z + WIND.z * 0.25, Math.atan2(WIND.x, WIND.z)); q.visible = this.yard.visible; }
    });
    // ------------------------------------------------ what has come down
    const h = e.hurt;
    if (this.rag.t >= 0) { const r = this.rag; r.t += dt; this.drape.visible = r.t < 5; this.drape.position.set(r.x + WIND.x * r.t * r.t * 9, r.y + 0.3 + r.t * 3.2 + Math.sin(r.t * 5) * 0.5, r.z + WIND.z * r.t * r.t * 9); this.drape.rotation.set(r.t * 3.1, r.t * 1.2, r.t * 2.2); }
    else { this.drape.visible = e.part === 'field' && h.does === 'lies' && e.cut < 1; if (this.drape.visible) { this.on(this.drape, h.foot.x - Math.sin(h.foot.turn) * 0.1, h.foot.z - Math.cos(h.foot.turn) * 0.1, h.foot.turn + Math.PI / 2, 0.02); const k = 1 + Math.sin(t * 13) * 0.05 * gust; this.drape.scale.set(1, k + Math.sin(t * 31) * 0.03, 1); } }
    // ------------------------------------------------ the line, and the rope of whoever searches
    const broken = e.part === 'lost';
    this.line.visible = !broken; this.torn.visible = broken;
    const post = at.line[at.torn]; const hook = V(post.x, high(post.x, post.z) + 1.05, post.z);
    this.rope.mesh.visible = this.end.mesh.visible = broken;
    if (broken) {
      const w = (k: number) => Math.sin(t * 7 + k); const a = V(hook.x + WIND.x * 5.6 + w(0) * 0.3, hook.y - 0.25 + w(2) * 0.25, hook.z + WIND.z * 5.6 + w(1) * 0.4);
      this.end.hang(hook, a, hook.distanceTo(a) * 1.02, high, Math.sin(t * 9) * 2);
      this.rope.mesh.visible = o.rope;
      if (o.rope) { const belt = V(0, 0.03, -0.14).applyMatrix4(this.me.bones.hips.matrixWorld); this.rope.hang(hook, belt, hook.distanceTo(belt) * 1.008 + 0.15, high, Math.sin(t * 5) * 0.4); }
    }
    // ------------------------------------------------ the camp: everything that hangs on the box
    const on = o.on;
    this.garden.light.value = on.garden; this.tower.ring.set(on.water); this.dish.lamp.set(on.radio * (t % 1.5 < 0.25 ? 1.6 : 0.25)); this.sick.set(on.sick); this.beds.set(on.beds); this.ship.decks.value = o.decks;
    SWITCHES.forEach((q, i) => { const up = e.part === 'black' ? e.start.on[q.id] : e.power.on[q.id]; const l = this.box.levers[i]; l.rotation.x += ((up ? -0.75 : 0.75) - l.rotation.x) * Math.min(1, dt * 16); this.box.lamps[i].set(Math.max(up ? 1 : 0.02, 0) * (on[q.id] > 0.05 || !up ? 1 : 0.15)); });
    this.core.coats.forEach((q, i) => { const k = 1 - e.power.fins[i]; q.visible = k > 0.02; q.scale.set(1, Math.max(0.03, Math.min(1, k * 1.15)), 0.5 + k * 0.7); });
    // ------------------------------------------------ the wall
    const front = o.front ?? e.wall;
    this.wall.show(at.field, front, t, eye, e.part === 'field' || e.part === 'race' ? smooth(1, 0.55, o.storm) * smooth(-60, 160, eye.x * WIND.x + eye.z * WIND.z - (at.field.x * WIND.x + at.field.z * WIND.z + front) + 60) : 0);
    // ------------------------------------------------ light
    const M = g.matrixWorld;
    const drives = e.part === 'field' || e.part === 'race';
    this.cones.forEach((q, i) => {
      const head = i === 2;
      q.visible = head ? this.me.group.visible && o.storm > 0.3 : drives && o.lit > 0.05 && o.storm > 0.02;
      if (!q.visible) return;
      if (head) { const b = this.me.bones.head.matrixWorld; q.position.copy(V(0, 0.27, 0.18).applyMatrix4(b)); q.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, -0.16, 1).normalize().transformDirection(b)); q.material.uniforms.uCol.value.set(0.9, 0.95, 1).multiplyScalar(0.5 * o.storm); return; }
      q.position.copy(V(0, i ? 1.72 : 3.28, i ? 3.05 : 1.7).applyMatrix4(M)); q.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, i ? -0.05 : -0.13, 1).normalize().transformDirection(M));
      q.material.uniforms.uCol.value.set(1, 0.9, 0.74).multiplyScalar(o.lit * (i ? 0.6 : 1) * this.beam * (0.03 + o.storm * 0.75));
    });
    for (const q of this.masts) { const k = on.lamps * smooth(0, 1, 1); q.cone.visible = k > 0.02 && this.camp.visible; q.cone.material.uniforms.uCol.value.set(1, 0.74, 0.46).multiplyScalar(k * (0.05 + o.storm * 0.6)); if (k > 0.02) lamps.push({ at: q.at, color: [1, 0.74, 0.46], power: 110 * k, reach: 34 }); }
    if (on.garden > 0.02) lamps.push({ at: V(s.x + CAMP.garden.x + 2.9, high(s.x + CAMP.garden.x + 2.9, s.z + CAMP.garden.z + 1) + 1.5, s.z + CAMP.garden.z + 1), color: [1, 0.62, 0.45], power: 60 * on.garden, reach: 18 });
    if (on.water > 0.02) lamps.push({ at: V(s.x + CAMP.tank.x + 1.3, high(s.x + CAMP.tank.x, s.z + CAMP.tank.z) + 0.9, s.z + CAMP.tank.z + 0.9), color: [1, 0.42, 0.14], power: 14 * on.water, reach: 9 });
    if (e.part === 'black' || e.part === 'box') { const k = e.part === 'black' ? 1 : 0.15; this.box.red.set(k); const b = this.box.group.position; lamps.push({ at: V(b.x + 0.55, b.y + 1.8, b.z + 0.75), color: [1, 0.2, 0.1], power: 7 * k, reach: 9 }); }
    if (o.storm > 0.3) lamps.push({ at: this.core.lamp, color: [0.75, 0.88, 1], power: 90 * o.lit, reach: 22 });
    if (drives) lamps.push({ at: V(0, 4.2, -5.6).applyMatrix4(M), color: [1, 0.72, 0.5], power: 46 * o.lit, reach: 22 });
    // ------------------------------------------------ points of light
    const d = this.glows;
    d.begin();
    const list = [...at.road, ...(e.part === 'field' ? [] : at.line)];
    const shown = list.map(q => ({ q, far: Math.hypot(q.x - eye.x, q.z - eye.z) })).sort((a, b) => a.far - b.far).slice(0, 34);
    // The posts hang on the switch for the lamps, and glow a little by themselves when it is off.
    const post1 = Math.max(0.12, o.lit) * (drives ? 1 : mix(e.part === 'black' ? 0 : 0.2, 1, on.lamps)); this.lampOnPost.set(post1);
    for (const { q } of shown) { const y = high(q.x, q.z) + 1.88; const k = post1 * (1 + o.storm * 2.6); d.add(q.x, y, q.z, 0.4 + 0.3 * o.storm, k, k * 0.72, k * 0.36); }
    // Before a flash every tip begins to glow.
    if (o.glow > 0.02) for (const { q } of shown.slice(0, 5)) { const k = o.glow * (0.7 + 0.5 * Math.sin(t * 47 + q.x)); d.add(q.x, high(q.x, q.z) + 2.05, q.z, 0.5, k * 0.9, k * 1.1, k * 2.2); }
    if (o.glow > 0.02 && this.me.group.visible) for (const b of ['wristL', 'wristR', 'head'] as const) { const p = V(0, b === 'head' ? 0.33 : -0.12, b === 'head' ? -0.1 : 0).applyMatrix4(this.me.bones[b].matrixWorld); const k = o.glow * (0.5 + 0.5 * Math.sin(t * 61 + b.length)); d.add(p.x, p.y, p.z, 0.22, k * 0.7, k * 0.85, k * 1.8); }
    for (const q of this.masts) if (this.camp.visible && on.lamps > 0.02) d.add(q.at.x, q.at.y, q.at.z, 1.3, on.lamps * 1.4, on.lamps, on.lamps * 0.6);
    if (o.storm > 0.3) { const k = 1.6; d.add(this.core.lamp.x, this.core.lamp.y, this.core.lamp.z, 1.1, k * 0.7, k * 0.85, k); }
    if (this.camp.visible && on.radio > 0.02) { const k = t % 1.5 < 0.25 ? 2 * on.radio : 0.15; d.add(s.x + CAMP.dish.x, high(s.x + CAMP.dish.x, s.z + CAMP.dish.z) + 5.3, s.z + CAMP.dish.z, 1, k, k * 0.16, k * 0.08); }
    const top = this.ship.group.position; if (clear) { const k = t % 2.2 < 0.16 ? 1 : 0.1; d.add(top.x, top.y + 54, top.z, 1.4, k, k * 0.14, k * 0.08); }
    if (drives) for (const x of [-0.75, -0.25, 0.25, 0.75, -0.92, 0.92]) { const low = Math.abs(x) > 0.8; const p = V(x, low ? 1.72 : 3.28, low ? 3.05 : 1.7).applyMatrix4(M); const k = clamp(eye.clone().sub(p).normalize().dot(V(0, 0, 1).transformDirection(M))) ** 2 * o.lit; if (k > 0.02) d.add(p.x, p.y, p.z, 0.5 + 0.4 * this.beam, k, k * 0.9, k * 0.74); }
    if (drives) for (const x of [-1, 1]) { const p = V(x, 1.7, -3.25).applyMatrix4(M); d.add(p.x, p.y, p.z, 0.3, 0.7 * o.lit, 0.1 * o.lit, 0.04 * o.lit); }
    for (const q of [this.mate, this.hurt, this.lost, ...(o.stand?.others ?? []).map(x => x.who)]) if (q.group.visible) { const p = V(0, 0.27, 0.16).applyMatrix4(q.bones.head.matrixWorld); const f = Math.max(0.3 * o.storm, 0.9 * clamp(eye.clone().sub(p).normalize().dot(V(0, -0.15, 1).transformDirection(q.bones.head.matrixWorld)) * 1.3)) * Math.max(0.2, o.lit); d.add(p.x, p.y, p.z, 0.34, f, f * 0.95, f * 0.85); }
    // Whoever lies out there has a lamp that winks.
    if (broken && e.cast.lost && !e.dead.includes(e.cast.lost) && this.lost.group.visible) { const p = V(0, 0.1, 0.2).applyMatrix4(this.lost.bones.chest.matrixWorld); const k = t % 1.1 < 0.2 ? 2.4 : 0.25; d.add(p.x, p.y, p.z, 0.8, k, k * 0.45, k * 0.1); if (k > 1) lamps.push({ at: p.setY(p.y + 0.5), color: [1, 0.5, 0.15], power: 14, reach: 9 }); }
    d.end();
  }
  /** Which sail stands closest to whoever it comes down on. */
  private mine = -1;
  private over(e: Dark) { if (e.torn && this.mine >= 0) return this.mine; let best = 0; this.at.sails.forEach((q, i) => { if (Math.hypot(q.x - e.hurt.foot.x, q.z - e.hurt.foot.z) < Math.hypot(this.at.sails[best].x - e.hurt.foot.x, this.at.sails[best].z - e.hurt.foot.z)) best = i; }); return (this.mine = best); }
  reset() { this.mine = -1; this.rag.t = -1; this.sails.torn.fill(0); this.sails.settle(); }
  /** How deep somebody is in the storm. */
  deep(e: Dark, at: { x: number; z: number }) { return inside(e, at, this.at); }
}
export { FAR };
