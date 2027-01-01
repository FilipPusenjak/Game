// Rare metals: what lies under a town, how it gets to Earth, and what it is worth there.
// Selling lowers the price, time brings it back, and now and then something happens that moves it.
import { monthName, windowOpen } from './calendar';
import { met, placesOn } from './conditions';
import { bodyOf, isOpen, midSentence, onOrIn, worldOf } from './data';
import { roll, wholeNumber } from './luck';
import { asBuilt } from './map';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Colony, GameData, GameState, Machine, Market, Material, SellRule, World } from './types';

const tenth = (x: number) => Math.round(x * 10) / 10;
const fine = (x: number) => Math.round(x * 10000) / 10000;
/** A price never falls to nothing, and never goes through the roof. */
const LEAST = 0.05;
const MOST = 4;
const kept = (level: number) => fine(Math.max(LEAST, Math.min(MOST, level)));

/** The metals that Earth buys. */
export const metals = (data: GameData): Material[] => data.materials.filter(m => m.sells);
export const metalOf = (data: GameData, id: string): Material => data.materials.find(m => m.id === id)!;
export const marketOpen = (data: GameData, s: GameState): boolean => met(s, data.market.needs);

export function freshMarket(data: GameData): Market {
  const each = <T>(x: T) => Object.fromEntries(metals(data).map(m => [m.id, x]));
  return { stock: each(0), level: each(1), news: [], nextNews: 0, rules: {}, coming: [], empties: {}, past: {}, sales: [] };
}

export const copyMarket = (m: Market): Market => ({
  ...m, stock: { ...m.stock }, level: { ...m.level }, news: m.news.slice(), rules: { ...m.rules }, coming: m.coming.slice(), empties: { ...m.empties }, past: { ...m.past }, sales: m.sales.slice(),
});

// ---------- digging ----------

/** How many months of digging a mine finds on the square where it stands, and how many are gone. */
export function veinAt(data: GameData, c: Colony, m: Pick<Machine, 'cargo' | 'perks' | 'spot'>): { used: number; of: number } | null {
  const dig = asBuilt(data, m).digsVein;
  return dig && m.spot !== null ? { used: c.dug[m.spot] ?? 0, of: Math.round(dig.lastsMonths) } : null;
}
export const isEmpty = (v: { used: number; of: number } | null) => !!v && v.used >= v.of;

/** Tonnes that one mine brings up in a month where it stands. */
export function digsNow(data: GameData, world: World, c: Colony, m: Pick<Machine, 'cargo' | 'perks' | 'spot'>): number {
  const dig = asBuilt(data, m).digsVein;
  if (!dig || !world.vein) return 0;
  return Math.round(world.vein.tonnes * dig.times * (isEmpty(veinAt(data, c, m)) ? dig.thenTimes : 1) * 1000) / 1000;
}

/** A month of work for all mines that have a crew. */
export function digVeins(data: GameData, s: GameState, world: World, c: Colony, running: Machine[]): void {
  if (!world.vein) return;
  const { of } = world.vein;
  const { most } = metalOf(data, of);
  for (const m of running) {
    const tonnes = digsNow(data, world, c, m);
    if (tonnes === 0) continue;
    const before = c.materials[of];
    if (before >= most) continue; // nowhere to put it, so the mine waits
    c.materials[of] = Math.round(Math.min(most, before + tonnes) * 1000) / 1000;
    const vein = veinAt(data, c, m)!;
    if (isEmpty(vein)) continue;
    c.dug = { ...c.dug, [m.spot!]: vein.used + 1 };
    if (vein.used + 1 >= vein.of) tell(s, 'plain', `A mine ${onOrIn(world)} is empty`, `The vein under it is used up. Move the mine to fresh ground, or it brings in hardly any ${metalOf(data, of).name.toLowerCase()}.`, false);
  }
}

// ---------- the price ----------

/** What one tonne costs now. Give it the rules of the moment. */
export const priceNow = (rules: GameData, s: GameState, id: string, level = s.market.level[id]): number => cents(metalOf(rules, id).sells!.millions * rules.market.payTimes * level);
export const usualPrice = (rules: GameData, id: string): number => cents(metalOf(rules, id).sells!.millions * rules.market.payTimes);

