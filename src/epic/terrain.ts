// The ground as one sees it: fine squares around the camera and ever larger ones farther away, with sand, broken rock and hard layers painted on.
import * as THREE from 'three';
import { swap, weather } from './air';
import { clamp, dice, noise3, smooth } from './noise';
import { rock, sand } from './paints';
import type { Relief } from './relief';

const N = 160;
const FIRST = 0.22;
const LEVELS = 12;

const PAINT = /* glsl */`
  uniform sampler2D uSand; uniform sampler2D uRock;
  vec3 gN; float gRough; float gHole;
  float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float soft5(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += soft2(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
  mat2 turn2(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
  // A pattern that is laid from above and from both sides, and mixed by the slope.
  vec4 three(sampler2D t, vec3 p, vec3 w, float size, out vec3 bend) {
    vec4 x = texture2D(t, p.zy / size); vec4 y = texture2D(t, p.xz / size); vec4 z = texture2D(t, p.xy / size);
    bend = vec3(0.0, x.g - 0.5, x.r - 0.5) * w.x + vec3(y.r - 0.5, 0.0, y.g - 0.5) * w.y + vec3(z.r - 0.5, z.g - 0.5, 0.0) * w.z;
    return x * w.x + y * w.y + z * w.z;
  }
  vec3 landColour(vec3 p, vec3 n, float far) {
    vec4 land = landAt(p);
    vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
    float patchy = soft5(p.xz / 47.0); float wide = soft5(p.xz / 900.0 + 3.0); float fine = soft5(p.xz / 3.1);
    // How much of it is bare rock: steep places, and here and there a slab in the plain.
    float steep = 1.0 - n.y;
    float bare = smoothstep(0.1, 0.27, steep + (patchy - 0.5) * 0.16 + (fine - 0.5) * 0.05 - land.b * 0.05);
    vec3 b1, b2, b3, b4;
    // Sand, near and a little farther, turned so that nobody sees it repeat.
    vec2 q = p.xz; vec2 q2 = turn2(0.7) * p.xz;
    vec4 s1 = texture2D(uSand, q / 2.6); vec4 s2 = texture2D(uSand, q2 / 9.7); vec4 s3 = texture2D(uRock, q2 / 61.0);
    float near = exp(-far / 42.0); float mid = exp(-far / 260.0);
    vec3 sandN = vec3((s1.r - 0.5) * 1.15 * near + (s2.r - 0.5) * 0.7 * mid + (s3.r - 0.5) * 0.18, 0.0, (s1.g - 0.5) * 1.15 * near + (s2.g - 0.5) * 0.7 * mid + (s3.g - 0.5) * 0.18);
    vec3 dust = mix(vec3(0.335, 0.172, 0.092), vec3(0.43, 0.245, 0.138), smoothstep(0.3, 0.75, wide * 0.6 + patchy * 0.5));
    vec3 grit = mix(vec3(0.17, 0.1, 0.07), vec3(0.24, 0.135, 0.085), fine);
    float stony = smoothstep(0.42, 0.66, patchy + (wide - 0.5) * 0.7);
    vec3 loose = mix(dust, grit, stony * 0.62);
    loose *= 0.82 + 0.34 * mix(0.5, s1.b, near) + 0.2 * (s2.b - 0.5) * mid;
    loose = mix(loose, vec3(0.13, 0.088, 0.07) * (0.5 + 1.3 * s1.a), mix(0.45, step(0.02, s1.a), smoothstep(26.0, 7.0, far)) * near * (0.35 + 0.65 * stony));
    // Rock: every layer has its own colour, and runs through the whole land at the same height.
    float h = p.y + (soft5(p.xz / 420.0) - 0.5) * 60.0;
    float band = soft2(vec2(h / 23.0, 1.5)); float band2 = soft2(vec2(h / 6.1, 7.5)); float thin = soft2(vec2(h / 1.3, 3.5));
    vec4 r1 = three(uRock, p, w, 5.3, b1); vec4 r2 = three(uRock, p * vec3(1.0, 1.6, 1.0), w, 37.0, b2); vec4 r3 = three(uRock, p * vec3(1.0, 2.2, 1.0), w, 290.0, b3);
    vec3 stone = mix(vec3(0.17, 0.097, 0.067), vec3(0.33, 0.185, 0.115), band);
    stone = mix(stone, vec3(0.44, 0.285, 0.19), smoothstep(0.62, 0.86, band2) * 0.75 * (0.25 + 0.75 * exp(-far / 2400.0)));
    stone = mix(stone, vec3(0.1, 0.066, 0.054), smoothstep(0.7, 0.95, soft2(vec2(h / 47.0, 5.5))) * 0.7);
    stone *= 0.72 + 0.35 * thin * mid + 0.55 * (r2.b * 0.55 + r3.b * 0.65 - 0.2) + (r1.b - 0.5) * 0.5 * near;
    float gaps = smoothstep(0.35, 0.05, r1.b) * near + smoothstep(0.3, 0.05, r2.b) * 0.7;
    stone *= 1.0 - 0.45 * clamp(gaps, 0.0, 1.0);
    // Dust lies on everything that is not too steep, also on ledges.
    float ledge = smoothstep(0.55, 0.9, n.y + (r2.r - 0.5) * 0.5);
    stone = mix(stone, dust * 0.92, ledge * 0.72);
    vec3 rockN = b1 * 1.5 * near + b2 * 1.9 * (0.4 + 0.6 * mid) + b3 * 1.7;
    gN = normalize(n + mix(sandN, rockN, bare) * vec3(1.0, 1.0, 1.0));
    gRough = 0.96; gHole = mix(1.0 - 0.25 * near * (1.0 - s1.b), 1.0 - 0.5 * clamp(gaps, 0.0, 1.0), bare) * mix(0.42, 1.0, land.g);
    return mix(loose, stone, bare);
  }`;

