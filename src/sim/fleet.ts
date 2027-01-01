// Freighters that carry food, air and spare parts between the worlds while Earth is silent.
// The player says how many fly to each world. What they carry, and from where, follows from who lacks most.
import { planMonth } from './colony';
import { monthName } from './calendar';
import { crates, bedsIn } from './map';
import { bedsPacked, cargoFor, loadTonnes, peopleIn } from './flights';
import { peopleToSpare, takePeople } from './freight';
import { bodyOf, cargoOf, midSentence, onOrIn, townName, worldOf } from './data';
import { spend } from './money';
import { takeMaterials } from './ports';
import { howMany } from './outposts';
import { rulesFor } from './rules';
import { tell } from './news';
import { sizeOf, yardForRoute } from './trade';
import type { Colony, Fleet, GameData, GameState, Good, Load, World } from './types';

const tidy = (x: number) => Math.round(x * 1000) / 1000;

export const freshFleet = (): Fleet => ({ ships: 0, at: {}, auto: true, keeps: '', ready: false });

/** Ships that usually fly for the trade routes. Goods from shops can wait. */
export const lineShips = (files: GameData, s: GameState): number => s.trade.routes.reduce((n, r) => n + (r.level > 0 ? sizeOf(files, r.ends, r.level).freighters ?? 0 : 0), 0);
/** All freighters, and those that are not away on a special trip. */
export const allFreighters = (files: GameData, s: GameState): number => s.fleet.ships + lineShips(files, s);
export const freightersHome = (files: GameData, s: GameState): number => Math.max(0, allFreighters(files, s) - s.flights.filter(f => f.freighter).length);

export const keepsOf = (files: GameData, s: GameState) => files.silence.fleet.keeps.find(k => k.id === s.fleet.keeps) ?? files.silence.fleet.keeps[0];

/** What one town has and needs of one good. */
interface Stock {
  id: string;
  body: string;
  c: Colony;
  good: Good;
  /** the share that its own workshops cannot make, and that has to be as good as from Earth */
  finest: number;
  room: number;
  need: number;
  /** what the stores lose every month */
  use: number;
  have: number;
  /** what broken buildings wait for, and a reserve for the next one */
  waits: number;
}

function stocksOf(files: GameData, s: GameState): Stock[] {
  const { unit } = files.silence.fleet;
  return files.worlds.flatMap(w => {
    const c = s.colonies[w.id];
    if (!c || c.people === 0) return [];
    const rules = rulesFor(files, s, w.id);
    const { flows } = planMonth(rules, c, s.month);
    return rules.goods.filter(g => unit[g.id] !== undefined).map(good => {
      const { need, made } = flows[good.id];
      const finest = Math.max(0, 1 - good.localAtMostPercent / 100);
      const repairs = good.whenShort.rule === 'machinesBreak' ? c.machines.reduce((n, m) => n + (m.repair?.tonnes ?? 0), 0) + (good.packPlus ?? 0) : 0;
      return { id: w.id, body: bodyOf(w), c, good, finest, room: worldOf(rules, w.id).stores[good.id] ?? 0, need, use: Math.max(0, need - Math.min(made, need * (1 - finest))), have: c.stores[good.id].earth + c.stores[good.id].local, waits: repairs };
    });
  });
}

/** For how many months it lasts. Spare parts can wait a little longer than food, and nobody can wait for air. */
const lasts = (x: Stock): number => (x.use > 0.01 ? x.have / x.use : Infinity);
const hurry = (x: Stock): number => lasts(x) + (x.good.whenShort.rule === 'peopleDie' ? (x.good.whenShort.graceMonths ?? 0) : 3);

/** How much more a town would like to have. */
function wants(x: Stock, months: number): number {
  const most = Math.min(x.room, x.use * months + x.waits);
  return Math.max(0, most - x.have);
}
/** How much a town could give away. */
const spares = (x: Stock, months: number): number => Math.max(0, x.have - x.need * months - x.waits);

