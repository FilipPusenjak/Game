// Stones that shine only in the dark, and the birds of light that come out of them and fly along.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from '../rules/noise';
import type { Stone } from '../rules/shadow';
import { V, type World } from '../world';
import type { Pool } from './glow';
import { Lights } from './lights';

export const COLD = '#63e0ff';
export const WARM = '#ffb257';
/** The birds are paler than the stones, so that nobody tries to catch them. */
const BIRD = '#fff0cf';
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const C = new THREE.Color();

function throwAway(m: THREE.InstancedMesh) {
  m.removeFromParent();
  m.geometry.dispose();
  (m.material as THREE.Material).dispose();
  m.dispose();
}

/** A few crystals that grow out of one foot. */
function crystals(): THREE.BufferGeometry {
  const one = (r: number, h: number, x: number, z: number, lean: number, turn: number) => {
    const g = new THREE.CylinderGeometry(r * 0.72, r, h, 6).translate(0, h / 2, 0);
    const tip = new THREE.ConeGeometry(r * 0.72, r * 1.3, 6).translate(0, h + r * 0.65, 0);
    const both = mergeGeometries([g, tip])!;
    return both.applyMatrix4(M.makeRotationFromEuler(E.set(Math.sin(turn) * lean, turn, Math.cos(turn) * lean)).setPosition(x, -0.15, z));
  };
  const all = mergeGeometries([one(0.34, 1.5, 0, 0, 0.06, 0.4), one(0.24, 1.0, 0.36, 0.1, 0.42, 1.2), one(0.2, 0.8, -0.3, 0.2, 0.5, 4.4), one(0.17, 0.62, 0.02, -0.34, 0.55, 2.9), one(0.13, 0.42, -0.22, -0.3, 0.7, 3.7)])!;
  return all.toNonIndexed();
}