export function groundMaterial() {
  const u = { uSand: { value: sand() }, uRock: { value: rock() } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  return weather(m, s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = swap(s.fragmentShader, 'void main() {', `${PAINT}\nvoid main() {`);
    s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', 'vec3 flatN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); diffuseColor.rgb = landColour(vAt, flatN, length(vAt - cameraPosition));');
    s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);');
    s.fragmentShader = swap(s.fragmentShader, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= gHole; radiance *= gHole * 0.5;');
  }, 'ground');
}

export class Terrain {
  group = new THREE.Group();
  constructor(private relief: Relief, private material: THREE.Material = groundMaterial()) {}
  /** Builds the ground for somebody who stands here. */
  around(cx: number, cz: number, from = 0, levels = LEVELS) {
    for (const c of this.group.children) (c as THREE.Mesh).geometry.dispose();
    this.group.clear();
    for (let l = from; l < from + levels; l++) this.group.add(this.level(cx, cz, l, l > from));
  }
  private level(cx: number, cz: number, l: number, hole: boolean) {
    const cell = FIRST * 2 ** l;
    const grid = cell * 2;
    const [ox, oz] = [Math.round(cx / grid) * grid, Math.round(cz / grid) * grid];
    const h = N / 2;
    const pos = new Float32Array((N + 1) ** 2 * 3);
    const nor = new Float32Array((N + 1) ** 2 * 3);
    const M = N + 3;
    const y = new Float32Array(M * M);
    const coarse = (i: number, j: number) => { const k = i; const q = j; return this.relief.height(ox + k * cell, oz + q * cell, cell * 2); };
    // The hole in the middle belongs to the finer squares. Its rim is known exactly, because centres are rounded.
    const [ix, iz] = [Math.round(cx / (grid / 2)) * (grid / 2), Math.round(cz / (grid / 2)) * (grid / 2)];
    const inside = (i: number, j: number, m = 0) => hole && Math.abs(ox + i * cell - ix) < (h * cell) / 2 - m && Math.abs(oz + j * cell - iz) < (h * cell) / 2 - m;
    for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) {
      const [i, j] = [a - 1 - h, b - 1 - h];
      if (inside(i, j, cell * 3)) continue;
      const rim = Math.abs(i) >= h || Math.abs(j) >= h;
      let v: number;
      if (rim && Math.abs(i) <= h && Math.abs(j) <= h) {
        // The edge follows the next larger squares, or one would look through a crack.
        const odd = Math.abs(i) === h ? j & 1 : i & 1;
        v = odd ? (Math.abs(i) === h ? (coarse(i, j - 1) + coarse(i, j + 1)) / 2 : (coarse(i - 1, j) + coarse(i + 1, j)) / 2) : coarse(i, j);
      } else v = this.relief.height(ox + i * cell, oz + j * cell, cell);
      y[b * M + a] = v;
    }
    const index: number[] = [];
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
      const k = b * (N + 1) + a;
      const q = (b + 1) * M + a + 1;
      pos[k * 3] = ox + (a - h) * cell;
      pos[k * 3 + 1] = y[q];
      pos[k * 3 + 2] = oz + (b - h) * cell;
      const [dx, dz] = [(y[q + 1] - y[q - 1]) / (2 * cell), (y[q + M] - y[q - M]) / (2 * cell)];
      const s = Math.hypot(dx, 1, dz);
      nor[k * 3] = -dx / s; nor[k * 3 + 1] = 1 / s; nor[k * 3 + 2] = -dz / s;
      if (a < N && b < N && !(inside(a - h + 0.5, b - h + 0.5))) index.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
    }
    // A hem that hangs down at the edge closes the finest cracks.
    const edge: number[] = [];
    for (let a = 0; a < N; a++) edge.push(a);
    for (let b = 0; b < N; b++) edge.push(b * (N + 1) + N);
    for (let a = N; a > 0; a--) edge.push(N * (N + 1) + a);
    for (let b = N; b > 0; b--) edge.push(b * (N + 1));
    const all = (N + 1) ** 2;
    const pos2 = new Float32Array((all + edge.length) * 3);
    const nor2 = new Float32Array((all + edge.length) * 3);
    pos2.set(pos); nor2.set(nor);
    edge.forEach((k, t) => {
      for (let c = 0; c < 3; c++) { pos2[(all + t) * 3 + c] = pos[k * 3 + c] - (c === 1 ? cell * 0.7 : 0); nor2[(all + t) * 3 + c] = nor[k * 3 + c]; }
      const n = (t + 1) % edge.length;
      index.push(k, edge[n], all + t, edge[n], all + n, all + t, k, all + t, edge[n], edge[n], all + t, all + n);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor2, 3));
    g.setIndex(index);
    const m = new THREE.Mesh(g, this.material);
    m.receiveShadow = true;
    m.castShadow = cell < 8;
    m.frustumCulled = false;
    return m;
  }
}

