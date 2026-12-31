// Long contracts: a customer wants the same thing flown several times before a certain month.
// The sales office sends its rockets whenever a launch pad is free, but never takes the pads that the player keeps for a window.
import { carry } from './choices';
import { met } from './conditions';
import { midSentence, missionOf } from './data';
import { changeConfidence } from './investors';
import { roll, wholeNumber } from './luck';
import { cents, moveMoney } from './money';
import { checkFit, fits, halves, monthsFor, nextBigWindow, padsAreForShips, payPercent } from './missions';
import { tell } from './news';
import { grounded, noPad, freePads, keptForHelp, padsFreeBy } from './pads';
import { fliesWithThem, takeCustomer, wantIt, wantsCustomers } from './rival';
import { designOf, rocketStats } from './rockets';
import { rulesFor } from './rules';
import type { Contract, ContractOffer, Customer, Design, GameData, GameState, LongContract } from './types';

export const contractOf = (data: GameData, id: string): LongContract => {
  const kind = data.contracts.list.find(c => c.id === id);
  if (!kind) throw new Error(`There is no long contract called "${id}".`);
  return kind;
};
export const customerOf = (data: GameData, id: string): Customer => data.contracts.customers.find(c => c.id === id)!;

/** Rockets of this contract that stand on a launch pad now. */
export const onPads = (s: GameState, id: string): number => s.pads.filter(p => p.job?.kind === 'mission' && p.job.contract === id).length;
/** Flights that nobody has begun yet. */
export const stillToStart = (data: GameData, s: GameState, c: Contract): number => contractOf(data, c.kind).flights - c.flown - onPads(s, c.id);

/** What is left of the money when every rocket is paid for and none is lost. */
export const contractLeaves = (data: GameData, s: GameState, c: ContractOffer | Contract, design: Design): number =>
  cents(contractOf(data, c.kind).flights * (c.pay - rocketStats(data, s, design.build).price) + c.bonus);

/** The cheapest rocket that can fly it, or null if none can. */
export function rocketFor(data: GameData, s: GameState, kindId: string): Design | null {
  const kind = missionOf(data, contractOf(data, kindId).mission);
  let best: { design: Design; price: number } | null = null;
  for (const design of s.designs) {
    const stats = rocketStats(data, s, design.build);
    if (!fits(data, s, kind, design.build, stats)) continue;
    // A lost rocket costs the second half of the pay as well.
    const price = stats.price + (stats.risk * kind.payMillions) / 200;
    if (!best || price < best.price) best = { design, price };
  }
  return best && best.design;
}

const lacks = (data: GameData, s: GameState, kindId: string, design: Design): string | null => {
  const missing = checkFit(data, s, missionOf(data, contractOf(data, kindId).mission), design.build).filter(x => !x.ok);
  return missing.length ? `${design.name} does not fit. It needs: ${missing.map(x => x.words).join(', ')}.` : null;
};

export function whyNotContract(data: GameData, s: GameState, offerId: string, designId: number): string | null {
  const offer = s.contractOffers.find(o => o.id === offerId);
  if (!offer) return 'That customer has gone.';
  if (s.contracts.length >= data.contracts.most) return `You have ${data.contracts.most} long contracts. Finish one of them first.`;
  const design = designOf(s, designId);
  return design ? lacks(data, s, offer.kind, design) : 'That rocket does not exist.';
}

export function signContract(data: GameData, s: GameState, offerId: string, design: number): void {
  const { id, kind, pay, bonus } = s.contractOffers.find(o => o.id === offerId)!;
  s.contracts.push({ id, kind, design, pay, bonus, flown: 0, signed: s.month, until: s.month + contractOf(data, kind).months });
  s.contractOffers = s.contracts.length < data.contracts.most ? s.contractOffers.filter(o => o.id !== offerId) : [];
}

export function whyNotRocket(data: GameData, s: GameState, id: string, designId: number): string | null {
  const c = s.contracts.find(x => x.id === id);
  if (!c) return 'You have no such contract.';
  const design = designOf(s, designId);
  return design ? lacks(data, s, c.kind, design) : 'That rocket does not exist.';
}

