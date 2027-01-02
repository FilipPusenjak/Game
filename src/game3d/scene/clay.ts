// What houses are made of. All shapes of a building lie in one heap and share one paint, so that a whole house is drawn in one go.
// What a wall is made of (bricks, tiles, glass, cloth) stands beside every point, and the paint draws it.
import * as THREE from 'three';
import { mix, smooth } from '../rules/noise';

/** What a part is made of. The numbers are the ones in the shader below. */
const STUFF = { paint: 0, brick: 1, cells: 2, window: 3, lamp: 4, steady: 5, wood: 6, tiles: 7, paving: 8, cloth: 9, leaf: 10, fire: 11, ice: 12, garland: 13, wish: 14, jar: 15, water: 16, glint: 17, bulb: 18, panel: 19 };
export type Stuff = keyof typeof STUFF;
/** The three small lamps beside a door: quiet, green, a yard. */
export const WISH_COLOURS = { quiet: '#fff3dc', green: '#7be06a', yard: '#ffb52e' };

export interface Part {
  x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number];
  of?: Stuff; rough?: number; metal?: number;
  /** windows, jars and lamps come on one after the other, from 0 to 1. Wishes: which of the three */
  n?: number;
  /** how bright a lamp is, or how much the wind moves a cloth */
  glow?: number;
  /** the radius of a small lamp that can shrink away. For a window: 1 when it has a wooden cross */
  r?: number;
  /** bricks and tiles for each metre */
  uv?: [number, number];
}
/** Light that falls on everything near it. With a direction it comes out of a window, without one from a lamp. */
interface Shine { at: THREE.Vector3; to: THREE.Vector3 | null; color: THREE.Color; power: number; fire: boolean }
interface Lump { g: THREE.BufferGeometry; m: THREE.Matrix4; color: THREE.Color; p: Part }

const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const compose = (p: Part) => {
  const s = p.s ?? 1;
  const [a, b, c] = Array.isArray(s) ? s : [s, s, s];
  return new THREE.Matrix4().compose(new THREE.Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0), Q.setFromEuler(E.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), new THREE.Vector3(a, b, c));
};

export class Heap {
  private lumps: Lump[] = [];
  private shines: Shine[] = [];
  private place = new THREE.Matrix4();
  /** round things that one bumps into, and that keep the floor beside them a little darker */
  bodies: { x: number; z: number; r: number; high: number }[] = [];

  put(g: THREE.BufferGeometry, color: string, p: Part = {}) {
    this.lumps.push({ g, m: compose(p).premultiply(this.place), color: new THREE.Color(color), p });
    return this;
  }
  /** Whatever is put inside "f" stands relative to this place. */
  at(p: Part, f: () => void) {
    const old = this.place.clone();
    this.place.multiply(compose(p));
    f();
    this.place.copy(old);
  }
  /** Light from a lamp, or out of a window that looks towards +z of the place it is in. */
  shine(color: string, power: number, p: Part = {}, { out = false, fire = false } = {}) {
    const m = compose(p).premultiply(this.place);
    this.shines.push({ at: new THREE.Vector3().setFromMatrixPosition(m), to: out ? new THREE.Vector3(0, 0, 1).transformDirection(m) : null, color: new THREE.Color(color), power, fire });
  }
  /** Something one cannot walk through. */
  body(x: number, z: number, r: number, high: number) {
    const v = new THREE.Vector3(x, 0, z).applyMatrix4(this.place);
    this.bodies.push({ x: v.x, z: v.z, r, high });
  }
  get windows() { return this.shines.filter(s => s.to && s.at.y < 3.6).map(s => ({ x: s.at.x, z: s.at.z, dx: s.to!.x, dz: s.to!.z, power: s.power, y: s.at.y })); }

