// Life on a world: who works, what gets power, what is made, what is used, who dies.
import { monthName } from './calendar';
import { met } from './conditions';
import { whyColonyDied, whyShort } from './explain';
import { cargoOf, midSentence } from './data';
import { cents, moveMoney } from './money';
import { happens, roll, wholeNumber } from './luck';
import { tell } from './news';
import { madeNow, outputOf, shareOutWork } from './staffing';
import type { Cargo, Colony, GameData, GameState, Good, Machine, Stock, World } from './types';

const TINY = 1e-6;
/** Nobody notices going this little short. */
const ENOUGH = 0.02;
export const tidy = (x: number) => Math.round(x * 1000) / 1000;

export function newColony(data: GameData): Colony {
  const stores: Record<string, Stock> = {};
  for (const g of data.goods) stores[g.id] = { earth: 0, local: 0 };
  return { people: 0, deaths: 0, stores, machines: [], arrivals: {}, shortMonths: {}, shortNow: [], flightsSent: 0, biggestFlight: 0 };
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
  /** the part of "earth" that is taken out of the store */
  crates: number;
  missing: number;
  /** what could not be used this month and goes into the store */
  spareLocal: number;
  spareEarth: number;
}

/**
 * "spare" means there is nobody to run it, but this world already makes all it needs of that good.
 * "useless" means that it could make nothing this month, such as a greenhouse during crop disease.
 */
export type Idle = 'broken' | 'noWorkers' | 'noPower' | 'spare' | 'useless';
export interface Plan {
  flows: Record<string, Flow>;
  running: Machine[];
  idle: { machine: Machine; why: Idle }[];
  /** people running a machine this month */
  jobs: number;
}

const wornOut = (cargo: Cargo, m: Machine, month: number) => !!cargo.wearsOutAfterMonths && month - m.arrived >= cargo.wearsOutAfterMonths;

/** Things about a set of rules that never change, worked out once because they are needed all the time. */
interface Known {
  /** every kind of machine, most important first */
  kinds: Cargo[];
  place: Map<string, number>;
  energy: Good | undefined;
  mending: Good | undefined;
  averageRepair: number;
}
const known = new WeakMap<GameData, Known>();
function knownAbout(data: GameData): Known {
  let k = known.get(data);
  if (!k) {
    const kinds = data.cargo.filter(c => c.type === 'machine').sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9));
    const { percentEachMonth, small, serious } = data.settings.breakdowns;
    const smallShare = small.sharePercent / 100;
    k = {
      kinds,
      place: new Map(kinds.map((c, i) => [c.id, i])),
      energy: data.goods.find(g => g.whenShort.rule === 'machinesStop'),
      mending: data.goods.find(g => g.whenShort.rule === 'machinesBreak'),
      averageRepair: (percentEachMonth / 100) * (smallShare * small.tonnes + (1 - smallShare) * serious.tonnes),
    };
    known.set(data, k);
  }
  return k;
}
export const partsGood = (data: GameData) => knownAbout(data).mending;

/**
 * Works out a month without changing anything. The key screen shows this, and
 * the month itself then carries it out, so the two can never disagree.
 * "upTime" is the share of the time machines work; 1 for a real month.
 * "freePower" pretends there is always enough power, for working out how much to send.
 */
