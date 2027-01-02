// Dust that lies over the land like a sea, with holes that open and shut, and wind that one can see.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { clamp, noise } from '../rules/noise';

let clouds: THREE.DataTexture | null = null;
/** Three kinds of soft lumps that can be laid side by side without a seam. */
function lumps(): THREE.DataTexture {
  if (clouds) return clouds;
  const n = 128;
  const d = new Uint8Array(n * n * 4);
  const wrap = (x: number, z: number, cells: number, seed: number) => {
    const [u, v] = [x / n, z / n];
    const at = (a: number, b: number) => noise(a * cells + 64, b * cells + 64, seed);
    return (at(u, v) * (1 - u) + at(u - 1, v) * u) * (1 - v) + (at(u, v - 1) * (1 - u) + at(u - 1, v - 1) * u) * v;
  };
  const many = (x: number, z: number, cells: number, seed: number) => wrap(x, z, cells, seed) * 0.55 + wrap(x, z, cells * 2, seed + 1) * 0.28 + wrap(x, z, cells * 4, seed + 2) * 0.17;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const k = (z * n + x) * 4;
    [many(x, z, 5, 31), many(x, z, 7, 41), many(x, z, 4, 53)].forEach((v, i) => { d[k + i] = 255 * clamp((v - 0.5) * 1.75 + 0.5); });
    d[k + 3] = 255;
  }
  clouds = new THREE.DataTexture(d, n, n);
  clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping;
  clouds.magFilter = THREE.LinearFilter;
  clouds.minFilter = THREE.LinearMipmapLinearFilter;
  clouds.generateMipmaps = true;
  clouds.needsUpdate = true;
  return clouds;
}

