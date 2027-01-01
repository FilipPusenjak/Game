// Running the company: pads, customers, satellites and research.
import { bestRocket, rivalOf, rowsNow, freeForWindow, freePads, nextWindow, partsFor, projectOf, rocketStats, rulesFor, satelliteStats, tryTo, usualMonthlyNet, whyNot, windowOpen, worldOf, type GameData, type GameState, type Load } from '../sim';
import { holdThemBack, sendHelp, signContracts } from './contracts';
import { getReady } from './crises';
import { MARS } from './fleet';
import { buildOnTheMoon, HOPPER } from './moon';

export interface CompanyPlan {
  /** how much of the loss until the next window it keeps in the bank, from 0 to 1 */
  lean: number;
  /** pads to work towards */
  pads: number;
  /** satellites to keep in the sky, in the order it wants them */
  satellites: Record<string, string>[];
  /** what each ship brings to the Moon, in order */
  moon: Load[];
  /** cash that must be left after buying something for the Moon, on top of the usual, and the Mars window it waits for */
  moonCushion: number;
  moonAfter: number;
  /** true to draw cheap rockets for customers in the first month */
  drawsRockets: boolean;
  /** cash never to dip below when buying things */
  cushion: number;
  research: string[];
  /** cash below which it asks investors for more; Infinity means as often as they allow */
  askBelow: number;
  /** true to let the sales office fill the pads */
  office?: boolean;
  /** true to pick offers at random instead of comparing them */
  careless?: boolean;
}

const CHEAP = [
  { name: 'Cabin', build: { nose: 'crewCabin', tank: 'shortTank', engines: 'kerosene', shield: 'noShield', legs: 'noLegs' } },
  { name: 'Wide', build: { nose: 'wideNose', tank: 'mediumTank', engines: 'kerosene', shield: 'noShield', legs: 'noLegs' } },
];

/** What the next flight is likely to cost, for saving up. */
export function nextFlightCost(rules: GameData, s: GameState, ships: number): number {
  return ships * 85 + 0 * rules.worlds.length * s.month;
}

/** A company that loses money every month must keep enough to reach the next window, when it can act again. */
export function reserve(data: GameData, s: GameState, share: number): number {
  const net = usualMonthlyNet(data, s);
  return net < 0 ? -net * share * (nextWindow(worldOf(data, MARS), s.month + 1) - s.month) : 0;
}

/** One month of running the company. "ships" is how many it means to send at the next window. */
export function runTheCompany(data: GameData, s: GameState, plan: CompanyPlan, ships: number, pick: (n: number) => number, prepares = true): void {
  const world = worldOf(data, MARS);
  const toWindow = nextWindow(world, s.month + 1) - s.month;
  const income = Math.max(0, usualMonthlyNet(rulesFor(data, s, MARS), s)) * toWindow;
  const saving = Math.max(0, nextFlightCost(data, s, ships) - income) + reserve(data, s, plan.lean);
  const canSpend = (price: number) => s.cash - price >= plan.cushion + saving;

  if (plan.drawsRockets && s.month === 1) tryTo(data, s, { do: 'design', id: 3, paint: 2, ...HOPPER });
  if (plan.drawsRockets && s.month === 1) CHEAP.forEach((d, i) => tryTo(data, s, { do: 'design', id: s.designs.length + 1, paint: 3 + i, ...d }));
  // New parts are no use until somebody draws them.
  if (plan.drawsRockets) useNewParts(data, s);
  if (s.cash < plan.askBelow) tryTo(data, s, { do: 'askInvestors' });

  getReady(data, s, !!plan.careless || !prepares, plan.cushion, pick);
  // Pads pay for themselves in about a year, so they come first.
  if (s.pads.length < plan.pads && toWindow > 1 && canSpend(data.settings.pads.priceMillions)) tryTo(data, s, { do: 'buildPad' });
  if (s.tech.plan.length === 0 && plan.research.length > 0) pickAGoal(data, s, plan.research, !!plan.careless, pick);
  buildGreatThings(data, s, !!plan.careless, plan.cushion, pick);
  // The Moon waits until the first ship has left for Mars.
  if (toWindow > 1 && windowNumber(data, s) >= plan.moonAfter) buildOnTheMoon(data, s, plan.moon, price => canSpend(price + plan.moonCushion));
  const coming = s.pads.flatMap(p => (p.job?.kind === 'satellite' ? [p.job.satellite] : []));
  const up = [...s.satellites.map(b => b.build), ...coming].map(b => JSON.stringify(b));
  const lacking = plan.satellites.find(b => {
    const at = up.indexOf(JSON.stringify(b));
    if (at >= 0) up.splice(at, 1);
    return at < 0;
  });
  if (lacking && freePads(s).length > 0 && toWindow > data.settings.satellites.buildMonths) {
    const { tonnes, price } = satelliteStats(data, lacking);
    const able = s.designs.map(d => ({ d, stats: rocketStats(data, s, d.build) })).filter(x => x.stats.carries >= tonnes).sort((a, b) => a.stats.price - b.stats.price)[0];
    if (able && canSpend(price + able.stats.price)) tryTo(data, s, { do: 'satellite', build: lacking, design: able.d.id });
  }

  sendHelp(data, s, ships, !!plan.careless, pick);
  if (!plan.office && s.office) tryTo(data, s, { do: 'office', keep: null });
  if (plan.office) tryTo(data, s, { do: 'office', keep: { now: s.pads.length > 2 ? 1 : 0, window: ships } });
  signContracts(data, s, ships, !!plan.careless, pick);
  if (!plan.careless) holdThemBack(data, s);
  if (plan.office) return;
  // Fill empty pads, but keep enough free for the ships at the next window.
  for (let i = freePads(s).length; i > 0; i--) {
    const tiedUp = s.pads.filter(p => p.job && p.job.endsMonth > s.month + toWindow).length;
    const mayBlock = s.pads.length - tiedUp > ships;
    const open = s.offers.filter(o => mayBlock || freeForWindow(data, s, o));
    let choices = open.flatMap(offer => {
      const best = bestRocket(data, s, offer);
      return best && best.each > data.settings.pads.smallJobsMillions ? [{ offer, ...best }] : [];
    });
    if (choices.length === 0) break;
    if (plan.careless) choices = [choices[pick(choices.length)]];
    const best = choices.reduce((a, b) => (b.each > a.each ? b : a));
    if (!tryTo(data, s, { do: 'fly', offer: best.offer.id, design: best.design.id })) break;
  }
}

