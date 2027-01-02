// The town on paper: where buildings stand, what everybody needs, and what the homes wish for. The numbers are in data/mars.json.
import mars from '../data/mars.json';
import { CELL, HIGH, ICE, type Land } from './land';

export const GOODS = ['beds', 'air', 'food', 'power'] as const;
export type Good = (typeof GOODS)[number];
type Gives = Partial<Record<Good, number>>;
export type Ground = 'ice' | 'high' | 'warm' | 'plain';
/** Every home wants the same three things, right next door. */
export const WISHES = ['quiet', 'green', 'yard'] as const;
export type Wish = (typeof WISHES)[number];
export type Wishes = Record<Wish, boolean>;
export interface Building extends Gives {
  id: string; name: string; note: string;
  /** what the note says after the first day */
  later?: string;
  /** the colour of its box */
  wrap: string;
  /** power that it needs */
  uses: number;
  /** nobody can sleep beside it */
  loud?: boolean;
  /** homes beside it have these wishes fulfilled */
  helps?: Wish[];
  /** gives more on this kind of ground */
  on?: Gives & { ground: string; says: string };
  /** gives more beside this building, once */
  beside?: Gives & { id: string; says: string };
  /** gives more for every one of these beside it */
  each?: Gives & { id: string; says: string };
  /** stands only on this ground */
  needs?: string;
  /** is no building: it changes the ground */
  lays?: 'ice' | 'warm';
  /** Uma has it on her bench from this day on, and never more than "most" of them */
  bench?: { from: number; most?: number };
}
export const BUILDINGS = mars.buildings as Building[];
const byId = new Map(BUILDINGS.map(b => [b.id, b]));
export const buildingOf = (id: string) => byId.get(id)!;
export const PEOPLE = mars.people;

export interface Spot { i: number; j: number }
/** n never changes, also when it moves: it is the building's name for ever. */
export interface Stands extends Spot { id: string; n: number; red?: boolean }
/** Squares that the player has laid ice on, or led warm water to. */
export interface Soil { ice: Spot[]; warm: Spot[] }
export type YardKind = 'orchard' | 'table' | 'playground' | 'rink' | 'washing';
export interface Yard extends Spot { kind: YardKind }
export const YARDS = mars.yards as Record<YardKind, { name: string; the: string }>;

export const same = (a: Spot, b: Spot) => a.i === b.i && a.j === b.j;
export const middle = ({ i, j }: Spot) => ({ x: i * CELL, z: j * CELL });
export const spotAt = (x: number, z: number): Spot => ({ i: Math.round(x / CELL), j: Math.round(z / CELL) });
export const REACH = 4;
/** Squares where something can stand: flat ground around the middle of the town. */
export const isGround = ({ i, j }: Spot) => i * i + j * j <= REACH * REACH + 2;
const within = (s: Spot, b: { x0: number; x1: number; z0: number; z1: number }) => {
  const { x, z } = middle(s);
  return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
};
export const groundAt = (s: Spot, soil?: Soil): Ground =>
  within(s, ICE) || soil?.ice.some(q => same(q, s)) ? 'ice' : within(s, HIGH) ? 'high' : soil?.warm.some(q => same(q, s)) ? 'warm' : 'plain';
export const isBeside = (a: Spot, b: Spot) => Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1;
export const allSpots: Spot[] = Array.from({ length: 81 }, (_, k) => ({ i: (k % 9) - 4, j: Math.floor(k / 9) - 4 })).filter(isGround);

/** The slope below the high ground. A test looks whether this is still true of the land. */
const STEEP: Spot[] = [[1, -4], [1, -3], [1, -2], [1, -1], [2, -1], [3, -1], [4, -1]].map(([i, j]) => ({ i, j }));
/** The 54 squares where something can really stand. */
export const SQUARES = allSpots.filter(s => !STEEP.some(q => same(q, s)));
export const isSquare = (s: Spot) => SQUARES.some(q => same(q, s));

