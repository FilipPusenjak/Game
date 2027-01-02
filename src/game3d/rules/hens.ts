// How a hen lives on Mars: it walks, pecks, and when it is startled it flutters away in a high, slow bow.
import { clamp } from './noise';

/** Everything falls slowly here, and a hen that flaps falls even slower. */
export const FALL = 3.7;
/** What the wings carry at the start of a flight, and how fast a hen comes down at most. */
const LIFT = 2.1;
const SINK = 1.5;

export interface Hen {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  turn: number;
  what: 'walks' | 'pecks' | 'stands' | 'flies' | 'held';
  /** seconds until it thinks of something else, or since it left the ground */
  left: number;
  /** how excited it is, 0 to 1. Excited hens fly off sooner */
  alarm: number;
}
/** Where hens may be: a round yard, the ground in it, and what stands in the way. */
export interface Yard { x: number; z: number; r: number; at(x: number, z: number): number; blocked?(x: number, z: number): boolean }
/** Somebody who comes near. */
export interface Scare { x: number; z: number; speed: number }

export const newHen = (x: number, z: number, yard: Yard, roll: () => number): Hen => ({ x, y: yard.at(x, z), z, vx: 0, vy: 0, vz: 0, turn: roll() * 6.283, what: 'stands', left: roll() * 2, alarm: 0 });

/** Off it goes, away from this place. "much" is 0 for a little hop and 1 for a great flight. */
export function startle(h: Hen, fromX: number, fromZ: number, much: number, yard: Yard, roll: () => number) {
  if (h.what === 'flies' || h.what === 'held') return;
  let a = Math.atan2(h.x - fromX, h.z - fromZ) + (roll() - 0.5) * 1.5;
  // Near the fence it rather flies back over your head.
  const out = Math.hypot(h.x - yard.x, h.z - yard.z) / yard.r;
  if (out > 0.55) a = Math.atan2(yard.x - h.x, yard.z - h.z) + (roll() - 0.5) * 1.6;
  const fast = 1.4 + much * 1.6 + roll() * 0.6;
  h.vx = Math.sin(a) * fast;
  h.vz = Math.cos(a) * fast;
  h.vy = 1.5 + much * 2.3 + roll() * 0.5;
  h.turn = a;
  h.what = 'flies';
  h.left = 0;
  h.alarm = 1;
}

/** How long it is in the air and where it comes down, if nothing stops it. For whoever wants to catch it. */
export function landing(h: Hen, ground: number): { x: number; z: number; seconds: number } {
  const c = { ...h };
  let t = 0;
  while (t < 12 && (c.y > ground || c.vy > 0)) { air(c, 1 / 30); t += 1 / 30; }
  return { x: c.x, z: c.z, seconds: t };
}
function air(h: Hen, dt: number) {
  h.left += dt;
  const lift = h.vy > 0 ? LIFT * clamp(1.2 - h.left * 0.5) : LIFT * 0.6;
  h.vy = Math.max(-SINK, h.vy - (FALL - lift) * dt);
  const slow = 1 - 0.22 * dt;
  h.vx *= slow;
  h.vz *= slow;
  h.x += h.vx * dt;
  h.y += h.vy * dt;
  h.z += h.vz * dt;
}

export function moveHen(h: Hen, dt: number, yard: Yard, scares: Scare[], roll: () => number) {
  if (h.what === 'held') return;
  h.alarm = Math.max(0, h.alarm - dt * 0.22);
  if (h.what === 'flies') {
    air(h, dt);
    // The fence of the yard is high, and a hen that reaches it turns round.
    const [dx, dz] = [h.x - yard.x, h.z - yard.z];
    const d = Math.hypot(dx, dz);
    if (d > yard.r) {
      const v = (h.vx * dx + h.vz * dz) / d;
      if (v > 0) { h.vx -= (2 * v * dx) / d; h.vz -= (2 * v * dz) / d; }
      h.x = yard.x + (dx / d) * yard.r;
      h.z = yard.z + (dz / d) * yard.r;
      h.turn = Math.atan2(h.vx, h.vz);
    }
    const g = yard.at(h.x, h.z);
    if (h.y <= g && h.vy <= 0) { h.y = g; h.vx = h.vy = h.vz = 0; h.what = 'stands'; h.left = 0.5 + roll(); }
    return;
  }
  for (const s of scares) {
    const d = Math.hypot(h.x - s.x, h.z - s.z);
    const near = 1.5 + s.speed * 0.45 + h.alarm * 0.8;
    if (d < near && roll() < dt * (2 + s.speed * 1.5)) { startle(h, s.x, s.z, clamp(s.speed / 7 + roll() * 0.3), yard, roll); return; }
    // First it runs, with its neck stretched out.
    if (d < near + 1.4 && h.what !== 'walks') { h.what = 'walks'; h.left = 0.8 + roll(); h.turn = Math.atan2(h.x - s.x, h.z - s.z) + (roll() - 0.5); h.alarm = Math.max(h.alarm, 0.6); }
  }
  h.left -= dt;
  if (h.what === 'walks') {
    const v = 0.75 + h.alarm * 1.9;
    const [nx, nz] = [h.x + Math.sin(h.turn) * v * dt, h.z + Math.cos(h.turn) * v * dt];
    if (Math.hypot(nx - yard.x, nz - yard.z) > yard.r * 0.94 || yard.blocked?.(nx, nz)) h.turn += dt * 5 + 0.05;
    else { h.x = nx; h.z = nz; }
  }
  h.y = yard.at(h.x, h.z);
  if (h.left > 0) return;
  const r = roll();
  if (r < 0.42) { h.what = 'pecks'; h.left = 0.8 + roll() * 2.4; }
  else if (r < 0.85) {
    h.what = 'walks';
    h.left = 0.8 + roll() * 2;
    h.turn += (roll() - 0.5) * 2.6;
    if (Math.hypot(h.x - yard.x, h.z - yard.z) > yard.r * 0.7) h.turn = Math.atan2(yard.x - h.x, yard.z - h.z) + (roll() - 0.5) * 1.5;
  } else if (r < 0.97) { h.what = 'stands'; h.left = 0.5 + roll() * 1.5; }
  // Now and then one flies for no reason at all.
  else startle(h, h.x - Math.sin(h.turn), h.z - Math.cos(h.turn), roll() * 0.7, yard, roll);
}
