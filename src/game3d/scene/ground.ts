// The ground as you see it: sand, layered rock, ice, loose stones, and mountains far away.
import * as THREE from 'three';
import { HALF, STEP, type Land } from '../rules/land';
import { luck, noise } from '../rules/noise';
import { groundPaint } from './sand';

const PART = 50;

export function makeGround(land: Land, sunDir: THREE.Vector3): THREE.Group {
  const all = new THREE.Group();
  const paint = groundPaint(sunDir, land);
  const parts = (land.across - 1) / PART;
  for (let pj = 0; pj < parts; pj++) for (let pi = 0; pi < parts; pi++) {
    const n = PART + 1;
    const pos = new Float32Array(n * n * 3);
    const up = new Float32Array(n * n * 3);
    const index = new Uint16Array(PART * PART * 6);
    let k = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
      const a = pi * PART + i;
      const b = pj * PART + j;
      const x = a * STEP - HALF;
      const z = b * STEP - HALF;
      pos[k] = x;
      pos[k + 1] = land.heights[b * land.across + a];
      pos[k + 2] = z;
      const c = Math.min(land.across - 1, a + 1);
      const d = Math.max(0, a - 1);
      const e = Math.min(land.across - 1, b + 1);
      const f = Math.max(0, b - 1);
      const dx = (land.heights[b * land.across + c] - land.heights[b * land.across + d]) / ((c - d) * STEP);
      const dz = (land.heights[e * land.across + a] - land.heights[f * land.across + a]) / ((e - f) * STEP);
      const l = Math.hypot(dx, 1, dz);
      up[k] = -dx / l;
      up[k + 1] = 1 / l;
      up[k + 2] = -dz / l;
    }
    let q = 0;
    for (let j = 0; j < PART; j++) for (let i = 0; i < PART; i++) {
      const a = j * n + i;
      // The same two triangles that land.at() measures.
      index[q++] = a; index[q++] = a + n; index[q++] = a + 1;
      index[q++] = a + 1; index[q++] = a + n; index[q++] = a + n + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, paint);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    all.add(mesh);
  }
  all.add(farAway(land, paint));
  return all;
}

/** Everything beyond the edge, measured roughly. */
function farAway(land: Land, paint: THREE.Material): THREE.Mesh {
  const step = 30;
  const reach = 1500;
  const n = (reach * 2) / step + 1;
  const g = new THREE.PlaneGeometry(reach * 2, reach * 2, n - 1, n - 1).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const in_ = Math.max(Math.abs(x), Math.abs(z)) < HALF - 1;
    p.setY(i, in_ ? land.at(x, z) - 14 : land.far(x, z));
  }
  const old = g.index!;
  const keep: number[] = [];
  for (let i = 0; i < old.count; i += 3) {
    const t = [old.getX(i), old.getX(i + 1), old.getX(i + 2)];
    if (t.some(v => Math.max(Math.abs(p.getX(v)), Math.abs(p.getZ(v))) > HALF - step * 1.5)) keep.push(...t);
  }
  g.setIndex(keep);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint);
  m.receiveShadow = false;
  return m;
}

function rockShape(seed: number, detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.72 + 0.56 * noise(x * 1.7 + 9 + seed, z * 1.7 + y * 2.1 + 5, seed);
    p.setXYZ(i, x * k, Math.max(-0.5, y * k * 0.82), z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function makeStones(land: Land): THREE.Group {
  const all = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, flatShading: true });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const c = new THREE.Color();
  const roll = luck(77);
  for (let kind = 0; kind < 3; kind++) {
    const mine = land.boulders.filter((_, i) => i % 3 === kind);
    const mesh = new THREE.InstancedMesh(rockShape(kind * 7 + 2, 1), paint, mine.length);
    mine.forEach((b, i) => {
      e.set((roll() - 0.5) * 0.5, b.turn, (roll() - 0.5) * 0.5);
      m.compose(new THREE.Vector3(b.x, land.at(b.x, b.z) + b.r * 0.15, b.z), q.setFromEuler(e), new THREE.Vector3(b.r * 1.15, b.r * (0.9 + roll() * 0.5), b.r * 1.15));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHSL(0.035 + roll() * 0.02, 0.5, 0.24 + roll() * 0.13));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    all.add(mesh);
  }
  const small = new THREE.InstancedMesh(rockShape(4, 0), paint, 2600);
  let k = 0;
  for (let i = 0; i < 9000 && k < 2600; i++) {
    const r = 20 + roll() * 400;
    const a = roll() * 6.283;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const inTown = Math.hypot(x, z) < 70;
    if ((inTown && roll() < 0.85) || land.up(x, z)[1] < 0.8) continue;
    const s = (0.12 + roll() * roll() * 0.55) * (inTown ? 0.6 : 1);
    e.set(roll() * 3, roll() * 6, roll() * 3);
    m.compose(new THREE.Vector3(x, land.at(x, z) + s * 0.2, z), q.setFromEuler(e), new THREE.Vector3(s, s, s));
    small.setMatrixAt(k, m);
    small.setColorAt(k++, c.setHSL(0.035 + roll() * 0.025, 0.5, 0.22 + roll() * 0.2));
  }
  small.count = k;
  small.receiveShadow = true;
  small.castShadow = true;
  small.frustumCulled = false;
  all.add(small);
  return all;
}
