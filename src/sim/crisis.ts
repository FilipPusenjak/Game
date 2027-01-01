// Great crises: how ready the company is, what one would do today, and what it changes while it lasts.
// Everything about them is in crises.json. What happens every month is in crises.ts.
import { nextWindow, shortMonth } from './calendar';
import { planMonth } from './colony';
import { met, placesOn, stillNeeds } from './conditions';
import { cargoOf, goesTo, goodOf, isOpen, townName, worldOf } from './data';
import { standing } from './map';
import { spend } from './money';
import { rulesFor } from './rules';
import { working } from './satellites';
import type { Crisis, CrisisNow, Effect, GameData, GameState, Harm, Have, Measure, World } from './types';

export const crisisOf = (data: GameData, id: string): Crisis => {
  const kind = data.crises.list.find(c => c.id === id);
  if (!kind) throw new Error(`There is no crisis called "${id}".`);
  return kind;
};
/** The crisis that everybody waits for. */
export const crisisAhead = (s: GameState): CrisisNow | null => (s.crisis && s.crisis.ends === null ? s.crisis : null);
/** The crisis that is here now. */
export const crisisHere = (s: GameState): CrisisNow | null => (s.crisis && s.crisis.ends !== null && s.month < s.crisis.ends ? s.crisis : null);

/** All towns where people live. */
const lived = (data: GameData, s: GameState): World[] => data.worlds.filter(w => (s.colonies[w.id]?.people ?? 0) > 0);

export interface Progress {
  /** from 0 to 1 */
  share: number;
  now: number;
  of: number;
  /** "2 of 3 towns" */
  unit: string;
}
const share = (now: number, of: number, unit: string): Progress => ({ share: of > 0 ? Math.min(1, now / of) : 0, now, of, unit });

/** How much of something that counts by itself is there. */
export function progress(data: GameData, s: GameState, have: Have): Progress {
  if ('building' in have) {
    const kind = cargoOf(data, have.building);
    const towns = lived(data, s).filter(w => goesTo(kind, w));
    return share(towns.filter(w => standing(s.colonies[w.id]).some(m => m.cargo === kind.id && !m.repair)).length, towns.length, towns.length === 1 ? 'town' : 'towns');
  }
  if ('good' in have) {
    const good = goodOf(data, have.good);
    const towns = lived(data, s);
    const enough = towns.filter(w => {
      const c = s.colonies[w.id];
      const { earth, local } = c.stores[good.id];
      return earth + local >= ('tonnes' in have ? have.tonnes : have.months * c.people * good.eachPersonNeeds);
    });
    return share(enough.length, towns.length, towns.length === 1 ? 'town' : 'towns');
  }
  if ('mood' in have) {
    const towns = lived(data, s);
    return share(towns.filter(w => s.colonies[w.id].mood >= have.mood).length, towns.length, towns.length === 1 ? 'town' : 'towns');
  }
  if ('material' in have) return share(Math.floor(placesOn(s, have.on).reduce((n, id) => n + (s.colonies[id]?.materials[have.material] ?? 0), 0)), have.tonnes, 't');
  if ('satellite' in have) return share(working(s).some(b => Object.values(b.build).includes(have.satellite)) ? 1 : 0, 1, '');
  if ('satellites' in have) return share(working(s).length, have.satellites, 'satellites');
  if ('contracts' in have) return share(s.contracts.length, have.contracts, 'contracts');
  if ('confidence' in have) return { ...share(s.investors.confidence, have.confidence, 'points'), share: s.investors.confidence >= have.confidence ? 1 : 0 };
  if ('tech' in have) return share(have.tech.some(t => s.tech.done.includes(t)) ? 1 : 0, 1, '');
  return share(met(s, have.met) ? 1 : 0, 1, '');
}

