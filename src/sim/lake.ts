// The lake in front of a town on Titan. It rises and falls, storms cross it, and boats fetch what lies on the other
// side of it. A boat sails again and again to the place the player chose, as long as the way is open. Nothing about
// the lake is secret: the chart shows every shallow, and the forecast shows every storm. All numbers are under "lake"
// in worlds.json.
import { monthName } from './calendar';
import { carry } from './choices';
import { isCrewed } from './colony';
import { met } from './conditions';
import { cargoOf, midSentence, onOrIn, worldOf } from './data';
import { happens, roll, wholeNumber } from './luck';
import { standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import { learn } from './science';
import type { Cargo, Colony, Effect, GameData, GameState, Lake, LakeFind, LakePlace, LakeRules, LakeWater, LakeWeather, Machine, Sailing, SailOrder, SailWay, World } from './types';

const tenth = (x: number) => Math.round(x * 10) / 10;

export const waterAt = (rules: LakeRules, c: { chart: string[] }, spot: number): LakeWater => rules.waters.find(w => w.id === c.chart[spot])!;
export const shoreOf = (rules: LakeRules, id: string): LakePlace => rules.places.find(p => p.id === id)!;
export const blipOf = (rules: LakeRules, id: string): LakeFind => rules.blips.finds.find(f => f.id === id)!;
/** Where the boats live: in the middle of the near shore. */
export const harbour = (rules: LakeRules): number => (rules.deep - 1) * rules.wide + Math.floor(rules.wide / 2);

export function lakeBeside(rules: LakeRules, spot: number): number[] {
  const { wide, deep } = rules;
  const x = spot % wide;
  return [spot - wide, x < wide - 1 ? spot + 1 : -1, spot + wide, x > 0 ? spot - 1 : -1].filter(i => i >= 0 && i < wide * deep);
}

// ---------- the chart ----------

/** A lake that nobody has sailed on. The same luck number always gives the same one. */
export function freshLake(world: World, luck: string): Lake | null {
  const rules = world.lake;
  if (!rules) return null;
  let best = drawLake(rules, luck, `${world.id}/0`);
  for (let n = 1; n < 60 && !everyPlaceCanBeReached(rules, best); n++) best = drawLake(rules, luck, `${world.id}/${n}`);
  const { gapLow, gapHigh } = rules.blips;
  return {
    ...best, blip: null, nextBlip: wholeNumber(gapLow, gapHigh, luck, 'blip', 0, world.id), found: [], trips: [], orders: {}, auto: false, first: null, weather: null, next: 0, brought: 0,
  };
}

/** Land all round it, a long ridge across the middle with a few gaps, some islands, and the places that are worth a journey. */
function drawLake(rules: LakeRules, luck: string, name: string): { chart: string[]; places: Lake['places'] } {
  const { wide, deep } = rules;
  const [open, shallow, land, island, ridge] = [rules.waters[0].id, rules.waters[1].id, ...rules.waters.filter(w => w.land).map(w => w.id)];
  const home = harbour(rules);
  let n = 0;
  const dice = (low: number, high: number) => wholeNumber(low, high, luck, 'lake', n++, name);
  const chart: string[] = Array.from({ length: wide * deep }, () => open);
  const middle = Math.floor(deep / 2);
  // The corners are land, so that no lake is a rectangle.
  for (const [cx, cy] of [[0, 0], [wide - 1, 0], [0, deep - 1], [wide - 1, deep - 1]]) {
    const size = dice(1, 2);
    for (let a = 0; a <= size; a++) for (let b = 0; a + b <= size - (a > 0 && b > 0 ? 1 : 0); b++) chart[(cy === 0 ? b : cy - b) * wide + (cx === 0 ? a : cx - a)] = land;
  }
  // The ridge goes up and down a little. Each third of it has one gap.
  const third = wide / rules.gaps.length;
  const turn = dice(0, rules.gaps.length - 1);
  const gaps = rules.gaps.map((kind, i) => ({ kind, x: Math.min(wide - 1, Math.floor(((i + turn) % rules.gaps.length) * third) + dice(0, Math.max(0, Math.floor(third) - 1))) }));
  for (let x = 0; x < wide; x++) chart[middle * wide + x] = gaps.find(g => g.x === x)?.kind ?? ridge;
  const bumps = dice(2, 3);
  for (let i = 0; i < bumps; i++) {
    const x = dice(1, wide - 2);
    if (gaps.every(g => Math.abs(g.x - x) > 1)) chart[(middle - 1) * wide + x] = ridge;
  }
  const free = (i: number) => chart[i] === open && Math.abs((i % wide) - (home % wide)) + Math.abs(Math.floor(i / wide) - (deep - 1)) > 1 && gaps.every(g => g.x !== i % wide || Math.abs(Math.floor(i / wide) - middle) > 1);
  for (let i = 0; i < rules.islands; i++) {
    const list = chart.map((_, k) => k).filter(free);
    if (list.length > 0) chart[list[dice(0, list.length - 1)]] = i % 2 ? shallow : island;
  }
  const places: Lake['places'] = [];
  for (const p of rules.places) {
    const away = (i: number) => Math.min(99, ...places.map(x => Math.abs((x.spot % wide) - (i % wide)) + Math.abs(Math.floor(x.spot / wide) - Math.floor(i / wide))));
    const list = chart.map((_, i) => i).filter(i => free(i) && (Math.floor(i / wide) < middle) === p.far && (p.far || Math.abs((i % wide) - (home % wide)) + Math.abs(Math.floor(i / wide) - (deep - 1)) > 2));
    const wider = list.filter(i => away(i) >= 3);
    const from = wider.length > 0 ? wider : list.filter(i => away(i) >= 1);
    if (from.length > 0) places.push({ place: p.id, spot: from[dice(0, from.length - 1)], has: p.most });
  }
  return { chart, places };
}

const HIGH = 2;
/** Every place has to be reached at high tide by every gap, or else one of them would be there for nothing. */
function everyPlaceCanBeReached(rules: LakeRules, lake: { chart: string[]; places: Lake['places'] }): boolean {
  if (lake.places.length < rules.places.length) return false;
  return rules.gaps.every(gap => {
    const only = { chart: lake.chart.map(k => (rules.gaps.includes(k) && k !== gap && k !== rules.waters[1].id ? 'shut' : k)) };
    return lake.places.every(p => wayTo(rules, only, p.spot, HIGH, () => 1) !== null);
  });
}

/** The way with the lowest cost from the harbour to a square, or null if land or low water is in the way. */
function wayTo(rules: LakeRules, lake: { chart: string[] }, to: number, tide: number, cost: (spot: number) => number): number[] | null {
  const from = harbour(rules);
  const best = new Map<number, { cost: number; before: number }>([[from, { cost: 0, before: -1 }]]);
  const done = new Set<number>();
  for (;;) {
    let at = -1;
    for (const [i, x] of best) if (!done.has(i) && (at < 0 || x.cost < best.get(at)!.cost)) at = i;
    if (at < 0) return null;
    if (at === to) break;
    done.add(at);
    for (const i of lakeBeside(rules, at)) {
      const water = rules.waters.find(w => w.id === lake.chart[i]);
      if (!water || water.land || done.has(i) || (water.tide ?? 0) > tide) continue;
      const sum = best.get(at)!.cost + cost(i);
      if (!best.has(i) || sum < best.get(i)!.cost) best.set(i, { cost: sum, before: at });
    }
  }
  const path: number[] = [];
  for (let i = to; i !== from; i = best.get(i)!.before) path.unshift(i);
  return path;
}

// ---------- tide and storms ----------

/** How high the water stands: 0 is low, 1 is usual, 2 is high. For later months the weather is not known yet. */
export const tideAt = (rules: LakeRules, month: number, withWeather = true): number => Math.max(0, Math.min(HIGH, rules.tides[(month - 1) % rules.tides.length] + (withWeather ? rules.tideBy : 0)));

/** The squares that lie in a storm in a month. Storms drift from one side of the lake to the other, and everybody can see them come. */
export function stormsAt(rules: LakeRules, luck: string, world: string, month: number): Set<number> {
  const { wide, deep } = rules;
  const out = new Set<number>();
  for (let k = 0; k < rules.storms; k++) {
    // Each of them takes as many months as the lake is wide, and a few more until the next one comes.
    const round = wide + 3;
    const now = month + k * Math.floor(round / 2) + wholeNumber(0, round - 1, luck, 'stormStart', k, world);
    const [n, x] = [Math.floor(now / round), (now % round) - 1];
    const back = roll(luck, 'stormFrom', n * 7 + k, world) < 0.5;
    const col = back ? wide - 1 - x : x;
    const row = wholeNumber(0, deep - 2, luck, 'stormRow', n * 7 + k, world) + (x % 4 === 2 ? 1 : 0);
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (col + a >= 0 && col + a < wide && row + b >= 0 && row + b < deep) out.add((row + b) * wide + col + a);
  }
  return out;
}

const weatherOf = (rules: LakeRules, id: string): LakeWeather => rules.weather.find(w => w.id === id)!;
/** The weather that is there now or soon. */
export function airOf(data: GameData, s: GameState, worldId: string): { kind: LakeWeather; starts: number; ends: number; here: boolean } | null {
  const rules = worldOf(data, worldId).lake;
  const now = s.colonies[worldId].lake?.weather;
  return rules && now ? { kind: weatherOf(rules, now.id), starts: now.starts, ends: now.ends, here: now.starts <= s.month && now.ends > s.month } : null;
}
const here = (base: GameData, s: GameState, worldId: string): LakeWeather | null => {
  const c = s.colonies[worldId];
  const x = c?.lake && c.people > 0 ? airOf(base, s, worldId) : null;
  return x?.here ? x.kind : null;
};
export const lakeEffects = (base: GameData, s: GameState, worldId: string): Effect[] => here(base, s, worldId)?.effects ?? [];
export const lakeKey = (base: GameData, s: GameState, worldId: string): string => here(base, s, worldId)?.id ?? '';

/** Whether a building that drinks from the lake has to wait for other water. */
export function waitsForTide(rules: GameData, c: Colony, item: Cargo, m: Machine, month: number): boolean {
  const lake = item.tidal && c.heat ? rules.worlds.find(w => w.id === c.heat!.at)?.lake : undefined;
  return !!lake && lake.tideFree < 1 && !(lake.shores[c.map[m.spot!]] ?? []).includes(tideAt(lake, month));
}

// ---------- boats ----------

/** Everything that sends boats out, and how many are at home now. */
export function boatsAt(data: GameData, c: Colony, month: number): { machine: Machine; home: number }[] {
  return standing(c).filter(m => cargoOf(data, m.cargo).boats && !m.repair && m.outUntil <= month && m.wish !== 'rest' && isCrewed(cargoOf(data, m.cargo), c, m)).map(machine => ({ machine, home: Math.max(0, cargoOf(data, machine.cargo).boats! - c.lake!.trips.filter(t => t.from === machine.id).length) }));
}

export interface SailPlan {
  path: number[];
  months: number;
  /** how often it goes wrong, in a hundred */
  risk: number;
  /** what it would bring, and of what */
  of: string | null;
  tonnes: number;
}
/** What a boat would do if it left today, or null if no way is open. */
export function sailPlan(rules: LakeRules, s: GameState, worldId: string, to: number, way: SailWay): SailPlan | null {
  const lake = s.colonies[worldId].lake!;
  const storms = new Set([...stormsAt(rules, s.luck, worldId, s.month), ...stormsAt(rules, s.luck, worldId, s.month + 1)]);
  const danger = (i: number) => (waterAt(rules, lake, i).risk + (storms.has(i) ? rules.stormRisk : 0)) * rules.riskTimes;
  const careful = way === 'careful';
  const path = wayTo(rules, lake, to, tideAt(rules, s.month), careful ? i => danger(i) + 0.3 : i => 1 + danger(i) / 1000);
  if (!path) return null;
  const risk = path.reduce((n, i) => n + danger(i), 0) * (careful ? rules.careful.riskTimes : 1);
  const speed = rules.speed * (careful ? rules.careful.speedTimes : 1);
  const place = lake.places.find(p => p.spot === to);
  return { path, months: Math.max(1, Math.ceil((2 * path.length) / speed)), risk: Math.min(rules.riskMost, Math.round(risk)), of: place ? shoreOf(rules, place.place).of : null, tonnes: place ? Math.min(rules.holds, Math.floor(place.has)) : 0 };
}

/** Why a boat stays at home although it has an order, in a few words. Null if it can leave. */
export function whyWaits(rules: LakeRules, s: GameState, worldId: string, order: SailOrder): string | null {
  const plan = sailPlan(rules, s, worldId, order.to, order.way);
  if (!plan) return 'The water is too low to get there';
  return plan.of && plan.tonnes < rules.worthIt ? 'There is too little there now' : null;
}

/** The first month with water that is high enough, or null. The weather is not known, so this is only the tide. */
export function opensAgain(rules: LakeRules, lake: Lake, month: number, to: number): number | null {
  for (let n = 1; n <= rules.tides.length; n++) if (wayTo(rules, lake, to, tideAt(rules, month + n, false), () => 1)) return month + n;
  return null;
}

const noLake = (data: GameData, s: GameState, id: string): string | null => {
  const c = s.colonies[id];
  if (!data.worlds.find(w => w.id === id)?.lake || !c?.lake) return 'There is no lake.';
  return c.people === 0 ? 'Nobody is there.' : null;
};
export function whyNotSail(files: GameData, s: GameState, a: { world: string; from: string; to: number | null; way: SailWay }): string | null {
  const no = noLake(files, s, a.world);
  if (no) return no;
  const rules = worldOf(rulesFor(files, s, a.world), a.world).lake!;
  const c = s.colonies[a.world];
  if (!standing(c).some(m => m.id === a.from && cargoOf(files, m.cargo).boats)) return 'There is no boat.';
  if (a.to === null) return c.lake!.orders[a.from] ? null : 'It has nothing to do already.';
  if (a.way !== 'quick' && a.way !== 'careful') return 'A captain goes the quick way or the careful way.';
  if (!c.lake!.places.some(p => p.spot === a.to) && c.lake!.blip?.spot !== a.to) return 'There is nothing to fetch.';
  return wayTo(rules, c.lake!, a.to, HIGH, () => 1) ? null : 'No boat gets there.';
}
/** The captain remembers the order, and a boat that is at home leaves at once if it can. */
export function setSail(files: GameData, s: GameState, a: { world: string; from: string; to: number | null; way: SailWay }): void {
  const data = rulesFor(files, s, a.world);
  const c = s.colonies[a.world];
  const orders = { ...c.lake!.orders };
  if (a.to === null) delete orders[a.from];
  else orders[a.from] = { to: a.to, way: a.way };
  c.lake = { ...c.lake!, orders };
  if (a.to !== null) leave(data, s, worldOf(data, a.world), c, a.from);
}
export const whyNotCaptains = noLake;
export function setCaptains(s: GameState, a: { world: string; auto: boolean }): void {
  const c = s.colonies[a.world];
  c.lake = { ...c.lake!, auto: a.auto };
}
/** With a mayor, or captains who choose for themselves, nobody has to ask the player where to sail. */
export const sailsAlone = (s: GameState, worldId: string): boolean => !!s.colonies[worldId].lake?.auto || !!s.mayors[worldId];

/** Sends the boats of one house to the place in its order, if the way is open and there is enough to fetch. */
function leave(data: GameData, s: GameState, world: World, c: Colony, from: string): void {
  const rules = world.lake!;
  const house = boatsAt(data, c, s.month).find(b => b.machine.id === from);
  for (let n = 0; n < (house?.home ?? 0); n++) {
    const order = c.lake!.orders[from];
    const plan = order && sailPlan(rules, s, world.id, order.to, order.way);
    if (!plan || (plan.of && plan.tonnes < rules.worthIt)) return;
    if (!plan.of && c.lake!.trips.some(t => t.to === order.to)) return;
    const trouble = happens(plan.risk, s.luck, 'sail', s.month, `${world.id}/${from}/${n}`);
    const trip: Sailing = { from, to: order.to, way: order.way, path: plan.path, left: s.month, back: s.month + plan.months, of: plan.of, tonnes: plan.tonnes, trouble };
    c.lake = { ...c.lake!, trips: [...c.lake!.trips, trip], places: c.lake!.places.map(p => (p.spot === order.to ? { ...p, has: tenth(p.has - plan.tonnes) } : p)) };
  }
}

/** Where a good captain would go: to what the town needs most, by the way that brings the most in a month. */
export function bestSail(data: GameData, s: GameState, world: World, c: Colony): SailOrder | null {
  const rules = world.lake!;
  const lake = c.lake!;
  let best: { order: SailOrder; worth: number } | null = null;
  const room = (of: string) => data.materials.find(m => m.id === of)!.most - c.materials[of] - lake.trips.reduce((n, t) => n + (t.of === of ? t.tonnes : 0), 0);
  /** what a building there turns into something better is worth more than what is only sold */
  const used = new Set(standing(c).flatMap(m => Object.keys(cargoOf(data, m.cargo).usesUp ?? {})));
  for (const way of ['quick', 'careful'] as const) {
    if (lake.blip && !lake.trips.some(t => t.to === lake.blip!.spot)) {
      const plan = sailPlan(rules, s, world.id, lake.blip.spot, way);
      if (plan && s.month + plan.months / 2 < lake.blip.ends && plan.risk <= 35) best = better(best, { to: lake.blip.spot, way }, 60 - plan.risk);
    }
    for (const p of lake.places) {
      const { of } = shoreOf(rules, p.place);
      const plan = sailPlan(rules, s, world.id, p.spot, way);
      const gets = plan ? Math.min(plan.tonnes, room(of)) : 0;
      if (!plan || gets < rules.worthIt) continue;
      const low = c.materials[of] < 2 * rules.holds;
      best = better(best, { to: p.spot, way }, ((gets / plan.months) * (used.has(of) ? (low ? 2.2 : 1.2) : 1) * (100 - 1.6 * plan.risk)) / 100);
    }
  }
  return best && best.worth > 0 ? best.order : null;
}
const better = (best: { order: SailOrder; worth: number } | null, order: SailOrder, worth: number) => (!best || worth > best.worth ? { order, worth } : best);

// ---------- month by month ----------

/** On the first day of a month: the weather, the tide, boats that come home and boats that leave. */
export function lakeMonth(files: GameData, s: GameState): void {
  for (const { id, lake: has } of files.worlds) {
    const c = s.colonies[id];
    if (!has || !c.lake) continue;
    if (c.people === 0) {
      if (c.lake.trips.length > 0 || c.lake.weather) c.lake = { ...c.lake, trips: [], weather: null, next: 0 };
      continue;
    }
    weather(files, s, worldOf(files, id), c);
    const data = rulesFor(files, s, id);
    const world = worldOf(data, id);
    const rules = world.lake!;
    c.lake = { ...c.lake, places: c.lake.places.map(p => ({ ...p, has: tenth(Math.min(shoreOf(rules, p.place).most, p.has + shoreOf(rules, p.place).refills)) })) };
    for (const t of c.lake.trips) if (s.month >= t.back) comeHome(data, s, world, c, t);
    showUp(data, s, world, c);
    for (const { machine, home } of boatsAt(data, c, s.month)) {
      if (home === 0) continue;
      if (sailsAlone(s, id)) {
        const order = bestSail(data, s, world, c);
        const orders: Lake['orders'] = { ...c.lake.orders };
        if (order) orders[machine.id] = order;
        else delete orders[machine.id];
        c.lake = { ...c.lake, orders };
      }
      leave(data, s, world, c, machine.id);
    }
  }
}

function weather(files: GameData, s: GameState, world: World, c: Colony): void {
  const rules = world.lake!;
  const lake = c.lake!;
  if (lake.weather && s.month >= lake.weather.ends) {
    c.lake = { ...lake, weather: null, next: s.month + wholeNumber(rules.gapLow, rules.gapHigh, s.luck, 'airGap', s.month, world.id) };
    return;
  }
  if (lake.weather?.starts === s.month) {
    const kind = weatherOf(rules, lake.weather.id);
    tell(s, kind.good ? 'plain' : 'bad', `${kind.name} ${onOrIn(world)}`, kind.note, false);
  }
  if (lake.weather || s.month < lake.next) return;
  // It is known some months before it comes.
  const all = rules.weather.reduce((n, w) => n + w.often, 0);
  let dice = roll(s.luck, 'skyKind', s.month, world.id) * all;
  const kind = rules.weather.find(w => (dice -= w.often) < 0) ?? rules.weather[0];
  const starts = s.month + rulesFor(files, s, world.id).worlds.find(w => w.id === world.id)!.lake!.warnMonths;
  c.lake = { ...lake, weather: { id: kind.id, starts, ends: starts + wholeNumber(kind.monthsLow, kind.monthsHigh, s.luck, 'airLasts', s.month, world.id) } };
  tell(s, 'plain', `${kind.name} is coming ${onOrIn(world)}`, `${kind.over} It starts in ${monthName(files, starts)}.`, false);
}

/** Things that show up on the lake for a few months, and then are gone again. */
function showUp(data: GameData, s: GameState, world: World, c: Colony): void {
  const rules = world.lake!;
  const lake = c.lake!;
  if (lake.blip && s.month >= lake.blip.ends && !lake.trips.some(t => t.to === lake.blip!.spot)) {
    c.lake = { ...lake, blip: null, orders: withoutOrder(lake, lake.blip.spot) };
    tell(s, 'plain', `${blipOf(rules, lake.blip.find).name}: gone again`, 'The next picture of the lake shows nothing but waves.', false);
    return;
  }
  if (lake.blip || s.month < lake.nextBlip) return;
  const left = rules.blips.finds.filter(f => !lake.found.includes(f.id) && met(s, f.needs ?? []));
  const spots = lake.chart.map((_, i) => i).filter(i => lake.chart[i] === rules.waters[0].id && i !== harbour(rules) && !lake.places.some(p => p.spot === i) && wayTo(rules, lake, i, 0, () => 1));
  const nextBlip = s.month + wholeNumber(rules.blips.gapLow, rules.blips.gapHigh, s.luck, 'blip', s.month, world.id);
  if (left.length === 0 || spots.length === 0) {
    c.lake = { ...lake, nextBlip };
    return;
  }
  const find = left[Math.floor(roll(s.luck, 'blipKind', s.month, world.id) * left.length)];
  const spot = spots[Math.floor(roll(s.luck, 'blipAt', s.month, world.id) * spots.length)];
  c.lake = { ...lake, nextBlip, blip: { find: find.id, spot, ends: s.month + rules.blips.lasts } };
  tell(s, 'good', `Something on the lake: ${midSentence(data, find.name)}`, `${find.note} It will be there for about ${rules.blips.lasts} months. A boat could have a look.`, false);
}

const withoutOrder = (lake: Lake, spot: number) => Object.fromEntries(Object.entries(lake.orders).filter(([, o]) => o.to !== spot));

function comeHome(data: GameData, s: GameState, world: World, c: Colony, t: Sailing): void {
  const rules = world.lake!;
  const lake = c.lake!;
  const isBlip = !t.of && lake.blip?.spot === t.to;
  const find = isBlip ? blipOf(rules, lake.blip!.find) : null;
  if (find?.card && !t.trouble && s.card) return; // one thing at a time: it is home next month
  c.lake = { ...lake, trips: lake.trips.filter(x => x !== t) };
  const house = c.machines.find(m => m.id === t.from);
  const gets = t.trouble ? Math.floor(t.tonnes / 2) : t.tonnes;
  if (t.of && gets > 0) {
    const most = data.materials.find(m => m.id === t.of)!.most;
    c.materials[t.of] = tenth(Math.min(most, c.materials[t.of] + gets));
    c.lake = { ...c.lake, brought: c.lake.brought + gets };
  }
  if (t.trouble) {
    const { tonnes, monthsOutLow, monthsOutHigh } = data.settings.breakdowns.serious;
    const months = wholeNumber(monthsOutLow, monthsOutHigh, s.luck, 'sailRepair', s.month, t.from);
    if (house) house.repair = { tonnes, months };
    tell(s, 'bad', `A boat had trouble ${onOrIn(world)}`, `${t.of ? 'Half of its load lies at the bottom of the lake now.' : 'It did not find what it was looking for.'} It needs ${tonnes} t of spare parts and ${months} months. Everybody on board is fine, and very proud of themselves.`, false);
    return;
  }
  if (!find) return;
  c.lake = { ...c.lake, blip: null, found: [...c.lake.found, find.id], orders: withoutOrder(c.lake, t.to) };
  const learnt = find.science ? learn(s, find.science) : '';
  if (find.card) s.card = { id: find.card, who: null, world: world.id };
  else {
    tell(s, 'good', `Found: ${midSentence(data, find.name)}`, `${find.says ?? ''} ${learnt}`.trim(), false);
    carry(data, s, { says: '', cash: find.cash, confidence: find.confidence, mood: find.mood }, find.name, null, world.id, find.name);
  }
}
