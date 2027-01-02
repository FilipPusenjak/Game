// The few shapes that everybody is made of, and the paint that lets one drawing show all people at once, each in their own colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
export type Shape = 'soft' | 'ring' | 'head' | 'hair' | 'torso' | 'limb' | 'arm' | 'boot' | 'helmet' | 'glass';

// ---------- the soft shape: ball, pill, box, can and cone are the same thing, pulled apart in different ways ----------

/** A ball that is cut into eight corners. Pull the corners apart and it becomes a pill or a box. */
function softBase(N: number, M: number): { at: number[]; corner: number[]; index: number[] } {
  const at: number[] = [];
  const corner: number[] = [];
  const index: number[] = [];
  const cols = 4 * (N + 1);
  for (let h = 0; h < 2; h++) for (let j = 0; j <= M; j++) {
    const p = ((h + j / M) * Math.PI) / 2;
    for (let q = 0; q < 4; q++) for (let i = 0; i <= N; i++) {
      const a = ((q + i / N) * Math.PI) / 2;
      at.push(Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a));
      corner.push(q === 0 || q === 3 ? 1 : -1, h ? -1 : 1, q < 2 ? 1 : -1);
    }
  }
  const rows = 2 * (M + 1);
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) {
    const d = (c + 1) % cols;
    const [a, b, e, f] = [r * cols + c, r * cols + d, (r + 1) * cols + c, (r + 1) * cols + d];
    const tip = (c % (N + 1)) !== N;
    if (!(r === 0 && tip)) index.push(a, b, e);
    if (!(r === rows - 2 && tip)) index.push(b, f, e);
  }
  const k = N + 1;
  const low = (rows - 1) * cols;
  index.push(0, 2 * k, k, 0, 3 * k, 2 * k, low, low + k, low + 2 * k, low, low + 2 * k, low + 3 * k);
  return { at, corner, index };
}
function softShape(fine: boolean) {
  const base = fine ? softBase(4, 4) : softBase(2, 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(base.at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(base.at, 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(base.corner, 3));
  g.setIndex(base.index);
  return g;
}
/** The same shape once and for all, to be glued to others. */
function soft(half: V3, round: V3, [N, M]: [number, number]) {
  const base = softBase(N, M);
  const g = new THREE.BufferGeometry();
  const [p, n]: number[][] = [[], []];
  const v = new THREE.Vector3();
  for (let i = 0; i < base.at.length; i += 3) {
    const y = base.corner[i + 1] * half[1] + base.at[i + 1] * round[1];
    p.push(base.corner[i] * half[0] + base.at[i] * round[0], y, base.corner[i + 2] * half[2] + base.at[i + 2] * round[2]);
    v.set(base.at[i] / round[0], base.at[i + 1] / round[1], base.at[i + 2] / round[2]).normalize();
    n.push(v.x, v.y, v.z);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(base.index);
  return g;
}

// ---------- the other shapes ----------

/** "a" and "b" are the two colours that everybody has of their own. Anything else is a fixed colour; with "glow" it shines at night. */
function part(g: THREE.BufferGeometry, dye: 'a' | 'b' | string, { dark = 1, glow = false } = {}) {
  const c = dye.length > 1 ? new THREE.Color(dye) : new THREE.Color(dark, dark, dark);
  const n = g.attributes.position.count;
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  g.setAttribute('dye', new THREE.Float32BufferAttribute(new Array(n).fill(dye === 'a' ? 1 : dye === 'b' ? 2 : glow ? 3 : 0), 1));
  return g;
}
const turned = (line: [number, number][], n: number) => new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), n);
const ball = (r: number, a: number, b: number) => new THREE.SphereGeometry(r, a, b);
const CREAM = '#fbf0e2';

function torso() {
  const body = turned([[0, -0.15], [0.2, -0.145], [0.31, -0.08], [0.375, 0.05], [0.395, 0.2], [0.375, 0.36], [0.3, 0.52], [0.17, 0.63]], 14).scale(1, 1, 0.84);
  const belt = turned([[0.36, 0.005], [0.408, 0.03], [0.408, 0.08], [0.36, 0.105]], 14).scale(1, 1, 0.85);
  const collar = new THREE.TorusGeometry(0.225, 0.062, 4, 12).rotateX(Math.PI / 2).scale(1, 1, 0.95).translate(0, 0.6, 0);
  return mergeGeometries([part(body, 'a'), part(belt, 'b'), part(collar, 'b', { dark: 0.94 })]);
}
/** Upper arm or thigh. It hangs down from its joint and is one long and one thick. */
function limb() {
  const g = turned([[0, -1.35], [0.66, -1.22], [1, -0.98], [1.02, -0.45], [0.98, 0], [0.66, 0.24], [0, 0.34]], 8);
  const band = new THREE.CylinderGeometry(1.06, 1.06, 0.3, 8, 1, true).translate(0, -0.52, 0);
  return mergeGeometries([part(g, 'a'), part(band, 'b')]);
}
/** Lower arm with a mitten. */
function arm() {
  const sleeve = turned([[0.135, -0.22], [0.14, -0.16], [0.126, 0], [0.08, 0.1], [0, 0.125]], 10);
  const cuff = turned([[0.06, -0.285], [0.152, -0.27], [0.152, -0.222], [0.12, -0.2]], 10);
  const mitten = ball(0.135, 9, 6).scale(0.86, 1.08, 1.02).translate(0, -0.35, 0.01);
  const thumb = ball(0.06, 5, 4).scale(0.9, 1.3, 0.9).rotateX(0.5).translate(0, -0.315, 0.13);
  return mergeGeometries([part(sleeve, 'a'), part(cuff, 'a', { dark: 0.86 }), part(mitten, 'b'), part(thumb, 'b', { dark: 0.94 })]);
}
/** Shin and boot. */
function boot() {
  const leg = turned([[0.172, -0.25], [0.168, -0.12], [0.15, 0], [0.09, 0.12], [0, 0.145]], 9);
  const shaft = turned([[0.17, -0.36], [0.182, -0.3], [0.176, -0.26], [0.13, -0.245]], 9);
  const shoe = soft([0.02, 0, 0.055], [0.165, 0.115, 0.185], [2, 2]).translate(0, -0.37, 0.06);
  const sole = soft([0.03, 0.012, 0.07], [0.16, 0.025, 0.185], [2, 1]).translate(0, -0.455, 0.06);
  return mergeGeometries([part(leg, 'a'), part(shaft, 'b'), part(shoe, 'b'), part(sole, 'b', { dark: 0.6 })]);
}
/** One thick and round, with a nose, two ears and a neck. The face is painted on by the paint. */
function head(fine: boolean) {
  const g = fine ? ball(1, 24, 16) : ball(1, 13, 9);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Fuller cheeks, a flatter top.
    p.setXYZ(i, x * (1 + 0.05 * Math.exp(-((y + 0.35) ** 2) * 6)), y > 0 ? y * 0.97 : y * 0.95, z);
  }
  const nose = (fine ? ball(0.135, 10, 7) : ball(0.145, 6, 4)).scale(1, 0.95, 0.9).translate(0, -0.24, 0.99);
  const ears = [-1, 1].map(s => part((fine ? ball(0.19, 8, 6) : ball(0.2, 5, 4)).scale(0.5, 1, 0.8).translate(s * 1.01, -0.12, -0.04), 'a', { dark: 0.86 }));
  const neck = new THREE.CylinderGeometry(0.36, 0.42, 0.5, 8, 1, true).translate(0, -1.08, -0.05);
  return mergeGeometries([part(g, 'a'), part(nose, 'a', { dark: 0.96 }), ...ears, part(neck, 'a', { dark: 0.8 })]);
}
function helmet(fine: boolean) {
  const wide = 1.02;
  const shell = new THREE.SphereGeometry(1, fine ? 30 : 14, fine ? 10 : 6, 0, Math.PI * 2, wide, Math.PI - wide).rotateX(Math.PI / 2);
  const rim = new THREE.TorusGeometry(Math.sin(wide), 0.085, fine ? 8 : 5, fine ? 34 : 15).translate(0, 0, Math.cos(wide) - 0.01);
  const ears = [-1, 1].map(x => part(new THREE.CylinderGeometry(0.25, 0.3, 0.2, fine ? 18 : 8).rotateZ(Math.PI / 2).translate(x * 0.98, -0.05, -0.12), '#d9c8b4'));
  return mergeGeometries([part(shell, CREAM), part(rim, 'a'), ...ears]);
}
/** Those that one looks at from near by have a second, smoother shape for that. */
const SMOOTH: Shape[] = ['soft', 'head', 'hair', 'helmet', 'glass'];
const SHAPES: Record<Shape, (fine: boolean) => THREE.BufferGeometry> = {
  soft: softShape, torso, limb, arm, boot, head, helmet,
  ring: () => part(new THREE.TorusGeometry(1, 0.16, 5, 16), 'a'),
  hair: fine => part(fine ? ball(1, 22, 15) : ball(1, 13, 10), 'a'),
  glass: fine => part(new THREE.SphereGeometry(1, fine ? 32 : 12, fine ? 16 : 6).rotateX(Math.PI / 2), 'a'),
};

