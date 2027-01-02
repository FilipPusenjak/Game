// Dust, smoke, steam and sparks, the marks that wheels leave, and the great storm.
import * as THREE from 'three';
import type { Land } from '../rules/land';
import { AHEAD } from '../rules/drive';
import { luck } from '../rules/noise';
import { AIR } from './air';

const SPRITE = {
  vertexShader: `
    attribute float size; attribute vec4 tint; varying vec4 vTint; varying float vTurn; uniform float high;
    #include <fog_pars_vertex>
    void main(){
      vTint = tint; vTurn = fract(position.x * 7.1 + position.z * 3.7) * 0.0 + size;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = min(size * high / max(0.1, -mvPosition.z), 900.0);
      // It lies a little nearer than its middle, or the ground would cut it off with a straight line.
      float far = -mvPosition.z;
      vec4 front = projectionMatrix * vec4(mvPosition.xyz * (1.0 - min(size * 0.55, far * 0.5) / max(0.1, far)), 1.0);
      gl_Position.z = front.z / front.w * gl_Position.w;
      vTint.a *= smoothstep(1.5, 16.0, -mvPosition.z);
      #include <fog_vertex>
    }`,
  fragmentShader: `
    varying vec4 vTint; varying float vTurn; uniform sampler2D map;
    #include <fog_pars_fragment>
    void main(){
      float a = texture2D(map, gl_PointCoord).r * vTint.a;
      if (a < 0.004) discard;
      gl_FragColor = vec4(vTint.rgb, a);
      #include <fog_fragment>
    }`,
};

let puffPicture: THREE.Texture | null = null;
/** A soft, slightly lumpy spot. */
export function puffTexture(): THREE.Texture {
  if (puffPicture) return puffPicture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000';
  x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = 'lighter';
  const roll = luck(12);
  for (let i = 0; i < 26; i++) {
    const a = roll() * 6.283;
    const r = roll() * 30;
    const s = 15 + roll() * 20;
    const g = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s);
    g.addColorStop(0, 'rgba(255,255,255,.17)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  puffPicture = new THREE.CanvasTexture(c);
  return puffPicture;
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; grows: number; falls: number; drag: number; lit: number; r: number; g: number; b: number; a: number }
export interface Puff { at: THREE.Vector3; speed?: THREE.Vector3; spread?: number; n?: number; size?: number; grows?: number; life?: number; color?: string; a?: number; falls?: number; drag?: number; /** how bright it stays by night, 0 to 1 */ lit?: number }

const MANY = 1700;
/** All small things that fly about share one cloud of points. */
export class Dust {
  points: THREE.Points;
  private bits: Bit[] = [];
  private pos = new Float32Array(MANY * 3);
  private size = new Float32Array(MANY);
  private tint = new Float32Array(MANY * 4);
  private c = new THREE.Color();
  uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, high: { value: 900 } }]);
  constructor() {
    this.uniforms.map.value = puffTexture();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...SPRITE, uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }
  puff({ at, speed, spread = 1, n = 1, size = 1, grows = 1.5, life = 1.5, color = '#d98a5f', a = 0.5, falls = 0, drag = 1, lit = 0 }: Puff) {
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      if (this.bits.length >= MANY) this.bits.shift();
      const rx = (Math.random() - 0.5) * 2;
      const ry = (Math.random() - 0.5) * 2;
      const rz = (Math.random() - 0.5) * 2;
      const k = 0.7 + Math.random() * 0.6;
      const shade = 0.88 + Math.random() * 0.24;
      this.bits.push({
        x: at.x + rx * spread * 0.3, y: at.y + Math.abs(ry) * spread * 0.1, z: at.z + rz * spread * 0.3,
        vx: (speed?.x ?? 0) + rx * spread, vy: (speed?.y ?? 0) + ry * spread * 0.5, vz: (speed?.z ?? 0) + rz * spread,
        age: 0, life: life * k, size: size * k, grows, falls, drag, lit, r: this.c.r * shade, g: this.c.g * shade, b: this.c.b * shade, a,
      });
    }
  }
  move(dt: number, land: Pick<Land, 'at'>, high: number, light: number) {
    this.uniforms.high.value = high;
    let k = 0;
    this.bits = this.bits.filter(b => {
      b.age += dt;
      if (b.age >= b.life) return false;
      const slow = Math.max(0, 1 - b.drag * dt);
      b.vx *= slow;
      b.vz *= slow;
      b.vy = (b.vy - b.falls * dt) * slow;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const g = land.at(b.x, b.z);
      if (b.y < g) { b.y = g; b.vy = Math.abs(b.vy) * 0.3; }
      const t = b.age / b.life;
      this.pos.set([b.x, b.y, b.z], k * 3);
      this.size[k] = b.size + b.grows * b.age;
      const l = Math.max(light, b.lit);
      this.tint.set([b.r * l, b.g * l, b.b * l, b.a * Math.min(1, t * 8) * (1 - t)], k * 4);
      k++;
      return true;
    });
    const g = this.points.geometry;
    g.setDrawRange(0, k);
    for (const name of ['position', 'size', 'tint']) g.attributes[name].needsUpdate = true;
  }
}

