// The whole chapter as plain data: which day it is, who lives where, what stands, and what Uma has on her bench.
// Every function takes a game and gives back a new one, so a game can be kept, compared and saved as it is.
import mars from '../data/mars.json';
import { clamp, luck } from './noise';
import {
  BUILDINGS, buildingOf, goldenHomes, GOODS, groundAt, isSquare, same, SQUARES, sums, WISHES, wishes, yards,
  type Good, type Soil, type Spot, type Stands, type Wish,
} from './town';

export interface Household { id: string; name: string; ship: number }
export const HOUSEHOLDS = mars.households as Household[];
export const MONTHS = mars.months;
export const LAST_DAY = MONTHS.length - 1;
/** On which day ship one, two and three land. */
export const SHIPS = mars.ships;
export const A_HOME = 4;
export const BLUE = mars.wishes as { id: string; day: number }[];
export const OPEN_DAY = mars.bench.open;
const { days: BENCH_DAYS, boxes: BOXES, take: TAKE } = mars.bench;

/** Something that waits to be placed. n is the name that the building keeps for ever. */
export interface Box { id: string; n: number; red?: boolean }
/** Uma's bench on one evening. */
export interface Bench {
  /** how often it was filled on this day */
  round: number;
  boxes: string[];
  /** the n of what was taken from each place, or null */
  taken: (number | null)[];
  /** the place of the box that the town lacks most */
  most: number;
}
export interface Game {
  version: 1;
  /** all luck of this game comes from here */
  seed: number;
  day: number;
  /** the big thing of this day is done */
  did: boolean;
  /** the households that have arrived */
  here: string[];
  /** the home (n) of each household that has one */
  homes: Record<string, number>;
  town: Stands[];
  waiting: Box[];
  bench: Bench | null;
  soil: Soil;
  /** the next n */
  next: number;
  /** blue wishes that are done */
  wishes: string[];
  /** what the player decided, such as { percival: 'friend' } */
  choices: Record<string, string>;
  stars: Record<string, number>;
  /** the name of the town, and of the child */
  name: string | null;
  child: string | null;
}

/** A game on its first day: six boxes and eight people. Or the evening of it, when the town already stands. */
export function newGame(seed = 1, town: Stands[] | null = null): Game {
  const g: Game = {
    version: 1, seed, day: 0, did: false, here: HOUSEHOLDS.filter(h => h.ship === 1).map(h => h.id), homes: {}, town: [], waiting: [], bench: null,
    soil: { ice: [], warm: [] }, next: 0, wishes: [], choices: {}, stars: {}, name: null, child: null,
  };
  if (!town) return give(g, ...mars.crates);
  return settle({ ...g, did: true, town: [...town], next: Math.max(-1, ...town.map(t => t.n)) + 1 });
}

// ---------- who is here ----------

export const monthOf = (g: Game) => MONTHS[clamp(g.day, 0, LAST_DAY)];
export const peopleOf = (g: Game) => g.here.length * A_HOME + (g.child ? 1 : 0);
/** How many there will be when the next ship is here. People begin to talk about it four days before. */
export function peopleSoon(g: Game): number {
  const next = SHIPS.findIndex((day, k) => day > 0 && HOUSEHOLDS.some(h => h.ship === k + 1 && !g.here.includes(h.id)));
  const more = next > 0 && SHIPS[next] - g.day <= 4 ? HOUSEHOLDS.filter(h => h.ship === next + 1 && !g.here.includes(h.id)).length * A_HOME : 0;
  return peopleOf(g) + more;
}
/** Who lives in the home with this n. */
export const householdOf = (g: Game, n: number): Household | null => HOUSEHOLDS.find(h => g.homes[h.id] === n) ?? null;

/** Whoever has no home yet moves into the next one that is free. */
function settle(g: Game): Game {
  const homes = { ...g.homes };
  const taken = new Set(Object.values(homes));
  const free = g.town.filter(t => t.id === 'home' && !taken.has(t.n)).sort((a, b) => a.n - b.n);
  for (const id of g.here) if (homes[id] === undefined && free.length) homes[id] = free.shift()!.n;
  return { ...g, homes };
}

/** A ship has landed: its people, and a home in a box for each household. */
export function arrive(g: Game, ship: number): Game {
  const who = HOUSEHOLDS.filter(h => h.ship === ship && !g.here.includes(h.id)).map(h => h.id);
  return settle(give({ ...g, here: [...g.here, ...who] }, ...who.map(() => 'home')));
}

