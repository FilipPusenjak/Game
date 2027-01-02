// New Year on Mars: lamps on strings from house to house, a floor to dance on, a small stage, and lanterns that rise.
import * as THREE from 'three';
import { clamp, luck, mix, smooth } from '../rules/noise';
import type { Lamp } from '../rules/dance';
import { lampAt } from '../rules/dance';
import type { World } from '../world';
import { Heap, State } from './clay';
import { Lights } from './lights';
import type { Pool } from './glow';
import { ball, box, can, cone, pot, ring } from './shapes';

interface Point { x: number; y: number; z: number }
const BULBS = ['#ffc56a', '#ff8a4c', '#54d8cc', '#fff0d0', '#ffb52e'];
const C = { wood: '#d49c66', dark: '#3a2b38', red: '#b8432a', cream: '#fbf0e2', teal: '#2aa4a0' };
/** how thick the dance floor is */
export const FLOOR = 0.12;
/** where the poles stand, as angles from the players, and how tall they are */
export const POLES = [0.78, 2.45, 4.35];
const TALL = 7.4;
const WOODS = ['#d49c66', '#c98f58', '#dcaa74', '#bd834f', '#cf9a6a'];
/** How many lanterns rise by themselves all over the town. */
const OTHERS = 46;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

/** Which roofs are tied together: each with the two nearest, and the poles of the square with the roofs near them. */
function pairs(tops: Point[], poles: Point[]): [Point, Point][] {
  const out: [Point, Point][] = [];
  const known = new Set<string>();
  const all = [...poles, ...tops];
  const tie = (i: number, j: number) => {
    const key = [Math.min(i, j), Math.max(i, j)].join();
    if (known.has(key)) return;
    known.add(key);
    out.push([all[i], all[j]]);
  };
  const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  for (let i = 0; i < poles.length; i++) tie(i, (i + 1) % poles.length);
  for (let i = 0; i < all.length; i++) {
    const near = all.map((q, j) => ({ j, d: far(all[i], q) })).filter(o => o.j >= poles.length && o.j !== i && o.d < 30).sort((a, b) => a.d - b.d);
    for (const o of near.slice(0, i < poles.length ? 1 : 2)) tie(i, o.j);
  }
  return out;
}

/** Everything that belongs to the feast. "remove" takes it all away again. */
export class FeastLights {
  group = new THREE.Group();
  /** 0 to 1: how bright the strings are, and how much they beat with the music */
  bright = 1;
  /** a small lamp far away that one sees from the town */
  far: Point | null = null;
  private beat = 0;
  private bulbs: THREE.InstancedMesh[] = [];
  private paper: THREE.InstancedMesh;
  private halos = new Lights(110, 4);
  private own: Lamp[] = [];
  private others: { from: number; x: number; z: number; up: number; y: number }[] = [];
  /** seconds since the first lantern was let go, or null */
  private since: number | null = null;
  private near: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private wave: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private waves = 9;
  private pool: Pool;
  private stage: THREE.Mesh;
  private poles: THREE.Mesh[] = [];
  private lamps = new State();
  private color = new THREE.Color();

