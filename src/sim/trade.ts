// Trade between the player's own towns and worlds. Every place makes one ware, and everybody else wants it.
// Goods travel along any chain of routes, so a good place for a harbour is worth more than a big one.
// All numbers are in trade.json. Nothing here needs Earth.
import { monthName } from './calendar';
import { met, stillNeeds } from './conditions';
import { bodyOf, cargoOf, isOpen, midSentence, onOrIn, townName, worldOf } from './data';
import { changeConfidence } from './investors';
import { wholeNumber } from './luck';
import { cents, moveMoney, spend } from './money';
import { cheerUp, levelOf } from './mood';
import { tell } from './news';
import { takeMaterials } from './ports';
import { rulesFor } from './rules';
import { wornNow } from './wear';
import type { GameData, GameState, Route, RouteKind, RouteSize, Trade, Ware, World } from './types';

/** The rules in force for trade. They are those of the first world: its dust storms close the roads, and its great works help. */
export const tradeRules = (files: GameData, s: GameState): GameData => rulesFor(files, s, files.worlds[0].id);

const tenth = (x: number) => Math.round(x * 10) / 10;
const LEAST = 0.05;

export const freshTrade = (): Trade => ({ routes: [], wish: null, nextWish: 0 });
export const tradeOpen = (data: GameData, s: GameState): boolean => met(s, data.trade.needs);
export const wareOf = (data: GameData, id: string): Ware => data.trade.wares.find(w => w.id === id)!;
/** Everywhere that somebody lives and makes something. */
export const tradePlaces = (data: GameData, s: GameState): World[] => data.worlds.filter(w => isOpen(w) && !!w.ware && s.colonies[w.id].people > 0);

/** Two places always have the same route, whichever way round they are named. */
export const routeBetween = (s: GameState, a: string, b: string): Route | undefined => s.trade.routes.find(r => r.ends.includes(a) && r.ends.includes(b));
export const routesAt = (s: GameState, id: string): Route[] => s.trade.routes.filter(r => r.ends.includes(id));
const sameWorld = (data: GameData, ends: [string, string]) => bodyOf(worldOf(data, ends[0])) === bodyOf(worldOf(data, ends[1]));
/** Towns on one world are joined by road, and worlds by ships. Give it the rules of the moment. */
export const routeKind = (rules: GameData, ends: [string, string]): RouteKind => (sameWorld(rules, ends) ? rules.trade.kinds.road : rules.trade.kinds.line);
export const sizeOf = (rules: GameData, ends: [string, string], level: number): RouteSize => routeKind(rules, ends).sizes[level - 1];
export const routeName = (data: GameData, ends: [string, string]): string => ends.map(id => townName(worldOf(data, id)).replace(/^the /, 'The ')).join(' \u2013 ');
/** How many routes can end here. */
export const routesMost = (rules: GameData, id: string): number => rules.trade.routesEach + (worldOf(rules, id).trade?.routes ?? 0);
/** Tonnes that fit on it every month, both ways together. */
export const routeRoom = (rules: GameData, ends: [string, string], level: number): number => (level === 0 ? 0 : tenth(sizeOf(rules, ends, level).carries * routeKind(rules, ends).carriesTimes));
/** What it costs every month to keep it going. */
export function routeRuns(rules: GameData, ends: [string, string], level: number): number {
  if (level === 0) return 0;
  const cheap = sameWorld(rules, ends) ? 1 : Math.min(...ends.map(id => worldOf(rules, id).trade?.runsTimes ?? 1));
  return cents(sizeOf(rules, ends, level).runs * routeKind(rules, ends).runsTimes * cheap);
}

/** How much people there make and buy, compared with a content town that is as good as new. Worn and unhappy towns do less of both. */
export function tradeSpirit(data: GameData, s: GameState, id: string): number {
  const c = s.colonies[id];
  const mood = levelOf(data, c).effects.find(e => e.change === 'settings.work.handsTimes')?.times ?? 1;
  return cents(mood * (1 - ((1 - data.trade.wornTimes) * wornNow(data, c)) / 100));
}