/** What one building gives on a square, and why. */
export function givesAt(id: string, s: Spot, others: Stands[], soil?: Soil): { gives: Record<Good, number>; why: string[] } {
  const b = buildingOf(id);
  const gives = { beds: b.beds ?? 0, air: b.air ?? 0, food: b.food ?? 0, power: b.power ?? 0 };
  const why: string[] = [];
  const more = (x: Gives & { says: string }, times = 1) => {
    for (const g of GOODS) if (x[g]) why.push(`+${x[g] * times} ${g}: ${x.says}`);
    for (const g of GOODS) gives[g] += (x[g] ?? 0) * times;
  };
  if (b.on && groundAt(s, soil) === b.on.ground) more(b.on);
  if (b.beside && others.some(o => o.id === b.beside!.id && isBeside(o, s))) more(b.beside);
  const many = b.each ? others.filter(o => o.id === b.each!.id && isBeside(o, s)).length : 0;
  if (many) more(b.each!, many);
  return { gives, why };
}

export interface Sums { has: Record<Good, number>; needs: Record<Good, number>; enough: boolean }
export function sums(town: Stands[], people = PEOPLE, soil?: Soil): Sums {
  const has = { beds: 0, air: 0, food: 0, power: 0 };
  let uses = 0;
  for (const t of town) {
    const { gives } = givesAt(t.id, t, town, soil);
    for (const g of GOODS) has[g] += gives[g];
    uses += buildingOf(t.id).uses;
  }
  const needs = { beds: people, air: people, food: people, power: uses };
  return { has, needs, enough: GOODS.every(g => has[g] >= needs[g]) };
}

// ---------- yards and wishes ----------

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (i: number, j: number) => (i + REACH + 1) + (j + REACH + 1) * (REACH * 2 + 3);
const grid = (town: Stands[]) => {
  const on: (Stands | undefined)[] = [];
  for (const t of town) on[key(t.i, t.j)] = t;
  return on;
};

/** An empty square with buildings on at least three sides gets a glass roof. Its neighbours decide what it becomes. */
export function yards(town: Stands[]): Yard[] {
  const on = grid(town);
  const out: Yard[] = [];
  for (const { i, j } of SQUARES) {
    if (on[key(i, j)]) continue;
    let round = 0;
    let homes = 0;
    const has = new Set<string>();
    for (const [a, b] of SIDES) {
      const t = on[key(i + a, j + b)];
      if (!t) continue;
      round++;
      has.add(t.id);
      if (t.id === 'home' || t.id === 'shipHouse') homes++;
    }
    if (round < 3) continue;
    const kind: YardKind = has.has('greenhouse') ? 'orchard' : has.has('canteen') ? 'table' : has.has('school') || homes >= 3 ? 'playground' : has.has('iceWorks') ? 'rink' : 'washing';
    out.push({ i, j, kind });
  }
  return out;
}

/** What a home has of the three things that everybody wants. Whoever knows the yards already can hand them over. */
export function wishes(home: Spot, town: Stands[], all = yards(town)): Wishes {
  let loud = false;
  const has: Wishes = { quiet: false, green: false, yard: false };
  for (const t of town) {
    if (!isBeside(t, home)) continue;
    const b = buildingOf(t.id);
    if (b.loud) loud = true;
    for (const w of b.helps ?? []) has[w] = true;
  }
  for (const y of all) {
    if (!isBeside(y, home)) continue;
    has.yard = true;
    if (y.kind === 'orchard') has.green = true;
  }
  return { quiet: has.quiet || !loud, green: has.green, yard: has.yard };
}
export const allThree = (w: Wishes) => w.quiet && w.green && w.yard;
/** Golden windows: a home where all three wishes are true. */
export const isGolden = (home: Stands, town: Stands[]) => home.id === 'home' && allThree(wishes(home, town));
export const goldenHomes = (town: Stands[]) => {
  const all = yards(town);
  return town.filter(t => t.id === 'home' && allThree(wishes(t, town, all)));
};

// ---------- the first day ----------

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
