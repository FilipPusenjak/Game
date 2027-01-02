// Where the stones lie. The picture draws them and the rover runs into them, and both ask here.
import { dice, noise3, smooth } from '../noise';

export interface Stone { x: number; y: number; z: number; size: number; high: number; shape: number; turn: [number, number, number] }
/** Four families: gravel, stones to step over, stones to drive round, and rocks as large as a house. */
export const FAMILIES: { size: [number, number]; reach: number; cell: number; chance: number }[] = [
  { size: [0.018, 0.075], reach: 15, cell: 0.34, chance: 0.5 },
  { size: [0.06, 0.34], reach: 70, cell: 2.1, chance: 0.5 },
  { size: [0.3, 1.5], reach: 420, cell: 15, chance: 0.42 },
  { size: [1.5, 7], reach: 2600, cell: 120, chance: 0.4 },
];
export type Free = (x: number, z: number, size: number) => boolean;
/** The stone of one square, if there is one. */
export function stoneAt(k: number, gx: number, gz: number, height: (x: number, z: number, fine: number) => number, free?: Free): Stone | undefined {
  const s = FAMILIES[k];
  const r = dice((gx * 73856093) ^ (gz * 19349663) ^ (k * 83492791));
  r();
  const [x, z] = [(gx + r()) * s.cell, (gz + r()) * s.cell];
  // Stones lie in groups, and not evenly.
  const crowd = smooth(-0.35, 0.5, noise3(x / (s.cell * 9), z / (s.cell * 9), k * 5));
  if (r() > s.chance * (0.25 + 1.3 * crowd)) return undefined;
  const size = s.size[0] + (s.size[1] - s.size[0]) * r() ** 4;
  if (free && !free(x, z, size)) return undefined;
  const turn: [number, number, number] = [(r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7];
  const y = height(x, z, k === 3 ? 4 : 0.2) + size * (0.05 + r() * 0.25);
  const high = size * (0.8 + r() * 0.5);
  return { x, y, z, size, high, shape: Math.floor(r() * 5), turn };
}

/** The stones that are in the way of somebody, near a place. It remembers the squares it has looked at. */
export class Around {
  private known = new Map<string, Stone | null>();
  constructor(private height: (x: number, z: number, fine: number) => number, private free?: Free) {}
  near(x: number, z: number, reach = 10): Stone[] {
    const out: Stone[] = [];
    for (const k of [2, 3]) {
      const c = FAMILIES[k].cell;
      for (let j = Math.floor((z - reach) / c); j <= Math.floor((z + reach) / c); j++) for (let i = Math.floor((x - reach) / c); i <= Math.floor((x + reach) / c); i++) {
        const key = `${k} ${i} ${j}`;
        let s = this.known.get(key);
        if (s === undefined) { s = stoneAt(k, i, j, this.height, this.free) ?? null; this.known.set(key, s); }
        if (s) out.push(s);
      }
    }
    if (this.known.size > 4000) this.known.clear();
    return out;
  }
}