export function planMonth(data: GameData, c: Colony, month: number, upTime = 1, freePower = false): Plan {
  const { kinds, place, energy: power, averageRepair } = knownAbout(data);
  const idle: Plan['idle'] = [];
  const working: Machine[][] = kinds.map(() => []);
  for (const m of c.machines) {
    const k = place.get(m.cargo)!;
    if (wornOut(kinds[k], m, month)) continue;
    if (m.repair) idle.push({ machine: m, why: 'broken' });
    else working[k].push(m);
  }

  /** power wanted by machines that have a crew but stand dark */
  let wanted = 0;
  const needOf = (good: Good, on: number[]): number => {
    if (good === power) return kinds.reduce((sum, kind, k) => sum + (kind.powerKw ?? 0) * on[k], c.people * good.eachPersonNeeds + wanted);
    if (good.whenShort.rule !== 'machinesBreak') return c.people * good.eachPersonNeeds;
    // An ordinary month: steady wear, plus the average cost of breakdowns.
    return kinds.reduce((sum, kind, k) => sum + (kind.partsEachMonth ? on[k] * (kind.partsEachMonth + averageRepair * (kind.breaksTimes ?? 1)) : 0), 0);
  };
  const job = { kinds, ready: working.map(list => list.length), people: c.people, goods: data.goods, power, stores: c.stores, upTime, freePower, needOf };
  const { on, handsLeft } = shareOutWork(job);

  // Says why the others stand idle. Power comes last, because it depends on who is left in the dark.
  let hands = handsLeft;
  const makesPower = (kind: Cargo) => !!power && outputOf(kind, power) > 0;
  // If a machine that makes power stands idle, then people are what is missing, not power.
  const morePower = kinds.some((kind, k) => makesPower(kind) && on[k] < job.ready[k]);
  for (const powerLast of [false, true]) {
    kinds.forEach((kind, k) => {
      if (makesPower(kind) !== powerLast) return;
      const makes = data.goods.filter(g => outputOf(kind, g) > 0);
      for (const machine of working[k].splice(on[k])) {
        const crew = kind.workers ?? 0;
        if (kind.powerKw && crew <= hands && !morePower) {
          hands -= crew;
          wanted += kind.powerKw;
          idle.push({ machine, why: 'noPower' });
          continue;
        }
        const enough = makes.length > 0 && makes.every(g => {
          const { local, localMost } = madeNow(job, g, on);
          return local >= localMost - TINY;
        });
        const useless = makes.length === 0 && Object.keys(kind.makes ?? {}).length > 0;
        idle.push({ machine, why: useless ? 'useless' : enough ? 'spare' : 'noWorkers' });
      }
    });
  }

  const flows: Record<string, Flow> = {};
  for (const good of data.goods) {
    const { need, local, fromEarth } = madeNow(job, good, on);
    flows[good.id] = share(good, need, local, fromEarth, good === power ? EMPTY : c.stores[good.id]);
  }
  return { flows, running: working.flat(), idle, jobs: c.people - handsLeft };
}
const EMPTY: Stock = { earth: 0, local: 0 };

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
    crates: tidy(crates),
    missing: left < TINY ? 0 : tidy(left),
    spareLocal: tidy(local - made),
    spareEarth: tidy(earthMade - byEarthMachines),
  };
}

/** The headline number: rounded up, so 0% always means none at all. */
export function percentFromEarth(flow: Flow): number {
  return flow.need <= 0 ? 0 : Math.max(0, Math.min(100, Math.ceil((100 * flow.earth) / flow.need - TINY)));
}

/** Moves a planned month's goods in and out of the stores. */
export function useStores(world: World, c: Colony, good: Good, flow: Flow): void {
  const store = c.stores[good.id];
  const room = world.stores[good.id] ?? 0;
  store.earth = Math.max(0, store.earth - flow.crates);
  store.local = Math.max(0, store.local - flow.ownStore);
  addToStore(store, room, 'local', flow.spareLocal);
  addToStore(store, room, 'earth', flow.spareEarth);
}

export function addToStore(store: Stock, room: number, from: keyof Stock, amount: number): number {
  const fits = Math.max(0, Math.min(amount, room - store.earth - store.local));
  store[from] = tidy(store[from] + fits);
  return tidy(amount - fits);
}

