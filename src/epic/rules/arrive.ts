// Four ships come down, and every one of them needs other hands.
//   Tern      nobody is aboard and its computer is dead: it drifts, and only the player stops it
//   Halcyon   its pilot sees nothing in the dust: a beam of light shows the way, and somebody has to say when to burn
//   Meridian  one engine is dead: whenever it burns, it is pushed to one side
//   Anselm    hardly any fuel: it can light its engines once, and then they burn until it stands or until the tank is empty
// As everywhere: "ahead" goes to the south (+z), and "side" to the right of that, to the west.
import data from '../data/fleet.json';
import { clamp, dice, noise } from '../noise';
import type { Hands } from './fire';

export type Kind = 'meridian' | 'anselm' | 'halcyon' | 'tern';
export const KINDS = data.ships.map(s => s.id) as Kind[];
export const SHIP = Object.fromEntries(data.ships.map(s => [s.id, s])) as Record<Kind, (typeof data.ships)[number]>;
export const aboard = (k: Kind) => data.people[k];
type Spot = { x: number; z: number };
export type High = (x: number, z: number) => number;

export interface Flight {
  kind: Kind; t: number; seed: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** how hard it is pushed to the east and to the south, in m/s2. The picture makes a lean out of it */
  lx: number; lz: number;
  throttle: number; fuel: number;
  /** seconds since the engines were lit, or -1 */
  lit: number;
  /** the beam of light: how far it points to the east and to the south for each metre that it goes up */
  bx: number; bz: number;
  /** how well the pilot sees the light, 0 to 1 */
  sees: number;
  /** how many seconds the orders are late */
  lag: number;
  done?: 'soft' | 'hard' | 'crash';
  touch?: number; why?: 'fast' | 'side' | 'dry';
}
const G = 3.71;
/** "falls" is how fast it falls when nothing burns, "thrust" what the engines give */
export const FLY: Record<Kind, { high: number; off: number; falls: number; thrust: number; push: number }> = {
  tern: { high: 1350, off: 130, falls: 42, thrust: 9.5, push: 3.2 },
  halcyon: { high: 1750, off: 120, falls: 54, thrust: 9.6, push: 3.4 },
  meridian: { high: 1500, off: 110, falls: 50, thrust: 11, push: 3.6 },
  anselm: { high: 2100, off: 190, falls: 72, thrust: 15.5, push: 4 },
};
export const TOUCH = { soft: 5.5, hard: 9.5, side: 5, off: 20, crooked: 2, beam: 0.055, turns: 0.12, stands: 26, fire: 52 };
export function newFlight(kind: Kind, to: Spot, high: High, fuel: number, seed: number, orbit = 0): Flight {
  const r = dice(seed * 771 + kind.length * 31 + 7);
  r();
  const a = r() * 6.28;
  const f = FLY[kind];
  const [ox, oz] = [Math.sin(a) * f.off, Math.cos(a) * f.off];
  return { kind, t: 0, seed, x: to.x + ox, y: high(to.x, to.z) + f.high, z: to.z + oz, vx: (r() - 0.5) * 5, vy: -f.falls * 0.92, vz: (r() - 0.5) * 5, lx: 0, lz: 0, throttle: 0, fuel, lit: -1, bx: kind === 'halcyon' ? (r() < 0.5 ? -0.24 : 0.24) : 0, bz: kind === 'halcyon' ? 0.3 : 0, sees: 0, lag: kind === 'tern' ? 0.25 + orbit * 0.08 : 0 };
}
/** Which way the dead engine of the Meridian pushes it. It is a different one in every game, and always the same in one. */
export function crooked(seed: number): [number, number] { const a = [0, 1, 2, 3][((seed % 4) + 4) % 4] * (Math.PI / 2) + 0.35; return [Math.sin(a) * TOUCH.crooked, Math.cos(a) * TOUCH.crooked]; }
/** High up in the dust around the Halcyon it blows much harder. */
const wind = (f: Flight, k: number) => noise(f.t * 0.16 + k * 9.7, f.seed * 2.3 + k, 256) * (f.kind === 'halcyon' ? 2.6 : 0.5);
export const over = (f: Flight, high: High) => f.y - high(f.x, f.z);
/** The height at which the engines have to burn. */
export const must = (f: Flight) => { const v = -f.vy; return (v * v) / (2 * (FLY[f.kind].thrust - G)) + v * 0.3; };
/** From here on one may say "burn" to the Halcyon. Earlier, and its tank is dry before it stands. */
export const early = (f: Flight) => { const v = Math.max(20, -f.vy); return Math.max(must(f) * 1.1, (f.fuel * 0.8 * FLY.halcyon.thrust - v) / G * v * 0.5); };
/** How high above that the Anselm may light its engines at most. Its tank is empty before it stands if it begins sooner. */
export const room = (f: Flight) => { const v = -f.vy; const spare = f.fuel - (v + 2) / (FLY[f.kind].thrust - G) * 1.02 - 0.15; return Math.max(6, ((spare * FLY[f.kind].thrust) / G) * 4.2); };
/** Where the one stands who holds the light. */
export const lampAt = (to: Spot): Spot => ({ x: to.x, z: to.z - TOUCH.stands });
/** What the beam has to point at. */
export function aim(f: Flight, to: Spot, high: High): [number, number] { const p = lampAt(to); const h = Math.max(30, f.y - high(p.x, p.z)); return [(f.x - p.x) / h, (f.z - p.z) / h]; }