// ---------- the paint ----------

/** How dark it is, 0 to 1. Helmets are lit inside, and chest lamps shine. */
export const dark = { value: 0 };

const FACE = `
  float aa = fwidth(vAt.x) + 0.004;
  float side = vAt.x < 0.0 ? -1.0 : 1.0;
  float front = smoothstep(0.02, 0.2, vAt.z);
  vec2 f = vAt.xy;
  vec3 skin = diffuseColor.rgb;
  float back = front * (1.0 - step(1.06, length(vAt)) * step(f.y, -0.9));
  // Rosy cheeks.
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(skin, vec3(0.78, 0.14, 0.06), 0.55), back * 0.42 * (1.0 - smoothstep(0.02, 0.2, length(f - vec2(side * 0.63, -0.36)))));
  // A beard, with a place for the mouth.
  float chin = smoothstep(0.03, -0.03, f.y - mix(-0.31, 0.06, smoothstep(0.5, 0.95, abs(f.x)))) * smoothstep(-0.35, -0.2, vAt.z) * smoothstep(1.0, 1.1, length((f - vec2(0.0, -0.55)) / vec2(0.25, 0.11)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vTintB, chin * vFaceB.z * step(length(vAt), 1.05));
  // Lines of a long life.
  vec2 o = vec2(abs(f.x), f.y);
  float lines = 1.0 - smoothstep(0.008, 0.02 + aa, abs(length(o - vec2(0.30, -0.02)) - 0.26) + 0.3 * step(0.0, o.y + 0.16));
  lines = max(lines, 1.0 - smoothstep(0.008, 0.02 + aa, abs(length(o - vec2(0.72, -0.62)) - 0.42) + 0.3 * step(0.36, abs(o.y + 0.42) + 0.22)));
  diffuseColor.rgb = mix(diffuseColor.rgb, skin * 0.68, lines * back * vFaceB.w * 0.8);
  // Eyes: dark and round, with a small light in them.
  float big = vMore.w;
  vec2 e = f - vec2(side * 0.36, -0.05) - vFaceB.xy * vec2(0.085, 0.06);
  float shut = vFaceA.x;
  vec2 r = vec2(0.112 + 0.02 * shut, mix(0.155, 0.022, shut)) * big;
  float lid = shut * 0.05 * (1.0 - e.x * e.x * 60.0);
  float eye = 1.0 - smoothstep(-aa, aa, (length((e + vec2(0.0, lid)) / r) - 1.0) * r.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.012, 0.02), eye * back);
  float spark = (1.0 - smoothstep(0.03, 0.03 + aa, length(e - vec2(0.036, 0.058) * big))) * (1.0 - smoothstep(0.3, 0.6, shut));
  // Brows say how somebody feels.
  float brow = vFaceA.y;
  vec2 b = f - vec2(side * 0.37, 0.235 + 0.05 * abs(brow) - 0.06 * max(brow, 0.0));
  b.x *= side;
  float turn = brow * 0.55 + 0.05;
  b = vec2(cos(turn) * b.x + sin(turn) * b.y, cos(turn) * b.y - sin(turn) * b.x);
  b.y += b.x * b.x * 1.1;
  b.x = max(abs(b.x) - 0.12, 0.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vTintB * 0.75, back * (1.0 - smoothstep(0.034, 0.034 + aa, length(b))));
  // The mouth.
  float smile = vFaceA.z;
  float open = vFaceA.w;
  float w = mix(0.17, 0.22, clamp(smile, 0.0, 1.0)) - 0.05 * open * (1.0 - clamp(smile, 0.0, 1.0));
  float mid = -0.545 - 0.05 * clamp(smile, -0.2, 1.0);
  float k = clamp(f.x / w, -1.0, 1.0);
  float lip = mid + smile * 0.13 * k * k;
  float line = length(vec2(max(abs(f.x) - w, 0.0), (f.y - lip) / sqrt(1.0 + pow(2.0 * smile * 0.13 * k / w, 2.0))));
  float fat = vTintC * 0.014 + 0.026;
  vec3 ink = mix(mix(vec3(0.05, 0.015, 0.025), vec3(0.95, 0.85, 0.75), vFaceB.z), vec3(0.42, 0.01, 0.05), vTintC);
  diffuseColor.rgb = mix(diffuseColor.rgb, ink, back * (1.0 - smoothstep(fat, fat + aa, line)));
  float deep = open * 0.2 * (1.0 - k * k);
  float hole = smoothstep(-aa, aa, lip - f.y) * smoothstep(-aa, aa, f.y - lip + deep) * step(abs(f.x), w) * smoothstep(0.04, 0.12, open);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.01, 0.02), vec3(0.75, 0.13, 0.12), smoothstep(0.08, 0.02, length((f - vec2(0.0, lip - deep)) * vec2(0.5, 1.0)))), hole * back);
  diffuseColor.rgb += vec3(0.95) * spark * eye * back;`;

