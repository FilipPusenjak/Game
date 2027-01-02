// The ground under somebody who moves. It lies around the camera in layers, each twice as coarse and twice as wide as the one before,
// and every layer melts into the next one at its edge, so that nobody sees where one ends.
import * as THREE from 'three';
import { swap, weather } from './air';
import { Carved, type Carving } from './carve';
import { clamp } from './noise';
import { mist, rock, sand } from './paints';
import type { Relief } from './relief';
import GroundWorker from './ground.worker?worker&inline';

const FIRST = 0.22;
const LAYERS = 13;

const PAINT = /* glsl */`
  uniform sampler2D uSand; uniform sampler2D uRock; uniform sampler2D uMist; uniform float uFine; uniform float uFrost;
  vec3 gN; float gHole;
  mat2 turn2(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
  float band1(float h) { return clamp((texture2D(uMist, vec2(h / 64.0, 0.37)).a - 0.5) * 2.1 + 0.5, 0.0, 1.0); }
  vec4 three(sampler2D t, vec3 p, vec3 dx, vec3 dy, vec3 w, float size, out vec3 bend) {
    p /= size; dx /= size; dy /= size;
    vec4 x = textureGrad(t, p.zy, dx.zy, dy.zy); vec4 y = textureGrad(t, p.xz, dx.xz, dy.xz); vec4 z = textureGrad(t, p.xy, dx.xy, dy.xy);
    bend = vec3(0.0, x.g - 0.5, x.r - 0.5) * w.x + vec3(y.r - 0.5, 0.0, y.g - 0.5) * w.y + vec3(z.r - 0.5, z.g - 0.5, 0.0) * w.z;
    return x * w.x + y * w.y + z * w.z;
  }
  vec3 landColour(vec3 p, vec3 n, float far) {
    vec4 land = landAt(p);
    vec2 q = p.xz; vec2 q2 = turn2(0.7) * p.xz;
    vec4 m1 = texture2D(uMist, q / 376.0); vec4 m2 = texture2D(uMist, q2 / 1130.0); vec4 m3 = texture2D(uMist, q2 / 7200.0 + 0.3);
    float patchy = m1.r * 0.62 + m2.g * 0.38; float wide = m3.r; float fine = texture2D(uMist, q2 / 27.0).b;
    float steep = 1.0 - n.y;
    float bare = smoothstep(0.1, 0.27, steep + (patchy - 0.5) * 0.16 + (fine - 0.5) * 0.05 - land.b * 0.05);
    vec4 s1 = texture2D(uSand, q / 2.6); vec4 s2 = texture2D(uSand, q2 / 9.7); vec4 s3 = texture2D(uRock, q2 / 61.0);
    float near = exp(-far / 42.0); float mid = exp(-far / 260.0);
    vec3 dust = mix(vec3(0.335, 0.172, 0.092), vec3(0.43, 0.245, 0.138), smoothstep(0.3, 0.75, wide * 0.6 + patchy * 0.5));
    vec3 pdx = dFdx(p), pdy = dFdy(p);
    vec3 loose = vec3(0.0), stone = vec3(0.0), sandN = vec3(0.0), rockN = vec3(0.0); float gaps = 0.0;
    if (bare < 0.995) {
      sandN = vec3((s1.r - 0.5) * 1.15 * near + (s2.r - 0.5) * 0.7 * mid + (s3.r - 0.5) * 0.18, 0.0, (s1.g - 0.5) * 1.15 * near + (s2.g - 0.5) * 0.7 * mid + (s3.g - 0.5) * 0.18);
      vec3 grit = mix(vec3(0.17, 0.1, 0.07), vec3(0.24, 0.135, 0.085), fine);
      float stony = smoothstep(0.42, 0.66, patchy + (wide - 0.5) * 0.7);
      loose = mix(dust, grit, stony * 0.62);
      loose *= 0.82 + 0.34 * mix(0.5, s1.b, near) + 0.2 * (s2.b - 0.5) * mid;
      loose = mix(loose, vec3(0.13, 0.088, 0.07) * (0.5 + 1.3 * s1.a), mix(0.45, step(0.02, s1.a), smoothstep(26.0, 7.0, far)) * near * (0.35 + 0.65 * stony));
    }
    if (bare > 0.005) {
      vec3 b1, b2, b3; vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
      float h = p.y + (m2.r - 0.5) * 60.0;
      float band = band1(h / 23.0); float band2 = band1(h / 6.1 + 7.5); float thin = band1(h / 1.3 + 3.5);
      vec3 flat2 = vec3(1.0, 1.6, 1.0), flat3 = vec3(1.0, 2.2, 1.0);
      vec4 r1 = three(uRock, p, pdx, pdy, w, 5.3, b1); vec4 r2 = three(uRock, p * flat2, pdx * flat2, pdy * flat2, w, 37.0, b2); vec4 r3 = three(uRock, p * flat3, pdx * flat3, pdy * flat3, w, 290.0, b3);
      stone = mix(vec3(0.17, 0.097, 0.067), vec3(0.33, 0.185, 0.115), band);
      stone = mix(stone, vec3(0.44, 0.285, 0.19), smoothstep(0.62, 0.86, band2) * 0.75 * (0.25 + 0.75 * exp(-far / 2400.0)));
      stone = mix(stone, vec3(0.1, 0.066, 0.054), smoothstep(0.7, 0.95, band1(h / 47.0 + 5.5)) * 0.7);
      stone *= 0.72 + 0.35 * thin * mid + 0.55 * (r2.b * 0.55 + r3.b * 0.65 - 0.2) + (r1.b - 0.5) * 0.5 * near;
      gaps = smoothstep(0.35, 0.05, r1.b) * near + smoothstep(0.3, 0.05, r2.b) * 0.7;
      stone *= 1.0 - 0.45 * clamp(gaps, 0.0, 1.0);
      float ledge = smoothstep(0.55, 0.9, n.y + (r2.r - 0.5) * 0.5);
      stone = mix(stone, dust * 0.92, ledge * 0.72);
      rockN = b1 * 1.5 * near + b2 * 1.9 * (0.4 + 0.6 * mid) + b3 * 1.7;
    }
    gN = normalize(n + mix(sandN, rockN, bare));
    gHole = mix(1.0 - 0.25 * near * (1.0 - s1.b), 1.0 - 0.5 * clamp(gaps, 0.0, 1.0), bare) * mix(0.42, 1.0, land.g);
    vec3 all = mix(loose, stone, bare);
    if (uFrost > 0.0) {
      // Where the sun has not been yet, frost lies on everything that is flat enough.
      float cold = uFrost * smoothstep(-900.0, -1750.0, p.y) * (1.0 - land.r) * smoothstep(0.5, 0.8, n.y + (fine - 0.5) * 0.2);
      float lies = smoothstep(0.47, 0.62, patchy * 0.45 + fine * 0.35 + (s2.b - 0.5) * 0.35 * mid + 0.1 + bare * 0.06);
      all = mix(all, vec3(0.5, 0.52, 0.56) * (0.8 + 0.4 * mix(0.5, s1.b, near)), cold * lies * 0.72);
    }
    return all;
  }`;

