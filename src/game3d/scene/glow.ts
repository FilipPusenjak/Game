// Light that lies on the ground: under windows, doors, lamp posts, and under lamps that somebody carries.
// Light of things that stand still is painted on one large sheet that lies over the town. Lamps that move are soft round spots.
// Both are one drawing each, however many lamps there are.
import * as THREE from 'three';
import { HALF, STEP, type Land } from '../rules/land';
import { clamp, mix } from '../rules/noise';
import { Heap, poolsOn, State, type Bit, type Pile } from './clay';
import { ball, box, can, cone } from './shapes';

/** One patch of light. Everything in it may be changed at any time. */
export interface Pool {
  x: number; z: number;
  /** how far it reaches, in metres */
  r: number;
  color: string;
  /** 0 is off, 1 is a good lamp, 3 is the lamp of a ship */
  power: number;
  /** longer than wide, in the direction of "turn" */
  long?: number; turn?: number;
  /** it stands still in the town, and may be painted on the sheet */
  still?: boolean;
  /** how high above the ground it lies, if it does not lie on the land */
  y?: number;
  /** it burns also by day. Otherwise it fades with the sun */
  always?: boolean;
}

const MANY = 160;
/** The sheet: how far it reaches from the middle of the town, and how many dots it has along one side. */
const REACH = Math.floor(78 / STEP) * STEP;
const DOTS = 320;
const MOST = 9;
// Light makes what lies there brighter, each colour by itself. So sand keeps its ripples, and shadows stay.
const BRIGHTER = {
  transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const;
/** Sand is red and the night is blue. So that a lamp looks like its colour there, warm light gives less blue, and cold light more. */
function shineOf(color: string, to: THREE.Color) {
  to.set(color);
  const cold = clamp((to.b - to.r) * 1.5, 0, 1);
  return to.setRGB(to.r * mix(0.88, 0.5, cold), to.g * mix(1, 0.85, cold), to.b * mix(0.33, 0.95, cold));
}
const FAR = 'exp(-vFar * vFar * 0.0000018)';

/** All patches of light. world.glow.add({...}) gives one back, glow.drop(pool) takes it away again. */
export class Glow {
  group = new THREE.Group();
  private spots: THREE.InstancedMesh;
  private sheet: THREE.Mesh;
  private all = new Set<Pool>();
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 3), 3);
  private sum = new Float32Array(DOTS * DOTS * 3);
  private dots = new Uint8Array(DOTS * DOTS * 4);
  private picture = new THREE.DataTexture(this.dots, DOTS, DOTS);
  private painted = '';
  private wait = 0;
  constructor(private land: Land) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    g.setAttribute('tint', this.tint);
    this.spots = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      ...BRIGHTER,
      vertexShader: `attribute vec3 tint; varying vec3 vTint; varying vec2 vAt; varying float vFar;
        void main(){ vTint = tint; vAt = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec3 vTint; varying vec2 vAt; varying float vFar;
        void main(){ float q = max(0.0, 1.0 - dot(vAt, vAt)); gl_FragColor = vec4(vTint * 8.0 * (q * q * 0.5 + q * q * q * 0.5) * ${FAR}, 1.0); }`,
    }), MANY);
    this.spots.frustumCulled = false;
    this.spots.renderOrder = 1;
    this.spots.count = 0;
    // The sheet has the same corners as the ground below it.
    const n = (REACH * 2) / STEP + 1;
    const from = Math.round((HALF - REACH) / STEP) * STEP - HALF;
    const pos = new Float32Array(n * n * 3);
    const index: number[] = [];
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
      const [x, z] = [from + i * STEP, from + j * STEP];
      pos.set([x, land.at(x, z) + 0.02, z], k);
      const a = j * n + i;
      if (i < n - 1 && j < n - 1) index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    s.setIndex(index);
    this.picture.magFilter = this.picture.minFilter = THREE.LinearFilter;
    this.sheet = new THREE.Mesh(s, new THREE.ShaderMaterial({
      ...BRIGHTER, uniforms: { light: { value: this.picture } },
      vertexShader: `varying vec2 vAt; varying float vFar; void main(){ vAt = position.xz / ${(REACH * 2).toFixed(1)} + 0.5; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vAt; varying float vFar; uniform sampler2D light;
        void main(){ vec3 c = texture2D(light, vAt).rgb; c *= c * ${MOST.toFixed(1)}; if (c.r + c.g + c.b < 0.002) discard; gl_FragColor = vec4(c * 8.0 * ${FAR}, 1.0); }`,
    }));
    poolsOn(this.picture, REACH);
    this.sheet.renderOrder = 1;
    this.sheet.visible = false;
    this.group.add(this.sheet, this.spots);
  }
  add(p: Pool): Pool { this.all.add(p); return p; }
  drop(p: Pool) { this.all.delete(p); }
  private power(p: Pool, night: number) { return p.power * (p.always ? 0.05 + 0.95 * night : night * night); }
  /** "night" is how dark it is, 0 to 1. */
  move(dt: number, night: number) {
    let k = 0;
    let now = '';
    for (const p of this.all) {
      const power = this.power(p, night);
      if (p.still) { now += `${Math.round(power * 60)},`; continue; }
      if (power < 0.02 || k >= MANY) continue;
      const y = p.y ?? this.land.at(p.x, p.z);
      if (p.y === undefined) { const u = this.land.up(p.x, p.z); N.set(u[0], u[1], u[2]); } else N.copy(UP);
      Q.setFromUnitVectors(UP, N).multiply(T.setFromAxisAngle(UP, p.turn ?? 0));
      M.compose(P.set(p.x, y + 0.06 + p.r * 0.012, p.z), Q, S.set(p.r, 1, p.r * (p.long ?? 1)));
      this.spots.setMatrixAt(k, M);
      shineOf(p.color, C);
      this.tint.setXYZ(k++, C.r * power, C.g * power, C.b * power);
    }
    this.spots.count = k;
    this.spots.visible = k > 0;
    this.spots.instanceMatrix.needsUpdate = this.tint.needsUpdate = true;
    // The sheet is painted again only when a light has changed, and not more than ten times a second.
    this.wait -= dt;
    if (now === this.painted || this.wait > 0) return;
    this.painted = now;
    this.wait = 0.1;
    this.paint(night);
  }
  private paint(night: number) {
    const { sum, dots } = this;
    sum.fill(0);
    const dot = (REACH * 2) / DOTS;
    let some = false;
    for (const p of this.all) {
      if (!p.still) continue;
      const power = this.power(p, night);
      if (power < 0.01) continue;
      some = true;
      shineOf(p.color, C);
      const long = p.r * (p.long ?? 1);
      const wide = Math.max(p.r, long);
      const [s, c] = [Math.sin(p.turn ?? 0), Math.cos(p.turn ?? 0)];
      const to = (v: number) => Math.min(DOTS - 1, Math.max(0, Math.floor((v + REACH) / dot)));
      for (let j = to(p.z - wide); j <= to(p.z + wide); j++) for (let i = to(p.x - wide); i <= to(p.x + wide); i++) {
        const [dx, dz] = [(i + 0.5) * dot - REACH - p.x, (j + 0.5) * dot - REACH - p.z];
        const a = (dx * c - dz * s) / p.r;
        const b = (dx * s + dz * c) / long;
        const q = 1 - a * a - b * b;
        if (q <= 0) continue;
        const much = q * q * (0.5 + 0.5 * q) * power;
        const k = (j * DOTS + i) * 3;
        sum[k] += C.r * much;
        sum[k + 1] += C.g * much;
        sum[k + 2] += C.b * much;
      }
    }
    for (let k = 0, q = 0; k < sum.length; k += 3, q += 4) for (let i = 0; i < 3; i++) dots[q + i] = sum[k + i] ? Math.min(255, Math.sqrt(sum[k + i] / MOST) * 255) : 0;
    this.picture.needsUpdate = true;
    this.sheet.visible = some;
  }
}
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const N = new THREE.Vector3();
const S = new THREE.Vector3();
const Q = new THREE.Quaternion();
const T = new THREE.Quaternion();
const C = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Lamp posts with a stone that shines in the dark. */
export class Posts {
  private state = new State();
  private shapes = new Map<string, THREE.BufferGeometry>();
  private posts: { x: number; z: number; up: number; bit: Bit; pool: Pool }[] = [];
  constructor(private land: Land, private glow: Glow, private pile: Pile) {}
  /** Puts posts here, and takes away all others. New ones grow out of the ground. */
  set(places: { x: number; z: number }[], color = '#8fe3ff') {
    const stays = this.posts.filter(p => places.some(q => q.x === p.x && q.z === p.z));
    for (const p of this.posts) if (!stays.includes(p)) { p.bit.drop(); this.glow.drop(p.pool); }
    this.posts = stays;
    const shape = this.shapes.get(color) ?? post(color);
    this.shapes.set(color, shape);
    for (const { x, z } of places) {
      if (stays.some(p => p.x === x && p.z === z)) continue;
      const bit = this.pile.add(shape);
      bit.tell(this.state.light, this.state.wish);
      this.posts.push({ x, z, up: 0, bit, pool: this.glow.add({ x, z, r: 5.4, color, power: 0, still: true }) });
    }
  }
  move(dt: number, night: number) {
    const turns = Math.abs(this.state.light[0] - night) > 0.004;
    if (turns) this.state.light[0] = night;
    for (const p of this.posts) {
      if (turns) p.bit.tell(this.state.light, this.state.wish);
      p.up = Math.min(1, p.up + dt * 1.1);
      const s = p.up >= 1 ? 1 : 1 - Math.cos(p.up * 8) * Math.exp(-p.up * 4.6);
      p.bit.put(M.makeScale(1, Math.max(0.01, s), 1).setPosition(p.x, this.land.at(p.x, p.z), p.z));
      p.pool.power = 1.1 * p.up;
    }
  }
}
function post(color: string) {
  const h = new Heap();
  h.put(can(0.3, 0.38, 0.3, 10), '#3a2b38', { y: 0.12 });
  h.put(can(0.07, 0.1, 3, 8), '#3a2b38', { y: 1.6 });
  h.put(can(0.36, 0.2, 0.16, 10), '#e4572e', { y: 3.1 });
  for (let i = 0; i < 4; i++) h.put(box(0.05, 0.78, 0.05, 0.01), '#3a2b38', { x: Math.sin(i * 1.571) * 0.3, z: Math.cos(i * 1.571) * 0.3, y: 3.5 });
  h.put(ball(0.3, 6), color, { y: 3.5, s: [0.8, 1.15, 0.8], of: 'lamp', glow: 2.4 });
  h.put(cone(0.5, 0.36, 10), '#e4572e', { y: 4.05 });
  return h.done();
}