/** The points that a measure brings now. Something that is still being done brings none. */
export function pointsOf(data: GameData, s: GameState, m: Measure): number {
  if (m.have) return Math.round(m.points * progress(data, s, m.have).share);
  const mine = s.crisis?.done[m.id];
  return mine && mine.ready <= s.month ? m.points : 0;
}
/** What somebody adds who leads the preparations for long enough. */
export function couldLead(data: GameData, s: GameState, person: number): number {
  const p = s.crew.find(x => x.id === person);
  if (!s.crisis || !p || p.flying) return 0;
  return data.crises.leaderPoints[p.skills[crisisOf(data, s.crisis.id).leader] ?? 0] ?? 0;
}
/** What the leader adds now. It grows with the months. */
export function leaderPoints(data: GameData, s: GameState): number {
  const now = s.crisis?.leader;
  if (!now) return 0;
  const { leaderMonths } = data.crises;
  return Math.round((couldLead(data, s, now.person) * Math.min(leaderMonths, s.month - now.since)) / leaderMonths);
}
/** How ready the company is, from 0 to 100. On the day it comes, and after it, the number stays what it was. */
export function readiness(data: GameData, s: GameState): number {
  if (!s.crisis) return 0;
  if (s.crisis.ends !== null) return s.crisis.ready;
  return Math.min(100, crisisOf(data, s.crisis.id).measures.reduce((n, m) => n + pointsOf(data, s, m), 0) + leaderPoints(data, s));
}
export const hitAt = (force: number, ready: number): number => Math.round(force * (100 - ready)) / 10000;

/** Machines that can break, and buildings that can be lost. Homes always stand. */
export const canBreak = (data: GameData, s: GameState, world: string) => standing(s.colonies[world]).filter(m => !m.repair && !!cargoOf(data, m.cargo).partsEachMonth);
export const canGo = (data: GameData, s: GameState, world: string) => standing(s.colonies[world]).filter(m => !cargoOf(data, m.cargo).beds);

/** The people who die in one town. Somebody always lives. */
export const deadIn = (s: GameState, world: string, percent: number, hit: number): number => Math.min(Math.max(0, s.colonies[world].people - 1), Math.round((s.colonies[world].people * percent * hit) / 100));
export const partOf = (n: number, percent: number, hit: number): number => Math.min(n, Math.round((n * percent * hit) / 100));

/** What it does to the company as it is now, if it hits so hard. The same sums are used on the day when it comes. */
export function harmAt(data: GameData, s: GameState, kind: Crisis, hit: number): Harm {
  const { dead = 0, breaks = 0, loses = 0, satellites = 0, cash = 0, confidence = 0, effects = [] } = kind.blow;
  const sum = (f: (id: string) => number) => data.worlds.reduce((n, w) => n + (s.colonies[w.id] ? f(w.id) : 0), 0);
  return {
    dead: sum(id => deadIn(s, id, dead, hit)),
    breaks: sum(id => partOf(canBreak(data, s, id).length, breaks, hit)),
    loses: sum(id => partOf(canGo(data, s, id).length, loses, hit)),
    satellites: partOf(working(s).length, satellites, hit),
    cash: Math.round((Math.max(0, s.cash) * Math.min(90, cash * hit)) / 100),
    confidence: Math.round(confidence * hit),
    months: kind.grounds ? Math.round(kind.months * hit) : hit > 0 ? kind.months : 0,
    says: hit > 0 ? effects.filter(e => met(s, e.needs ?? [])).flatMap(e => {
      const n = Math.round(100 * Math.abs(('times' in e ? scaled(e.times!, hit) : 1) - 1));
      return n > 0 ? [e.says.replace('{n}', String(n))] : [];
    }) : [],
  };
}
/** The whole harm in a few words, the worst first. */
export function harmWords(harm: Harm, grounds: boolean): string[] {
  const n = (x: number, one: string, many: string) => (x > 0 ? [`${x} ${x === 1 ? one : many}`] : []);
  return [
    ...(grounds && harm.months > 0 ? [`no launches from Earth for ${harm.months} ${harm.months === 1 ? 'month' : 'months'}`] : []),
    ...(harm.dead > 0 ? [`${harm.dead} dead`] : []),
    ...n(harm.loses, 'building lost', 'buildings lost'),
    ...n(harm.breaks, 'machine broken', 'machines broken'),
    ...n(harm.satellites, 'satellite burned', 'satellites burned'),
    ...(harm.cash > 0 ? [`$${harm.cash}M lost`] : []),
    ...harm.says,
    ...(harm.confidence > 0 ? [`${harm.confidence} points of confidence lost`] : []),
  ];
}

