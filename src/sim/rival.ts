// The other company: where it stands in every race, whom it has hired and which customers it has taken.
// What it wants, and how fast it is, is in rival.json. What happens every month is in race.ts.
import { nextWindow } from './calendar';
import { peopleOn, placesOn } from './conditions';
import { settleIn } from './crew';
import { worldOf } from './data';
import { happens, wholeNumber } from './luck';
import { cents, spend } from './money';
import type { GameData, GameState, Person, Race, Rival } from './types';

export const freshRival = (data: GameData): Rival => ({
  began: {}, ready: {}, there: {}, over: {}, places: [], hired: [], customers: {}, truce: 0, bet: null, outbids: 0, lastOutbid: null,
  nextCard: data.rival.firstCard, nextLuck: data.rival.from + data.rival.luckLow,
});

export const raceOf = (data: GameData, id: string): Race => {
  const race = data.rival.races.find(r => r.id === id);
  if (!race) throw new Error(`There is no race called "${id}".`);
  return race;
};
/** Whether anybody has heard of it yet. */
export const rivalIsHere = (data: GameData, s: GameState): boolean => s.month >= data.rival.from;
export const atPeace = (s: GameState): boolean => s.rival.truce > s.month;

/** The month in which their ship leaves, if nothing changes. */
export const leaves = (data: GameData, s: GameState, race: Race): number => (race.window ? nextWindow(worldOf(data, race.window), s.rival.ready[race.id]) : s.rival.ready[race.id] - (race.flies ?? 0));
/** The month in which they get there, if nothing changes. */
export const arrival = (data: GameData, s: GameState, race: Race): number => (race.window ? leaves(data, s, race) + (race.lands ? worldOf(data, race.window).travelMonths : 0) : s.rival.ready[race.id]);
/** A ship that has left can be neither held up nor hurried. */
export const isFlying = (data: GameData, s: GameState, race: Race): boolean => (!!race.flies || !!race.lands) && s.rival.there[race.id] === undefined && leaves(data, s, race) < s.month;
/** How many months they can still lose before they miss the window. Null if they wait for none, or have left. */
export const slack = (data: GameData, s: GameState, race: Race): number | null => (race.window && !isFlying(data, s, race) ? leaves(data, s, race) - Math.max(s.month, s.rival.ready[race.id]) : null);

/** Races that have begun and that nobody has won. The one that they would finish first comes first. */
export const openRaces = (data: GameData, s: GameState): Race[] =>
  rivalIsHere(data, s) ? data.rival.races.filter(r => s.rival.ready[r.id] !== undefined && !s.rival.over[r.id]).sort((a, b) => arrival(data, s, a) - arrival(data, s, b)) : [];
/** Races that they are still running, although you may have been first. */
export const unfinished = (data: GameData, s: GameState): Race[] => data.rival.races.filter(r => s.rival.ready[r.id] !== undefined && s.rival.there[r.id] === undefined);
/** Things that were done before there was a rival (month 0) are no races. */
export const racesWon = (s: GameState, by: 'you' | 'they'): number => Object.values(s.rival.over).filter(x => x.first === by && x.month > 0).length;

/** They lose so many months in every race, or win some if it is below zero. */
export function slowDown(data: GameData, s: GameState, months: number): void {
  const ready = { ...s.rival.ready };
  for (const race of unfinished(data, s)) {
    if (isFlying(data, s, race)) continue;
    const now = ready[race.id];
    ready[race.id] = months > 0 ? Math.max(now, s.month) + months : Math.min(now, Math.max(s.month, now + months));
  }
  s.rival = { ...s.rival, ready };
}

/** Somebody with a name goes over to them. */
export function crossOver(data: GameData, s: GameState, id: number | null): void {
  const p = s.crew.find(x => x.id === id);
  if (!p) return;
  s.crew = s.crew.filter(x => x !== p);
  s.rival = { ...s.rival, hired: [...s.rival.hired, { ...p, job: null, since: s.month }] };
  slowDown(data, s, -data.rival.hireMonths);
}
export function comeBack(data: GameData, s: GameState, id: number | null): void {
  const old = s.rival.hired.find(x => x.id === id);
  if (!old) return;
  s.rival = { ...s.rival, hired: s.rival.hired.filter(x => x !== old) };
  const p: Person = { ...old, where: null, flying: false, job: null, joined: s.month, since: s.month };
  s.crew.push(p);
  settleIn(data, s, p);
}