/** One paint for everything: the colours come with every single piece. */
function dyed(kind: Shape): THREE.MeshStandardMaterial {
  const isSoft = kind === 'soft';
  const m = new THREE.MeshStandardMaterial({ vertexColors: !isSoft, roughness: 0.6, ...(kind === 'glass' ? { transparent: true, depthWrite: false } : {}) });
  m.customProgramCacheKey = () => `crowd-${kind === 'head' || kind === 'hair' || kind === 'glass' || kind === 'helmet' || isSoft ? kind : 'plain'}`;
  m.onBeforeCompile = s => {
    s.uniforms.uDark = dark;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 tintA; attribute vec3 tintB; attribute vec4 more; varying vec4 vMore; varying vec3 vTintB; varying vec3 vAt;
        ${isSoft ? 'attribute vec3 corner; attribute vec3 halfs; attribute vec3 rounds; varying vec3 vTintA;' : 'attribute float dye; varying float vDye; varying vec3 vTintA;'}
        ${kind === 'head' ? 'attribute vec4 faceA; attribute vec4 faceB; varying vec4 vFaceA; varying vec4 vFaceB; varying float vTintC;' : ''}
        ${kind === 'hair' ? 'attribute vec4 cut;' : ''}`)
      .replace('#include <color_vertex>', `vMore = more; vTintB = tintB; vAt = position;
        vTintA = tintA; ${isSoft ? '' : 'vDye = dye; vColor = vec4(color, 1.0); if (dye > 0.5 && dye < 1.5) vColor.rgb *= tintA; else if (dye > 1.5 && dye < 2.5) vColor.rgb *= tintB; else if (dye > 2.5) vMore.x = 1.0;'}
        ${kind === 'head' ? 'vFaceA = faceA; vFaceB = faceB; vTintC = more.z; vMore.z = 0.0;' : ''}`)
      .replace('#include <beginnormal_vertex>', isSoft ? `
        vec3 softAt = corner * halfs + position * rounds;
        float high = halfs.y + rounds.y;
        float lean = 1.0 + more.w * softAt.y / high;
        vec3 objectNormal = normalize(position / rounds);
        objectNormal.y -= more.w * (halfs.x + rounds.x) / high * length(objectNormal.xz);
        softAt.xz *= lean;` : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', isSoft ? 'vec3 transformed = softAt;' : kind === 'hair' ? `
        // Above its edge the hair stands out of the head, below the edge it hides inside.
        float ahead = position.z / max(0.001, length(position.xz));
        float edge = ahead > 0.0 ? mix(cut.y, cut.x + position.x * 0.22 * step(cut.w, 0.2), smoothstep(0.1, 0.62, ahead)) : mix(cut.y, cut.z, smoothstep(0.0, 0.5, -ahead));
        vec3 transformed = position * mix(0.9, 1.0 + cut.w * (1.0 - 0.35 * max(ahead, 0.0)), smoothstep(-0.1, 0.1, position.y - edge));` : kind === 'glass' ? `
        // A window is only the front of the ball. A bubble is all of it.
        vec3 transformed = position.z < 0.51 && more.w < 0.5 ? vec3(normalize(position.xy + 1e-5) * 0.86, 0.51) : position;` : '#include <begin_vertex>');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uDark; varying vec4 vMore; varying vec3 vTintB; varying vec3 vAt; varying vec3 vTintA; ${isSoft ? '' : 'varying float vDye;'}
        ${kind === 'head' ? 'varying vec4 vFaceA; varying vec4 vFaceB; varying float vTintC;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${isSoft ? 'diffuseColor.rgb = vTintA;' : ''}
        ${kind === 'hair' ? 'float comb = sin(atan(vAt.x, vAt.z + 0.35) * 17.0 + vAt.y * 2.0); diffuseColor.rgb *= 0.94 + 0.13 * smoothstep(0.2, 0.9, comb) - 0.12 * smoothstep(0.55, 1.0, -comb);' : ''}
        ${kind === 'head' ? FACE : ''}
        ${kind === 'helmet' ? `
          // A broad stripe over the top in the colour of the suit, because one mostly sees people from above.
          float off = abs(vAt.x);
          float w = fwidth(vAt.x) + 0.004;
          float shell = 1.0 - step(0.5, vDye);
          diffuseColor.rgb = mix(diffuseColor.rgb, vTintB, shell * (1.0 - smoothstep(0.7 - w, 0.7 + w, off)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vTintA, shell * (1.0 - smoothstep(0.61 - w, 0.61 + w, off)));` : ''}
        ${kind === 'glass' ? `
          vec3 seen = normalize(vViewPosition);
          float rimLight = pow(1.0 - abs(dot(normalize(vNormal), seen)), 2.5);
          // The bright window that every painted bubble has.
          vec2 g = vAt.xy - vec2(-0.34, 0.36);
          g = vec2(g.x * 0.8 + g.y * 0.6, g.y * 0.8 - g.x * 0.6);
          float pane = (1.0 - smoothstep(0.1, 0.17, length(vec2(max(abs(g.x) - 0.13, 0.0), g.y * 1.25)))) * 0.62;
          pane += (1.0 - smoothstep(0.03, 0.07, length(vAt.xy - vec2(-0.02, 0.56)))) * 0.5;
          diffuseColor.rgb = vec3(1.0, 0.95, 0.88);
          float bubble = step(0.5, vMore.w);
          pane *= step(0.0, vAt.z);
          diffuseColor.a = clamp(0.05 + mix(0.3, 0.95, bubble) * rimLight + pane * (1.0 - 0.6 * uDark), 0.0, 0.85);` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMore.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMore.z;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${kind === 'head' ? 'vMore.x * uDark' : 'vMore.x'};`);
  };
  return m;
}

