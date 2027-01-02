// Shapes that flow into each other, like clay around wire. A shape is a rule that says how far away its skin is, and "skin" makes a surface of it.
import * as THREE from 'three';
import { clamp, mix } from './noise';

export type P = readonly [number, number, number];
export type Shape = (x: number, y: number, z: number) => number;

export const join = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const cut = (a: number, b: number, k: number) => -join(-a, b, k);
export const both = (a: number, b: number, k: number) => -join(-a, -b, k);
/** A limb between two points, thicker at one end. Also says how far along one is. */
export function limb(a: P, b: P, r1: number, r2: number) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = dx * dx + dy * dy + dz * dz;
  return { along: (x: number, y: number, z: number) => ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2, far: (x: number, y: number, z: number) => {
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2);
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(r1, r2, t);
  }, long: Math.sqrt(l2) };
}
export const ball = (c: P, r: P): Shape => (x, y, z) => {
  const [a, b, d] = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]];
  const k0 = Math.hypot(a, b, d);
  const k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const box = (c: P, h: P, round: number, turn = 0): Shape => { const [co, si] = [Math.cos(turn), Math.sin(turn)]; return (x, y, z) => {
  const [px, py0, pz0] = [x - c[0], y - c[1], z - c[2]];
  const [py, pz] = [py0 * co + pz0 * si, pz0 * co - py0 * si];
  const [a, b, d] = [Math.abs(px) - h[0] + round, Math.abs(py) - h[1] + round, Math.abs(pz) - h[2] + round];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - round;
}; };
/** A round can. axis 0, 1 or 2 */
export const can = (c: P, r: number, half: number, round: number, axis = 1): Shape => (x, y, z) => {
  const p = [x - c[0], y - c[1], z - c[2]];
  const a = Math.hypot(p[(axis + 1) % 3], p[(axis + 2) % 3]) - r + round;
  const b = Math.abs(p[axis]) - half + round;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
};

/** The surface of a shape, from small cubes ("surface nets"). */
export function skin(f: Shape, lo: P, hi: P, cell: number): THREE.BufferGeometry {
  const C = 4;
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell / C) * C + 1);
  const [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz).fill(1);
  const id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  // First with large steps, and only near the skin with small ones.
  for (let k = 0; k < nz - 1; k += C) for (let j = 0; j < ny - 1; j += C) for (let i = 0; i < nx - 1; i += C) {
    const d = f(lo[0] + (i + C / 2) * cell, lo[1] + (j + C / 2) * cell, lo[2] + (k + C / 2) * cell);
    const near = Math.abs(d) < cell * C * 1.5;
    for (let c = 0; c <= C; c++) for (let b = 0; b <= C; b++) for (let a = 0; a <= C; a++) {
      const t = id(i + a, j + b, k + c);
      if (near) { if (v[t] === 1 || v[t] === -1) v[t] = f(lo[0] + (i + a) * cell, lo[1] + (j + b) * cell, lo[2] + (k + c) * cell); }
      else if (d < 0 && v[t] === 1) v[t] = -1;
    }
  }
  const at = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const edges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const w = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { w[c] = v[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (w[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let [x, y, z, s] = [0, 0, 0, 0];
    for (const [a, b] of edges) {
      if (w[a] < 0 === w[b] < 0) continue;
      const t = w[a] / (w[a] - w[b]);
      x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); s++;
    }
    at[id(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / s) * cell, lo[1] + (j + y / s) * cell, lo[2] + (k + z / s) * cell);
  }
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = v[id(i, j, k)] < 0;
    if (a !== v[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !a);
    if (a !== v[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !a);
    if (a !== v[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !a);
  }
  const nor = new Float32Array(pos.length);
  const e = cell * 0.45;
  for (let i = 0; i < pos.length; i += 3) {
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    let g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    let l = Math.hypot(...g) || 1;
    // One step towards the true skin makes round things really round.
    const d = clamp(f(x, y, z), -cell, cell);
    x -= (g[0] / l) * d * 0.9; y -= (g[1] / l) * d * 0.9; z -= (g[2] / l) * d * 0.9;
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z;
    g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    l = Math.hypot(...g) || 1;
    nor[i] = g[0] / l; nor[i + 1] = g[1] / l; nor[i + 2] = g[2] / l;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(index);
  return out;
}
