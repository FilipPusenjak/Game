// Everything that was built by people: painted metal, bare metal, rubber, cloth, glass. All of it is worn, and dust lies on it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { swap, weather } from './air';
import { cloth, metal } from './paints';

let made: { uMetal: { value: THREE.Texture }; uCloth: { value: THREE.Texture } } | undefined;
const paints = () => (made ??= { uMetal: { value: metal() }, uCloth: { value: cloth() } });

export interface Worn {
  color: THREE.ColorRepresentation; rough?: number; metal?: number;
  /** dust on top of things, and how high it has splashed from the ground (metres in the thing's own space) */
  dust?: number; splash?: number;
  /** how large the pattern is in metres, how deep, and whether it is cloth */
  grain?: number; deep?: number; cloth?: boolean;
  /** joints between plates, in metres */
  plates?: [number, number];
  /** worn paint shows what is below */
  chips?: number;
  glow?: THREE.ColorRepresentation; glowing?: number; side?: THREE.Side;
  /** reads the paint of the suits: two lines on the skin with their own colours */
  lines?: [THREE.ColorRepresentation, THREE.ColorRepresentation];
}
const WORN = /* glsl */`
  varying vec3 vOwn; varying vec3 vOwnN; uniform sampler2D uPat; uniform vec4 uWear; uniform vec4 uMore; uniform vec3 uLineA; uniform vec3 uLineB; varying vec2 vLine; vec3 wornN; float wornR;
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  /** x: how near the next joint is (0 to 1), y: a number of its own for every plate */
  vec2 plate(vec2 p, vec2 size) {
    vec2 i = floor(p / size); i.x = floor(p.x / size.x + 0.5 * mod(i.y, 2.0)); vec2 f = vec2(fract(p.x / size.x + 0.5 * mod(i.y, 2.0)), fract(p.y / size.y)) * size;
    vec2 d = min(f, size - f); float w = max(length(fwidth(p)) * 0.7, 0.0001);
    return vec2(1.0 - smoothstep(0.006, 0.006 + w, min(d.x, d.y)) , h21(i + floor(size * 7.0)));
  }
  vec3 worn(vec3 base, vec3 n, vec3 nWorld) {
    vec3 w = pow(abs(vOwnN), vec3(6.0)); w /= w.x + w.y + w.z; float size = uWear.x;
    vec4 x = texture2D(uPat, vOwn.zy / size); vec4 y = texture2D(uPat, vOwn.xz / size); vec4 z = texture2D(uPat, vOwn.xy / size);
    vec4 t = x * w.x + y * w.y + z * w.z;
    vec4 b = texture2D(uPat, (w.x > w.z ? vOwn.zy : vOwn.xy) / size / 5.3 + 0.37);
    vec3 bend = vec3(0.0, x.g - 0.5, x.r - 0.5) * w.x + vec3(y.r - 0.5, 0.0, y.g - 0.5) * w.y + vec3(z.r - 0.5, z.g - 0.5, 0.0) * w.z;
    float fine = exp(-length(vAt - cameraPosition) / (size * 26.0));
    wornN = bend * uWear.y * fine; wornR = 1.0;
    vec3 c = base;
    #ifdef LINES
      float e = max(fwidth(vLine.x), 0.0004); c = mix(c, uLineA, smoothstep(e, -e, vLine.x)); e = max(fwidth(vLine.y), 0.0004); c = mix(c, uLineB, smoothstep(e, -e, vLine.y));
    #endif
    c *= 0.84 + 0.3 * b.a + 0.14 * (t.b - 0.5);
    #ifdef PLATES
      vec2 uv = w.y > 0.6 ? vOwn.xz : w.x > w.z ? vOwn.zy : vOwn.xy; vec2 p = plate(uv, uMore.xy); float show = 1.0 - smoothstep(0.02, 0.09, length(fwidth(uv)) );
      c *= (0.93 + 0.13 * p.y) * (1.0 - 0.62 * p.x * show); wornR += (p.y - 0.5) * 0.25;
    #endif
    float chip = smoothstep(0.71, 0.76, t.a * 0.5 + b.a * 0.5 + (t.b - 0.5) * 0.25) * uMore.z;
    c = mix(c, vec3(0.13, 0.115, 0.105), chip); wornR *= 1.0 - 0.35 * chip;
    // Dust lies on top, in the folds, and up to the knees.
    float up = smoothstep(0.35, 0.95, nWorld.y + (t.b - 0.5) * 0.5); float low = smoothstep(1.0, 0.0, vOwn.y / max(uWear.w, 0.001) + (b.a - 0.5) * 0.9) * step(0.001, uWear.w);
    float d = clamp((up * 0.75 + b.a * 0.34 + (0.5 - t.b) * 0.55) * uWear.z + low * (0.5 + 0.5 * uWear.z) , 0.0, 0.93);
    c = mix(c, vec3(0.34, 0.185, 0.105) * (0.85 + 0.3 * t.b), d * 0.85); wornR = mix(wornR, 1.6, d);
    return c;
  }`;
