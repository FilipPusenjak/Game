// Six wheels on Mars. Heavy, quick on the plain, and it slides in the sand.
import { clamp, mix } from '../noise';
import type { Hands } from './fire';
import { outOf, type Land } from './land';

export interface Rover {
  x: number; y: number; z: number;
  /** where the nose points, 0 is towards +z */
  turn: number;
  speed: number;
  /** how fast it slides sideways */
  slide: number;
  vy: number;
  ground: boolean;
  /** how the body lies: nose down, and left side up */
  pitch: number; roll: number;
  /** how far the front wheels are turned, -1 to 1 */
  wheel: number;
  /** how hard it has just hit something */
  bump: number;
  drove: number;
}
/** "gear" is for towing, and "over" is the size of a stone that the wheels still climb */
export const CAR = { top: 27, pull: 10.5, falls: 4.6, long: 2.15, wide: 1.62, size: 2.3, back: 3.45, gear: 1.12, over: 0.72 };
const four = (l: Land, x: number, z: number, turn: number) => {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const h = (a: number, b: number) => l.at(x + s * a + c * b, z + c * a - s * b);
  const [fl, fr, bl, br, m] = [h(CAR.long, CAR.wide), h(CAR.long, -CAR.wide), h(-CAR.long, CAR.wide), h(-CAR.long, -CAR.wide), h(0, 0)];
  return { y: (fl + fr + bl + br + m) / 5, pitch: Math.atan2(bl + br - fl - fr, 4 * CAR.long), roll: Math.atan2(fl + bl - fr - br, 4 * CAR.wide) };
};
export function newRover(x: number, z: number, turn: number, l: Land): Rover {
  const f = four(l, x, z, turn);
  return { x, y: f.y, z, turn, speed: 0, slide: 0, vy: 0, ground: true, pitch: f.pitch, roll: f.roll, wheel: 0, bump: 0, drove: 0 };
}
export interface Extra { pull?: { x: number; y: number; z: number }; gear?: number; storm?: number; /** something heavy hangs on it */ tows?: boolean; /** 0 is the plain, 1 a slope of loose stones: it carries the rover along, and brakes bite late */ loose?: number }

function meets(n: Rover, ex: number, ez: number, dt: number) {
  const [sx, sz] = [Math.sin(n.turn), Math.cos(n.turn)];
  const [vx, vz] = [sx * n.speed + sz * n.slide, sz * n.speed - sx * n.slide];
  const into = -(vx * ex + vz * ez);
  if (into <= 0) return;
  const head = Math.abs(sx * ex + sz * ez);
  const back = into * (into > 5 ? 1 + 0.2 * head : 1);
  n.speed += back * (ex * sx + ez * sz);
  n.slide += back * (ex * sz - ez * sx);
  if (into > 1.2) n.bump = Math.max(n.bump, clamp(into / 20));
  // The nose turns along it, so that nobody gets stuck.
  const side = (sz * ex - sx * ez) * (n.speed < -0.5 ? -1 : 1);
  n.turn += (side < 0 ? -1 : 1) * (0.3 + head) * 1.8 * dt;
}

