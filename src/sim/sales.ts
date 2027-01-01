// What the company sells to others: rockets of its own making, and ideas that are finished. One drawing stands in
// the shop window. Buyers want something else every few years, and nobody likes to buy what everybody has.
// All numbers are in sales.json.
import { met } from './conditions';
import { techOf } from './data';
import { changeConfidence } from './investors';
import { happens, roll, wholeNumber } from './luck';
import { standing } from './map';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { grounded } from './pads';
import { portOf, takeMaterials } from './ports';
import { rivalIsHere, slowDown } from './rival';
import { designOf, rocketStats, type RocketStats } from './rockets';
import { rulesFor } from './rules';
import { learn } from './science';
import type { GameData, GameState, ModelPrice, Sales, Taste } from './types';

export const freshSales = (): Sales => ({ model: null, shown: {}, taste: null, tasteUntil: 0, sold: 0, fromYard: 0, last: [], buyer: null, nextBuyer: 0, ideas: {} });
export const salesOpen = (data: GameData, s: GameState): boolean => met(s, data.sales.needs);
export const tasteNow = (data: GameData, s: GameState): Taste | undefined => data.sales.models.tastes.find(t => t.id === s.sales.taste);
export const priceTag = (data: GameData, id: string): ModelPrice => data.sales.models.prices.find(p => p.id === id)!;
/** Two rockets are the same model if all their parts are the same. */
export const modelKey = (build: Record<string, string>): string => Object.keys(build).sort().map(k => build[k]).join();

const KEEP = 6;
const part = (x: number) => Math.max(0, Math.min(1, x));

/** How well a rocket fits what buyers look for now, from 0 to 1. */
export function fitsTaste(data: GameData, stats: RocketStats, taste: Taste | undefined): number {
  if (!taste) return 0;
  let sum = 0;
  let all = 0;
  for (const { stat, from, to, weight } of taste.looks) {
    sum += weight * part(((stats as unknown as Record<string, number>)[stat] - from) / (to - from));
    all += weight;
  }
  let fit = sum / all;
  for (const x of taste.can ?? []) if (!stats.can.includes(x)) fit *= data.sales.models.lacksTimes;
  return Math.round(fit * 100) / 100;
}

/** A yard on another world with metal and fuel to spare, after everything that its own next ship takes. */
export function yardForSale(files: GameData, s: GameState): { world: string; short: string[] } | null {
  const { yardUses } = files.sales.models;
  let poor: ReturnType<typeof yardForSale> = null;
  for (const w of files.worlds) {
    const c = s.colonies[w.id];
    const port = c.people > 0 ? portOf(files, s, w.id) : undefined;
    if (!port || !standing(c).some(m => !m.repair && m.wish !== 'rest' && files.cargo.find(k => k.id === m.cargo)!.port)) continue;
    const short = Object.entries(yardUses).filter(([id, n]) => c.materials[id] < n + (port.uses[id] ?? 0)).map(([id]) => id);
    if (short.length === 0) return { world: w.id, short };
    poor ??= { world: w.id, short };
  }
  return poor;
}

export interface ModelPlan {
  fit: number;
  /** from 1 when it is new, down to the least */
  fresh: number;
  /** rockets a month, on average */
  orders: number;
  cost: number;
  price: number;
  /** what is left of every sale */
  profit: number;
  yard: string | null;
  risk: number;
}

const ordersFor = (data: GameData, tag: ModelPrice, fit: number, fresh: number): number =>
  Math.round(data.sales.models.ordersEach * tag.orders * part((fit * fresh - tag.from) / (1 - tag.from)) * 10000) / 10000;
const freshAfter = (data: GameData, months: number): number => Math.max(data.sales.models.least, Math.round((1 - data.sales.models.oldEachMonth * months) * 1000) / 1000);

/** What a rocket in the shop window brings, if it has stood there for so many months. It changes nothing. */
export function modelPlan(files: GameData, s: GameState, model: { build: Record<string, string>; price: string }, more = 0): ModelPlan {
  const data = rulesFor(files, s);
  const { models } = data.sales;
  const stats = rocketStats(files, s, model.build);
  const tag = priceTag(data, model.price);
  const fit = fitsTaste(data, stats, tasteNow(data, s));
  const fresh = freshAfter(data, (s.sales.shown[modelKey(model.build)] ?? 0) + more);
  const yard = yardForSale(files, s);
  const moon = yard && yard.short.length === 0 ? yard.world : null;
  const profit = cents(stats.price * (tag.times - 1) * models.payTimes + (moon ? stats.price * models.yardSaves : 0));
  // While no rocket may leave Earth, only those from another world can be handed over.
  return { fit, fresh, orders: grounded(s) && !moon ? 0 : ordersFor(data, tag, fit, fresh), cost: stats.price, price: Math.round(stats.price * tag.times), profit, yard: moon, risk: stats.risk };
}

