// Life on a world: who works, what gets power, what is made, what is used, who dies.
import { monthName, windowOpen } from './calendar';
import { whyColonyDied, whyShort } from './explain';
import { crewDeaths } from './crew';
import { changeConfidence } from './investors';
import { onOrIn, bodyName, cargoOf, eventOf, isOpen, midSentence, townName } from './data';
import { freshFloats } from './floats';
import { freshHeat, heatOf, isFrozen } from './heat';
import { breaksIn, freshIce, iceWork, illIn } from './ice';
import { freshLake, waitsForTide } from './lake';
import { freshRails } from './rails';
import { freshShift } from './shifts';
import { freshSea, seaWork, springsFound } from './sea';
import { takeGoods } from './freight';
import { cents, moveMoney } from './money';
import { happens, roll, wholeNumber } from './luck';
import { tell } from './news';
import { drawLand, peopleOut } from './exploring';
import { freshMood, moodMonth } from './mood';
import { asBuilt, beside, drawMap, settle } from './map';
import { digVeins } from './market';
import { madeNow, outputOf, shareOutWork } from './staffing';
import type { Cargo, Colony, GameData, GameState, Good, Machine, Stock, Wish, World } from './types';

const TINY = 1e-6;
/** Nobody notices going this little short. */
const ENOUGH = 0.02;
export const tidy = (x: number) => Math.round(x * 1000) / 1000;

export function newColony(data: GameData, world: World, luck: string): Colony {
  const stores: Record<string, Stock> = {};
  for (const g of data.goods) stores[g.id] = { earth: 0, local: 0 };
  const train = freshRails(world, luck);
  const frozen = freshIce(world, luck);
  const sea = freshSea(world, luck);
  const lake = freshLake(world, luck);
  return { people: 0, deaths: 0, stores, map: train?.map ?? frozen?.map ?? drawMap(data, world, luck), machines: [], arrivals: {}, shortMonths: {}, shortNow: [], idleNow: [], materials: { ...Object.fromEntries(data.materials.map(x => [x.id, 0])), ...train?.materials }, dug: {}, flightsSent: 0, parked: null, land: drawLand(data, world, luck), trips: [], roaming: false, shared: {}, worn: 0, wares: [], talk: [], ...freshMood(data), ...freshFloats(world), ...(train ? { rails: train.rails } : {}), ...freshShift(world), beams: 0, ...(frozen ? { ice: frozen.ice } : {}), ...(sea ? { sea } : {}), ...freshHeat(world), ...(lake ? { lake } : {}) };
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
 * A yard is spare as long as no ship can leave.
 * "stopped" means that it was just moved, or that it is sick. "resting" means that the player wants it so.
 * "empty" means that the material it runs on is used up, that no light reaches it, or that there is no warm spring for it.
 * "hiding" means that its crew has gone below, because of a radiation storm.
 * "frozen" means that it is too cold there, and "tide" that the water of the lake is too high or too low.
 */
export type Idle = 'broken' | 'noWorkers' | 'noPower' | 'spare' | 'stopped' | 'resting' | 'empty' | 'hiding' | 'frozen' | 'tide';
export interface Plan {
  flows: Record<string, Flow>;
  running: Machine[];
  idle: { machine: Machine; why: Idle }[];
  /** people running a machine this month, and how many could */
  jobs: number;
  hands: number;
  beds: number;
}

const wornOut = (cargo: Cargo, m: Machine, month: number) => !!cargo.wearsOutAfterMonths && month - m.arrived >= cargo.wearsOutAfterMonths;

/** Things about a set of rules that never change, worked out once because they are needed all the time. */
interface Known {
  energy: Good | undefined;
  mending: Good | undefined;
  averageRepair: number;
}
const known = new WeakMap<GameData, Known>();
function knownAbout(data: GameData): Known {
  let k = known.get(data);
  if (!k) {
    const { percentEachMonth, small, serious } = data.settings.breakdowns;
    const smallShare = small.sharePercent / 100;
    k = {
      energy: data.goods.find(g => g.whenShort.rule === 'machinesStop'),
      mending: data.goods.find(g => g.whenShort.rule === 'machinesBreak'),
      averageRepair: (percentEachMonth / 100) * (smallShare * small.tonnes + (1 - smallShare) * serious.tonnes),
    };
    known.set(data, k);
  }
  return k;
}
export const partsGood = (data: GameData) => knownAbout(data).mending;

const total = (kind: Cargo) => Object.values(kind.makes ?? {}).reduce((a, b) => a + b, 0);

/** The different ways that buildings stand here, the most important first and the best of each kind before the rest. */
function kindsHere(data: GameData, machines: Machine[]): { kinds: Cargo[]; place: Map<Cargo, number> } {
  const kinds = [...new Set(machines.map(m => asBuilt(data, m)))].sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || total(b) - total(a) || (a.workers ?? 0) - (b.workers ?? 0) || (a.id < b.id ? -1 : 1));
  return { kinds, place: new Map(kinds.map((k, i) => [k, i])) };
}

