// The dust devil: a twisting column of sand that leans, hesitates and thinks, with paper and washing that fly round in it.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../rules/noise';
import { V, type World } from '../world';

const JOINTS = 14;
const SIDES = 44;
const RINGS = 40;
const SCRAPS = 120;
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const C = new THREE.Color();
/** How wide it is at a height from 0 to 1: a thin foot, and then it opens like a flower. */
const wideAt = (v: number) => 1.5 + 3.4 * v + 10.5 * v ** 2.1;

const WIDE = `float wideAt(float v) { return 1.5 + 3.4 * v + 10.5 * pow(v, 2.1); }`;
const SPINE = `
  uniform vec2 uSpine[${JOINTS}];
  vec2 spineAt(float v) { float f = clamp(v, 0.0, 1.0) * ${JOINTS - 1}.0; int i = int(min(floor(f), ${JOINTS - 2}.0)); float k = f - float(i);
    vec2 a = uSpine[max(i - 1, 0)], b = uSpine[i], c = uSpine[i + 1], d = uSpine[min(i + 2, ${JOINTS - 1})];
    return b + 0.5 * k * (c - a + k * (2.0 * a - 5.0 * b + 4.0 * c - d + k * (3.0 * (b - c) + d - a))); }`;

/** Three skins, one inside the other, that turn with different speeds. */
function skins(): THREE.BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const first = at.length / 3;
    for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= SIDES; i++) at.push(i / SIDES, (j / RINGS) ** 1.25, layer);
    for (let j = 0; j < RINGS; j++) for (let i = 0; i < SIDES; i++) {
      const a = first + j * (SIDES + 1) + i;
      index.push(a, a + 1, a + SIDES + 1, a + 1, a + SIDES + 2, a + SIDES + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

interface Piece { kind: 'line' | 'flies' | 'worn' | 'falls' | 'lies' | 'home'; from: THREE.Vector3; to: THREE.Vector3; turn: number; t: number; hangs: THREE.Vector3; hangTurn: number; seed: number; size: number }

export class DustDevil {
  x: number;
  z: number;
  /** how much of it there is, 0 to 1 */
  much = 0;
  /** what it feels like: 0 tired and small, 1 as usual, 2 wild */
  mood = 1;
  /** it leans this way, in metres at its top */
  lean = V(0, 0, 0);
  /** how many metres high it is. Seen from above it makes itself small, so that one sees all of it */
  tall = 90;
  private high = 1;
  private spin = 0;
  private spine: THREE.Vector2[];
  private speeds: THREE.Vector2[];
  private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private shade: THREE.InstancedMesh;
  private scraps: THREE.InstancedMesh;
  private own: { a: number; v: number; up: number; r: number; s: number }[] = [];
  private foot: number;
  private sand = 0;

  constructor(private w: World, at: { x: number; z: number }) {
    this.x = at.x;
    this.z = at.z;
    this.foot = w.land.at(at.x, at.z);
    this.spine = Array.from({ length: JOINTS }, () => new THREE.Vector2(at.x, at.z));
    this.speeds = this.spine.map(() => new THREE.Vector2());
    this.mesh = new THREE.Mesh(skins(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, forceSinglePass: true,
      uniforms: { uSpine: { value: this.spine }, uFoot: { value: 0 }, uHigh: { value: 90 }, uWide: { value: 1 }, uSpin: { value: 0 }, uTime: { value: 0 }, uMuch: { value: 0 }, uSun: { value: V(0, 1, 0) }, uLight: { value: new THREE.Color() }, uDark: { value: new THREE.Color() } },
      vertexShader: `
        ${SPINE} ${WIDE}
        uniform float uFoot, uHigh, uWide, uSpin, uTime;
        varying vec3 vOut; varying vec3 vSee; varying vec3 vQ;
        void main() {
          float a = position.x * 6.28318; float v = position.y; float l = position.z;
          float r = wideAt(v) * uWide * (0.55 + 0.3 * l);
          r *= 1.0 + 0.13 * sin(a * 2.0 + v * 11.0 - uSpin * 1.3 + l * 2.0) + 0.07 * sin(a * 3.0 - v * 23.0 - uSpin * 2.0);
          // Its foot throws sand to all sides.
          r += (1.2 + 1.6 * l) * exp(-v * 55.0);
          vec2 c = spineAt(v);
          vec3 at = vec3(c.x + sin(a) * r, uFoot + v * uHigh, c.y + cos(a) * r);
          vOut = vec3(sin(a), 0.0, cos(a)); vSee = at - cameraPosition; vQ = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: `
        uniform float uSpin, uTime, uMuch; uniform vec3 uSun, uLight, uDark;
        varying vec3 vOut; varying vec3 vSee; varying vec3 vQ;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // Noise that closes round the column.
        float cloud(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float a = mod(i.x, n), b = mod(i.x + 1.0, n);
          return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.0)), hash(vec2(b, i.y + 1.0)), f.x), f.y); }
        void main() {
          float v = vQ.y; float l = vQ.z;
          // Every streak climbs round and round.
          float turn = vQ.x + v * (2.6 - 0.5 * l) - uSpin * (0.16 - 0.03 * l);
          float up = v * 15.0 - uTime * 1.1;
          float n = cloud(vec2(turn * 7.0, up + l * 9.0), 7.0) * 0.55 + cloud(vec2(turn * 17.0, up * 2.6 + l * 5.0), 17.0) * 0.3 + cloud(vec2(turn * 41.0, up * 5.0), 41.0) * 0.15;
          float band = 0.5 + 0.5 * sin((turn * 2.0 + v * 2.0) * 6.28318);
          vec3 see = normalize(vSee);
          float face = abs(dot(normalize(vec3(see.x, 0.0, see.z)), vOut));
          float a = smoothstep(0.30, 0.78, n * 0.8 + band * 0.24) * smoothstep(0.0, 0.34, face) * (1.25 - 0.55 * face);
          a *= (1.0 - smoothstep(0.55, 1.0, v)) * mix(0.95, 0.62, smoothstep(0.0, 0.35, v)) * (0.72 - 0.1 * l);
          // Right in front of the eye it is only mist.
          a *= uMuch * smoothstep(12.0, 58.0, length(vSee));
          float lit = smoothstep(-0.55, 0.75, dot(vOut, normalize(vec3(uSun.x, 0.0, uSun.z))));
          // Dark threads wind round it, so that one sees how it turns.
          float thread = smoothstep(0.25, 0.7, n * 0.65 + band * 0.35);
          // Looking towards the sun, the sand in between shines.
          float through = pow(max(dot(see, uSun), 0.0), 3.0);
          vec3 c = mix(uDark * mix(0.62, 1.0, thread), uLight * mix(0.7, 1.08, thread), lit * (0.45 + 0.55 * n)) + uLight * through * 0.9;
          gl_FragColor = vec4(c, clamp(a, 0.0, 0.93));
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    // Nobody sees this one, but it throws the long shadow.
    this.shade = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), JOINTS - 1);
    this.shade.frustumCulled = false;
    this.shade.castShadow = true;
    const paper = new THREE.PlaneGeometry(1, 1.35, 1, 2);
    const p = paper.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.24 * Math.cos(p.getY(i) * 2.2));
    paper.computeVertexNormals();
    this.scraps = new THREE.InstancedMesh(paper, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.8, side: THREE.DoubleSide }), SCRAPS);
    this.scraps.frustumCulled = false;
    const tints = ['#fff3df', '#fff3df', '#ffe0b0', '#4fb7b0', '#e9673b', '#fff3df'];
    for (let i = 0; i < SCRAPS; i++) {
      this.own.push({ a: Math.random() * 6.28, v: Math.random(), up: 0.03 + Math.random() * 0.05, r: 0.55 + Math.random() * 0.75, s: 0.35 + Math.random() * 0.5 });
      this.scraps.setColorAt(i, C.set(tints[i % tints.length]));
    }
    w.scene.add(this.mesh, this.shade, this.scraps);
  }
  /** The middle of it at a height from 0 to 1. */
  middle(v: number, to = V(0, 0, 0)) {
    const f = clamp(v) * (JOINTS - 1);
    const i = Math.min(JOINTS - 2, Math.floor(f));
    const [a, b] = [this.spine[i], this.spine[i + 1]];
    return to.set(mix(a.x, b.x, f - i), this.foot + clamp(v) * this.tall * this.high, mix(a.y, b.y, f - i));
  }
  /** A place that flies round in it. */
  round(v: number, a: number, r: number, to = V(0, 0, 0)) {
    this.middle(v, to);
    const far = wideAt(v) * r * (0.8 + 0.2 * this.mood);
    to.x += Math.sin(a) * far;
    to.z += Math.cos(a) * far;
    return to;
  }
  get turned() { return this.spin; }

  move(dt: number, time: number) {
    const { w } = this;
    this.high += (mix(0.72, 1.1, this.mood / 2) - this.high) * Math.min(1, dt * 1.4);
    this.spin += dt * mix(4.2, 9.5, this.mood / 2);
    this.foot += (w.land.at(this.x, this.z) - this.foot) * Math.min(1, dt * 7);
    // Every joint runs after the one below it, so the top comes late, and overshoots when the foot stops.
    this.spine[0].set(this.x, this.z);
    for (let i = 1; i < JOINTS; i++) {
      const k = i / (JOINTS - 1);
      const sway = 1.5 + 2.2 * k;
      const wantX = this.spine[i - 1].x + (this.lean.x / JOINTS) * 2 * k + Math.sin(time * 1.5 + i * 0.75) * sway * 0.5;
      const wantZ = this.spine[i - 1].y + (this.lean.z / JOINTS) * 2 * k + Math.cos(time * 1.2 + i * 0.9) * sway * 0.5;
      const [p, v] = [this.spine[i], this.speeds[i]];
      v.x += ((wantX - p.x) * 46 - v.x * 7.5) * dt;
      v.y += ((wantZ - p.y) * 46 - v.y * 7.5) * dt;
      p.x += v.x * dt;
      p.y += v.y * dt;
    }
    const u = this.mesh.material.uniforms;
    u.uFoot.value = this.foot - 0.2;
    u.uHigh.value = this.tall * this.high;
    u.uWide.value = 0.8 + 0.2 * this.mood;
    u.uSpin.value = this.spin;
    u.uTime.value = time;
    u.uMuch.value = this.much;
    u.uSun.value.copy(w.stage.sunDir);
    const day = smooth(0.02, 0.3, w.stage.sunDir.y);
    u.uLight.value.set('#ffc489').multiplyScalar(mix(0.5, 1.5, day));
    u.uDark.value.set('#a4583d').multiplyScalar(mix(0.35, 0.72, day));
    this.mesh.visible = this.shade.visible = this.scraps.visible = this.much > 0.01;
    if (!this.mesh.visible) return;
    const [a, b] = [V(0, 0, 0), V(0, 0, 0)];
    for (let i = 0; i < JOINTS - 1; i++) {
      this.middle(i / (JOINTS - 1), a);
      this.middle((i + 1) / (JOINTS - 1), b);
      const long = b.distanceTo(a);
      const r = wideAt((i + 0.5) / JOINTS) * 0.55 * this.much * (1 - smooth(0.6, 1, i / JOINTS) * 0.7);
      this.shade.setMatrixAt(i, M.compose(a, Q.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()), V(r, long, r)));
    }
    this.shade.instanceMatrix.needsUpdate = true;
    this.own.forEach((s, i) => {
      s.v += s.up * dt * (0.5 + this.mood * 0.6);
      if (s.v > 0.9) { s.v = 0; s.r = 0.55 + Math.random() * 0.75; }
      s.a += (dt * (6.5 - s.v * 3.6) * (0.5 + this.mood * 0.5)) / s.r ** 0.5;
      this.round(s.v, s.a, s.r, a);
      a.y += Math.sin(time * 2 + i) * 0.8;
      const size = s.s * this.much * smooth(0, 0.06, s.v) * (1 - smooth(0.75, 0.9, s.v)) * 1.5;
      this.scraps.setMatrixAt(i, M.compose(a, Q.setFromEuler(E.set(time * (2 + (i % 5)) + i, s.a + 1.57, Math.sin(time * 3 + i))), V(size, size, size)));
    });
    this.scraps.instanceMatrix.needsUpdate = true;
    // Sand that its foot throws up.
    for (this.sand += dt * this.much * mix(20, 70, this.mood / 2); this.sand > 1; this.sand--) {
      const q = Math.random() * 6.283;
      const r = 1.5 + Math.random() * 2.5;
      const go = 5 + Math.random() * 6 * this.mood;
      w.dust.puff({ at: V(this.x + Math.sin(q) * r, this.foot + 0.4, this.z + Math.cos(q) * r), speed: V(Math.cos(q) * go + Math.sin(q) * 2.4, 1.2 + Math.random() * 4, -Math.sin(q) * go + Math.cos(q) * 2.4), spread: 1, size: 1.6, grows: 4.5, life: 1.3, a: 0.3, color: Math.random() < 0.5 ? '#eba877' : '#d08a60', drag: 1.3 });
    }
  }
  remove() {
    for (const m of [this.mesh, this.shade, this.scraps]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      if (m instanceof THREE.InstancedMesh) m.dispose();
    }
  }
}

