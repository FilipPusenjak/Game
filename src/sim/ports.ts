// Yards on another world that build ships out of what is dug up there.
import { planMonth, type Idle, type Plan } from './colony';
import { bodyOf, cargoOf, worldOf } from './data';
import { greatShip } from './projects';
import { partOf, rocketStats, type RocketStats } from './rockets';
import { rulesFor } from './rules';
import type { Cargo, Colony, GameData, GameState, Load, Machine, Port, ShipPlan, World } from './types';

/** How the yards on a world will do in this month or a later one, if nothing else changes: one entry for every ship they can build, and why the others do not work. */
export function yardsThen(files: GameData, s: GameState, worldId: string, month: number): { working: Port[]; idle: Plan['idle'] } {
  const c = s.colonies[worldId];
  const data = rulesFor(files, s, worldId);
  const port = (m: Machine) => cargoOf(data, m.cargo).port;
  if (!c || c.people === 0 || !c.machines.some(port)) return { working: [], idle: [] };
  // What is being mended will be ready by then.
  const machines = c.machines.map(m => (m.repair && month > s.month && s.month + m.repair.months + (m.repair.tonnes > 0 ? 1 : 0) <= month ? { ...m, repair: null } : m));
  const plan = planMonth(data, { ...c, machines }, month);
  return { working: plan.running.flatMap(m => { const p = port(m); return p ? Array.from({ length: p.each }, () => p) : []; }), idle: plan.idle.filter(i => port(i.machine)) };
}

/** One entry for every ship that the yards on a world can build this month. */
export const yardsOn = (files: GameData, s: GameState, worldId: string): Port[] => yardsThen(files, s, worldId, s.month).working;

const NOT_WORKING: Record<Idle, string> = {
  broken: 'is broken',
  noWorkers: 'has no crew',
  noPower: 'has no power',
  stopped: 'was just moved and stands still',
  resting: 'is resting, because you asked for it',
  hiding: 'has sent its crew below',
  frozen: 'is frozen',
  tide: 'waits for the tide',
  spare: 'has no crew',
  empty: 'has run out of fuel',
};

/** The worlds that have a yard, with or without a crew. */
export const withYards = (data: GameData, s: GameState): World[] => data.worlds.filter(w => s.colonies[w.id].machines.some(m => m.spot !== null && cargoOf(data, m.cargo).port));

/** What any yard on this world needs and can do, even if none is working today. */
export function portOf(files: GameData, s: GameState, worldId: string): Port | undefined {
  const data = rulesFor(files, s, worldId);
  return s.colonies[worldId]?.machines.map(m => cargoOf(data, m.cargo).port).find(x => !!x);
}

/** Why these ships cannot be built where the player wants them, or null. */
export function whyNotBuild(files: GameData, s: GameState, target: World, ships: ShipPlan[]): string | null {
  /** what left from there this month already, for another town */
  const gone = (from: string) => s.flights.filter(f => f.launched === s.month).flatMap(f => f.ships).filter(x => x.from === from).length;
  for (const from of new Set(ships.flatMap(x => x.from ?? []))) {
    const own = greatShip(files, s, from)?.ship;
    if (own) {
      if (bodyOf(target) !== files.worlds[0].id) return `${own.name} flies only to ${files.worlds[0].name}.`;
      if (ships.filter(x => x.from === from).length + gone(from) > 1) return `There is only one of ${own.name}.`;
      continue;
    }
    if (!files.worlds.some(w => w.id === from)) return 'There is no such place.';
    const { name } = worldOf(files, from);
    if (from === target.id) return `${name} is where they are going.`;
    const wanted = ships.filter(x => x.from === from).length;
    const yards = yardsOn(files, s, from);
    const standing = s.colonies[from].machines.filter(m => m.spot !== null && cargoOf(files, m.cargo).port).length;
    if (standing === 0) return `There is no yard on ${name} that could build a ship.`;
    if (yards.length === 0) return `The yard on ${name} ${NOT_WORKING[yardsThen(files, s, from, s.month).idle[0]?.why ?? 'noWorkers']}, so it cannot build a ship.`;
    const used = files.worlds.find(w => w.id === from)!.windows.everyMonths < target.windows.everyMonths ? gone(from) : 0;
    if (used > 0 && wanted + used > yards.length) return `The ${standing === 1 ? 'yard' : 'yards'} on ${name} built ${used === 1 ? 'a ship' : `${used} ships`} for this window already.`;
    if (wanted > yards.length) return `The yards on ${name} can build only ${yards.length === 1 ? 'one ship' : `${yards.length} ships`} for a window.`;
    for (const [id, n] of Object.entries(yards[0].uses)) {
      const have = Math.floor(s.colonies[from].materials[id]);
      if (have < n * wanted) return `${wanted === 1 ? 'A ship' : `${wanted} ships`} from ${name} ${wanted === 1 ? 'needs' : 'need'} ${n * wanted} t of ${files.materials.find(x => x.id === id)!.name.toLowerCase()}. You have ${have} t.`;
    }
  }
  return null;
}