/**
 * Works out a month without changing anything. The key screen shows this, and
 * the month itself then carries it out, so the two can never disagree.
 * "upTime" is the share of the time machines work; 1 for a real month.
 * "freePower" pretends there is always enough power, for working out how much to send.
 */
export function planMonth(data: GameData, c: Colony, month: number, upTime = 1, freePower = false): Plan {
  const { energy: power, averageRepair } = knownAbout(data);
  const built = c.machines.filter(m => m.spot !== null);
  const { kinds, place } = kindsHere(data, built);
  const idle: Plan['idle'] = [];
  const working: Machine[][] = kinds.map(() => []);
  // Yards build for the worlds that are far away, so that is when they need their crew. Until then those people work elsewhere.
  const leaving = data.worlds.some(w => !w.of && w.windows.everyMonths > 1 && isOpen(w) && windowOpen(w, month));
  const first = kinds.map(() => 0);
  /** what is left of each material for the buildings that run on it */
  const tank: Record<string, number> = { ...c.materials };
  const forShips = data.settings.work.shipsFirst > 0 ? keptForShips(data, c) : {};
  const urgent = (kind: Cargo) => Object.keys(kind.digs ?? {}).some(id => c.materials[id] < (forShips[id] ?? 0));
  let beds = 0;
  let springs = springsFound(c);
  const heat = heatOf(data, c);
  for (const m of built) {
    const kind = asBuilt(data, m);
    if (wornOut(kind, m, month)) continue;
    if (m.outUntil > month) idle.push({ machine: m, why: 'stopped' });
    else if (m.repair) idle.push({ machine: m, why: 'broken' });
    else if (m.wish === 'rest') idle.push({ machine: m, why: 'resting' });
    else if (heat && !kind.beds && isFrozen(heat, c, kind, m)) idle.push({ machine: m, why: 'frozen' });
    else if (kind.tidal && waitsForTide(data, c, kind, m, month)) idle.push({ machine: m, why: 'tide' });
    else if (kind.catches && !c.beams) idle.push({ machine: m, why: 'empty' });
    else if (kind.springFed && springs-- <= 0) idle.push({ machine: m, why: 'empty' });
    else if (kind.workers && c.ice && m.spot! < c.ice.above) idle.push({ machine: m, why: 'hiding' });
    else if (kind.melts && c.ice?.queue.length === 0) idle.push({ machine: m, why: 'spare' });
    else if (kind.burns && Object.entries(kind.burns).some(([id, n]) => tank[id] < n)) idle.push({ machine: m, why: 'empty' });
    else {
      for (const [id, n] of Object.entries(kind.burns ?? {})) tank[id] -= n;
      const k = place.get(kind)!;
      if (m.wish === 'first' || (leaving && kind.port) || urgent(kind)) working[k].splice(first[k]++, 0, m);
      else working[k].push(m);
      beds += kind.beds ?? 0;
    }
  }

  /** power wanted by machines that have a crew but stand dark */
  let wanted = 0;
  const needOf = (good: Good, on: number[]): number => {
    if (good === power) return kinds.reduce((sum, kind, k) => sum + (kind.powerKw ?? 0) * on[k], c.people * good.eachPersonNeeds + wanted);
    if (good.whenShort.rule !== 'machinesBreak') return c.people * good.eachPersonNeeds;
    // An ordinary month: steady wear, plus the average cost of breakdowns.
    return kinds.reduce((sum, kind, k) => sum + (kind.partsEachMonth ? on[k] * (kind.partsEachMonth + averageRepair * (kind.breaksTimes ?? 1)) : 0), 0);
  };
  // Whoever has no bed, is ill or is out exploring cannot work. A good commander gets a little more out of everybody else.
  const most = Math.floor(Math.min(c.people - peopleOut(data, c) - illIn(c), beds) * data.settings.work.handsTimes + TINY);
  const job = { kinds, ready: working.map(list => list.length), first, people: c.people, hands: most, goods: data.goods, power, stores: c.stores, wire: c.wire, upTime, freePower, needOf };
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
        if (kind.port && !leaving) {
          idle.push({ machine, why: 'spare' });
          continue;
        }
        if (kind.powerKw && crew <= hands && !morePower) {
          hands -= crew;
          // A cannon that has no power to send away is no shortage.
          if (!kind.beams) wanted += kind.powerKw;
          idle.push({ machine, why: 'noPower' });
          continue;
        }
        const enough = makes.length > 0 && makes.every(g => {
          const { local, localMost } = madeNow(job, g, on);
          return local >= localMost - TINY;
        });
        idle.push({ machine, why: enough ? 'spare' : 'noWorkers' });
      }
    });
  }

  const flows: Record<string, Flow> = {};
  for (const good of data.goods) {
    const { need, local, fromEarth } = madeNow(job, good, on);
    flows[good.id] = share(good, need, local, fromEarth, good === power ? EMPTY : c.stores[good.id]);
  }
  return { flows, running: working.flat(), idle, jobs: most - handsLeft, hands: most, beds };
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