// ---------- what travels where ----------

export interface Delivery {
  ware: string;
  from: string;
  to: string;
  tonnes: number;
  millions: number;
  /** the routes it takes, one after another */
  way: string[];
}
export interface TradePlan {
  list: Delivery[];
  /** tonnes on every route, and the most that fits */
  used: Record<string, number>;
  room: Record<string, number>;
  /** for every place: what arrives of each ware, and the wares that people have enough of */
  gets: Record<string, Record<string, number>>;
  has: Record<string, string[]>;
  /** what each place makes in a month, and how much of every other ware its people want */
  makes: Record<string, number>;
  wants: Record<string, number>;
  income: number;
  cost: number;
}
type Built = Pick<Route, 'id' | 'ends' | 'level'>;

/** The same question is asked many times in a month, so the last few answers are kept. */
let recent: { rules: GameData; key: string; plan: TradePlan }[] = [];

/** A month of trade. Without a list of routes it takes those that work today. It changes nothing. */
export function tradePlan(files: GameData, s: GameState, routes: Built[] = s.trade.routes): TradePlan {
  const rules = tradeRules(files, s);
  const places = tradePlaces(rules, s);
  const working = routes.filter(r => r.level > 0);
  const key = JSON.stringify([working.map(r => [r.id, r.level]), places.map(w => [w.id, w.ware, s.colonies[w.id].people, tradeSpirit(rules, s, w.id)])]);
  const same = recent.find(x => x.rules === rules && x.key === key);
  if (same) return same.plan;
  const plan = workOut(rules, s, places, working);
  recent = [{ rules, key, plan }, ...recent.slice(0, 23)];
  return plan;
}

function workOut(rules: GameData, s: GameState, places: World[], working: Built[]): TradePlan {
  const { trade } = rules;
  const plan: TradePlan = { list: [], used: {}, room: {}, gets: {}, has: {}, makes: {}, wants: {}, income: 0, cost: 0 };
  const left: Record<string, number> = {};
  for (const r of working) {
    plan.used[r.id] = 0;
    plan.room[r.id] = left[r.id] = routeRoom(rules, r.ends, r.level);
    plan.cost += routeRuns(rules, r.ends, r.level);
  }
  const stock: Record<string, number> = {};
  for (const w of places) {
    const people = s.colonies[w.id].people * tradeSpirit(rules, s, w.id);
    plan.gets[w.id] = {};
    plan.makes[w.id] = stock[w.id] = tenth(people * wareOf(rules, w.ware!).makesEach * trade.makesTimes);
    plan.wants[w.id] = tenth(people * trade.wantsEach);
  }
  // Everybody who would like to have something, and everybody who could send it.
  const pairs = places.flatMap(to => places.filter(from => from.ware !== to.ware).map(from => {
    const ware = wareOf(rules, from.ware!);
    return { from: from.id, to: to.id, ware: ware.id, price: (bodyOf(from) === bodyOf(to) ? ware.near : ware.far) * trade.payTimes };
  }));
  for (let n = 0; n < 200 && working.length > 0; n++) {
    // What pays most for the room that it takes goes first.
    let best: { pair: (typeof pairs)[number]; way: string[]; worth: number } | null = null;
    const ways = new Map<string, Map<string, string[]>>();
    for (const pair of pairs) {
      if (stock[pair.from] < LEAST || plan.wants[pair.to] - (plan.gets[pair.to][pair.ware] ?? 0) < LEAST) continue;
      if (!ways.has(pair.from)) ways.set(pair.from, waysFrom(pair.from, working, left));
      const way = ways.get(pair.from)!.get(pair.to);
      if (!way) continue;
      const worth = pair.price / way.length;
      if (!best || worth > best.worth + 1e-9) best = { pair, way, worth };
    }
    if (!best) break;
    const { pair, way } = best;
    const tonnes = Math.min(stock[pair.from], plan.wants[pair.to] - (plan.gets[pair.to][pair.ware] ?? 0), ...way.map(id => left[id]));
    stock[pair.from] = tenth(stock[pair.from] - tonnes);
    plan.gets[pair.to][pair.ware] = tenth((plan.gets[pair.to][pair.ware] ?? 0) + tonnes);
    for (const id of way) {
      left[id] = tenth(left[id] - tonnes);
      plan.used[id] = tenth(plan.used[id] + tonnes);
    }
    plan.list.push({ ware: pair.ware, from: pair.from, to: pair.to, tonnes: tenth(tonnes), millions: cents(tonnes * pair.price), way });
  }
  for (const w of places) plan.has[w.id] = Object.entries(plan.gets[w.id]).filter(([, t]) => t >= plan.wants[w.id] * trade.enough - 1e-9).map(([id]) => id);
  plan.income = cents(plan.list.reduce((n, x) => n + x.millions, 0));
  plan.cost = cents(plan.cost);
  return plan;
}