// ---------- washing ----------

const LONG = 8.4;
const HIGH = 2.9;
/** A shirt with short sleeves, as flat as washing. */
function shirt(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0);
  s.quadraticCurveTo(0, -0.16, 0.22, 0);
  for (const [x, y] of [[0.5, -0.06], [0.95, -0.46], [0.72, -0.68], [0.5, -0.5], [0.54, -1.5], [-0.54, -1.5], [-0.5, -0.5], [-0.72, -0.68], [-0.95, -0.46], [-0.5, -0.06]]) s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 4 });
  return g;
}
/** Nadia's lines. What hangs on them can fly away, lie in the sand, and come back. */
export class Washing {
  pieces: Piece[] = [];
  private poles: THREE.InstancedMesh;
  private ropes: THREE.InstancedMesh;
  private cloth: THREE.InstancedMesh;
  private time = { value: 0 };
  constructor(private w: World, lines: { x: number; z: number; turn: number; many: number }[]) {
    const wood = new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.9 });
    this.poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, HIGH + 0.3, 7).translate(0, HIGH / 2, 0), wood, lines.length * 2);
    this.ropes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, LONG, 4).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#fff3df', roughness: 0.9 }), lines.length);
    const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.85 });
    m.onBeforeCompile = s => {
      s.uniforms.time = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float down = -position.y; float own = float(gl_InstanceID) * 2.1;
        transformed.z += down * (0.22 * sin(time * 4.2 + own + position.x * 2.0) + 0.16 * sin(time * 7.1 + own * 1.3 + down * 3.0));`);
    };
    const many = lines.reduce((n, l) => n + l.many, 0);
    this.cloth = new THREE.InstancedMesh(shirt(), m, Math.max(1, many));
    const tints = ['#fff3df', '#e9673b', '#4fb7b0', '#ffc15a', '#f2b8a0'];
    lines.forEach((l, k) => {
      const [c, s] = [Math.cos(l.turn), -Math.sin(l.turn)];
      for (const side of [-1, 1]) {
        const [x, z] = [l.x + (c * side * LONG) / 2, l.z + (s * side * LONG) / 2];
        this.poles.setMatrixAt(k * 2 + (side > 0 ? 1 : 0), M.makeTranslation(x, w.land.at(x, z), z));
      }
      const y = w.land.at(l.x, l.z) + HIGH;
      this.ropes.setMatrixAt(k, M.compose(V(l.x, y, l.z), Q.setFromEuler(E.set(0, l.turn, 0)), V(1, 1, 1)));
      for (let i = 0; i < l.many; i++) {
        const off = ((i + 0.5) / l.many - 0.5) * LONG * 0.92;
        const hangs = V(l.x + c * off, y, l.z + s * off);
        this.cloth.setColorAt(this.pieces.length, C.set(tints[(i + k * 2) % tints.length]));
        this.pieces.push({ kind: 'line', from: hangs.clone(), to: hangs.clone(), hangs, hangTurn: l.turn, turn: l.turn, t: 0, seed: this.pieces.length, size: 0.72 + ((i * 7 + k) % 4) * 0.07 });
      }
    });
    for (const q of [this.poles, this.ropes, this.cloth]) { q.castShadow = true; q.frustumCulled = false; }
    w.scene.add(this.poles, this.ropes, this.cloth);
  }
  private change(p: Piece, kind: Piece['kind'], to?: { x: number; z: number }) {
    p.kind = kind;
    p.t = 0;
    if (to) p.to.set(to.x, this.w.land.at(to.x, to.z) + 0.35, to.z);
  }
  /** It puts on everything that hangs on this line. */
  take(line: number) { this.pieces.forEach((p, i) => { if (p.kind === 'line' && Math.floor(i / 5) === line) this.change(p, 'flies'); }); }
  fall(to: { x: number; z: number }) { const p = this.pieces.find(q => q.kind === 'worn') ?? this.pieces.find(q => q.kind === 'flies'); if (p) this.change(p, 'falls', to); }
  /** The one that lies nearest to this place is picked up. */
  pick(at: { x: number; z: number }) {
    const near = (p: Piece) => Math.hypot(p.to.x - at.x, p.to.z - at.z);
    const p = this.pieces.filter(q => q.kind === 'lies' || q.kind === 'falls').sort((a, b) => near(a) - near(b))[0];
    if (p) this.change(p, 'home');
  }
  /** Everything that is back hangs on its line again. */
  hang() { for (const p of this.pieces) if (p.kind === 'home') this.change(p, 'line'); }

  /** These many pieces are not on any line any more. */
  miss(many: number) { this.pieces.slice(0, many).forEach(p => { p.kind = 'home'; p.t = 9; }); }

  move(dt: number, time: number, devil: DustDevil | null, rover: { x: number; y: number; z: number }) {
    this.time.value = time;
    const turned = devil?.turned ?? 0;
    let worn = 0;
    this.pieces.forEach((p, i) => {
      p.t += dt;
      const at = V(0, 0, 0);
      let size = p.size;
      const wild = Q.setFromEuler(E.set(Math.sin(time * 2.3 + p.seed) * 0.8, turned * 0.55 + p.seed * 1.3 + 1.57, Math.sin(time * 1.7 + p.seed * 2) * 0.9)).clone();
      const round = () => { const v = 0.1 + ((p.seed * 0.37) % 1) * 0.24 + Math.sin(time * 0.6 + p.seed) * 0.03; return devil ? devil.round(v, turned * 0.55 + p.seed * 1.3, 1.35, V(0, 0, 0)) : p.hangs; };
      if (p.kind === 'line') { at.copy(p.hangs); Q.setFromEuler(E.set(0, p.hangTurn, 0)); }
      else if (p.kind === 'flies' || p.kind === 'worn') {
        const k = p.kind === 'worn' ? 1 : smooth(0, 1, p.t / 1.3 - (i % 5) * 0.12);
        if (k >= 1) p.kind = 'worn';
        at.copy(p.hangs).lerp(round(), k);
        at.y += Math.sin(k * Math.PI) * 6;
        size *= mix(1, 3.3, k);
        Q.copy(wild);
        p.from.copy(at);
        worn++;
      } else if (p.kind === 'falls' || p.kind === 'lies') {
        const k = clamp(p.t / 2.2);
        if (k >= 1) p.kind = 'lies';
        at.copy(p.from).lerp(p.to, smooth(0, 1, k));
        at.x += Math.sin(k * 9) * (1 - k) * 3;
        size *= mix(3.3, 1.9, k);
        Q.copy(wild).slerp(new THREE.Quaternion().setFromEuler(E.set(-1.45, p.seed, 0, 'YXZ')), smooth(0.6, 1, k));
        if (k >= 1) at.y += 0.25 + 0.2 * Math.sin(time * 3 + p.seed);
      } else {
        const k = clamp(p.t / 0.45);
        at.copy(p.to).lerp(V(rover.x, rover.y + 2, rover.z), k);
        at.y += Math.sin(k * Math.PI) * 2.5;
        size *= 1.9 * (1 - k) + 0.0001;
        Q.copy(wild);
      }
      this.cloth.setMatrixAt(i, M.compose(at, Q, V(size, size, size)));
    });
    this.cloth.instanceMatrix.needsUpdate = true;
    return worn;
  }
  remove() {
    for (const m of [this.poles, this.ropes, this.cloth]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
  }
}
