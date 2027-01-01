// Several towns on one world. For the rules, a town that the player founds is a world of its own: a copy of
// the world it stands on, with its own map, its own name and its own main job. So whatever works for the
// first town works for every other one too. This file makes those copies, and says how towns begin and help each other.
import { monthName } from './calendar';
import { newColony, addToStore, planMonth } from './colony';
import { joinedTo, met, placesOn } from './conditions';
import { cargoOf, midSentence, worldOf } from './data';
import { landformOf, peopleOut, stepsBetween, townSpot, landMap } from './exploring';
import { bedsFor, loadPrice, peopleIn } from './flights';
import { crates, settle } from './map';
import { cents, spend } from './money';
import { tell } from './news';
import { forget, rulesFor, withEffects } from './rules';
import type { Effect, GameData, GameState, Good, Load, NewTowns, Tech, TownJob, World } from './types';

const plain = new WeakMap<GameData, GameData>();
const made = new WeakMap<GameData, Map<string, GameData>>();
const rules = new WeakSet<GameData>();

/** Remembers that these are the rules of one moment. They have their towns already. */
export const keepAsRules = (data: GameData) => void rules.add(data);

/** The data files without the towns of any game. */
export const withoutTowns = (data: GameData): GameData => plain.get(data) ?? data;

/** The few ideas that change the data files themselves, so that every rule and every screen knows at once. */
const deep = new WeakMap<GameData, Tech[]>();
function deepIdeas(files: GameData, s: GameState): Tech[] {
  let list = deep.get(files);
  if (!list) deep.set(files, (list = files.technology.filter(t => t.everywhere)));
  return list.filter(t => s.tech.done.includes(t.id));
}
/** Windows and journeys always take whole months. */
const whole = (n: number) => Math.max(1, Math.round(n));
function withIdeas(files: GameData, ideas: Tech[]): GameData {
  if (ideas.length === 0) return files;
  const now = withEffects(files, ideas.flatMap(t => t.everywhere!));
  const notes: Record<string, string> = Object.assign({}, ...ideas.map(t => t.notes ?? {}));
  const said = <T extends { id: string; note: string }>(x: T): T => (notes[x.id] ? { ...x, note: notes[x.id] } : x);
  return {
    ...now,
    cargo: now.cargo.map(said),
    worlds: now.worlds.map(w => ({ ...said(w), travelMonths: whole(w.travelMonths), windows: { ...w.windows, everyMonths: whole(w.windows.everyMonths) } })),
  };
}

const styleNow = (s: GameState, id: string) => s.mayors[id]?.style ?? '';
const jobNow = (s: GameState, id: string) => (s.townJobs[id] && s.townJobs[id].from <= s.month ? s.townJobs[id].job : '');

/** The data files together with the towns of this game. Asking twice gives the same copy, so nothing is worked out again. */
export function withTowns(data: GameData, s: GameState): GameData {
  if (rules.has(data)) return data;
  const files = withoutTowns(data);
  const opened = files.worlds.filter(w => w.opens && met(s, w.opens)).map(w => w.id);
  const ideas = deepIdeas(files, s);
  if (!s.silence && opened.length === 0 && ideas.length === 0 && s.towns.length === 0 && Object.keys(s.townJobs).length === 0 && Object.keys(s.mayors).length === 0) return files;
  // A world whose supply ship may shop on another one, as long as a trade route leads there.
  const joined = files.worlds.filter(w => w.supplyLine?.routePartner && joinedTo(s, w.id, w.supplyLine.routePartner.world)).map(w => w.id);
  const key = JSON.stringify([!!s.silence, opened, joined, ideas.map(t => t.id), s.towns.map(t => [t.id, t.name, t.form]), [...files.worlds, ...s.towns].map(w => [jobNow(s, w.id), styleNow(s, w.id)])]);
  let sets = made.get(files);
  if (!sets) made.set(files, (sets = new Map()));
  let all = sets.get(key);
  if (!all) {
    // The main job of a town and the character of its mayor change the rules of that town only.
    const own = (id: string): { effects: Effect[]; feels: { words: string; points: number }[]; ware?: string } => {
      const job = files.townJobs.find(j => j.id === jobNow(s, id));
      const mayor = files.mayors.styles.find(m => m.id === styleNow(s, id));
      const salary: Effect[] = mayor ? [{ change: 'world.upkeepMillions.fixed', plus: files.mayors.salaryMillions }] : [];
      return { effects: [...(job?.effects ?? []), ...(mayor?.effects ?? []), ...salary], feels: [job?.mood, mayor?.mood].filter(x => !!x), ...(job?.ware ? { ware: job.ware } : {}) };
    };
    const now = withIdeas(files, ideas);
    // While Earth is silent no supply ships fly. The player's own freighters take their place.
    const worlds: World[] = now.worlds.map(w => ({ ...w, ...(s.silence ? { supplyLine: undefined } : {}), ...(opened.includes(w.id) ? { open: true } : {}), ...(joined.includes(w.id) && !s.silence ? { supplyLine: { ...w.supplyLine!, partner: w.supplyLine!.routePartner! } } : {}), ...(own(w.id).ware ? { ware: own(w.id).ware } : {}), localEffects: [...w.localEffects, ...own(w.id).effects], feels: [...(w.feels ?? []), ...own(w.id).feels], ...(w.towns && s.towns.some(t => t.of === w.id) ? { town: w.towns.first } : {}) }));
    for (const t of s.towns) {
      const { towns: _, road: __, firstShip: ___, ...parent } = worldOf(now, t.of);
      const ground = landformOf(files, t.form).town!;
      const { effects, feels, ware } = own(t.id);
      worlds.push({ ...parent, ...(ware ? { ware } : {}), id: t.id, of: t.of, name: t.name, note: ground.words, map: ground.map, vein: ground.vein, ship: { ...parent.ship, firstShipAlwaysLands: false }, independence: null, localEffects: [...parent.localEffects, ...effects], feels: [...feels, ground.mood].filter(x => !!x) });
    }
    all = { ...now, worlds };
    plain.set(all, files);
    sets.set(key, all);
    forget(sets, 16);
  }
  return all;
}