/** Why the next rocket of a contract cannot be put on a launch pad now, or null. */
export function whyNotNext(data: GameData, s: GameState, id: string): string | null {
  const c = s.contracts.find(x => x.id === id);
  if (!c) return 'You have no such contract.';
  const { atOnce } = contractOf(data, c.kind);
  if (stillToStart(data, s, c) <= 0) return 'Its last rocket is on a launch pad already.';
  if (onPads(s, id) >= atOnce) return `${atOnce === 1 ? 'One rocket' : `${atOnce} rockets`} at a time is all they can load.`;
  if (freePads(s).length === 0) return noPad(data, s);
  const design = designOf(s, c.design);
  const problem = design ? lacks(data, s, c.kind, design) : 'That rocket does not exist.';
  if (problem) return problem;
  const { price } = rocketStats(data, s, design!.build);
  const { first } = halves(data, c.pay);
  return s.cash + first < price ? `The rocket costs $${price}M. You would have $${Math.floor(Math.max(0, s.cash + first))}M.` : null;
}

export function sendNext(data: GameData, s: GameState, id: string): void {
  const c = s.contracts.find(x => x.id === id)!;
  const kind = missionOf(data, contractOf(data, c.kind).mission);
  const { name, paint, build } = designOf(s, c.design)!;
  const { price, risk } = rocketStats(data, s, build);
  const { first, rest } = halves(data, c.pay);
  moveMoney(s, 'Customers', first, 'income');
  moveMoney(s, 'Rockets for customers', -price, 'cost');
  freePads(s)[0].job = { kind: 'mission', mission: kind.id, contract: id, rocket: { name, paint, build }, risk, paid: first, toCome: rest, cost: price, signed: s.month, endsMonth: s.month + monthsFor(data, s, kind) };
}

const urgentFirst = (s: GameState) => s.contracts.slice().sort((a, b) => a.until - b.until || a.signed - b.signed);

/** Puts the next rockets on free pads. The pads for the next window stay free. The pad that small jobs leave free is there for this. */
export function flyContracts(data: GameData, s: GameState, keep = s.office?.window ?? 0): void {
  if (s.contracts.length === 0 || padsAreForShips(data, s)) return;
  const opens = nextBigWindow(data, s);
  for (const c of urgentFirst(s)) {
    const ends = s.month + monthsFor(data, s, missionOf(data, contractOf(data, c.kind).mission));
    while (!whyNotNext(data, s, c.id) && freePads(s).length > keptForHelp(s) && (ends <= opens || padsFreeBy(s, opens) > keep)) sendNext(data, s, c.id);
  }
}

/** One of its rockets has flown well. */
export function contractFlown(data: GameData, s: GameState, id: string, words: string): void {
  const c = s.contracts.find(x => x.id === id);
  // The customer has lost patience meanwhile, but still pays for this rocket.
  if (!c) return tell(s, 'plain', 'A late rocket has flown', words, false);
  const kind = contractOf(data, c.kind);
  c.flown += 1;
  if (c.flown < kind.flights) return tell(s, 'good', `${kind.name}: ${c.flown} of ${kind.flights}`, words, !s.office);
  s.contracts = s.contracts.filter(x => x !== c);
  s.contractsDone[c.kind] = (s.contractsDone[c.kind] ?? 0) + 1;
  moveMoney(s, 'Customers', c.bonus, 'income');
  carry(data, s, kind.done, `contract${c.kind}`, null, undefined, kind.name);
  tell(s, 'good', `${kind.name}: all done`, `All ${kind.flights} rockets have flown, and the bonus of $${Math.round(c.bonus)}M is yours. ${kind.done.says} ${kind.done.gives}.`, true);
}

/** Walks away from a contract. Rockets that stand on a pad still fly, and are still paid. The other company is glad of the customer. */
export function endContract(data: GameData, s: GameState, id: string): void {
  const kind = contractOf(data, s.contracts.find(c => c.id === id)!.kind);
  s.contracts = s.contracts.filter(c => c.id !== id);
  if (wantsCustomers(data, s)) takeCustomer(data, s, kind.customer);
  changeConfidence(s, -data.contracts.lateConfidence, 'You broke a long contract');
}

/** At the start of a month: customers who waited too long leave, and new ones come. */
export function contractsMonth(data: GameData, s: GameState): void {
  for (const c of s.contracts.filter(x => x.until <= s.month)) {
    const kind = contractOf(data, c.kind);
    endContract(data, s, c.id);
    tell(s, 'bad', `Too late: ${midSentence(data, kind.name)}`, `Only ${c.flown} of ${kind.flights} rockets flew in time. There is no bonus, and the customer ${fliesWithThem(s, kind.customer) ? `flies with ${data.rival.short} now` : 'has gone'}.`, true);
  }
  refreshContracts(data, s);
}