export interface Move { from: string; to: string; good: string; amount: number }
export interface FleetStop {
  world: string;
  /** freighters that the player sends there, and those that had something to bring */
  ships: number;
  busy: number;
  brings: Record<string, number>;
  /** the good that runs out first there as things are, with these ships, and after how many months */
  short: string | null;
  lasts: number | null;
}
export interface FleetPlan {
  stops: FleetStop[];
  moves: Move[];
  /** tonnes of fuel that it takes, from each world */
  burns: Record<string, number>;
  /** ships that stay on the ground because all tanks are empty */
  dry: number;
  idle: number;
}

/** How many loads one freighter brings to each world in a month, as things are. */
export function loadsNow(files: GameData, s: GameState): Record<string, number> {
  const { loads, loadsTimes } = rulesFor(files, s).silence.fleet;
  return Object.fromEntries(Object.entries(loads).map(([id, n]) => [id, tidy(n * loadsTimes)]));
}
/** Worlds that a freighter can fly to now. */
export const fleetWorlds = (files: GameData, s: GameState): World[] => files.worlds.filter(w => !w.of && files.silence.fleet.loads[w.id] && files.worlds.some(x => bodyOf(x) === w.id && s.colonies[x.id].people > 0));

/** Where the harbour master sends the ships: one after the other to the world that needs it most. */
export function bestPlaces(files: GameData, s: GameState, stocks = stocksOf(files, s)): Record<string, number> {
  const { unit, fills } = files.silence.fleet;
  const loads = loadsNow(files, s);
  const at: Record<string, number> = {};
  const left = fleetWorlds(files, s).map(w => {
    const here = stocks.filter(x => x.body === w.id);
    const each = here.map(x => (x.use + wants(x, fills) / 4) / unit[x.good.id]);
    return { id: w.id, loads: each.reduce((a, b) => a + b, 0), hurry: Math.min(99, ...here.filter(x => x.use > 0.01).map(hurry)) };
  });
  for (let n = freightersHome(files, s); n > 0; n--) {
    const open = left.filter(x => x.loads > 0.05);
    if (open.length === 0) break;
    const to = open.reduce((a, b) => (Math.min(1, b.loads / loads[b.id]) / (2 + b.hurry) > Math.min(1, a.loads / loads[a.id]) / (2 + a.hurry) ? b : a));
    at[to.id] = (at[to.id] ?? 0) + 1;
    to.loads -= loads[to.id];
  }
  return at;
}