/** What the shop brings in an average month. */
export function salesEachMonth(files: GameData, s: GameState): number {
  if (!s.sales.model) return 0;
  const { orders, profit } = modelPlan(files, s, s.sales.model);
  return cents(orders * profit);
}

/** What the shop brings in each of the coming months, if nothing changes. The first one is this month. */
export function* salesAhead(files: GameData, s: GameState): Generator<number> {
  let owed = s.sales.model?.owed ?? 0;
  for (let i = 0; ; i++) {
    if (!s.sales.model) {
      yield 0;
      continue;
    }
    const month = s.month + i;
    const over = s.crisis && s.crisis.ends !== null && month >= s.crisis.ends;
    const { orders, profit } = modelPlan(files, { ...s, month, ...(over ? { crisis: null } : {}) }, s.sales.model, i);
    owed += orders;
    yield owed >= 1 ? profit : 0;
    if (owed >= 1) owed -= 1;
  }
}

// ---------- what the player decides ----------

const sameRocket = (a: Record<string, string>, b: Record<string, string>) => modelKey(a) === modelKey(b);
/** What it costs to put this rocket into the window. Another price for the same one costs nothing. */
export const showCosts = (data: GameData, s: GameState, build: Record<string, string>): number => (s.sales.model && sameRocket(s.sales.model.build, build) ? 0 : data.sales.models.showMillions);

