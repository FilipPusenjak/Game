// What drives on the Mirror: Vane's car with nobody in it, the pale rover that one was oneself, sparks, and how all of it looks upside down in the wet salt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp } from '../rules/noise';
import { COLOURS, glue, makeBiscuit, makeRover, paint, put, type Model } from './models';
import { makeFalling, type Falling } from './parcel';
import { ball, box, can, ring } from './shapes';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function numberOn(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const go = () => {
    x.fillStyle = '#fff6e6';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = COLOURS.violet;
    x.font = "600 112px Fredoka, 'Nunito Sans', sans-serif";
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, 64, 70);
    t.needsUpdate = true;
  };
  go();
  void document.fonts?.load('600 60px Fredoka').then(go);
  return t;
}

/** The cup for second place. It is taller than a child, and comes down on her own parachute. */
export function makeCup(): Falling {
  const g = makeFalling('present');
  const { cargo } = g.userData;
  cargo.clear();
  const gold = paint(COLOURS.gold, { rough: 0.2, metal: 0.55, glow: 0.12 });
  const violet = paint(COLOURS.violet, { rough: 0.35 });
  const cup = new THREE.LatheGeometry([[0, 1.5], [0.5, 1.52], [0.24, 1.75], [0.24, 2.05], [0.75, 2.35], [1.2, 3], [1.42, 4.1], [1.54, 4.2], [1.5, 4.3], [1.32, 4.15], [0.9, 2.9], [0, 2.6]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  put(cargo, cup, gold);
  put(cargo, box(1.9, 0.9, 1.9, 0.12), violet, { y: 0.45 });
  put(cargo, box(1.4, 0.62, 1.4, 0.1), violet, { y: 1.2 });
  for (const k of [-1, 1]) put(cargo, ring(0.56, 0.11, 18), gold, { x: k * 1.55, y: 3.35 });
  put(cargo, new THREE.CircleGeometry(0.62, 28), new THREE.MeshStandardMaterial({ map: numberOn('2'), roughness: 0.5 }), { y: 3.5, z: 1.42, rx: 0.2 });
  cargo.children.forEach(m => { m.castShadow = true; });
  g.scale.setScalar(0.4);
  return g;
}

/** Low, long and violet, with two trumpets for an exhaust. Somebody has tied a scarf to the seat. */
export class VaneCar {
  group = new THREE.Group();
  /** behind this there is smoke */
  pipes = [V(-0.62, 1.5, -2.75), V(0.62, 1.5, -2.75)];
  private body = new THREE.Group();
  private wheels: { arm: THREE.Group; roll: THREE.Group; front: boolean }[] = [];
  private scarf: THREE.Mesh[] = [];
  private dish = new THREE.Group();
  private spin = 0;
  private roll = 0;
  constructor() {
    const violet = paint(COLOURS.violet, { rough: 0.22, metal: 0.25 });
    const gold = paint(COLOURS.gold, { rough: 0.22, metal: 0.6 });
    const dark = paint('#2a1c38', { rough: 0.5 });
    const b = this.body;
    // A cigar with fat shoulders.
    const hull = new THREE.LatheGeometry([[0, -2.95], [0.42, -2.85], [0.8, -2.3], [0.98, -1.4], [1, -0.4], [0.94, 0.6], [0.76, 1.7], [0.5, 2.6], [0.22, 3.12], [0, 3.24]].map(([r, y]) => new THREE.Vector2(r, y)), 26).rotateX(Math.PI / 2);
    put(b, hull, violet, { y: 0.86, s: [1.06, 0.72, 1] });
    put(b, box(2.5, 0.16, 3.6, 0.07), violet, { y: 0.5, z: -0.2 });
    put(b, box(3.1, 0.09, 0.85, 0.04), gold, { y: 0.42, z: 2.72 });
    for (const s of [-1, 1]) {
      put(b, box(0.1, 0.42, 0.95, 0.04), violet, { x: s * 1.55, y: 0.52, z: 2.72 });
      put(b, box(0.1, 0.95, 1.05, 0.04), gold, { x: s * 1.42, y: 1.95, z: -2.5 });
      put(b, can(0.06, 0.06, 1.1, 6), dark, { x: s * 0.62, y: 1.35, z: -2.35, rx: 0.25 });
      // Trumpets. She has asked for larger ones, and these are the larger ones.
      put(b, can(0.16, 0.2, 2.5, 12), gold, { x: s * 0.62, y: 1.16, z: -1.5, rx: Math.PI / 2 - 0.2 });
      put(b, can(0.44, 0.15, 0.75, 16, true), gold, { x: s * 0.62, y: 1.45, z: -2.96, rx: -Math.PI / 2 - 0.2 });
      put(b, ring(0.43, 0.045, 16), gold, { x: s * 0.62, y: 1.52, z: -3.32, rx: -0.2 });
      put(b, can(0.13, 0.13, 0.1, 12), paint('#fff3d6', { glow: 1.8 }), { x: s * 0.5, y: 0.98, z: 2.42, rx: Math.PI / 2 });
    }
    put(b, box(2.95, 0.1, 1, 0.04), violet, { y: 2.42, z: -2.5, rx: -0.14 });
    put(b, box(2.95, 0.12, 0.16, 0.05), gold, { y: 2.5, z: -2.98 });
    put(b, ring(0.66, 0.1, 22), gold, { y: 1.5, z: -0.35, rx: Math.PI / 2, s: [1, 1.45, 1] });
    put(b, can(0.62, 0.55, 0.3, 20), dark, { y: 1.4, z: -0.35, s: [1, 1, 1.4] });
    // An empty seat with a cushion, because one never knows.
    put(b, box(0.72, 0.92, 0.2, 0.1), paint('#f7e3c0'), { y: 1.78, z: -0.98, rx: -0.14 });
    put(b, box(0.5, 0.16, 0.5, 0.07), gold, { y: 1.6, z: -0.5 });
    put(b, ring(0.24, 0.035, 16), dark, { y: 1.72, z: 0.22, rx: -0.9 });
    const one = new THREE.MeshStandardMaterial({ map: numberOn('1'), roughness: 0.5 });
    for (const s of [-1, 1]) put(b, new THREE.CircleGeometry(0.36, 22), one, { x: s * 1.075, y: 0.98, z: -1.15, ry: (s * Math.PI) / 2 }).castShadow = false;
    put(b, new THREE.CircleGeometry(0.3, 22), one, { y: 1.41, z: 1.5, rx: -Math.PI / 2 + 0.16, rz: Math.PI }).castShadow = false;
    const moves = [this.dish];
    put(this.dish, can(0.035, 0.05, 1.5, 6), dark, { y: 0.75 });
    put(this.dish, can(0.42, 0.08, 0.2, 16, true), gold, { y: 1.6, z: 0.1, rx: Math.PI / 2 - 0.5 });
    put(this.dish, ball(0.09, 8), paint('#ff5a3c', { glow: 3 }), { y: 1.68, z: 0.3 });
    this.dish.position.set(-0.5, 1.45, -1.55);
    b.add(this.dish);
    glue(this.dish);
    glue(b, moves);
    const cloth = new THREE.MeshStandardMaterial({ color: '#c79bff', side: THREE.DoubleSide, roughness: 0.8, emissive: '#5a2a9a', emissiveIntensity: 0.3 });
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34 - i * 0.012, 0.36).rotateX(Math.PI / 2), cloth);
      this.scarf.push(m);
      b.add(m);
    }
    const tyre = new THREE.CylinderGeometry(1, 1, 1, 22);
    for (const [x, z, r, w] of [[-1.3, 1.75, 0.5, 0.52], [1.3, 1.75, 0.5, 0.52], [-1.34, -1.65, 0.66, 0.78], [1.34, -1.65, 0.66, 0.78]]) {
      const arm = new THREE.Group();
      arm.position.set(x, r, z);
      const roll = new THREE.Group();
      put(roll, tyre, dark, { rz: Math.PI / 2, s: [r, w, r] });
      put(roll, can(0.56, 0.56, 1.03, 14), gold, { rz: Math.PI / 2, s: [r, w, r] });
      for (let i = 0; i < 5; i++) put(roll, box(0.1, 0.7, 0.14, 0.03), dark, { x: Math.sign(x) * w * 0.5, rx: (i / 5) * Math.PI * 2, s: [1, r, 1] });
      glue(roll);
      arm.add(roll);
      this.group.add(arm);
      this.wheels.push({ arm, roll, front: z > 0 });
    }
    this.group.add(b);
  }
  /** "swing" is how much it wobbles, "lean" how far its nose points away from where it goes. */
  set(a: { x: number; z: number; nose: number; speed: number; swing: number }, y: number, lean: number, time: number, dt: number) {
    const g = this.group;
    g.position.set(a.x, y, a.z);
    g.rotation.y = a.nose;
    this.roll += (clamp(lean * 0.16, -0.12, 0.12) + a.swing * 0.16 - this.roll) * Math.min(1, dt * 8);
    this.body.rotation.z = this.roll;
    this.body.position.y = Math.sin(time * 31) * 0.012 + Math.abs(a.swing) * 0.07;
    this.spin += (a.speed / 0.6) * dt;
    this.dish.rotation.y = Math.sin(time * 0.7) * 1.4;
    for (const w of this.wheels) {
      w.roll.rotation.x = this.spin;
      if (w.front) w.arm.rotation.y = clamp(-lean * 0.9 + a.swing, -0.6, 0.6);
    }
    const blows = clamp(a.speed / 14);
    this.scarf.forEach((m, i) => {
      const w = time * (4 + blows * 9) - i * 0.9;
      const k = i / 6;
      m.position.set(Math.sin(w) * 0.13 * k * (1 + blows), 2.1 - k * (1 - blows) * 1.5 + Math.sin(w * 0.7) * 0.1 * k, -1.14 - i * 0.3 * (0.25 + blows * 0.75) + (1 - blows) * 0.05);
      m.rotation.set((1 - blows) * 1.2 + Math.cos(w * 0.7) * 0.25 * blows, 0, Math.cos(w) * 0.4);
    });
  }
}