/** What takes the place of an old part on ships that can land on Mars, the best last. */
const BETTER: Record<string, Record<string, string[]>> = {
  nose: { crewCabin: ['greatCabin'] },
  tank: { longTank: ['giantTank'] },
  engines: { methane: ['atomic', 'plasma'], atomic: ['plasma'] },
  shield: { thickShield: ['airBrakes'] },
  legs: { simpleLegs: ['homingLegs'] },
};
function useNewParts(data: GameData, s: GameState): void {
  for (const d of s.designs) {
    if (d.build.shield === 'noShield') continue;
    const build = { ...d.build };
    for (const [slot, old] of Object.entries(BETTER)) for (const id of old[build[slot]] ?? []) if (partsFor(data, s, slot).some(p => p.id === id)) build[slot] = id;
    if (JSON.stringify(build) !== JSON.stringify(d.build)) tryTo(data, s, { do: 'design', ...d, build });
  }
}

export const windowIsOpen = (data: GameData, s: GameState) => windowOpen(worldOf(data, MARS), s.month);

export function windowNumber(data: GameData, s: GameState): number {
  const { firstMonth, everyMonths } = worldOf(data, MARS).windows;
  return s.month < firstMonth ? 0 : Math.floor((s.month - firstMonth) / everyMonths) + 1;
}

/** Begins a big project when there is money to spare, and lets it rest when there is not. */
function buildGreatThings(data: GameData, s: GameState, careless: boolean, cushion: number, pick: (n: number) => number): void {
  if (s.projects.now) {
    if (s.cash < cushion + 2 * projectOf(data, s.projects.now).millionsEachMonth) tryTo(data, s, { do: 'project', project: null });
    return;
  }
  const open = data.projects.filter(p => s.colonies[p.world].people >= p.people && s.cash > cushion + p.millionsEachMonth * 6 && !whyNot(data, s, { do: 'project', project: p.id }));
  if (open.length > 0) tryTo(data, s, { do: 'project', project: open[careless ? pick(open.length) : 0].id });
}

/** The next idea on the list, answering the questions on the way as the list would. After the list, the cheapest idea left. */
function pickAGoal(data: GameData, s: GameState, wishes: string[], careless: boolean, pick: (n: number) => number): void {
  const rows = rowsNow(data, s).map(r => r.id);
  const open = data.technology.filter(t => rows.includes(t.row) && !s.tech.done.includes(t.id) && !rivalOf(data, s, t));
  if (careless) {
    if (open.length > 0) tryTo(data, s, { do: 'research', tech: open[pick(open.length)].id });
    return;
  }
  const others = open.filter(t => !t.fork).sort((a, b) => a.science - b.science).map(t => t.id);
  for (const id of [...wishes, ...others]) if (open.some(t => t.id === id) && tryTo(data, s, { do: 'research', tech: id, through: wishes })) return;
}
