// What the night sky does while the windows light up: every evening something else, and nobody ever speaks of it.
import * as THREE from 'three';
import { clamp, luck, mix, smooth } from '../rules/noise';
import type { World } from '../world';

export type Night = 'meteor' | 'meteors' | 'moon' | 'fog' | 'aurora' | 'earth' | 'still';

const CURTAIN = {
  vertexShader: `
    uniform float time; varying vec2 vAt;
    void main(){
      vAt = uv;
      vec3 p = position;
      float a = uv.x * 9.0;
      p.z += sin(a * 1.3 + time * 0.16) * 36.0 + sin(a * 3.1 - time * 0.23) * 13.0;
      p.x += sin(a * 2.2 + time * 0.12) * 20.0;
      p.y += sin(a * 1.7 + time * 0.2) * 12.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `
    uniform float time; uniform float much; varying vec2 vAt;
    float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
    float soft(float x){ float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
    void main(){
      // Rays that stand side by side, each with its own height, and waves of light that run along them.
      float rays = 0.45 + 0.55 * soft(vAt.x * 74.0 + time * 0.35);
      float wave = 0.35 + 0.65 * soft(vAt.x * 7.0 - time * 0.42);
      float top = mix(0.35, 1.0, soft(vAt.x * 23.0 + time * 0.15));
      float up = vAt.y / top;
      float a = smoothstep(0.0, 0.07, vAt.y) * pow(max(0.0, 1.0 - up), 1.5) * rays * wave;
      a *= smoothstep(0.0, 0.16, vAt.x) * smoothstep(1.0, 0.84, vAt.x);
      vec3 c = mix(vec3(0.16, 1.0, 0.5), vec3(0.95, 0.3, 0.5), smoothstep(0.25, 0.95, up));
      gl_FragColor = vec4(c * a * much * 0.95, 1.0);
    }`,
};
const FOG = {
  vertexShader: 'varying vec3 vAt; varying float vFar; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; vec4 q = viewMatrix * p; vFar = -q.z; gl_Position = projectionMatrix * q; }',
  fragmentShader: `
    uniform float time; uniform float much; uniform vec3 color; varying vec3 vAt; varying float vFar;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 9173.37); }
    float soft(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
    void main(){
      vec2 p = vAt.xz * 0.035 + vec2(time * 0.05, time * 0.02) + vAt.y * 0.4;
      float n = soft(p) * 0.55 + soft(p * 2.3 + 7.0) * 0.3 + soft(p * 5.1 - time * 0.03) * 0.15;
      float a = smoothstep(0.4, 0.8, n) * smoothstep(135.0, 70.0, length(vAt.xz + vec2(20.0, 0.0))) * smoothstep(6.0, 30.0, vFar);
      gl_FragColor = vec4(color, a * much * 0.42);
    }`,
};
const STREAK = {
  vertexShader: `
    attribute vec3 head; attribute vec3 tail; attribute float bright; varying vec2 vAt; varying float vBright; uniform float pixel;
    void main(){
      vec4 a = modelViewMatrix * vec4(head, 1.0);
      vec4 b = modelViewMatrix * vec4(tail, 1.0);
      vec2 way = normalize(a.xy / -a.z - b.xy / -b.z + vec2(0.00001, 0.0));
      vec4 p = mix(b, a, position.x);
      p.xy += vec2(-way.y, way.x) * position.y * 5.0 * pixel * -p.z;
      vAt = position.xy; vBright = bright;
      gl_Position = bright > 0.001 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: `
    varying vec2 vAt; varying float vBright;
    void main(){
      float a = pow(vAt.x, 2.2) * exp(-vAt.y * vAt.y * mix(3.0, 7.0, vAt.x));
      gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.25), vec3(1.0, 0.97, 0.9), vAt.x) * a * vBright * 2.2, 1.0);
    }`,
};
const SHOTS = 7;

/** Everything here is far away, and is taken out of the scene again with remove(). */
export class NightSky {
  group = new THREE.Group();
  private t = 0;
  private uniforms = { time: { value: 0 }, much: { value: 0 }, color: { value: new THREE.Color('#7485b8') }, pixel: { value: 0.001 } };
  private moon: THREE.Mesh | null = null;
  private streaks: THREE.InstancedBufferGeometry | null = null;
  private shots: { at: number; from: THREE.Vector3; way: THREE.Vector3; long: number; bright: number }[] = [];
  /** called in the moment in which a big one lights up the sky */
  onFlash: (bright: number) => void = () => {};

  /** "looks" is the way in which the camera looks, so that it can be seen. */
  constructor(private w: World, public kind: Night, private looks: { x: number; z: number }, seed = 1) {
    const roll = luck(seed * 97 + 3);
    const far = Math.hypot(looks.x, looks.z) || 1;
    const [ax, az] = [looks.x / far, looks.z / far];
    const side = { x: -az, z: ax };
    if (kind === 'aurora') {
      const g = new THREE.PlaneGeometry(760, 150, 150, 1).translate(0, 75, 0);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...CURTAIN, uniforms: this.uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.position.set(ax * 430, 52, az * 430);
      m.rotation.y = Math.atan2(-ax, -az);
      m.frustumCulled = false;
      this.group.add(m);
    }
    if (kind === 'fog') for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...FOG, uniforms: this.uniforms, transparent: true, depthWrite: false, fog: false }));
      m.position.set(-20, 0.7 + i * 0.8, 0);
      m.renderOrder = 4 + i;
      this.group.add(m);
    }
    if (kind === 'moon') this.moon = this.makeMoon();
    if (kind === 'meteor' || kind === 'meteors') {
      const many = kind === 'meteor' ? 1 : SHOTS;
      for (let i = 0; i < many; i++) {
        const across = many > 1 ? (roll() - 0.5) * 1.5 : roll() < 0.5 ? -0.62 : 0.62;
        const from = new THREE.Vector3((ax + side.x * across) * 420, (many > 1 ? 175 : 135) + roll() * 45, (az + side.z * across) * 420);
        const turn = (many > 1 ? 1 : Math.sign(-across) || 1) * (0.6 + roll() * 0.5);
        this.shots.push({ at: many > 1 ? 0.8 + i * 1.05 + roll() * 0.8 : 2.2, from, way: new THREE.Vector3(side.x * turn, many > 1 ? -0.42 - roll() * 0.25 : -0.3, side.z * turn), long: many > 1 ? 0.7 : 2.3, bright: many > 1 && i % 4 !== 1 ? 0.5 + roll() * 0.4 : 1.3 });
      }
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      for (const [name, n] of [['head', 3], ['tail', 3], ['bright', 1]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(SHOTS * n), n).setUsage(THREE.DynamicDrawUsage));
      g.instanceCount = many;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...STREAK, uniforms: this.uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      this.streaks = g;
      this.group.add(m);
    }
    w.scene.add(this.group);
  }
  /** Phobos looks like a potato. Its light side is painted on, because the sun of the scene is down. */
  private makeMoon() {
    const g = new THREE.IcosahedronGeometry(13, 4);
    const p = g.attributes.position;
    const roll = luck(7);
    const pits = Array.from({ length: 9 }, (_, i) => ({ d: new THREE.Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(), r: i ? 0.2 + roll() * 0.3 : 0.62 }));
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let r = 1;
      for (const q of pits) { const d = Math.acos(clamp(v.dot(q.d), -1, 1)) / q.r; if (d < 1.25) r += d < 1 ? -0.13 * (1 - d * d) : 0.05 * (1.25 - d) * 4; }
      p.setXYZ(i, v.x * 13 * r * 1.28, v.y * 13 * r * 0.94, v.z * 13 * r);
    }
    g.computeVertexNormals();
    const n = g.attributes.normal;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const l = 0.035 + 0.95 * Math.max(0, n.getX(i) * -0.55 + n.getY(i) * 0.42 + n.getZ(i) * 0.72) ** 0.8;
      c.set([l * 1.06, l * 0.94, l * 0.84], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true }));
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  /** "long" is how many seconds the whole picture lasts. */
  move(dt: number, long = 9) {
    this.t += dt;
    const { t, w, uniforms: u } = this;
    u.time.value = t + 20;
    u.pixel.value = (2 * Math.tan((w.stage.camera.fov * Math.PI) / 360)) / w.stage.renderer.domElement.height * Math.max(1, w.stage.renderer.domElement.height / 720);
    u.much.value = this.kind === 'fog' ? smooth(-1, 2.5, t) : smooth(0.3, 3.2, t);
    const eye = w.stage.camera.position;
    if (this.kind === 'aurora') this.group.position.set(eye.x, 0, eye.z);
    if (this.moon) {
      const k = clamp(t / long, 0, 1.2);
      const a = Math.atan2(this.looks.x, this.looks.z) + mix(0.5, -0.55, k);
      const up = 0.06 + Math.sin(clamp(k) * Math.PI) * 0.075;
      this.moon.position.set(eye.x + Math.sin(a) * 430, eye.y + up * 430, eye.z + Math.cos(a) * 430);
      this.moon.lookAt(eye);
      this.moon.rotateZ(t * 0.13);
    }
    if (this.streaks) {
      const { head, tail, bright } = this.streaks.attributes as Record<string, THREE.BufferAttribute>;
      this.shots.forEach((s, i) => {
        const age = (t - s.at) / s.long;
        const on = age > 0 && age < 1.35 ? smooth(0, 0.2, age) * (1 - smooth(0.75, 1.35, age)) * s.bright : 0;
        const at = (x: number) => s.from.clone().addScaledVector(s.way, x * 250 * (s.long / 1.1)).add(new THREE.Vector3(eye.x, 0, eye.z));
        const [a, b] = [at(Math.min(1.05, age)), at(Math.max(0, age - 0.42))];
        head.setXYZ(i, a.x, a.y, a.z);
        tail.setXYZ(i, b.x, b.y, b.z);
        bright.setX(i, on);
        if (age > 0.35 && age - dt / s.long <= 0.35 && s.bright > 1) this.onFlash(s.bright);
      });
      head.needsUpdate = tail.needsUpdate = bright.needsUpdate = true;
    }
  }
  remove() {
    this.w.scene.remove(this.group);
    this.group.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }
}
