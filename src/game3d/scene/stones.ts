// The night of the stones as one sees it: falling stars without number, three holes in three houses, white air that roars out of them, and round orange patches.
import * as THREE from 'three';
import { RAMP_WIDE, rampWall, type Leak, type Ramp } from '../rules/leaks';
import { clamp, luck, mix, smooth } from '../rules/noise';
import { heightAt, type Wall } from '../rules/walk';
import { V, type World } from '../world';
import { Lights } from './lights';
import { COLOURS, glue, paint, put } from './models';
import { spots } from './sand';
import { ball, box, can, ring } from './shapes';

// ---------- falling stars ----------

const STREAKS = 320;
interface Streak { at: THREE.Vector3; way: THREE.Vector3; long: number; t: number; life: number; bright: number; wide: number; color: THREE.Color }
interface Bolt { from: THREE.Vector3; to: THREE.Vector3; t: number; life: number; then: () => void }

/** Bright lines in the sky, and some that come all the way down. All are drawn at once. */
class Streaks {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private head = new Float32Array(STREAKS * 3);
  private tail = new Float32Array(STREAKS * 3);
  private tint = new Float32Array(STREAKS * 4);
  private sky = new Float32Array(STREAKS);
  private n = 0;
  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const own = (name: string, a: Float32Array, n: number) => g.setAttribute(name, new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    own('head', this.head, 3); own('tail', this.tail, 3); own('tint', this.tint, 4); own('sky', this.sky, 1);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { size: { value: new THREE.Vector2(1, 1) } },
      vertexShader: `
        attribute vec3 head; attribute vec3 tail; attribute vec4 tint; attribute float sky; uniform vec2 size; varying vec3 vTint; varying vec2 vQ; varying float vLong;
        void main(){
          vec4 a = projectionMatrix * viewMatrix * vec4(tail, 1.0);
          vec4 b = projectionMatrix * viewMatrix * vec4(head, 1.0);
          vTint = tint.rgb;
          if (a.w < 0.1 || b.w < 0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec2 p = a.xy / a.w * size * 0.5; vec2 q = b.xy / b.w * size * 0.5;
          float l = max(length(q - p), 0.01);
          vec2 dir = (q - p) / l; vec2 side = vec2(-dir.y, dir.x);
          float w = tint.w * size.y / 660.0;
          // The quad is a little longer than the line, so that the head can be round.
          float x = mix(0.0, l + w * 3.0, position.x);
          vec2 s = p + dir * x + side * position.y * w * 3.0;
          vQ = vec2((x - l) / w, position.y * 3.0); vLong = l / w;
          vec4 c = mix(a, b, clamp(x / l, 0.0, 1.0));
          gl_Position = vec4(s / size * 2.0 * c.w, sky > 0.5 ? c.w * 0.99999 : c.z, c.w);
        }`,
      fragmentShader: `
        varying vec3 vTint; varying vec2 vQ; varying float vLong;
        void main(){
          float up = clamp(1.0 + vQ.x / vLong, 0.0, 1.0);
          float line = exp(-vQ.y * vQ.y * mix(9.0, 2.2, up)) * pow(up, 2.4) * (1.0 - smoothstep(0.0, 1.0, vQ.x));
          float heart = exp(-dot(vQ, vQ) * 1.1) * 1.5;
          gl_FragColor = vec4(vTint * (line * 0.75 + heart), 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  begin() { this.n = 0; }
  add(head: THREE.Vector3, tail: THREE.Vector3, c: THREE.Color, bright: number, wide: number, sky: boolean) {
    if (this.n >= STREAKS) return;
    const i = this.n++;
    this.head.set([head.x, head.y, head.z], i * 3);
    this.tail.set([tail.x, tail.y, tail.z], i * 3);
    this.tint.set([c.r * bright, c.g * bright, c.b * bright, wide], i * 4);
    this.sky[i] = sky ? 1 : 0;
  }
  done(w: World) {
    const g = this.mesh.geometry;
    g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    const c = w.stage.renderer.domElement;
    (this.mesh.material.uniforms.size.value as THREE.Vector2).set(c.width, c.height);
    for (const k of ['head', 'tail', 'tint', 'sky']) g.attributes[k].needsUpdate = true;
  }
}
/** All of them come from one point in the sky, as they really do. It stands over the town, as seen from the ship. */
const FROM = V(0.62, 0.46, -0.5).normalize();
const COLD = ['#e8f2ff', '#cfe4ff', '#fff2da', '#d9ffe9'].map(c => new THREE.Color(c));
const HOT = new THREE.Color('#ffd9a0');

// ---------- air that roars out of a hole ----------

/** Two cones, one in the other: a soft wide one and a thin bright one. Both are one drawing. Their length is 1 along +z. */
function coneShape() {
  const [round, along] = [20, 12];
  const pos: number[] = [];
  const index: number[] = [];
  for (let c = 0; c < 2; c++) {
    const first = pos.length / 3;
    for (let j = 0; j <= along; j++) for (let i = 0; i <= round; i++) pos.push(i / round, c, j / along);
    for (let j = 0; j < along; j++) for (let i = 0; i < round; i++) { const a = first + j * (round + 1) + i; index.push(a, a + 1, a + round + 1, a + 1, a + round + 2, a + round + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}
const shape = { cone: null as THREE.BufferGeometry | null };
function coneMesh() {
  const m = new THREE.Mesh(shape.cone ??= coneShape(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { map: { value: spots() }, time: { value: 0 }, much: { value: 0 }, far: { value: 10 }, top: { value: 1 }, wide: { value: 1 } },
    vertexShader: `
      uniform float time; uniform float far; uniform float wide; varying vec2 vQ; varying float vC; varying vec3 vN; varying vec3 vV;
      void main(){
        float a = position.x * 6.28318; float s = position.z; vC = position.y; vQ = vec2(position.x, s);
        float r = mix(0.16 + 1.85 * pow(s, 0.75), 0.07 + 0.55 * s, vC) * wide;
        // It is never quite still.
        vec2 sway = vec2(sin(time * 7.0 - s * 5.0), sin(time * 5.3 - s * 4.0 + 1.0)) * 0.16 * s * s;
        vec3 p = vec3(cos(a) * r + sway.x, sin(a) * r + sway.y, s * far);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * vec3(cos(a), sin(a), -0.15)); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float time; uniform float much; uniform float top; varying vec2 vQ; varying float vC; varying vec3 vN; varying vec3 vV;
      void main(){
        float s = vQ.y;
        if (s > top) discard;
        float soft = pow(abs(dot(normalize(vN), normalize(vV))), mix(1.7, 1.1, vC));
        float big = texture2D(map, vec2(vQ.x * 0.5, s * 0.55 - time * 1.5)).b;
        float fine = texture2D(map, vec2(vQ.x * 2.0, s * 0.8 - time * 2.6)).g;
        float torn = smoothstep(0.18 + 0.4 * s, 0.75, big * 0.7 + fine * 0.3);
        float a = soft * mix(torn, 0.55 + 0.45 * torn, vC) * pow(1.0 - s, mix(1.25, 1.7, vC)) * mix(0.5, 0.95, vC);
        // Water in the air freezes at once, and glitters.
        float ice = step(0.972, texture2D(map, vec2(vQ.x * 5.0 + s, s * 3.0 - time * 1.9)).g) * (1.0 - vC) * soft * (1.0 - s);
        vec3 c = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.96, 0.9), vC);
        gl_FragColor = vec4((c * a + vec3(0.9, 1.0, 1.0) * ice * 1.3) * much, 1.0);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

/** A hole with edges that still glow, looking along +z. */
function makeHole(): THREE.Group {
  const g = new THREE.Group();
  const roll = luck(8);
  put(g, can(0.34, 0.4, 0.05, 9), paint('#1a0f16', { rough: 1 }), { rx: Math.PI / 2, z: 0.03 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + roll() * 0.3;
    put(g, box(0.16 + roll() * 0.14, 0.13, 0.12, 0.03), paint(i % 3 ? '#ff6a2a' : '#ffb04a', { glow: 2.4, rough: 0.9 }), { x: Math.cos(a) * 0.38, y: Math.sin(a) * 0.38, z: 0.06, rz: a + 1.3 + roll() * 0.5 });
    if (i % 2) put(g, box(0.5 + roll() * 0.4, 0.05, 0.04, 0.01), paint('#2a1820', { rough: 1 }), { x: Math.cos(a) * 0.72, y: Math.sin(a) * 0.72, z: 0.02, rz: a + (roll() - 0.5) * 0.7 });
  }
  glue(g);
  return g;
}
/** What Uma makes by the dozen: an orange lid with a cream cross, and eight screws. Its front looks along +z. */
export function makePatch(): THREE.Group {
  const g = new THREE.Group();
  put(g, can(0.68, 0.76, 0.14, 22), paint(COLOURS.orange, { rough: 0.45, glow: 0.22 }), { rx: Math.PI / 2, z: 0.07 });
  put(g, ring(0.68, 0.07, 24), paint(COLOURS.amber, { rough: 0.4, glow: 0.25 }), { z: 0.12 });
  for (const rz of [0.78, -0.78]) put(g, box(0.92, 0.2, 0.07, 0.03), paint(COLOURS.cream, { rough: 0.5, glow: 0.3 }), { z: 0.17, rz });
  for (let i = 0; i < 8; i++) put(g, ball(0.06, 6), paint(COLOURS.dark), { x: Math.cos(i * 0.785 + 0.39) * 0.56, y: Math.sin(i * 0.785 + 0.39) * 0.56, z: 0.15 });
  glue(g);
  return g;
}
/** Planks on two beams, painted by children, with a string of lamps along both sides: one sees from afar where it goes up. */
function makeRamp({ x, y, z, a, long }: Ramp): THREE.Group {
  const g = new THREE.Group();
  const roll = luck(Math.round(x * 7 + z * 3));
  const slope = Math.atan(0.64);
  const lean = new THREE.Group();
  const far = long / Math.cos(slope) + 0.2;
  const many = Math.round(far / 0.42);
  const woods = ['#b0713f', '#9a5d33', '#c48a52', '#a86a3c'];
  for (let i = 0; i < many; i++) {
    const color = i % 6 === 2 ? COLOURS.cream : i % 6 === 5 ? COLOURS.orange : woods[i % 4];
    put(lean, box(RAMP_WIDE - 0.08 + (roll() - 0.5) * 0.24, 0.07, 0.37, 0.025), paint(color, { rough: 0.8 }), { z: (i + 0.5) * (far / many) - 0.05, y: -0.04, x: (roll() - 0.5) * 0.08, ry: (roll() - 0.5) * 0.05 });
  }
  for (const side of [-1, 1]) {
    put(lean, box(0.13, 0.22, far, 0.03), paint(COLOURS.dark, { rough: 0.9 }), { x: side * 0.95, z: far / 2, y: -0.18 });
    for (let q = 0.3; q < far - 0.2; q += 0.72) put(lean, ball(0.085, 7), paint('#ffb84a', { rough: 0.6, glow: 2.2 }), { x: side * (RAMP_WIDE / 2 - 0.02), z: q, y: 0.05 });
    // Two legs under the high end.
    for (const q of [0.9, long * 0.48]) { const high = y - q * 0.64; put(g, box(0.15, 3.2, 0.15, 0.03), paint(COLOURS.dark, { rough: 0.9 }), { x: side * 0.95, z: q, y: high - y - 1.75 }); }
  }
  // A flat board at the upper end, to step off.
  put(g, box(RAMP_WIDE, 0.07, 0.45, 0.025), paint(COLOURS.orange, { rough: 0.8 }), { z: -0.17, y: -0.04 });
  lean.rotation.x = slope;
  g.add(lean);
  glue(g);
  g.position.set(x, y, z);
  g.rotation.y = a;
  return g;
}
const Z = V(0, 0, 1);

/** One hole, its stream, and its patch. */
export class LeakView {
  cone = coneMesh();
  hole = makeHole();
  patch = makePatch();
  d: THREE.Vector3;
  at: THREE.Vector3;
  /** 0 to 1: how strong it blows, and how strong it should */
  now = 0;
  to = 0;
  /** the stream ends here, because somebody sits on it. In metres, or null */
  lid: number | null = null;
  private owed = 0;
  constructor(public l: Leak, private w: World) {
    this.at = V(l.x, l.y, l.z);
    this.d = V(...l.d);
    const look = this.normal();
    const turn = new THREE.Quaternion().setFromUnitVectors(Z, look);
    this.cone.position.copy(this.at);
    this.cone.quaternion.setFromUnitVectors(Z, this.d);
    this.hole.position.copy(this.at).addScaledVector(look, 0.02);
    this.patch.position.copy(this.at).addScaledVector(look, 0.05);
    this.hole.quaternion.copy(turn);
    this.patch.quaternion.copy(turn);
    this.hole.visible = this.patch.visible = this.cone.visible = false;
  }
  /** Where the wall or the roof looks at this place. */
  private normal(): THREE.Vector3 {
    const { l, w } = this;
    if (l.kind === 'wall') return this.d.clone();
    const h = (x: number, z: number) => heightAt(w.openLand, x, z, l.y + 1.2);
    return V(h(l.x - 0.5, l.z) - h(l.x + 0.5, l.z), 1, h(l.x, l.z - 0.5) - h(l.x, l.z + 0.5)).normalize();
  }
  open(now = false) { this.to = 1; if (now) this.now = 1; this.hole.visible = this.cone.visible = true; }
  shut() { this.to = 0; this.now = Math.min(this.now, 0.35); this.hole.visible = false; this.patch.visible = true; this.lid = null; }
  move(dt: number, time: number, seen: number) {
    this.now += clamp(this.to - this.now, -dt * 3, dt * 1.6);
    const u = this.cone.material.uniforms;
    const { l, d, at, w } = this;
    this.cone.visible = this.now > 0.01;
    if (!this.cone.visible) return;
    u.time.value = time;
    u.much.value = this.now * (this.lid === null ? 1 : 1.5) * (0.92 + 0.08 * Math.sin(time * 23));
    u.far.value = l.long * mix(0.4, 1, this.now);
    u.wide.value = l.kind !== 'top' ? 1 : this.lid === null ? 0.85 : 1.25;
    u.top.value = this.lid === null ? 1 : clamp(this.lid / l.long, 0, 1);
    if (!seen) return;
    this.owed += dt * 26 * this.now;
    for (; this.owed > 1; this.owed--) {
      const fast = 9 + Math.random() * 7;
      if (this.lid !== null) {
        // Under somebody's boots it goes out to all sides.
        const a = Math.random() * 6.283;
        w.dust.puff({ at: at.clone().addScaledVector(d, Math.max(0.3, this.lid - 0.1)), speed: V(Math.cos(a) * 5, -0.6, Math.sin(a) * 5), spread: 0.8, size: 0.35, grows: 2, life: 0.9, a: 0.3, color: '#dfeaff', drag: 1.6 });
      } else w.dust.puff({ at: at.clone().addScaledVector(d, 0.4), speed: d.clone().multiplyScalar(fast), spread: 1.3, size: 0.24, grows: 1.7, life: 1.1, a: 0.26, color: '#dfeaff', drag: 0.7 });
    }
  }
  remove() { for (const o of [this.cone, this.hole, this.patch]) o.removeFromParent(); this.cone.material.dispose(); }
}

// ---------- the whole night ----------

export class StonyNight {
  group = new THREE.Group();
  views: LeakView[];
  /** how many stars fall: 0 none, 1 more than one can count */
  much = 0;
  /** how often one of them reaches the ground out there, in a second */
  hits = 0;
  onHit: (at: THREE.Vector3) => void = () => {};
  private streaks = new Streaks();
  private stars: Streak[] = [];
  private bolts: Bolt[] = [];
  private lights = new Lights(24, 2.5);
  private embers: { at: THREE.Vector3; t: number; life: number; size: number; color: string }[] = [];
  private owed = 0;
  private stop: () => void;
  private ramps: Wall[] = [];
  private pools: ReturnType<World['glow']['add']>[] = [];
  private blows: ReturnType<World['glow']['add']>[] = [];

  constructor(private w: World, public leaks: Leak[]) {
    this.views = leaks.map(l => new LeakView(l, w));
    for (const v of this.views) this.group.add(v.cone, v.hole, v.patch);
    this.group.add(this.streaks.mesh, this.lights.mesh);
    w.scene.add(this.group);
    for (const l of leaks) {
      this.blows.push(w.glow.add({ x: l.x + l.d[0] * 3, z: l.z + l.d[2] * 3, r: 7, color: '#bcd4ff', power: 0, always: true }));
      if (!l.ramp) continue;
      const { x, z, a, long } = l.ramp;
      this.pools.push(w.glow.add({ x: x + Math.sin(a) * (long + 0.5), z: z + Math.cos(a) * (long + 0.5), r: 5, color: '#ffb25c', power: 0.6, always: true }));
      this.group.add(makeRamp(l.ramp));
      this.ramps.push(rampWall(l.ramp, w.land.at));
    }
    for (const r of this.ramps) w.solids.add(r);
    this.stop = w.also((dt, time) => this.move(dt, time));
    w.tidy.add(this.remove);
  }
  view(l: Leak) { return this.views[this.leaks.indexOf(l)]; }

  /** One more light that goes out by itself. */
  spark(at: THREE.Vector3, size = 2.4, life = 0.5, color = '#ffd9a0') { this.embers.push({ at: at.clone(), t: 0, life, size, color }); if (this.embers.length > 22) this.embers.shift(); }
  /** A stone comes down here, and something happens when it arrives. */
  fall(to: THREE.Vector3, then: () => void = () => {}, life = 0.85) {
    const side = V(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.5);
    this.bolts.push({ from: to.clone().addScaledVector(FROM.clone().add(side).normalize(), 380), to: to.clone(), t: 0, life, then });
  }
  /** One that only flies by, large and slow. */
  great(way = 0.9) { this.star(2.6, 5.5, way, 1.7); }
  private star(bright: number, wide: number, long: number, life: number) {
    // Mostly where the eye is, and seldom behind it.
    const eye = this.w.stage.camera;
    const look = eye.getWorldDirection(V(0, 0, 0));
    const a = Math.atan2(look.x, look.z) + (Math.random() + Math.random() - 1) * 1.35;
    const up = 0.1 + Math.random() * 0.75;
    const at = V(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up));
    const way = at.clone().addScaledVector(FROM, -at.dot(FROM));
    const off = way.length();
    if (off < 0.12) return;
    this.stars.push({ at, way: way.normalize(), long: long * mix(0.4, 1, off), t: 0, life, bright, wide, color: COLD[Math.floor(Math.random() * COLD.length)] });
  }

  private move(dt: number, time: number) {
    const { w, streaks } = this;
    const eye = w.stage.camera.position;
    this.owed += dt * this.much * 52;
    for (; this.owed > 1; this.owed--) {
      const k = Math.random();
      if (k < 0.03) this.star(2.2, 4, 0.75, 1.3);
      else this.star(0.7 + k, 1.2 + k * 1.4, 0.25 + Math.random() * 0.35, 0.45 + Math.random() * 0.5);
    }
    if (Math.random() < this.hits * dt) {
      const a = Math.random() * 6.283;
      const r = 62 + Math.random() * 95;
      const at = w.ground(Math.sin(a) * r, Math.cos(a) * r);
      this.fall(at, () => this.ground(at));
    }
    streaks.begin();
    const [head, tail] = [V(0, 0, 0), V(0, 0, 0)];
    this.stars = this.stars.filter(s => {
      s.t += dt / s.life;
      if (s.t >= 1) return false;
      const on = (k: number, to: THREE.Vector3) => to.copy(s.at).addScaledVector(s.way, s.long * k).normalize().multiplyScalar(700).add(eye);
      on(s.t, head);
      on(Math.max(0, s.t - 0.5), tail);
      // It flares up just before it is gone.
      streaks.add(head, tail, s.color, s.bright * smooth(0, 0.15, s.t) * (1 - smooth(0.82, 1, s.t)) * (1 + smooth(0.6, 0.85, s.t)), s.wide, true);
      return true;
    });
    this.bolts = this.bolts.filter(b => {
      b.t += dt / b.life;
      const t = Math.min(1, b.t);
      head.lerpVectors(b.from, b.to, t);
      tail.lerpVectors(b.from, b.to, Math.max(0, t - 0.28));
      streaks.add(head, tail, HOT, 2.6 * smooth(0, 0.2, t), 5, false);
      if (b.t < 1) return true;
      b.then();
      return false;
    });
    streaks.done(w);

    this.embers = this.embers.filter(e => (e.t += dt) < e.life);
    for (let i = 0; i < 20; i++) {
      const e = this.embers[i];
      if (e) this.lights.set(i, e.at.x, e.at.y, e.at.z, e.color, 1.8 * (1 - e.t / e.life) ** 1.5, e.size);
      else this.lights.set(i, 0, 0, 0, '#000', 0);
    }
    this.views.forEach((v, i) => {
      v.move(dt, time, 1);
      const k = v.now * (v.to ? 1 : 0);
      this.blows[i].power = k * 0.55;
      this.lights.set(20 + i, v.at.x + v.d.x * 0.3, v.at.y + v.d.y * 0.3, v.at.z + v.d.z * 0.3, '#ffe9c8', k * (1 + 0.1 * Math.sin(time * 31)), 3.4);
    });
    this.lights.show(w.stage);
  }
  /** It has hit the desert: a spurt of sand, and something that glows for a while. */
  private ground(at: THREE.Vector3) {
    const { dust } = this.w;
    dust.puff({ at, n: 9, speed: V(0, 9, 0), spread: 3.4, size: 1, grows: 2.2, life: 1.7, a: 0.5, color: '#a8705e', falls: 3.7, drag: 0.7 });
    dust.puff({ at, n: 6, spread: 7, size: 1.4, grows: 3, life: 1.6, a: 0.28, color: '#8f5f58', drag: 2 });
    this.spark(at.clone().setY(at.y + 0.8), 9, 0.35);
    this.spark(at.clone().setY(at.y + 0.3), 2, 5, '#ff7a3a');
    this.onHit(at);
  }

  remove = () => {
    this.stop();
    this.w.tidy.delete(this.remove);
    for (const r of this.ramps) this.w.solids.delete(r);
    for (const q of [...this.pools, ...this.blows]) this.w.glow.drop(q);
    this.views.forEach(v => v.remove());
    this.lights.remove();
    this.group.removeFromParent();
  };
}