const GLASS = {
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 color; uniform float show; void main(){ float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(color, vec3(0.78, 1.0, 0.96), e * e), (0.34 + 0.6 * e) * show); }',
};
/** One's own best race, pale as a glass. */
export class GhostRover {
  rover: Model = makeRover();
  private glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { color: { value: new THREE.Color('#0d8f94') }, show: { value: 1 } }, ...GLASS });
  constructor() {
    const u = this.rover.userData as { driver: THREE.Object3D; spot: THREE.Object3D; whip: THREE.Object3D };
    for (const o of [u.driver, u.spot, u.whip]) o.removeFromParent();
    glue(this.rover);
    this.rover.traverse(o => { if (o instanceof THREE.Mesh) { o.material = this.glass; o.castShadow = o.receiveShadow = false; } });
  }
  set(x: number, y: number, z: number, turn: number, near: number) {
    this.rover.position.set(x, y, z);
    this.rover.rotation.y = turn;
    this.glass.uniforms.show.value = clamp((near - 2.5) / 9, 0, 1);
    this.rover.visible = near > 2.5;
  }
  remove() { this.rover.removeFromParent(); this.glass.dispose(); }
}

const MANY = 640;
interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; r: number; g: number; b: number; falls: number }
/** Small bright things that fly away and glow. */
export class Sparks {
  points: THREE.Points;
  private bits: Spark[] = [];
  private pos = new Float32Array(MANY * 3);
  private tint = new Float32Array(MANY * 4);
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      // On white salt, light alone would only be more white. So every spark also covers a little of what is behind it.
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false, uniforms: { high: { value: 700 } },
      vertexShader: 'attribute vec4 tint; varying vec3 vC; uniform float high; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vC = tint.rgb; gl_Position = projectionMatrix * p; gl_PointSize = clamp(tint.a * high / -p.z, 0.0, 90.0); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - d); float core = smoothstep(0.42, 0.2, d); float soft = a * a; float on = clamp(max(vC.r, max(vC.g, vC.b)) * 1.4, 0.0, 1.0); gl_FragColor = vec4(vC * (soft * 0.9 + core * 1.1) + vec3(core * 0.9 * on), clamp(soft * 0.7 + core, 0.0, 1.0) * on); }',
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
  }
  throw(at: THREE.Vector3, speed: THREE.Vector3, spread: number, color: THREE.Color, { n = 1, size = 0.12, life = 0.5, falls = 9 } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.bits.length >= MANY) this.bits.shift();
      const r = () => (Math.random() - 0.5) * 2 * spread;
      const k = 0.6 + Math.random() * 0.8;
      this.bits.push({ x: at.x, y: at.y, z: at.z, vx: speed.x + r(), vy: speed.y + Math.abs(r()) * 0.7, vz: speed.z + r(), age: 0, life: life * k, size: size * (0.6 + Math.random() * 0.8), r: color.r, g: color.g, b: color.b, falls });
    }
  }
  move(dt: number, floor: number, high: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.high.value = high;
    let k = 0;
    this.bits = this.bits.filter(b => {
      b.age += dt;
      if (b.age >= b.life) return false;
      b.vy -= b.falls * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.y < floor) { b.y = floor; b.vy = Math.abs(b.vy) * 0.5; }
      const f = 1 - b.age / b.life;
      this.pos.set([b.x, b.y, b.z], k * 3);
      this.tint.set([b.r * f, b.g * f, b.b * f, b.size], k * 4);
      k++;
      return true;
    });
    const g = this.points.geometry;
    g.setDrawRange(0, k);
    g.attributes.position.needsUpdate = g.attributes.tint.needsUpdate = true;
  }
}

