// The first minute in the air of Mars: a narrow way through the fire, and burning pieces of another ship.
import { clamp, dice, noise } from '../noise';

/** What the hands do. Forward, to the right, and the space bar. */
export interface Hands { ahead: number; side: number; burn: boolean }
export const STILL: Hands = { ahead: 0, side: 0, burn: false };

/** A burning piece. It crosses the way of the ship at a certain second and place. */
export interface Piece { at: number; u: number; v: number; r: number; seed: number; gone?: boolean }
export interface Fire {
  t: number;
  /** how far to the right of the planned way, and how far above it, in metres */
  u: number; v: number; du: number; dv: number;
  /** 0.4 is usual, 1 is where the tiles begin to melt */
  heat: number;
  /** 1 is a whole ship */
  hull: number;
  pieces: Piece[];
  /** something has just hit: how hard */
  hit: number;
  hits: number;
}
export const FIRE = {
  /** how long it lasts, when the other ship breaks, and when its pieces arrive */
  long: 64, breaks: 25, from: 30.5, to: 55,
  /** the way is this wide */
  wide: 34,
  push: 46, drag: 0.95, reach: 190, ship: 11,
};
/** Where the safe way is. It wanders, because the air is not the same everywhere. */
export function way(t: number): [number, number] {
  const k = clamp((t - 3) / 8) * clamp((FIRE.long - t) / 6);
  return [noise(t * 0.115, 3.3, 256) * 105 * k, noise(t * 0.1, 9.1, 256) * 78 * k];
}
export function newFire(seed = 1): Fire {
  const r = dice(seed * 97 + 5);
  const pieces: Piece[] = [];
  let t = FIRE.from;
  while (t < FIRE.to) { pieces.push({ at: t, u: NaN, v: NaN, r: 7 + r() * 9, seed: Math.floor(r() * 1000) }); t += 2.6 - ((t - FIRE.from) / (FIRE.to - FIRE.from)) * 1.1; }
  return { t: 0, u: 0, v: 0, du: 0, dv: 0, heat: 0.15, hull: 1, pieces, hit: 0, hits: 0 };
}
/** How long before it arrives one sees a piece coming. */
export const SEEN = 4.2;
export function burn(f: Fire, h: Hands, dt: number): Fire {
  const n: Fire = { ...f, t: f.t + dt, hit: 0 };
  n.du += (clamp(h.side, -1, 1) * FIRE.push - f.du * FIRE.drag) * dt;
  n.dv += (clamp(h.ahead, -1, 1) * FIRE.push - f.dv * FIRE.drag) * dt;
  n.u = clamp(f.u + n.du * dt, -FIRE.reach, FIRE.reach);
  n.v = clamp(f.v + n.dv * dt, -FIRE.reach, FIRE.reach);
  const [cu, cv] = way(n.t);
  const off = Math.max(0, Math.hypot(n.u - cu, n.v - cv) - FIRE.wide);
  // Inside the way it is as hot as planned. Outside, every metre counts.
  const usual = 0.42 * clamp(n.t / 9) * clamp((FIRE.long + 3 - n.t) / 12);
  const goes = off > 0 ? 0.055 + off * 0.0042 : (usual - f.heat) * 0.55;
  n.heat = clamp(f.heat + goes * dt, 0, 1.15);
  if (n.heat > 1) n.hull = Math.max(0, n.hull - (0.03 + (n.heat - 1) * 0.35) * dt);
  n.pieces = f.pieces.map(p => {
    let q = p;
    if (Number.isNaN(p.u) && n.t > p.at - SEEN) {
      // It comes from where the other ship was, and roughly to where this one will be.
      const r = dice(p.seed + 3);
      const a = r() * 6.28;
      const miss = r() ** 1.3 * 46;
      q = { ...p, u: n.u + n.du * 1.1 + Math.cos(a) * miss, v: n.v + n.dv * 1.1 + Math.sin(a) * miss };
    }
    if (!q.gone && n.t >= q.at) {
      const d = Math.hypot(q.u - n.u, q.v - n.v) - q.r - FIRE.ship;
      if (d < 0) { n.hit = Math.max(n.hit, clamp(0.35 - d / 26, 0.35, 1)); n.hits = f.hits + 1; n.hull = Math.max(0, n.hull - 0.09 - q.r * 0.007); n.du += (n.u - q.u) * 1.1; n.dv += (n.v - q.v) * 1.1; }
      q = { ...q, gone: true };
    }
    return q;
  });
  return n;
}
/** The computer flies: back to the way, and around whatever comes. "calm" below 1 is somebody with slower hands. */
export function steerFire(f: Fire, calm = 1): Hands {
  const [cu, cv] = way(f.t + 1.2);
  let [x, y] = [cu - f.u - f.du * 0.9, cv - f.v - f.dv * 0.9];
  const next = f.pieces.filter(p => !p.gone && !Number.isNaN(p.u) && p.at - f.t < 3 * calm).sort((a, b) => a.at - b.at)[0];
  if (next) {
    const left = Math.max(0.1, next.at - f.t);
    const [du, dv] = [f.u + f.du * left * 0.8 - next.u, f.v + f.dv * left * 0.8 - next.v];
    const d = Math.hypot(du, dv) || 1;
    const need = next.r + FIRE.ship + 9;
    if (d < need) { const k = ((need - d) / d) * 5; x = x * 0.2 + du * k; y = y * 0.2 + dv * k; }
  }
  return { side: clamp(x / 16, -1, 1), ahead: clamp(y / 16, -1, 1), burn: false };
}