export function whyNotModel(data: GameData, s: GameState, a: { design: number | null; price: string }): string | null {
  if (!salesOpen(data, s)) return 'The shop opens once Mars can live without Earth.';
  if (a.design === null) return s.sales.model ? null : 'The window is empty.';
  const design = designOf(s, a.design);
  if (!design) return 'There is no such drawing.';
  if (!priceTag(data, a.price)) return 'There is no such price.';
  const price = showCosts(data, s, design.build);
  return s.cash < price ? `It costs $${price}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}

export function showModel(data: GameData, s: GameState, a: { design: number | null; price: string }): void {
  if (a.design === null) {
    s.sales = { ...s.sales, model: null };
    return;
  }
  const { name, paint, build } = designOf(s, a.design)!;
  const old = s.sales.model;
  moveMoney(s, 'Your shop window', -showCosts(data, s, build), 'cost');
  const known = s.sales.shown[modelKey(build)] !== undefined || (old && sameRocket(old.build, build));
  // The neighbour buys the first one, and takes it apart.
  if (!known && rivalIsHere(data, s)) slowDown(data, s, -data.sales.models.helpsThem);
  s.sales = { ...s.sales, model: old && sameRocket(old.build, build) ? { ...old, name, paint, price: a.price } : { name, paint, build: { ...build }, price: a.price, owed: old?.owed ?? 0, sold: 0 } };
}

const nextAsk = (data: GameData, s: GameState) => s.month + wholeNumber(data.sales.ideas.low, data.sales.ideas.high, s.luck, 'buyerGap', s.month, 'gap');
export const whyNotIdea = (s: GameState, answer: string): string | null => (!s.sales.buyer ? 'Nobody asks for an idea now.' : ['sell', 'give', 'keep'].includes(answer) ? null : 'There is no such answer.');

export function answerBuyer(data: GameData, s: GameState, answer: 'sell' | 'give' | 'keep'): void {
  const { idea, millions } = s.sales.buyer!;
  const { name } = techOf(data, idea);
  const { sell, give } = data.sales.ideas;
  const here = rivalIsHere(data, s);
  if (answer === 'sell') {
    moveMoney(s, 'Ideas you sold', millions, 'income');
    changeConfidence(s, sell.confidence, `You sold “${name}”`);
    if (here) slowDown(data, s, -sell.helpsThem);
  } else if (answer === 'give') {
    changeConfidence(s, give.confidence, `You gave “${name}” to everybody`);
    learn(s, give.science);
    if (here) slowDown(data, s, -give.helpsThem);
  }
  s.sales = { ...s.sales, buyer: null, nextBuyer: nextAsk(data, s), ideas: answer === 'keep' ? s.sales.ideas : { ...s.sales.ideas, [idea]: answer === 'sell' ? 'sold' : 'given' } };
}

// ---------- month by month ----------

/** At the end of a month somebody may have ordered a rocket. */
export function salesMonth(files: GameData, s: GameState): void {
  const { model } = s.sales;
  if (!model) return;
  const data = rulesFor(files, s);
  const { crash, yardUses } = data.sales.models;
  const plan = modelPlan(files, s, model);
  const key = modelKey(model.build);
  let months = (s.sales.shown[key] ?? 0) + 1;
  let owed = model.owed + plan.orders;
  let { sold, fromYard, last } = s.sales;
  let mine = model.sold;
  if (owed >= 1) {
    owed -= 1;
    sold += 1;
    mine += 1;
    moveMoney(s, 'Rockets you sold', plan.profit, 'income');
    if (plan.yard) {
      fromYard += 1;
      takeMaterials(s.colonies[plan.yard], yardUses);
    }
    last = [{ month: s.month, name: model.name, millions: plan.profit, yard: !!plan.yard }, ...last].slice(0, KEEP);
    if (happens(plan.risk, s.luck, 'soldRocket', s.month, String(sold))) {
      months += crash.months;
      changeConfidence(s, -crash.confidence, 'A rocket that you sold was lost');
      tell(s, 'bad', `A ${model.name} that you sold was lost`, 'Nobody was on board, but everybody saw it. Fewer people want one now.', false);
    } else tell(s, 'good', `Somebody bought a ${model.name}`, `It leaves you $${Math.round(plan.profit)}M.${plan.yard ? ' It was built in your own yard, far above the clouds.' : ''}`, false);
  }
  s.sales = { ...s.sales, model: { ...model, owed: Math.round(owed * 10000) / 10000, sold: mine }, shown: { ...s.sales.shown, [key]: months }, sold, fromYard, last };
}

/** In the morning: what buyers look for changes, and somebody may ask for an idea. */
export function buyersMonth(data: GameData, s: GameState): void {
  if (!salesOpen(data, s)) return;
  const { tastes, tasteLow, tasteHigh } = data.sales.models;
  if (s.month >= s.sales.tasteUntil) {
    const others = tastes.filter(t => t.id !== s.sales.taste);
    const next = others[wholeNumber(0, others.length - 1, s.luck, 'taste', s.month, 'which')];
    if (s.sales.model) tell(s, 'plain', `Buyers look for something new: ${next.name.toLowerCase()}`, `${next.note} Another rocket may sell better now.`, false);
    s.sales = { ...s.sales, taste: next.id, tasteUntil: s.month + wholeNumber(tasteLow, tasteHigh, s.luck, 'tasteLasts', s.month, next.id) };
  }
  const { first, waits, millionsForPoint, buyers } = data.sales.ideas;
  if (s.sales.nextBuyer === 0) s.sales = { ...s.sales, nextBuyer: s.month + first };
  const { buyer } = s.sales;
  if (buyer) {
    if (buyer.until <= s.month) s.sales = { ...s.sales, buyer: null, nextBuyer: nextAsk(data, s) };
    return;
  }
  if (s.month < s.sales.nextBuyer || s.hold) return;
  const list = s.tech.done.filter(id => !s.sales.ideas[id] && !techOf(data, id).great); // nobody can pay for a great discovery
  if (list.length === 0) {
    s.sales = { ...s.sales, nextBuyer: nextAsk(data, s) };
    return;
  }
  const idea = list[wholeNumber(0, list.length - 1, s.luck, 'buyerIdea', s.month, 'which')];
  const who = wholeNumber(0, buyers.length - 1, s.luck, 'buyer', s.month, 'who');
  const millions = Math.round(techOf(data, idea).science * millionsForPoint * data.sales.ideas.payTimes * (0.85 + 0.3 * roll(s.luck, 'buyerPays', s.month, idea)));
  s.sales = { ...s.sales, buyer: { idea, who, millions, until: s.month + waits } };
  tell(s, 'plain', `${buyers[who].name} wants an idea`, `They would pay $${millions}M for “${techOf(data, idea).name}”. ${buyers[who].says}`, false);
}