/** Two flames behind the rover while it gets a push. */
export class Flames {
  group = new THREE.Group();
  private m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false, uniforms: { much: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color('#39b8ff') } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vA; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vA = uv.y; vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; varying float vA; uniform vec3 color; uniform float much; uniform float time; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float w = 0.8 + 0.2 * sin(vA * 26.0 + time * 60.0); float a = clamp(e * vA * much * w * 1.5, 0.0, 1.0); gl_FragColor = vec4(mix(color, vec3(1.0), vA * vA * e * 0.9) * a * 1.5, a); }',
  });
  constructor() {
    const g = new THREE.ConeGeometry(0.34, 3.2, 14, 4, true).translate(0, -1.6, 0).rotateX(Math.PI / 2);
    // The point of the cone is its far end.
    g.rotateY(Math.PI).translate(0, 0, 0);
    for (const x of [-0.75, 0.75]) { const o = new THREE.Mesh(g, this.m); o.position.set(x, 1.15, -2.7); this.group.add(o); }
    this.group.visible = false;
  }
  set(r: { x: number; y: number; z: number; turn: number }, much: number, blue: boolean, time: number) {
    this.group.visible = much > 0.01;
    if (!this.group.visible) return;
    this.group.position.set(r.x, r.y, r.z);
    this.group.rotation.y = r.turn;
    this.group.scale.z = 0.5 + much * (0.9 + 0.12 * Math.sin(time * 47));
    this.m.uniforms.much.value = much;
    this.m.uniforms.time.value = time;
    (this.m.uniforms.color.value as THREE.Color).set(blue ? '#39a8ff' : '#ffab2e');
  }
}

