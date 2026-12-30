// Running the company: pads, contracts, satellites and research.
import { freePads, nextWindow, offersThisMonth, rulesFor, tryTo, usualMonthlyNet, windowOpen, worldOf, type GameData, type GameState } from '../sim';
import { MARS } from './fleet';

export interface CompanyPlan {
  /** pads to work towards */
  pads: number;
  /** satellite batches to keep in the sky */
  satellites: number;
  /** cash never to dip below when buying things */
  cushion: number;
  research: string[];
  /** cash below which it asks investors for more; Infinity means as often as they allow */
  askBelow: number;
  /** true to pick offers at random instead of comparing them */
  careless?: boolean;
}

/** What the next flight is likely to cost, for saving up. */
export function nextFlightCost(rules: GameData, s: GameState, ships: number): number {
  return ships * 85 + 0 * rules.worlds.length * s.month;
}

/** One month of running the company. "ships" is how many it means to send at the next window. */
export function runTheCompany(data: GameData, s: GameState, plan: CompanyPlan, ships: number, pick: (n: number) => number): void {
  const world = worldOf(data, MARS);
  const toWindow = nextWindow(world, s.month + 1) - s.month;
  const coming = Math.max(0, usualMonthlyNet(rulesFor(data, s, MARS), s)) * toWindow;
  const saving = Math.max(0, nextFlightCost(data, s, ships) - coming);
  const canSpend = (price: number) => s.cash - price >= plan.cushion + saving;

  if (s.cash < plan.askBelow) tryTo(data, s, { do: 'askInvestors' });

  // Pads pay for themselves in about a year, so they come first.
  if (s.pads.length < plan.pads && toWindow > 1 && canSpend(data.settings.pads.priceMillions)) tryTo(data, s, { do: 'buildPad' });
  if (!s.tech.current) {
    for (const id of plan.research) {
      const tech = data.technology.find(t => t.id === id);
      if (tech && !s.tech.done.includes(id) && canSpend(tech.priceMillions) && tryTo(data, s, { do: 'research', tech: id })) break;
    }
  }
  if (s.satellites.length < plan.satellites && freePads(s).length > 0 && canSpend(data.settings.satellites.priceMillions)) tryTo(data, s, { do: 'launchSatellites' });

  // Fill empty pads, but keep enough free for the ships at the next window.
  const offers = offersThisMonth(data, s);
  for (const pad of freePads(s)) {
    const tiedUp = s.pads.filter(p => p.job && p.job.endsMonth > s.month + toWindow).length;
    const mayBlock = s.pads.length - tiedUp > ships;
    let choices = offers.filter(o => (mayBlock || o.freeForWindow) && o.likelyPay > 0);
    if (choices.length === 0) continue;
    if (plan.careless) choices = [choices[pick(choices.length)]];
    const best = choices.reduce((a, b) => (b.likelyPay > a.likelyPay ? b : a));
    tryTo(data, s, { do: 'sign', pad: pad.id, contract: best.kind.id });
  }
}


export const windowIsOpen = (data: GameData, s: GameState) => windowOpen(worldOf(data, MARS), s.month);

export function windowNumber(data: GameData, s: GameState): number {
  const { firstMonth, everyMonths } = worldOf(data, MARS).windows;
  return s.month < firstMonth ? 0 : Math.floor((s.month - firstMonth) / everyMonths) + 1;
}
