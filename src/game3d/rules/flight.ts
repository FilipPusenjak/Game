// Landing a ship by hand. It falls, the engine holds it up, and whoever leans it flies sideways.
import type { Land } from './land';
import { PAD } from './land';
import { clamp, hills } from './noise';

export interface Flight {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** how far the ship leans towards x and towards z */
  leanX: number; leanZ: number;
  /** how strongly the engine burns now, 0 to 1 */
  burn: number;
  fuel: number;
  time: number;
  how: 'flying' | 'down' | 'broken' | 'far';
  /** how fast it was on the ground, and how far from the middle of the landing place */
  hit: { speed: number; off: number } | null;
}
export interface Hands { /** 0 to 1 */ engine: number; /** -1 to 1, in the directions of the land */ x: number; z: number }

const FALLS = 3.7;
const PUSH = 11.5;
const LEANS = 0.5;
/** Seconds that the engine can burn with full power. */
const TANK = 24;
/** Softer than this is a good landing. Harder than the second one breaks the ship. */
export const SOFT = 5;
export const HARD = 9.5;

export const newFlight = (): Flight => ({ x: PAD.x - 96, y: 175, z: PAD.z + 74, vx: 11, vy: -9, vz: -9, leanX: 0, leanZ: 0, burn: 0, fuel: 1, time: 0, how: 'flying', hit: null });

export const heightOver = (f: Flight, land: Land) => f.y - land.at(f.x, f.z);

export function fly(f: Flight, hands: Hands, land: Land, dt: number): Flight {
  if (f.how !== 'flying') return f;
  const n = { ...f, time: f.time + dt };
  const wish = f.fuel > 0 ? clamp(hands.engine) : 0;
  n.burn += (wish - f.burn) * Math.min(1, dt * 7);
  n.fuel = Math.max(0, f.fuel - (n.burn * dt) / TANK);
  n.leanX += (clamp(hands.x, -1, 1) * LEANS - f.leanX) * Math.min(1, dt * 3.4);
  n.leanZ += (clamp(hands.z, -1, 1) * LEANS - f.leanZ) * Math.min(1, dt * 3.4);
  const push = n.burn * PUSH;
  // Close to the ground the ship stands itself up, and small jets stop it from sliding when nobody leans it.
  const low = 1 - clamp((f.y - land.at(f.x, f.z) - 2) / 9);
  n.leanX *= 1 - 0.5 * low * Math.min(1, dt * 8);
  n.leanZ *= 1 - 0.5 * low * Math.min(1, dt * 8);
  // Wind comes in slow waves, and small jets hold against it.
  const wind = (hills(f.time * 0.22, 7.7, 5, 2) - 0.5) * 2.2;
  const calm = Math.abs(hands.x) + Math.abs(hands.z) < 0.05 ? 0.75 : 0.2 + 0.4 * low;
  const level = 1 / Math.sqrt(1 + n.leanX * n.leanX + n.leanZ * n.leanZ);
  n.vx += (push * n.leanX * level + wind - f.vx * calm) * dt;
  n.vz += (push * n.leanZ * level - wind * 0.6 - f.vz * calm) * dt;
  n.vy += (push * level - FALLS) * dt;
  n.x += n.vx * dt;
  n.y += n.vy * dt;
  n.z += n.vz * dt;
  const ground = land.at(n.x, n.z);
  if (n.y > ground) return n;
  n.y = ground;
  const side = Math.sqrt(n.vx * n.vx + n.vz * n.vz);
  const speed = Math.sqrt(side * side + n.vy * n.vy);
  const off = Math.sqrt((n.x - PAD.x) * (n.x - PAD.x) + (n.z - PAD.z) * (n.z - PAD.z));
  n.hit = { speed, off };
  const tipped = Math.max(Math.abs(n.leanX), Math.abs(n.leanZ)) > 0.36 || land.up(n.x, n.z)[1] < 0.95 || side > 6.5;
  n.how = speed > HARD || tipped ? 'broken' : off > PAD.r + 6 ? 'far' : 'down';
  n.vx = n.vy = n.vz = 0;
  n.burn = 0;
  if (n.how === 'down') n.leanX = n.leanZ = 0;
  return n;
}

/** What a good pilot would do now. Also the button for whoever does not feel like flying. */
export function autopilot(f: Flight, land: Land): Hands {
  const high = heightOver(f, land);
  const dx = PAD.x - f.x;
  const dz = PAD.z - f.z;
  const off = Math.sqrt(dx * dx + dz * dz);
  // Far away it stays high, and above the landing place it comes down, slower and slower.
  const sink = off > 30 && high < 45 ? 0 : off > 9 && high < 14 ? 0 : -clamp(high * 0.3, 2, 17);
  const engine = clamp((FALLS + (sink - f.vy) * 2.4) / PUSH);
  const side = (gap: number, v: number) => clamp((clamp(gap * 0.34, -12, 12) - v) * 0.62, -1, 1);
  const upright = high < 3 ? 0.25 : 1;
  // Leaning does nothing without the engine.
  return { engine: Math.max(engine, off > 14 && high < 120 ? 0.28 : 0), x: side(dx, f.vx) * upright, z: side(dz, f.vz) * upright };
}

/** Three stars for a soft landing in the middle, one for being alive. */
export function landingStars(hit: { speed: number; off: number }): number {
  return hit.speed <= 3.2 && hit.off <= 6 ? 3 : hit.speed <= SOFT + 1 && hit.off <= 14 ? 2 : 1;
}