export const fliesWithThem = (s: GameState, customer: string): boolean => (s.rival.customers[customer] ?? 0) > s.month;
const customersNow = (s: GameState): number => Object.keys(s.rival.customers).filter(id => fliesWithThem(s, id)).length;
/** Whether they look for customers now. */
export const wantsCustomers = (data: GameData, s: GameState): boolean => rivalIsHere(data, s) && !atPeace(s) && customersNow(s) < data.rival.customers.most;
/** A customer goes over to them, for a few years. */
export function takeCustomer(data: GameData, s: GameState, customer: string): void {
  const { keepMonths, months } = data.rival.customers;
  s.rival = { ...s.rival, customers: { ...s.rival.customers, [customer]: s.month + keepMonths } };
  slowDown(data, s, -months);
}

/** After a new contract has come: do they want it as well? At most one at a time. */
export function wantIt(data: GameData, s: GameState, id: string): void {
  const { wantsPercent, waitLow, waitHigh } = data.rival.customers;
  if (!wantsCustomers(data, s) || s.contractOffers.some(o => o.wanted !== undefined)) return;
  if (!happens(wantsPercent, s.luck, 'rivalWants', s.month, id)) return;
  s.contractOffers = s.contractOffers.map(o => (o.id === id ? { ...o, wanted: Math.min(o.until, s.month + wholeNumber(waitLow, waitHigh, s.luck, 'rivalWaits', s.month, id)) } : o));
}

export function makePeace(s: GameState, months: number): void {
  s.rival = { ...s.rival, truce: Math.max(s.rival.truce, s.month + months) };
  s.contractOffers = s.contractOffers.map(({ wanted: _, ...o }) => o);
}
export function makeBet(data: GameData, s: GameState, millions: number, id?: string): void {
  const race = openRaces(data, s).find(r => !id || r.id === id);
  if (race) s.rival = { ...s.rival, bet: { race: race.id, millions } };
}

/** What it costs to buy away what they need. Every time it is dearer. */
export function outbidPrice(data: GameData, s: GameState): number {
  let price = data.rival.outbid.millions;
  for (let i = 0; i < s.rival.outbids; i++) price *= data.rival.outbid.timesEachTime;
  return Math.round(price);
}
/** The month from which it is possible again. */
export const nextOutbid = (data: GameData, s: GameState): number => (s.rival.lastOutbid === null ? s.month : s.rival.lastOutbid + data.rival.outbid.everyMonths);
export function outbid(data: GameData, s: GameState): void {
  spend(s, 'Keeping the others back', cents(outbidPrice(data, s)), 'investment');
  s.rival = { ...s.rival, outbids: s.rival.outbids + 1, lastOutbid: s.month };
  slowDown(data, s, data.rival.outbid.months);
}

/** How far they are on the way to being first, from 0 to 1. */
export function theirPart(data: GameData, s: GameState, race: Race): number {
  if (s.rival.there[race.id] !== undefined) return 1;
  const began = s.rival.began[race.id];
  return Math.min(0.97, Math.max(0, (s.month - began) / Math.max(1, arrival(data, s, race) - began)));
}
/** The same for the player: people who live there, a ship on its way, or the months without Earth. */
export function yourPart(data: GameData, s: GameState, race: Race): number {
  if (s.rival.over[race.id]?.first === 'you') return 1;
  const part = race.needs.map(n => {
    const gone = (left: number, lands: number) => (s.month - left) / Math.max(1, lands - left);
    if ('people' in n) {
      const have = peopleOn(s, n.on);
      const ship = s.flights.find(f => f.world === n.on);
      return have > 0 ? have / n.people : ship ? 0.2 + 0.7 * gone(ship.launched, ship.lands) : 0;
    }
    if ('passed' in n) {
      const { hold } = s;
      const { peopleToHold } = worldOf(data, n.passed).independence!;
      return hold ? 0.6 + 0.4 * gone(hold.started, hold.ends) : 0.6 * Math.min(1, peopleOn(s, n.passed) / peopleToHold);
    }
    if ('routes' in n) return s.trade.routes.reduce((sum, r) => sum + (r.level > 0 ? 1 : 0.4), 0) / n.routes;
    if ('tours' in n) return s.tours.liners.reduce((sum, l) => sum + (l.ready <= s.month ? 1 : 0.9 - Math.min(0.8, (l.ready - s.month) / 10)), 0) / n.tours;
    if ('towns' in n) return placesOn(s, n.on).filter(id => s.colonies[id].people > 0).length / n.towns;
    if ('seen' in n) {
      const v = s.voyages.find(x => x.to === n.seen && x.arrives > s.month);
      return v ? 0.2 + 0.7 * gone(v.left, v.arrives) : 0;
    }
    return 0;
  });
  return Math.min(0.97, Math.max(0, ...part));
}