/** Two dark lines behind the rover that stay for a while. */
export class Tracks {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private fade: Float32Array;
  private k = 0;
  private last: { x: number; z: number } | null = null;
  private joined = false;
  constructor(private many = 900) {
    this.pos = new Float32Array(many * 2 * 4 * 3);
    this.fade = new Float32Array(many * 2 * 4);
    const index: number[] = [];
    for (let i = 0; i < many * 2; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('fade', new THREE.BufferAttribute(this.fade, 1));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      vertexShader: 'attribute float fade; varying float vF; varying float vD; void main(){ vF = fade; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float vF; varying float vD; void main(){ gl_FragColor = vec4(mix(vec3(1.0), vec3(0.42, 0.34, 0.33), min(1.0, vF) * 0.75 * smoothstep(170.0, 60.0, vD)), 1.0); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  add(x: number, z: number, land: Land, deep: number) {
    const l = this.last;
    if (l) {
      const dx = x - l.x;
      const dz = z - l.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.7) return;
      if (d < 4 && deep > 0) {
        const nx = dz / d;
        const nz = -dx / d;
        for (const side of [-1, 1]) {
          const i = (this.k * 2 + (side + 1) / 2) * 4;
          const q = (px: number, pz: number, v: number) => this.pos.set([px, land.at(px, pz) + 0.07, pz], (i + v) * 3);
          q(l.x + nx * (side * 1.62 - 0.3), l.z + nz * (side * 1.62 - 0.3), 0);
          q(l.x + nx * (side * 1.62 + 0.3), l.z + nz * (side * 1.62 + 0.3), 1);
          q(x + nx * (side * 1.62 - 0.3), z + nz * (side * 1.62 - 0.3), 2);
          q(x + nx * (side * 1.62 + 0.3), z + nz * (side * 1.62 + 0.3), 3);
          // Each piece begins exactly where the one before it ended, so that no seams show.
          const before = (((this.k + this.many - 1) % this.many) * 2 + (side + 1) / 2) * 4;
          if (this.joined) this.pos.copyWithin(i * 3, (before + 2) * 3, (before + 4) * 3);
          this.fade.fill(deep, i, i + 4);
        }
        this.joined = true;
        this.k = (this.k + 1) % this.many;
        this.mesh.geometry.attributes.position.needsUpdate = true;
        this.mesh.geometry.attributes.fade.needsUpdate = true;
      } else this.joined = false;
    }
    this.last = { x, z };
  }
  lift() { this.last = null; this.joined = false; }
}