// ---------- piles: every shape is drawn once, in as many places as needed ----------

const bases = new Map<string, THREE.BufferGeometry>();
const paints = new Map<Shape, THREE.MeshStandardMaterial>();

/** One piece of somebody. */
export interface Bit {
  shape: Shape;
  /** which joint it hangs on */
  bone: number;
  m: THREE.Matrix4;
  a: THREE.Color;
  b: THREE.Color;
  /** how much it shines, how rough, how much like metal, and how much wider it is above than below */
  more: [number, number, number, number];
  half?: V3;
  round?: V3;
  /** hair: how low it comes in front, at the sides and behind, and how thick it is */
  cut?: [number, number, number, number];
  /** too small to be seen from far away */
  fine?: boolean;
  /** an eye or a lamp of a robot: it blinks and goes out */
  eye?: boolean;
}
export interface Painted { faceA: [number, number, number, number]; faceB: [number, number, number, number] }

class Pile {
  mesh: THREE.InstancedMesh;
  n = 0;
  private own = new Map<string, THREE.InstancedBufferAttribute>();
  constructor(private shape: Shape, near: boolean, private max: number) {
    const name = `${shape}${near ? ' near' : ''}`;
    let from = bases.get(name);
    if (!from) bases.set(name, (from = SHAPES[shape](near)));
    let paint = paints.get(shape);
    if (!paint) paints.set(shape, (paint = dyed(shape)));
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(from.attributes)) g.setAttribute(k, a);
    g.setIndex(from.index);
    const sizes: Record<string, number> = { tintA: 3, tintB: 3, more: 4, ...(shape === 'soft' ? { halfs: 3, rounds: 3 } : shape === 'head' ? { faceA: 4, faceB: 4 } : shape === 'hair' ? { cut: 4 } : {}) };
    for (const [k, n] of Object.entries(sizes)) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      this.own.set(k, a);
      g.setAttribute(k, a);
    }
    this.mesh = new THREE.InstancedMesh(g, paint, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = shape !== 'glass';
    if (shape === 'glass') this.mesh.renderOrder = 4;
  }
  add(m: THREE.Matrix4, b: Bit, glow: number, face: Painted) {
    if (this.n >= this.max) return;
    const i = this.n++;
    m.toArray(this.mesh.instanceMatrix.array, i * 16);
    const set = (k: string, x: number, y: number, z: number, w = 0) => {
      const a = this.own.get(k)!;
      const o = i * a.itemSize;
      const to = a.array;
      to[o] = x; to[o + 1] = y; to[o + 2] = z;
      if (a.itemSize > 3) to[o + 3] = w;
    };
    set('tintA', b.a.r, b.a.g, b.a.b);
    set('tintB', b.b.r, b.b.g, b.b.b);
    set('more', glow, b.more[1], b.more[2], b.more[3]);
    if (this.shape === 'soft') { set('halfs', ...b.half!); set('rounds', ...b.round!); }
    else if (this.shape === 'head') { set('faceA', ...face.faceA); set('faceB', ...face.faceB); }
    else if (this.shape === 'hair') set('cut', ...b.cut!);
  }
  done() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of [this.mesh.instanceMatrix, ...this.own.values()]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/** How many pieces of each shape there is room for, for one person. */
