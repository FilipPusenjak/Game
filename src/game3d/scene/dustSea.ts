// High over the land on the day when the ground breathes again: a sea of dust in the evening sun, and an umbrella to hang on.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { clamp, luck, mix, smooth } from '../rules/noise';
import { COLOURS, paint } from './models';
import { heightsAround } from './veil';

const N = 192;
let heaps: { high: Float32Array; map: THREE.DataTexture } | null = null;
/** Round heaps that lean against each other, large ones in the first channel and small ones in the second. They can be laid side by side without a seam. */
function makeHeaps() {
  if (heaps) return heaps;
  const heap = (cells: number, seed: number) => {
    const roll = luck(seed);
    const all = Array.from({ length: cells * cells }, () => [0.1 + 0.8 * roll(), 0.1 + 0.8 * roll(), 0.72 + 0.5 * roll()]);
    return (x: number, z: number) => {
      const [a, b] = [x * cells, z * cells];
      const [i, j] = [Math.floor(a), Math.floor(b)];
      let h = 0;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
        const c = all[((j + q + cells) % cells) * cells + ((i + p + cells) % cells)];
        const e = ((a - i - p - c[0]) ** 2 + (b - j - q - c[1]) ** 2) / (c[2] * c[2]);
        if (e < 1) h = Math.max(h, Math.sqrt(1 - e) * c[2]);
      }
      return h;
    };
  };
  const [a, b, c, d] = [heap(4, 5), heap(9, 6), heap(5, 7), heap(13, 8)];
  const high = new Float32Array(N * N * 2);
  const half = new Uint16Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, z, k] = [i / N, j / N, j * N + i];
    high[k * 2] = a(x, z) * 0.75 + b(x, z) * 0.28;
    high[k * 2 + 1] = c(x, z) * 0.7 + d(x, z) * 0.32;
    half[k * 4] = THREE.DataUtils.toHalfFloat(high[k * 2]);
    half[k * 4 + 1] = THREE.DataUtils.toHalfFloat(high[k * 2 + 1]);
    half[k * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const map = new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return (heaps = { high, map });
}

const WIDE = 1100;
/** how high the large and the small heaps are, and how far apart */
const [BIG, SMALL, FAR, NEAR] = [21, 4.2, 370, 104];

export class DustSea {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** how high the dust stands on the average */
  level = 24;
  /** a round hole in it, through which one sees the land */
  hole = { x: 0, z: 0, r: 0 };
  /** 0 is clear air */
  much = 1;
  private drift = new THREE.Vector2(0.13, 0.41);
  private u: Record<string, THREE.IUniform>;