/** What the fleet would do this month. Nothing in the game changes. */
export function fleetPlan(files: GameData, s: GameState, auto = s.fleet.auto): FleetPlan {
  const { unit, fuel, fills } = files.silence.fleet;
  const loads = loadsNow(files, s);
  const stocks = stocksOf(files, s);
  const at = auto ? bestPlaces(files, s, stocks) : s.fleet.at;
  const keep = keepsOf(files, s).months;
  const tanks = fuel.from.map(id => ({ id, left: s.colonies[id]?.materials[fuel.of] ?? 0 }));
  const plan: FleetPlan = { stops: [], moves: [], burns: {}, dry: 0, idle: 0 };
  let free = freightersHome(files, s);
  const worlds = fleetWorlds(files, s).map(w => ({ id: w.id, here: stocks.filter(x => x.body === w.id) })).sort((a, b) => Math.min(...a.here.map(hurry)) - Math.min(...b.here.map(hurry)));
  for (const { id, here } of worlds) {
    const ships = Math.min(free, at[id] ?? 0);
    free -= ships;
    const stop: FleetStop = { world: id, ships, busy: 0, brings: {}, short: null, lasts: null };
    const fuelled = Math.min(ships, Math.floor(tanks.reduce((n, t) => n + t.left, 0) / fuel.each + 1e-6));
    plan.dry += ships - fuelled;
    let room = fuelled * loads[id];
    const nobody = new Set<Stock>();
    while (room > 0.01) {
      const open = here.filter(x => !nobody.has(x) && wants(x, fills) > 0.05);
      if (open.length === 0) break;
      const to = open.reduce((a, b) => (hurry(b) < hurry(a) ? b : a));
      // Whoever has the most to spare gives it, and never somebody who would run out sooner.
      const givers = stocks.filter(x => x.good.id === to.good.id && x.body !== id && spares(x, keep) > 0.05 && lasts(x) > lasts(to) + 2);
      if (givers.length === 0) {
        nobody.add(to);
        continue;
      }
      const from = givers.reduce((a, b) => (spares(b, keep) > spares(a, keep) ? b : a));
      const amount = tidy(Math.min(wants(to, fills), spares(from, keep), Math.min(room, 0.5) * unit[to.good.id]));
      if (amount <= 0) {
        nobody.add(to);
        continue;
      }
      from.have -= amount;
      to.have += amount;
      room -= amount / unit[to.good.id];
      stop.brings[to.good.id] = tidy((stop.brings[to.good.id] ?? 0) + amount);
      const same = plan.moves.find(m => m.from === from.id && m.to === to.id && m.good === to.good.id);
      if (same) same.amount = tidy(same.amount + amount);
      else plan.moves.push({ from: from.id, to: to.id, good: to.good.id, amount });
    }
    stop.busy = Math.min(fuelled, Math.ceil(fuelled - room / loads[id] - 0.02));
    let burns = stop.busy * fuel.each;
    for (const t of tanks) {
      const takes = Math.min(t.left, burns);
      if (takes <= 0) continue;
      t.left -= takes;
      burns -= takes;
      plan.burns[t.id] = tidy((plan.burns[t.id] ?? 0) + takes);
    }
    plan.idle += fuelled - stop.busy;
    for (const x of here) {
      const brought = plan.moves.filter(m => m.to === x.id && m.good === x.good.id).reduce((n, m) => n + m.amount, 0);
      const loses = x.use - brought;
      if (loses <= 0.05) continue;
      // A full store is no trouble as long as there is room on the ships: they fill it up again next month.
      if (room > 0.01 && wants(x, fills) <= x.use) continue;
      const months = Math.floor((x.have - brought) / loses);
      if (months < 60 && (stop.lasts === null || months < stop.lasts)) Object.assign(stop, { short: x.good.id, lasts: months });
    }
    plan.stops.push(stop);
  }
  plan.idle += free;
  return plan;
}

/** Worlds on which something runs out within three months, although ships fly there. */
export const runsOut = (plan: FleetPlan): FleetStop[] => plan.stops.filter(x => x.short !== null && x.lasts! <= 3);

/** Freighters begin to fly when Earth falls silent for the first time, and never stop again: whole worlds live on what they bring. */
export const fleetFlies = (s: GameState): boolean => !!s.silence || s.silences.length > 0;

/** At the end of a month: everything the fleet carries changes its store. */
export function fleetMonth(files: GameData, s: GameState): void {
  for (const c of Object.values(s.colonies)) if (c.shipped) c.shipped = undefined;
  if (!fleetFlies(s)) return;
  const plan = fleetPlan(files, s);
  if (s.fleet.auto) s.fleet = { ...s.fleet, at: Object.fromEntries(plan.stops.filter(x => x.ships > 0).map(x => [x.world, x.ships])) };
  const { fuel: tanks } = files.silence.fleet;
  for (const [id, tonnes] of Object.entries(plan.burns)) takeMaterials(s.colonies[id], { [tanks.of]: tonnes });
  for (const { from, to, good, amount } of plan.moves) {
    const gives = s.colonies[from];
    const gets = s.colonies[to];
    const own = (id: string) => rulesFor(files, s, id).goods.find(g => g.id === good)!.localAtMostPercent;
    // A town that can make the finest parts sends parts as good as those from Earth.
    const fine = own(from) >= 100;
    const wanted = Math.max(0, ((gets.stores[good].earth + gets.stores[good].local + amount) * (100 - own(to))) / 100 - gets.stores[good].earth);
    const plain = Math.min(gives.stores[good].local, fine ? amount : Math.max(0, amount - Math.min(wanted, gives.stores[good].earth)));
    const best = Math.min(gives.stores[good].earth, amount - plain);
    gives.stores[good].local = tidy(Math.max(0, gives.stores[good].local - plain));
    gives.stores[good].earth = tidy(Math.max(0, gives.stores[good].earth - best));
    const asBest = Math.min(amount, best + (fine ? Math.min(plain, wanted) : 0));
    gets.stores[good].earth = tidy(gets.stores[good].earth + asBest);
    gets.stores[good].local = tidy(gets.stores[good].local + plain + best - asBest);
    gives.shipped = { ...gives.shipped, [good]: tidy((gives.shipped?.[good] ?? 0) - amount) };
    gets.shipped = { ...gets.shipped, [good]: tidy((gets.shipped?.[good] ?? 0) + amount) };
  }
}

