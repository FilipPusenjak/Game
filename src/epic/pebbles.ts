// The picture of all stones around the camera. They are laid out a few at a time while one moves, and grow out of the sand at the edge of sight.
import * as THREE from 'three';
import { U, swap } from './air';
import type { Relief } from './relief';
import { FAMILIES, stoneAt, type Free, type Stone } from './rules/field';
import { stone, stoneMaterial } from './terrain';

const FINE = [0, 1, 2, 3];
const ROOM = [2600, 1500, 700, 120];
export class Pebbles {
  group = new THREE.Group();
  free: Free = () => true;
  private sets = FAMILIES.map(() => ({ x: NaN, z: NaN, list: [] as Stone[] }));
  private work?: Generator<void>;
  private meshes: THREE.InstancedMesh[][];
  private eye = { value: new THREE.Vector3() };
  /** 1 is as many stones as there are. A slow computer leaves the smallest ones out. */
  constructor(private relief: Relief, private much = 1) {
    const m = stoneMaterial();
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      s.uniforms.uEyeS = this.eye;
      s.vertexShader = swap(s.vertexShader, 'void main() {', 'attribute float far; uniform vec3 uEyeS;\nvoid main() {');
      s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', 'vec3 transformed = position * (1.0 - smoothstep(0.72, 0.97, length(instanceMatrix[3].xz - uEyeS.xz) / far));');
    };
    m.customProgramCacheKey = () => 'pebbles';
    this.meshes = FINE.map(f => [1, 2, 3, 4, 5].map(i => {
      const g = stone(i * 7, f);
      const n = ROOM[f];
      g.setAttribute('far', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1));
      const x = new THREE.InstancedMesh(g, m, n);
      x.count = 0;
      x.castShadow = f > 0;
      x.receiveShadow = true;
      x.frustumCulled = false;
      this.group.add(x);
      return x;
    }));
  }
  /** Something has changed: all stones are laid out again. */
  reset() { for (const s of this.sets) s.x = NaN; }
  get ready() { return !this.work && this.sets.every((s, k) => k < this.first || !Number.isNaN(s.x)); }
  private first = 0;
  move(eye: THREE.Vector3, high: number, ms = 2.5) {
    this.eye.value.copy(eye);
    // From high above nobody sees gravel.
    this.first = high > 600 ? 4 : high > 120 ? 3 : high > 25 ? 2 : this.much < 0.6 ? 1 : 0;
    this.group.visible = this.first < 4;
    this.work ??= this.next(eye);
    if (!this.work) return;
    const t = performance.now();
    while (performance.now() - t < ms) if (this.work.next().done) { this.work = undefined; break; }
  }
  /** Does everything at once, for a cut in the film. */
  all(eye: THREE.Vector3, high: number) { for (let i = 0; i < 12; i++) { this.move(eye, high, 1e9); if (this.ready) break; } }
  private next(eye: THREE.Vector3): Generator<void> | undefined {
    for (let k = FAMILIES.length - 1; k >= this.first; k--) {
      const s = this.sets[k];
      if (!(Math.hypot(eye.x - s.x, eye.z - s.z) < FAMILIES[k].reach * 0.16)) return this.lay(k, eye.x, eye.z);
    }
    return undefined;
  }
  private *lay(k: number, cx: number, cz: number): Generator<void> {
    const f = FAMILIES[k];
    const list: Stone[] = [];
    const n = Math.ceil(f.reach / f.cell);
    const [gx, gz] = [Math.floor(cx / f.cell), Math.floor(cz / f.cell)];
    const h = (x: number, z: number, fine: number) => this.relief.height(x, z, fine);
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        if (i * i + j * j > n * n) continue;
        const s = stoneAt(k, gx + i, gz + j, h, this.free);
        if (s) list.push(s);
      }
      if (j % 4 === 0) yield;
    }
    Object.assign(this.sets[k], { x: cx, z: cz, list });
    yield;
    this.place();
  }
  private place() {
    const count = this.meshes.map(l => l.map(() => 0));
    const at = new THREE.Matrix4();
    const [p, q, e, v] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
    this.sets.forEach((set, k) => {
      for (const s of set.list) {
        const far = Math.hypot(s.x - set.x, s.z - set.z);
        const big = (s.size / Math.max(far - FAMILIES[k].reach * 0.12, 1.5)) * 1100;
        const f = Math.min(k === 0 ? 1 : 3, big > 260 ? 3 : big > 45 ? 2 : big > 9 ? 1 : 0);
        const m = this.meshes[f][s.shape];
        const i = count[f][s.shape]++;
        if (i >= ROOM[f]) { count[f][s.shape]--; continue; }
        at.compose(p.set(s.x, s.y, s.z), q.setFromEuler(e.set(...s.turn)), v.set(s.size, s.high, s.size));
        m.setMatrixAt(i, at);
        (m.geometry.getAttribute('far') as THREE.InstancedBufferAttribute).setX(i, FAMILIES[k].reach);
      }
    });
    this.meshes.forEach((l, f) => l.forEach((m, i) => { m.count = count[f][i]; m.instanceMatrix.needsUpdate = true; m.geometry.getAttribute('far').needsUpdate = true; }));
  }
}
void U;