/** "push" is the space bar. The Halcyon burns when somebody says so, the Anselm once, the two others as long as it is held. */
export function fly(f: Flight, h: Hands, to: Spot, high: High, dt: number): Flight {
  if (f.done) return f;
  const k = FLY[f.kind];
  const n: Flight = { ...f, t: f.t + dt };
  const up = over(f, high);
  const v = -f.vy;
  const [wx, wz] = [-clamp(h.side, -1, 1), clamp(h.ahead, -1, 1)];
  let [ax, az] = [wx * k.push, wz * k.push];
  let want = 0;
  if (f.kind === 'halcyon') {
    if (f.lit < 0) { n.bx = clamp(f.bx + wx * TOUCH.turns * dt, -1, 1); n.bz = clamp(f.bz + wz * TOUCH.turns * dt, -1, 1); }
    const [qx, qz] = aim(n, to, high);
    const off = Math.hypot(qx - n.bx, qz - n.bz);
    // Once it burns, its own dust hides the light, and it only knows what it has seen before.
    n.sees = f.lit >= 0 ? f.sees : clamp(f.sees + (off < TOUCH.beam ? dt / 0.8 : -dt / 1.6));
    // With the light in the window it finds its way. Without it, it only hears the wind.
    const go = (d: number, s: number) => clamp(d * 0.05 - s * 0.55, -1, 1) * k.push;
    [ax, az] = [go(to.x - f.x, f.vx) * n.sees, go(to.z - f.z, f.vz) * n.sees];
  }
  if (f.kind === 'meridian') { if (!wx) ax = clamp(-f.vx * 0.5, -1.1, 1.1); if (!wz) az = clamp(-f.vz * 0.5, -1.1, 1.1); }
  if (f.kind === 'anselm' && f.lit >= 0) { const go = (s: number) => clamp(-s * 0.9, -1, 1) * k.push; if (!wx) ax = go(f.vx); if (!wz) az = go(f.vz); }
  const quick = Math.min(1, dt / (0.35 + f.lag));
  n.lx += (ax - f.lx) * quick; n.lz += (az - f.lz) * quick;
  // ------------------------------------------------ the engines
  const once = f.kind === 'halcyon' || f.kind === 'anselm';
  if (h.burn && f.lit < 0) n.lit = 0; else if (f.lit >= 0) n.lit = f.lit + dt;
  if (once) {
    if (n.lit >= 0) {
      if (f.kind === 'halcyon') { const need = (v * v - 9) / (2 * Math.max(3, up - 2)) + G; want = up > 25 || v > 5 ? clamp(need / k.thrust) : clamp((G + (v - 3) * 1.5) / k.thrust); }
      else want = v > 4.6 ? 1 : clamp((G + (v - 4) * 2) / k.thrust);
    }
  } else want = h.burn ? 1 : 0;
  if (f.fuel <= 0) want = 0;
  n.throttle = f.throttle + clamp(want - f.throttle, -5 * dt, 3.5 * dt);
  n.fuel = Math.max(0, f.fuel - n.throttle * dt);
  const [px, pz] = f.kind === 'meridian' ? crooked(f.seed) : [0, 0];
  const calm = clamp(up / 60, 0.3, 1);
  n.vx += (n.lx + px * n.throttle + wind(f, 1) * calm - f.vx * 0.045) * dt;
  n.vz += (n.lz + pz * n.throttle + wind(f, 2) * calm - f.vz * 0.045) * dt;
  n.vy += (n.throttle * k.thrust - G + (v > 0 ? (G * v * v) / (k.falls * k.falls) : 0)) * dt;
  n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
  const floor = high(n.x, n.z);
  if (n.y > floor) return n;
  n.y = floor;
  const along = Math.hypot(n.vx, n.vz);
  n.touch = -n.vy;
  n.why = n.touch > TOUCH.hard ? (n.fuel <= 0 ? 'dry' : 'fast') : along > TOUCH.side ? 'side' : undefined;
  n.done = n.why ? 'crash' : n.touch > TOUCH.soft ? 'hard' : 'soft';
  [n.vx, n.vy, n.vz, n.throttle] = [0, 0, 0, 0];
  return n;
}
/** Where it comes down if nobody does anything more. */
export function falls(f: Flight, high: High): Spot {
  const t = over(f, high) / Math.max(f.lit >= 0 ? 6 : 15, -f.vy);
  const far = (1 - Math.exp(-0.045 * t)) / 0.045;
  const [px, pz] = f.kind === 'meridian' ? crooked(f.seed) : [0, 0];
  const burns = f.kind === 'meridian' ? f.throttle * Math.min(t, 1.5) : 0;
  return { x: f.x + f.vx * far + px * burns, z: f.z + f.vz * far + pz * burns };
}