const scaled = (times: number, hit: number) => Math.max(0.05, Math.round((1 + (times - 1) * hit) * 1000) / 1000);

/** What a crisis changes in the rules while it lasts: less if the company was ready. */
export function crisisEffects(data: GameData, s: GameState): Effect[] {
  const here = crisisHere(s);
  if (!here) return [];
  const list: Effect[] = (crisisOf(data, here.id).blow.effects ?? []).filter(e => met(s, e.needs ?? [])).map(({ change, times, plus }) => ({ change, ...(times !== undefined ? { times: scaled(times, here.hit) } : {}), ...(plus !== undefined ? { plus: plus * here.hit } : {}) }));
  return here.grounds ? [...list, { change: 'settings.pads.open', to: 0 }] : list;
}
export const crisisKey = (s: GameState): string => {
  const here = crisisHere(s);
  return here ? `${here.id}${here.hit}` : '';
};

/** Food and air for so many months, for every crew that lives from supply ships. A good that another world sends is not needed. */
function* stocks(data: GameData, s: GameState, months: number): Generator<{ world: World; good: string; tonnes: number; price: number }> {
  for (const w of lived(data, s)) {
    const { supplyLine: line } = w;
    if (!line) continue;
    const { people, stores } = s.colonies[w.id];
    for (const g of data.goods) {
      const price = line.priceMillions[g.id];
      if (price === undefined || line.partner?.priceMillions[g.id] !== undefined) continue;
      const kept = Math.max(people * g.eachPersonNeeds * months, 2 * (line.keeps[g.id] ?? 0));
      yield { world: w, good: g.id, tonnes: Math.max(0, kept - stores[g.id].earth - stores[g.id].local), price };
    }
  }
}
export function fillStores(data: GameData, s: GameState, months: number): void {
  for (const { world, good, tonnes } of [...stocks(data, s, months)]) s.colonies[world.id].stores[good].earth += tonnes;
}

/** What a measure costs now. A stronger crisis is dearer to prepare for. */
export function priceOf(data: GameData, s: GameState, m: Measure): number {
  const towns = lived(data, s);
  const people = towns.reduce((n, w) => n + s.colonies[w.id].people, 0);
  const plain = (m.millions ?? 0) + (m.perPerson ?? 0) * people + (m.perTown ?? 0) * towns.length;
  const goods = m.fills ? [...stocks(data, s, m.fills)].reduce((n, x) => n + x.tonnes * x.price, 0) * 1.3 : 0;
  const { start, times } = data.crises.force;
  return Math.round((plain * Math.max(1, (s.crisis?.force ?? 0) / (start * times))) + goods);
}
/** What the screen shows: measures that make sense for this company. */
export const measuresNow = (data: GameData, s: GameState): Measure[] => (s.crisis ? crisisOf(data, s.crisis.id).measures.filter(m => met(s, m.shows ?? [])) : []);