  constructor(land: Land, private mid: { x: number; z: number }) {
    const { map } = makeHeaps();
    // Close together in the middle, and far apart where it runs into the sky.
    const many = 190;
    const at = new Float32Array((many + 1) ** 2 * 3);
    const index: number[] = [];
    const far = (q: number) => { const a = Math.abs(q); return Math.sign(q) * (a < 0.84 ? a * 740 : 621.6 + (a - 0.84) * 740 + ((a - 0.84) / 0.16) ** 2 * 2300); };
    for (let j = 0; j <= many; j++) for (let i = 0; i <= many; i++) {
      at.set([mid.x + far((i / many) * 2 - 1), 0, mid.z + far((j / many) * 2 - 1)], (j * (many + 1) + i) * 3);
      if (i < many && j < many) { const k = j * (many + 1) + i; index.push(k, k + many + 1, k + 1, k + 1, k + many + 1, k + many + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setIndex(index);
    this.u = {
      map: { value: map }, heights: { value: heightsAround(land, mid.x, mid.z, WIDE) }, mid: { value: new THREE.Vector2(mid.x, mid.z) }, drift: { value: this.drift }, level: { value: 24 }, much: { value: 1 },
      hole: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sky: { value: new THREE.Color() }, sunColor: { value: new THREE.Color('#ffc27a') },
      shade: { value: new THREE.Color('#5f3058') }, gold: { value: new THREE.Color('#ffc27e') }, me: { value: new THREE.Vector3() },
    };
    const heap = `
      uniform sampler2D map; uniform vec2 drift; uniform vec2 mid; uniform vec3 hole; uniform float level;
      float heap(vec2 p){ return texture2D(map, p / ${FAR}.0 + drift).r * ${BIG.toFixed(1)} + texture2D(map, p / ${NEAR}.0 - drift * 1.7).g * ${SMALL.toFixed(1)}; }
      float rim(vec2 p){ float d = length(p - hole.xy) - hole.z; return hole.z < 1.0 ? 0.0 : exp(-d * d / 420.0); }`;
    const m = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, fog: false, uniforms: this.u,
      vertexShader: `${heap}
        varying vec3 vW;
        void main(){
          vec3 w = position;
          float flatter = 1.0 - smoothstep(560.0, 1100.0, length(w.xz - mid));
          w.y = level + (heap(w.xz) - ${(BIG * 0.62 + SMALL * 0.6).toFixed(1)}) * flatter + rim(w.xz) * 5.0;
          vW = w;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `${heap}
        varying vec3 vW; uniform sampler2D heights; uniform vec3 sun; uniform vec3 sky; uniform vec3 sunColor; uniform vec3 shade; uniform vec3 gold; uniform float much; uniform vec3 me;
        void main(){
          vec3 to = vW - cameraPosition; float far = length(to); vec3 dir = to / far;
          vec2 p = vW.xz;
          float a = much * smoothstep(1.5, 9.0, far);
          float d = length(p - hole.xy);
          float fray = heap(p * 2.3) * 0.9;
          if (hole.z > 1.0) a *= smoothstep(-16.0, 14.0, d - hole.z + fray - 9.0);
          float out2 = smoothstep(470.0, 540.0, max(abs(p.x - mid.x), abs(p.y - mid.y)));
          float land = texture2D(heights, (p - mid) / ${WIDE}.0 + 0.5).r;
          a *= max(out2, smoothstep(-1.0, 8.0, vW.y - land));
          if (a < 0.01) discard;
          float e = 1.6 + far * 0.012;
          float h = heap(p);
          vec3 n = normalize(vec3(h - heap(p + vec2(e, 0.0)), e * 0.8, h - heap(p + vec2(0.0, e))));
          // The large heaps alone, so that one sees hills and valleys also from high above.
          vec2 q = p / ${FAR}.0 + drift; float w = 0.05;
          float H = texture2D(map, q).r;
          vec3 N = normalize(vec3(H - texture2D(map, q + vec2(w, 0.0)).r, 0.3, H - texture2D(map, q + vec2(0.0, w)).r));
          n = normalize(mix(n, N, 0.35 + 0.4 * smoothstep(60.0, 420.0, far)));
          float fine = texture2D(map, p / 31.0 + drift * 2.0).g;
          // Towards the sun every heap is gold, and its back is violet.
          float lit = smoothstep(-0.08, 0.78, dot(n, sun) + (fine - 0.5) * 0.22);
          float high = smoothstep(${(BIG * 0.22).toFixed(1)}, ${(BIG * 0.92).toFixed(1)}, h);
          vec3 c = mix(shade * (0.75 + 0.35 * fine), gold, lit) * mix(0.55, 1.14, high);
          float s = max(dot(dir, sun), 0.0);
          // Light comes through the thin upper edges of the heaps that stand between the eye and the sun.
          float edge = pow(max(0.0, 1.0 - abs(dot(n, dir))), 2.0);
          c += sunColor * edge * high * (0.12 + 1.1 * pow(s, 4.0));
          c *= mix(0.62, 1.1, smoothstep(0.12, 0.72, H));
          // A road of light towards the sun
          float road = pow(max(0.0, dot(normalize(dir.xz), normalize(sun.xz))), 30.0);
          c += sunColor * road * (0.1 + 0.55 * lit * high) + sunColor * pow(s, 14.0) * 0.25;
          vec3 air = sky + sunColor * (pow(s, 6.0) * 0.16 + pow(s, 40.0) * 0.3);
          c = mix(c, air, 1.0 - exp(-pow(far / 620.0, 1.7)));
          gl_FragColor = vec4(c, a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  /** How high the dust stands at a place. */
  at(x: number, z: number): number {
    const { high } = makeHeaps();
    const read = (u: number, v: number, i: number) => {
      const [a, b] = [(u - Math.floor(u)) * N - 0.5, (v - Math.floor(v)) * N - 0.5];
      const [p, q] = [Math.floor(a), Math.floor(b)];
      const cell = (m: number, n: number) => high[(((n + N) % N) * N + ((m + N) % N)) * 2 + i];
      return mix(mix(cell(p, q), cell(p + 1, q), a - p), mix(cell(p, q + 1), cell(p + 1, q + 1), a - p), b - q);
    };
    const d = this.drift;
    const h = read(x / FAR + d.x, z / FAR + d.y, 0) * BIG + read(x / NEAR - d.x * 1.7, z / NEAR - d.y * 1.7, 1) * SMALL;
    return this.level + (h - BIG * 0.62 - SMALL * 0.6) * (1 - smooth(560, 1100, Math.hypot(x - this.mid.x, z - this.mid.z)));
  }
  move(dt: number, sunDir: THREE.Vector3, horizon: THREE.Color) {
    this.drift.x += dt * 0.0011;
    this.drift.y += dt * 0.0006;
    const u = this.u;
    u.level.value = this.level;
    u.much.value = this.much;
    u.hole.value.set(this.hole.x, this.hole.z, this.hole.r);
    u.sun.value.copy(sunDir);
    u.sky.value.copy(horizon);
    this.mesh.visible = this.much > 0.01;
  }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    (this.u.heights.value as THREE.Texture).dispose();
  }
}

/** Percival's umbrella. Closed it is a stick on somebody's back, and open it carries them. */
export class Umbrella {
  group = new THREE.Group();
  /** 0 closed, 1 open. It may overshoot a little. */
  open = 0;
  private cloth: THREE.Mesh;
  private ribs: THREE.Mesh[] = [];
  private shown = -1;
  static R = 1.55;
  constructor() {
    const gold = paint(COLOURS.amber, { rough: 0.35, metal: 0.3 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(0, y, z); o.castShadow = true; this.group.add(o); return o; };
    add(new THREE.CylinderGeometry(0.035, 0.035, 2.05, 8), gold, 0.95);
    const hook = add(new THREE.TorusGeometry(0.13, 0.04, 8, 14, Math.PI), paint('#53268c', { rough: 0.4 }), -0.08, 0.13);
    hook.rotation.set(0, Math.PI / 2, Math.PI);
    add(new THREE.SphereGeometry(0.07, 10, 8), gold, 2.02);
    const g = new THREE.BufferGeometry();
    const [round, out] = [48, 8];
    const colours: number[] = [];
    const index: number[] = [];
    const c = new THREE.Color();
    for (let j = 0; j <= out; j++) for (let i = 0; i < round; i++) {
      c.set(j === out ? '#f0b53c' : Math.floor(i / 6) % 2 ? '#8a4fd6' : '#6a2fb4');
      colours.push(c.r, c.g, c.b);
      if (j < out) { const [a, b] = [j * round + i, j * round + ((i + 1) % round)]; index.push(a, b, a + round, b, b + round, a + round); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(round * (out + 1) * 3), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    g.setIndex(index);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: '#4a1c8c', emissiveIntensity: 0.12 });
    this.cloth = new THREE.Mesh(g, m);
    this.cloth.castShadow = true;
    this.cloth.frustumCulled = false;
    this.group.add(this.cloth);
    for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), gold); this.ribs.push(r); this.group.add(r); }
    this.show();
  }
  /** Call this after "open" has changed. */
  show() {
    if (Math.abs(this.open - this.shown) < 0.002) return;
    this.shown = this.open;
    const o = this.open;
    const p = this.cloth.geometry.attributes.position;
    const [round, out] = [48, 8];
    const top = 1.95;
    /** a place on the cloth: how far out, 0 to 1, and which way round */
    const at = (t: number, a: number, rib: number): [number, number, number] => {
      const wide = t * 1.18;
      const sag = (1 - rib) * t * t;
      const r = mix(0.07 + 0.07 * Math.sin(t * Math.PI), Umbrella.R * Math.sin(wide) * 1.08 * (1 - sag * 0.07), o);
      const y = top - mix(t * 1.25, Umbrella.R * 0.72 * (1 - Math.cos(wide)) - sag * 0.13 * (1 - t * 0.2), o);
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    };
    for (let j = 0; j <= out; j++) for (let i = 0; i < round; i++) p.setXYZ(j * round + i, ...at(j / out, (i / round) * Math.PI * 2, Math.abs(((i % 6) / 6) * 2 - 1) ** 2));
    p.needsUpdate = true;
    this.cloth.geometry.computeVertexNormals();
    this.ribs.forEach((r, i) => {
      const a = (i / 8) * Math.PI * 2;
      const from = new THREE.Vector3(0, mix(0.75, 1.2, o), 0);
      const to = new THREE.Vector3(...at(0.72, a, 1));
      r.position.copy(from).add(to).multiplyScalar(0.5);
      r.scale.y = from.distanceTo(to);
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    });
  }
  remove() {
    this.group.removeFromParent();
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    (this.cloth.material as THREE.Material).dispose();
  }
}
export const opens = (t: number) => clamp(1 - Math.exp(-t * 9) * Math.cos(t * 17), 0, 1.2);
