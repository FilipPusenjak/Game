// A very small town: where buildings stand, and what eight people need. The numbers are in data/mars.json.
import mars from '../data/mars.json';
import { CELL, HIGH, ICE, type Land } from './land';

export const GOODS = ['beds', 'air', 'food', 'power'] as const;
export type Good = (typeof GOODS)[number];
type Gives = Partial<Record<Good, number>>;
export interface Building extends Gives {
  id: string; name: string; note: string;
  /** power that it needs */
  uses: number;
  /** gives more on this kind of ground */
  on?: Gives & { ground: string; says: string };
  /** gives more beside this building */
  beside?: Gives & { id: string; says: string };
}
export const BUILDINGS = mars.buildings as Building[];
export const buildingOf = (id: string) => BUILDINGS.find(b => b.id === id)!;
export const PEOPLE = mars.people;

export interface Spot { i: number; j: number }
export interface Stands extends Spot { id: string; n: number }

export const middle = ({ i, j }: Spot) => ({ x: i * CELL, z: j * CELL });
export const spotAt = (x: number, z: number): Spot => ({ i: Math.round(x / CELL), j: Math.round(z / CELL) });
export const REACH = 4;
/** Squares where something can stand: flat ground around the middle of the town. */
export const isGround = ({ i, j }: Spot) => i * i + j * j <= REACH * REACH + 2;
const within = (s: Spot, b: { x0: number; x1: number; z0: number; z1: number }) => {
  const { x, z } = middle(s);
  return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
};
export const groundAt = (s: Spot): 'ice' | 'high' | 'plain' => (within(s, ICE) ? 'ice' : within(s, HIGH) ? 'high' : 'plain');
export const isBeside = (a: Spot, b: Spot) => Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1;
export const allSpots: Spot[] = Array.from({ length: 81 }, (_, k) => ({ i: (k % 9) - 4, j: Math.floor(k / 9) - 4 })).filter(isGround);

/** What one building gives on a square, and why. */
export function givesAt(id: string, s: Spot, others: Stands[]): { gives: Record<Good, number>; why: string[] } {
  const b = buildingOf(id);
  const gives = { beds: b.beds ?? 0, air: b.air ?? 0, food: b.food ?? 0, power: b.power ?? 0 };
  const why: string[] = [];
  const more = (x: Gives & { says: string }) => {
    for (const g of GOODS) if (x[g]) why.push(`+${x[g]} ${g}: ${x.says}`);
    for (const g of GOODS) gives[g] += x[g] ?? 0;
  };
  if (b.on && groundAt(s) === b.on.ground) more(b.on);
  if (b.beside && others.some(o => o.id === b.beside!.id && isBeside(o, s))) more(b.beside);
  return { gives, why };
}

export interface Sums { has: Record<Good, number>; needs: Record<Good, number>; enough: boolean }
export function sums(town: Stands[], people = PEOPLE): Sums {
  const has = { beds: 0, air: 0, food: 0, power: 0 };
  let uses = 0;
  for (const t of town) {
    const { gives } = givesAt(t.id, t, town.filter(o => o !== t));
    for (const g of GOODS) has[g] += gives[g];
    uses += buildingOf(t.id).uses;
  }
  const needs = { beds: people, air: people, food: people, power: uses };
  return { has, needs, enough: GOODS.every(g => has[g] >= needs[g]) };
}

/** What people say about where their homes stand. Each good word is a star. */
export function opinions(town: Stands[]): { loud: boolean; green: boolean } {
  const homes = town.filter(t => t.id === 'home');
  const near = (id: string) => homes.some(h => town.some(t => t.id === id && isBeside(t, h)));
  return { loud: near('iceWorks'), green: near('greenhouse') };
}
export const townStars = (town: Stands[]) => {
  const { loud, green } = opinions(town);
  return 1 + (loud ? 0 : 1) + (green ? 1 : 0);
};

/** A town that works, for whoever would rather not build. */
export const GOOD_TOWN: Stands[] = [
  { id: 'iceWorks', i: -2, j: -2, n: 0 }, { id: 'greenhouse', i: -1, j: -2, n: 1 }, { id: 'home', i: 0, j: -2, n: 2 },
  { id: 'home', i: -1, j: -1, n: 3 }, { id: 'solarField', i: 2, j: -2, n: 4 }, { id: 'radioMast', i: 1, j: 0, n: 5 },
];

/** All squares have to be flat, or a house would stand on nothing. */
export const flatEnough = (land: Land, s: Spot) => {
  const { x, z } = middle(s);
  const h = [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, 0]].map(([a, b]) => land.at(x + a, z + b));
  return Math.max(...h) - Math.min(...h) < 0.6;
};