/** A broken stone: a ball that somebody cut flat from many sides. */
export function stone(seed: number, detail = 4): THREE.BufferGeometry {
  const r = dice(seed);
  const g = new THREE.IcosahedronGeometry(1, detail) as THREE.BufferGeometry;
  const cuts = Array.from({ length: 9 + Math.floor(r() * 7) }, () => { const z = r() * 2 - 1; const a = r() * 6.28; const s = Math.sqrt(1 - z * z); return [Math.cos(a) * s, z, Math.sin(a) * s, 0.42 + r() * 0.42] as const; });
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  const size = new THREE.Vector3(1, 0.55 + r() * 0.35, 0.7 + r() * 0.3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let d = 1;
    for (const [x, y, z, far] of cuts) { const c = v.x * x + v.y * y + v.z * z; if (c > 0.01) d = Math.min(d, far / c); }
    d *= 1 + noise3(v.x * 2.6 + seed, v.y * 2.6, v.z * 2.6) * 0.07 + noise3(v.x * 8 + seed, v.y * 8, v.z * 8) * 0.025;
    v.multiplyScalar(d).multiply(size);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  // Flat sides, but soft corners between them.
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  const sum = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); const s = sum.get(k) ?? new THREE.Vector3(); s.add(v.fromBufferAttribute(n, i)); sum.set(k, s); }
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i))!; v.fromBufferAttribute(n, i).multiplyScalar(0.25).addScaledVector(v.clone().copy(s).normalize(), 0.75).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

const ROCKY = /* glsl */`
  uniform sampler2D uRock;
  vec3 gN;
  vec3 stoneColour(vec3 p, vec3 n) {
    vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; float size = 1.3;
    vec4 x = texture2D(uRock, p.zy / size); vec4 y = texture2D(uRock, p.xz / size); vec4 z = texture2D(uRock, p.xy / size);
    vec4 r = x * w.x + y * w.y + z * w.z;
    vec4 b = texture2D(uRock, (p.xz + p.y) / 7.0);
    gN = normalize(n + (vec3(0.0, x.g - 0.5, x.r - 0.5) * w.x + vec3(y.r - 0.5, 0.0, y.g - 0.5) * w.y + vec3(z.r - 0.5, z.g - 0.5, 0.0) * w.z) * 1.1);
    vec3 c = mix(vec3(0.105, 0.068, 0.054), vec3(0.235, 0.14, 0.096), b.b) * (0.55 + 0.9 * r.b);
    return mix(c, vec3(0.38, 0.212, 0.12), smoothstep(0.45, 0.95, gN.y + (r.b - 0.5) * 0.6) * 0.62);
  }`;