/** Everything that one thing is made of as a single piece, with its colours in its corners. Quick to draw, and good enough for a mirror. */
function bake(root: THREE.Object3D): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const all: THREE.BufferGeometry[] = [];
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent || o.userData.doll) return;
    const from = o.geometry as THREE.BufferGeometry;
    const g = from.index ? from.toNonIndexed() : from.clone();
    // Things made of many small ones carry their colours with them already.
    const own = g.attributes.aTone as THREE.BufferAttribute | undefined;
    const c = o.material.color;
    const color = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < color.length / 3; i++) color.set(own ? [own.getX(i), own.getY(i), own.getZ(i)] : [c.r, c.g, c.b], i * 3);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(back.clone().multiply(o.matrixWorld));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    all.push(g);
  });
  return mergeGeometries(all);
}
/** The rover for the mirror. Its wheels do not turn, and nobody will ever see that. */
function roverImage(): THREE.BufferGeometry {
  const r = makeRover();
  const u = r.userData as { driver: THREE.Object3D; spot: THREE.Object3D };
  u.driver.removeFromParent();
  u.spot.removeFromParent();
  put(r, ball(0.62, 14), paint(COLOURS.cream), { y: 2.35, z: 0.3 });
  const b = makeBiscuit();
  b.position.set(0.45, 1.8, -1.7);
  b.scale.setScalar(0.85);
  r.add(b);
  return bake(r);
}