const ROOM: Record<Shape, number> = { soft: 34, ring: 6, head: 1, hair: 2, torso: 1, limb: 4, arm: 2, boot: 2, helmet: 1, glass: 1 };
const egg = new THREE.OctahedronGeometry(1, 1);

/** Everybody's pieces, sorted by shape, and their shadows. */
export class Piles {
  group = new THREE.Group();
  private piles = new Map<string, Pile>();
  private shade: THREE.InstancedMesh;
  private shades = 0;
  private m = new THREE.Matrix4();
  private size = new THREE.Matrix4();
  constructor(private people: number) {
    this.shade = new THREE.InstancedMesh(egg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), people * 18);
    this.shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shade.frustumCulled = false;
    this.shade.castShadow = true;
    // Simple eggs throw the shadows. They are there only while shadows are drawn, and never in the picture itself.
    this.shade.onBeforeShadow = () => { this.shade.count = this.shades; };
    this.shade.onAfterShadow = () => { this.shade.count = 0; };
    this.shade.count = 0;
    this.group.add(this.shade);
  }
  begin() {
    for (const p of this.piles.values()) p.n = 0;
    this.shades = 0;
  }
  /** "near" takes the smoother shapes, "fine" the small pieces too, and "eyes" is how awake the eyes of a robot are. */
  add(root: THREE.Matrix4, bones: THREE.Matrix4[], bits: Bit[], face: Painted, { shades = [] as { bone: number; m: THREE.Matrix4 }[], near = true, fine = true, seen = true, eyes = 1, glow = 0 } = {}) {
    for (const b of seen ? bits : []) {
      if (b.fine && !fine) continue;
      this.m.multiplyMatrices(root, bones[b.bone]).multiply(b.m);
      if (b.eye && face.faceA[0] > 0.01) this.m.multiply(this.size.makeScale(1, 1 - 0.9 * face.faceA[0], 1));
      const smooth = near && SMOOTH.includes(b.shape);
      const name = smooth ? `${b.shape} near` : b.shape;
      let p = this.piles.get(name);
      if (!p) {
        p = new Pile(b.shape, smooth, this.people * ROOM[b.shape]);
        this.piles.set(name, p);
        this.group.add(p.mesh);
      }
      p.add(this.m, b, b.more[0] * (b.eye ? eyes : 1) + glow, face);
    }
    for (const b of shades) if (this.shades < this.people * 18) this.m.multiplyMatrices(root, bones[b.bone]).multiply(b.m).toArray(this.shade.instanceMatrix.array, this.shades++ * 16);
  }
  done() {
    for (const p of this.piles.values()) p.done();
    const a = this.shade.instanceMatrix;
    a.clearUpdateRanges();
    a.addUpdateRange(0, this.shades * 16);
    a.needsUpdate = true;
  }
}
