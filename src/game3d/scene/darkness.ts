// The long dark: how black it gets, the sand that flies through one's lamp, the rope, the few things on the way to the far panels,
// and the brim of a gentleman's hat. All of it is gone again with remove().
import * as THREE from 'three';
import { FENCE, FAR, GLOVE, onWay, POSTS } from '../rules/dark';
import { clamp, luck, mix, smooth } from '../rules/noise';
import { V, type World } from '../world';
import { AIR } from './air';
import { Heap, steadyAt } from './clay';
import type { Pool } from './glow';
import { makeBuilding } from './houses';
import { Lights } from './lights';
import { COLOURS } from './models';
import { ball, box, can, cone, ring } from './shapes';
import type { Stage } from './stage';

let now: Darkness | null = null;
/** Takes the darkness away, if there is any. For whoever clears the world. */
export const daylight = () => now?.remove();

const black = [0.006, 0.0035, 0.006];

/** How dark it is, for as long as this exists. */
export class Darkness {
  group = new THREE.Group();
  /** 0 is a brown noon, 1 is black */
  deep = 0;
  /** 0 is dusty air, 1 is so much dust that one sees five metres */
  thick = 0;
  /** 0 to 1: a warm wave that goes through the dust when the bell is rung, and where it comes from */
  wave = 0;
  from = V(0, 0, 0);
  /** how bright the small lamps are that burn day and night */
  steady = 1;
  private to = { deep: 0, thick: 0, speed: 1 };
  private stop: () => void;
  private things: (() => void)[] = [];
  constructor(private w: World) {
    now?.remove();
    now = this;
    w.scene.add(this.group);
    w.dims = this.dims;
    this.stop = w.also(dt => {
      const near = (a: number, b: number) => a + clamp(b - a, -dt * this.to.speed, dt * this.to.speed);
      this.deep = near(this.deep, this.to.deep);
      this.thick = near(this.thick, this.to.thick);
      w.weather = mix(mix(1, 0.34, this.deep), 0.34, this.thick);
      w.hour(mix(17.5, 21.4, this.deep));
      this.wave = Math.max(0, this.wave - dt * 0.9);
      steadyAt(this.steady);
    });
  }
  set(deep: number, thick = 0, seconds = 0) {
    this.to = { deep, thick, speed: seconds ? Math.max(Math.abs(deep - this.deep), Math.abs(thick - this.thick)) / seconds : 1e9 };
    if (!seconds) { this.deep = deep; this.thick = thick; }
  }
  /** Something that belongs to the dark, and how it goes away again. */
  own(what: THREE.Object3D | null, away: () => void = () => {}) { if (what) this.group.add(what); this.things.push(() => { what?.removeFromParent(); away(); }); }
  /** The last word about every picture: nothing gives light any more but lamps. */
  private dims = (s: Stage) => {
    const k = this.deep;
    // All round the planet there is dust: no stars, no moons, no Earth.
    s.sky.set({ stars: 0, clouds: 0, moons: 0, earth: 0, time: 0, dots: 1 });
    s.sun.intensity *= mix(0.55, 0.03, k);
    // Through nine weeks of dust a sun throws no shadows, and drawing them would take a third of the time.
    s.sun.shadow.autoUpdate = false;
    s.sun.shadow.intensity = 0;
    s.fill.intensity *= mix(0.72, 0.1, smooth(0, 1, k));
    const fog = s.scene.fog as THREE.FogExp2;
    // The rover's battery is not for headlights tonight.
    (this.w.rover.userData.spot as THREE.SpotLight).intensity = 0;
    for (const at of [4, 8, 20, 28]) for (let i = 0; i < 3; i++) {
      AIR[at + i] = mix(AIR[at + i] * mix(0.62, 0.2, k), black[i], smooth(0.35, 1, k) * (at === 28 ? 0.8 : 1)) * (1 + this.wave * 0.5);
    }
    // In thick dust one's own lamp makes everything near a little brown.
    for (let i = 0; i < 3; i++) for (const at of [4, 8, 20]) AIR[at + i] += this.thick * [0.018, 0.009, 0.007][i] * (1 + this.wave * 1.5);
    fog.color.setRGB(AIR[4], AIR[5], AIR[6]);
    AIR[7] = fog.density = mix(mix(0.0044, 0.0062, k), 0.088, this.thick);
    AIR[31] = mix(AIR[31], 0.0, this.thick);
    AIR[35] *= mix(1, 0.3, k);
    // The bell is a light in the dust, in the direction where it hangs. The air carries it, so hills and houses stand dark in front of it.
    const e = s.camera.position;
    const d = V(this.from.x - e.x, 7, this.from.z - e.z).normalize();
    const b = this.wave * this.wave * mix(0.35, 1, this.thick);
    AIR[0] = mix(AIR[0], d.x, Math.min(1, b * 50)); AIR[1] = mix(AIR[1], d.y, Math.min(1, b * 50)); AIR[2] = mix(AIR[2], d.z, Math.min(1, b * 50));
    if (b > 0.0004) { AIR[12] = b * 0.85; AIR[13] = b * 0.34; AIR[14] = b * 0.1; AIR[15] = 1; }
    this.look?.(s);
  };
  /** More that has to happen right before a picture, when the camera stands where it will be. */
  look: ((s: Stage) => void) | null = null;
  remove() {
    if (now !== this) return;
    now = null;
    this.stop();
    if (this.w.dims === this.dims) this.w.dims = null;
    this.things.forEach(f => f());
    this.things = [];
    this.group.removeFromParent();
    this.w.stage.sun.shadow.autoUpdate = true;
    this.w.stage.sun.shadow.intensity = 1;
    steadyAt(1);
    this.w.weather = 0;
    this.w.pilot.lamp = 0;
    this.w.pilot.watch = null;
    this.w.town.group.visible = true;
    this.w.town.yardLight = null;
  }
}

