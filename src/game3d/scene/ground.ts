// The ground as you see it: sand, layered rock, ice, loose stones, and mountains far away.
import * as THREE from 'three';
import { BLOCK, BLOCKS, HALF, STEP, type Land, type Soil } from '../rules/land';
import { luck, noise } from '../rules/noise';

/** Salt lies in the south and frost in the north, so both fit into one number. */
const asBytes = (s: Soil) => [(s.salt + s.frost) * 255, s.dark * 255, s.dune * 255, s.bed * 255];
/** One piece of land, n squares in each direction and "by" steps from point to point. */
function piece(land: Land, i0: number, j0: number, n: number, by: number, index: THREE.BufferAttribute): THREE.BufferGeometry {
  const { heights, across } = land;
  const m = n + 1;
  const pos = new Float32Array(m * m * 3);
  const up = new Float32Array(m * m * 3);
  const soil = new Uint8Array(m * m * 4);
  const last = across - 1;
  for (let j = 0, k = 0, q = 0; j < m; j++) for (let i = 0; i < m; i++, k += 3, q += 4) {
    const a = i0 + i * by;
    const b = j0 + j * by;
    const x = a * STEP - HALF;
    const z = b * STEP - HALF;
    pos[k] = x;
    pos[k + 1] = heights[b * across + a];
    pos[k + 2] = z;
    const [c, d, e, f] = [Math.min(last, a + by), Math.max(0, a - by), Math.min(last, b + by), Math.max(0, b - by)];
    const dx = (heights[b * across + c] - heights[b * across + d]) / ((c - d) * STEP);
    const dz = (heights[e * across + a] - heights[f * across + a]) / ((e - f) * STEP);
    const l = Math.sqrt(dx * dx + 1 + dz * dz);
    up[k] = -dx / l;
    up[k + 1] = 1 / l;
    up[k + 2] = -dz / l;
    soil.set(asBytes(land.soil(x, z)), q);
 }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setAttribute('soil', new THREE.BufferAttribute(soil, 4, true));
  g.setIndex(index);
  return g;
}
/** The same two triangles for every square that land.at() measures. */
function triangles(n: number): THREE.BufferAttribute {
  const index = new Uint16Array(n * n * 6);
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i;
    index.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], q);
    q += 6;
  }
  return new THREE.BufferAttribute(index, 1);
}

/** The land in blocks, so that only what one sees is drawn. Blocks with something small in them are fine, four others are drawn as one. */
export function makeGround(land: Land, paint: THREE.Material): THREE.Group {
  const all = new THREE.Group();
  const part = BLOCK / STEP;
  const [large, small] = [triangles(part), triangles(part / 2)];
  const add = (g: THREE.BufferGeometry) => {
    const mesh = new THREE.Mesh(g, paint);
    mesh.castShadow = mesh.receiveShadow = true;
    all.add(mesh);
  };
  for (let bj = 0; bj < BLOCKS; bj += 2) for (let bi = 0; bi < BLOCKS; bi += 2) {
    const four = [0, 1, 2, 3].map(k => ({ i: bi + (k % 2), j: bj + (k >> 1) }));
    if (four.every(b => !land.fine[b.j * BLOCKS + b.i])) { add(piece(land, bi * part, bj * part, part, 2, large)); continue; }
    for (const b of four) add(land.fine[b.j * BLOCKS + b.i] ? piece(land, b.i * part, b.j * part, part, 1, large) : piece(land, b.i * part, b.j * part, part / 2, 2, small));
  }
  farAway(land, paint).forEach(m => all.add(m));
  return all;
}

/** Mountains beyond the edge, measured every 20 m, in four pieces round the land. They begin exactly where the land ends. */
function farAway(land: Land, paint: THREE.Material): THREE.Mesh[] {
  const by = 20;
  const reach = 1500;
  return [[-reach, -reach, reach, -HALF], [-reach, HALF, reach, reach], [-reach, -HALF, -HALF, HALF], [HALF, -HALF, reach, HALF]].map(([x0, z0, x1, z1]) => {
    const [n, m] = [(x1 - x0) / by, (z1 - z0) / by];
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, n, m).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const soil = new Uint8Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      p.setY(i, land.far(x, z));
      soil.set(asBytes(land.soil(x, z)), i * 4);
    }
    g.deleteAttribute('uv');
    g.setAttribute('soil', new THREE.BufferAttribute(soil, 4, true));
    g.computeVertexNormals();
    return new THREE.Mesh(g, paint);
  });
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
    const mine = land.boulders.filter((b, i) => !b.kind && i % 3 === kind);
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
  // Small stones everywhere, in squares of 200 m, so that only those are drawn which one sees.
  const piles = new Map<number, { m: THREE.Matrix4; c: THREE.Color }[]>();
  for (let i = 0, k = 0; i < 12000 && k < 4200; i++) {
    const r = 20 + roll() ** 0.72 * 500;
    const a = roll() * 6.283;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const inTown = r < 70;
    const s = (0.12 + roll() * roll() * 0.55) * (inTown ? 0.6 : 1);
    const ground = land.soil(x, z);
    if ((inTown && roll() < 0.5) || land.up(x, z)[1] < 0.8 || ground.salt > 0.1 || ground.frost > 0.2) continue;
    e.set(roll() * 3, roll() * 6, roll() * 3);
    m.compose(new THREE.Vector3(x, land.at(x, z) + s * 0.2, z), q.setFromEuler(e), new THREE.Vector3(s, s, s));
    const key = Math.floor(x / 200) * 10 + Math.floor(z / 200);
    if (!piles.has(key)) piles.set(key, []);
    piles.get(key)!.push({ m: m.clone(), c: new THREE.Color().setHSL(0.035 + roll() * 0.025, 0.5, 0.22 + roll() * 0.2) });
    k++;
  }
  const stone = rockShape(4, 0);
  for (const pile of piles.values()) {
    const mesh = new THREE.InstancedMesh(stone, paint, pile.length);
    pile.forEach((p, i) => { mesh.setMatrixAt(i, p.m); mesh.setColorAt(i, p.c); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    all.add(mesh);
  }
  return all;
}
