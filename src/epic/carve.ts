// What the makers of the game have carved into the land by hand: gullies that lead somewhere, and walls that are steeper than the rain left them.
// Only numbers, because the helper beside the game has to know them, too.
import { clamp, mix, noise, ridges, smooth } from './noise';

/** A gully: a row of places with a height and how wide its floor is to each side. The land beside it is cut back, or filled up, as far as it has to be. */
export interface Way { pts: [number, number, number, number][] }
/** A wall that looks north (way -1) or south (way 1). "line" says how high it is so many metres in front of its foot or its edge at "z". */
export interface Wall { x: number; z: number; way: 1 | -1; half: number; fades: number; line: [number, number][] }
export interface Carving { ways: Way[]; walls: Wall[] }

const CELL = 32;
const FAR = 150;
interface Bit { x: number; z: number; h: number; w: number; x2: number; z2: number; h2: number; w2: number; s: number; long: number; way: number }
const bend = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
/** The same row of places with soft bends. */
export function soften(pts: Way['pts'], each = 9): Way['pts'] {
  const out: Way['pts'] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p, q, r, s] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    const n = Math.max(1, Math.round(Math.hypot(r[0] - q[0], r[1] - q[1]) / each));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([bend(p[0], q[0], r[0], s[0], t), bend(p[1], q[1], r[1], s[1], t), bend(p[2], q[2], r[2], s[2], t), mix(q[3], r[3], t)]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export interface Near { /** how far one is from its middle, and on which side: left is above zero */ d: number; side: number; /** how far along it */ s: number; h: number; w: number; /** where it leads */ turn: number; /** which of the gullies it is */ way: number }

export class Carved {
  private cells = new Map<number, Bit[]>();
  private all: Bit[] = [];
  /** how long each of them is */
  long: number[] = [];
  constructor(public c: Carving) {
    for (const [way, w] of c.ways.entries()) {
      const p = soften(w.pts);
      let s = 0;
      for (let i = 0; i < p.length - 1; i++) {
        const [a, b] = [p[i], p[i + 1]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const bit: Bit = { x: a[0], z: a[1], h: a[2], w: a[3], x2: b[0], z2: b[1], h2: b[2], w2: b[3], s, long, way };
        s += long;
        this.all.push(bit);
        const [x0, x1, z0, z1] = [Math.min(a[0], b[0]) - FAR, Math.max(a[0], b[0]) + FAR, Math.min(a[1], b[1]) - FAR, Math.max(a[1], b[1]) + FAR].map(q => Math.floor(q / CELL));
        for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) { const key = k * 8192 + j; const l = this.cells.get(key); if (l) l.push(bit); else this.cells.set(key, [bit]); }
      }
      this.long[way] = s;
    }
  }
  /** The middle of one of them, from its beginning to its end. */
  middle(way = 0) { const all = this.all.filter(b => b.way === way); const l = all[all.length - 1]; return [...all, { ...l, x: l.x2, z: l.z2, h: l.h2, w: l.w2, s: l.s + l.long }]; }
  /** The nearest place in the middle of a gully. */
  near(x: number, z: number): Near | undefined {
    const list = this.cells.get(Math.floor(x / CELL) * 8192 + Math.floor(z / CELL));
    if (!list) return;
    let best: Bit | undefined; let [d, t] = [1e9, 0];
    for (const b of list) {
      const [dx, dz] = [b.x2 - b.x, b.z2 - b.z];
      const q = clamp(((x - b.x) * dx + (z - b.z) * dz) / (b.long * b.long));
      const e = (x - b.x - dx * q) ** 2 + (z - b.z - dz * q) ** 2;
      if (e < d) { d = e; t = q; best = b; }
    }
    if (!best || d > FAR * FAR) return;
    const b = best;
    const side = ((x - b.x) * (b.z2 - b.z) - (z - b.z) * (b.x2 - b.x)) / b.long;
    return { d: Math.sqrt(d), side, s: b.s + t * b.long, h: mix(b.h, b.h2, t), w: mix(b.w, b.w2, t), turn: Math.atan2(b.x2 - b.x, b.z2 - b.z), way: b.way };
  }
  /** How high it is here, if "h" is how high it was before. */
  height(x: number, z: number, h: number, fine: number): number {
    let out = h;
    for (const w of this.c.walls) {
      const t = smooth(w.half + w.fades, w.half, Math.abs(x - w.x));
      if (t <= 0) continue;
      const l = w.line;
      let d = (z - w.z) * w.way;
      const [from, to] = [l[0][0], l[l.length - 1][0]];
      if (d < from || d > to) continue;
      const fade = t * smooth(from, from + 9, d) * smooth(to, to - 30, d);
      // Ribs and hollows, so that it is a wall of rock and not one of concrete.
      const rib = (noise(x / 23, z / 70) * 3.4 + noise(x / 7.3, z / 31 + 7) * (fine < 4 ? 1.1 : 0) + (fine < 1.5 ? (ridges(x / 5.1, z / 9 + h / 40, 2) - 0.6) * 0.8 : 0)) * smooth(from + 4, from + 22, d);
      d = clamp(d + rib, from, to);
      let i = 0;
      while (i < l.length - 2 && l[i + 1][0] < d) i++;
      const q = clamp((d - l[i][0]) / (l[i + 1][0] - l[i][0]));
      out = mix(out, mix(l[i][1], l[i + 1][1], q), fade);
    }
    const n = this.near(x, z);
    if (n) {
      const off = Math.max(0, n.d - n.w);
      const bowl = n.h + Math.min(1, n.d / n.w) ** 2 * n.w * 0.13;
      const rough = fine < 3 ? noise(x / 9, z / 9) * 0.22 + noise(x / 3.1, z / 3.1) * 0.07 : 0;
      // Beside its floor soft banks, and then rock.
      const crag = 1 + 0.35 * noise(x / 19, z / 19);
      const top = bowl + 0.62 * Math.min(off, 7) + 2.1 * crag * Math.max(0, off - 7);
      const low = bowl - 0.66 * off;
      out = clamp(out, low, top) + rough * smooth(20, 0, off);
    }
    return out;
  }
}