export function drive(r: Rover, h: Hands, l: Land, dt: number, { pull, gear = 1, storm = 0, tows = false, loose: scree = 0 }: Extra = {}): Rover {
  const n: Rover = { ...r, bump: 0 };
  const gas = clamp(h.ahead, -1, 1);
  const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
  // Keys are up or down. A tap turns the wheels a part of the way at once, and holding turns them all the way.
  const want = -clamp(h.side, -1, 1);
  const first = mix(0.5, 0.22, clamp(Math.abs(r.speed) / CAR.top));
  n.wheel = want ? want * Math.min(1, Math.max(first, r.wheel * Math.sign(want)) + 2.6 * dt) : r.wheel * Math.max(0, 1 - 9 * dt);
  if (pull) {
    n.speed += (pull.x * sx + pull.z * sz) * dt;
    const side = pull.x * sz - pull.z * sx;
    const gives = Math.sign(side) * Math.max(0, Math.abs(side) - (r.ground ? 4 : 0));
    n.slide += gives * 0.3 * dt;
    // One feels it in the tail, but the wheels are always stronger.
    n.turn -= clamp(gives * 0.05, -0.22, 0.22) * dt;
  }
  if (r.ground) {
    const slope = Math.sin(r.pitch) * -1;
    const top = (gas < 0 ? 9 : CAR.top * gear) * (1 - 0.18 * storm);
    const against = gas !== 0 && Math.sign(gas) !== Math.sign(r.speed) && Math.abs(r.speed) > 1;
    const force = against ? 0 : gas * CAR.pull * Math.max(tows ? -0.4 : 0, 1 - (r.speed * Math.sign(gas || 1)) / top);
    const brakes = (h.burn ? (tows ? 6.5 : 13) : against ? (tows ? 7 : 15) : gas === 0 ? 2.2 : 0) * (1 - 0.34 * scree);
    n.speed += (force * (1 - 0.45 * scree) - slope * (5.2 + 1.6 * scree)) * dt;
    if (scree) n.speed -= 0.0052 * scree * n.speed * Math.abs(n.speed) * dt;
    n.speed -= Math.sign(n.speed) * Math.min(Math.abs(n.speed), brakes * dt);
    const grip = clamp(Math.abs(r.speed) / (tows ? 3.5 : 5)) * (h.burn ? 1.25 : 1);
    const turned = n.wheel * 1.3 * grip * (r.speed < 0 ? -1 : 1) * (1 - 0.46 * clamp(Math.abs(r.speed) / CAR.top)) * dt;
    n.turn += turned;
    // On loose stones the nose falls towards the way down, so a gully leads the rover along.
    if (scree) n.turn -= Math.sin(r.roll) * 0.9 * scree * clamp(r.speed / 8) * dt;
    // Loose sand: in a bend it keeps some of its old direction, and with the brake the tail comes round.
    const loose = h.burn ? 0.85 : 0.5;
    n.slide -= turned * r.speed * loose;
    n.slide -= n.slide * Math.min(1, dt * (h.burn ? 1.7 : 3.2) * (1 - 0.3 * scree));
    n.slide += Math.sin(r.roll) * -(2.2 + 2.4 * scree) * dt;
  } else {
    const turned = n.wheel * 0.3 * dt;
    n.turn += turned;
    [n.speed, n.slide] = [n.speed + n.slide * turned, n.slide - n.speed * turned];
  }
  const [dx0, dz0] = [Math.sin(n.turn), Math.cos(n.turn)];
  let dx = (dx0 * n.speed + dz0 * n.slide) * dt;
  let dz = (dz0 * n.speed - dx0 * n.slide) * dt;
  // A wall that is too steep stops it.
  const d = Math.sqrt(dx * dx + dz * dz);
  if (r.ground && d > 1e-5) {
    const e = CAR.size * 1.2;
    const rise = (l.at(r.x + (dx / d) * e, r.z + (dz / d) * e) - l.at(r.x, r.z)) / e;
    if (rise > 0.85) {
      const gx = l.at(r.x - e, r.z) - l.at(r.x + e, r.z);
      const gz = l.at(r.x, r.z - e) - l.at(r.x, r.z + e);
      const g = Math.sqrt(gx * gx + gz * gz) || 1;
      meets(n, gx / g, gz / g, dt);
      const into = (dx * gx + dz * gz) / g;
      if (into < 0) { dx -= (into * gx) / g; dz -= (into * gz) / g; }
    }
  }
  n.x = r.x + dx;
  n.z = r.z + dz;
  for (const b of l.stones(n.x, n.z, 9)) {
    if (b.size < 0.42) continue;
    const [ex, ez] = [n.x - b.x, n.z - b.z];
    if (b.size < CAR.over) {
      // The big wheels climb over it: a jolt, and a little slower.
      const on = (x: number, z: number) => (x - b.x) ** 2 + (z - b.z) ** 2 < 3.2;
      if (r.ground && Math.abs(n.speed) > 2 && on(n.x, n.z) && !on(r.x, r.z)) { n.speed *= 0.93; n.bump = Math.max(n.bump, clamp(0.1 + Math.abs(n.speed) * 0.012)); }
      continue;
    }
    const far = b.size * 0.82 + CAR.size * 0.72;
    const d2 = ex * ex + ez * ez;
    if (d2 >= far * far || (!r.ground && r.y > b.y + b.high * 0.8)) continue;
    const q = Math.sqrt(d2) || 0.01;
    n.x = b.x + (ex / q) * far;
    n.z = b.z + (ez / q) * far;
    meets(n, ex / q, ez / q, dt);
  }
  for (const s of l.solids) {
    const [ex, ez, off] = outOf(s, n.x, n.z);
    const room = CAR.size * 0.75 - off;
    if (room <= 0) continue;
    const out = Math.min(room, Math.abs(n.speed) * dt + 0.1);
    n.x += ex * out;
    n.z += ez * out;
    meets(n, ex, ez, dt);
  }
  const f = four(l, n.x, n.z, n.turn);
  const climbs = (f.y - r.y) / dt;
  if (r.ground) {
    n.vy = r.vy + (climbs - r.vy) * Math.min(1, dt * 10);
    if (r.vy - climbs > 2.6 && Math.abs(n.speed) > 9) { n.ground = false; n.vy = Math.min(r.vy, Math.abs(n.speed) * 0.4, 7); n.y = Math.max(f.y, r.y + n.vy * dt); }
    else n.y = f.y;
  } else {
    n.vy = r.vy + (-CAR.falls + (pull?.y ?? 0)) * dt;
    n.y = r.y + n.vy * dt;
    if (n.y <= f.y) {
      n.ground = true;
      const real = (f.y - four(l, r.x, r.z, n.turn).y) / dt;
      n.bump = Math.max(n.bump, clamp((real - n.vy) / 15));
      n.y = f.y;
      n.vy = Math.min(real, Math.abs(n.speed) * 0.5);
    }
  }
  const lies = Math.min(1, dt * (n.ground ? 11 : 0.6));
  n.pitch += (f.pitch - r.pitch) * lies;
  n.roll += (f.roll - r.roll) * lies;
  n.drove += d;
  return n;
}
/** Drives to a place, and around whatever stands in the way. */
export function steerTo(r: Rover, to: { x: number; z: number }, l: Land, top = 24, stop = 0): Hands {
  const [dx, dz] = [to.x - r.x, to.z - r.z];
  const far = Math.sqrt(dx * dx + dz * dz);
  let want = Math.atan2(dx, dz);
  // Rocks ahead: go round them on the nearer side.
  const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
  let near = 34;
  const look = (x: number, z: number, size: number) => {
    const a = (x - r.x) * sx + (z - r.z) * sz;
    const b = (x - r.x) * sz - (z - r.z) * sx;
    const room = size + 3.1;
    if (a < 0 || a - size > near || a > far + 4 || Math.abs(b) > room) return;
    near = a;
    want = r.turn + Math.atan2((b > 0 ? b - room - 1 : b + room + 1), Math.max(a, 3));
  };
  for (const s of l.stones(r.x + sx * 17, r.z + sz * 17, 20)) if (s.size >= CAR.over) look(s.x, s.z, s.size * 0.82);
  for (const s of l.solids) { const n = s.x2 === undefined ? 0 : 8; for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; look(s.x + ((s.x2 ?? s.x) - s.x) * t, s.z + ((s.z2 ?? s.z) - s.z) * t, s.r); } }
  const off = Math.atan2(Math.sin(want - r.turn), Math.cos(want - r.turn));
  const most = Math.min(top * (1 - Math.min(0.7, Math.abs(off) * 0.9)), stop ? Math.sqrt(2 * 5 * Math.max(0, far - stop)) + 0.5 : 99);
  return { ahead: r.speed < most ? 1 : r.speed > most + 3 && stop ? -1 : 0, side: clamp(-off * 2.4, -1, 1), burn: r.speed > most + 6 };
}