const SHAPE = /* glsl */`
  uniform highp sampler2D tOwn; uniform highp sampler2D tNext; uniform vec4 uOwn; uniform vec4 uNext; uniform vec4 uEyeL; varying vec2 vCell;
  vec3 gOwn;
  void shape() {
    ivec2 c = ivec2(position.xz + uOwn.w + 0.5); vec3 own = texelFetch(tOwn, c, 0).xyz;
    vec2 at = uOwn.xy + position.xz * uOwn.z;
    // How much this place already belongs to the next layer
    vec2 e = abs(at - uEyeL.xy) / uOwn.z; vec2 r = abs(position.xz);
    float k = max(smoothstep(uOwn.w * 0.66, uOwn.w - 9.0, max(e.x, e.y)), smoothstep(uOwn.w - 6.0, uOwn.w - 1.0, max(r.x, r.y))); k = max(k, uEyeL.z);
    if (uNext.w > 0.0) {
      vec2 g = (at - uNext.xy) / uNext.z + uNext.w; ivec2 a = ivec2(floor(g + 0.25)), b = ivec2(ceil(g - 0.25)); ivec2 top = ivec2(int(uNext.w) * 2);
      vec3 n = (texelFetch(tNext, clamp(a, ivec2(0), top), 0).xyz + texelFetch(tNext, clamp(b, ivec2(0), top), 0).xyz) * 0.5; own = mix(own, n, k);
    }
    gOwn = own; vCell = at;
  }`;