/** What a sale brings in, and where it leaves the price. Every tonne sells for a little less than the one before. */
export function sale(rules: GameData, market: Market, id: string, tonnes: number): { millions: number; level: number } {
  const { millions, depth } = metalOf(rules, id).sells!;
  const deep = depth * rules.market.depthTimes;
  let level = market.level[id];
  let sum = 0;
  for (let left = tonnes; left > 0; left -= 1) {
    const t = Math.min(1, left);
    sum += t * level;
    level *= 1 - t / deep;
  }
  return { millions: cents(sum * millions * rules.market.payTimes), level: kept(level) };
}

export function whyNotSell(data: GameData, s: GameState, id: string, tonnes: number): string | null {
  if (!marketOpen(data, s)) return 'The market is not open yet.';
  if (!metals(data).some(m => m.id === id)) return 'Nobody buys that.';
  if (typeof tonnes !== 'number' || !(tonnes > 0)) return 'That is not an amount.';
  return s.market.stock[id] + 1e-6 < tonnes ? `You have ${Math.floor(s.market.stock[id])} t of it on Earth.` : null;
}

function takeMoney(s: GameState, label: string, millions: number): void {
  if (millions <= 0) return;
  moveMoney(s, label, millions, 'income');
  const last = s.market.sales[s.market.sales.length - 1];
  if (last?.month === s.month) s.market.sales = [...s.market.sales.slice(0, -1), { month: s.month, millions: cents(last.millions + millions) }];
  else s.market.sales = [...s.market.sales.slice(-35), { month: s.month, millions }];
}

export function sellMetal(data: GameData, s: GameState, id: string, tonnes: number): void {
  const { millions, level } = sale(rulesFor(data, s), s.market, id, tonnes);
  s.market.stock[id] = Math.max(0, tenth(s.market.stock[id] - tonnes));
  s.market.level[id] = level;
  takeMoney(s, 'Metal sold on Earth', millions);
}

export const whyNotRule = (data: GameData, s: GameState, id: string, rule: SellRule): string | null =>
  !marketOpen(data, s) ? 'The market is not open yet.' : !metals(data).some(m => m.id === id) ? 'Nobody buys that.' : ['hand', 'good', 'always'].includes(rule) ? null : 'The office does not know that rule.';

/** What the sales office sells by its rules at the end of a month. It changes the market it is given and returns the money. */
export function officeSells(rules: GameData, market: Market): number {
  const { commissionPercent, goodFrom } = rules.market.office;
  let sum = 0;
  for (const { id } of metals(rules)) {
    const rule = market.rules[id] ?? 'hand';
    if (rule === 'hand' || market.stock[id] <= 0) continue;
    let tonnes = market.stock[id];
    if (rule === 'good') {
      // Tonne by tonne, as long as the price is good.
      let now = market.level[id];
      const drop = 1 - 1 / (metalOf(rules, id).sells!.depth * rules.market.depthTimes);
      let n = 0;
      while (n < tonnes && now >= goodFrom) {
        now *= drop;
        n++;
      }
      tonnes = Math.min(tonnes, n);
    }
    if (tonnes <= 0) continue;
    const { millions, level } = sale(rules, market, id, tonnes);
    market.stock[id] = Math.max(0, tenth(market.stock[id] - tonnes));
    market.level[id] = level;
    sum += (millions * (100 - commissionPercent)) / 100;
  }
  return cents(sum);
}

/** At the end of a month the office sells what it was told to sell. */
export function officeMonth(data: GameData, s: GameState): void {
  if (!marketOpen(data, s)) return;
  takeMoney(s, 'Metal sold by the office', officeSells(rulesFor(data, s), s.market));
}

/** What the average month of the last two years brought in. */
export const usualSales = (s: GameState): number => cents(s.market.sales.filter(x => x.month > s.month - 24).reduce((n, x) => n + x.millions, 0) / 24);

/** Where the news pulls a price: 1 is the usual one. */
function pulledTo(rules: GameData, market: Market, id: string): number {
  const { list, goodTimes, badTimes } = rules.market.news;
  let to = 1;
  for (const n of market.news) {
    const x = list.find(y => y.id === n.id);
    if (x?.ore === id) to *= Math.max(0.2, 1 + (x.times - 1) * (x.times > 1 ? goodTimes : badTimes));
  }
  return to;
}

