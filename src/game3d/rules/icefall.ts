// A tall tooth of ice in front of the wall. Whoever rams its foot hears it groan, and has to get out of the way:
// pieces come down, slowly, because everything falls slowly here. After the third time the whole crown comes down.
import type { Feet, Rover } from './drive';
import { clamp, luck } from './noise';

/** Things fall with 3.7 metres a second, every second. */
const G = 3.7;
export interface Piece {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  r: number;
  /** seconds until it comes loose */
  waits: number;
  /** how it turns */
  spin: number; turned: number;
  /** lies still on the ground */
  rests: boolean;
  /** has hit the rover */
  hit: boolean;
  /** the big one, with two squares of ice in it */
  crown?: boolean;
  /** how hard it has just come down, 0 if it did not */
  thud: number;
}
export interface Tooth {
  x: number; z: number;
  /** how wide it is at its foot, and how tall */
  r: number; high: number;
  /** 0 is whole, at 1 the crown comes loose */
  crack: number;
  hits: number;
  /** how far it leans, and how fast */
  lean: number; leans: number;
  pieces: Piece[];
  /** the crown has come loose */
  down: boolean;
}
export const newTooth = (x: number, z: number): Tooth => ({ x, z, r: 3.1, high: 15, crack: 0, hits: 0, lean: 0, leans: 0, pieces: [], down: false });

/** The rover has run into it. "hard" goes from 0 to 1, and "way" is where the rover came from. Nobody has to be fast, but it helps. */
export function ram(t: Tooth, hard: number, from: { x: number; z: number }): Tooth {
  if (hard < 0.08 || t.down) return t;
  const n = { ...t, hits: t.hits + 1, crack: t.crack + 0.16 + Math.min(0.26, hard * 0.4), leans: t.leans - 0.1 - hard * 0.5, pieces: [...t.pieces] };
  const roll = luck(t.hits * 7 + 90);
  const [dx, dz] = [from.x - t.x, from.z - t.z];
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  const [ax, az] = [dx / d, dz / d];
  if (n.crack >= 0.97) {
    n.down = true;
    // It leans, breaks off, and comes down right where the rover has just been.
    n.pieces.push({ x: t.x + ax * 0.6, y: t.high - 1.4, z: t.z + az * 0.6, vx: ax * 1.9, vy: 0.4, vz: az * 1.9, r: 1.7, waits: 0.5, spin: 1, turned: 0, rests: false, hit: false, crown: true, thud: 0 });
  }
  for (let i = 0; i < 4 + t.hits * 2; i++) {
    const a = (roll() - 0.5) * 2.4;
    const out = t.r + 0.6 + roll() * 5.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [bx, bz] = [ax * c - az * s, ax * s + az * c];
    n.pieces.push({ x: t.x + bx * out, y: 9 + roll() * 7, z: t.z + bz * out, vx: bx * (0.3 + roll()), vy: 0, vz: bz * (0.3 + roll()), r: 0.35 + roll() * 0.6, waits: 0.25 + i * 0.33 + roll() * 0.3, spin: (roll() - 0.5) * 4, turned: roll() * 6, rests: false, hit: false, thud: 0 });
  }
  return n;
}
/** Seconds until a piece is down, if nothing stops it. */
export const falls = (p: Piece, ground: number) => p.waits + (p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * G * Math.max(0, p.y - p.r - ground)))) / G;

/** Everything falls a little further. What meets the rover bounces off it, and tells how hard that was. */
export function fall(t: Tooth, dt: number, ground: (x: number, z: number) => number, rover: { x: number; y: number; z: number } | null): { tooth: Tooth; hit: number } {
  let hit = 0;
  const leans = t.leans + (-26 * t.lean - 1.7 * t.leans) * dt;
  const pieces = t.pieces.map(p => {
    if (p.rests) return p.thud ? { ...p, thud: 0 } : p;
    if (p.waits > 0) return { ...p, waits: p.waits - dt };
    const n = { ...p, thud: 0, vy: p.vy - G * dt };
    n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; n.turned += n.spin * dt;
    if (rover && !n.hit) {
      const [dx, dz] = [n.x - rover.x, n.z - rover.z];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < 1.9 + n.r && n.y - n.r < rover.y + 2.3 && n.y > rover.y) {
        n.hit = true;
        hit = Math.max(hit, n.r);
        const k = (d || 1);
        n.vx = (dx / k) * 3; n.vz = (dz / k) * 3; n.vy = Math.abs(n.vy) * 0.35 + 1;
        n.spin *= -1.6;
      }
    }
    const g = ground(n.x, n.z) + n.r * 0.82;
    if (n.y <= g) {
      n.thud = clamp(-n.vy / 9) * Math.min(1, n.r);
      n.y = g;
      n.vx *= 0.55; n.vz *= 0.55; n.spin *= 0.5;
      n.vy = n.vy < -2.2 ? -n.vy * 0.3 : 0;
      if (n.vy === 0) { n.rests = true; n.vx = n.vz = n.spin = 0; }
    }
    return n;
  });
  return { tooth: { ...t, lean: t.lean + leans * dt, leans, pieces }, hit };
}

/** Somebody who knows how to do it: a run-up, a bang, and back at once. */
export function rammer(t: () => Tooth, far = 27) {
  let back = false;
  let hits = 0;
  let stuck = 0;
  return (r: Rover): Feet => {
    const q = t();
    const d = Math.sqrt((q.x - r.x) * (q.x - r.x) + (q.z - r.z) * (q.z - r.z));
    const want = Math.atan2(q.x - r.x, q.z - r.z) - r.turn;
    const off = Math.atan2(Math.sin(want), Math.cos(want));
    if (q.hits > hits) { hits = q.hits; back = true; }
    if (q.down) return d < 30 ? { gas: -1, turn: 0, brake: false } : { gas: 0, turn: 0, brake: true };
    stuck = Math.abs(r.speed) < 0.4 ? stuck + 1 : 0;
    if (stuck > 90) { back = !back; stuck = 0; }
    if (back && d > far) back = false;
    // Backwards the wheels steer the other way round.
    return back ? { gas: -1, turn: clamp(-off * 2, -1, 1), brake: false } : { gas: 1, turn: clamp(off * 2.4, -1, 1), brake: false };
  };
}