const HOLE = 'if (uHole.w > 0.5 && all(lessThan(abs(vCell - uHole.xy), vec2(uHole.z)))) discard;';

const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
class Layer {
  cell: number;
  x = NaN; z = NaN;
  ready = false;
  /** it lies around the camera, and not where the camera was before */
  near = false;
  waits = false;
  /** 1 while it is not wanted: then it looks like the next one */
  fade = 1;
  group = new THREE.Group();
  tex: THREE.DataTexture;
  u = { tOwn: { value: null as THREE.Texture | null }, tNext: { value: null as THREE.Texture | null }, uOwn: { value: new THREE.Vector4() }, uNext: { value: new THREE.Vector4() }, uEyeL: { value: new THREE.Vector4() }, uHole: { value: new THREE.Vector4() } };
  middle!: THREE.Mesh;
  /** What throws the shadows of the land: this layer as it is, without the soft way into the next one. So no shadow moves because the camera does. */
  cast?: THREE.Group;
  constructor(public level: number, public n: number, pieces: THREE.BufferGeometry[], paint: Record<string, THREE.IUniform>) {
    this.cell = FIRST * 2 ** level;
    this.tex = new THREE.DataTexture(new Float32Array((n + 1) ** 2 * 4), n + 1, n + 1, THREE.RGBAFormat, THREE.FloatType);
    this.u.tOwn.value = this.tex;
    const m = new THREE.MeshLambertMaterial();
    weather(m, s => {
      Object.assign(s.uniforms, this.u, paint);
      s.vertexShader = swap(s.vertexShader, 'void main() {', `${SHAPE}\nvoid main() {\n shape();`);
      s.vertexShader = swap(s.vertexShader, '#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(gOwn.y, 1.0, gOwn.z));');
      // The slope is meant in metres, but this thing is stretched.
      s.vertexShader = swap(s.vertexShader, '#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(objectNormal, 0.0)).xyz;');
      s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', 'vec3 transformed = vec3(position.x, gOwn.x, position.z);');
      s.fragmentShader = swap(s.fragmentShader, 'void main() {', `uniform vec4 uHole; varying vec2 vCell;\n${PAINT}\nvoid main() {\n ${HOLE}`);
      s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', 'vec3 flatN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); diffuseColor.rgb = landColour(vAt, flatN, length(vAt - cameraPosition));');
      s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);');
      s.fragmentShader = swap(s.fragmentShader, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance *= gHole;');
    }, 'ground2');
    for (const g of pieces) {
      const x = new THREE.Mesh(g, m);
      x.receiveShadow = true;
      x.matrixAutoUpdate = false;
      (x as unknown as { boundingSphere: THREE.Sphere }).boundingSphere = g.boundingSphere!.clone();
      this.group.add(x);
    }
    if (this.cell > 1.5 && this.cell < 4) {
      // A little lower than the ground that one sees, or the ground would throw shadows on itself.
      const low = (this.cell * this.cell * 0.05 + 0.08).toFixed(2);
      const k = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
      k.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u);
        s.vertexShader = swap(s.vertexShader, 'void main() {', 'uniform highp sampler2D tOwn; uniform vec4 uOwn;\nvoid main() {');
        s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', `vec3 transformed = vec3(position.x, texelFetch(tOwn, ivec2(position.xz + uOwn.w + 0.5), 0).x - ${low}, position.z);`);
      };
      k.customProgramCacheKey = () => `ground2cast${low}`;
      this.cast = new THREE.Group();
      for (const g of pieces) {
        const x = new THREE.Mesh(g, UNSEEN);
        x.customDepthMaterial = k;
        x.castShadow = true;
        x.matrixAutoUpdate = false;
        (x as unknown as { boundingSphere: THREE.Sphere }).boundingSphere = g.boundingSphere!.clone();
        this.cast.add(x);
      }
      this.cast.visible = false;
    }
    this.middle = this.group.children[0] as THREE.Mesh;
    this.group.visible = false;
  }
  put(x: number, z: number, out: Float32Array, lo: number, hi: number) {
    (this.tex.image.data as unknown as Float32Array).set(out);
    this.tex.needsUpdate = true;
    [this.x, this.z, this.ready, this.waits] = [x, z, true, false];
    for (const m of [...this.group.children, ...(this.cast?.children ?? [])] as THREE.Mesh[]) {
      m.matrix.makeScale(this.cell, 1, this.cell).setPosition(x, 0, z);
      m.matrixWorldNeedsUpdate = true;
      const b = (m as unknown as { boundingSphere: THREE.Sphere }).boundingSphere;
      const flat = m.geometry.boundingSphere!.radius;
      b.center.y = (lo + hi) / 2;
      b.radius = Math.hypot(flat, (hi - lo) / 2 / Math.max(1, this.cell)) * (this.cell < 1 ? 1 : 1);
    }
  }
}