  constructor(private w: World, public floor: { x: number; z: number; r: number }, tops: Point[], /** two strings go up to here */ high: Point | null, /** where the players stand, as an angle seen from the middle */ public band: number, seed = 1) {
    const roll = luck(seed * 61 + 17);
    const ground = w.land.at(floor.x, floor.z);
    // Three poles, none of them where the camera begins or ends, and so tall that one looks under the strings.
    const R = floor.r + 1.4;
    const poles = POLES.map(k => { const a = band + k; const [x, z] = [floor.x + Math.sin(a) * R, floor.z + Math.cos(a) * R]; return { x, y: w.land.at(x, z) + TALL, z }; });
    const ties = pairs(tops, poles);
    if (high) [...poles].sort((a, b) => Math.hypot(a.x - high.x, a.z - high.z) - Math.hypot(b.x - high.x, b.z - high.z)).slice(0, 2).forEach(q => ties.push([q, high]));
    // The strings hang in a bow, and every metre there is a lamp.
    const spots: Point[][] = [[], []];
    const rope: [Point, Point][] = [];
    for (const [a, b] of ties) {
      const long = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const sag = 0.35 + long * 0.075;
      const on = (t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, z: mix(a.z, b.z, t) });
      const n = Math.max(3, Math.round(long / 1.15));
      for (let i = 1; i < n; i++) spots[i % 2].push(on(i / n));
      for (let i = 0; i < 9; i++) rope.push([on(i / 9), on((i + 1) / 9)]);
    }
    const line = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.MeshBasicMaterial({ color: '#2a1c2c' }), rope.length);
    const [A, B] = [new THREE.Vector3(), new THREE.Vector3()];
    rope.forEach(([a, b], i) => {
      A.set(a.x, a.y, a.z); B.set(b.x, b.y, b.z);
      const d = B.clone().sub(A);
      line.setMatrixAt(i, M.compose(A.clone().add(B).multiplyScalar(0.5), Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()), new THREE.Vector3(1, 1, d.length())));
    });
    line.frustumCulled = false;
    this.group.add(line);
    // Each lamp is a flat round spot that always looks at the camera, so it is round even when one walks past it. Right in front of the camera it is small.
    const spot = new THREE.PlaneGeometry(0.3, 0.3);
    spots.forEach((list, k) => {
      const m = new THREE.InstancedMesh(spot, new THREE.ShaderMaterial({
        uniforms: { power: { value: 1 } },
        vertexShader: 'varying vec3 vTint; varying vec2 vQ; void main(){ vTint = instanceColor; vQ = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * instanceMatrix * vec4(0.0, -0.13, 0.0, 1.0); p.xy += position.xy * smoothstep(1.0, 9.0, -p.z); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform float power; varying vec3 vTint; varying vec2 vQ; void main(){ float r = dot(vQ, vQ); if (r > 1.0) discard; gl_FragColor = vec4(mix(vTint, vec3(1.0, 0.95, 0.85), 0.45 * (1.0 - r)) * (1.25 - 0.55 * r) * power, 1.0); }',
      }), list.length);
      list.forEach((q, i) => { m.setMatrixAt(i, M.makeTranslation(q.x, q.y, q.z)); m.setColorAt(i, this.color.set(BULBS[Math.floor(roll() * BULBS.length)])); });
      m.frustumCulled = false;
      m.userData.odd = k;
      this.bulbs.push(m);
      this.group.add(m);
    });

    // The poles, and a few boards for the players.
    const h = new Heap();
    for (const q of poles) {
      const one = new Heap();
      one.put(can(0.07, 0.1, TALL + 0.1, 8), C.cream, { y: TALL / 2 }).put(ball(0.19, 10), C.red, { y: TALL + 0.15 }).put(can(0.34, 0.42, 0.28, 10), C.teal, { y: 0.14 });
      for (let i = 0; i < 3; i++) one.put(ring(0.1, 0.045, 10), C.red, { y: 1.4 + i * 1.3, rx: Math.PI / 2 });
      const m = one.mesh();
      m.position.set(q.x, q.y - TALL, q.z);
      this.poles.push(m);
      this.group.add(m);
    }
    // The lids of all crates that ever came down here make a round floor.
    h.at({ x: floor.x, y: ground, z: floor.z, ry: band }, () => {
      const wide = 0.92;
      for (let x = -6; x <= 6; x++) {
        const long = Math.sqrt(Math.max(0, floor.r ** 2 - (x * wide) ** 2)) * 2;
        const cut = (roll() - 0.5) * long * 0.5;
        for (const [from, to] of [[-long / 2, cut - 0.02], [cut + 0.02, long / 2]]) if (to - from > 0.3) h.put(box(wide - 0.05, 0.1, to - from, 0.02), WOODS[Math.floor(roll() * WOODS.length)], { x: x * wide, y: FLOOR - 0.05, z: (from + to) / 2, of: 'wood', uv: [1, 2] });
      }
      h.put(ring(floor.r + 0.02, 0.09, 64), C.red, { y: FLOOR - 0.03, rx: Math.PI / 2 });
    });
    h.at({ x: floor.x + Math.sin(band) * (floor.r + 1.9), y: ground, z: floor.z + Math.cos(band) * (floor.r + 1.9), ry: band + Math.PI }, () => {
      for (let i = 0; i < 9; i++) h.put(box(0.68, 0.12, 2.5, 0.03), i % 2 ? C.wood : '#c58a54', { x: (i - 4) * 0.7, y: 0.42, of: 'wood', uv: [1, 3] });
      for (const x of [-2.9, 0, 2.9]) for (const z of [-0.9, 0.9]) h.put(box(0.5, 0.36, 0.5, 0.05), '#8f5a36', { x, y: 0.18, z });
      for (let i = 0; i < 11; i++) h.put(cone(0.2, 0.34, 3), [C.red, C.cream, C.teal][i % 3], { x: (i - 5) * 0.58, y: 0.26, z: 1.28, rx: Math.PI, s: [1, 1, 0.25] });
      for (const x of [-3.05, 3.05]) { h.put(can(0.13, 0.16, 0.06, 10), C.dark, { x, y: 0.52, z: 1 }); h.put(can(0.1, 0.1, 0.24, 10), '#ffd28a', { x, y: 0.67, z: 1, of: 'bulb', glow: 2.5 }); h.put(cone(0.16, 0.12, 10), C.dark, { x, y: 0.85, z: 1 }); h.shine('#ffb765', 2.4, { x, y: 0.9, z: 1 }); }
    });
    this.stage = h.mesh();
    this.lamps.listen(this.stage.geometry);
    this.lamps.light[0] = 1;
    this.lamps.tell();
    this.group.add(this.stage);

    // Lanterns of paper, all of them the same one. Those that nobody has touched yet are dim.
    const g = pot('lantern', [[0, 0], ...Array.from({ length: 10 }, (_, i): [number, number] => [0.17 + 0.21 * Math.sin((i / 9) * Math.PI) ** 0.75, (i / 9) * 0.9]), [0, 0.9]], 16).clone();
    // The flame is below, so the paper is brighter there.
    const at = g.attributes.position;
    const shade = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) { const k = 1.25 - 0.75 * clamp(at.getY(i) / 0.9) ** 1.3; shade.set([k, k * (0.82 + 0.18 * k), k * (0.7 + 0.3 * k)], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    this.paper = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }), 30 + OTHERS);
    this.paper.frustumCulled = false;
    this.paper.count = 0;
    for (let i = 0; i < 30 + OTHERS; i++) this.paper.setColorAt(i, this.color.set('#000'));
    for (let i = 0; i < OTHERS; i++) {
      const t = tops.length ? tops[Math.floor(roll() * tops.length)] : { ...floor, y: 4 };
      this.others.push({ from: 5 + i * 1.5 + roll() * 2, x: t.x + (roll() - 0.5) * 6, z: t.z + (roll() - 0.5) * 6, up: 0.9 + roll() * 0.8, y: t.y });
    }
    const flat = (r: number) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(r, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc56a', transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      m.renderOrder = 5;
      m.position.set(floor.x, ground + FLOOR + 0.03, floor.z);
      this.group.add(m);
      return m;
    };
    this.near = flat(0.9);
    this.wave = flat(0.8);
    this.group.add(this.paper, this.halos.mesh);
    this.pool = w.glow.add({ x: floor.x, z: floor.z, r: floor.r + 3.5, color: '#ffb25a', power: 0, still: false });
    w.scene.add(this.group);
  }

  /** The lanterns that the dancer can touch. From now on they rise. */
  rise(own: Lamp[]) { this.own = own; this.since = 0; }
  /** The feet touch the ground: a ring of light runs outwards, and all strings flash. */
  hit(how: 'great' | 'good' | 'off') {
    if (how === 'off') return;
    this.waves = 0;
    this.beat = how === 'great' ? 1 : 0.6;
    this.wave.material.color.set(how === 'great' ? '#ffe08a' : '#ff9a4a');
  }
  /** One bar of music, or a beat in it. */
  pulse(much: number) { this.beat = Math.max(this.beat, much); }
  /** A ring closes round the place where the feet will come down. "left" is how many seconds are left. */
  closes(x: number, z: number, left: number) {
    const k = clamp(left / 1.1);
    this.near.position.set(x, Math.max(this.w.land.at(x, z), this.w.land.at(this.floor.x, this.floor.z) + FLOOR) + 0.03, z);
    this.near.scale.setScalar(0.85 + k * 3.4);
    this.near.material.opacity = left > 0 ? (1 - k) * 0.85 : 0;
  }

  move(dt: number) {
    const { w } = this;
    this.beat = Math.max(0, this.beat - dt * 2.4);
    for (const m of this.bulbs) (m.material as THREE.ShaderMaterial).uniforms.power.value = (0.95 + this.beat * (m.userData.odd ? 1.5 : 0.7)) * this.bright;
    // A pole that the camera goes past is only as thick as a wire.
    const eye = w.stage.camera.position;
    for (const m of this.poles) { const k = 0.14 + 0.86 * smooth(5, 9, Math.hypot(m.position.x - eye.x, m.position.z - eye.z)); m.scale.set(k, 1, k); }
    this.pool.power = this.bright * (0.36 + this.beat * 0.3);
    this.waves += dt;
    this.wave.scale.setScalar(1 + this.waves * 13);
    this.wave.material.opacity = Math.max(0, 0.75 - this.waves * 1.1);
    const center = this.wave.position;
    if (this.waves < dt * 1.5) center.set(this.near.position.x, center.y, this.near.position.z);
    if (this.far) this.halos.set(109, this.far.x, this.far.y, this.far.z, '#ffc070', 1.1, 3.2);
    if (this.since === null) { this.halos.show(w.stage); return; }
    this.since += dt;
    const t = this.since;
    const ground = w.land.at(this.floor.x, this.floor.z);
    let n = 0;
    const put = (x: number, y: number, z: number, glows: number, size: number) => {
      this.paper.setMatrixAt(n, M.compose(A.set(x, y, z), Q.setFromAxisAngle(UP, n + t * 0.2), B.setScalar(size)));
      this.color.set('#b0562c').lerp(WARM, clamp(glows)).multiplyScalar(0.7 + Math.max(0, glows) * 1.15);
      this.paper.setColorAt(n, this.color);
      this.halos.set(n, x, y + 0.5, z, glows > 1 ? '#ffe0a0' : '#ff9a48', 0.16 + glows * 0.5, 2.2 + glows * 3.2);
      n++;
    };
    const me = new THREE.Vector3(w.me.x, w.me.y + 1, w.me.z);
    for (const l of this.own) {
      const q = lampAt(l, t);
      if (!q || q.y > 75) continue;
      const fresh = l.lit === null ? 0 : 1 - smooth(0, 0.7, t - l.lit);
      // Between the camera and the dancer it makes itself small.
      A.set(this.floor.x + q.x, ground + q.y + 0.5, this.floor.z + q.z).sub(eye);
      const along = clamp(A.dot(B.copy(me).sub(eye)) / B.lengthSq());
      const off = A.sub(B.multiplyScalar(along)).length();
      const room = along < 0.93 ? 0.35 + 0.65 * smooth(0.5, 1.5, off) : 1;
      put(this.floor.x + q.x, ground + q.y, this.floor.z + q.z, l.lit === null ? 0.4 : 1 + fresh, smooth(0, 0.8, t - l.from) * (1.25 + fresh * 0.5) * room);
    }
    for (const o of this.others) {
      const age = t - o.from;
      const y = o.y + age * o.up;
      if (age < 0 || y > 120) continue;
      put(o.x + Math.sin(age * 0.24 + o.up * 9) * 1.6 + age * 0.12, y, o.z + Math.cos(age * 0.2 + o.up * 7) * 1.6, 0.8 * smooth(0, 1.5, age), smooth(0, 1, age));
    }
    for (let i = n; i < this.paper.count; i++) this.halos.set(i, 0, 0, 0, '#000', 0);
    this.paper.count = n;
    this.paper.instanceMatrix.needsUpdate = true;
    if (this.paper.instanceColor) this.paper.instanceColor.needsUpdate = true;
    this.halos.show(w.stage);
  }
  /** Where the n-th player stands. */
  place(i: number): { x: number; y: number; z: number; turn: number } {
    const { floor, band } = this;
    const side = (i - 1.5) * 1.5;
    const r = floor.r + 1.9;
    return { x: floor.x + Math.sin(band) * r + Math.cos(band) * side, z: floor.z + Math.cos(band) * r - Math.sin(band) * side, y: 0.48, turn: band + Math.PI + side * 0.08 };
  }
  remove() {
    this.w.glow.drop(this.pool);
    this.w.scene.remove(this.group);
    this.halos.remove();
    for (const o of this.group.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (o !== this.stage && !this.poles.includes(o)) (o.material as THREE.Material).dispose(); }
  }
}
const [A, B] = [new THREE.Vector3(), new THREE.Vector3()];
const WARM = new THREE.Color('#ffc46a');