/** What comes from another world goes in first: a full store gives up what was made here to let it in. Returns what did not fit. */
export function landInStore(store: Stock, room: number, amount: number): number {
  const over = store.earth + store.local + amount - room;
  if (over > 0) store.local = tidy(Math.max(0, store.local - over));
  return addToStore(store, room, 'earth', amount);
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
  if (!world.peopleLiveHere) return;
  spreadSickness(data, s, world, c);
  if (c.people === 0) return;

  supplyLine(data, s, world, c);
  const plan = planMonth(data, c, s.month);
  c.idleNow = plan.idle.map(i => i.machine.id);
  dig(data, world, c, plan);
  digVeins(data, s, world, c, plan.running);
  seaWork(data, s, world, c, plan);
  c.shortNow = data.goods.filter(g => plan.flows[g.id].missing > plan.flows[g.id].need * ENOUGH || plan.idle.some(i => i.why === 'noPower' && !cargoOf(data, i.machine.cargo).beams && g.whenShort.rule === 'machinesStop')).map(g => g.id);
  for (const good of data.goods) {
    if (good.whenShort.rule !== 'peopleDie') continue;
    const flow = plan.flows[good.id];
    useStores(world, c, good, flow);
  }
  wearAndBreak(data, s, world, c, plan);
  peopleGoShort(data, s, world, c, plan);
  if (c.people > 0) iceWork(data, s, world, c, plan);
  moodMonth(data, s, world, c, plan);
}

/** A world close to Earth gets what it lacks every month, for money. If the company has none, nothing comes. */
function supplyLine(data: GameData, s: GameState, world: World, c: Colony): void {
  const line = world.supplyLine;
  if (!line) return;
  if (s.cash <= 0) {
    if (s.monthsBelowZero <= 1) tell(s, 'bad', `Nobody is paying for ${townName(world)}`, `Your cash is below zero, so no supplies went to ${townName(world)} this month. The crew lives from its stores.`, true);
    return;
  }
  let bill = 0;
  for (const good of data.goods) {
    const price = line.priceMillions[good.id];
    if (price === undefined) continue;
    const store = c.stores[good.id];
    // On top of what is always kept, it brings what broken buildings are waiting for.
    const repairs = good.whenShort.rule === 'machinesBreak' ? c.machines.reduce((n, m) => n + (m.repair?.tonnes ?? 0), 0) : 0;
    const kept = Math.max(line.keeps[good.id] ?? 0, c.people * good.eachPersonNeeds * line.monthsKept) + repairs;
    // A part of some goods can only come from Earth, however much is made here.
    let wanted = Math.max(kept - store.earth - store.local, (kept * (100 - good.localAtMostPercent)) / 100 - store.earth);
    if (wanted <= 0) continue;
    const room = world.stores[good.id] ?? 0;
    const cheap = line.partner?.priceMillions[good.id];
    if (line.partner && cheap !== undefined) {
      // The partner world gives what it can spare, and only the rest has to come all the way from Earth.
      const got = takeGoods(data, s, line.partner.world, good, Math.min(wanted, (kept * good.localAtMostPercent) / 100 - store.local, room - store.earth - store.local), line.partner.leavesMonths);
      addToStore(store, room, 'local', got);
      bill += got * cheap;
      c.freight = { ...c.freight, [good.id]: tidy(got / wanted) };
      wanted -= got;
      if (wanted < 0.01) continue;
    }
    // While nobody may launch from Earth, the crew lives from its stores.
    if (!data.settings.pads.open) continue;
    bill += (wanted - landInStore(store, room, wanted)) * price;
  }
  moveMoney(s, `Supplies for ${world.name}`, -cents(bill), 'cost');
}