/** A little light stands over each of them, so that one finds them behind a dune. */
function makeBeams(many: number) {
  const g = new THREE.CylinderGeometry(0.34, 1, 1, 9, 1, true).translate(0, 0.5, 0);
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBeam;').replace('#include <project_vertex>', `#include <project_vertex>
      vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(position.x, 0.0, position.z));
      vBeam = vec3(position.y, abs(dot(n, normalize(mvPosition.xyz))), 0.0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBeam;').replace('#include <opaque_fragment>', `#include <opaque_fragment>
      gl_FragColor.rgb *= pow(1.0 - vBeam.x, 1.8) * pow(vBeam.y, 2.2);`);
  };
  const mesh = new THREE.InstancedMesh(g, m, many);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

export class Wakeful {
  private mesh: THREE.InstancedMesh;
  private beams: THREE.InstancedMesh;
  private halos: Lights;
  private pools: Pool[];
  /** how bright each one is now. It follows softly */
  private now: number[];
  private gone: number[];
  constructor(private w: World, private stones: Stone[]) {
    const m = new THREE.MeshStandardMaterial({ color: '#b98a72', roughness: 0.3, flatShading: true });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', `
        // Brightest in the middle, as if there was a lamp in it.
        float through = abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += vColor.rgb * (0.5 + 1.5 * through * through);`);
    };
    this.mesh = new THREE.InstancedMesh(crystals(), m, stones.length);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.halos = new Lights(stones.length, 5);
    this.now = stones.map(() => 0);
    this.gone = stones.map(() => -1);
    this.pools = stones.map(q => w.glow.add({ x: q.x, z: q.z, r: q.worth > 1 ? 8 : 5, color: q.worth > 1 ? WARM : COLD, power: 0, always: true }));
    stones.forEach((_, i) => this.mesh.setColorAt(i, C.setRGB(0, 0, 0)));
    this.beams = makeBeams(stones.length);
    stones.forEach((_, i) => this.beams.setColorAt(i, C.setRGB(0, 0, 0)));
    w.scene.add(this.mesh, this.halos.mesh, this.beams);
  }
  take(i: number) { this.gone[i] = 0; }
  /** "bright" tells for every stone how much it shines. */
  move(dt: number, time: number, bright: (i: number) => number) {
    this.stones.forEach((q, i) => {
      const big = q.worth > 1;
      if (this.gone[i] >= 0) this.gone[i] += dt * 3.2;
      const left = this.gone[i] < 0 ? 1 : Math.max(0, 1 - this.gone[i]);
      this.now[i] += (bright(i) - this.now[i]) * Math.min(1, dt * 9);
      const b = this.now[i] * left * (0.86 + 0.14 * Math.sin(time * 3.1 + i * 1.7));
      const y = this.w.land.at(q.x, q.z);
      const size = (big ? 1.75 : 0.95) * (left + (1 - left) * 0.0001) * (1 + 0.1 * this.now[i]);
      this.mesh.setMatrixAt(i, M.compose(V(q.x, y, q.z), Q.setFromAxisAngle(V(0, 1, 0), i * 2.4), V(size, size * (left < 1 ? 1 + (1 - left) * 2 : 1), size)));
      C.set(big ? WARM : COLD);
      this.mesh.setColorAt(i, C.multiplyScalar(b * (big ? 2.1 : 1.7) + 0.02));
      // When a stone is taken, its light flies up and is gone.
      const wide = (big ? 0.95 : 0.55) * (0.2 + 0.8 * left);
      this.beams.setMatrixAt(i, M.compose(V(q.x, y, q.z), Q.identity(), V(wide, (big ? 13 : 6.5) * (1 + (1 - left) * 1.5), wide)));
      this.beams.setColorAt(i, C.set(big ? WARM : COLD).multiplyScalar(b * 0.5));
      this.halos.set(i, q.x, y + (big ? 1.8 : 1), q.z, big ? WARM : COLD, b * (big ? 0.95 : 0.6), big ? 9 : 5);
      this.pools[i].power = b * (big ? 2 : 1.25);
    });
    for (const m of [this.mesh, this.beams]) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
    this.halos.show(this.w.stage);
  }
  remove() {
    throwAway(this.mesh);
    throwAway(this.beams);
    this.halos.remove();
    this.pools.forEach(q => this.w.glow.drop(q));
  }
}

const FLOCK = 70;
interface Bird { p: THREE.Vector3; v: THREE.Vector3; warm: boolean; age: number; /** 1 burns, 0 is out */ fire: number; out: boolean; /** it flies here, and is gone when it arrives */ home?: THREE.Vector3 }
/** Small lights with wings. They live as long as it is dark, and follow whoever let them out. */
export class Birds {
  all: Bird[] = [];
  onHome: (i: number) => void = () => {};
  private mesh: THREE.InstancedMesh;
  private halos = new Lights(FLOCK, 4);
  private time = { value: 0 };
  constructor(private w: World) {
    // A slim body and two wings that bend, seen from above like a swallow.
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 0, 0.42, 0.06, 0, -0.1, -0.06, 0, -0.1, 0, 0, -0.42, 0.06, 0, -0.1, -0.06, 0, -0.1,
      0.04, 0, 0.14, 0.5, 0, 0.02, 0.04, 0, -0.1, 0.5, 0, 0.02, 1.02, 0, -0.3, 0.46, 0, -0.1, 0.5, 0, 0.02, 0.46, 0, -0.1, 0.04, 0, -0.1,
      -0.04, 0, 0.14, -0.5, 0, 0.02, -0.04, 0, -0.1, -0.5, 0, 0.02, -1.02, 0, -0.3, -0.46, 0, -0.1, -0.5, 0, 0.02, -0.46, 0, -0.1, -0.04, 0, -0.1,
    ]), 3));
    const m = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    m.onBeforeCompile = s => {
      s.uniforms.time = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float own = float(gl_InstanceID) * 1.7;
        float beat = sin(time * 9.0 + own) * smoothstep(-0.6, 0.4, sin(time * 0.9 + own));
        float wide = abs(position.x);
        transformed.y += wide * (beat * 0.75 + 0.12) + wide * wide * 0.25 * cos(time * 9.0 + own);
        transformed.x *= 1.0 - 0.16 * abs(beat);`);
    };
    this.mesh = new THREE.InstancedMesh(g, m, FLOCK);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, C.setRGB(1, 1, 1));
    w.scene.add(this.mesh, this.halos.mesh);
  }
  /** One more flies up from here. */
  add(x: number, y: number, z: number, warm: boolean, home?: THREE.Vector3) {
    if (this.all.length >= FLOCK) return;
    const a = this.all.length * 2.4;
    this.all.push({ p: V(x, y, z), v: V(Math.sin(a) * 5, 9, Math.cos(a) * 5), warm, age: 0, fire: 1, out: false, home });
  }
  /** They fly round this place, which moves that way. "dark" is how much night there is for them. */
  move(dt: number, time: number, at: { x: number; y: number; z: number; vx: number; vz: number }, dark: number) {
    this.time.value = time;
    this.all.forEach((b, i) => {
      b.age += dt;
      if (b.out) b.fire = Math.max(0, b.fire - dt * 1.3);
      const a = i * 2.4 + time * (0.35 + (i % 3) * 0.12) * (i % 2 ? 1 : -1);
      const r = 3.6 + Math.sqrt(i) * 1.25;
      const high = 3.2 + (i % 5) * 0.95 + Math.sin(time * 1.3 + i) * 0.7;
      const to = V(at.x + Math.sin(a) * r + at.vx * 0.42, at.y + high, at.z + Math.cos(a) * r + at.vz * 0.42);
      if (b.home && !b.out) {
        to.copy(b.home);
        to.y += Math.min(3, b.p.distanceTo(b.home) * 0.16);
        if (b.p.distanceTo(b.home) < 1) { b.out = true; b.fire = 0; this.onHome(i); }
      }
      if (b.out) to.set(b.p.x + b.v.x * 0.3, b.p.y - 3, b.p.z + b.v.z * 0.3);
      const pull = b.home ? Math.min(1, b.age * 0.6) * 5 : Math.min(1, b.age * 1.4) * 9;
      b.v.x += ((to.x - b.p.x) * pull - (b.v.x - at.vx) * 4.2) * dt;
      b.v.y += ((to.y - b.p.y) * pull - b.v.y * 4.2) * dt;
      b.v.z += ((to.z - b.p.z) * pull - (b.v.z - at.vz) * 4.2) * dt;
      b.p.addScaledVector(b.v, dt);
      b.p.y = Math.max(b.p.y, this.w.land.at(b.p.x, b.p.z) + 0.5);
      const turn = Math.atan2(b.v.x, b.v.z);
      const climb = Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z) + 2);
      const bright = b.fire * mix(0.16, 1, dark) * clamp(b.age * 4);
      // Right in front of the camera one would fill the picture.
      const size = 0.8 * clamp(b.age * 3) * smooth(2, 9, b.p.distanceTo(this.w.stage.camera.position));
      this.mesh.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(E.set(-climb * 0.7, turn, Math.sin(time * 1.1 + i) * 0.3, 'YXZ')), V(size, size, size)));
      C.set(b.warm ? WARM : BIRD);
      this.mesh.setColorAt(i, C.multiplyScalar(bright * 1.9));
      this.halos.set(i, b.p.x, b.p.y, b.p.z, b.warm ? WARM : BIRD, bright * 0.2, 2.2);
    });
    this.mesh.count = this.all.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.halos.show(this.w.stage);
  }
  remove() {
    throwAway(this.mesh);
    this.halos.remove();
  }
}
