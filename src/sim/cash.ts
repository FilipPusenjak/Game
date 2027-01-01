// Looks ahead at the money, month by month, as it will really move: bills every month, and a customer's second half
// only when the rocket flies. Nothing here changes the real game.
import { isJanuary, januariesSoFar } from './calendar';
import { colonyMoney, supplyBill } from './colony';
import { worldOf } from './data';
import { unload } from './flights';
import { copyColony } from './game';
import { beamMoney } from './beams';
import { tankerMoney } from './tankers';
import { holidayMoney } from './holidays';
import { shiftsAhead } from './shifts';
import { landingsAhead } from './newcomers';
import { payoutOn } from './investors';
import { placeAll } from './map';
import { calmMonth, copyMarket, officeSells } from './market';
import { cents } from './money';
import { grounded } from './pads';
import { projectMoney } from './projects';
import { rulesFor } from './rules';
import { salesAhead } from './sales';
import { satelliteEarnings } from './satellites';
import { toursAhead } from './tours';
import { tradeMoney } from './trade';
import type { Colony, GameData, GameState, Satellite, World } from './types';

export interface CashAhead {
  /** what comes in and goes out this month if no rocket flies */
  eachMonth: number;
  /** the next time a customer pays, because a rocket flies */
  nextPay: { month: number; millions: number } | null;
  /** the least there will be at the end of any month of the coming year, and when */
  least: { month: number; cash: number };
  /** the first month that ends below zero within a year, or null */
  runsOut: number | null;
}

/** What the company pays for its offices in this month. */
export function officeBill(data: GameData, s: GameState, month = s.month): number {
  const { costMillions, riseEachJanuaryMillions } = rulesFor(data, s).settings.company;
  return cents(costMillions + riseEachJanuaryMillions * januariesSoFar(data, month - s.waited));
}

/** What a town brings in this month, less what it costs. */
function bill({ rules, world, colony }: { rules: GameData; world: World; colony: Colony }, month: number): number {
  const { cost, income } = colonyMoney(rules, world, colony, month);
  return income - cost - supplyBill(rules, world, colony, month);
}

/** Cash at the end of each coming month, and at the start of the one after it, when rockets have flown. */
function* monthsAhead(data: GameData, s: GameState, keepWorking: boolean): Generator<{ month: number; net: number; end: number; next: number }> {
  let cash = s.cash;
  const work = projectMoney(data, s);
  const towns = data.worlds.map(({ id }) => {
    const rules = rulesFor(data, s, id);
    const t = { rules, world: worldOf(rules, id), colony: s.colonies[id], net: 0 };
    t.net = bill(t, s.month);
    return t;
  });
  const closed = grounded(s) ?? 0;
  let trade = tradeMoney(data, s);
  let holidays = holidayMoney(data, s);
  const light = beamMoney(data, s) + tankerMoney(data, s);
  const shifts = shiftsAhead(data, s);
  const tours = toursAhead(data, s);
  const shop = salesAhead(data, s);
  // Settlers who were told yes and have not left yet will cost money too.
  const later = landingsAhead(data, s);
  // Metal that the sales office will sell by its rules, if prices only do what they usually do.
  const office = Object.values(s.market.rules).some(r => r !== 'hand') ? { rules: rulesFor(data, s), market: copyMarket(s.market) } : null;
  const coming: Satellite[] = s.pads.flatMap(({ id, job }) => (job?.kind === 'satellite' ? [{ id: -id, build: job.satellite, worksFrom: job.endsMonth, endsMonth: Infinity }] : []));
  for (let month = s.month; ; month++) {
    // When a great crisis is over, the usual rules are back, and the supply ships with them.
    if (month > s.month && month === s.crisis?.ends) {
      for (const t of towns) {
        t.rules = rulesFor(data, { ...s, crisis: null }, t.world.id);
        t.world = worldOf(t.rules, t.world.id);
        t.net = bill(t, month);
      }
      trade = tradeMoney(data, { ...s, crisis: null });
      holidays = holidayMoney(data, { ...s, crisis: null });
    }
    for (const t of towns) {
      const landing = month > s.month ? [...s.flights.filter(f => f.world === t.world.id && f.lands === month).flatMap(f => f.ships.map(x => x.load)), ...later.filter(x => x.town === t.world.id && x.lands === month).map(x => x.load)] : [];
      if (landing.length === 0) continue;
      t.colony = copyColony(t.colony);
      for (const load of landing) unload(t.rules, t.world, t.colony, load, month);
      placeAll(t.rules, t.world, t.colony);
      t.net = bill(t, month);
    }
    let net = work + trade + holidays + light + (shifts.next().value as number) + (tours.next().value as number) + (shop.next().value as number) - officeBill(data, s, month);
    for (const t of towns) net += t.net;
    for (const n of satelliteEarnings(data, [...s.satellites, ...coming].filter(b => b.worksFrom <= month && b.endsMonth > month)).values()) net += n;
    for (const { job, readyMonth } of s.pads) {
      if (job?.kind === 'mission' && job.endsMonth <= month && keepWorking) net += (job.paid + (job.toCome * (100 - job.risk)) / 100 - job.cost) / (job.endsMonth - job.signed);
      else if (month >= closed && readyMonth <= month && (!job || job.endsMonth <= month)) net += data.settings.pads.smallJobsMillions;
    }
    if (office) {
      if (month > s.month) calmMonth(office.rules, office.market, month);
      net += officeSells(office.rules, office.market);
    }
    const end = cents(cash + net);
    cash = end;
    for (const { job } of s.pads) if (job?.kind === 'mission' && job.endsMonth === month + 1) cash += (job.toCome * (100 - job.risk)) / 100;
    if (isJanuary(data, month + 1)) cash -= payoutOn(data, s, cash, month + 1);
    yield { month, net: cents(net), end, next: cents(cash) };
  }
}

/** Cash at the start of a later month if nothing more is signed or bought. */
export function expectedCash(data: GameData, s: GameState, month: number): number {
  if (month <= s.month) return s.cash;
  for (const m of monthsAhead(data, s, false)) if (m.month === month - 1) return m.next;
  return s.cash;
}

const YEAR = 12;

/** The coming year if nothing more is bought, and every pad that flies for customers now goes on doing so. */
export function cashAhead(data: GameData, s: GameState): CashAhead {
  // While Earth is silent, money stands still.
  if (s.silence) return { eachMonth: 0, least: { month: s.month, cash: s.cash }, runsOut: null, nextPay: null };
  let eachMonth: number | null = null;
  let least: CashAhead['least'] | null = null;
  let runsOut: number | null = null;
  for (const { month, net, end } of monthsAhead(data, s, true)) {
    if (month >= s.month + YEAR) break;
    eachMonth ??= net;
    if (!least || end < least.cash) least = { month, cash: end };
    if (end < 0) runsOut ??= month;
  }
  let nextPay: CashAhead['nextPay'] = null;
  for (const { job } of s.pads) {
    if (job?.kind !== 'mission') continue;
    if (!nextPay || job.endsMonth < nextPay.month) nextPay = { month: job.endsMonth, millions: job.toCome };
    else if (job.endsMonth === nextPay.month) nextPay.millions += job.toCome;
  }
  return { eachMonth: eachMonth!, nextPay, least: least!, runsOut };
}