/** A wall of dust, higher than the hills. It is a crowd of large soft spots that roll over each other. */
export class Storm {
  group = new THREE.Group();
  private uniforms: Record<string, THREE.IUniform>;
  private bolt: THREE.PointLight;
  private next = 3;
  private glow = 0;
  lightning = false;
  constructor() {
    const roll = luck(99);
    const n = 820;
    const plane = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.attributes.position = plane.attributes.position;
    g.attributes.uv = plane.attributes.uv;
    const where = new Float32Array(n * 3);
    const how = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const high = roll() * (0.35 + 0.65 * roll());
      const deep = roll();
      where.set([(roll() - 0.5) * 900, 4 + high * 250, -deep * 150 + high * 34], i * 3);
      how.set([54 + roll() * 84, roll() * 6.28, (roll() - 0.5) * 0.9, roll()], i * 4);
    }
    g.setAttribute('where', new THREE.InstancedBufferAttribute(where, 3));
    g.setAttribute('how', new THREE.InstancedBufferAttribute(how, 4));
    g.instanceCount = n;
    this.uniforms = { map: { value: puffTexture() }, time: { value: 0 }, uAir: { value: AIR }, glow: { value: 0 }, show: { value: 1 }, light: { value: 1 }, eye: { value: new THREE.Vector3() } };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: `
        attribute vec3 where; attribute vec4 how; uniform float time; varying vec2 vLow; varying vec2 vUv; varying float vHigh; varying float vShade; varying float vNear; varying float vOut;
        void main(){
          float a = how.y + time * how.z;
          vec3 c = where;
          c.y += sin(time * 0.6 + how.y) * 7.0; c.x += sin(time * 0.35 + how.y * 2.0) * 9.0; c.z += cos(time * 0.5 + how.y) * 7.0;
          vec4 p = modelViewMatrix * vec4(c, 1.0);
          vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * how.x;
          p.xy += q;
          vUv = uv; vShade = how.w; vHigh = clamp((c.y + q.y * 0.4) / 250.0, 0.0, 1.0);
          vNear = smoothstep(6.0, 60.0, -p.z); vOut = smoothstep(430.0, 300.0, abs(where.x));
          // A spot close by fades towards the ground, or one would see where the ground cuts it off.
          vLow = vec2((c.y + q.x * viewMatrix[1][0] + q.y * viewMatrix[1][1]) / 30.0, smoothstep(190.0, 330.0, -p.z));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 vLow; varying vec2 vUv; varying float vHigh; varying float vShade; varying float vNear; varying float vOut; uniform sampler2D map; uniform float glow; uniform float show; uniform float light; uniform vec4 uAir[10];
        void main(){
          float a = texture2D(map, vUv).r * (0.95 - 0.55 * vHigh) * vNear * vOut * show * mix(smoothstep(0.02, 1.0, vLow.x), 1.0, vLow.y);
          if (a < 0.01) discard;
          float up = texture2D(map, vUv + vec2(0.0, 0.16)).r;
          float lit = clamp(0.5 + (texture2D(map, vUv).r - up) * 1.5, 0.0, 1.0);
          vec3 c = mix(vec3(0.17, 0.042, 0.016), vec3(0.72, 0.235, 0.085), vHigh * 0.55 + lit * 0.36 + vShade * 0.12) * light;
          // Whoever stands in the storm sees no wall any more, only air that is as red as everything else.
          c = mix(c, uAir[1].rgb * (0.72 + 0.34 * lit + 0.2 * vShade), uAir[0].w * 0.75);
          c += vec3(1.0, 0.72, 0.5) * glow * (0.25 + vShade * 0.5);
          gl_FragColor = vec4(c, a);
        }`,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    this.group.add(mesh);
    this.bolt = new THREE.PointLight('#ffd9b0', 0, 500, 1);
    this.group.add(this.bolt);
    this.group.rotation.y = Math.atan2(AHEAD.x, AHEAD.z);
    this.group.visible = false;
  }
  /** "front" is how far the wall still is from the town. */
  move(front: number, time: number, dt: number, show: number, light: number) {
    this.group.visible = show > 0;
    if (show <= 0) return;
    this.group.position.set(-AHEAD.x * front, 0, -AHEAD.z * front);
    this.uniforms.time.value = time;
    this.uniforms.show.value = show;
    this.uniforms.light.value = light;
    this.lightning = false;
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 1.6 + Math.random() * 4.5;
      this.glow = 1;
      this.lightning = true;
      this.bolt.position.set((Math.random() - 0.5) * 300, 50, -20);
    }
    this.glow = Math.max(0, this.glow - dt * (Math.random() < 0.3 ? -2 : 4.5));
    this.glow = Math.min(1, this.glow);
    this.uniforms.glow.value = this.glow * 0.8;
    this.bolt.intensity = this.glow * 420;
  }
}