// ---------- boxes, placing, moving ----------

const kilnStands = (g: Game) => g.town.some(t => t.id === 'kiln');
/** These stay as they are, all others get red walls one day. */
const KEEPS = ['canteen', 'kiln', 'bellTower', 'shipHouse', 'radioMast', 'solarField'];
/** New boxes that wait to be placed. Since the kiln burns they are made here, and red. */
export function give(g: Game, ...ids: string[]): Game {
  const red = kilnStands(g);
  const boxes = ids.map((id, k): Box => ({ id, n: g.next + k, ...(red && !KEEPS.includes(id) && !buildingOf(id).lays ? { red: true } : {}) }));
  return { ...g, next: g.next + ids.length, waiting: [...g.waiting, ...boxes] };
}
/** Why something cannot stand there, or null when it can. */
export function whyNot(g: Game, id: string, s: Spot): 'steep' | 'taken' | 'cold' | 'already' | null {
  if (!isSquare(s)) return 'steep';
  const b = buildingOf(id);
  if (b.lays) return groundAt(s, g.soil) === 'plain' ? null : 'already';
  if (g.town.some(t => same(t, s))) return 'taken';
  return b.needs && groundAt(s, g.soil) !== b.needs ? 'cold' : null;
}
/** Puts a waiting box down. When it cannot stand there, nothing happens. */
export function place(g: Game, n: number, { i, j }: Spot): Game {
  const box = g.waiting.find(b => b.n === n);
  if (!box || whyNot(g, box.id, { i, j })) return g;
  const waiting = g.waiting.filter(b => b !== box);
  const { lays } = buildingOf(box.id);
  if (lays) return { ...g, waiting, soil: { ...g.soil, [lays]: [...g.soil[lays], { i, j }] } };
  return settle({ ...g, waiting, town: [...g.town, { ...box, i, j }] });
}
/** Takes a building into the hand. It costs nothing, and whoever lives there still does. */
export function lift(g: Game, n: number): Game {
  const s = g.town.find(t => t.n === n);
  if (!s) return g;
  const { i: _, j: __, ...box } = s;
  return { ...g, town: g.town.filter(t => t !== s), waiting: [...g.waiting, box] };
}
export function move(g: Game, n: number, to: Spot): Game {
  const s = g.town.find(t => t.n === n);
  if (!s) return g;
  const up = lift(g, n);
  return whyNot(up, s.id, to) ? g : place(up, n, to);
}
/** Ground that was laid can be taken up again while nothing that needs it stands there. */
export function takeUp(g: Game, s: Spot): Game {
  const kind = (['ice', 'warm'] as const).find(k => g.soil[k].some(q => same(q, s)));
  if (!kind || g.town.some(t => same(t, s))) return g;
  return give({ ...g, soil: { ...g.soil, [kind]: g.soil[kind].filter(q => !same(q, s)) } }, `${kind}Ground`);
}
/** Whatever came from the bench can go back to Uma, so that a full town is never a dead end. */
export const canGoBack = (id: string) => !!buildingOf(id).bench;
export const giveBack = (g: Game, n: number): Game => ({ ...g, waiting: g.waiting.filter(b => b.n !== n || !canGoBack(b.id)) });

/** The cream house that gets red walls tonight: homes first, the oldest first. */
export const nextRed = (g: Game): Stands | null =>
  kilnStands(g) ? [...g.town].filter(t => !t.red && !KEEPS.includes(t.id)).sort((a, b) => Number(b.id === 'home') - Number(a.id === 'home') || a.n - b.n)[0] ?? null : null;

// ---------- what is missing ----------

const MAKES: Record<Good, string> = { beds: 'home', air: 'iceWorks', food: 'greenhouse', power: 'solarField' };
/** What there is too little of for everybody who is here, and how much. Nothing in it: everybody has enough. */
export function enough(g: Game, people = peopleOf(g)): { good: Good; by: number }[] {
  const s = sums(g.town, people, g.soil);
  return GOODS.filter(k => s.has[k] < s.needs[k]).map(good => ({ good, by: s.needs[good] - s.has[good] }));
}
/** Homes that still miss one of the three wishes. */
export const missing = (g: Game, wish: Wish) => {
  const all = yards(g.town);
  return g.town.filter(t => t.id === 'home' && !wishes(t, g.town, all)[wish]);
};
export const golden = (g: Game) => goldenHomes(g.town).map(t => t.n);

