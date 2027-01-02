// Hens: small, round and silly. All of them together are one drawing and one for their shadows.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { luck, smooth } from '../rules/noise';
import { landing, moveHen, newHen, startle, type Hen, type Scare, type Yard } from '../rules/hens';

/** Which part moves: the body, the head, two wings, two legs. */
type Part = 0 | 1 | 2 | 3 | 4 | 5;
/** Feathers in white take the colour of the hen. */
function piece(g: THREE.BufferGeometry, at: [number, number, number], part: Part, color = '', turn: [number, number, number] = [0, 0, 0]) {
  g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const c = new THREE.Color(color || '#ffffff');
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill(part + (color ? 0.5 : 0)), 1));
  return g;
}
const ball = (r: number, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b);
const oval = (x: number, y: number, z: number, a = 8, b = 6) => ball(1, a, b).scale(x, y, z);
function henShape() {
  const list = [
    piece(oval(0.29, 0.27, 0.33, 16, 12), [0, 0.45, -0.02], 0),
    piece(oval(0.2, 0.22, 0.2, 12, 9), [0, 0.52, 0.16], 0),
    // the tail
    piece(oval(0.07, 0.19, 0.11), [0, 0.66, -0.32], 0, '', [-0.55, 0, 0]),
    piece(oval(0.06, 0.16, 0.1), [0.08, 0.61, -0.32], 0, '', [-0.7, 0, -0.35]),
    piece(oval(0.06, 0.16, 0.1), [-0.08, 0.61, -0.32], 0, '', [-0.7, 0, 0.35]),
    // neck and head
    piece(oval(0.125, 0.2, 0.125, 10, 8), [0, 0.72, 0.21], 1),
    piece(oval(0.155, 0.15, 0.155, 12, 9), [0, 0.88, 0.25], 1),
    piece(new THREE.ConeGeometry(0.07, 0.17, 7), [0, 0.855, 0.44], 1, '#ffb52e', [Math.PI / 2, 0, 0]),
    piece(oval(0.045, 0.07, 0.05, 6, 5), [0, 0.765, 0.39], 1, '#e4372e'),
    ...[[0.1, 1.0, 0.33, 0.055], [0.02, 1.035, 0.25, 0.065], [0, 1.01, 0.16, 0.05]].map(([, y, z, r]) => piece(ball(r, 7, 5), [0, y, z], 1, '#e4372e')),
  ];
  for (const s of [1, -1]) {
    // Eyes that look in two directions.
    list.push(piece(ball(0.068, 8, 6), [s * 0.105, 0.92, 0.335], 1, '#ffffff'));
    list.push(piece(ball(0.036, 6, 5), [s * 0.125, 0.92 + s * 0.012, 0.39], 1, '#1c1018'));
    list.push(piece(oval(0.065, 0.15, 0.22, 8, 6), [s * 0.285, 0.48, -0.05], s > 0 ? 2 : 3, '', [0.25, 0, 0]));
    const leg = s > 0 ? 4 : 5;
    list.push(piece(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 5), [s * 0.11, 0.12, 0], leg, '#ff9a2e'));
    for (const a of [-0.5, 0, 0.5]) list.push(piece(new THREE.BoxGeometry(0.035, 0.025, 0.14), [s * 0.11 + Math.sin(a) * 0.06, 0.013, 0.05 + Math.cos(a) * 0.02], leg, '#ff9a2e', [0, a, 0]));
  }
  return mergeGeometries(list);
}

const MOVES = `
  attribute float part; attribute vec4 act;
  void swing(inout vec3 p, inout vec3 n, vec3 at, float a, int axis) {
    float s = sin(a), c = cos(a);
    vec3 q = p - at;
    if (axis == 0) { q = vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z); n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z); }
    else { q = vec3(c * q.x - s * q.y, s * q.x + c * q.y, q.z); n = vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z); }
    p = q + at;
  }
  // act: how far the head is down, how far the wings are up, how the legs swing (in flight both trail behind), how the head nods ahead
  void henMoves(inout vec3 p, inout vec3 n) {
    float k = floor(part + 0.01);
    if (k == 1.0) { swing(p, n, vec3(0.0, 0.62, 0.14), act.x * 1.5, 0); p.z += act.w; }
    // Spread wings are longer than folded ones.
    if (k == 2.0 || k == 3.0) p.y = 0.6 + (p.y - 0.6) * (1.0 + 0.8 * smoothstep(0.3, 1.0, act.y));
    if (k == 2.0) swing(p, n, vec3(0.22, 0.6, -0.05), act.y, 1);
    else if (k == 3.0) swing(p, n, vec3(-0.22, 0.6, -0.05), -act.y, 1);
    if (k < 4.0) swing(p, n, vec3(0.0, 0.3, 0.0), act.x * 0.62, 0);
    else swing(p, n, vec3(0.0, 0.25, 0.0), k == 4.0 || act.z > 0.8 ? act.z : -act.z, 0);
  }`;

const COATS = ['#fffaf2', '#4a3a44', '#f2d3a0', '#fffaf2', '#8a4a2c', '#fffaf2', '#6a5a68', '#e0a23c'];

export class Flock {
  hens: Hen[] = [];
  group = new THREE.Group();
  /** 1 is a small hen */
  size = 1;
  /** called when one is startled, for a sound */
  onFlutter: (h: Hen) => void = () => {};
  private mesh: THREE.InstancedMesh;
  private act: THREE.InstancedBufferAttribute;
  private roll: () => number;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private turns: number[] = [];