export const townJobOf = (data: GameData, s: GameState, worldId: string): (TownJob & { from: number }) | null => {
  const now = s.townJobs[worldId];
  const job = now && data.townJobs.find(j => j.id === now.job);
  return job ? { ...job, from: now.from } : null;
};

/** The world whose rules for new towns count here, if it is time for new towns. */
function rulesForNew(data: GameData, s: GameState, worldId: string): NewTowns | null {
  return s.passed.some(p => p.world === worldId) ? worldOf(data, worldId).towns ?? null : null;
}
export const canHaveTowns = (data: GameData, s: GameState, worldId: string) => !!rulesForNew(data, s, worldId);

/** What the first people of a new town cost, with everything they take along. */
export function priceOfTown(data: GameData, worldId: string): number {
  const { millions, load } = worldOf(data, worldId).towns!;
  return cents(millions + loadPrice(data, load));
}

/** Why no town can begin on this square of the land around the first town, or null. */
export function whyNotHere(data: GameData, s: GameState, worldId: string, spot: number): string | null {
  const towns = rulesForNew(data, s, worldId);
  const { land } = s.colonies[worldId] ?? {};
  if (!towns) return `New towns can begin once ${worldOf(data, worldId).name} has passed the final test.`;
  if (!land?.[spot]) return 'There is no such place.';
  if (!land[spot].seen) return 'A rover has to look at this place first.';
  const others = [townSpot(landMap(data, worldId)), ...s.towns.filter(t => t.of === worldId).map(t => t.spot)];
  if (others.includes(spot)) return 'There is a town here already.';
  if (others.some(o => stepsBetween(data, worldId, o, spot) < towns.apart)) return 'It is too close to another town.';
  return null;
}

export function whyNotFound(data: GameData, s: GameState, a: { world: string; spot: number; name: string; job: string | null }): string | null {
  if (!s.colonies[a.world]) return 'There is no such place.';
  const problem = whyNotHere(data, s, a.world, a.spot);
  if (problem) return problem;
  const { most, people, stay } = worldOf(data, a.world).towns!;
  if (s.hold) return 'Nobody leaves town during the final test.';
  if (s.towns.filter(t => t.of === a.world).length + 1 >= most) return `${worldOf(data, a.world).name} has room for ${most} towns.`;
  const name = tidyName(a.name);
  if (name.length < 2) return 'The town needs a name.';
  if (data.worlds.some(w => w.name.toLowerCase() === name.toLowerCase() || w.town?.toLowerCase() === name.toLowerCase())) return 'That name is taken.';
  if (a.job !== null && !data.townJobs.some(j => j.id === a.job)) return 'There is no such job for a town.';
  const c = s.colonies[a.world];
  if (c.people - peopleOut(rulesFor(data, s, a.world), c) < people + stay) return `${people} people would go, and ${stay} must stay. ${c.people} live there now.`;
  const price = priceOfTown(data, a.world);
  if (s.cash < price) return `It costs $${Math.round(price)}M, and you have $${Math.floor(Math.max(0, s.cash))}M.`;
  return null;
}
const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, 18);