/** What the supply line costs in an ordinary month: everything that is not made here. */
export function supplyBill(data: GameData, world: World, c: Colony, month: number): number {
  const line = world.supplyLine;
  if (!line || c.people === 0) return 0;
  const { flows } = planMonth(data, c, month);
  // The partner will probably send as much as last month. A new crew counts on nothing.
  const price = (id: string) => {
    const usual = line.priceMillions[id] ?? 0;
    const cheap = line.partner?.priceMillions[id];
    const share = cheap === undefined ? 0 : c.freight?.[id] ?? 0;
    const dear = data.settings.pads.open ? usual : 0;
    return share > 0 ? dear * (1 - share) + cheap! * share : dear;
  };
  return cents(data.goods.reduce((sum, g) => sum + (flows[g.id].need - flows[g.id].made) * price(g.id), 0));
}

/** What the yards need for their next ships. Nothing else may use it. */
export function keptForShips(data: GameData, c: Colony): Record<string, number> {
  const kept: Record<string, number> = {};
  for (const m of c.machines) {
    const port = m.spot === null ? undefined : cargoOf(data, m.cargo).port;
    for (const [id, n] of Object.entries(port?.uses ?? {})) kept[id] = (kept[id] ?? 0) + n * port!.each;
  }
  return kept;
}

/** Mines dig, fuel works brew and factories build. Factories also leave alone what is thrown to another world this month. */
function dig(data: GameData, world: World, c: Colony, plan: Plan): void {
  const kept = keptForShips(data, c);
  /** a train has less room than a town */
  const most = (id: string) => (world.rolls?.of === id ? world.rolls.room : data.materials.find(x => x.id === id)!.most);
  for (const m of plan.running) {
    const { throws, burns } = cargoOf(data, m.cargo);
    for (const [id, n] of Object.entries(throws?.uses ?? {})) kept[id] = (kept[id] ?? 0) + n;
    for (const [id, n] of Object.entries(burns ?? {})) c.materials[id] = tidy(Math.max(0, c.materials[id] - n));
  }
  for (const m of plan.running) {
    const kind = asBuilt(data, m);
    let share = 1;
    for (const [id, n] of Object.entries(kind.usesUp ?? {})) share = Math.max(0, Math.min(share, (c.materials[id] - (kept[id] ?? 0)) / n));
    if (!kind.digs || share === 0) continue;
    for (const [id, n] of Object.entries(kind.usesUp ?? {})) c.materials[id] = tidy(c.materials[id] - n * share);
    for (const [id, n] of Object.entries(kind.digs)) c.materials[id] = tidy(Math.min(most(id), c.materials[id] + n * share));
  }
}

/** Sickness jumps from one building to others of its kind standing beside it. */
function spreadSickness(data: GameData, s: GameState, world: World, c: Colony): void {
  for (const m of c.machines) if (m.hitBy && m.outUntil <= s.month) m.hitBy = null;
  for (const e of s.events) {
    const { hits, name } = eventOf(data, e.id);
    if (!hits) continue;
    const sick = c.machines.filter(m => m.hitBy === e.id && m.spot !== null);
    for (const m of c.machines) {
      if (m.cargo !== hits.cargo || m.spot === null || m.hitBy || !sick.some(x => beside(world, x.spot!).includes(m.spot!))) continue;
      if (!happens(hits.spreadPercent, s.luck, 'spreads', s.month, m.id)) continue;
      m.hitBy = e.id;
      m.outUntil = e.ends;
      tell(s, 'bad', `${name} has spread`, `It jumped to a ${midSentence(data, cargoOf(data, m.cargo).name)} standing beside a sick one.`, false);
    }
  }
}