/** Nine pieces: the middle, which is mostly hidden, and eight around it, so that what is behind the camera is not drawn. */
function pieces(n: number): THREE.BufferGeometry[] {
  const h = n / 2;
  const q = h / 2 - 4;
  const cuts = [-h, -q, q, h];
  const list: [number, number][] = [[1, 1], [0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
  return list.map(([a, b]) => {
    const [x0, x1, z0, z1] = [cuts[a], cuts[a + 1], cuts[b], cuts[b + 1]];
    const [w, d] = [x1 - x0 + 1, z1 - z0 + 1];
    const pos = new Float32Array(w * d * 3);
    const index: number[] = [];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i;
      pos[k * 3] = x0 + i; pos[k * 3 + 2] = z0 + j;
      if (i < w - 1 && j < d - 1) index.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // The true slopes come from the layer. This only says that there are some.
    const up = new Int8Array(w * d * 3); for (let i = 1; i < up.length; i += 3) up[i] = 127;
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3, true));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 0.5);
    return g;
  });
}

export class Ground {
  group = new THREE.Group();
  private layers: Layer[] = [];
  private worker = new GroundWorker();
  private out = 0;
  /** what the helper has finished, until the next picture */
  private done: { level: number; x: number; z: number; out: Float32Array; lo: number; hi: number }[] = [];
  /** more points make a finer ground */
  constructor(private relief: Relief, private n = 160) {
    const paint = { uSand: { value: sand() }, uRock: { value: rock() }, uMist: { value: mist() }, uFine: { value: 1 } };
    const p = pieces(n);
    for (let l = 0; l < LAYERS; l++) { const x = new Layer(l, n, p, paint); this.layers.push(x); this.group.add(x.group); if (x.cast) this.group.add(x.cast); }
    this.worker.postMessage({ map: relief.raw()[0] });
    // Whatever has been levelled or carved already, when the picture gets simpler in the middle of a mission.
    this.worker.postMessage({ pads: relief.pads, carving: relief.carved?.c });
    this.worker.onmessage = e => {
      this.out--;
      this.done.push(e.data);
    };
  }
  close() { this.worker.terminate(); for (const l of this.layers) l.tex.dispose(); }
  /** Somebody has made a place level, or carved something into the land. */
  pads(carving?: Carving) { this.relief.carved = carving && new Carved(carving); this.worker.postMessage({ pads: this.relief.pads, carving }); for (const l of this.layers) l.x = NaN; }
  /** true as soon as there is ground everywhere around the camera */
  get ready() { return this.first >= 0 && this.layers.slice(this.first).every(l => l.ready && l.near); }
  /** The camera has jumped: nothing melts into anything, it is there at once. */
  jump() { this.jumped = true; for (const l of this.layers) l.near = false; }
  private jumped = false;
  private first = -1;
  /** Keeps the ground around the camera. "quick" is its speed in metres a second. */
  move(eye: THREE.Vector3, quick = 0, dt = 0.016) {
    // All at once, or for one picture a layer would lie beside its hole.
    for (const d of this.done.splice(0)) this.layers[d.level].put(d.x, d.z, d.out, d.lo, d.hi);
    const up = Math.max(1, eye.y - this.relief.height(eye.x, eye.z, 30));
    const want = Math.max(up / 130, quick / 42);
    const first = clamp(Math.ceil(Math.log2(want / FIRST) - 0.25), 0, LAYERS - 6);
    this.first = first;
    const h = this.n / 2;
    // The coarse ones first, because the fine ones lie on them.
    for (let l = LAYERS - 1; l >= 0; l--) {
      const x = this.layers[l];
      const wanted = l >= first;
      const keep = wanted || (x.ready && x.fade < 1);
      if (wanted && !x.waits && this.out < 3) {
        const grid = x.cell * 2;
        const far = Math.max(Math.abs(eye.x - x.x), Math.abs(eye.z - x.z));
        if (!(far <= x.cell * 2.5)) { x.waits = true; this.out++; this.worker.postMessage({ level: l, x: Math.round(eye.x / grid) * grid, z: Math.round(eye.z / grid) * grid, cell: x.cell, n: this.n }); }
      }
      // A layer that has been left behind is of no use.
      const near = Math.max(Math.abs(eye.x - x.x), Math.abs(eye.z - x.z)) < x.cell * h * 0.55;
      x.near = near;
      const on = keep && x.ready && near;
      if (x.cast) x.cast.visible = x.ready && near;
      const next = this.layers[l + 1];
      const carries = !next || next.group.visible;
      x.group.visible = on && carries;
      x.fade = x.group.visible ? clamp(x.fade + (wanted ? -dt : dt) * 1.6, l === LAYERS - 1 ? 0 : 0, 1) : 1;
      if (!next || (this.jumped && wanted)) x.fade = 0;
      x.u.uOwn.value.set(x.x, x.z, x.cell, h);
      x.u.uEyeL.value.set(eye.x, eye.z, x.fade, 0);
      if (next) { x.u.tNext.value = next.tex; x.u.uNext.value.set(next.x, next.z, next.cell, h); } else { x.u.tNext.value = x.tex; x.u.uNext.value.w = 0; }
    }
    if (this.jumped && this.ready) this.jumped = false;
    for (let l = 0; l < LAYERS; l++) {
      const [x, below] = [this.layers[l], this.layers[l - 1]];
      const hole = below?.group.visible ?? false;
      if (hole) x.u.uHole.value.set(below.x, below.z, below.cell * (h - 0.9), 1); else x.u.uHole.value.w = 0;
      const q = (h / 2 - 4) * x.cell;
      x.middle.visible = !(hole && Math.abs(below.x - x.x) + q <= below.cell * (h - 1) && Math.abs(below.z - x.z) + q <= below.cell * (h - 1));
    }
  }
}
