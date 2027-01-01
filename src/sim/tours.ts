// Guests from Earth. A passenger liner goes round the player's own worlds, and the player chooses the stops.
// Every place has wonders. What guests have seen too often bores them, so a good tour does not stay good for ever.
// All numbers are in tours.json.
import { met } from './conditions';
import { bodyOf, cargoOf, isOpen, onOrIn, townName, worldOf } from './data';
import { groupOf } from './newcomers';
import { cents, moveMoney, spend } from './money';
import { tell } from './news';
import { grounded } from './pads';
import { takeMaterials } from './ports';
import { finished } from './projects';
import { rulesFor } from './rules';
import { tradeSpirit, yardForRoute } from './trade';
import type { Cabin, GameData, GameState, Liner, Tours, World } from './types';

/** The rules in force for guests. They are those of the first world, as for trade. */
export const tourRules = (files: GameData, s: GameState): GameData => rulesFor(files, s, files.worlds[0].id);

const tenth = (x: number) => Math.round(x * 10) / 10;
const between = (least: number, x: number, most: number) => Math.max(least, Math.min(most, x));

export const freshTours = (): Tours => ({ liners: [], nextId: 1, old: {}, guests: 0 });
export const toursOpen = (data: GameData, s: GameState): boolean => met(s, data.tours.needs);
/** Everywhere that somebody lives who can say hello. */
export const tourPlaces = (data: GameData, s: GameState): World[] => data.worlds.filter(w => isOpen(w) && w.peopleLiveHere && s.colonies[w.id].people > 0);
export const cabinOf = (data: GameData, id: string): Cabin => data.tours.cabins.find(c => c.id === id)!;

export interface Seen {
  id: string;
  name: string;
  note: string;
  points: number;
}

/** What there is to see in one place. */
export function wondersAt(data: GameData, s: GameState, id: string): Seen[] {
  const world = worldOf(data, id);
  const c = s.colonies[id];
  const land = s.towns.find(t => t.id === id)?.form;
  const job = s.townJobs[id] && s.townJobs[id].from <= s.month ? s.townJobs[id].job : undefined;
  const list: Seen[] = data.tours.wonders
    .filter(w => (!w.at || w.at === bodyOf(world)) && (!w.land || w.land === land) && (!w.first || !world.of) && (!w.job || w.job === job) && (!w.has || c.machines.some(m => m.cargo === w.has && m.spot !== null)))
    .map(({ id: wonder, name, note, points }) => ({ id: wonder, name, note, points }));
  for (const p of finished(data, s)) if (p.world === id) list.push({ id: `work:${p.id}`, name: p.name, note: p.note, points: data.tours.greatWork });
  for (const [group, home] of Object.entries(s.newcomers.homes)) {
    const { sight, note } = groupOf(data, group);
    if (sight && home.happy !== null && home.town === id) list.push({ id: `group:${group}`, name: sight.name, note, points: sight.points });
  }
  return list;
}

export interface Sight extends Seen {
  place: string;
  /** what is left of its points: others have seen it, or the town is not at its best */
  now: number;
}
export interface TourPlan {
  sights: Sight[];
  /** from 0 to 5, and what it would be if nobody had seen anything yet */
  stars: number;
  fresh: number;
  months: number;
  /** the part of the cabins that is full, and the guests on one trip */
  full: number;
  guests: number;
  /** what one guest pays */
  ticket: number;
  /** millions a month: from tickets, from hotels, and what the liner costs */
  tickets: number;
  hotels: number;
  runs: number;
  net: number;
}

/** What a tour would bring today. It changes nothing. */
export function tourPlan(files: GameData, s: GameState, stops: string[], cabinId: string): TourPlan {
  const rules = tourRules(files, s);
  const { tours } = rules;
  const open = tourPlaces(rules, s);
  const places = stops.map(id => open.find(w => w.id === id)).filter((w): w is World => !!w);
  const best = new Map<string, Sight>();
  for (const w of places) {
    const spirit = tradeSpirit(rules, s, w.id);
    for (const x of wondersAt(rules, s, w.id)) {
      const now = cents(x.points * spirit * (1 - (s.tours.old[x.id] ?? 0) / 100));
      if (now > (best.get(x.id)?.now ?? -1)) best.set(x.id, { ...x, place: w.id, now });
    }
  }
  const sights = [...best.values()].sort((a, b) => b.now - a.now || b.points - a.points);
  const starsFor = (points: number) => between(0, tenth(points / tours.starPoints), 5);
  const stars = starsFor(sights.reduce((n, x) => n + x.now, 0));
  const fresh = starsFor(sights.reduce((n, x) => n + x.points, 0));
  const farthest = Math.max(0, ...places.map(w => worldOf(rules, bodyOf(w)).travelMonths));
  const months = farthest + places.length * tours.stopMonths + tours.homeMonths;
  const cabin = cabinOf(rules, cabinId);
  // Every liner leaves from Earth.
  const full = places.length === 0 || grounded(s) ? 0 : between(0, (stars - cabin.from) / (cabin.full - cabin.from), 1);
  const guests = Math.round(cabin.guests * tours.guestsTimes * full);
  const ticket = Math.round(((cabin.ticket * stars) / 5) * tours.payTimes * 1000) / 1000;
  const tickets = cents((guests * ticket) / months);
  const rooms = places.reduce((n, w) => n + s.colonies[w.id].machines.filter(m => m.spot !== null && !m.repair && cargoOf(rules, m.cargo).hotel).length, 0);
  const hotels = cents(rooms * tours.hotelMillions * full * tours.payTimes);
  const runs = cents(tours.liner.runs * tours.runsTimes);
  return { sights, stars, fresh, months, full, guests, ticket, tickets, hotels, runs, net: cents(tickets + hotels - runs) };
}

