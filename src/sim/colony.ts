// Life on a world: who works, what gets power, what is made, what is used, who dies.
import { monthName } from './calendar';
import { cargoOf } from './data';
import { cents, moveMoney } from './money';
import { tell } from './news';
import type { Cargo, Colony, GameData, GameState, Good, Machine, Stock, World } from './types';

const TINY = 1e-6;
export const tidy = (x: number) => Math.round(x * 1000) / 1000;

export function newColony(data: GameData): Colony {
  const stores: Record<string, Stock> = {};
  for (const g of data.goods) stores[g.id] = { earth: 0, local: 0 };
  return { people: 0, deaths: 0, stores, machines: [], arrivals: {}, shortMonths: {}, flightsSent: 0, biggestFlight: 0 };
}

/** Where this month's supply of one good comes from. The five parts always add up to the need. */
export interface Flow {
  need: number;
  /** made on this world by things that keep going */
  made: number;
  /** made here earlier and kept in the store */
  ownStore: number;
  /** from packed supplies, or from machines that wear out and only a ship can replace */
  earth: number;
  missing: number;
  /** what could not be used this month and goes into the store */
  spareLocal: number;
  spareEarth: number;
}

export type Idle = 'noWorkers' | 'noPower';
export interface Plan {
  flows: Record<string, Flow>;
  running: Machine[];
  idle: { machine: Machine; why: Idle }[];
  jobs: number;
}

const wornOut = (cargo: Cargo, m: Machine, month: number) => !!cargo.wearsOutAfterMonths && month - m.arrived >= cargo.wearsOutAfterMonths;

/**
 * Works out a month without changing anything. The key screen shows this, and
 * the month itself then carries it out, so the two can never disagree.
 * "upTime" is the share of the time machines work; 1 for a real month.
 * "freePower" pretends there is always enough power, for working out how much to send.
 */
export function planMonth(data: GameData, c: Colony, month: number, upTime = 1, freePower = false): Plan {
  const kinds = new Map<Machine, Cargo>();
  for (const m of c.machines) {
    const kind = cargoOf(data, m.cargo);
    if (!wornOut(kind, m, month)) kinds.set(m, kind);
  }
  const inOrder = [...kinds.keys()].sort((a, b) => (kinds.get(a)!.priority ?? 9) - (kinds.get(b)!.priority ?? 9));
  const idle: Plan['idle'] = [];

  let workers = c.people;
  const staffed: Machine[] = [];
  for (const m of inOrder) {
    const wanted = kinds.get(m)!.workers ?? 0;
    if (wanted <= workers) {
      workers -= wanted;
      staffed.push(m);
    } else idle.push({ machine: m, why: 'noWorkers' });
  }

  const powerGood = data.goods.find(g => g.whenShort.rule === 'machinesStop');
  let running = staffed;
  let powerNeed = 0;
  if (powerGood) {
    const homes = c.people * powerGood.eachPersonNeeds;
    let left = freePower ? Infinity : -homes;
    powerNeed = homes;
    for (const m of staffed) left += (kinds.get(m)!.makes?.[powerGood.id] ?? 0) * upTime;
    running = [];
    for (const m of staffed) {
      const wanted = kinds.get(m)!.powerKw ?? 0;
      powerNeed += wanted;
      if (wanted === 0 || wanted <= left + TINY) {
        left -= wanted;
        running.push(m);
      } else idle.push({ machine: m, why: 'noPower' });
    }
  }

  const flows: Record<string, Flow> = {};
  for (const good of data.goods) {
    let local = 0;
    let fromEarthMachines = 0;
    for (const m of running) {
      const kind = kinds.get(m)!;
      const made = (kind.makes?.[good.id] ?? 0) * upTime;
      if (kind.wearsOutAfterMonths) fromEarthMachines += made;
      else local += made;
    }
    const need = good === powerGood ? powerNeed : good.whenShort.rule === 'machinesBreak' ? usualPartsNeed(running, kinds) : c.people * good.eachPersonNeeds;
    flows[good.id] = share(good, need, local, fromEarthMachines, good === powerGood ? { earth: 0, local: 0 } : c.stores[good.id]);
  }
  return { flows, running, idle, jobs: c.people - workers };
}

/** What the machines use up in an ordinary month. */
function usualPartsNeed(running: Machine[], kinds: Map<Machine, Cargo>): number {
  let need = 0;
  for (const m of running) need += kinds.get(m)!.partsEachMonth ?? 0;
  return need;
}

/** Covers a need: first what is made here now, then Earth's machines, then the stores. */
function share(good: Good, need: number, local: number, earthMade: number, store: Stock): Flow {
  const localMost = (need * good.localAtMostPercent) / 100;
  const made = Math.min(local, localMost);
  let left = need - made;
  const byEarthMachines = Math.min(earthMade, left);
  left -= byEarthMachines;
  // Goods that may be all local use up Earth's crates first. Others save them, because nothing else will do.
  const ownMost = Math.min(store.local, localMost - made, left);
  const ownStore = good.localAtMostPercent >= 100 ? Math.min(ownMost, Math.max(0, left - store.earth)) : ownMost;
  left -= ownStore;
  const crates = Math.min(store.earth, left);
  left -= crates;
  return {
    need: tidy(need),
    made: tidy(made),
    ownStore: tidy(ownStore),
    earth: tidy(byEarthMachines + crates),
    missing: left < TINY ? 0 : tidy(left),
    spareLocal: tidy(local - made),
    spareEarth: tidy(earthMade - byEarthMachines),
  };
}