// ---------- sand in the lamp ----------

/** Grains that fly past, close to the eye. One sees them only in the light of a lamp. */
export class Streaks {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private gone = V(0, 0, 0);
  private u: Record<string, THREE.IUniform>;
  constructor(many = 620) {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    g.index = plane.index;
    g.attributes.position = plane.attributes.position;
    g.attributes.uv = plane.attributes.uv;
    const where = new Float32Array(many * 4);
    for (let i = 0; i < many; i++) where.set([(i * 0.754877) % 1, (i * 0.56984) % 1, (i * 0.362035) % 1, (i * 0.618034) % 1], i * 4);
    g.setAttribute('where', new THREE.InstancedBufferAttribute(where, 4));
    g.instanceCount = many;
    this.u = { at: { value: V(0, 0, 0) }, gone: { value: this.gone }, way: { value: V(1, 0, 0) }, fast: { value: 1 }, time: { value: 0 }, lamp: { value: V(0, 0, 0) }, shines: { value: V(0, 0, 1) }, much: { value: 1 }, color: { value: new THREE.Color('#ffc890') } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `
        attribute vec4 where; uniform vec3 at; uniform vec3 gone; uniform vec3 way; uniform float fast; uniform float time; uniform vec3 lamp; uniform vec3 shines; varying vec2 vUv; varying float vA;
        void main(){
          vec3 half_ = vec3(11.0, 3.4, 11.0);
          vec3 all = half_ * 2.0;
          // Each grain has its own speed, and comes in again on the other side.
          vec3 p = mod(where.xyz * all + gone * (0.75 + 0.5 * where.w) - at + half_, all) - half_;
          vec3 edge = 1.0 - smoothstep(vec3(0.72), vec3(1.0), abs(p) / half_);
          p += at;
          p.y += sin(time * 3.0 + where.w * 40.0) * 0.18;
          vec3 to = p - lamp;
          float d = length(to);
          float cone_ = smoothstep(0.55, 0.95, dot(to / d, shines));
          float light = (0.1 + 1.15 * cone_) * exp(-d * 0.2) + 0.5 * exp(-d * 0.9);
          vec3 eye = p - cameraPosition;
          float far = length(eye);
          p += way * position.x * (0.1 + fast * (0.035 + 0.03 * where.w)) + normalize(cross(way, eye)) * position.y * (0.014 + 0.022 * where.z) * (0.6 + 0.07 * far);
          vUv = uv; vA = edge.x * edge.y * edge.z * light * smoothstep(0.7, 2.2, far);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying vec2 vUv; varying float vA; uniform float much; uniform vec3 color; void main(){ float a = sin(vUv.x * 3.1416) * (1.0 - abs(vUv.y * 2.0 - 1.0)) * vA * much; if (a < 0.003) discard; gl_FragColor = vec4(color * a, 1.0); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** "wind" in metres a second, and a lamp that shines somewhere. */
  move(dt: number, time: number, at: THREE.Vector3, wind: THREE.Vector3, lamp: THREE.Vector3, shines: THREE.Vector3, much: number) {
    const fast = wind.length();
    this.gone.addScaledVector(wind, dt);
    this.u.at.value.copy(at);
    if (fast > 0.1) this.u.way.value.copy(wind).divideScalar(fast);
    this.u.fast.value = fast;
    this.u.time.value = time;
    this.u.lamp.value.copy(lamp);
    this.u.shines.value.copy(shines);
    this.u.much.value = much;
  }
  remove() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ---------- the rope ----------

const BITS = 64;
const ROUND = 6;
/** A striped rope along the way: on the ground behind, and up to somebody's belt at its end. */
export class Lifeline {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private pos = new Float32Array((BITS + 1) * ROUND * 3);
  private nor = new Float32Array((BITS + 1) * ROUND * 3);
  constructor(private w: World) {
    const g = new THREE.BufferGeometry();
    const index: number[] = [];
    const color = new Float32Array((BITS + 1) * ROUND * 3);
    const c = [new THREE.Color('#f6dcb2'), new THREE.Color('#e4572e')];
    for (let i = 0; i <= BITS; i++) for (let k = 0; k < ROUND; k++) {
      const q = c[(i + (k > 2 ? 1 : 0)) % 2];
      color.set([q.r, q.g, q.b], (i * ROUND + k) * 3);
      if (i < BITS) { const [a, b] = [i * ROUND + k, i * ROUND + ((k + 1) % ROUND)]; index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: '#7a3a1a', emissiveIntensity: 0.16, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  /** "line" gives the place of the rope so many metres from where it is held. */
  draw(line: (d: number) => THREE.Vector3, long: number) {
    const all = Array.from({ length: BITS + 1 }, (_, i) => line((i / BITS) ** 1.25 * long));
    const [along, side, up] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    for (let i = 0; i <= BITS; i++) {
      const p = all[i];
      along.subVectors(all[Math.min(BITS, i + 1)], all[Math.max(0, i - 1)]).normalize();
      side.crossVectors(along, UP).normalize();
      up.crossVectors(side, along);
      const thick = Math.max(0.045, this.w.stage.camera.position.distanceTo(p) * 0.0035);
      for (let k = 0; k < ROUND; k++) {
        const a = (k / ROUND) * Math.PI * 2;
        const n = [0, 1, 2].map(q => side.getComponent(q) * Math.cos(a) + up.getComponent(q) * Math.sin(a));
        this.nor.set(n, (i * ROUND + k) * 3);
        this.pos.set([p.x + n[0] * thick, p.y + n[1] * thick, p.z + n[2] * thick], (i * ROUND + k) * 3);
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
  remove() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const UP = V(0, 1, 0);

// ---------- what stands on the way ----------

const WARM = '#ffb35c';
const light = (m: THREE.Mesh, level: number) => { const a = m.geometry.attributes.aState as THREE.BufferAttribute; if (Math.abs(a.getX(0) - level) > 0.01) { a.setX(0, level); a.needsUpdate = true; } };

/** Lamp posts, a fence that the wind has torn, a glove, the far panels, and a small lamp that is nearly empty. */
export class Outside {
  group = new THREE.Group();
  /** how well Uma's lamp burns, 0 to 1 */
  uma = 1;
  glove: THREE.Mesh;
  /** where Uma sits */
  seat: { x: number; z: number; turn: number };
  private lights = new Lights(POSTS.length + 2, 3);
  private posts: { m: THREE.Mesh; at: THREE.Vector3; pool: Pool; weak: number }[] = [];
  private pool: Pool;
  constructor(private w: World) {
    const { land } = w;
    const roll = luck(41);
    POSTS.forEach((s, i) => {
      const p = onWay(s);
      const last = i === POSTS.length - 1;
      const side = i % 2 ? (last ? 2.7 : 1.5) : -1.5;
      const [x, z] = [p.x + Math.cos(p.turn) * side, p.z - Math.sin(p.turn) * side];
      const h = new Heap();
      h.put(can(0.26, 0.4, 0.34, 8), COLOURS.stone, { y: 0.1, rough: 0.9 });
      h.put(can(0.07, 0.1, 2.9, 8), COLOURS.dark, { y: 1.6 });
      h.put(box(0.16, 0.1, 0.8, 0.04), COLOURS.dark, { y: 2.98, z: 0.28 });
      h.put(cone(0.34, 0.3, 10), last ? COLOURS.teal : COLOURS.orange, { y: 2.86, z: 0.58 });
      h.put(ball(0.19, 10), '#ffd9a0', { y: 2.66, z: 0.58, of: 'lamp', glow: 2.6 });
      const m = h.mesh(0.2, i + 2);
      m.position.set(x, land.at(x, z), z);
      m.rotation.set(0, p.turn - (Math.PI / 2) * Math.sign(side), 0, 'YXZ');
      // The last one leans in the wind and only flickers.
      if (last) m.rotation.z = 0.42;
      this.group.add(m);
      const lamp = V(0, 2.66, 0.58).applyEuler(m.rotation).add(m.position);
      this.posts.push({ m, at: lamp, weak: last ? 1 : 0, pool: w.glow.add({ x: lamp.x, z: lamp.z, r: 5.2, color: WARM, power: 0.9 }) });
    });
    // The fence: posts, some of them crooked, and two wires that hang through.
    const f = new Heap();
    let before: { x: number; y: number; z: number } | null = null;
    for (let s = FENCE.from, i = 0; s <= FENCE.to; s += 3, i++) {
      const p = onWay(s);
      const [x, z] = [p.x - Math.cos(p.turn) * 1.15, p.z + Math.sin(p.turn) * 1.15];
      const y = land.at(x, z);
      const torn = i === 4 || i > 7;
      const lean = (roll() - 0.3) * (torn ? 1 : 0.3);
      f.put(box(0.16, 1.5, 0.16, 0.04), i % 2 ? COLOURS.cream : COLOURS.orange, { x, y: y + 0.55, z, rz: lean, rx: (roll() - 0.5) * 0.3, rough: 0.8 });
      // A small red cat's eye on every post.
      f.put(ball(0.07, 8), '#ff6a3a', { x: x - lean * 1.1, y: y + 1.2, z: z - 0.1, of: 'lamp', glow: 1.7 });
      if (before && i !== 5) for (const k of [0.55, 1.05]) for (let q = 0; q < 4; q++) {
        const [t0, t1] = [q / 4, (q + 1) / 4];
        const at = (t: number) => V(mix(before!.x, x, t), mix(before!.y, y, t) + k - Math.sin(t * Math.PI) * (torn ? 0.42 : 0.14), mix(before!.z, z, t));
        const [a, b] = [at(t0), at(t1)];
        const d = b.clone().sub(a);
        f.put(can(0.022, 0.022, d.length(), 5), COLOURS.steel, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, rx: Math.atan2(Math.hypot(d.x, d.z), d.y), ry: Math.atan2(d.x, d.z), metal: 0.4, rough: 0.4 });
      }
      before = { x, y, z };
    }
    this.group.add(f.mesh());
    // One glove, teal with an amber cuff. Its fingers point on.
    const g = onWay(GLOVE);
    const h = new Heap();
    h.put(ball(0.17, 10), '#1f8a9c', { s: [1, 0.5, 1.1], y: 0.07 });
    for (const [i, x] of [-0.12, -0.04, 0.04, 0.12].entries()) h.put(box(0.07, 0.07, 0.22, 0.03), '#1f8a9c', { x, y: 0.06, z: 0.24 - Math.abs(i - 1.5) * 0.02, rx: 0.1 * i });
    h.put(box(0.07, 0.07, 0.18, 0.03), '#1f8a9c', { x: 0.2, y: 0.06, z: 0.04, ry: 0.9 });
    h.put(ring(0.13, 0.06, 12), COLOURS.amber, { y: 0.08, z: -0.2 });
    h.put(can(0.13, 0.15, 0.16, 12, true), COLOURS.amber, { y: 0.08, z: -0.26, rx: Math.PI / 2 });
    this.glove = h.mesh();
    this.glove.position.set(g.x + Math.cos(g.turn) * 0.9, land.at(g.x, g.z) + 0.05, g.z - Math.sin(g.turn) * 0.9);
    this.glove.rotation.y = g.turn + 0.25;
    this.glove.scale.setScalar(1.5);
    this.group.add(this.glove);
    // The far panels, half in the sand. Uma leans against the first of them.
    const e = onWay(FAR);
    const ahead = (d: number, r = 0) => ({ x: e.x + Math.sin(e.turn) * d + Math.cos(e.turn) * r, z: e.z + Math.cos(e.turn) * d - Math.sin(e.turn) * r });
    for (const [n, [d, r]] of [[8.5, 2.5], [10.5, -11]].entries()) {
      const b = makeBuilding('solarField', n + 1, false);
      const p = ahead(d, r);
      b.position.set(p.x, land.at(p.x, p.z) - 0.25, p.z);
      b.rotation.y = e.turn + 0.2 - n * 0.35;
      b.facts.state.light[2] = 0.62;
      b.facts.state.tell();
      this.group.add(b);
      for (let i = 0; i < 3; i++) {
        const q = ahead(d - 5.2 + i * 2.4, r + (i - 1) * 4.4);
        const sand = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 9), w.town.sandPaint);
        sand.scale.set(4.2 - i * 0.5, 1 + i * 0.25, 2.6);
        sand.position.set(q.x, land.at(q.x, q.z) - 0.45, q.z);
        sand.rotation.y = i * 0.7 + e.turn;
        sand.receiveShadow = true;
        this.group.add(sand);
      }
    }
    const s = ahead(1.5, 0.2);
    this.seat = { ...s, turn: e.turn + Math.PI - 0.35 };
    this.pool = w.glow.add({ x: s.x, z: s.z, r: 4, color: WARM, power: 0 });
  }
  /** "burns": the posts are lit. "bare": 1 when nobody has found Uma yet, and her lamp is all that there is. */
  move(time: number, eye: THREE.Vector3) {
    const seen = (at: THREE.Vector3, far: number) => Math.exp(-((eye.distanceTo(at) / far) ** 2));
    this.posts.forEach((p, i) => {
      const q = p.weak ? (Math.sin(time * 9) * Math.sin(time * 5.3) > 0.1 ? 0.5 : 0.08) : 0.9 + 0.1 * Math.sin(time * 11 + i * 3);
      light(p.m, q);
      p.pool.power = q * 0.95 * seen(p.at, 20);
      this.lights.set(i, p.at.x, p.at.y, p.at.z, WARM, q * 2.4 * seen(p.at, 15), 4.6);
    });
    const u = V(this.seat.x - 0.4, this.w.land.at(this.seat.x, this.seat.z) + 1.15, this.seat.z - 0.3);
    const weak = this.uma * (0.66 + 0.34 * Math.sin(time * 6.1) * Math.sin(time * 2.3));
    this.pool.power = weak * 1.1 * seen(u, 13);
    this.lights.set(POSTS.length, u.x, u.y, u.z, '#ffc27a', weak * 2.6 * seen(u, 17), 3.6);
    this.lights.show(this.w.stage);
  }
  get glows() { return this.lights.mesh; }
  /** Everything that gives light here follows the lamps of the picture. */
  remove() {
    this.posts.forEach(p => this.w.glow.drop(p.pool));
    this.w.glow.drop(this.pool);
    this.lights.remove();
    this.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.group.removeFromParent();
  }
}

// ---------- the eyes of a gentleman ----------

/** The brim of a top hat, right above one's eyes. Call at() when the camera stands where it will be. */
export class Brim {
  group = new THREE.Group();
  constructor() {
    const g = new THREE.RingGeometry(0.72, 1.3, 48, 6, Math.PI * 0.08, Math.PI * 0.84).rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      const r = Math.hypot(x, z);
      // It curls up at the sides, as a good hat does.
      p.setY(i, 0.11 * x * x);
      const rim = smooth(1.2, 1.3, r);
      const q = new THREE.Color('#130b1c').lerp(new THREE.Color('#5b2f96'), rim * 0.75 + 0.14 * smooth(0.8, 1.3, r));
      c.set([q.r, q.g, q.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, transparent: true }));
    m.position.y = 0.455;
    m.renderOrder = 30;
    m.frustumCulled = false;
    this.group.add(m);
  }
  /** "lift" is how high the hat is raised, 0 to 1. */
  at(camera: THREE.Camera, sway: number, lift = 0) {
    this.group.quaternion.copy(camera.quaternion);
    this.group.position.copy(camera.position).add(V(0.2 * lift, 0.6 * lift, -0.1 * lift).applyQuaternion(camera.quaternion));
    this.group.rotateZ(sway - 0.2 * lift);
    this.group.rotateX(0.22 * lift);
  }
  remove() { this.group.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.group.removeFromParent(); }
}
