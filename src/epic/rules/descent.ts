// From the edge of space to the ground: first flat like a leaf, then upright on fire.
import { clamp, mix, smooth } from '../noise';
import type { Hands } from './fire';

export type High = (x: number, z: number) => number;
export interface Descent {
  t: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** 0 lies flat on the air, 1 stands upright. It begins when somebody asks for it */
  flip: number; flips: boolean;
  /** how far it leans to the east and to the south, in radians */
  lx: number; lz: number;
  throttle: number;
  /** seconds of full fire that are left */
  fuel: number;
  done?: 'soft' | 'hard' | 'crash';
  /** how fast it was when it touched the ground, and why it broke */
  touch?: number; why?: 'fast' | 'slope' | 'side' | 'canyon';
}
export const DOWN = {
  g: 3.71, falls: 96, glide: 14, far: 125,
  slows: 0.11, thrust: 15.5, idle: 0.09, fuel: 18, lean: 0.24, turns: 2.7,
  /** below this height one may stand the ship up, and here the computer does it by itself */
  may: 1700, must: 430,
  soft: 5.5, hard: 9.5, side: 6.5, steep: 0.28,
};
export const START = { x: -1900, y: 6300, z: -5200 };
export function newDescent(to: { x: number; z: number }): Descent {
  const d = Math.hypot(to.x - START.x, to.z - START.z);
  return { t: 0, ...START, vx: ((to.x - START.x) / d) * 92, vy: -88, vz: ((to.z - START.z) / d) * 92, flip: 0, flips: false, lx: 0, lz: 0, throttle: 0, fuel: DOWN.fuel };
}
/** How high the feet are above the ground. */
export const above = (s: Descent, high: High) => s.y - high(s.x, s.z);
/** Hands point where the camera looks: "ahead" goes to the south, where the plain is, and "side" to the right of that, the west. */
export function descend(s: Descent, h: Hands, high: High, dt: number): Descent {
  if (s.done) return s;
  const n: Descent = { ...s, t: s.t + dt };
  const up = above(s, high);
  let [wx, wz] = [-clamp(h.side, -1, 1), clamp(h.ahead, -1, 1)];
  if (!s.flips && ((h.burn && up < DOWN.may) || up < DOWN.must)) n.flips = true;
  if (n.flips) n.flip = Math.min(1, s.flip + dt / DOWN.turns);
  const stands = smooth(0.15, 1, n.flip);
  // Upright, and with no hand on the stick, it stops drifting by itself.
  if (n.flip > 0.6) { if (Math.abs(wx) < 0.05) wx = clamp(-s.vx / 9, -1, 1); if (Math.abs(wz) < 0.05) wz = clamp(-s.vz / 9, -1, 1); }
  // Flat on the air it leans where it wants to go, and the air pushes it there.
  const flat = 1 - stands;
  // Close to the ground it stands itself up, or slow hands would tip it over.
  const room = mix(0.3, 1, smooth(14, 90, up));
  const most = mix(0.42, DOWN.lean * room, stands);
  n.lx += (wx * most - s.lx) * Math.min(1, dt * mix(1.7, 2.4, stands));
  n.lz += (wz * most - s.lz) * Math.min(1, dt * mix(1.7, 2.4, stands));
  const lit = n.flip > 0.45 && s.fuel > 0;
  const want = lit ? (h.burn || n.flip < 1 ? 1 : DOWN.idle) : 0;
  n.throttle = s.throttle + clamp(want - s.throttle, -4.5 * dt, 2.6 * dt);
  if (s.fuel <= 0) n.throttle = Math.max(0, s.throttle - 6 * dt);
  n.fuel = Math.max(0, s.fuel - n.throttle * dt);
  const push = n.throttle * DOWN.thrust;
  const v = Math.hypot(s.vx, s.vy, s.vz);
  // Flat it brakes ten times as well as upright.
  const k = (DOWN.g / (DOWN.falls * DOWN.falls)) * mix(1, 0.14, stands);
  const ax = Math.sin(n.lx) * push * stands + (n.lx / 0.42) * DOWN.glide * flat - s.vx * mix(DOWN.slows, 0.03, stands);
  const az = Math.sin(n.lz) * push * stands + (n.lz / 0.42) * DOWN.glide * flat - s.vz * mix(DOWN.slows, 0.03, stands);
  const ay = Math.cos(n.lx) * Math.cos(n.lz) * push * mix(0.55, 1, stands) - DOWN.g - s.vy * v * k;
  n.vx += ax * dt; n.vy += ay * dt; n.vz += az * dt;
  const side = Math.hypot(n.vx, n.vz);
  if (side > DOWN.far) { n.vx *= DOWN.far / side; n.vz *= DOWN.far / side; }
  n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
  const floor = high(n.x, n.z);
  if (n.y > floor) return n;
  n.y = floor;
  const slope = Math.hypot(high(n.x + 8, n.z) - high(n.x - 8, n.z), high(n.x, n.z + 8) - high(n.x, n.z - 8)) / 16;
  const down = -n.vy;
  const along = Math.hypot(n.vx, n.vz);
  n.touch = Math.hypot(down, along);
  n.why = floor < -260 ? 'canyon' : slope > DOWN.steep ? 'slope' : down > DOWN.hard || n.flip < 1 ? 'fast' : along > DOWN.side ? 'side' : undefined;
  n.done = n.why ? 'crash' : down > DOWN.soft ? 'hard' : 'soft';
  [n.vx, n.vy, n.vz, n.throttle] = [0, 0, 0, 0];
  return n;
}
/** Where it would come down if nobody did anything more. */
export function lands(s: Descent, high: High): { x: number; z: number } {
  const up = Math.max(0, above(s, high));
  const t = up / Math.max(30, -s.vy);
  const k = s.flips ? DOWN.slows * 0.4 : DOWN.slows;
  const far = (1 - Math.exp(-k * t)) / k;
  return { x: s.x + s.vx * far, z: s.z + s.vz * far };
}
/** The height at which the engines have to light, so that the ship stands still at the ground. */
export const mustBurn = (s: Descent) => { const v = -s.vy; return (v * v) / (2 * (DOWN.thrust * 0.93 - DOWN.g)) + (s.flip < 1 ? v * DOWN.turns * 0.72 * (1 - s.flip) : 0); };

/** The computer flies to a place. */
export function steerDown(s: Descent, to: { x: number; z: number }, high: High, slow = 0): Hands {
  const up = above(s, high);
  if (!s.flips) {
    const left = Math.max(4, (up - 650) / Math.max(40, -s.vy));
    const go = (off: number, v: number) => { const want = clamp(off / (left * 0.8 + 3), -95, 95); return clamp((want * DOWN.slows + (want - v) * 0.5) / DOWN.glide, -1, 1); };
    return { side: -go(to.x - s.x, s.vx), ahead: go(to.z - s.z, s.vz), burn: up < mustBurn(s) + 130 - slow };
  }
  const left = clamp(up / Math.max(6, -s.vy), 1.2, 9);
  const [x, z] = [to.x - s.x - s.vx * left, to.z - s.z - s.vz * left];
  const v = -s.vy;
  const wish = Math.min(Math.sqrt(2 * (DOWN.thrust * 0.74 - DOWN.g) * Math.max(0, up - 3)) + 2.2, 2.6 + up * 0.42);
  const go = (off: number) => (up < 30 || Math.abs(off) < 5 ? 0 : clamp(off / 30, -1, 1));
  return { side: -go(x), ahead: go(z), burn: v > wish };
}