/** Some freighters never come back, or some come back after all. */
export function loseFreighters(files: GameData, s: GameState, n: number): void {
  // Below zero means that ships of the trade routes are missing until the silence is over.
  const ships = Math.max(-lineShips(files, s), s.fleet.ships + n);
  s.fleet = { ...s.fleet, ships };
  const at = { ...s.fleet.at };
  for (let over = Object.values(at).reduce((a, b) => a + b, 0) - freightersHome(files, s); over > 0; over--) {
    const most = Object.keys(at).reduce((a, b) => (at[b] > at[a] ? b : a));
    at[most] -= 1;
  }
  s.fleet.at = at;
}

// ---------- what the player decides ----------

export function whyNotFreighter(files: GameData, s: GameState, yard?: string): string | null {
  const { fleet } = files.silence;
  if (!silenceOpens(files, s)) return 'Nobody needs freighters yet.';
  if (allFreighters(files, s) >= fleet.most) return `${fleet.most} freighters are enough for everybody.`;
  if (yard !== undefined) {
    const at = yardForRoute(files, s);
    if (!at || at.world !== yard) return 'No yard there can build a freighter.';
    return at.short;
  }
  if (s.silence) return 'Earth does not answer, so nothing can be bought. A yard on another world can still build one.';
  return s.cash < fleet.millions ? `It costs $${fleet.millions}M and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}
export function buyFreighter(files: GameData, s: GameState, yard?: string): void {
  if (yard !== undefined) takeMaterials(s.colonies[yard], yardForRoute(files, s)!.uses);
  else spend(s, 'Freighters', files.silence.fleet.millions, 'investment');
  s.fleet = { ...s.fleet, ships: s.fleet.ships + 1 };
}
/** The fleet appears on the screens once a world has shown that it can live alone. */
export const silenceOpens = (files: GameData, s: GameState): boolean => files.silence.needs.every(n => !('passed' in n) || s.passed.some(p => p.world === n.passed));

export function whyNotFleet(files: GameData, s: GameState, a: { at: Record<string, number>; keeps: string }): string | null {
  if (!silenceOpens(files, s)) return 'Nobody needs freighters yet.';
  if (!files.silence.fleet.keeps.some(k => k.id === a.keeps)) return 'There is no such rule.';
  const worlds = fleetWorlds(files, s).map(w => w.id);
  if (Object.entries(a.at).some(([id, n]) => !Number.isInteger(n) || n < 0 || (n > 0 && !worlds.includes(id)))) return 'No freighter can fly there.';
  const sent = Object.values(a.at).reduce((x, y) => x + y, 0);
  const home = freightersHome(files, s);
  return sent > home ? `You have ${home} ${home === 1 ? 'freighter' : 'freighters'} for that, not ${sent}.` : null;
}
export function setFleet(s: GameState, a: { at: Record<string, number>; auto: boolean; keeps: string }): void {
  s.fleet = { ...s.fleet, at: Object.fromEntries(Object.entries(a.at).filter(([, n]) => n > 0)), auto: a.auto, keeps: a.keeps };
}

/** Where people for a world come from. */
const homeOf = (files: GameData, world: World) => world.peopleFrom ?? files.worlds.find(w => w.independence)!.id;
/** The place with the most building kits. */
export const kitsAt = (files: GameData, s: GameState): { world: World; tonnes: number } =>
  files.worlds.map(world => ({ world, tonnes: Math.floor(s.colonies[world.id].materials[files.silence.fleet.trip.of] ?? 0) })).reduce((a, b) => (b.tonnes > a.tonnes ? b : a));
/** What a special trip can bring to a world: people, and everything that can be made from kits. */
export function ferryCargo(files: GameData, s: GameState, to: string) {
  const world = worldOf(files, to);
  return cargoFor(rulesFor(files, s, to), s, world).filter(c => c.kit || (c.type === 'people' && bodyOf(world) !== homeOf(files, world)));
}

export function whyNotFerry(files: GameData, s: GameState, to: string, load: Load): string | null {
  const { trip } = files.silence.fleet;
  if (!s.silence) return 'Freighters only make special trips while Earth is silent. Until then rockets fly.';
  const world = files.worlds.find(w => w.id === to);
  if (!world || !files.silence.fleet.loads[bodyOf(world)]) return 'No freighter can fly there.';
  if (freightersHome(files, s) < 1) return 'Every freighter is away on a special trip.';
  const items = Object.entries(load).filter(([, n]) => n !== 0);
  if (items.length === 0) return 'The ship is empty.';
  const data = rulesFor(files, s, to);
  const allowed = ferryCargo(files, s, to);
  for (const [id, n] of items) {
    const item = cargoOf(data, id);
    if (n < 0 || !Number.isInteger(n)) return 'That is not a number.';
    if (!allowed.some(c => c.id === id)) return `${item.name}: no freighter can bring that there.`;
    if (item.atMost !== undefined && howMany(s, world, id, [load]) > item.atMost) return `${item.name}: ${item.atMost === 1 ? 'one is enough' : `you can have ${item.atMost}`}.`;
  }
  const people = peopleIn(data, load);
  if (people > trip.seats) return `A freighter has ${trip.seats} beds for people.`;
  if (loadTonnes(data, load) > trip.carries) return `A freighter carries ${trip.carries} t, and this is ${loadTonnes(data, load)} t.`;
  const tonnes = loadTonnes(data, Object.fromEntries(items.filter(([id]) => cargoOf(data, id).type !== 'people')));
  const kits = kitsAt(files, s);
  if (tonnes > kits.tonnes) return `That takes ${tonnes} t of ${midSentence(files, files.materials.find(m => m.id === trip.of)!.name)}. The most there is anywhere are ${kits.tonnes} t, ${onOrIn(kits.world)}.`;
  if (people > 0) {
    const home = homeOf(files, world);
    const spare = peopleToSpare(files, s, home);
    if (people > spare) return `${spare === 0 ? 'Nobody' : `Only ${spare} people`} can leave ${worldOf(files, home).name} now.`;
    const c = s.colonies[to];
    const coming = s.flights.filter(f => f.world === to).flatMap(f => f.ships.map(x => x.load));
    const beds = bedsIn(data, c) + crates(c).reduce((n, m) => n + (cargoOf(data, m.cargo).beds ?? 0), 0) + [...coming, load].reduce((n, l) => n + bedsPacked(data, l), 0);
    const all = c.people + [...coming, load].reduce((n, l) => n + peopleIn(data, l), 0);
    if (all > beds) return `${all} people would share ${beds} beds there.`;
  }
  return null;
}
export function ferry(files: GameData, s: GameState, to: string, load: Load): void {
  const { trip, name } = files.silence.fleet;
  const data = rulesFor(files, s, to);
  const world = worldOf(data, to);
  const c = s.colonies[to];
  const tonnes = loadTonnes(data, Object.fromEntries(Object.entries(load).filter(([id]) => cargoOf(data, id).type !== 'people')));
  if (tonnes > 0) takeMaterials(s.colonies[kitsAt(files, s).world.id], { [trip.of]: tonnes });
  const people = peopleIn(data, load);
  if (people > 0) takePeople(files, s, homeOf(files, world), people);
  c.flightsSent += 1;
  const lands = s.month + world.travelMonths;
  s.flights.push({ id: `${to}/flight${c.flightsSent}`, world: to, launched: s.month, lands, freighter: true, ships: [{ name, paint: trip.paint, build: s.designs[0].build, crew: [], load: Object.fromEntries(Object.entries(load).filter(([, n]) => n > 0)), risk: 0 }] });
  loseFreighters(files, s, 0);
  tell(s, 'plain', `A freighter has left for ${townName(world)}`, `It arrives in ${monthName(files, lands)}.`, false);
}