/** Two long contracts are always on offer, as long as the player can take one. */
export function refreshContracts(data: GameData, s: GameState): void {
  const { most, offered, openMonthsLow, openMonthsHigh, payPercent: share, againTimes, list } = data.contracts;
  if (s.contracts.length >= most) {
    s.contractOffers = [];
    return;
  }
  s.contractOffers = s.contractOffers.filter(o => o.until >= s.month);
  const { luckLow, luckHigh } = data.settings.missions;
  const { payTimes } = rulesFor(data, s).settings.missions;
  let fresh = 0;
  for (let place = 1; place <= offered; place++) {
    if (s.contractOffers.some(o => o.place === place)) continue;
    const name = `contract${place}`;
    const open = list.filter(k => met(s, k.needs) && !fliesWithThem(s, k.customer) && !s.contractOffers.some(o => o.kind === k.id) && !s.contracts.some(c => c.kind === k.id));
    // The first one is something the company can do with the rockets it has.
    const easy = place === 1 ? open.filter(k => rocketFor(data, s, k.id)) : [];
    const from = easy.length > 0 ? easy : open;
    if (from.length === 0) return;
    const weight = (k: LongContract) => k.often * (s.contractsDone[k.id] ? againTimes : 1);
    let left = roll(s.luck, 'contractKind', s.month, name) * from.reduce((n, k) => n + weight(k), 0);
    const kind = from.find(k => (left -= weight(k)) < 0) ?? from[from.length - 1];
    const times = ((luckLow + (luckHigh - luckLow) * roll(s.luck, 'contractPay', s.month, name)) * payTimes * payPercent(data, s)) / 100;
    s.contractOffers = [...s.contractOffers, {
      id: `c${s.month}p${place}`, place, kind: kind.id, pay: Math.round((missionOf(data, kind.mission).payMillions * times * share) / 100), bonus: Math.round(kind.bonusMillions * times),
      until: s.month + wholeNumber(openMonthsLow, openMonthsHigh, s.luck, 'contractOpen', s.month, name) - 1,
    }];
    wantIt(data, s, `c${s.month}p${place}`);
    fresh++;
  }
  if (fresh > 0 && s.month > 1 && s.contracts.length === 0) tell(s, 'plain', 'New long contracts', 'Two customers would like to work with you for years.', false);
}

/**
 * When each contract would be finished, if no rocket is lost and nothing else is put on the pads.
 * "extra" is one that is not signed yet. Null if it would take far too long.
 */
export function contractPlan(data: GameData, s: GameState, extra?: ContractOffer, keep = s.office?.window ?? 1): Record<string, number | null> {
  const pads = s.pads.map(p => Math.max(p.readyMonth, p.job?.endsMonth ?? s.month, grounded(s) ?? 0));
  const list = [...s.contracts, ...(extra ? [{ id: extra.id, kind: extra.kind, until: s.month + contractOf(data, extra.kind).months, flown: 0 }] : [])].map(c => {
    const { mission, atOnce, flights } = contractOf(data, c.kind);
    const ends = s.pads.flatMap(p => (p.job?.kind === 'mission' && p.job.contract === c.id ? [p.job.endsMonth] : []));
    return { id: c.id, until: c.until, atOnce, months: monthsFor(data, s, missionOf(data, mission)), left: flights - c.flown - ends.length, ends };
  }).sort((a, b) => a.until - b.until);
  for (let month = s.month; month < s.month + 120 && list.some(c => c.left > 0); month++) {
    if (padsAreForShips(data, s, month)) continue;
    const opens = nextBigWindow(data, s, month);
    for (const c of list) {
      while (c.left > 0 && c.ends.filter(e => e > month).length < c.atOnce) {
        const free = pads.findIndex(p => p <= month);
        if (free < 0 || (month + c.months > opens && pads.filter(p => p <= opens).length <= keep)) break;
        pads[free] = month + c.months;
        c.ends.push(pads[free]);
        c.left--;
      }
    }
  }
  return Object.fromEntries(list.map(c => [c.id, c.left > 0 ? null : Math.max(...c.ends)]));
}
