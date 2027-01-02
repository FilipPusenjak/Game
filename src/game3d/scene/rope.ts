// The rope between the rover and its load, the winch it comes from, and the furrow that the load ploughs.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { clamp } from '../rules/noise';
import { LONG, type Load, type Rope } from '../rules/rope';
import type { World } from '../world';
import { COLOURS, glue, paint, put } from './models';

const BITS = 20;
const ROUND = 7;
const THICK = 0.085;

/** Two strands, twisted. */
function strands(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f2d9b0';
  x.fillRect(0, 0, 64, 64);
  x.lineWidth = 15;
  for (let i = -2; i < 4; i++) {
    x.strokeStyle = i % 2 ? '#e4572e' : '#c99a66';
    x.beginPath();
    x.moveTo(i * 32 - 8, 70);
    x.lineTo(i * 32 + 56, -6);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A drum with rope on it and a small crane arm, at the back of the rover. */
function makeWinch() {
  const g = new THREE.Group();
  const steel = paint(COLOURS.steel, { metal: 0.5, rough: 0.35 });
  const dark = paint(COLOURS.dark);
  for (const x of [-0.5, 0.5]) put(g, new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20), paint(COLOURS.amber), { x, rz: Math.PI / 2 });
  put(g, new THREE.BoxGeometry(1.2, 0.16, 0.34), dark, { y: -0.27, z: 0.14 });
  const arm = put(g, new THREE.TorusGeometry(0.15, 0.05, 8, 18), steel, { y: 0.02, z: -0.38 });
  arm.name = 'eye';
  const drum = new THREE.Group();
  const coil = paint('#d9a877', { rough: 0.9 });
  put(drum, new THREE.CylinderGeometry(0.17, 0.17, 0.92, 16), dark, { rz: Math.PI / 2 });
  for (let i = 0; i < 8; i++) put(drum, new THREE.TorusGeometry(0.19, 0.055, 6, 16), coil, { x: -0.39 + i * 0.111, ry: Math.PI / 2 });
  put(drum, new THREE.BoxGeometry(0.05, 0.5, 0.07), steel, { x: 0.57 });
  g.add(drum);
  glue(drum);
  glue(g, [drum]);
  return { g, drum };
}

export class RopeView {
  private mesh: THREE.Mesh;
  private at: THREE.Vector3[] = Array.from({ length: BITS + 1 }, () => new THREE.Vector3());
  private was: THREE.Vector3[] = Array.from({ length: BITS + 1 }, () => new THREE.Vector3());
  private winch = makeWinch();
  private long = LONG;
  private flying = false;
  /** what hangs on it, and how */
  on: { load: Load; rope: Rope } | null = null;
  /** Needs the rover and the loads to stand where they are to be drawn, so it is asked last. */
  constructor(private w: World) {
    w.also(dt => { if (this.on) this.pull(this.on.load, this.on.rope, dt); else this.let(dt); });
    const n = (BITS + 1) * ROUND;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(n * 2);
    const index: number[] = [];
    for (let i = 0; i <= BITS; i++) for (let k = 0; k < ROUND; k++) {
      uv.set([k / (ROUND - 1), i], (i * ROUND + k) * 2);
      if (i < BITS && k < ROUND - 1) {
        const a = i * ROUND + k;
        index.push(a, a + ROUND, a + 1, a + 1, a + ROUND, a + ROUND + 1);
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: strands(), roughness: 0.9, side: THREE.DoubleSide }));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    w.scene.add(this.mesh);
    this.winch.g.position.set(0, 1.42, -2.78);
    (w.rover.userData.body as THREE.Object3D).add(this.winch.g);
  }
  private eye() { return this.winch.g.localToWorld(new THREE.Vector3(0, 0.02, -0.4)); }

  private pull(load: Load, rope: Rope, dt: number) {
    const { w, at, was } = this;
    w.rover.updateMatrixWorld();
    const a = this.eye();
    const b = w.loads.ring(load);
    const reset = !this.mesh.visible || this.flying || at[0].distanceTo(a) > 4 || at[BITS].distanceTo(b) > 4;
    this.mesh.visible = true;
    this.flying = false;
    if (reset) for (let i = 0; i <= BITS; i++) { at[i].lerpVectors(a, b, i / BITS); at[i].y += Math.sin((i / BITS) * Math.PI) * 0.8; was[i].copy(at[i]); }
    this.winch.drum.rotation.x -= (rope.long - this.long) * 4.5;
    this.long = rope.long;
    // What hangs down is what the rules call slack, so that the picture and the pull never disagree.
    const slack = Math.max(0, rope.long + load.r * 0.8 - rope.out * (LONG + load.r * 0.8));
    this.step(dt, (a.distanceTo(b) * 0.995 + slack) / BITS, a, b);
    const straight = clamp(rope.tight * 0.8) * 0.5;
    for (let i = 1; i < BITS; i++) {
      const y = at[i].y;
      at[i].lerp(new THREE.Vector3().lerpVectors(a, b, i / BITS), straight);
      at[i].y = Math.max(at[i].y, Math.min(y, w.land.at(at[i].x, at[i].z) + THICK));
    }
    this.draw(rope.tight);
  }
  /** The hook has let go: the rope falls down and is wound up. */
  private let(dt: number) {
    if (!this.mesh.visible) return;
    this.flying = true;
    this.long = Math.max(0, this.long - dt * 9);
    this.winch.drum.rotation.x += dt * 30;
    if (this.long < 0.3) { this.mesh.visible = false; return; }
    this.step(dt, this.long / BITS, this.eye(), null);
    this.draw(0);
  }
  /** Gone at once, for a new scene. */
  hide() { this.on = null; this.mesh.visible = false; }

  private step(dt: number, bit: number, a: THREE.Vector3, b: THREE.Vector3 | null) {
    const { at, was } = this;
    const { land, r } = this.w;
    const d = new THREE.Vector3();
    for (let i = 0; i <= BITS; i++) {
      d.subVectors(at[i], was[i]).multiplyScalar(0.985);
      const far = d.length();
      if (far > 0.6) d.multiplyScalar(0.6 / far);
      was[i].copy(at[i]);
      at[i].add(d);
      at[i].y -= 9 * dt * dt;
    }
    const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
    for (let pass = 0; pass < 14; pass++) {
      at[0].copy(a);
      if (b) at[BITS].copy(b);
      for (let i = 0; i < BITS; i++) {
        d.subVectors(at[i + 1], at[i]);
        const l = d.length() || 0.001;
        const k = (l - bit) / l;
        // It may be pushed together, because it is a rope and no chain of sticks.
        if (k < 0 && l > bit * 0.5) continue;
        const first = i === 0;
        const last = i === BITS - 1 && b !== null;
        if (!first) at[i].addScaledVector(d, last ? k : k * 0.5);
        if (!last) at[i + 1].addScaledVector(d, first ? -k : -k * 0.5);
      }
      if (pass % 5 === 4) for (let i = 1; i < BITS; i++) {
        const p = at[i];
        const g = land.at(p.x, p.z) + THICK;
        if (p.y < g) {
          p.y = g;
          // Sand holds it a little.
          p.x += (was[i].x - p.x) * 0.12;
          p.z += (was[i].z - p.z) * 0.12;
        }
        // Round the rover and not through it.
        if (i < 2 || p.y > r.y + 3.2) continue;
        const along = clamp((p.x - r.x) * sx + (p.z - r.z) * sz, -1.2, 1.6);
        const ex = p.x - r.x - sx * along;
        const ez = p.z - r.z - sz * along;
        const out = Math.sqrt(ex * ex + ez * ez);
        if (out < 2.15 && out > 0.01) { p.x += (ex / out) * (2.15 - out); p.z += (ez / out) * (2.15 - out); }
      }
    }
    at[0].copy(a);
    if (b) at[BITS].copy(b);
  }

  private draw(tight: number) {
    const { at } = this;
    const g = this.mesh.geometry;
    const pos = g.attributes.position as THREE.BufferAttribute;
    const nor = g.attributes.normal as THREE.BufferAttribute;
    const way = new THREE.Vector3();
    const side = new THREE.Vector3();
    const up = new THREE.Vector3();
    const p = new THREE.Vector3();
    const time = this.w.time;
    // A tight rope trembles like a string, and gets thinner.
    const shakes = clamp((tight - 0.5) / 3) * 0.085;
    const thick = THICK * (1 - clamp(tight / 8) * 0.25);
    for (let i = 0; i <= BITS; i++) {
      way.subVectors(at[Math.min(BITS, i + 1)], at[Math.max(0, i - 1)]).normalize();
      side.set(-way.z, 0, way.x);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      up.crossVectors(side, way).normalize();
      const u = i / BITS;
      const wave = shakes * (Math.sin(u * Math.PI) * Math.sin(time * 88) + 0.5 * Math.sin(u * Math.PI * 3) * Math.sin(time * 141));
      p.copy(at[i]).addScaledVector(up, wave).addScaledVector(side, wave * 0.6);
      for (let k = 0; k < ROUND; k++) {
        const t = (k / (ROUND - 1)) * Math.PI * 2;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        const n = i * ROUND + k;
        nor.setXYZ(n, side.x * c + up.x * s, side.y * c + up.y * s, side.z * c + up.z * s);
        pos.setXYZ(n, p.x + nor.getX(n) * thick, p.y + nor.getY(n) * thick, p.z + nor.getZ(n) * thick);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}

/** A wide ditch with a small wall of sand on each side, which stays for a long time. */
export class Furrow {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private how: Float32Array;
  private k = 0;
  private last: { x: number; z: number; nx: number; nz: number; deep: number; walked: number } | null = null;
  private u = { light: { value: 1 } };
  constructor(private many = 1500) {
    this.pos = new Float32Array(many * 6 * 3);
    this.how = new Float32Array(many * 6 * 3);
    const index: number[] = [];
    for (let i = 0; i < many; i++) for (const s of [0, 1]) index.push(i * 6 + s, i * 6 + s + 3, i * 6 + s + 1, i * 6 + s + 1, i * 6 + s + 3, i * 6 + s + 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('how', new THREE.BufferAttribute(this.how, 3));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: this.u,
      // It is drawn half a metre closer than it is, or the ground would stick out of it here and there.
      vertexShader: `
        attribute vec3 how; varying vec3 vHow; varying float vD;
        void main(){
          vHow = how;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vD = -p.z;
          p.xyz *= 1.0 - 0.5 / max(3.0, length(p.xyz));
          gl_Position = projectionMatrix * p;
        }`,
      // "how" is: from side to side (-1 to 1), how deep it is, and how far along.
      fragmentShader: `
        varying vec3 vHow; varying float vD; uniform float light;
        void main(){
          float wobble = sin(vHow.z * 1.7) * 0.03 + sin(vHow.z * 4.3 + 1.0) * 0.025;
          float x = vHow.x + wobble;
          float off = abs(x);
          float ditch = smoothstep(0.74, 0.5, off);
          float wall = smoothstep(0.6, 0.78, off) * smoothstep(1.0, 0.84, off);
          // One wall stands in the light, and the other throws a shadow into the ditch.
          float shade = ditch * (0.26 + 0.26 * smoothstep(-0.1, 0.6, x) + 0.07 * sin(x * 26.0 + wobble * 40.0));
          vec3 c = mix(vec3(0.17, 0.045, 0.02), vec3(0.98, 0.62, 0.43) * light, wall / max(0.001, wall + shade));
          float a = (shade + wall * (0.34 + 0.16 * step(x, 0.0))) * vHow.y * smoothstep(260.0, 120.0, vD);
          gl_FragColor = vec4(c, a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  add(x: number, z: number, land: Land, wide: number, deep: number) {
    const l = this.last;
    if (!l) { this.last = { x, z, nx: 0, nz: 0, deep: 0, walked: 0 }; return; }
    const dx = x - l.x;
    const dz = z - l.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.8) return;
    const nx = dz / d;
    const nz = -dx / d;
    const from = l.nx || l.nz ? l : { ...l, nx, nz };
    if (d < 5) {
      const put = (i: number, px: number, pz: number, mx: number, mz: number, how: number, far: number) => {
        for (const s of [-1, 0, 1]) {
          const [qx, qz] = [px + mx * s * wide, pz + mz * s * wide];
          this.pos.set([qx, land.at(qx, qz) + 0.06, qz], (this.k * 6 + i * 3 + s + 1) * 3);
          this.how.set([s, how, far], (this.k * 6 + i * 3 + s + 1) * 3);
        }
      };
      put(0, l.x, l.z, from.nx, from.nz, l.deep, l.walked);
      put(1, x, z, nx, nz, deep, l.walked + d);
      this.k = (this.k + 1) % this.many;
      this.mesh.geometry.attributes.position.needsUpdate = true;
      this.mesh.geometry.attributes.how.needsUpdate = true;
    }
    this.last = { x, z, nx, nz, deep: d < 5 ? deep : 0, walked: l.walked + d };
  }
  lift() { this.last = null; }
  light(x: number) { this.u.light.value = x; }
}