/** One month without any luck: metal arrives, and prices go back towards where they belong. */
export function calmMonth(rules: GameData, market: Market, month: number): Record<string, number> {
  const arrived: Record<string, number> = {};
  for (const x of market.coming) if (x.lands <= month) for (const [id, n] of Object.entries(x.tonnes)) arrived[id] = tenth((arrived[id] ?? 0) + n);
  market.coming = market.coming.filter(x => x.lands > month);
  for (const [id, n] of Object.entries(arrived)) market.stock[id] = tenth(market.stock[id] + n);
  market.news = market.news.filter(n => n.until > month);
  for (const { id, sells } of metals(rules)) market.level[id] = kept(market.level[id] + ((pulledTo(rules, market, id) - market.level[id]) * sells!.recoversPercent) / 100);
  return arrived;
}

/** Whether the player has anything to do with a metal: it lies under a town, or some of it was brought up. */
export const handles = (data: GameData, s: GameState, id: string): boolean =>
  s.market.stock[id] > 0 || s.market.coming.some(x => x.tonnes[id] > 0) || data.worlds.some(w => s.colonies[w.id].materials[id] > 0 || (s.colonies[w.id].people > 0 && w.vein?.of === id));

/** Whether metal lies on Earth that nobody but the player sells, at a price that is not bad. */
export function metalWaits(data: GameData, s: GameState): boolean {
  if (!marketOpen(data, s)) return false;
  const rules = rulesFor(data, s);
  const list = metals(rules).filter(({ id }) => s.market.stock[id] > 0 && (s.market.rules[id] ?? 'hand') === 'hand' && s.market.level[id] >= rules.market.office.goodFrom);
  return list.reduce((n, { id }) => n + sale(rules, s.market, id, s.market.stock[id]).millions, 0) >= rules.market.office.callsFrom;
}

/** Every morning: ships with metal land on Earth, prices move, and the next ships leave. */
export function marketMonth(data: GameData, s: GameState): void {
  if (!marketOpen(data, s)) return;
  const rules = rulesFor(data, s);
  const { market } = s;
  const { news, remembers } = rules.market;
  if (market.nextNews === 0) market.nextNews = s.month + news.first;
  const big = market.coming.some(x => x.lands <= s.month && x.ships > 0);
  const first = market.sales.length === 0 && metals(data).every(m => market.stock[m.id] === 0);
  const arrived = calmMonth(rules, market, s.month);
  for (const { id, sells } of metals(rules)) market.level[id] = kept(market.level[id] * (1 + ((2 * roll(s.luck, 'price', s.month, id) - 1) * sells!.swing) / 100));
  if (Object.keys(arrived).length > 0 && (big || first)) tell(s, 'good', 'Metal has landed on Earth', `${tonnesInWords(data, arrived)} ${Object.values(arrived).reduce((a, b) => a + b, 0) === 1 ? 'is' : 'are'} in your warehouse. Sell it on the Market screen.`, false);

  if (s.month >= market.nextNews) {
    const list = news.list.filter(n => met(s, n.needs ?? []) && handles(data, s, n.ore) && !market.news.some(x => news.list.find(y => y.id === x.id)?.ore === n.ore));
    const x = list[wholeNumber(0, Math.max(0, list.length - 1), s.luck, 'marketNews', s.month, 'which')];
    if (x) {
      const times = Math.max(0.2, 1 + (x.times - 1) * (x.times > 1 ? news.goodTimes : news.badTimes));
      market.news = [...market.news, { id: x.id, until: s.month + x.months }];
      market.level[x.ore] = kept(market.level[x.ore] * (1 + (times - 1) * news.atOnce));
      tell(s, x.times > 1 ? 'good' : 'plain', x.title, `${x.text} A tonne of ${midSentence(data, metalOf(data, x.ore).name)} costs $${priceNow(rules, s, x.ore)}M now.`, false);
    }
    market.nextNews = s.month + Math.max(1, wholeNumber(Math.round(news.low), Math.round(news.high), s.luck, 'marketNews', s.month, 'next'));
  }
  freightHome(data, s);
  if (!s.quiet) for (const { id } of metals(rules)) market.past[id] = [...(market.past[id] ?? []).slice(1 - remembers), market.level[id]];
}