export function worn(o: Worn): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide });
  if (o.glow) { m.emissive.set(o.glow); m.emissiveIntensity = o.glowing ?? 1; }
  const u = {
    uPat: o.cloth ? paints().uCloth : paints().uMetal, uWear: { value: new THREE.Vector4(o.grain ?? 1.2, o.deep ?? 0.25, o.dust ?? 0.4, o.splash ?? 0) },
    uMore: { value: new THREE.Vector4(o.plates?.[0] ?? 1, o.plates?.[1] ?? 1, o.chips ?? 0, 0) }, uLineA: { value: new THREE.Color(o.lines?.[0]) }, uLineB: { value: new THREE.Color(o.lines?.[1]) },
  };
  if (o.plates) m.defines = { ...m.defines, PLATES: 1 };
  if (o.lines) m.defines = { ...m.defines, LINES: 1 };
  return weather(m, s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = swap(s.vertexShader, 'void main() {', `varying vec3 vOwn; varying vec3 vOwnN; varying vec2 vLine;\n${o.lines ? 'attribute vec2 line;' : ''}\nvoid main() {\n vOwn = position; vOwnN = normal; vLine = ${o.lines ? 'line' : 'vec2(1.0)'};`);
    s.fragmentShader = swap(s.fragmentShader, 'void main() {', `${WORN}\nvoid main() {`);
    s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', 'vec3 wN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); diffuseColor.rgb = worn(diffuseColor.rgb, normalize(vNormal), wN);');
    s.fragmentShader = swap(s.fragmentShader, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * wornR, 0.04, 1.0);');
    s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(wornN, 0.0)).xyz);');
  }, `worn${o.plates ? 1 : 0}${o.lines ? 1 : 0}`);
}

/** Many simple parts of one material become one thing. */
export class Kit {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private at = new THREE.Matrix4();
  /** Parts whose middle is somewhere else are left out. */
  only?: (x: number, y: number, z: number) => boolean;
  add(m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) {
    const sc = typeof s === 'number' ? [s, s, s] : s;
    this.at.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...(sc as [number, number, number])));
    return this.put(m, g, this.at);
  }
  put(m: THREE.Material, g: THREE.BufferGeometry, at: THREE.Matrix4) {
    if (this.only) { g.computeBoundingSphere(); const c = g.boundingSphere!.center.clone().applyMatrix4(at); if (!this.only(c.x, c.y, c.z)) return this; }
    const c = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(at);
    for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal') c.deleteAttribute(k);
    this.parts.set(m, [...(this.parts.get(m) ?? []), c]);
    return this;
  }
  /** A rod between two points. */
  rod(m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, r2 = r, n = 14) {
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return this.put(m, new THREE.CylinderGeometry(r2, r, d.length(), n), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  }
  hose(m: THREE.Material, points: [number, number, number][], r: number, n = 24) { return this.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n, r, 9), new THREE.Matrix4()); }
  build(shadow = true): THREE.Group {
    const g = new THREE.Group();
    for (const [m, list] of this.parts) {
      const x = new THREE.Mesh(mergeGeometries(list), m);
      x.castShadow = shadow; x.receiveShadow = true;
      g.add(x);
    }
    return g;
  }
  geometries() { return [...this.parts].map(([m, l]) => [m, mergeGeometries(l)] as const); }
}
/** A box with broken edges, as everything real has. */
export function slab(x: number, y: number, z: number, r = 0.02): THREE.BufferGeometry {
  const [a, b] = [x / 2 - r, y / 2 - r];
  const s = new THREE.Shape([new THREE.Vector2(-a - r, -b), new THREE.Vector2(-a, -b - r), new THREE.Vector2(a, -b - r), new THREE.Vector2(a + r, -b), new THREE.Vector2(a + r, b), new THREE.Vector2(a, b + r), new THREE.Vector2(-a, b + r), new THREE.Vector2(-a - r, b)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: z - 2 * r, bevelEnabled: true, bevelSize: r * 0.7, bevelThickness: r, bevelSegments: 1, bevelOffset: -r * 0.7 });
  g.translate(0, 0, -z / 2 + r);
  return g;
}