/** The shortest way from one place to every other, over routes that still have room. */
function waysFrom(start: string, routes: Built[], left: Record<string, number>): Map<string, string[]> {
  const ways = new Map<string, string[]>([[start, []]]);
  const todo = [start];
  for (let i = 0; i < todo.length; i++) {
    for (const r of routes) {
      if (left[r.id] < LEAST || !r.ends.includes(todo[i])) continue;
      const to = r.ends[0] === todo[i] ? r.ends[1] : r.ends[0];
      if (ways.has(to)) continue;
      ways.set(to, [...ways.get(todo[i])!, r.id]);
      todo.push(to);
    }
  }
  return ways;
}

/** What trade brings in a month, less what the routes cost. */
export function tradeMoney(files: GameData, s: GameState): number {
  if (s.trade.routes.length === 0) return 0;
  const { income, cost } = tradePlan(files, s);
  return cents(income - cost);
}

/** All routes as they will be when everything that was ordered is ready. */
const soon = (s: GameState): Built[] => s.trade.routes.map(r => ({ id: r.id, ends: r.ends, level: r.next?.level ?? r.level }));

/** What a new route, or the next size of one, would change each month: money, and wares that people would then have. */
export function routeGives(files: GameData, s: GameState, from: string, to: string): { millions: number; wares: { place: string; ware: string }[] } {
  const before = soon(s);
  const old = routeBetween(s, from, to);
  const level = (old?.next?.level ?? old?.level ?? 0) + 1;
  const after = old ? before.map(r => (r.id === old.id ? { ...r, level } : r)) : [...before, { id: `${from}~${to}`, ends: [from, to] as [string, string], level }];
  const [a, b] = [tradePlan(files, s, before), tradePlan(files, s, after)];
  return {
    millions: cents(b.income - b.cost - a.income + a.cost),
    wares: Object.entries(b.has).flatMap(([place, list]) => list.filter(w => !a.has[place].includes(w)).map(ware => ({ place, ware }))),
  };
}

/** How close everybody is to having everything: the wares that people have enough of, counted in every place, and all there could be. */
export function tradeReach(data: GameData, s: GameState): { has: number; all: number } {
  const places = tradePlaces(data, s);
  const { has } = tradePlan(data, s);
  const wares = new Set(places.map(w => w.ware)).size;
  return { has: places.reduce((n, w) => n + has[w.id].length, 0), all: places.length * (wares - 1) };
}

// ---------- building ----------