/** What stands on the wet lane is seen in it upside down. It lies under the ground, and is drawn as if it were on it. */
export class Images {
  group = new THREE.Group();
  private all: { from: THREE.Object3D; to: THREE.Mesh[] }[] = [];
  private paints: THREE.ShaderMaterial[] = [];
  private flip = new THREE.Matrix4();
  private sun = { value: V(0, 1, 0) };
  constructor(private level: number) {
    this.flip.set(1, 0, 0, 0, 0, -1, 0, 2 * level, 0, 0, 1, 0, 0, 0, 0, 1);
    this.group.matrixAutoUpdate = false;
    // Everything else has found its place by then, because this group was added last. Otherwise the image would limp behind.
    this.group.updateMatrixWorld = () => this.follow();
  }
  car(c: VaneCar) { this.put(c.group, bake(c.group)); }
  rover(r: THREE.Object3D) { this.put(r, roverImage()); }
  still(o: THREE.Object3D) { this.put(o, bake(o)); }
  many(root: THREE.Object3D) { root.traverse(o => { if (o instanceof THREE.InstancedMesh) this.put(o, o.geometry as THREE.BufferGeometry, o); }); }
  private put(from: THREE.Object3D, g: THREE.BufferGeometry, many: THREE.InstancedMesh | null = null) {
    // First only how near everything is, then the colours, or one would see through it.
    const to = (many ? [1] : [0, 1]).map(pass => {
      const color = many && !(many.material as THREE.MeshStandardMaterial).vertexColors ? (many.material as THREE.MeshStandardMaterial).color : new THREE.Color('#fff');
      const paint = this.paint(color, pass === 0, !!g.attributes.color);
      let m = new THREE.Mesh(g, paint);
      if (many) { const all = new THREE.InstancedMesh(g, paint, many.count); all.instanceMatrix = many.instanceMatrix; m = all; }
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.renderOrder = 2 + pass * 0.1;
      this.group.add(m);
      return m;
    });
    this.all.push({ from, to });
  }
  private paint(color: THREE.Color, first: boolean, painted: boolean) {
    const m = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: true, colorWrite: !first, vertexColors: painted, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { tint: { value: color }, level: { value: this.level }, sun: this.sun },
      vertexShader: `uniform float level; varying vec3 vN; varying float vDeep; varying vec3 vC;
        void main(){
          mat4 m = modelMatrix;
          #ifdef USE_INSTANCING
            m = m * instanceMatrix;
          #endif
          vC = vec3(1.0);
          #ifdef USE_COLOR
            vC = color;
          #endif
          vec4 w = m * vec4(position, 1.0); vN = normalize(mat3(m) * normal); vDeep = level - w.y;
          gl_Position = projectionMatrix * viewMatrix * w;
          float t = (level + 0.03 - cameraPosition.y) / min(w.y - cameraPosition.y, -0.001);
          vec4 q = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, w.xyz, clamp(t, 0.0, 1.0)), 1.0);
          // As near as the ground, but what is farther behind it stays a little farther away, or everything would be seen at once.
          float z = q.z / q.w;
          float behind = min(distance(cameraPosition, w.xyz) * (1.0 - clamp(t, 0.0, 1.0)), 14.0);
          gl_Position.z = (z - (1.0 - z) * (0.021 - 0.0014 * behind)) * gl_Position.w;
        }`,
      fragmentShader: `uniform vec3 tint; uniform vec3 sun; varying vec3 vN; varying float vDeep; varying vec3 vC;
        void main(){ if (vDeep < 0.0) discard; vec3 n = normalize(vN) * vec3(1.0, -1.0, 1.0); vec3 l = vec3(0.34, 0.25, 0.27) + vec3(0.16, 0.1, 0.08) * n.y + vec3(1.05, 0.86, 0.72) * max(0.0, dot(n, sun)); gl_FragColor = vec4(tint * vC * l, 0.74 * smoothstep(8.5, 0.4, vDeep)); }`,
    });
    this.paints.push(m);
    return m;
  }
  light(sun: THREE.Vector3) { this.sun.value.copy(sun); }
  private follow() {
    for (const { from, to } of this.all) for (const m of to) {
      m.visible = from.visible;
      m.matrix.multiplyMatrices(this.flip, from.matrixWorld);
      m.matrixWorld.copy(m.matrix);
    }
  }
  remove() {
    this.group.removeFromParent();
    this.paints.forEach(m => m.dispose());
  }
}