const countOf = (g: Game, id: string) => g.town.filter(t => t.id === id).length + g.waiting.filter(b => b.id === id).length;
/** What everybody has, as if all boxes that wait stood somewhere ordinary already. */
function supply(g: Game, people: number) {
  const s = sums(g.town, people, g.soil);
  for (const { id } of g.waiting) {
    const b = buildingOf(id);
    for (const k of GOODS) s.has[k] += b[k] ?? 0;
    s.needs.power += b.uses;
  }
  // The homes of those who come need light, too.
  s.needs.power += Math.max(0, (people - s.has.beds) / A_HOME);
  return s;
}
/** What Uma could have on her bench today. Nothing that has no place to stand. */
const onBench = (g: Game) => BUILDINGS.filter(b => b.bench && b.bench.from <= g.day && countOf(g, b.id) < (b.bench.most ?? 99)
  && (!b.needs || SQUARES.some(q => !whyNot(g, b.id, q))));

/** Goods of which there is too little, the worst one first. Beds come with the ships. */
function short(g: Game, people: number): Good[] {
  const s = supply(g, people);
  return GOODS.filter(k => k !== 'beds' && s.has[k] < s.needs[k]).sort((a, b) => s.has[a] / s.needs[a] - s.has[b] / s.needs[b]);
}
/** The building that the town lacks most: for today, or else for those who are coming, or else for what homes wish for. */
export function lacksMost(g: Game): string {
  const now = short(g, peopleOf(g));
  if (now.length) return MAKES[now[0]];
  // Whatever else is built needs power first.
  const s = supply(g, peopleOf(g));
  if (s.has.power - s.needs.power < 2) return MAKES.power;
  const soon = short(g, peopleSoon(g));
  if (soon.length) return MAKES[soon[0]];
  const most = WISHES.map(w => ({ w, n: missing(g, w).length })).sort((a, b) => b.n - a.n)[0];
  const help = most.n ? onBench(g).find(b => b.helps?.includes(most.w) && useful(g, b.id)) : null;
  return help?.id ?? 'greenhouse';
}
/** Whether a building would do any good in this town now. */
export function useful(g: Game, id: string): boolean {
  const b = buildingOf(id);
  const s = supply(g, peopleSoon(g));
  const spare = { beds: 0, air: 6, food: 6, power: 6 };
  if (GOODS.some(k => b[k] && s.has[k] < s.needs[k] + spare[k])) return b.id !== 'powerBank' || countOf(g, 'solarField') > 1;
  return !!b.helps?.some(w => missing(g, w).length > 0) || (!!b.helps && peopleSoon(g) > peopleOf(g));
}

// ---------- Uma's bench ----------

export const benchToday = (g: Game) => BENCH_DAYS.includes(g.day);
/** How many boxes one may still take today. */
export const mayTake = (g: Game) => (g.bench ? TAKE - g.bench.taken.filter(n => n !== null).length : 0);

/** Four different boxes: what the town lacks most, whatever is new today, and then what would help. What would not comes last.
 *  On the day of the list three of them hold what is still missing, so that nobody can miss it. */
function fill(g: Game, round: number): Bench {
  const roll = luck(g.seed * 7919 + g.day * 131 + round * 17);
  const shuffle = <T>(list: T[]) => list.map(x => ({ x, r: roll() })).sort((a, b) => a.r - b.r).map(({ x }) => x);
  const most = lacksMost(g);
  const rest = shuffle(onBench(g).map(b => b.id).filter(id => id !== most));
  const isNew = (id: string) => buildingOf(id).bench!.from === g.day && countOf(g, id) === 0;
  const good = rest.filter(id => useful(g, id) || isNew(id)).sort((a, b) => Number(isNew(b)) - Number(isNew(a)));
  const gaps = g.day >= OPEN_DAY ? short(g, peopleOf(g)).map(k => MAKES[k]) : [];
  const list = gaps.length ? [...[0, 1, 2].map(k => gaps[k % gaps.length]), good.find(id => !gaps.includes(id)) ?? rest[0]] : [...new Set([most, ...good, ...rest])].slice(0, BOXES);
  const boxes = shuffle(list);
  return { round, boxes, taken: boxes.map(() => null), most: boxes.indexOf(most) };
}
/** Uma opens the boxes of this evening. On the day of the list she fills them again and again. */
export function openBench(g: Game): Game {
  if (!benchToday(g)) return g;
  if (!g.bench) return { ...g, bench: fill(g, 0) };
  const { bench } = g;
  const placed = mayTake(g) === 0 && !g.waiting.some(b => bench.taken.includes(b.n));
  return g.day >= OPEN_DAY && placed ? { ...g, bench: fill(g, bench.round + 1) } : g;
}
/** Takes a box from the bench, or puts it back while it was not placed yet. */
export function take(g: Game, k: number): Game {
  const { bench } = g;
  if (!bench || !bench.boxes[k]) return g;
  const n = bench.taken[k];
  const taken = [...bench.taken];
  if (n !== null) {
    if (!g.waiting.some(b => b.n === n)) return g;
    taken[k] = null;
    return { ...g, bench: { ...bench, taken }, waiting: g.waiting.filter(b => b.n !== n) };
  }
  if (!mayTake(g)) return g;
  taken[k] = g.next;
  return { ...give(g, bench.boxes[k]), bench: { ...bench, taken } };
}