/** A yard on another world that could build a freighter now: it stands, is not broken, and has what it takes. */
export function yardForRoute(files: GameData, s: GameState): { world: string; uses: Record<string, number>; short: string | null } | null {
  let missing: ReturnType<typeof yardForRoute> = null;
  for (const w of files.worlds) {
    const c = s.colonies[w.id];
    const port = c.people > 0 ? c.machines.find(m => m.spot !== null && !m.repair && m.wish !== 'rest' && cargoOf(files, m.cargo).port) : undefined;
    if (!port) continue;
    const { uses } = cargoOf(rulesFor(files, s, w.id), port.cargo).port!;
    const less = Object.entries(uses).find(([id, n]) => c.materials[id] < n);
    if (!less) return { world: w.id, uses, short: null };
    missing ??= { world: w.id, uses, short: `It takes ${less[1]} t of ${midSentence(files, files.materials.find(m => m.id === less[0])!.name)}, and ${w.name} has ${Math.floor(c.materials[less[0]])} t.` };
  }
  return missing;
}

/** The price of a new route, or of the next size. */
export function routePrice(rules: GameData, s: GameState, from: string, to: string, yard?: string): number {
  const old = routeBetween(s, from, to);
  const size = sizeOf(rules, [from, to], (old?.level ?? 0) + 1);
  return Math.max(0, size.millions - (yard ? rules.trade.yardSaves : 0));
}

