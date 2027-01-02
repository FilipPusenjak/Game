// Everything that drifts: dust behind wheels, dust under engines, sand that the wind drives along, smoke and sparks.
// All of it is one cloud of a few hundred soft patches, so that it costs one stroke of the brush.
import * as THREE from 'three';
import { AIR, U } from './air';
import type { Lamp } from './engine';
import { clouds } from './fx';
import { clamp, dice } from './noise';

interface Bit {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  size: number; grows: number; thick: number; flat: number; drag: number;
  life: number; old: number; spin: number; face: number; glow: number; dark: number;
  /** blown sand stays close to the ground */
  low?: number;
}
export type Give = Partial<Omit<Bit, 'old'>> & { x: number; y: number; z: number };
const ROOM = 420;
export class Smoke {
  mesh: THREE.Mesh;
  /** where the wind goes, in metres a second */
  wind = new THREE.Vector3();
  private bits: Bit[] = [];
  private at = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  private more = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  private tone = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 2), 2);
  private g = new THREE.InstancedBufferGeometry();
  private r = dice(77);
  private m: THREE.ShaderMaterial;
  constructor(private ground: (x: number, z: number) => number) {
    const g = this.g;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, a] of [['at', this.at], ['more', this.more], ['tone', this.tone]] as const) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...U, uMap: { value: clouds() }, uColor: { value: new THREE.Vector3(0.66, 0.44, 0.29) }, uLampAt: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uLampCol: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uSpotAt: { value: new THREE.Vector3() }, uSpotTo: { value: new THREE.Vector4(0, 0, 1, 0) } },
      vertexShader: /* glsl */`
        attribute vec4 at; attribute vec4 more; attribute vec2 tone; varying vec2 vUv; varying vec3 vAt; varying vec2 vMore; varying vec3 vR; varying vec3 vU; varying vec2 vTone;
        void main(){
          vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 q = position.xy; float s = sin(more.z), c = cos(more.z); vec2 t = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
          vUv = (q * 0.495 + 0.5 + vec2(mod(more.y, 2.0), floor(more.y / 2.0))) * 0.5; vR = r * c + u * s; vU = u * c - r * s; vMore = vec2(more.x, at.w); vTone = tone;
          vAt = at.xyz + (r * t.x + u * t.y * more.w) * at.w; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec3 vAt; varying vec2 vMore; varying vec3 vR; varying vec3 vU; varying vec2 vTone; uniform sampler2D uMap; uniform vec3 uColor; uniform vec3 uLampAt[3]; uniform vec3 uLampCol[3]; uniform vec3 uSpotAt; uniform vec4 uSpotTo; ${AIR}
        void main(){
          vec4 t = texture2D(uMap, vUv); float a = t.a * vMore.x; if (a < 0.003) discard;
          vec3 e = normalize(cameraPosition - vAt); vec3 n = normalize(vR * (t.r - 0.5) * 2.0 + vU * (t.g - 0.5) * 2.0 + e * 0.8);
          float c = dot(-e, uSunDir); vec3 light = uSunCol * (0.35 * clamp(dot(n, uSunDir) * 0.6 + 0.4, 0.0, 1.0) + hg(c, 0.6) * 1.4 * (1.0 - t.a * 0.6)) * landAt(vAt).r + uSkyCol * (0.55 + 0.45 * n.y);
          for (int i = 0; i < 3; i++) { vec3 d = uLampAt[i] - vAt; float l = dot(d, d); light += uLampCol[i] * (clamp(dot(n, normalize(d)) * 0.5 + 0.5, 0.0, 1.0)) / (l + vMore.y * vMore.y * 0.5 + 1.0); }
          vec3 s = vAt - uSpotAt; float sl = length(s); light += vec3(1.0, 0.93, 0.8) * uSpotTo.w * smoothstep(0.78, 0.95, dot(s / max(sl, 0.01), uSpotTo.xyz)) / (sl * sl * 0.5 + 8.0);
          // Close to the lens it fades, or one would fly through paper.
          a *= smoothstep(0.2, 1.0, length(cameraPosition - vAt) / (vMore.y * 1.3));
          vec3 col = uColor * (1.0 - 0.85 * vTone.y) * light; vec3 fire = mix(vec3(1.0, 0.2, 0.03), vec3(1.0, 0.72, 0.36), smoothstep(0.3, 1.0, vTone.x * t.a)) * vTone.x * vTone.x * 7.0 * t.a;
          gl_FragColor = vec4((through(col, vAt, cameraPosition) + fire * hazeTo(cameraPosition, vAt, 1.0)) * a, a * (1.0 - 0.7 * min(1.0, vTone.x)));
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  clear() { this.bits = []; }
  get count() { return this.bits.length; }
  puff(b: Give) {
    if (this.bits.length >= ROOM) { let k = 0; let most = 0; for (let i = 0; i < 12; i++) { const j = Math.floor(this.r() * this.bits.length); const o = this.bits[j].old / this.bits[j].life; if (o >= most) { most = o; k = j; } } this.bits.splice(k, 1); }
    this.bits.push({ vx: 0, vy: 0, vz: 0, size: 2, grows: 1, thick: 0.2, flat: 0.8, drag: 0.6, life: 3, old: 0, spin: (this.r() - 0.5) * 0.3, face: this.r() * 4, glow: 0, dark: 0, ...b });
  }
  chance() { return this.r(); }
  /** Sand that the wind drives past the camera. "much" from 0 to 1. */
  blow(eye: THREE.Vector3, much: number, dt: number) {
    const v = Math.hypot(this.wind.x, this.wind.z);
    if (v < 1 || much <= 0) return;
    let n = much * 46 * dt;
    while (n > 0) {
      if (this.r() > n--) break;
      const [a, far] = [this.r() * 6.28, 8 + this.r() ** 0.6 * 75];
      const x = eye.x + Math.cos(a) * far - this.wind.x * 1.2;
      const z = eye.z + Math.sin(a) * far - this.wind.z * 1.2;
      const size = 2.5 + this.r() * 8;
      this.puff({ x, y: this.ground(x, z) + size * 0.12, z, vx: this.wind.x * (0.7 + this.r() * 0.5), vz: this.wind.z * (0.7 + this.r() * 0.5), size, grows: 0.4, thick: (0.1 + this.r() * 0.2) * much, flat: 0.3, drag: 0, life: 3.4, low: size * 0.12 });
    }
  }
  /** One moment later. "spot" is a lamp that looks somewhere. */
  step(dt: number, eye: THREE.Vector3, lamps: Lamp[], spot?: { at: THREE.Vector3; to: THREE.Vector3; power: number }) {
    const d = Math.min(dt, 0.1);
    this.bits = this.bits.filter(b => (b.old += d) < b.life);
    for (const b of this.bits) {
      const k = Math.min(1, b.drag * d);
      b.vx += (this.wind.x - b.vx) * k; b.vz += (this.wind.z - b.vz) * k; b.vy -= b.vy * k;
      b.x += b.vx * d; b.y += b.vy * d; b.z += b.vz * d;
      b.size += b.grows * d;
      b.spin += d * 0.05;
      if (b.low !== undefined) b.y = this.ground(b.x, b.z) + b.low;
    }
    const far = (b: Bit) => (b.x - eye.x) ** 2 + (b.y - eye.y) ** 2 + (b.z - eye.z) ** 2;
    this.bits.sort((a, b) => far(b) - far(a));
    this.bits.forEach((b, i) => {
      const t = b.old / b.life;
      this.at.setXYZW(i, b.x, b.y, b.z, b.size);
      this.more.setXYZW(i, b.thick * clamp(t * 7) * clamp((1 - t) * 1.6), Math.floor(b.face), b.spin * 5, b.flat);
      this.tone.setXY(i, b.glow * (1 - t) ** 2, b.dark);
    });
    this.g.instanceCount = this.bits.length;
    this.at.needsUpdate = this.more.needsUpdate = this.tone.needsUpdate = true;
    const u = this.m.uniforms;
    for (let i = 0; i < 3; i++) { const l = lamps[i]; (u.uLampCol.value[i] as THREE.Vector3).set(0, 0, 0); if (l) { u.uLampAt.value[i].copy(l.at); u.uLampCol.value[i].set(...l.color).multiplyScalar(l.power * 0.06); } }
    if (spot) { u.uSpotAt.value.copy(spot.at); u.uSpotTo.value.set(spot.to.x, spot.to.y, spot.to.z, spot.power); } else u.uSpotTo.value.w = 0;
  }
}
