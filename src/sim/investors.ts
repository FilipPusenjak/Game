// Investors: how much they trust you decides how much money they give.
import { isJanuary, januariesSoFar, monthName, windowOpen } from './calendar';
import { percentFromEarth, planMonth } from './colony';
import { met, placesOn, settlers } from './conditions';
import { crisisHere } from './crisis';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { outpostsInJanuary } from './outposts';
import { rulesFor } from './rules';
import type { GameData, GameState } from './types';

export function changeConfidence(s: GameState, points: number, why: string): void {
  const v = s.investors;
  const before = v.confidence;
  v.confidence = Math.max(0, Math.min(100, before + points));
  if (v.confidence !== before) v.log = [...v.log.slice(-11), { month: s.month, points: v.confidence - before, why }];
}

export const investorOffer = (data: GameData, s: GameState) => cents(s.investors.confidence * data.investors.millionsForEachPoint);

export function whyNotAsk(data: GameData, s: GameState): string | null {
  const { giveMoneyAt, monthsBetweenAsks, richAtMillions } = data.investors;
  const { confidence, lastAsked } = s.investors;
  const here = crisisHere(s);
  if (here?.closes) return `The banks are shut until ${monthName(data, here.ends!)}.`;
  if (confidence < giveMoneyAt) return `Investors give nothing while confidence is below ${giveMoneyAt}. It is ${confidence}.`;
  if (s.cash >= richAtMillions) return `Investors give nothing to a company with $${richAtMillions}M or more. You have enough.`;
  if (lastAsked !== null && s.month - lastAsked < monthsBetweenAsks) return `You can ask once a year. Ask again in ${monthName(data, lastAsked + monthsBetweenAsks)}.`;
  return null;
}

export function askInvestors(data: GameData, s: GameState): void {
  moveMoney(s, 'Money from investors', investorOffer(data, s), 'raised');
  s.investors.lastAsked = s.month;
  changeConfidence(s, -data.investors.askingCosts, 'You asked for money');
}

/** Investors leave a young company alone. */
const isPayoutYear = (data: GameData, month: number) => januariesSoFar(data, month + (isJanuary(data, month) ? 0 : 12)) > data.investors.payout.firstYearsFree;

/** The cash that investors leave alone in January. They let a company keep more when it has people to look after, and little when it has not even begun. */
export function mayKeep(data: GameData, s: GameState): number {
  const { cashAboveMillions, ifNobodyLivesThereMillions, moreForEachPersonMillions, mostPeople } = data.investors.payout;
  const people = settlers(data, s);
  return people === 0 ? ifNobodyLivesThereMillions : cashAboveMillions + moreForEachPersonMillions * Math.min(mostPeople, people);
}

/** What investors take next January if you still have this much cash. Unused money belongs to them. */
export function payoutOn(data: GameData, s: GameState, cash = s.cash, month = s.month): number {
  if (!isPayoutYear(data, month)) return 0;
  return cents((Math.max(0, cash - mayKeep(data, s)) * data.investors.payout.sharePercent) / 100);
}

/** At the end of a month: profit is added up, deaths and wasted windows are noticed. */
export function investorsWatch(data: GameData, s: GameState): void {
  const v = s.investors;
  const { bad } = data.investors;
  for (const l of s.money) if (l.kind === 'income' || l.kind === 'cost') v.profit = cents(v.profit + l.amount);

  const deaths = Object.values(s.colonies).reduce((n, c) => n + c.deaths, 0);
  if (deaths > v.deathsCounted) {
    const n = deaths - v.deathsCounted;
    changeConfidence(s, -Math.min(bad.mostForDeathsInAMonth, n * bad.eachDeath), `${n} ${n === 1 ? 'death' : 'deaths'}`);
    v.deathsCounted = deaths;
  }
  for (const world of data.worlds) {
    if (world.of || world.windows.everyMonths === 1 || !windowOpen(world, s.month) || s.hold?.world === world.id) continue;
    // A world that can live alone may be left alone, and one that never has to is the player's own choice.
    if (!world.independence || s.passed.some(p => p.world === world.id)) continue;
    if (s.flights.some(f => placesOn(s, world.id).includes(f.world) && f.launched === s.month)) continue;
    changeConfidence(s, -bad.emptyWindow, `No ship used the ${world.name} window`);
    if (!s.quiet && s.colonies[world.id].people > 0) s.warnings.push({ month: s.month, text: `the ${world.name} window closed and you had sent no ship.` });
  }
}

/** At the start of a month: milestones, and the yearly letter in January. */
export function investorsJudge(data: GameData, s: GameState): void {
  const v = s.investors;
  const reach = (id: string, name: string, points: number) => {
    if (v.reached.includes(id)) return;
    v.reached = [...v.reached, id];
    changeConfidence(s, points, name);
    tell(s, 'good', name, `Investors like this. Confidence is now ${v.confidence}.`, false);
  };
  for (const m of data.investors.milestones) {
    if (!met(s, m.needs)) continue;
    if (m.eachGoodFromEarthAtMost === undefined || !m.world) reach(m.id, m.name, m.points);
    else {
      if (data.goods.every(g => v.reached.includes(`${m.id}/${g.id}`))) continue;
      const rules = rulesFor(data, s, m.world);
      const plan = planMonth(rules, s.colonies[m.world], s.month);
      for (const g of rules.goods) {
        const flow = plan.flows[g.id];
        if (flow.missing === 0 && flow.need > 0 && percentFromEarth(flow) <= m.eachGoodFromEarthAtMost) reach(`${m.id}/${g.id}`, `${m.name} ${g.name.toLowerCase()}`, m.points);
      }
    }
  }

  if (isJanuary(data, s.month)) {
    outpostsInJanuary(data, s);
    const { millionsForEachPoint, mostUp, mostDown } = data.investors.yearlyLetter;
    const profit = v.profit;
    const points = Math.max(-mostDown, Math.min(mostUp, Math.trunc(profit / millionsForEachPoint)));
    const before = v.confidence;
    changeConfidence(s, points, profit >= 0 ? 'A profit last year' : 'A loss last year');
    v.profit = 0;
    const low = data.investors.giveMoneyAt;
    const words = profit >= 0 ? `You made $${Math.round(profit)}M last year.` : `You lost $${Math.round(-profit)}M last year.`;
    const stopped = before >= low && v.confidence < low;
    const payout = payoutOn(data, s);
    moveMoney(s, 'Paid out to investors', -payout, 'raised');
    const taken = payout > 0 ? ` They took $${Math.round(payout)}M of the cash you had not used.` : '';
    tell(s, points >= 0 ? 'plain' : 'bad', 'Letter from your investors', `${words}${taken} Confidence went from ${before} to ${v.confidence}.${stopped ? ` Below ${low} they give no more money.` : ''}`, stopped);
  }
}