// ---------- the way home ----------

export interface FreightPlan {
  /** empty ships that wait, and what all of them can take */
  ships: number;
  room: number;
  /** what would leave, the dearest first */
  load: { town: string; ore: string; tonnes: number }[];
  /** metal that lies in the towns */
  ready: number;
  months: number;
  eachMonth: number;
}

/** What can leave for Earth from a world. "withShips" means that a window is open. */
export function freightPlan(data: GameData, s: GameState, worldId: string, withShips: boolean): FreightPlan | null {
  const rules = rulesFor(data, s, worldId);
  const { freight } = worldOf(rules, worldId);
  if (!freight) return null;
  const ships = freight.eachShip > 0 ? Math.min(data.market.mostShips, s.market.empties[worldId] ?? 0) : 0;
  const room = freight.eachMonth + (withShips ? Math.round(freight.eachShip) * ships : 0);
  const piles = placesOn(s, worldId).flatMap(town => metals(data).map(m => ({ town, ore: m.id, tonnes: Math.floor(s.colonies[town].materials[m.id] * 10) / 10, price: priceNow(rules, s, m.id) }))).filter(p => p.tonnes > 0);
  piles.sort((a, b) => b.price - a.price || b.tonnes - a.tonnes || (a.town < b.town ? -1 : 1));
  let left = room;
  const load: FreightPlan['load'] = [];
  for (const { town, ore, tonnes } of piles) {
    const n = tenth(Math.min(left, tonnes));
    if (n <= 0) continue;
    load.push({ town, ore, tonnes: n });
    left = tenth(left - n);
  }
  return { ships, room, load, ready: tenth(piles.reduce((n, p) => n + p.tonnes, 0)), months: freight.months, eachMonth: freight.eachMonth };
}

function freightHome(data: GameData, s: GameState): void {
  if (s.hold) return;
  for (const w of data.worlds) {
    if (w.of || !w.freight || !isOpen(w)) continue;
    const plan = freightPlan(data, s, w.id, windowOpen(w, s.month));
    if (!plan || plan.load.length === 0) continue;
    const tonnes: Record<string, number> = {};
    for (const { town, ore, tonnes: n } of plan.load) {
      tonnes[ore] = tenth((tonnes[ore] ?? 0) + n);
      const { materials } = s.colonies[town];
      materials[ore] = Math.round((materials[ore] - n) * 1000) / 1000;
    }
    const all = plan.load.reduce((n, x) => n + x.tonnes, 0);
    const each = plan.ships > 0 ? (plan.room - plan.eachMonth) / plan.ships : 0;
    const ships = each > 0 ? Math.max(0, Math.ceil((all - plan.eachMonth) / each - 1e-6)) : 0;
    s.market.coming = [...s.market.coming, { from: w.id, lands: s.month + plan.months, ships, tonnes }];
    if (ships === 0) continue;
    s.market.empties[w.id] = plan.ships - ships;
    tell(s, 'plain', `Metal leaves ${w.name}`, `${ships === 1 ? 'An empty ship takes' : `${ships} empty ships take`} ${tonnesInWords(data, tonnes)} home. Arrival in ${monthName(data, s.month + plan.months)}.`, false);
  }
}

/** Ships that were unloaded wait on the landing site, and take metal home at the next window. */
export function shipsEmptied(data: GameData, s: GameState, world: World, ships: number): void {
  const body = bodyOf(world);
  if (ships <= 0 || !marketOpen(data, s) || !(worldOf(data, body).freight?.eachShip ?? 0)) return;
  s.market.empties[body] = Math.min(data.market.mostShips, (s.market.empties[body] ?? 0) + ships);
}

/** "62 t of gold and 4 t of iridium" */
export function tonnesInWords(data: GameData, tonnes: Record<string, number>): string {
  const list = Object.entries(tonnes).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${n >= 10 ? Math.round(n) : tenth(n)} t of ${midSentence(data, metalOf(data, id).name)}`);
  return list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}