export function whyNotPrepare(data: GameData, s: GameState, id: string): string | null {
  const now = crisisAhead(s);
  if (!now) return s.crisis ? 'It is too late for that.' : 'There is nothing to prepare for.';
  const m = measuresNow(data, s).find(x => x.id === id);
  if (!m || m.have) return 'That cannot be begun.';
  if (now.done[m.id]) return 'That has been begun already.';
  const missing = stillNeeds(data, s, m.needs ?? []);
  if (missing) return `You need ${missing} first.`;
  const months = m.months ?? 0;
  if (s.month + months > now.strikes) return `Too late. It takes ${months} ${months === 1 ? 'month' : 'months'}.`;
  if (s.science.points < (m.science ?? 0)) return `You need ${m.science} science and have ${Math.floor(s.science.points)}.`;
  const price = priceOf(data, s, m);
  return s.cash < price ? `You need $${price}M and have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}
/** Pays for it. What it brings besides is carried out by the caller. */
export function prepare(data: GameData, s: GameState, id: string): Measure {
  const m = measuresNow(data, s).find(x => x.id === id)!;
  const price = priceOf(data, s, m);
  spend(s, 'Getting ready for a crisis', price, 'investment');
  s.science = { ...s.science, points: s.science.points - (m.science ?? 0) };
  s.crisis = { ...s.crisis!, done: { ...s.crisis!.done, [m.id]: { ready: s.month + (m.months ?? 0), paid: price } } };
  return m;
}

export function whyNotLead(data: GameData, s: GameState, person: number | null): string | null {
  if (!crisisAhead(s)) return 'There is nothing to prepare for.';
  if (person === null) return s.crisis!.leader ? null : 'Nobody leads it now.';
  const p = s.crew.find(x => x.id === person);
  if (!p) return 'There is nobody like that.';
  if (p.flying) return `${p.name} is away on a ship.`;
  return s.crisis!.leader?.person === person ? 'They are doing it already.' : null;
}
/** Somebody leaves their job to lead the preparations, and whoever did it before gets the old job back. */
export function lead(s: GameState, person: number | null): void {
  giveBack(s);
  if (person === null) return;
  const p = s.crew.find(x => x.id === person)!;
  s.crisis = { ...s.crisis!, leader: { person, job: p.job, since: s.month } };
  p.job = null;
}
export function giveBack(s: GameState): void {
  const old = s.crisis?.leader;
  if (!old) return;
  s.crisis = { ...s.crisis!, leader: null };
  const p = s.crew.find(x => x.id === old.person);
  if (!p || p.flying || p.job || !old.job || s.crew.some(x => x.job === old.job)) return;
  p.job = old.job;
  p.since = s.month;
}

/** Windows that open and close while nobody may launch from Earth. */
export function lostWindows(data: GameData, s: GameState, from: number, months: number): string[] {
  return data.worlds.filter(w => !w.of && w.windows.everyMonths > 1 && isOpen(w) && (w.independence || placesOn(s, w.id).some(id => s.colonies[id].people > 0))).flatMap(w => {
    const next = nextWindow(w, from);
    return next < from + months ? [`no ships from Earth in the ${w.name} window of ${shortMonth(data, next)}`] : [];
  });
}

/** A crew that lives from supply ships while none can come: the month in which it begins to go short, or null if it holds out. */
export function hungryMonths(data: GameData, s: GameState, world: World, months: number): number | null {
  const rules = rulesFor(data, s, world.id);
  const line = worldOf(rules, world.id).supplyLine;
  const c = s.colonies[world.id];
  if (!line || c.people === 0) return null;
  let least = months;
  const { flows } = planMonth(rules, c, s.month);
  for (const g of rules.goods) {
    if (g.whenShort.rule !== 'peopleDie' || line.priceMillions[g.id] === undefined || line.partner?.priceMillions[g.id] !== undefined) continue;
    const need = flows[g.id].need - flows[g.id].made;
    if (need > 0) least = Math.min(least, Math.floor((c.stores[g.id].earth + c.stores[g.id].local) / need));
  }
  return least < months ? least : null;
}
export function hungryWords(data: GameData, s: GameState, months: number): string[] {
  // Stores that have been paid for are full on the day it comes.
  if (crisisAhead(s) && crisisOf(data, s.crisis!.id).measures.some(m => (m.fills ?? 0) >= months && s.crisis!.done[m.id])) return [];
  return lived(data, s).flatMap(w => {
    const lasts = hungryMonths(data, s, w, months);
    return lasts === null ? [] : [`${townName(w)[0].toUpperCase()}${townName(w).slice(1)} has air and food for only ${lasts} ${lasts === 1 ? 'month' : 'months'}`];
  });
}
