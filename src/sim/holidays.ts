// Holidays. Some buildings have beds for people who want to rest. The player shares them out: guests from Earth
// pay, and people from the other towns come home happier. Whoever lives far from Earth for years without a holiday
// gets tired of it. Everything about it is in holidays.json.
import { isCrewed } from './colony';
import { met } from './conditions';
import { cargoOf, worldOf } from './data';
import { asBuilt, standing } from './map';
import { cents, moveMoney } from './money';
import { grounded } from './pads';
import { rulesFor } from './rules';
import type { GameData, GameState } from './types';

export const freshHolidays = (): GameState['holidays'] => ({ own: 50, rested: 0 });
export const holidaysOpen = (data: GameData, s: GameState): boolean => s.passed.length > 0 && met(s, data.holidays.needs);

export interface HolidayPlan {
  beds: number;
  /** beds for the player's own people, and beds that guests from Earth pay for */
  own: number;
  guests: number;
  /** how nice it is there. 1 is as usual, and everything else is measured by it */
  view: number;
  /** people who live anywhere else, and how many beds they need so that everybody gets a holiday */
  people: number;
  wanted: number;
  /** how rested everybody will be if it stays like this, from 0 to 100 */
  rested: number;
  pays: number;
  costs: number;
  net: number;
}

/** What a month of holidays is like with this share of the beds for the player's own people. */
export function holidayPlan(files: GameData, s: GameState, share = s.holidays.own): HolidayPlan {
  // Nobody comes from Earth while it is silent, so every bed is for your own people.
  const own = s.silence ? 100 : share;
  const { worlds, holidays: rules } = rulesFor(files, s);
  let [beds, seen, hosts] = [0, 0, 0];
  for (const w of worlds) {
    const c = s.colonies[w.id];
    if (!c || c.people === 0 || !c.machines.some(m => cargoOf(files, m.cargo).guestBeds)) continue;
    const here = rulesFor(files, s, w.id);
    const n = standing(c).filter(m => !m.repair && m.outUntil <= s.month && isCrewed(cargoOf(here, m.cargo), c, m)).reduce((sum, m) => sum + (asBuilt(here, m).guestBeds ?? 0), 0);
    beds += n;
    seen += n * (worldOf(here, w.id).floats?.view ?? 1);
    hosts += c.people;
  }
  const view = beds > 0 ? Math.round((100 * seen) / beds) / 100 : 1;
  const people = worlds.reduce((n, w) => n + (s.colonies[w.id]?.people ?? 0), 0) - hosts;
  const mine = Math.round((beds * own) / 100);
  const guests = grounded(s) ? 0 : beds - mine;
  const wanted = Math.ceil(people / rules.everyMonths / Math.max(0.1, view));
  const come = Math.min(guests, rules.guestsMost);
  // The first guests can pay anything. Later ones look at the price.
  const pays = cents(rules.guestMillions * rules.guestsTimes * view * come * (1 - come / (2 * rules.guestsMost)));
  const costs = cents(mine * rules.ownMillions);
  return { beds, own: mine, guests, view, people, wanted, rested: people === 0 ? 0 : Math.min(100, Math.round((100 * mine * view * rules.everyMonths) / people)), pays, costs, net: cents(pays - costs) };
}

export const holidayMoney = (files: GameData, s: GameState): number => (holidaysOpen(files, s) ? holidayPlan(files, s).net : 0);

/** How tired people far from Earth are by now if nobody ever has a holiday, in points of mood. */
export function tiredNow(data: GameData, s: GameState): number {
  if (!holidaysOpen(data, s)) return 0;
  const { afterMonths, eachYear, most } = data.holidays.tired;
  const since = s.month - Math.min(...s.passed.map(p => p.month)) - afterMonths;
  return since <= 0 ? 0 : Math.min(most, Math.ceil(since / 12) * eachYear);
}

/** What holidays, or the lack of them, do to the mood in every other town. */
export function holidayMood(data: GameData, s: GameState): { words: string; points: number }[] {
  const { cheers, words } = data.holidays;
  const share = s.holidays.rested / 100;
  return [{ words: words.rested, points: Math.round(cheers * share) }, { words: words.tired, points: -Math.round(tiredNow(data, s) * (1 - share)) }].filter(x => x.points !== 0);
}

/** At the end of a month guests have paid, and everybody is a little more or a little less rested. */
export function holidaysMonth(files: GameData, s: GameState): void {
  if (!holidaysOpen(files, s)) return;
  const { restsEachMonth, forgetsEachMonth } = files.holidays;
  const plan = holidayPlan(files, s);
  // Whoever has no money sends nobody on holiday.
  const own = s.cash > 0 || !!s.silence;
  moveMoney(s, 'Holiday guests', plan.pays, 'income');
  if (own) moveMoney(s, 'Holidays for your people', -plan.costs, 'cost');
  const to = own ? plan.rested : 0;
  const { rested } = s.holidays;
  s.holidays = { ...s.holidays, rested: Math.round(10 * Math.max(Math.min(rested + restsEachMonth, to), rested - forgetsEachMonth)) / 10 };
  const mood = holidayMood(files, s);
  if (mood.length === 0) return;
  for (const w of rulesFor(files, s).worlds) {
    const c = s.colonies[w.id];
    if (c && c.people > 0 && !c.machines.some(m => cargoOf(files, m.cargo).guestBeds)) c.talk = [...c.talk, ...mood];
  }
}

export const whyNotShare = (data: GameData, s: GameState, own: number): string | null =>
  !holidaysOpen(data, s) ? 'Nobody has time for holidays yet.' : !Number.isInteger(own) || own < 0 || own > 100 ? 'That is not a share of the beds.' : null;