// ---------- the story ----------

export const fulfil = (g: Game, wish: string): Game => (g.wishes.includes(wish) ? g : { ...g, wishes: [...g.wishes, wish] });
/** The blue wishes that are open, at most two at a time. */
export const openWishes = (g: Game) => BLUE.filter(w => w.day <= g.day && !g.wishes.includes(w.id)).slice(0, 2).map(w => w.id);
export const choose = (g: Game, what: string, how: string): Game => ({ ...g, choices: { ...g.choices, [what]: how } });
export const keepBest = (g: Game, part: string, n: number): Game => ({ ...g, stars: { ...g.stars, [part]: Math.max(g.stars[part] ?? 0, n) } });

/** Everybody sleeps, and months go by. Olga gives one old house red walls, and tomorrow there are new boxes. */
export function endDay(g: Game): Game {
  const red = nextRed(g);
  return { ...g, day: Math.min(LAST_DAY, g.day + 1), did: false, bench: null, town: red ? g.town.map(t => (t === red ? { ...t, red: true } : t)) : g.town };
}

// ---------- saved games ----------

const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isWhole = (x: unknown, lo = 0, hi = 1e9): x is number => isNumber(x) && Number.isInteger(x) && x >= lo && x <= hi;
const isThing = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const listOf = <T>(x: unknown, ok: (y: unknown) => boolean): x is T[] => Array.isArray(x) && x.every(ok);
const isWord = (x: unknown): x is string => typeof x === 'string' && x.length < 60;
const isName = (x: unknown) => x === null || isWord(x);
const mapOf = (x: unknown, ok: (y: unknown) => boolean) => isThing(x) && Object.values(x).every(ok);
const isSpot = (x: unknown) => isThing(x) && isWhole(x.i, -9, 9) && isWhole(x.j, -9, 9) && isSquare({ i: x.i, j: x.j });
const isBox = (x: unknown) => isThing(x) && isWord(x.id) && !!buildingOf(x.id) && isWhole(x.n) && (x.red === undefined || typeof x.red === 'boolean');
const isBench = (x: unknown) => x === null || (isThing(x) && isWhole(x.round) && isWhole(x.most, 0, 9) && listOf<string>(x.boxes, id => isWord(id) && !!buildingOf(id))
  && listOf(x.taken, n => n === null || isWhole(n)) && (x.taken as unknown[]).length === x.boxes.length);

/** Takes only a healthy game from the browser's memory. Anything else is null, and one begins anew. */
export function check(x: unknown): Game | null {
  if (!isThing(x) || x.version !== 1 || !isNumber(x.seed) || !isWhole(x.day, 0, LAST_DAY) || typeof x.did !== 'boolean' || !isWhole(x.next)) return null;
  if (!listOf<string>(x.here, id => HOUSEHOLDS.some(h => h.id === id)) || !mapOf(x.homes, n => isWhole(n))) return null;
  if (!listOf<Stands>(x.town, t => isBox(t) && isSpot(t)) || !listOf<Box>(x.waiting, isBox) || !isBench(x.bench)) return null;
  if (!isThing(x.soil) || !listOf(x.soil.ice, isSpot) || !listOf(x.soil.warm, isSpot)) return null;
  if (!listOf(x.wishes, isWord) || !mapOf(x.choices, isWord) || !mapOf(x.stars, isNumber) || !isName(x.name) || !isName(x.child)) return null;
  // Nobody shares a square or a name.
  const names = [...x.town, ...x.waiting].map(b => b.n);
  const { town, next } = x;
  if (new Set(names).size < names.length || names.some(n => n >= next) || town.some((t, k) => town.findIndex(q => same(q, t)) !== k)) return null;
  return x as unknown as Game;
}