  /** Everything becomes one piece. "crooked" bends it a little, as if it had been built by hand. */
  done(crooked = 0, seed = 1): THREE.BufferGeometry {
    let many = 0;
    let faces = 0;
    // Very small things come last. They are seen, but nobody would see their shadow.
    const tiny = ({ g, m, p }: Lump) => {
      if (!g.boundingSphere) g.computeBoundingSphere();
      return (g.boundingSphere!.radius * m.getMaxScaleOnAxis() < 0.34 && p.of !== 'cloth') || p.of === 'garland' || p.of === 'glint' ? 1 : 0;
    };
    const small = new Map(this.lumps.map(l => [l, tiny(l)]));
    this.lumps.sort((a, b) => small.get(a)! - small.get(b)!);
    let big = 0;
    for (const l of this.lumps) {
      const { g } = l;
      many += g.attributes.position.count;
      faces += g.index ? g.index.count : g.attributes.position.count;
      if (!small.get(l)) big = faces;
    }
    const pos = new Float32Array(many * 3);
    const nor = new Float32Array(many * 3);
    const uv = new Float32Array(many * 2);
    const tone = new Uint16Array(many * 4);
    const kind = new Float32Array(many * 4);
    const warm = new Uint16Array(many * 4);
    const index = many > 65535 ? new Uint32Array(faces) : new Uint16Array(faces);
    const c = new THREE.Vector3();
    const turn = new THREE.Matrix3();
    const cap = (x: number) => (65535 * x) / (x + 1);
    let k = 0;
    let q = 0;
    // Plain numbers all the way: a house has five thousand points, and nobody should have to wait for it.
    for (const { g, m, color, p } of this.lumps) {
      const a = g.attributes.position.array;
      const b = g.attributes.normal.array;
      const own = g.attributes.shade?.array;
      const maps = g.attributes.uv?.array;
      const count = g.attributes.position.count;
      const e = m.elements;
      const t = turn.getNormalMatrix(m).elements;
      const [mapX, mapY] = p.uv ?? [1, 1];
      const flip = m.determinant() < 0;
      const first = k;
      const walls = this.bodies;
      const of = STUFF[p.of ?? 'paint'];
      // The stones around a house are too large for light in their corners only. They get it from the picture of all pools.
      const r0 = g.boundingSphere!.radius * m.getMaxScaleOnAxis();
      c.copy(g.boundingSphere!.center).applyMatrix4(m);
      const near = p.of === 'paving' && p.glow === 0 ? [] : this.shines.filter(s => { const d = Math.max(0, c.distanceTo(s.at) - r0); return d < 11 && s.power / (d * d + 0.5) > 0.006; });
      for (let i = 0; i < count; i++, k++) {
        const [ax, ay, az] = [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
        let x = e[0] * ax + e[4] * ay + e[8] * az + e[12];
        let y = e[1] * ax + e[5] * ay + e[9] * az + e[13];
        let z = e[2] * ax + e[6] * ay + e[10] * az + e[14];
        const [bx, by, bz] = [b[i * 3], b[i * 3 + 1], b[i * 3 + 2]];
        let nx = t[0] * bx + t[3] * by + t[6] * bz;
        let ny = t[1] * bx + t[4] * by + t[7] * bz;
        let nz = t[2] * bx + t[5] * by + t[8] * bz;
        const long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= long; ny /= long; nz /= long;
        if (crooked) {
          const w = smooth(0.25, 1.6, y) * crooked;
          const [ox, oy, oz] = [x, y, z];
          x += w * (0.07 * Math.sin(oy * 1.1 + seed * 2.1 + oz * 0.5) + 0.03 * oy * Math.sin(seed * 5.3));
          z += w * (0.07 * Math.sin(oy * 1.3 + seed * 3.7 + ox * 0.6) + 0.03 * oy * Math.cos(seed * 4.1));
          y += w * 0.05 * Math.sin(ox * 0.9 + oz * 0.7 + seed);
        }
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
        if (maps) { uv[k * 2] = maps[i * 2] * mapX; uv[k * 2 + 1] = maps[i * 2 + 1] * mapY; }
        // Walls are a little darker at their foot, and so is the floor beside them.
        let dark = mix(0.74, 1, smooth(0.15, 1.7, y + Math.max(0, ny) * 0.8)) * (ny < -0.3 ? 0.8 : 1) * (own ? own[i] : 1);
        if (ny > 0.5 && y < 0.5) for (const o of walls) dark *= mix(0.6, 1, smooth(o.r - 0.3, o.r + 1.9, Math.hypot(x - o.x, z - o.z)));
        tone[k * 4] = color.r * dark * 65535;
        tone[k * 4 + 1] = color.g * dark * 65535;
        tone[k * 4 + 2] = color.b * dark * 65535;
        tone[k * 4 + 3] = (p.rough ?? 0.6) * 65535;
        kind[k * 4] = of;
        kind[k * 4 + 1] = p.n ?? 0;
        kind[k * 4 + 2] = p.glow ?? 1;
        kind[k * 4 + 3] = p.r ?? p.metal ?? 0;
        let [r, l, u, f] = [0, 0, 0, 0];
        for (const s of near) {
          let [dx, dy, dz] = [s.at.x - x, s.at.y - y, s.at.z - z];
          const far = dx * dx + dy * dy + dz * dz;
          const one = 1 / Math.sqrt(far + 0.0001);
          dx *= one; dy *= one; dz *= one;
          const catches = (nx * dx + ny * dy + nz * dz) * 0.85 + 0.15;
          if (catches <= 0) continue;
          let light = (s.power * catches) / (far + 0.5);
          if (s.to) {
            const way = -(s.to.x * dx + s.to.y * dy + s.to.z * dz);
            if (way <= 0) continue;
            light *= way ** 0.7;
          }
          if (s.fire) { f += light; continue; }
          r += light * s.color.r;
          l += light * s.color.g;
          u += light * s.color.b;
        }
        // Very near a lamp it gets no brighter than this.
        warm[k * 4] = cap(r); warm[k * 4 + 1] = cap(l); warm[k * 4 + 2] = cap(u); warm[k * 4 + 3] = cap(f);
      }
      const ix = g.index?.array;
      const corners = ix ? ix.length : count;
      for (let i = 0; i < corners; i += 3) {
        index[q++] = first + (ix ? ix[i] : i);
        index[q++] = first + (ix ? ix[i + (flip ? 2 : 1)] : i + (flip ? 2 : 1));
        index[q++] = first + (ix ? ix[i + (flip ? 1 : 2)] : i + (flip ? 1 : 2));
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('aTone', new THREE.BufferAttribute(tone, 4, true));
    out.setAttribute('aKind', new THREE.BufferAttribute(kind, 4));
    out.setAttribute('aWarm', new THREE.BufferAttribute(warm, 4, true));
    out.setIndex(new THREE.BufferAttribute(index, 1));
    out.computeBoundingSphere();
    out.computeBoundingBox();
    out.userData.big = big;
    return out;
  }
  /** The same as a mesh that can stand anywhere by itself. */
  mesh(crooked = 0, seed = 1) { return alone(this.done(crooked, seed)); }
  get empty() { return this.lumps.length === 0; }
}

/** A single piece that is not part of a pile: a building under the mouse, a crate, a drone. */
export function alone(g: THREE.BufferGeometry, paint: THREE.Material = clay) {
  const own = new THREE.InstancedBufferGeometry();
  own.instanceCount = 1;
  for (const [name, a] of Object.entries(g.attributes)) own.setAttribute(name, a);
  own.setIndex(g.index);
  own.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4));
  own.setAttribute('aWish', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  own.boundingSphere = g.boundingSphere;
  own.boundingBox = g.boundingBox;
  const m = new THREE.Mesh(own, paint);
  m.castShadow = m.receiveShadow = !paint.transparent;
  m.userData.shape = g;
  return m;
}

const MOST = 420;
/** What three.js has worked out for the next drawing of a pile. */
interface Drawn { _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number }
/** Everything in the town that is made of the same stuff is drawn in one go, however many houses there are. */
export class Pile {
  mesh: THREE.BatchedMesh;
  private shapes = new Map<THREE.BufferGeometry, { id: number; used: number }>();
  private bits = 0;
  /** where each shape begins in the long list, and how much of it throws a shadow */
  private big = new Map<number, number>();
  private room: { points: number; corners: number };
  constructor(private paint: THREE.Material, private names: string[], points: number) {
    this.room = { points, corners: points * 3 };
    this.mesh = new THREE.BatchedMesh(MOST, this.room.points, this.room.corners, paint);
    this.mesh.castShadow = this.mesh.receiveShadow = !paint.transparent;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    // The shadow leaves out the smallest things.
    const usual = this.mesh.onBeforeShadow;
    const mesh = this.mesh;
    mesh.onBeforeShadow = (...a) => {
      usual.apply(mesh, a);
      const d = mesh as unknown as Drawn;
      for (let i = 0; i < d._multiDrawCount; i++) d._multiDrawCounts[i] = Math.min(d._multiDrawCounts[i], this.big.get(d._multiDrawStarts[i]) ?? Infinity);
    };
  }
  /** One more of this shape. Shapes that are already in the pile are not put in twice. */
  add(g: THREE.BufferGeometry): Bit {
    let s = this.shapes.get(g);
    if (!s) {
      const plain = new THREE.BufferGeometry();
      for (const n of this.names) plain.setAttribute(n, g.attributes[n]);
      plain.setIndex(g.index);
      this.makeRoom(plain.attributes.position.count, plain.index!.count);
      s = { id: this.mesh.addGeometry(plain), used: 0 };
      this.shapes.set(g, s);
      this.measure();
    }
    s.used++;
    this.bits++;
    this.mesh.visible = true;
    return new Bit(this, g, this.mesh.addInstance(s.id));
  }
  drop(b: Bit) {
    this.mesh.deleteInstance(b.id);
    this.bits--;
    this.mesh.visible = this.bits > 0;
    const s = this.shapes.get(b.shape)!;
    if (--s.used > 0) return;
    this.mesh.deleteGeometry(s.id);
    this.shapes.delete(b.shape);
  }
  get own() { return this.paint === clay; }
  private measure() {
    this.big.clear();
    for (const [g, { id }] of this.shapes) {
      const r = this.mesh.getGeometryRangeAt(id) as unknown as { indexStart: number };
      this.big.set(r.indexStart * 4, (g.userData.big as number | undefined) ?? Infinity);
    }
  }
  /** First the gaps that old houses left are closed, and only then the pile becomes larger. */
  private makeRoom(points: number, corners: number) {
    // The pile itself knows best how much room is left behind its last shape, also when that one is gone already.
    const fits = () => points <= this.mesh.unusedVertexCount && corners <= this.mesh.unusedIndexCount;
    if (fits()) return;
    this.mesh.optimize();
    this.measure();
    if (fits()) return;
    this.room = { points: Math.ceil((this.room.points + points) * 1.5), corners: Math.ceil((this.room.corners + corners) * 1.5) };
    this.mesh.setGeometrySize(this.room.points, this.room.corners);
  }
}
/** One thing in a pile. */
export class Bit {
  private at = new THREE.Matrix4();
  private seen = true;
  /** it has come to rest, and need not be looked at any more */
  stands = false;
  constructor(private pile: Pile, public shape: THREE.BufferGeometry, public id: number) { pile.mesh.setMatrixAt(id, this.at); }
  put(m: THREE.Matrix4) { if (!this.at.equals(m)) { this.at.copy(m); this.pile.mesh.setMatrixAt(this.id, m); } }
  show(on: boolean) { if (on !== this.seen) { this.seen = on; this.pile.mesh.setVisibleAt(this.id, on); } }
  tell(light: number[], wish: number[]) {
    if (!this.pile.own) return;
    states.image.data!.set([...light, ...wish], this.id * 8);
    states.needsUpdate = true;
  }
  drop() { this.pile.drop(this); }
}

/** How a building is just now. All of its parts that are made of clay listen to the same numbers. */
export class State {
  /** windows from dark to all lit, golden, dusty, jars that are full (or a house that is full of guests) */
  light = [0, 0, 0, 1];
  /** quiet, green, a yard, and whether the three lamps show at all */
  wish = [0, 0, 0, 0];
  private alone: THREE.BufferGeometry[] = [];
  private bits: Bit[] = [];
  listen(g: THREE.BufferGeometry) { this.alone.push(g); this.tell(); }
  follow(b: Bit) { this.bits.push(b); b.tell(this.light, this.wish); }
  tell() {
    for (const b of this.bits) b.tell(this.light, this.wish);
    if (this.bits.length) return;
    for (const g of this.alone) {
      for (const [name, v] of [['aState', this.light], ['aWish', this.wish]] as const) {
        const a = g.attributes[name] as THREE.BufferAttribute;
        a.set(v, 0);
        a.needsUpdate = true;
      }
    }
  }
}
/** The state of everything in the pile: two dots for each. */
const states = new THREE.DataTexture(new Float32Array(MOST * 8), 2, MOST, THREE.RGBAFormat, THREE.FloatType);
states.needsUpdate = true;

const uniforms = { uTime: { value: 0 }, uNight: { value: 0 }, uStates: { value: states }, uPools: { value: null as THREE.Texture | null }, uReach: { value: 1 }, uSteady: { value: 1 } };
/** The light that lies on the ground also lies on the stones around a house, and warms the foot of its walls. */
export function poolsOn(picture: THREE.Texture, reach: number) { uniforms.uPools.value = picture; uniforms.uReach.value = reach; }
/** The small lamps that burn day and night, such as the red one on the mast, and the fire in the kiln: how bright they are, 0 to 1. */
export function steadyAt(much: number) { uniforms.uSteady.value = much; }
export function clayAt(time: number, night: number) { uniforms.uTime.value = time; uniforms.uNight.value = night; }

const NUMBERS = `
  uniform float uTime; uniform float uNight;
  varying vec4 vTone; varying vec4 vKind; varying vec4 vWarm; varying vec4 vState; varying vec4 vWish; varying vec2 vMap; varying vec3 vAt; varying vec3 vUp; varying vec3 vLies; varying float vSeed;`;

/** Everything a house can be made of. */
export const clay = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6 });
clay.onBeforeCompile = s => {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\n${NUMBERS}
      attribute vec4 aTone; attribute vec4 aKind; attribute vec4 aWarm;
      #ifdef USE_BATCHING
        uniform sampler2D uStates;
      #else
        attribute vec4 aState; attribute vec4 aWish;
      #endif`)
    .replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      #ifdef USE_BATCHING
        int own = int(getIndirectIndex(gl_DrawID));
        vState = texelFetch(uStates, ivec2(0, own), 0); vWish = texelFetch(uStates, ivec2(1, own), 0);
      #else
        vState = aState; vWish = aWish;
      #endif
      vTone = aTone; vKind = aKind; vWarm = aWarm; vMap = uv; vAt = position; vUp = normal;
      // Lamps that are not wanted shrink into their own middle.
      if (aKind.x > 12.5 && aKind.x < 14.5) transformed -= normal * aKind.w * (1.0 - (aKind.x < 13.5 ? smoothstep(0.0, 1.0, vState.y) : vWish.w));
      // Washing moves in the air of the fans, most at its lower end.
      if (aKind.x > 8.5 && aKind.x < 9.5) {
        vec3 d = normal * (normal.z + normal.x * 0.4 < 0.0 ? -1.0 : 1.0);
        float w = 1.0 - uv.y;
        transformed += d * w * w * (sin(uTime * 1.7 + position.x * 1.3 + position.z) * 0.16 + sin(uTime * 3.1 + position.x * 3.0) * 0.05) * aKind.z;
      }
      mat4 stands = modelMatrix;
      #ifdef USE_BATCHING
        stands = modelMatrix * batchingMatrix;
      #endif
      vLies = (stands * vec4(transformed, 1.0)).xyz;
      vLies.y -= stands[3].y; vSeed = mod(stands[3].x * 0.37 + stands[3].z * 0.11, 50.0);`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\n${NUMBERS}
      float cRough; float cMetal; float cHigh; vec3 cGlow;
      float hash1(float x) { return fract(sin(x * 91.17) * 4375.85); }
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9173.37); }
      float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
      const vec3 SAND = vec3(0.66, 0.27, 0.14);
      uniform sampler2D uPools; uniform float uReach; uniform float uSteady;`)
    .replace('#include <color_fragment>', `
      float k = floor(vKind.x + 0.5);
      vec3 tone = vTone.rgb;
      cRough = vTone.a; cMetal = vKind.w; cHigh = 0.0; cGlow = vec3(0.0);
      vec2 wide = fwidth(vMap);
      float level = vState.x; float gold = vState.y;
      float near = 1.0 - smoothstep(0.25, 0.8, max(wide.x, wide.y));
      float worn = soft(vAt.xz * 1.7 + vAt.y * 1.3) * 0.6 + soft(vAt.xy * 4.3 + vAt.z * 3.1) * 0.4;
      if (k == 1.0 || k == 7.0) {
        float row = floor(vMap.y);
        float x = vMap.x + 0.5 * mod(row, 2.0);
        vec2 id = vec2(floor(x), row); vec2 f = vec2(fract(x), fract(vMap.y));
        float r = hash2(id); float r2 = hash2(id + 7.7);
        if (k == 1.0) {
          // A brick is twice as long as it is high, has round corners, and no two are quite alike.
          vec2 e = min(f, 1.0 - f) * vec2(2.2, 1.0);
          float d = min(min(e.x, e.y), (e.x + e.y - 0.16) * 0.8);
          float in_ = mix(0.86, smoothstep(0.03, 0.12 + wide.y, d), near);
          vec3 b = tone * mix(0.82, 1.2, r); 
          b = mix(b, tone * vec3(0.62, 0.55, 0.6), step(0.86, r2) * 0.8);
          b = mix(b, tone * vec3(1.18, 1.34, 1.3), step(r2, 0.12) * 0.7);
          tone = mix(mix(tone, vec3(0.80, 0.55, 0.40), 0.6) * 0.8, b * (0.92 + 0.16 * worn), in_);
          cHigh = (smoothstep(0.0, 0.2, d) * 0.045 + r * 0.02) * near;
          cRough = mix(0.95, 0.74 + 0.2 * r, in_);
        } else {
          // Roof tiles hang over each other like the scales of a fish.
          vec2 c = vec2(f.x - 0.5, f.y);
          float edge = 0.62 - sqrt(max(0.0, 0.25 - c.x * c.x)) * 1.1;
          float under = smoothstep(-0.02, 0.05 + wide.y, edge - f.y);
          float r3 = mix(r, hash2(vec2(floor(x + 0.5), row - 1.0)), under);
          tone *= mix(0.8, 1.2, r3) * mix(1.0, 0.62, under * near) * mix(1.0, mix(1.14, 0.86, smoothstep(0.0, 1.0, f.y)), near);
          cHigh = (1.0 - under) * (1.0 - f.y) * 0.07 * near;
          cRough = 0.32 + 0.2 * r3;
        }
      } else if (k == 2.0) {
        vec2 f = abs(fract(vMap) - 0.5); vec2 id = floor(vMap);
        float line = smoothstep(0.46 - wide.x, 0.49, max(f.x, f.y)) * near;
        tone *= 0.85 + 0.3 * mod(id.x + id.y, 2.0);
        tone = mix(tone, vec3(0.42, 0.55, 0.72), line * 0.55);
        tone = mix(tone, vec3(0.5, 0.62, 0.78), smoothstep(0.03 + wide.y, 0.01, f.y) * 0.25 * near);
      } else if (k == 3.0) {
        vec2 p = vMap; float h = hash1(floor(vKind.y * 90.0 + 0.5) * 0.37 + floor(vSeed * 8.0 + 0.5) * 0.113);
        float lit = max(smoothstep(vKind.y * 0.8, vKind.y * 0.8 + 0.2, level), gold * 0.5);
        // Curtains at the sides, a cross of wood, here and there a plant, and somebody who walks past.
        float fold = 0.5 + 0.5 * sin(p.x * 34.0 + h * 9.0);
        float cloth = smoothstep(0.50, 0.56, abs(p.x) + 0.10 * p.y * p.y - 0.06 * sin(p.y * 3.0)) * step(0.25, h);
        vec3 dye = h < 0.5 ? vec3(0.92, 0.36, 0.2) : h < 0.75 ? vec3(0.95, 0.83, 0.62) : vec3(0.22, 0.62, 0.66);
        float wood = max(smoothstep(0.075, 0.05, abs(p.x)), smoothstep(0.075, 0.05, abs(p.y - 0.12))) * vKind.w * smoothstep(0.16, 0.05, max(wide.x, wide.y));
        float pot = h > 0.55 ? max(step(length((p - vec2(0.42, -0.86)) * vec2(1.0, 0.8)), 0.24), step(length(p - vec2(0.42 + 0.07 * sin(p.y * 9.0), -0.42)), 0.25)) : 0.0;
        float walk = (fract(uTime * 0.021 + h * 5.0) * 9.0 - 1.5);
        vec2 b = p - vec2(walk, -0.1);
        float body = max(step(length(b * vec2(1.0, 1.0) - vec2(0.0, 0.05)), 0.24), step(length(b * vec2(1.0, 0.42) + vec2(0.0, 0.36)), 0.38));
        // Guests stand behind the glass, one more for every household that has moved in.
        for (int i = 0; i < 3; i++) {
          float g1 = float(i);
          vec2 q = p - vec2(-0.5 + 0.5 * g1 + 0.06 * sin(uTime * (0.5 + 0.2 * g1) + h * 20.0), -0.22 - 0.16 * hash1(h * 3.0 + g1));
          body = max(body, step(0.16 + 0.3 * g1, vState.w) * max(step(length(q - vec2(0.0, 0.1)), 0.2), step(length(q * vec2(1.0, 0.5) + vec2(0.0, 0.32)), 0.3)));
        }
        float shade = mix(1.0, 0.18, max(pot, body * 0.85));
        vec3 warm = mix(vec3(1.0, 0.61, 0.30), vec3(1.0, 0.34, 0.03), gold);
        float middle = 1.0 - 0.5 * smoothstep(0.1, 1.35, length(p - vec2(0.0, -0.1)));
        vec3 inside = warm * mix(0.66, 1.75, gold) * (0.86 + 0.28 * hash1(h * 5.1)) * middle * shade;
        inside = mix(inside, warm * dye * (0.55 + 0.45 * fold) * mix(0.7, 1.6, gold), cloth * 0.85);
        cGlow = inside * lit * (1.0 - wood) * vKind.z;
        vec3 sleeps = mix(vec3(0.05, 0.085, 0.11), dye * 0.3 * (0.6 + 0.4 * fold), cloth);
        tone = mix(mix(tone * 0.35 + sleeps * 0.65, sleeps * 0.5, lit), vTone.rgb * 2.0, wood * 0.35);
        cRough = mix(0.12, 0.5, wood); cMetal = 0.0;
      } else if (k == 4.0) {
        cGlow = tone * vKind.z * (0.06 * uSteady + smoothstep(0.0, 0.3, level) * mix(1.0, 1.25, gold));
      } else if (k == 5.0) {
        cGlow = tone * vKind.z * (vKind.y > 0.5 && sin(uTime * 2.6 + vKind.y * 2.1) < 0.2 ? 0.08 : 1.0) * uSteady;
      } else if (k == 6.0) {
        float board = floor(vMap.x); float f = fract(vMap.x);
        float grain = soft(vec2(vMap.x * 5.0, vMap.y * 0.9 + board * 7.0));
        tone *= mix(0.78, 1.18, hash1(board + 3.3)) * (0.84 + 0.3 * grain);
        float gap = smoothstep(0.0, 0.07 + wide.x, min(f, 1.0 - f));
        tone *= mix(1.0, mix(0.45, 1.0, gap), near);
        cHigh = gap * 0.03 * near;
      } else if (k == 8.0) {
        vec2 f = fract(vMap); vec2 id = floor(vMap);
        float d = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
        float in_ = smoothstep(0.015, 0.05 + wide.x, d);
        tone *= mix(1.0, mix(0.9, 1.08, hash2(id)), near) * mix(1.0, mix(0.7, 1.0, in_), near);
        cHigh = in_ * 0.02 * near;
      } else if (k == 9.0) {
        tone *= 0.9 + 0.12 * sin(vAt.x * 9.0 + sin(vAt.y * 2.0));
      } else if (k == 10.0) {
        tone *= 0.72 + 0.5 * worn + 0.12 * vUp.y;
      } else if (k == 11.0) {
        float f = 0.5 + 0.5 * sin(uTime * 7.0 + vAt.x * 5.0) * sin(uTime * 4.3 + vAt.y * 6.0);
        cGlow = mix(tone, vec3(1.0, 0.75, 0.3), 0.5 * f) * vKind.z * (0.8 + 0.45 * f) * (0.05 + 0.95 * uSteady);
      } else if (k == 12.0) {
        float a = soft(vAt.xz * 0.9); float b = abs(soft(vec2(vAt.x * 0.8 + vAt.z, vAt.z * 0.7 - vAt.x * 0.3) * 1.9) - 0.5);
        tone = mix(tone, vec3(0.86, 0.95, 0.98), a * 0.5 + smoothstep(0.03, 0.0, b) * 0.6);
        cRough = 0.14; cGlow = tone * vec3(0.05, 0.13, 0.18) * uNight;
      } else if (k == 13.0 || k == 18.0) {
        // Small lamps on a string. Those of a golden house burn also by day.
        float on = k == 13.0 ? gold * (0.45 + 0.55 * max(uNight, 0.0)) : smoothstep(0.0, 0.4, level);
        cGlow = tone * vKind.z * on * (0.8 + 0.2 * sin(uTime * 1.9 + vKind.y * 40.0));
      } else if (k == 14.0) {
        float on = vKind.y < 0.5 ? vWish.x : vKind.y < 1.5 ? vWish.y : vWish.z;
        cGlow = vTone.rgb * mix(0.0, 1.9, on) * (0.55 + 0.45 * uNight);
        tone = mix(vec3(0.035, 0.03, 0.04), tone, on); cRough = 0.2; cMetal = 0.0;
      } else if (k == 15.0) {
        // Jars full of light. An empty one is only glass.
        float on = smoothstep(vKind.y - 0.04, vKind.y + 0.04, vState.w * 1.04) * mix(0.55, 1.0, uNight);
        float swim = 0.75 + 0.25 * sin(uTime * 1.3 + vKind.y * 31.0 + vAt.y * 3.0);
        // One looks through the glass at its edge, and into the light in its middle. Sparks climb in it.
        float deep = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float core = smoothstep(0.35, 0.95, deep) * smoothstep(0.0, 0.25, vMap.y) * smoothstep(1.0, 0.7, vMap.y);
        vec2 p = vec2(vMap.x * 9.0, vMap.y * 4.0 - uTime * 0.35 - vKind.y * 9.0);
        float spark = smoothstep(0.26, 0.06, length(fract(p) - 0.3 - 0.4 * hash2(floor(p) + vKind.y))) * smoothstep(0.35, 0.8, deep);
        cGlow = (tone * mix(0.25, 1.25, core) + vec3(1.0, 0.85, 0.45) * spark * 1.1) * vKind.z * on * swim * 0.62;
        tone = mix(vec3(0.42, 0.5, 0.5), vec3(0.55, 0.52, 0.34), on) * mix(1.0, 0.35, core); cRough = 0.06;
      } else if (k == 16.0) {
        float r = sin(vAt.x * 3.1 + uTime * 1.1 + sin(vAt.z * 2.3 + uTime * 0.7) * 1.4) * sin(vAt.z * 2.7 - uTime * 0.9);
        cHigh = r * 0.035; cRough = 0.06; tone *= 0.9 + 0.2 * r;
        cGlow = tone * (0.08 + 0.95 * smoothstep(0.1, 0.5, level)) * (1.0 + 0.35 * r) * vKind.z;
      } else if (k == 19.0) {
        // What came from Earth is made of smooth plates, with a thin seam between them and a rivet here and there.
        vec2 f = abs(fract(vMap) - 0.5); vec2 id = floor(vMap);
        vec2 e = (0.5 - f) / max(wide, 0.0005);
        float seam = 1.0 - smoothstep(0.6, 1.7, min(e.x, e.y));
        float thin = smoothstep(0.5, 0.1, max(wide.x, wide.y) * 6.0);
        tone *= (0.95 + 0.07 * hash2(id)) * (1.0 - 0.34 * seam * thin) * (0.95 + 0.08 * worn);
        cRough = mix(cRough, 0.8, seam * thin);
      } else if (k == 17.0) {
        // Thin glass shows only its rim, and a window that it mirrors.
        vec3 n = normalize(vNormal); float e = 1.0 - abs(dot(n, normalize(vViewPosition)));
        float spot = smoothstep(0.93, 0.97, dot(n, normalize(vec3(-0.45, 0.65, 0.6))));
        if (e < 0.66 && spot < 0.5) discard;
        tone = vec3(0.86, 0.95, 0.97); cRough = 0.1; cGlow = vec3(0.10, 0.12, 0.13) + vWarm.rgb;
      } else {
        tone *= 0.93 + 0.12 * worn;
      }
      // Dust lies on everything that looks up, and has been blown against the foot of every wall.
      float flat_ = smoothstep(0.25, 0.9, vUp.y);
      float dust = smoothstep(0.75, 0.0, vAt.y) * (0.2 + 0.35 * worn) * (k == 3.0 || k == 12.0 || k == 16.0 ? 0.0 : 1.0) * (1.0 - 0.4 * flat_);
      float much = vState.z * 1.25;
      dust = max(dust, smoothstep(1.02 - much, 1.35 - much, worn * 0.55 + 0.42 * flat_ + 0.2 * (1.0 - smoothstep(0.0, 4.0, vAt.y)) + 0.1));
      tone = mix(tone, SAND * (0.8 + 0.35 * worn), dust * 0.93);
      cRough = mix(cRough, 0.95, dust); cMetal *= 1.0 - dust; cGlow *= 1.0 - dust * 0.75;
      diffuseColor.rgb = tone;
      // Light from the windows and lamps of this house that falls on the house itself.
      vec3 falls = vWarm.rgb / max(vec3(0.02), 1.0 - vWarm.rgb) * smoothstep(0.0, 1.0, level) * mix(vec3(1.0), vec3(1.25, 0.95, 0.6), gold);
      float fire = uSteady * vWarm.a / max(0.02, 1.0 - vWarm.a) * (0.85 + 0.15 * sin(uTime * 7.0) * sin(uTime * 4.3));
      vec3 lies = texture2D(uPools, vLies.xz / (2.0 * uReach) + 0.5).rgb;
      lies *= lies * 9.0;
      float low = max(0.0, vLies.y);
      falls += lies * vec3(1.14, 0.9, 1.8) * (0.62 * max(0.0, vUp.y) * exp(-max(0.0, low - 0.5) * 1.6) + 0.34 * exp(-low * 0.75) * (1.0 - abs(vUp.y)));
      cGlow += tone * (falls + vec3(1.0, 0.36, 0.08) * fire);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cMetal;')
    .replace('#include <normal_fragment_maps>', `
      {
        vec3 px = dFdx(-vViewPosition); vec3 py = dFdy(-vViewPosition);
        vec3 r1 = cross(py, normal); vec3 r2 = cross(normal, px);
        float det = dot(px, r1);
        vec3 grad = sign(det) * (dFdx(cHigh) * r1 + dFdy(cHigh) * r2);
        vec3 bent = abs(det) * normal - grad;
        float long_ = dot(bent, bent);
        if (long_ > 1e-16) normal = bent / sqrt(long_);
      }`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = cGlow;');
};

/** Thin clear glass: one looks through it from the front, and sees it only at its edges and where the sun shines on it. "milk" is how much one sees of it everywhere. */
function clear(color: string, milk: number, edges: number, roughness: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = s => {
    s.uniforms.milk = { value: milk };
    s.uniforms.edges = { value: edges };
    s.fragmentShader = `uniform float milk; uniform float edges;\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `
    float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    vec3 sheen = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    outgoingLight = outgoingLight * (milk + edges * edge * edge * edge) + min(sheen, vec3(1.6)) * 0.35;
    diffuseColor.a = clamp(milk + edges * edge * edge * edge + max(sheen.r, sheen.g) * 0.2, 0.0, 0.8);
    #include <opaque_fragment>`);
  };
  return m;
}
export const clearGlass = clear('#d5f2f7', 0.05, 0.3, 0.09);
/** What the hall for supper is made of. */
export const foil = clear('#ffe9d2', 0.07, 0.55, 0.42);