export function found(files: GameData, s: GameState, a: { world: string; spot: number; name: string; job: string | null }): void {
  const { people, months, load } = worldOf(files, a.world).towns!;
  const from = s.colonies[a.world];
  spend(s, 'New towns', priceOfTown(files, a.world), 'investment');
  const name = tidyName(a.name);
  const id = `${a.world}-${s.towns.filter(t => t.of === a.world).length + 2}`;
  s.towns = [...s.towns, { id, of: a.world, name, spot: a.spot, form: from.land[a.spot].form, founded: s.month }];
  if (a.job) s.townJobs = { ...s.townJobs, [id]: { job: a.job, from: s.month } };
  const data = withTowns(files, s);
  s.colonies[id] = newColony(data, worldOf(data, id), s.luck);
  from.people -= people;
  const settler = data.cargo.find(c => c.type === 'people')!.id;
  sendConvoy(data, s, id, { ...load, [settler]: people }, months);
  tell(s, 'good', `${name} begins`, `${people} people have left in lorries, with everything a new town needs. They arrive in ${monthName(data, s.month + months)}.`, false);
}

function sendConvoy(data: GameData, s: GameState, to: string, load: Load, months: number): void {
  const c = s.colonies[to];
  c.flightsSent += 1;
  s.flights.push({ id: `${to}/road${c.flightsSent}`, world: to, launched: s.month, lands: s.month + months, road: true, ships: [{ name: 'The convoy', paint: 0, build: {}, crew: [], load, risk: 0 }] });
}

export function whyNotTownJob(data: GameData, s: GameState, worldId: string, job: string): string | null {
  const world = data.worlds.find(w => w.id === worldId);
  if (!world || !s.colonies[worldId]) return 'There is no such place.';
  if (!canHaveTowns(data, s, world.of ?? world.id)) return 'Towns get a main job after the final test.';
  if (!data.townJobs.some(j => j.id === job)) return 'There is no such job for a town.';
  return s.townJobs[worldId]?.job === job ? 'That is its main job already.' : null;
}

export function setTownJob(data: GameData, s: GameState, worldId: string, job: string): void {
  s.townJobs = { ...s.townJobs, [worldId]: { job, from: s.month + data.settings.towns.newJobMonths } };
}

/** Lorries can take people and buildings that still stand in their crates. Everything else is shared without asking. */
export function whyNotConvoy(files: GameData, s: GameState, fromId: string, toId: string, load: Load): string | null {
  const [from, to] = [fromId, toId].map(id => files.worlds.find(w => w.id === id));
  if (!from || !to || from === to) return 'Choose another town.';
  if ((from.of ?? from.id) !== (to.of ?? to.id)) return 'Lorries cannot drive to another world.';
  if (s.hold) return 'Nobody leaves town during the final test.';
  const data = rulesFor(files, s, toId);
  const c = s.colonies[fromId];
  const items = Object.entries(load).filter(([, n]) => n !== 0);
  if (items.length === 0) return 'The lorries are empty.';
  for (const [id, n] of items) {
    if (n < 0 || !Number.isInteger(n)) return 'That is not a number of things.';
    const item = data.cargo.find(x => x.id === id);
    if (!item || item.type === 'supplies') return 'Food, air and spare parts are shared without asking.';
    if (item.type === 'people') continue;
    if (crates(c).filter(m => m.cargo === id).length < n) return `There are not so many ${midSentence(data, item.plural)} in crates.`;
    if (item.wearsOutAfterMonths) return `${item.plural} wear out, and do not survive a second journey.`;
    const has = s.colonies[toId].machines.filter(m => m.cargo === id).length;
    if (item.atMost !== undefined && has + n > item.atMost) return `${item.name}: ${item.atMost === 1 ? 'one is enough' : `a town can have ${item.atMost}`}.`;
  }
  const people = peopleIn(data, load);
  const { stay, convoyMillions } = data.settings.towns;
  if (people > 0 && c.people - peopleOut(rulesFor(files, s, fromId), c) - people < stay) return `At least ${stay} people must stay.`;
  const after = bedsFor(data, s, worldOf(data, toId), [{ load }]);
  if (people > 0 && after.people > after.beds) return `${to.name} would have ${after.people} people and ${after.beds} beds.`;
  return s.cash < convoyMillions && !s.silence ? `The lorries cost $${convoyMillions}M.` : null;
}