export function whyNotRoute(files: GameData, s: GameState, a: { from: string; to: string; yard?: string }): string | null {
  if (!tradeOpen(files, s)) return `Trade needs ${stillNeeds(files, s, files.trade.needs)} first.`;
  const ends = [a.from, a.to].map(id => files.worlds.find(w => w.id === id));
  if (!ends[0] || !ends[1] || ends[0] === ends[1]) return 'Choose two places.';
  const places = tradePlaces(files, s);
  for (const w of ends) if (!places.includes(w!)) return `Nobody lives ${onOrIn(w!)}.`;
  const rules = tradeRules(files, s);
  const both: [string, string] = [a.from, a.to];
  const { most, sizes } = routeKind(rules, both);
  const old = routeBetween(s, a.from, a.to);
  if (old?.next) return `It is being built, and ready in ${monthName(files, old.next.ready)}.`;
  const level = (old?.level ?? 0) + 1;
  if (level > sizes.length) return 'There is nothing bigger.';
  if (level > most) {
    const idea = files.technology.find(t => !s.tech.done.includes(t.id) && t.effects.some(e => e.change === `trade.kinds.${sameWorld(rules, both) ? 'road' : 'line'}.most`));
    return idea ? `Needs ${idea.name} research first.` : 'Nobody knows yet how to build that.';
  }
  if (!old) for (const w of ends) if (routesAt(s, w!.id).length >= routesMost(rules, w!.id)) return `${townName(w!).replace(/^the /, 'The ')} has room for ${routesMost(rules, w!.id)} routes.`;
  const road = sameWorld(rules, both);
  if (a.yard !== undefined) {
    const yard = road ? null : yardForRoute(files, s);
    if (!yard || yard.world !== a.yard) return 'No yard there can build a freighter.';
    if (yard.short) return yard.short;
  } else if (!road && !rules.settings.pads.open) return 'Nobody may launch from Earth, so new freighters have to come from a yard on another world.';
  const price = routePrice(rules, s, a.from, a.to, a.yard);
  return s.cash < price ? `It costs $${price}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}

export function openRoute(files: GameData, s: GameState, a: { from: string; to: string; yard?: string }): void {
  const rules = tradeRules(files, s);
  const ends: [string, string] = [a.from, a.to];
  const old = routeBetween(s, a.from, a.to);
  const level = (old?.level ?? 0) + 1;
  spend(s, 'New trade routes', routePrice(rules, s, a.from, a.to, a.yard), 'investment');
  if (a.yard) takeMaterials(s.colonies[a.yard], yardForRoute(files, s)!.uses);
  const next = { level, ready: s.month + sizeOf(rules, ends, level).months };
  s.trade = { ...s.trade, routes: old ? s.trade.routes.map(r => (r === old ? { ...r, next } : r)) : [...s.trade.routes, { id: `${a.from}~${a.to}`, ends, level: 0, next }] };
}

export const whyNotClose = (s: GameState, id: string): string | null => (s.trade.routes.some(r => r.id === id) ? null : 'There is no such route.');
export function closeRoute(s: GameState, id: string): void {
  s.trade = { ...s.trade, routes: s.trade.routes.filter(r => r.id !== id) };
}

// ---------- month by month ----------

/** At the end of a month everything that travelled is paid, and people enjoy what arrived. */
export function tradeMonth(files: GameData, s: GameState): void {
  const none = s.trade.routes.every(r => r.level === 0);
  const plan = none ? null : tradePlan(files, s);
  for (const [id, c] of Object.entries(s.colonies)) c.wares = plan?.has[id] ?? [];
  if (!plan) return;
  moveMoney(s, 'Trade between your worlds', plan.income, 'income');
  moveMoney(s, 'Running the trade routes', -plan.cost, 'cost');
}

/** In the morning new routes open, and somebody may wish for something. */
export function routesMonth(files: GameData, s: GameState): void {
  if (!tradeOpen(files, s)) return;
  for (const r of s.trade.routes) {
    if (!r.next || r.next.ready > s.month) continue;
    const size = sizeOf(files, r.ends, r.next.level);
    tell(s, 'good', `${size.name}: ${routeName(files, r.ends)}`, `${size.note} It carries ${Math.round(routeRoom(tradeRules(files, s), r.ends, r.next.level))} t every month.`, false);
    s.trade = { ...s.trade, routes: s.trade.routes.map(x => (x === r ? { ...r, level: r.next!.level, next: null } : x)) };
  }
  if (!s.silence) wishes(files, s);
}

function wishes(files: GameData, s: GameState): void {
  const { first, low, high, lasts, prize } = files.trade.wishes;
  const { wish } = s.trade;
  if (s.trade.nextWish === 0) s.trade = { ...s.trade, nextWish: s.month + first };
  const later = (from: number) => from + wholeNumber(low, high, s.luck, 'wishGap', s.month, 'gap');
  if (wish) {
    const world = files.worlds.find(w => w.id === wish.place);
    const ware = wareOf(files, wish.ware);
    if (world && (s.colonies[wish.place]?.wares ?? []).includes(wish.ware)) {
      moveMoney(s, 'Trade between your worlds', prize.cash, 'income');
      cheerUp(files, s, world, prize.mood);
      changeConfidence(s, prize.confidence, 'A wish came true');
      tell(s, 'good', `${ware.name} at last`, `The first crate ${onOrIn(world)} was opened with music. They pay $${prize.cash}M for it, and everybody is happier.`, false);
      s.trade = { ...s.trade, wish: null, nextWish: later(s.month) };
    } else if (!world || s.month >= wish.until || s.colonies[wish.place].people === 0) {
      if (world) tell(s, 'plain', `No ${midSentence(files, ware.name)} ${onOrIn(world)}`, 'They have stopped asking.', false);
      s.trade = { ...s.trade, wish: null, nextWish: later(s.month) };
    }
    return;
  }
  if (s.month < s.trade.nextWish) return;
  const places = tradePlaces(files, s);
  const has = tradePlan(files, s, soon(s)).has;
  const list = places.flatMap(to => places.filter(from => from.ware !== to.ware && !has[to.id].includes(from.ware!)).map(from => ({ place: to, ware: from.ware! })));
  if (list.length === 0) {
    s.trade = { ...s.trade, nextWish: later(s.month) };
    return;
  }
  const { place, ware } = list[wholeNumber(0, list.length - 1, s.luck, 'wish', s.month, 'which')];
  const where = onOrIn(place);
  s.trade = { ...s.trade, wish: { ware, place: place.id, until: s.month + lasts } };
  tell(s, 'plain', `A wish ${where}`, `${wareOf(files, ware).wish.replace('{in}', where).replace('{In}', where[0].toUpperCase() + where.slice(1))} A trade route could bring some.`, false);
}