function removeWornOut(data: GameData, s: GameState, world: World, c: Colony): void {
  const gone = c.machines.filter(m => wornOut(cargoOf(data, m.cargo), m, s.month));
  if (gone.length === 0) return;
  c.machines = c.machines.filter(m => !gone.includes(m));
  settle(data, world, c);
  for (const id of new Set(gone.map(m => m.cargo))) {
    const n = gone.filter(m => m.cargo === id).length;
    const kind = cargoOf(data, id);
    tell(s, 'bad', `Worn out ${onOrIn(world)}`, `${n} ${n === 1 ? kind.name.toLowerCase() : kind.plural.toLowerCase()} reached the end of ${n === 1 ? 'its' : 'their'} life. Only a new ship can replace ${n === 1 ? 'it' : 'them'}.`, false);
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
    const kind = asBuilt(data, m);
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
    if (!kind.partsEachMonth || !happens(risk * (kind.breaksTimes ?? 1) * breaksIn(world, c, m.spot), s.luck, 'breaks', s.month, m.id)) continue;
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
    else if (tonnes > small.tonnes) tell(s, 'bad', `Serious breakdown ${onOrIn(world)}`, `A ${name} is out for ${months} months. The repair used ${tonnes} t of ${good.name.toLowerCase()}.`, false);
    else tell(s, 'plain', `Breakdown ${onOrIn(world)}`, `A ${name} is out for ${months} ${months === 1 ? 'month' : 'months'}.`, false);
  }
  const newlyStuck = stuck.filter(m => justBroke.has(m)).length;
  if (newlyStuck > 0) {
    const names = [...new Set(stuck.map(m => midSentence(data, cargoOf(data, m.cargo).name)))].join(', ');
    tell(s, 'bad', `No ${good.name.toLowerCase()} ${onOrIn(world)}`, `${stuck.length} broken ${stuck.length === 1 ? 'machine' : 'machines'} cannot be mended (${names}). They stay broken until more parts arrive or are made.`, stuck.length === newlyStuck);
  }
}

/**
 * Hands out spare parts to the broken machines: first to those whose good this world cannot make
 * enough of without them, then to the most important. The look ahead mends in the same order.
 */
