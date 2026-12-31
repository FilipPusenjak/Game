// Looks ahead at the money, month by month, as it will really move: bills every month, and a customer's second half
// only when the rocket flies. Nothing here changes the real game.
import { isJanuary, januariesSoFar } from './calendar';
import { colonyMoney, supplyBill } from './colony';
import { worldOf } from './data';
import { unload } from './flights';
import { copyColony } from './game';
import { payoutOn } from './investors';
import { placeAll } from './map';
import { cents } from './money';
import { projectMoney } from './projects';
import { rulesFor } from './rules';
import { satelliteEarnings } from './satellites';
import type { Colony, GameData, GameState, Satellite } from './types';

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
  return cents(costMillions + riseEachJanuaryMillions * januariesSoFar(data, month));
}

/** Cash at the end of each coming month, and at the start of the one after it, when rockets have flown. */
function* monthsAhead(data: GameData, s: GameState, keepWorking: boolean): Generator<{ month: number; net: number; end: number; next: number }> {
  let cash = s.cash;
  const work = projectMoney(data, s);
  const towns = data.worlds.map(({ id }) => {
    const rules = rulesFor(data, s, id);
    const world = worldOf(rules, id);
    const bill = (c: Colony, month: number) => {
      const { cost, income } = colonyMoney(rules, world, c, month);
      return income - cost - supplyBill(rules, world, c, month);
    };
    return { rules, world, bill, colony: s.colonies[id], net: bill(s.colonies[id], s.month) };
  });
  const coming: Satellite[] = s.pads.flatMap(({ id, job }) => (job?.kind === 'satellite' ? [{ id: -id, build: job.satellite, worksFrom: job.endsMonth, endsMonth: Infinity }] : []));
  for (let month = s.month; ; month++) {
    for (const t of towns) {
      const landing = month > s.month ? s.flights.filter(f => f.world === t.world.id && f.lands === month) : [];
      if (landing.length === 0) continue;
      t.colony = copyColony(t.colony);
      for (const f of landing) for (const { load } of f.ships) unload(t.rules, t.world, t.colony, load, month);
      placeAll(t.rules, t.world, t.colony);
      t.net = t.bill(t.colony, month);
    }
    let net = work - officeBill(data, s, month);
    for (const t of towns) net += t.net;
    for (const n of satelliteEarnings(data, [...s.satellites, ...coming].filter(b => b.worksFrom <= month && b.endsMonth > month)).values()) net += n;
    for (const { job, readyMonth } of s.pads) {
      if (job?.kind === 'mission' && job.endsMonth <= month && keepWorking) net += (job.paid + (job.toCome * (100 - job.risk)) / 100 - job.cost) / (job.endsMonth - job.signed);
      else if (readyMonth <= month && (!job || job.endsMonth <= month)) net += data.settings.pads.smallJobsMillions;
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
