// Simple round shapes with few corners, each of them made only once. Walls of bricks and roofs of tiles are laid row by row.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const kept = new Map<string, THREE.BufferGeometry>();
/** Makes a shape the first time it is asked for, and hands out the same one from then on. */
function keep(key: string, make: () => THREE.BufferGeometry) {
  let g = kept.get(key);
  if (!g) { g = make(); kept.set(key, g); }
  return g;
}

/** A block of wood with its edges rubbed off. */
export const box = (w: number, h: number, d: number, r = 0.1) => keep(`box${w},${h},${d},${r}`, () => {
  const e = Math.min(r, w / 2.2, h / 2.2, d / 2.2);
  const half = [w / 2, h / 2, d / 2];
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  // Every corner is three points, one on each side that meets there. Light runs softly from one to the next.
  const at = (c: number[], axis: number) => ((c[0] + 1) / 2) * 12 + ((c[1] + 1) / 2) * 6 + ((c[2] + 1) / 2) * 3 + axis;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) {
    const c = [x, y, z];
    const p = c.map((s, i) => s * (half[i] - (i === a ? 0 : e)));
    pos.push(...p);
    nor.push(...c.map((s, i) => (i === a ? s : 0)));
    uv.push(a === 0 ? p[2] : p[0], a === 1 ? p[2] : p[1]);
  }
  const tri = (a: number, b: number, c: number) => {
    const [p, q, r] = [a, b, c].map(i => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    const out = q.clone().sub(p).cross(r.clone().sub(p)).dot(p.clone().add(q).add(r)) > 0;
    index.push(a, out ? b : c, out ? c : b);
  };
  const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d); };
  for (let a = 0; a < 3; a++) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const corner = (s: number, t: number, u: number) => { const v = [0, 0, 0]; v[a] = s; v[b] = t; v[c] = u; return v; };
    for (const s of [-1, 1]) quad(at(corner(s, -1, -1), a), at(corner(s, 1, -1), a), at(corner(s, 1, 1), a), at(corner(s, -1, 1), a));
    for (const s of [-1, 1]) for (const t of [-1, 1]) quad(at(corner(s, t, -1), a), at(corner(s, t, -1), b), at(corner(s, t, 1), b), at(corner(s, t, 1), a));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at([x, y, z], 0), at([x, y, z], 1), at([x, y, z], 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
});
/** Round, and a little narrower above if one likes. "open" has no lid. */
export const can = (top: number, foot: number, h: number, n = 18, open = false) => keep(`can${top},${foot},${h},${n},${open}`, () => new THREE.CylinderGeometry(top, foot, h, n, 1, open));
export const ball = (r: number, n = 12) => keep(`ball${r},${n}`, () => new THREE.SphereGeometry(r, n, Math.max(n < 7 ? 3 : 4, Math.round(n * 0.58))));
export const dome = (r: number, n = 26) => keep(`dome${r},${n}`, () => new THREE.SphereGeometry(r, n, Math.max(4, Math.round(n * 0.34)), 0, Math.PI * 2, 0, Math.PI / 2));
export const ring = (r: number, t: number, n = 26, part = 1) => keep(`ring${r},${t},${n},${part}`, () => new THREE.TorusGeometry(r, t, t < 0.15 ? 4 : 5, Math.max(3, Math.round(n * part)), Math.PI * 2 * part));
export const pill = (r: number, l: number, n = 10) => keep(`pill${r},${l},${n}`, () => new THREE.CapsuleGeometry(r, l, 3, n));
export const cone = (r: number, h: number, n = 18) => keep(`cone${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n, 1));
export const sheet = (w: number, h: number, a = 4, b = 3) => keep(`sheet${w},${h},${a},${b}`, () => new THREE.PlaneGeometry(w, h, a, b));
/** A pane that looks towards +z, for windows: its picture goes from -1 to 1. */
export const pane = (r: number, n = 18) => keep(`pane${r},${n}`, () => {
  const g = new THREE.CircleGeometry(r, n);
  const u = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2 - 1, u.getY(i) * 2 - 1);
  return g;
});
const archShape = (w: number, h: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  return s;
};
/** The same with a round top. Its foot is at 0. */
export const archPane = (w: number, h: number) => keep(`archPane${w},${h}`, () => {
  const g = new THREE.ShapeGeometry(archShape(w, h), 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  const u = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) / w) * 2, (p.getY(i) / h) * 2 - 1);
  return g;
});
/** What stands round such a window or door, as a thick band. */
export const archBand = (w: number, h: number, thick = 0.18, deep = 0.24) => keep(`archBand${w},${h},${thick},${deep}`, () => {
  const s = archShape(w + thick * 2, h + thick);
  s.holes.push(archShape(w, h));
  return toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 6 }), 0.7).translate(0, 0, -deep / 2);
});
/** A solid board with a round top, such as a door. */
export const archBlock = (w: number, h: number, deep = 0.16) => keep(`archBlock${w},${h},${deep}`, () => toCreasedNormals(new THREE.ExtrudeGeometry(archShape(w, h), { depth: deep, bevelEnabled: false, curveSegments: 6 }), 0.7).translate(0, 0, -deep / 2));
export const heart = (r: number, deep: number) => keep(`heart${r},${deep}`, () => {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.bezierCurveTo(-r * 0.5, -r * 0.45, -r * 1.15, 0, -r * 1.05, r * 0.45);
  s.bezierCurveTo(-r * 0.95, r * 1.0, -r * 0.2, r * 1.05, 0, r * 0.45);
  s.bezierCurveTo(r * 0.2, r * 1.05, r * 0.95, r * 1.0, r * 1.05, r * 0.45);
  s.bezierCurveTo(r * 1.15, 0, r * 0.5, -r * 0.45, 0, -r);
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, -deep / 2);
});

export interface Rows {
  /** how high one row is, and how long one brick or tile */
  row?: number; long?: number;
  /** corners round the wall */
  n?: number;
  /** how much every row hangs over the one below */
  over?: number;
  /** how uneven the rows are */
  rough?: number;
  /** only a part of the round, as an angle */
  part?: number; from?: number;
}
/** A wall or a roof, laid row by row along a line from its foot to its top. The line tells radius and height for 0 to 1. Its picture counts bricks. */
export function rows(line: (t: number) => [number, number], { row = 0.42, long = 0.95, n = 28, over = 0, rough = 0, part = Math.PI * 2, from = 0 }: Rows = {}): THREE.BufferGeometry {
  // The line may be bent, so its length is measured first.
  const fine = 60;
  const points = Array.from({ length: fine + 1 }, (_, i) => line(i / fine));
  const far = [0];
  for (let i = 1; i <= fine; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const all = far[fine];
  const on = (l: number): [number, number] => {
    let i = 1;
    while (i < fine && far[i] < l) i++;
    const t = (l - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1]);
    return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t];
  };
  const many = Math.max(1, Math.round(all / row));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const up: [number, number][] = Array.from({ length: many + 1 }, (_, k) => {
    const [a, b] = [on(Math.max(0, (k / many) * all - 0.1)), on(Math.min(all, (k / many) * all + 0.1))];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
  });
  for (let k = 0; k < many; k++) {
    const [r0, y0] = on((k / many) * all);
    const [r1, y1] = on(((k + 1) / many) * all);
    const wide = (Math.sin(k * 12.9898) * 43758.5453) % 1 * rough;
    const count = Math.max(4, Math.round((((r0 + r1) / 2) * part) / long));
    const first = pos.length / 3;
    for (const [r, y, v, out, u] of [[r0, y0, 0, over + wide, up[k]], [r1, y1, 1, wide, up[k + 1]]] as const) for (let i = 0; i <= n; i++) {
      const a = from + (i / n) * part;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const q = Math.max(0, r + out * (r > 0.3 ? 1 : 0));
      pos.push(s * q, y + out * u[1] * 0.5, c * q);
      nor.push(s * u[0], u[1], c * u[0]);
      uv.push((i / n) * count, k + v);
    }
    for (let i = 0; i < n; i++) {
      const a = first + i;
      const b = a + n + 1;
      index.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
/** Lines for "rows": an upright wall, a dome, a pointed hat. */
export const upright = (foot: number, top: number, h: number) => (t: number): [number, number] => [foot + (top - foot) * t, h * t];
export const round = (r: number, h: number, hole = 0) => (t: number): [number, number] => {
  const a = t * (Math.PI / 2 - hole);
  return [r * Math.cos(a), h * Math.sin(a)];
};
export const hat = (r: number, h: number, bend = 1.35) => (t: number): [number, number] => [r * (1 - t) ** bend + 0.02, h * t];
/** Turned on a wheel like a pot. Points are radius and height, from below to above. */
export const pot = (key: string, line: [number, number][], n = 22) => keep(`pot${key},${n}`, () => new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), n));
/** A flat piece with many points, so that light can lie on it softly. Its edges are bevelled. */
export const slab = (w: number, d: number, h: number, many = 13) => keep(`slab${w},${d},${h},${many}`, () => {
  const g = new THREE.BoxGeometry(w, h, d, many, 1, many);
  const p = g.attributes.position as THREE.BufferAttribute;
  const u = g.attributes.uv as THREE.BufferAttribute;
  // The outer lines stand closer together, so that the corners become round.
  const near = (x: number, half: number) => { const t = Math.abs(x) / half; const e = Math.max(0.5, 1 - 1.1 / half); const k = 1 - 6 / many; return Math.sign(x) * half * (t < k ? (t / k) * e : e + ((t - k) / (1 - k)) * (1 - e)); };
  if (many > 11) for (let i = 0; i < p.count; i++) p.setXYZ(i, near(p.getX(i), w / 2), p.getY(i), near(p.getZ(i), d / 2));
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (y < 0) p.setXYZ(i, x * 1.035, y, z * 1.035);
    // Round corners.
    const [a, b] = [Math.abs(x) - (w / 2 - 1), Math.abs(z) - (d / 2 - 1)];
    if (a > 0 && b > 0) {
      const k = Math.hypot(a, b);
      if (k > 1) p.setXYZ(i, p.getX(i) - Math.sign(x) * (a - a / k), y, p.getZ(i) - Math.sign(z) * (b - b / k));
    }
    u.setXY(i, x, z);
  }
  return g;
});