/** "own" is for stones that roll and fall: their pattern turns with them. */
export function stoneMaterial(own = false) {
  const u = { uRock: { value: rock() } };
  return weather(new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 }), s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = swap(s.fragmentShader, 'void main() {', `${ROCKY}\n${own ? 'varying vec3 vOwnS; varying mat3 vSpin;' : ''}\nvoid main() {`);
    if (own) {
      s.vertexShader = swap(s.vertexShader, 'void main() {', 'varying vec3 vOwnS; varying mat3 vSpin;\nvoid main() {');
      s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n float big = length(instanceMatrix[0].xyz); vOwnS = position * big + big * 31.0; vSpin = mat3(instanceMatrix) / big;');
    }
    s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', `vec3 nW = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); diffuseColor.rgb = ${own ? 'stoneColour(vOwnS, normalize(nW * vSpin))' : 'stoneColour(vAt, nW)'};`);
    s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', `normal = normalize((viewMatrix * vec4(${own ? 'vSpin * gN' : 'gN'}, 0.0)).xyz);`);
  }, own ? 'rolling' : 'stone');
}

/** Stones that lie around: many small ones near by, and a few big ones farther away. "free" says where none may lie. */
export class Stones {
  group = new THREE.Group();
  private shapes = [1, 2, 3, 4, 5].map(i => stone(i * 7, 3));
  private small = [6, 7, 8].map(i => stone(i * 7, 1));
  constructor(private relief: Relief, private material: THREE.Material = stoneMaterial()) {}
  around(cx: number, cz: number, free: (x: number, z: number) => boolean = () => true, much = 1) {
    this.group.clear();
    const sets: { size: [number, number]; reach: number; cell: number; chance: number; fine: boolean }[] = [
      { size: [0.018, 0.075], reach: 15, cell: 0.34, chance: 0.55, fine: false },
      { size: [0.06, 0.34], reach: 70, cell: 2.1, chance: 0.5, fine: true },
      { size: [0.3, 1.5], reach: 420, cell: 15, chance: 0.42, fine: true },
      { size: [1.5, 7], reach: 2600, cell: 120, chance: 0.4, fine: true },
    ];
    const at = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    sets.forEach((s, k) => {
      const shapes = s.fine ? this.shapes : this.small;
      const lists: THREE.Matrix4[][] = shapes.map(() => []);
      const n = Math.ceil(s.reach / s.cell);
      const [gx, gz] = [Math.floor(cx / s.cell), Math.floor(cz / s.cell)];
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const r = dice(((gx + i) * 73856093) ^ ((gz + j) * 19349663) ^ (k * 83492791));
        r();
        const [x, z] = [(gx + i + r()) * s.cell, (gz + j + r()) * s.cell];
        const far = Math.hypot(x - cx, z - cz);
        if (far > s.reach || !free(x, z)) continue;
        // Stones lie in families, and not evenly.
        const crowd = smooth(-0.35, 0.5, noise3(x / (s.cell * 9), z / (s.cell * 9), k * 5));
        if (r() > s.chance * much * (0.25 + 1.3 * crowd)) continue;
        const size = s.size[0] + (s.size[1] - s.size[0]) * r() ** 4;
        const y = this.relief.height(x, z, s.cell > 50 ? 4 : 0.2);
        e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7);
        at.compose(new THREE.Vector3(x, y + size * (0.05 + r() * 0.25), z), q.setFromEuler(e), new THREE.Vector3(size, size * (0.8 + r() * 0.5), size));
        lists[Math.floor(r() * shapes.length)].push(at.clone());
      }
      lists.forEach((list, i) => {
        if (!list.length) return;
        const m = new THREE.InstancedMesh(shapes[i], this.material, list.length);
        list.forEach((x, t) => m.setMatrixAt(t, x));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        this.group.add(m);
      });
    });
  }
}
export { clamp };