export function convoy(files: GameData, s: GameState, fromId: string, toId: string, load: Load): void {
  const data = rulesFor(files, s, fromId);
  const { convoyMillions, convoyMonths } = data.settings.towns;
  const c = s.colonies[fromId];
  const real = Object.fromEntries(Object.entries(load).filter(([, n]) => n > 0));
  for (const [id, n] of Object.entries(real)) {
    if (cargoOf(data, id).type === 'people') c.people -= n;
    else {
      const gone = crates(c).filter(m => m.cargo === id).slice(0, n);
      c.machines = c.machines.filter(m => !gone.includes(m));
    }
  }
  settle(data, worldOf(data, fromId), c);
  spend(s, 'Lorries between towns', convoyMillions, 'cost');
  sendConvoy(files, s, toId, real, convoyMonths);
}

/**
 * Towns on the same world help each other every month. Whoever has more than enough of something in
 * store gives some of it to those who have too little. Nobody has to ask, and it costs nothing.
 */
export function shareGoods(files: GameData, s: GameState): void {
  const { askBelowMonths, askBelowShare, mostTimes } = files.settings.towns;
  for (const body of files.worlds) {
    if (body.of || !s.towns.some(t => t.of === body.id)) continue;
    const ids = placesOn(s, body.id);
    for (const id of ids) s.colonies[id].shared = {};
    const towns = ids.filter(id => s.colonies[id].people > 0).map(id => {
      const data = rulesFor(files, s, id);
      const c = s.colonies[id];
      return { id, c, world: worldOf(data, id), data, plan: planMonth(data, c, s.month) };
    });
    if (towns.length < 2) continue;
    for (const good of files.goods) {
      if (!body.stores[good.id]) continue;
      const list = towns.map(t => {
        const use = t.plan.flows[good.id].need;
        const { earth, local } = t.c.stores[good.id];
        const have = earth + local;
        const full = t.world.stores[good.id] ?? 0;
        const plus = good.packPlus ?? 0;
        // A store may be too small for so many months, so a share of it is enough too.
        const least = Math.min(use * askBelowMonths + plus, full * askBelowShare);
        const most = keepsAtLeast(files, good, use, full);
        return { t, have, earth, lacks: Math.min(Math.max(0, least - have), use * mostTimes + plus), spare: Math.max(0, have - most) };
      });
      const lacking = list.reduce((n, x) => n + x.lacks, 0);
      const spare = list.reduce((n, x) => n + x.spare, 0);
      const moves = Math.min(lacking, spare);
      if (moves < 0.05) continue;
      // Everybody gives the same share of what they can spare, and what came from Earth stays marked as such.
      let fromEarth = 0;
      for (const x of list) {
        const gives = (moves * x.spare) / spare;
        if (gives <= 0) continue;
        const earth = (gives * x.earth) / x.have;
        const store = x.t.c.stores[good.id];
        store.earth = tidy(Math.max(0, store.earth - earth));
        store.local = tidy(Math.max(0, store.local - (gives - earth)));
        fromEarth += earth;
        x.t.c.shared[good.id] = -tidy(gives);
      }
      for (const x of list) {
        const gets = (moves * x.lacks) / lacking;
        if (gets <= 0) continue;
        const store = x.t.c.stores[good.id];
        const room = x.t.world.stores[good.id] ?? 0;
        addToStore(store, room, 'earth', (gets * fromEarth) / moves);
        addToStore(store, room, 'local', (gets * (moves - fromEarth)) / moves);
        x.t.c.shared[good.id] = tidy((x.t.c.shared[good.id] ?? 0) + gets);
      }
    }
  }
}
const tidy = (x: number) => Math.round(x * 1000) / 1000;

/** A town only gives what it has above this. */
function keepsAtLeast(files: GameData, good: Good, use: number, full: number): number {
  const { giveAboveMonths, giveAboveShare } = files.settings.towns;
  return Math.min(use * giveAboveMonths + (good.packPlus ?? 0), full * giveAboveShare);
}

/** Whether another town on the same world has more than enough of something and would send it here. */
export function sistersCanHelp(files: GameData, s: GameState, worldId: string, goodId: string): boolean {
  const world = worldOf(files, worldId);
  const good = files.goods.find(g => g.id === goodId)!;
  return placesOn(s, world.of ?? world.id).some(id => {
    const c = s.colonies[id];
    if (id === worldId || c.people === 0) return false;
    const data = rulesFor(files, s, id);
    const full = worldOf(data, id).stores[goodId] ?? 0;
    const { earth, local } = c.stores[goodId];
    return full > 0 && earth + local > keepsAtLeast(files, good, planMonth(data, c, s.month).flows[goodId].need, full);
  });
}

/** Every town on a world, the first one included, whether anybody lives there or not. */
export const townsOn = (data: GameData, s: GameState, worldId: string): World[] => placesOn(s, worldId).map(id => worldOf(data, id));