/** The same game in a later month, as far as guests can tell: a crisis may be over by then. */
const thenGame = (s: GameState, month: number): GameState => ({ ...s, month, ...(s.crisis && s.crisis.ends !== null && month >= s.crisis.ends ? { crisis: null } : {}) });

/** What all liners bring in each of the coming months if their tours stay the same. The first one is this month. */
export function* toursAhead(files: GameData, s: GameState): Generator<number> {
  let old = s.tours.old;
  for (let month = s.month; ; month++) {
    if (!s.tours.liners.some(l => l.ready <= month)) {
      yield 0;
      continue;
    }
    const then = thenGame({ ...s, tours: { ...s.tours, old } }, month);
    const plans = flyingLiners(then).map(l => tourPlan(files, then, l.stops, l.cabin));
    yield cents(plans.reduce((n, p) => n + p.net, 0));
    old = olderWonders(tourRules(files, then), old, plans);
  }
}

/** How old every wonder is after a month with these tours. */
function olderWonders(rules: GameData, before: Record<string, number>, plans: TourPlan[]): Record<string, number> {
  const { eachMonth, backEachMonth, most } = rules.tours.old;
  const shown: Record<string, number> = {};
  for (const p of plans) if (p.guests > 0) for (const x of p.sights) shown[x.id] = (shown[x.id] ?? 0) + 1;
  const old: Record<string, number> = {};
  for (const id of new Set([...Object.keys(before), ...Object.keys(shown)])) {
    const now = between(0, (before[id] ?? 0) + (shown[id] ? eachMonth * shown[id] : -backEachMonth), most);
    if (now > 0) old[id] = tenth(now);
  }
  return old;
}

/** What all liners bring in a month, less what they cost. */
export const tourMoney = (files: GameData, s: GameState): number => cents(s.tours.liners.filter(l => l.ready <= s.month).reduce((n, l) => n + tourPlan(files, s, l.stops, l.cabin).net, 0));

/** How many liners fly now. */
export const flyingLiners = (s: GameState): Liner[] => s.tours.liners.filter(l => l.ready <= s.month);

// ---------- what the player decides ----------

export function linerPrice(rules: GameData, s: GameState, yard?: string): number {
  const { millions, nextTimes, yardSaves } = rules.tours.liner;
  let price = millions;
  for (let i = 0; i < s.tours.liners.length; i++) price *= nextTimes;
  return Math.round(price) - (yard ? yardSaves : 0);
}

function whyNotStops(files: GameData, s: GameState, a: { stops: string[]; cabin: string }): string | null {
  const { mostStops, cabins } = files.tours;
  if (!Array.isArray(a.stops) || a.stops.length === 0) return 'Choose at least one stop.';
  if (a.stops.length > mostStops) return `A tour has at most ${mostStops} stops.`;
  if (new Set(a.stops).size < a.stops.length) return 'Every stop can be there only once.';
  const places = tourPlaces(files, s).map(w => w.id);
  for (const id of a.stops) if (!places.includes(id)) return files.worlds.some(w => w.id === id) ? `Nobody lives ${onOrIn(worldOf(files, id))}.` : 'There is no such place.';
  return cabins.some(c => c.id === a.cabin) ? null : 'There are no such cabins.';
}
const named = (name: unknown): string => (typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, 18) : '');