  /** "helmets": outside, where there is no air, every one of them wears a glass bowl over her head */
  constructor(public yard: Yard, count: number, seed = 5, helmets = false) {
    this.roll = luck(seed);
    const g = henShape();
    this.act = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('act', this.act);
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const moves = (s: { vertexShader: string }) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${MOVES}`)
        // Beaks, eyes and combs keep their own colour.
        .replace('#include <color_vertex>', 'vColor = vec4(color, 1.0);\n#ifdef USE_INSTANCING_COLOR\nif (fract(part + 0.01) < 0.3) vColor.rgb *= instanceColor.rgb;\n#endif')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 henAt = vec3(position); henMoves(henAt, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = henAt;');
    };
    paint.customProgramCacheKey = () => 'hens';
    paint.onBeforeCompile = moves;
    this.mesh = new THREE.InstancedMesh(g, paint, count);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.mesh);
    if (helmets) {
      const bowl = mergeGeometries([piece(ball(0.27, 14, 10), [0, 0.9, 0.29], 1, '#ffffff'), piece(new THREE.TorusGeometry(0.2, 0.03, 6, 16), [0, 0.72, 0.25], 1, '#ff8a3a', [Math.PI / 2, 0, 0])]);
      bowl.setAttribute('act', this.act);
      const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.3, depthWrite: false });
      glass.customProgramCacheKey = () => 'hen helmets';
      glass.onBeforeCompile = moves;
      const all = new THREE.InstancedMesh(bowl, glass, count);
      all.instanceMatrix = this.mesh.instanceMatrix;
      all.frustumCulled = false;
      all.renderOrder = 3;
      this.group.add(all);
    }
    for (let i = 0; i < count; i++) {
      const [a, r] = [this.roll() * 6.283, Math.sqrt(this.roll()) * yard.r * 0.8];
      const h = newHen(yard.x + Math.cos(a) * r, yard.z + Math.sin(a) * r, yard, this.roll);
      this.hens.push(h);
      this.turns.push(h.turn);
      this.mesh.setColorAt(i, new THREE.Color(COATS[i % COATS.length]));
    }
  }

  /** Who scares them: the same for all, or somebody else for every one of them. */
  move(dt: number, time: number, scares: Scare[] | ((h: Hen, i: number) => Scare[]) = []) {
    this.hens.forEach((h, i) => {
      const was = h.what;
      moveHen(h, dt, this.yard, typeof scares === 'function' ? scares(h, i) : scares, this.roll);
      if (h.what === 'flies' && was !== 'flies') this.onFlutter(h);
      const d = Math.atan2(Math.sin(h.turn - this.turns[i]), Math.cos(h.turn - this.turns[i]));
      this.turns[i] += d * Math.min(1, dt * 9);
      this.draw(h, i, time + i * 1.7);
    });
    this.act.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true;
  }
  private draw(h: Hen, i: number, t: number) {
    const flies = h.what === 'flies' || h.what === 'held';
    const fast = 3.2 + h.alarm * 4;
    const peck = h.what === 'pecks' ? smooth(-0.35, 0.5, Math.sin(t * 7.5)) * smooth(0, 0.25, h.left) : 0;
    const step = h.what === 'walks' ? t * fast * 2.4 : 0;
    // Wings beat fast on the way up and slowly on the way down.
    const wings = flies ? 1.5 + Math.sin(t * (h.vy > 0 || h.what === 'held' ? 34 : 19)) * 0.95 : h.alarm > 0.5 ? 0.35 + Math.sin(t * 20) * 0.25 : 0.03;
    this.act.setXYZW(i, peck, wings, flies ? 1.15 + Math.sin(t * 11) * 0.25 : Math.sin(step) * 0.65, h.what === 'walks' ? Math.sin(step * 2) * 0.05 + h.alarm * 0.05 : 0);
    const roll = flies ? Math.sin(t * 9) * 0.16 : h.what === 'walks' ? Math.sin(step) * 0.1 : 0;
    this.e.set(flies ? -0.18 - h.vy * 0.06 : h.alarm * 0.12 * (h.what === 'walks' ? 1 : 0), this.turns[i], roll, 'YXZ');
    const up = h.y + (h.what === 'walks' ? Math.abs(Math.sin(step)) * 0.03 : 0);
    const fat = 1 + Math.sin(t * 2.3) * 0.012;
    this.m.compose(new THREE.Vector3(h.x, up, h.z), this.q.setFromEuler(this.e), new THREE.Vector3(fat, 2 - fat, fat).multiplyScalar(0.92 * this.size));
    this.mesh.setMatrixAt(i, this.m);
  }

  // ---------- for whoever wants to catch them ----------

  /** The nearest hen within reach of a hand at this height, or -1. */
  nearest(x: number, y: number, z: number, reach = 1.1): number {
    let [best, far] = [-1, reach];
    this.hens.forEach((h, i) => { const d = Math.hypot(h.x - x, h.y + 0.5 - y, h.z - z); if (h.what !== 'held' && d < far) { best = i; far = d; } });
    return best;
  }
  /** Held in somebody's arms. Move it with place(). */
  take(i: number) { this.hens[i].what = 'held'; this.hens[i].alarm = 0.6; }
  place(i: number, x: number, y: number, z: number, turn: number) { Object.assign(this.hens[i], { x, y, z, turn }); }
  /** Down on the ground again. */
  free(i: number) { const h = this.hens[i]; Object.assign(h, { what: 'flies', vx: 0, vy: 0.5, vz: 0, left: 1 }); }
  /** Something loud happens here. */
  scare(x: number, z: number, r: number, much = 0.7) { for (const h of this.hens) if (Math.hypot(h.x - x, h.z - z) < r) startle(h, x, z, much, this.yard, this.roll); }
  landing(i: number) { const h = this.hens[i]; return landing(h, this.yard.at(h.x, h.z)); }
}
