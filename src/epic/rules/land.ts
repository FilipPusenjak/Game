// What everybody on the ground asks: how high is it here, and what is in the way?
import { clamp } from '../noise';
import type { Stone } from './field';

/** Something that nobody walks or drives through: a round thing, or a long one with round ends. */
export interface Solid { x: number; z: number; r: number; x2?: number; z2?: number; high?: number; name?: string }
export interface Land { at(x: number, z: number): number; stones(x: number, z: number, reach: number): Stone[]; solids: Solid[] }

/** The way out of a solid: direction, and how far outside one is. Below zero one is in it. */
export function outOf(s: Solid, x: number, z: number): [number, number, number] {
  let [cx, cz] = [s.x, s.z];
  if (s.x2 !== undefined && s.z2 !== undefined) {
    const [dx, dz] = [s.x2 - s.x, s.z2 - s.z];
    const t = clamp(((x - s.x) * dx + (z - s.z) * dz) / (dx * dx + dz * dz || 1));
    cx += dx * t; cz += dz * t;
  }
  const [ex, ez] = [x - cx, z - cz];
  const d = Math.sqrt(ex * ex + ez * ez) || 0.001;
  return [ex / d, ez / d, d - s.r];
}
export const slopeAt = (l: Land, x: number, z: number, e = 1.2): [number, number] => [(l.at(x + e, z) - l.at(x - e, z)) / (2 * e), (l.at(x, z + e) - l.at(x, z - e)) / (2 * e)];