/** How high the ground is around a place, as a small picture that a shader can read. */
export function heightsAround(land: Land, x: number, z: number, wide: number): THREE.DataTexture {
  const n = 96;
  const d = new Uint16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = THREE.DataUtils.toHalfFloat(land.at(x + ((i + 0.5) / n - 0.5) * wide, z + ((j + 0.5) / n - 0.5) * wide));
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const WIDE = 1100;
const LEVELS = [1.6, 4.2, 7.6, 12, 17.5, 24, 32, 41, 51, 62, 74];

export interface VeilNow {
  /** 0 is clear air, 1 is as thick as it gets */
  much: number;
  wind: { x: number; z: number };
  ship: THREE.Vector3;
  burn: number;
  /** so far around the ship the engine has blown the dust away, in metres */
  hole: number;
  /** how much it hides, seen from above: 1 is a sea that one cannot look into */
  deep: number;
  /** how bright the people's lamps are, and how much of the ring burns already */
  lamps: number; lamplit: number;
  town: number;
  sky: THREE.Color; sun: THREE.Vector3; sunColor: THREE.Color;
  light: number;
}

/** A sea of dust in many thin sheets. Seen from above it hides the land, and lamps below it shine through. */
export class Veil {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private drift = new THREE.Vector2();
  private u: Record<string, THREE.IUniform>;
  constructor(land: Land, at: { x: number; z: number }, ring: { r: number; gap: number; open: number }) {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(WIDE, WIDE).rotateX(-Math.PI / 2);
    g.index = plane.index;
    g.attributes.position = plane.attributes.position;
    g.setAttribute('level', new THREE.InstancedBufferAttribute(new Float32Array(LEVELS.flatMap((h, i) => [h, i / (LEVELS.length - 1)])), 2));
    g.instanceCount = LEVELS.length;
    const c = (hex: string) => ({ value: new THREE.Color(hex) });
    this.u = {
      map: { value: lumps() }, heights: { value: heightsAround(land, at.x, at.z, WIDE) }, mid: { value: new THREE.Vector3(at.x, land.at(at.x, at.z), at.z) },
      ring: { value: new THREE.Vector4(ring.r, ring.gap, ring.open, 0) }, much: { value: 1 }, drift: { value: this.drift }, time: { value: 0 },
      deep: { value: 0 }, ship: { value: new THREE.Vector3() }, burn: { value: 0 }, hole: { value: 0 }, lamps: { value: 1 }, lamplit: { value: 1 }, town: { value: 1 },
      sky: c('#fff'), sun: { value: new THREE.Vector3(0, 1, 0) }, sunColor: c('#fff'), light: { value: 1 },
      dark: c('#452832'), lit: c('#b87c68'), lamp: c('#ffae55'), fire: c('#ff9a4a'),
    };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: 'attribute vec2 level; uniform vec3 mid; varying vec3 vW; varying vec2 vL; void main(){ vL = level; vW = position + mid + vec3(0.0, level.x, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
      fragmentShader: `
        varying vec3 vW; varying vec2 vL;
        uniform sampler2D map; uniform sampler2D heights; uniform vec3 mid; uniform vec4 ring; uniform float much; uniform vec2 drift; uniform float time; uniform vec3 ship; uniform float burn; uniform float hole; uniform float deep;
        uniform float lamps; uniform float lamplit; uniform float town; uniform vec3 sky; uniform vec3 sun; uniform vec3 sunColor; uniform float light; uniform vec3 dark; uniform vec3 lit; uniform vec3 lamp; uniform vec3 fire;
        void main(){
          vec3 to = vW - cameraPosition; float far = length(to); vec3 dir = to / far;
          vec2 q = vW.xz - drift * (0.75 + 0.5 * vL.y);
          float big = texture2D(map, q / 310.0 + vL.y * vec2(0.9, 0.55)).r;
          vec2 fq = q / 118.0 + (big - 0.5) * 0.5 + vL.y * vec2(0.3, 1.3);
          float small = texture2D(map, fq).g;
          float d = big * 0.56 + small * 0.44;
          // Wide windows open and shut, the same ones in every sheet, so that now and then one sees down to the ground.
          float open = smoothstep(0.42, 0.72, texture2D(map, (vW.xz - drift * 0.55) / 430.0 + vec2(0.31, 0.12)).b + 0.06 * sin(time * 0.45));
          float a = smoothstep(0.36 + 0.2 * open + 0.1 * vL.y - 0.2 * deep, 0.8 - 0.1 * deep, d) * mix(0.62, 0.34 + 0.2 * deep, open);
          a += (0.05 + 0.1 * deep) * (1.0 - vL.y);
          // Seen from the side a sheet is thicker, and exactly from the side it is nothing at all.
          float slant = max(abs(dir.y), 0.14);
          a = 1.0 - pow(1.0 - min(a, 0.97), 0.62 / slant);
          a *= smoothstep(0.012, 0.11, abs(dir.y)) * smoothstep(5.0, 40.0, far);
          a *= smoothstep(-0.5, 7.0, vW.y - texture2D(heights, (vW.xz - mid.xz) / ${WIDE}.0 + 0.5).r);
          // The engine blows a round hole, with a wall of dust around it.
          float e = length(vW.xz - ship.xz);
          float w = hole * (1.05 - 0.35 * vL.y);
          float edge = e - w + (small - 0.5) * 9.0;
          a *= mix(1.0, smoothstep(-3.0, 8.0, edge), smoothstep(0.0, 6.0, hole));
          a += 0.3 * exp(-edge * edge / 60.0) * smoothstep(4.0, 20.0, hole) * (1.0 - vL.y) * (1.0 - vL.y) * (0.5 + small);
          a = clamp(a, 0.0, 0.96) * much;
          // The sun is low: one side of every lump is lit.
          float slope = small - texture2D(map, fq + normalize(sun.xz) * 0.05).g;
          float swell = big - texture2D(map, (q + normalize(sun.xz) * 26.0) / 310.0 + vL.y * vec2(0.9, 0.55)).r;
          float day = clamp(0.5 + slope * 2.6 + swell * 3.4 * deep + (vL.y - 0.5) * 0.5, 0.0, 1.0);
          vec3 c = mix(dark, mix(lit, sky, 0.45), day) * light;
          float s = max(dot(dir, sun), 0.0);
          c += sunColor * (pow(s, 5.0) * 0.28 + pow(s, 24.0) * 0.4) * (0.35 + day) * (1.0 + deep * day);
          // The lamps of the ring, and the gap in it.
          vec2 v = vW.xz - mid.xz; float rr = length(v) - ring.x; float h = vL.x;
          float wide = 3.6 + h * 0.3;
          float turn = atan(v.y, v.x) - ring.y; float along = mod(turn, 6.28318) / 6.28318; turn = abs(mod(turn + 3.14159, 6.28318) - 3.14159);
          float g = exp(-rr * rr / (wide * wide)) / (1.0 + h * 0.05) * smoothstep(ring.z * 0.55 - h * 0.012, ring.z * 1.25, turn) * lamps * smoothstep(along, along + 0.08, lamplit * 1.08);
          c += lamp * g * 1.15; a = min(0.96, a + g * 0.16 * much);
          c += lamp * exp(-dot(vW.xz, vW.xz) / 5200.0) * 0.36 * town * (0.4 + small);
          // Fire lights the dust from inside.
          vec3 o = vW - ship; float near = dot(o, o);
          c += fire * burn * 620.0 / (near + 260.0);
          c = mix(c, sky, smoothstep(mix(150.0, 260.0, deep), mix(520.0, 760.0, deep), far) * 0.9);
          a *= 1.0 - smoothstep(${(WIDE * 0.35).toFixed(1)}, ${(WIDE * 0.49).toFixed(1)}, length(v));
          if (a < 0.004) discard;
          gl_FragColor = vec4(c, a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  move(dt: number, time: number, now: VeilNow) {
    this.drift.x += now.wind.x * dt;
    this.drift.y += now.wind.z * dt;
    const u = this.u;
    u.time.value = time;
    for (const k of ['much', 'deep', 'burn', 'hole', 'lamps', 'lamplit', 'town', 'light'] as const) u[k].value = now[k];
    u.ship.value.copy(now.ship);
    u.sky.value.copy(now.sky);
    u.sun.value.copy(now.sun);
    u.sunColor.value.copy(now.sunColor);
    this.mesh.visible = now.much > 0.01;
  }
  /** A slow computer gets fewer sheets. */
  fine(finery: number) { this.mesh.geometry.instanceCount = finery > 1 ? LEVELS.length : finery ? 8 : 6; }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    (this.u.heights.value as THREE.Texture).dispose();
  }
}

export interface Blow { /** the middle of the piece of air, and half of its size */ at: THREE.Vector3; half: THREE.Vector3; /** towards where, in metres a second */ wind: THREE.Vector3; much: number }
/** Sand that flies past in thin threads. One sees the wind a second before one feels it. */
export class Threads {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private gone = new THREE.Vector3();
  private u: Record<string, THREE.IUniform>;
  constructor(land: Land, at: { x: number; z: number }, many = 260, color = '#ffe0c2', /** how thick a thread is */ thick = 1) {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1, 8, 1);
    g.index = plane.index;
    g.attributes.position = plane.attributes.position;
    g.attributes.uv = plane.attributes.uv;
    const where = new Float32Array(many * 4);
    for (let i = 0; i < many; i++) where.set([(i * 0.754877) % 1, (i * 0.569840) % 1, (i * 0.362035) % 1, (i * 0.618034) % 1], i * 4);
    g.setAttribute('where', new THREE.InstancedBufferAttribute(where, 4));
    g.instanceCount = many;
    this.u = {
      at: { value: new THREE.Vector3() }, wide: { value: new THREE.Vector3(1, 1, 1) }, gone: { value: this.gone }, way: { value: new THREE.Vector3(1, 0, 0) }, much: { value: 0 }, time: { value: 0 },
      color: { value: new THREE.Color(color) }, thick: { value: thick }, light: { value: 1 }, heights: { value: heightsAround(land, at.x, at.z, WIDE) }, mid: { value: new THREE.Vector2(at.x, at.z) },
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `
        attribute vec4 where; uniform vec3 at; uniform vec3 wide; uniform vec3 gone; uniform vec3 way; uniform float time; uniform sampler2D heights; uniform vec2 mid; uniform float thick; varying vec2 vUv; varying float vA;
        void main(){
          vec3 all = wide * 2.0;
          vec3 p = mod(where.xyz * all + gone * (0.8 + 0.5 * where.w), all) - wide;
          vec3 edge = 1.0 - smoothstep(vec3(0.7), vec3(1.0), abs(p) / wide);
          float low = where.y * where.y;
          float own = where.w * 40.0;
          float along = position.x * (9.0 + 15.0 * where.w) * (0.5 + 0.5 * thick);
          p = at + vec3(p.x, 0.0, p.z) + vec3(way.x, 0.0, way.z) * along;
          // Low over the ground, up and down with it, in waves.
          p.y = texture2D(heights, (p.xz - mid) / ${WIDE}.0 + 0.5).r + 0.5 + low * wide.y * 2.0 + sin(time * 2.0 + own) * 0.8 + sin(along * 0.22 - time * 5.0 + own) * (0.2 + 0.5 * low);
          float far = length(p - cameraPosition);
          p += normalize(cross(way, p - cameraPosition)) * position.y * max(0.2 + 0.3 * where.z, far * 0.0016) * thick;
          vUv = uv; vA = edge.x * edge.z * smoothstep(12.0, 46.0, far) * (1.0 - smoothstep(200.0, 420.0, far)) * (0.4 + 0.6 * where.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying vec2 vUv; varying float vA; uniform float much; uniform vec3 color; uniform float light; void main(){ float a = sin(vUv.x * 3.1416) * (1.0 - abs(vUv.y * 2.0 - 1.0)) * vA * much; if (a < 0.004) discard; gl_FragColor = vec4(color * light, a); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
  }
  move(dt: number, time: number, b: Blow, light: number) {
    const u = this.u;
    const fast = b.wind.length();
    this.gone.addScaledVector(b.wind, dt);
    u.at.value.copy(b.at);
    u.wide.value.copy(b.half);
    if (fast > 0.1) u.way.value.copy(b.wind).divideScalar(fast);
    u.much.value = b.much;
    u.time.value = time;
    u.light.value = light;
    this.mesh.visible = b.much > 0.02;
  }
  remove() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    (this.u.heights.value as THREE.Texture).dispose();
  }
}