/** Runs one real month on a world. */
export function runColony(data: GameData, s: GameState, world: World): void {
  const c = s.colonies[world.id];
  removeWornOut(data, s, world, c);
  if (!world.peopleLiveHere || c.people === 0) return;

  const plan = planMonth(data, c, s.month);
  c.shortNow = data.goods.filter(g => plan.flows[g.id].missing > plan.flows[g.id].need * ENOUGH || plan.idle.some(i => i.why === 'noPower' && g.whenShort.rule === 'machinesStop')).map(g => g.id);
  for (const good of data.goods) {
    if (good.whenShort.rule !== 'peopleDie') continue;
    const flow = plan.flows[good.id];
    useStores(world, c, good, flow);
  }
  wearAndBreak(data, s, world, c, plan);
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

/** Machines use up spare parts, break, and get mended. */
function wearAndBreak(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  const good = partsGood(data);
  if (!good || good.whenShort.rule !== 'machinesBreak') return;
  const { percentEachMonth, small, serious } = data.settings.breakdowns;

  // Work on repairs already under way comes first, so a machine mended this month runs next month.
  for (const m of c.machines) {
    if (m.repair && m.repair.tonnes <= 0) {
      m.repair.months -= 1;
      if (m.repair.months <= 0) m.repair = null;
    }
  }

  let wear = 0;
  let made = 0;
  for (const m of plan.running) {
    const kind = cargoOf(data, m.cargo);
    wear += kind.partsEachMonth ?? 0;
    made += kind.makes?.[good.id] ?? 0;
  }
  const flow = share(good, wear, made, 0, c.stores[good.id]);
  useStores(world, c, good, flow);

  const justBroke = new Set<Machine>();
  // The bigger the shortage, the likelier a breakdown.
  const risk = percentEachMonth * (1 + (good.whenShort.breakTimes - 1) * (flow.need > 0 ? flow.missing / flow.need : 0));
  for (const m of plan.running) {
    const kind = cargoOf(data, m.cargo);
    if (!kind.partsEachMonth || !happens(risk * (kind.breaksTimes ?? 1), s.luck, 'breaks', s.month, m.id)) continue;
    const isSmall = roll(s.luck, 'breakSize', s.month, m.id) * 100 < small.sharePercent;
    const size = isSmall ? small : serious;
    const months = wholeNumber(size.monthsOutLow, size.monthsOutHigh, s.luck, 'breakMonths', s.month, m.id);
    m.repair = { tonnes: size.tonnes, months };
    justBroke.add(m);
  }

  const stuck: Machine[] = [];
  for (const { machine: m, tonnes, months, mended } of mendBroken(data, good, c)) {
    const name = midSentence(data, cargoOf(data, m.cargo).name);
    if (!mended) stuck.push(m);
    else if (!justBroke.has(m)) continue;
    else if (tonnes > small.tonnes) tell(s, 'bad', `Serious breakdown on ${world.name}`, `A ${name} is out for ${months} months. The repair used ${tonnes} t of ${good.name.toLowerCase()}.`, true);
    else tell(s, 'plain', `Breakdown on ${world.name}`, `A ${name} is out for ${months} ${months === 1 ? 'month' : 'months'}.`, false);
  }
  const newlyStuck = stuck.filter(m => justBroke.has(m)).length;
  if (newlyStuck > 0) {
    const names = [...new Set(stuck.map(m => midSentence(data, cargoOf(data, m.cargo).name)))].join(', ');
    tell(s, 'bad', `No ${good.name.toLowerCase()} on ${world.name}`, `${stuck.length} broken ${stuck.length === 1 ? 'machine' : 'machines'} cannot be mended (${names}). They stay broken until more parts arrive or are made.`, stuck.length === newlyStuck);
  }
}

/**
 * Hands out spare parts to the broken machines: first to those whose good this world cannot make
 * enough of without them, then to the most important. The look ahead mends in the same order.
 */
export function mendBroken(data: GameData, parts: Good, c: Colony): { machine: Machine; tonnes: number; months: number; mended: boolean }[] {
  const { kinds, place, energy: power, averageRepair } = knownAbout(data);
  const kindOf = (m: Machine) => kinds[place.get(m.cargo)!];
  const waiting = c.machines.filter(m => m.repair && m.repair.tonnes > 0).sort((a, b) => place.get(a.cargo)! - place.get(b.cargo)!);
  if (waiting.length === 0) return [];
  const able = c.machines.filter(m => !waiting.includes(m));
  const isShort = (good: Good) => {
    const total = (what: (kind: Cargo) => number) => able.reduce((sum, m) => sum + what(kindOf(m)), 0);
    let need = c.people * good.eachPersonNeeds;
    if (good === power) need += total(kind => kind.powerKw ?? 0);
    else if (good === parts) need = (total(kind => (kind.partsEachMonth ? kind.partsEachMonth + averageRepair * (kind.breaksTimes ?? 1) : 0)) * good.localAtMostPercent) / 100;
    return total(kind => outputOf(kind, good)) < need - TINY;
  };
  const done = [];
  while (waiting.length > 0) {
    const short = data.goods.filter(isShort);
    const needed = waiting.findIndex(m => short.some(g => outputOf(kindOf(m), g) > 0));
    const [machine] = waiting.splice(Math.max(0, needed), 1);
    const { tonnes, months } = machine.repair!;
    const mended = startRepair(parts, c, machine);
    if (mended) able.push(machine);
    done.push({ machine, tonnes, months, mended });
  }
  return done;
}

/** Takes the parts a repair needs out of the store. False if there are not enough. */
function startRepair(good: Good, c: Colony, m: Machine): boolean {
  if (!m.repair || m.repair.tonnes <= 0) return true;
  const store = c.stores[good.id];
  const local = Math.min(store.local, (m.repair.tonnes * good.localAtMostPercent) / 100);
  const earth = m.repair.tonnes - local;
  if (earth > store.earth + TINY) return false;
  store.local = tidy(store.local - local);
  store.earth = tidy(Math.max(0, store.earth - earth));
  m.repair.tonnes = 0;
  return true;
}

function peopleGoShort(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  for (const good of data.goods) {
    const rule = good.whenShort;
    if (rule.rule !== 'peopleDie' || c.people === 0) continue;
    const flow = plan.flows[good.id];
    const months = flow.missing > flow.need * ENOUGH ? (c.shortMonths[good.id] ?? 0) + 1 : 0;
    c.shortMonths[good.id] = months;
    if (months === 0) continue;
    const without = Math.min(c.people, Math.ceil(flow.missing / good.eachPersonNeeds));
    if (months <= rule.graceMonths) {
      const deadline = s.month + rule.graceMonths - months + 1;
      tell(s, 'bad', `${without} of ${c.people} people have no ${good.name.toLowerCase()}`, s.quiet ? '' : `${whyShort(data, s, world, c, plan, good)} If this goes on, people start to die in ${monthName(data, deadline)}.`, true);
      continue;
    }
    const dead = Math.min(c.people, Math.ceil((without * rule.shareDyingPercent) / 100));
    c.people -= dead;
    c.deaths += dead;
    tell(s, 'bad', `${dead} ${dead === 1 ? 'person has' : 'people have'} died on ${world.name}`, `They ran out of ${good.name.toLowerCase()}. ${c.people === 0 ? 'Nobody is left alive.' : `${c.people} ${c.people === 1 ? 'is' : 'are'} alive.`}`, true);
    if (c.people === 0) {
      s.outcome = {
        kind: 'colonyDied',
        month: s.month,
        title: `The ${world.name} colony has died`,
        why: s.quiet ? [] : whyColonyDied(data, s, world, c, plan, good.id, dead),
      };
    }
  }
}

/** What a world costs and earns each month. */
export function colonyMoney(data: GameData, world: World, c: Colony): { cost: number; income: number } {
  let income = 0;
  for (const m of c.machines) income += cargoOf(data, m.cargo).earnsMillions ?? 0;
  if (c.people === 0) return { cost: 0, income: cents(income) };
  return {
    cost: cents(world.upkeepMillions.fixed + world.upkeepMillions.perPerson * c.people),
    income: cents(income + world.earnsMillions.perPerson * Math.min(c.people, world.earnsMillions.firstPeople)),
  };
}

export function payForColony(data: GameData, s: GameState, world: World): void {
  const { cost, income } = colonyMoney(data, world, s.colonies[world.id]);
  moveMoney(s, world.incomeName, income, 'income');
  moveMoney(s, `Supporting ${world.name}`, -cost, 'cost');
}

/** Machines that have run long enough on a testing world prove their whole group. */
export function proveMachines(data: GameData, s: GameState): void {
  for (const world of data.worlds) {
    const test = world.provesMachines;
    if (!test || !met(s, test.needs)) continue;
    for (const m of s.colonies[world.id].machines) {
      const { group } = cargoOf(data, m.cargo);
      if (!group || s.proven.includes(group) || s.month - m.arrived < test.afterMonths || !cargoOf(data, m.cargo).partsEachMonth) continue;
      s.proven = [...s.proven, group];
      tell(s, 'good', `Proven on ${world.name}: ${group}`, `They ran there for ${test.afterMonths} months. From now on, all your ${group} break down less often.`, true);
    }
  }
}