export function whyNotLiner(files: GameData, s: GameState, a: { name: string; stops: string[]; cabin: string; yard?: string }): string | null {
  if (!toursOpen(files, s)) return 'Guests come once Mars can live without Earth.';
  const rules = tourRules(files, s);
  if (named(a.name).length < 2) return 'The liner needs a name.';
  const problem = whyNotStops(files, s, a);
  if (problem) return problem;
  if (s.tours.liners.length >= rules.tours.most) return `You can have ${rules.tours.most} liners.`;
  if (a.yard !== undefined) {
    const yard = yardForRoute(files, s);
    if (!yard || yard.world !== a.yard) return 'No yard there can build a liner.';
    if (yard.short) return yard.short;
  } else if (grounded(s)) return 'Nobody may launch from Earth, so a liner has to come from a yard on another world.';
  const price = linerPrice(rules, s, a.yard);
  return s.cash < price ? `It costs $${price}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}

export function orderLiner(files: GameData, s: GameState, a: { name: string; stops: string[]; cabin: string; yard?: string }): void {
  const rules = tourRules(files, s);
  spend(s, 'Passenger liners', linerPrice(rules, s, a.yard), 'investment');
  if (a.yard) takeMaterials(s.colonies[a.yard], yardForRoute(files, s)!.uses);
  const liner: Liner = { id: s.tours.nextId, name: named(a.name), ready: s.month + rules.tours.liner.months, stops: a.stops.slice(), cabin: a.cabin };
  s.tours = { ...s.tours, nextId: s.tours.nextId + 1, liners: [...s.tours.liners, liner] };
}

const sameStops = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x));
/** New posters, new maps, and a new guide. Only other cabins cost nothing. */
export function changeCosts(rules: GameData, s: GameState, id: number, stops: string[]): number {
  const liner = s.tours.liners.find(l => l.id === id);
  return !liner || liner.ready > s.month || sameStops(liner.stops, stops) ? 0 : rules.tours.changeMillions;
}

export function whyNotTour(files: GameData, s: GameState, a: { liner: number; stops: string[]; cabin: string }): string | null {
  const liner = s.tours.liners.find(l => l.id === a.liner);
  if (!liner) return 'There is no such liner.';
  const problem = whyNotStops(files, s, a);
  if (problem) return problem;
  const price = changeCosts(tourRules(files, s), s, a.liner, a.stops);
  return s.cash < price ? `It costs $${price}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}
export function setTour(files: GameData, s: GameState, a: { liner: number; stops: string[]; cabin: string }): void {
  moveMoney(s, 'New tours', -changeCosts(tourRules(files, s), s, a.liner, a.stops), 'cost');
  s.tours = { ...s.tours, liners: s.tours.liners.map(l => (l.id === a.liner ? { ...l, stops: a.stops.slice(), cabin: a.cabin } : l)) };
}

export const whyNotSellLiner = (s: GameState, id: number): string | null => {
  const liner = s.tours.liners.find(l => l.id === id);
  return !liner ? 'There is no such liner.' : liner.ready > s.month ? 'It is still being built.' : null;
};
export function sellLiner(files: GameData, s: GameState, id: number): void {
  moveMoney(s, 'Passenger liners', files.tours.liner.sellsFor, 'income');
  s.tours = { ...s.tours, liners: s.tours.liners.filter(l => l.id !== id) };
}

// ---------- month by month ----------

/** At the end of a month guests have paid, towns have an opinion about them, and the wonders are a little older. */
export function toursMonth(files: GameData, s: GameState): void {
  for (const c of Object.values(s.colonies)) if (c.talk.length > 0) c.talk = [];
  if (s.silence) return;
  const flying = flyingLiners(s);
  if (flying.length === 0 && Object.keys(s.tours.old).length === 0) return;
  const rules = tourRules(files, s);
  let guests = 0;
  // All plans first, so that the second liner does not see what the first one did this month.
  const trips = flying.map(l => ({ liner: l, plan: tourPlan(files, s, l.stops, l.cabin) }));
  for (const { liner, plan } of trips) {
    moveMoney(s, 'Guests on your liners', cents(plan.tickets + plan.hotels), 'income');
    moveMoney(s, 'Running the liners', -plan.runs, 'cost');
    if (plan.guests === 0) continue;
    guests += plan.guests / plan.months;
    const { mood, words } = cabinOf(rules, liner.cabin);
    for (const id of mood === 0 ? [] : liner.stops) {
      const c = s.colonies[id];
      if (c && c.people > 0 && !c.talk.some(t => t.words === words)) c.talk = [...c.talk, { words, points: mood }];
    }
  }
  s.tours = { ...s.tours, old: olderWonders(rules, s.tours.old, trips.map(t => t.plan)), guests: cents(s.tours.guests + guests) };
}

/** In the morning a new liner leaves for the first time. */
export function newLiners(files: GameData, s: GameState): void {
  for (const l of s.tours.liners) {
    if (l.ready !== s.month) continue;
    const { guests } = tourPlan(files, s, l.stops, l.cabin);
    const names = l.stops.map(id => townName(worldOf(files, id)));
    tell(s, 'good', `${l.name} leaves for the first time`, `${guests > 0 ? `${guests} guests are on board` : 'There is nobody on board yet'}, and everybody waves. ${names.length === 1 ? `It goes to ${names[0]}.` : `It goes to ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`}`, false);
  }
}