/** The computer flies. "slow" is how many seconds its hands are late: whoever knows that begins sooner. */
export function pilot(f: Flight, to: Spot, high: High, slow = 0): Hands {
  const k = FLY[f.kind];
  const up = over(f, high);
  const v = -f.vy;
  if (f.kind === 'halcyon') {
    const [qx, qz] = aim(f, to, high);
    const go = (d: number) => (Math.abs(d) < 0.012 ? 0 : clamp(d / 0.05, -1, 1));
    return { side: -go(qx - f.bx), ahead: go(qz - f.bz), burn: up < must(f) + (early(f) - must(f)) * 0.55 + v * slow };
  }
  const left = clamp(up / Math.max(f.lit >= 0 ? 8 : 20, v), 1.5, 14);
  const go = (d: number, s: number, force = 0) => { const wish = clamp(d / (left * 0.55 + 1.5), -24, 24); const a = (wish - s) * 0.55 - force; return Math.abs(a) < 0.3 ? 0 : clamp(a / k.push, -1, 1); };
  const [px, pz] = f.kind === 'meridian' ? crooked(f.seed) : [0, 0];
  const side = -go(to.x - f.x, f.vx, px * f.throttle);
  const ahead = go(to.z - f.z, f.vz, pz * f.throttle);
  if (f.kind === 'anselm') return { side, ahead, burn: up < must(f) + room(f) * 0.42 + v * slow };
  const most = Math.sqrt(2 * (k.thrust * 0.72 - G) * Math.max(0, up - 4 - v * (0.3 + slow))) + 3;
  return { side, ahead, burn: v > most };
}