/** The bench on the rim: two boards and a lamp. */
export function rimBench(w: World, at: { x: number; z: number; turn: number }): { mesh: THREE.Mesh; lamps: State; lamp: Point } {
  const h = new Heap();
  h.put(box(3.1, 0.13, 0.62, 0.04), C.wood, { y: 0.62, of: 'wood', uv: [1, 3] });
  for (const y of [1.15, 1.45]) h.put(box(3.1, 0.22, 0.1, 0.03), y > 1.2 ? '#c58a54' : C.wood, { y, z: -0.36, rx: -0.16, of: 'wood', uv: [1, 3] });
  for (const x of [-1.25, 1.25]) { h.put(box(0.2, 0.6, 0.56, 0.05), '#8f5a36', { x, y: 0.3 }); h.put(box(0.13, 1, 0.12, 0.03), '#8f5a36', { x, y: 1.1, z: -0.42, rx: -0.16 }); }
  h.at({ x: 2.35, z: 0.1 }, () => {
    h.put(can(0.2, 0.25, 0.1, 10), C.dark, { y: 0.05 }).put(can(0.15, 0.15, 0.34, 12), '#ffd28a', { y: 0.28, of: 'bulb', glow: 2.2 }).put(cone(0.24, 0.2, 10), C.dark, { y: 0.55 });
    h.shine('#ffb765', 2.6, { y: 0.4 });
  });
  const mesh = h.mesh();
  mesh.position.set(at.x, w.land.at(at.x, at.z), at.z);
  mesh.rotation.y = at.turn;
  const lamps = new State();
  lamps.listen(mesh.geometry);
  lamps.light[0] = 1;
  lamps.tell();
  w.scene.add(mesh);
  const [sin, cos] = [Math.sin(at.turn), Math.cos(at.turn)];
  return { mesh, lamps, lamp: { x: at.x + cos * 2.35 + sin * 0.1, y: mesh.position.y + 0.4, z: at.z - sin * 2.35 + cos * 0.1 } };
}