export function mendBroken(data: GameData, parts: Good, c: Colony): { machine: Machine; tonnes: number; months: number; mended: boolean }[] {
  const { energy: power, averageRepair } = knownAbout(data);
  const kindOf = (m: Machine) => asBuilt(data, m);
  const rank = (m: Machine) => (m.wish === 'first' ? -1 : m.wish === 'rest' ? 99 : kindOf(m).priority ?? 9);
  const waiting = c.machines.filter(m => m.repair && m.repair.tonnes > 0).sort((a, b) => rank(a) - rank(b));
  if (waiting.length === 0) return [];
  const able = c.machines.filter(m => m.spot !== null && m.wish !== 'rest' && !waiting.includes(m));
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
    const needed = waiting.findIndex(m => m.wish !== 'rest' && short.some(g => outputOf(kindOf(m), g) > 0));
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

/** Whether the clock stops for people in need. Always, but while Earth is silent every place says it once in half a year, and one place at a time. */
function stopsFor(s: GameState, world: World): boolean {
  const now = s.silence;
  if (!now) return true;
  const key = `${world.id}/people`;
  if ((now.warned[key] ?? -Infinity) > s.month - 6 || Object.values(now.warned).some(m => m > s.month - 3)) return false;
  s.silence = { ...now, warned: { ...now.warned, [key]: s.month } };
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
      tell(s, 'bad', `${without} of ${c.people} people ${world.of || world.town ? `${onOrIn(world)} ` : ''}have no ${good.name.toLowerCase()}`, s.quiet ? '' : `${whyShort(data, s, world, c, plan, good)} If this goes on, people start to die in ${monthName(data, deadline)}.`, stopsFor(s, world));
      continue;
    }
    const dead = Math.min(c.people, Math.ceil((without * rule.shareDyingPercent) / 100));
    c.people -= dead;
    c.deaths += dead;
    crewDeaths(data, s, world.id, dead, c.people, `${townName(world)} ran out of ${good.name.toLowerCase()}.`);
    tell(s, 'bad', `${dead} ${dead === 1 ? 'person has' : 'people have'} died ${onOrIn(world)}`, `They ran out of ${good.name.toLowerCase()}. ${c.people === 0 ? 'Nobody is left alive.' : `${c.people} ${c.people === 1 ? 'is' : 'are'} alive.`}`, c.people === 0 || stopsFor(s, world));
    if (c.people === 0 && (!world.independence || s.passed.some(p => p.world === world.id))) {
      changeConfidence(s, -data.investors.bad.smallCrewDied, `Everyone ${onOrIn(world)} died`);
      tell(s, 'bad', `Nobody is left ${onOrIn(world)}`, `The machines have stopped. ${s.quiet ? '' : whyColonyDied(data, s, world, c, plan, good.id, dead).slice(0, 2).join(' ')} You can send a new crew.`, true);
    } else if (c.people === 0) {
      s.outcome = {
        kind: 'colonyDied',
        month: s.month,
        title: `The ${world.name} colony has died`,
        why: s.quiet ? [] : whyColonyDied(data, s, world, c, plan, good.id, dead),
      };
    }
  }
}

/** Why the player cannot say who works in this building, or null. */
export function whyNotStaff(data: GameData, c: Colony | undefined, machine: string, wish: Wish | null): string | null {
  const m = c?.machines.find(x => x.id === machine);
  if (!m) return 'There is no such building.';
  if (m.spot === null) return 'It is still in its crate.';
  const kind = cargoOf(data, m.cargo);
  if (!kind.workers && !kind.powerKw) return 'It needs nobody and no power.';
  if (wish !== null && wish !== 'first' && wish !== 'rest') return 'There is no such wish.';
  return wish === 'rest' && kind.beds ? 'People live there, so it cannot rest.' : null;
}

/** Somebody is there to run it, or it runs by itself. */
export const isCrewed = (kind: Cargo, c: Colony, m: Machine) => !kind.workers || (c.people > 0 && !c.idleNow.includes(m.id));

/** The buildings that do research this month, as they work where they stand. */
export const thinkers = (data: GameData, c: Colony, month: number): Cargo[] =>
  c.machines.filter(m => cargoOf(data, m.cargo).thinks && m.spot !== null && !m.repair && m.outUntil <= month && isCrewed(cargoOf(data, m.cargo), c, m)).map(m => asBuilt(data, m));

/** What a world costs and earns each month. */
export function colonyMoney(data: GameData, world: World, c: Colony, month: number): { cost: number; income: number } {
  let income = 0;
  // The best of a kind earns in full, and the next ones less and less.
  const share: Record<string, number> = {};
  const earners = c.machines.filter(m => m.spot !== null && m.outUntil <= month && isCrewed(cargoOf(data, m.cargo), c, m)).map(m => asBuilt(data, m)).filter(k => k.earnsMillions).sort((a, b) => b.earnsMillions! - a.earnsMillions!);
  for (const kind of earners) {
    income += kind.earnsMillions! * (share[kind.id] ?? 1);
    share[kind.id] = (share[kind.id] ?? 1) * (kind.nextOneTimes ?? 1);
  }
  if (c.people === 0) return { cost: 0, income: cents(income) };
  return {
    cost: cents(world.upkeepMillions.fixed + world.upkeepMillions.perPerson * c.people),
    income: cents(income + world.earnsMillions.perPerson * Math.min(c.people, world.earnsMillions.firstPeople)),
  };
}

export function payForColony(data: GameData, s: GameState, world: World): void {
  const { cost, income } = colonyMoney(data, world, s.colonies[world.id], s.month);
  moveMoney(s, world.incomeName, income, 'income');
  moveMoney(s, `Supporting ${bodyName(data, world)}`, -cost, 'cost');
}