/** What a ship of this plan can do on its way to a world: from Earth it is weaker, from a yard far stronger. */
export function shipStats(files: GameData, s: GameState, world: World, plan: { design: number; from?: string }): RocketStats {
  const own = greatShip(files, s, plan.from)?.ship;
  if (own) return { carries: own.carries, seats: own.seats, price: 0, risk: 0, landRisk: 0, newness: 0, can: [...new Set(Object.values(own.build).flatMap(id => partOf(files, id).can))] };
  const design = s.designs.find(d => d.id === plan.design)!;
  const stats = rocketStats(files, s, design.build);
  const port = plan.from ? portOf(files, s, plan.from) : undefined;
  if (!port) return { ...stats, carries: Math.round(stats.carries * world.ship.carriesTimes), seats: Math.round(stats.seats * world.ship.seatsTimes) };
  return { ...stats, carries: Math.round(stats.carries * port.carriesTimes), seats: Math.round(stats.seats * port.seatsTimes), price: 0 };
}

export interface Bill {
  rockets: number;
  cargo: number;
  /** bringing things up from Earth to ships that wait somewhere else */
  freight: number;
  /** materials taken from each world */
  uses: Record<string, Record<string, number>>;
  /** for every ship, how many of each thing are made from kits */
  fromKits: Load[];
}

/** Everything a launch costs. Buildings are made from kits as long as there are any. */
export function billFor(data: GameData, s: GameState, ships: ShipPlan[]): Bill {
  const bill: Bill = { rockets: 0, cargo: 0, freight: 0, uses: {}, fromKits: [] };
  for (const ship of ships) {
    const port = ship.from ? portOf(data, s, ship.from) : undefined;
    const kits: Load = {};
    if (port) {
      const uses = (bill.uses[ship.from!] ??= {});
      for (const [id, n] of Object.entries(port.uses)) uses[id] = (uses[id] ?? 0) + n;
      let left = s.colonies[ship.from!].materials[port.madeOf] - (uses[port.madeOf] ?? 0);
      const list = Object.keys(ship.load).map(id => cargoOf(data, id)).filter((c: Cargo) => c.kit).sort((a, b) => b.priceMillions / b.tonnes - a.priceMillions / a.tonnes);
      for (const c of list) {
        const n = Math.min(ship.load[c.id], Math.floor(left / c.tonnes));
        if (n <= 0) continue;
        kits[c.id] = n;
        left -= n * c.tonnes;
        uses[port.madeOf] = (uses[port.madeOf] ?? 0) + n * c.tonnes;
      }
    } else if (!greatShip(data, s, ship.from)) bill.rockets += rocketStats(data, s, s.designs.find(d => d.id === ship.design)!.build).price;
    for (const [id, n] of Object.entries(ship.load)) {
      const c = cargoOf(data, id);
      const bought = n - (kits[id] ?? 0);
      bill.cargo += bought * c.priceMillions;
      if (port) bill.freight += bought * c.tonnes * port.freightMillions;
    }
    bill.fromKits.push(kits);
  }
  return bill;
}

/** What ships on their way to a far world take out of the tanks of another one: for each of them, or for so many. */
export function refuelWords(files: GameData, s: GameState, target: World, ships: number): string | null {
  const stop = target.refuels;
  if (!stop?.tonnes) return null;
  const have = Math.floor(s.colonies[stop.world].materials[stop.of]);
  if (have >= stop.tonnes * ships) return null;
  const { name } = worldOf(files, stop.world);
  return `Every ship to ${target.name} fills its tanks at ${name}, with ${stop.tonnes} t of ${files.materials.find(m => m.id === stop.of)!.name.toLowerCase()}. There ${have < stop.tonnes ? 'is not enough for one' : `is enough for ${Math.floor(have / stop.tonnes)}`}: ${have} t.`;
}
/** How many ships there is fuel for. */
export const refuelsFor = (s: GameState, target: World): number => (target.refuels?.tonnes ? Math.floor(s.colonies[target.refuels.world].materials[target.refuels.of] / target.refuels.tonnes + 1e-6) : 99);

export function takeMaterials(c: Colony, uses: Record<string, number>): void {
  for (const [id, n] of Object.entries(uses)) c.materials[id] = Math.max(0, Math.round((c.materials[id] - n) * 1000) / 1000);
}