/** The headline number: rounded up, so 0% always means none at all. */
export function percentFromEarth(flow: Flow): number {
  return flow.need <= 0 ? 0 : Math.min(100, Math.ceil((100 * flow.earth) / flow.need - TINY));
}

/** Moves a planned month's goods in and out of the stores. "scale" turns a usual parts need into the real one. */
export function useStores(world: World, c: Colony, good: Good, flow: Flow, earthMachines: number): void {
  const store = c.stores[good.id];
  const room = world.stores[good.id] ?? 0;
  store.earth = Math.max(0, store.earth - (flow.earth - earthMachines));
  store.local = Math.max(0, store.local - flow.ownStore);
  addToStore(store, room, 'local', flow.spareLocal);
  addToStore(store, room, 'earth', flow.spareEarth);
}

export function addToStore(store: Stock, room: number, from: keyof Stock, amount: number): number {
  const fits = Math.max(0, Math.min(amount, room - store.earth - store.local));
  store[from] = tidy(store[from] + fits);
  return tidy(amount - fits);
}

/** How much of the "earth" part of a flow came straight from machines and not from crates. */
export function fromEarthMachines(data: GameData, plan: Plan, good: Good, flow: Flow, upTime = 1): number {
  let made = 0;
  for (const m of plan.running) {
    const kind = cargoOf(data, m.cargo);
    if (kind.wearsOutAfterMonths) made += (kind.makes?.[good.id] ?? 0) * upTime;
  }
  return Math.max(0, made - flow.spareEarth);
}

/** Runs one real month on a world. */
export function runColony(data: GameData, s: GameState, world: World): void {
  const c = s.colonies[world.id];
  removeWornOut(data, s, world, c);
  if (!world.peopleLiveHere || c.people === 0) return;

  const plan = planMonth(data, c, s.month);
  for (const good of data.goods) {
    if (good.whenShort.rule === 'machinesStop') continue;
    const flow = plan.flows[good.id];
    useStores(world, c, good, flow, fromEarthMachines(data, plan, good, flow));
  }
  peopleGoShort(data, s, world, c, plan);
}

function removeWornOut(data: GameData, s: GameState, world: World, c: Colony): void {
  const gone = c.machines.filter(m => wornOut(cargoOf(data, m.cargo), m, s.month));
  if (gone.length === 0) return;
  c.machines = c.machines.filter(m => !gone.includes(m));
  for (const id of new Set(gone.map(m => m.cargo))) {
    const n = gone.filter(m => m.cargo === id).length;
    const kind = cargoOf(data, id);
    tell(s, 'bad', `Worn out on ${world.name}`, `${n} ${n === 1 ? kind.name.toLowerCase() : kind.plural.toLowerCase()} reached the end of ${n === 1 ? 'its' : 'their'} life. Only a new ship can replace ${n === 1 ? 'it' : 'them'}.`, true);
  }
}

function peopleGoShort(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  for (const good of data.goods) {
    const rule = good.whenShort;
    if (rule.rule !== 'peopleDie' || c.people === 0) continue;
    const flow = plan.flows[good.id];
    const months = flow.missing > flow.need * 0.02 ? (c.shortMonths[good.id] ?? 0) + 1 : 0;
    c.shortMonths[good.id] = months;
    if (months === 0) continue;
    const without = Math.min(c.people, Math.ceil(flow.missing / good.eachPersonNeeds));
    if (months <= rule.graceMonths) {
      const deadline = s.month + rule.graceMonths - months + 1;
      tell(s, 'bad', `${without} of ${c.people} people have no ${good.name.toLowerCase()}`, `The store on ${world.name} is empty. If this goes on, people start to die in ${monthName(data, deadline)}.`, true);
      continue;
    }
    const dead = Math.min(c.people, Math.ceil((without * rule.shareDyingPercent) / 100));
    c.people -= dead;
    c.deaths += dead;
    tell(s, 'bad', `${dead} ${dead === 1 ? 'person has' : 'people have'} died on ${world.name}`, `They ran out of ${good.name.toLowerCase()}. ${c.people === 0 ? 'Nobody is left alive.' : `${c.people} are alive.`}`, true);
    if (c.people === 0) {
      s.outcome = {
        kind: 'colonyDied',
        month: s.month,
        title: `The ${world.name} colony has died`,
        why: [`The last ${dead === 1 ? 'person' : `${dead} people`} ran out of ${good.name.toLowerCase()} in ${monthName(data, s.month)}.`],
      };
    }
  }
}

/** What a world costs and earns each month. */
export function colonyMoney(world: World, c: Colony): { cost: number; income: number } {
  if (!world.peopleLiveHere || c.people === 0) return { cost: 0, income: 0 };
  return {
    cost: cents(world.upkeepMillions.fixed + world.upkeepMillions.perPerson * c.people),
    income: cents(world.earnsMillions.perPerson * Math.min(c.people, world.earnsMillions.firstPeople)),
  };
}

export function payForColony(s: GameState, world: World): void {
  const { cost, income } = colonyMoney(world, s.colonies[world.id]);
  moveMoney(s, `${world.name} TV and research`, income, 'income');
  moveMoney(s, `Supporting ${world.name}`, -cost, 'cost');
}
