// How the computer players plan a Mars launch: how many people, which buildings, on which rockets.
// They use the same helpers and the same actions a person has.
import {
  asBuilt, bedsIn, bestSpot, cargoOf, crates, finished, greatShip, loadTonnes, nextWindow, outlookAfter, packSupplies, planPrice, shipStats, standing, stillNeeds, tryTo, worldOf, worstLoss,
  type Cargo, type Cover, type Design, type GameData, type GameState, type Load, type RocketStats, type ShipPlan,
} from '../sim';

import { MOON } from './moon';

export const MARS = 'mars';

export interface FleetPlan {
  /** how much more Mars should make than its people need: 1.2 means a fifth more */
  margin: number;
  /** the most people it wants on Mars */
  people: number;
  /** false to rely on supplies from Earth */
  factories: boolean;
  /** power that still works in a dust storm, as a share of the need */
  stormPower: number;
  cover: Cover;
  /** below this many people it packs enough to outlast a lost ship */
  coverWhenSmall: number;
  /** false to look only at the ground and never at the neighbours, as a beginner might */
  goodSpots: boolean;
  /** true to listen to the warnings: a small town never hangs on one ship or one machine */
  safe: boolean;
  /** true to build things that are there for fun */
  fun: boolean;
}

interface Totals { beds: number; air: number; food: number; power: number; steady: number; use: number; parts: number; airBig: number }

/** What a dust storm leaves of the power of buildings that feel it. */
const IN_STORM: Record<string, number> = { solarField: 0.2, powerBank: 10 };
const steadyPower = (kind: Cargo) => (kind.makes?.power ?? 0) * (kind.exposedTimes === undefined ? 1 : Math.max(kind.stormAtLeast ?? 0, IN_STORM[kind.id] ?? 1));

/** What Mars will make when the next ship after this one could land. */
function totals(rules: GameData, s: GameState): Totals {
  const world = worldOf(rules, MARS);
  const until = nextWindow(world, s.month + 1) + world.travelMonths;
  const t: Totals = { beds: 0, air: 0, food: 0, power: 0, steady: 0, use: 0, parts: 0, airBig: 0 };
  const c = s.colonies[MARS];
  t.beds = bedsIn(rules, c) + crates(c).reduce((n, m) => n + (cargoOf(rules, m.cargo).beds ?? 0), 0);
  for (const m of c.machines) {
    const kind = asBuilt(rules, m);
    t.use += kind.powerKw ?? 0;
    if (kind.wearsOutAfterMonths && m.arrived + kind.wearsOutAfterMonths < until) continue;
    t.air += kind.makes?.air ?? 0;
    t.food += kind.makes?.food ?? 0;
    t.power += kind.makes?.power ?? 0;
    t.steady += steadyPower(kind);
    t.parts += kind.makes?.parts ?? 0;
    if (!kind.wearsOutAfterMonths) t.airBig += kind.makes?.air ?? 0;
  }
  return t;
}

/** The buildings that so many people need, the most urgent first. */
export function kitsFor(rules: GameData, s: GameState, people: number, plan: FleetPlan, first: boolean): string[] {
  const t = totals(rules, s);
  const kind = (id: string) => cargoOf(rules, id);
  const c = s.colonies[MARS];
  const taken = new Set(standing(c).map(m => m.spot));
  const free = (ground: string) => c.map.filter((g, i) => g === ground && !taken.has(i)).length;
  let ice = free('iceField');
  let high = free('highGround');
  let warm = free('warmGround');
  const list: string[] = [];
  const add = (id: string) => {
    list.push(id);
    t.use += kind(id).powerKw ?? 0;
  };
  const have = (id: string) => c.machines.filter(m => m.cargo === id).length + list.filter(x => x === id).length;
  /** true if it has been invented, and one more is allowed and wanted */
  const could = (id: string, most: number) => !first && plan.factories && !stillNeeds(rules, s, kind(id).needs) && have(id) < Math.min(most, kind(id).atMost ?? most);
  for (let beds = t.beds; beds < people;) {
    const deep = people - beds > 18 && could('undergroundHomes', 9) ? 'undergroundHomes' : 'habitat';
    add(deep);
    beds += kind(deep).beds!;
  }
  // Places that feed people and make them happy come before those that only feed them.
  let { food } = t;
  if (plan.fun && people >= 30 && could('fishPond', 2)) {
    add('fishPond');
    food += kind('fishPond').makes!.food;
  }
  let forests = 0;
  if (plan.fun && people >= 60 && could('glassForest', Math.floor(people / 60))) {
    add('glassForest');
    forests++;
    food += kind('glassForest').makes!.food;
  }
  let air = (plan.factories && !first ? t.airBig : t.air) + forests * kind('glassForest').makes!.air;
  while (air < people * (first ? 1 : plan.margin)) {
    if (ice === 0 && could('deepDrill', 9)) {
      add('deepDrill');
      air += kind('deepDrill').makes!.air;
    } else if (first || !plan.factories || ice === 0) {
      add('airMaker');
      air += 20;
    } else {
      add('waterPlant');
      air += 35;
      ice--;
    }
  }
  if (plan.factories && !first) {
    for (; food < people * plan.margin; food += kind('greenhouse').makes!.food * 1.2) add('greenhouse');
    if (could('printShop', 1)) add('printShop');
    if (people >= 30) for (let parts = t.parts; parts < people * 0.018 * plan.margin; parts += 1.3) add('workshop');
  }
  let { power, steady } = t;
  const need = () => people + t.use;
  // A small town must never hang on a single machine.
  const alone = plan.safe && !first && people < 45;
  let sources = c.machines.filter(m => cargoOf(rules, m.cargo).makes?.power).length;
  if (alone) for (let n = c.machines.filter(m => cargoOf(rules, m.cargo).makes?.air).length + list.filter(id => kind(id).makes?.air).length; n < 2; n++) add('airMaker');
  while (power < need() * 1.05 || steady < need() * plan.stormPower || (alone && sources < 2)) {
    sources++;
    const lacking = need() * 1.05 - power;
    // Warm ground first, then a small star for a big town. Batteries only help against storms.
    const best = warm > 0 && could('heatWell', 9) ? 'heatWell' : lacking > 220 && people >= 60 && could('fusionPlant', 2) ? 'fusionPlant' : lacking <= 0 && sources > 2 && could('powerBank', 9) ? 'powerBank' : null;
    if (best) {
      add(best);
      const gives = (kind(best).makes!.power ?? 0) * (best === 'heatWell' ? 3.5 : 1);
      if (best === 'heatWell') warm--;
      power += gives;
      steady += gives * (IN_STORM[best] ?? 1);
      continue;
    }
    const solar = !first && plan.factories && power < need() * 1.05 && (steady >= need() * plan.stormPower);
    add(solar ? 'solarField' : 'reactor');
    power += solar ? (high-- > 0 ? 60 : 40) : 100;
    steady += solar ? 8 : 100;
  }
  if (plan.factories && !first && people >= 16) for (let n = c.machines.filter(m => m.cargo === 'rover').length; n < (plan.fun ? 2 : 1); n++) list.push('rover');
  if (plan.fun && !first && people >= 20) {
    const count = (id: string) => c.machines.filter(m => m.cargo === id).length;
    for (let n = count('gardenDome'); n < Math.floor((people + 15) / 50); n++) list.push('gardenDome');
    if (people >= 40 && count('rescueStation') === 0) list.push('rescueStation');
    // One of these for each window, so that they never crowd out the people.
    const next = [['schoolHouse', 40], ['clinic', 40], ['steelworks', 60], ['townSquare', 75]].find(([id, from]) => people >= Number(from) && could(String(id), 1));
    if (next) add(String(next[0]));
    for (let n = count('lab'); n < Math.min(2, Math.floor((people + 10) / 40)); n++) add('lab');
    for (let n = count('clubHouse'); n < Math.floor((people + 5) / 25); n++) list.push('clubHouse');
  }
  return list;
}

/** Where each ship leaves from: undefined is Earth. */
type Slot = string | undefined;

/** Fits the people and buildings onto these ships. Null if they do not fit. */
function deal(rules: GameData, s: GameState, people: number, kits: string[], slots: Slot[]): ShipPlan[] | null {
  return dealInOrder(rules, s, people, kits, slots) ?? (slots.some(x => x) && slots.some(x => !x) ? dealInOrder(rules, s, people, kits, [...slots].reverse()) : null);
}

/** The first ships in the list carry the people. */
function dealInOrder(rules: GameData, s: GameState, people: number, kits: string[], slots: Slot[]): ShipPlan[] | null {
  const ships = slots.length;
  const all = new Map<Slot, Map<Design, RocketStats>>([...new Set(slots)].map(from => [from, new Map(s.designs.map(d => [d, shipStats(rules, s, worldOf(rules, MARS), { design: d.id, from })]))]));
  // A ship that a big project left us takes any drawing, so it says nothing about the others.
  const stats = all.get(slots[Math.max(0, slots.findIndex(x => !greatShip(rules, s, x)))])!;
  const world = worldOf(rules, MARS);
  const able = s.designs.filter(d => world.ship.mustHave.every(x => stats.get(d)!.can.includes(x)));
  const best = (ok: (d: Design) => boolean) => able.filter(ok).sort((a, b) => stats.get(b)!.carries - stats.get(a)!.carries)[0];
  const cabin = best(d => stats.get(d)!.seats > 0);
  const wide = best(d => stats.get(d)!.can.includes('big'));
  if (!cabin) return null;
  const big = kits.some(k => cargoOf(rules, k).big);
  let withSeats = 0;
  for (let seats = 0; seats < people && withSeats < ships; withSeats++) seats += all.get(slots[withSeats])!.get(cabin)!.seats;
  if (withSeats + (big ? 1 : 0) > ships || (big && !wide)) return null;
  const plans = Array.from({ length: ships }, (_, i) => {
    const d = i < withSeats ? cabin : wide ?? cabin;
    const own = all.get(slots[i])!.get(d)!;
    return { d, from: slots[i], load: {} as Load, own, room: own.carries };
  });
  const put = (id: string, ok: (p: (typeof plans)[0]) => boolean) => {
    const { tonnes } = cargoOf(rules, id);
    const p = plans.filter(x => x.room >= tonnes && ok(x)).sort((a, b) => b.room - a.room)[0];
    if (!p) return false;
    p.load[id] = (p.load[id] ?? 0) + 1;
    p.room -= tonnes;
    return true;
  };
  for (let i = 0; i < people; i++) if (!put('settler', p => p.own.seats > (p.load.settler ?? 0))) return null;
  const sorted = [...kits].sort((a, b) => Number(!!cargoOf(rules, b).big) - Number(!!cargoOf(rules, a).big) || cargoOf(rules, b).tonnes - cargoOf(rules, a).tonnes);
  for (const id of sorted) if (!put(id, p => !cargoOf(rules, id).big || p.own.can.includes('big'))) return null;
  return plans.filter(p => Object.keys(p.load).length > 0).map(p => ({ design: p.d.id, load: p.load, ...(p.from ? { from: p.from } : {}) }));
}

/** As many people as possible with everything they need. Null if nothing sensible can be sent. */
export function planFleet(rules: GameData, s: GameState, fromEarth: number, fromMoon: number, budget: number, plan: FleetPlan): ShipPlan[] | null {
  const own = finished(rules, s).filter(p => p.ship);
  const slots: Slot[] = [...own.map(p => p.id), ...Array<Slot>(fromMoon).fill(MOON), ...Array<Slot>(fromEarth).fill(undefined)];
  const ships = slots.length;
  if (ships === 0) return null;
  const world = worldOf(rules, MARS);
  const here = s.colonies[MARS].people;
  const first = here === 0;
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  /** a quick guess at the food to pack, so that the slow sums are done only for loads that might fit */
  const foodGuess = (people: number, kits: string[]) => {
    const made = totals(rules, s).food + kits.filter(k => k === 'greenhouse').length * cargoOf(rules, 'greenhouse').makes!.food;
    return Math.ceil((Math.max(0, people - made * 0.8) * (help - s.month)) / 30) + 2;
  };
  const build = (add: number, margin: number, exact: boolean, safe = false): ShipPlan[] | null => {
    const kits = kitsFor(rules, s, here + add, { ...plan, margin }, first);
    const dealt = deal(rules, s, add, kits, slots);
    if (!dealt) return null;
    const room = dealt.reduce((n, p) => n + shipStats(rules, s, world, p).carries - loadTonnes(rules, p.load), 0);
    if (room < foodGuess(here + add, kits) * 0.6 || planPrice(rules, s, dealt) > budget) return null;
    if (!exact) return dealt;
    // A small colony never hangs on a single ship.
    if (!first && here < plan.coverWhenSmall && dealt.length === 1 && fromEarth > 0 && ships > 1) dealt.push({ design: dealt[0].design, load: {} });
    let fleet = packSupplies(rules, s, world, dealt, here < plan.coverWhenSmall ? 'afterNext' : plan.cover);
    const short = () => Object.keys(fleet.wanted).some(id => (fleet.packed[id] ?? 0) < fleet.wanted[id]) || planPrice(rules, s, fleet.ships) > budget;
    // The very first ship can not always carry enough to outlast a lost one. A handful of people then take what fits.
    if (first && short() && !(add <= 5 && planPrice(rules, s, fleet.ships) <= budget)) return null;
    if (!first && short()) return null;
    const full = fleet.ships;
    if (safe && worstLoss(rules, s, world, full)) return null;
    const { runsOut } = outlookAfter(rules, s, world, full);
    return rules.goods.every(g => g.whenShort.rule === 'machinesBreak' || runsOut[g.id] === null || runsOut[g.id]! >= help || runsOut[g.id]! < s.month + world.travelMonths) ? full : null;
  };
  const most = Math.max(0, Math.min(plan.people - here, first ? 10 : 200, fromEarth * 40 + fromMoon * 120 + own.length * 40));
  // A careful player with a small town first looks for a fleet that may lose any one ship.
  const tries = [plan.margin, 1, 0.6].map(margin => ({ margin, safe: false }));
  if (plan.safe && !first && here < 45 && ships > 1) tries.unshift(...tries.map(t => ({ ...t, safe: true })));
  for (const { margin, safe } of tries) {
    let low = -1;
    let high = most + 1;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (build(middle, margin, false)) low = middle;
      else high = middle;
    }
    for (let add = low; add >= Math.max(0, low - 12); add -= 3) {
      const full = build(add, margin, true, safe);
      if (full && full.length && (add > 0 || most === 0 || margin <= 0.6)) return full;
    }
  }
  return null;
}

/** The first free square on ground that suits the building, or else on open ground, or else anywhere. */
function groundSpot(data: GameData, c: GameState['colonies'][string], cargo: string): number | null {
  const free = c.map.map((_, i) => i).filter(i => !c.machines.some(x => x.spot === i) && data.terrain.find(t => t.id === c.map[i])!.build);
  const likes = cargoOf(data, cargo).spots?.filter(r => r.on && !r.bad).map(r => r.on) ?? [];
  return free.find(i => likes.includes(c.map[i])) ?? free.find(i => c.map[i] === data.terrain[0].id) ?? free[0] ?? null;
}

/** A town with a steelworks builds what it lacks without waiting for a ship. */
export function makeAtHome(data: GameData, rules: GameData, s: GameState, plan: FleetPlan): void {
  const c = s.colonies[MARS];
  if (!standing(c).some(m => cargoOf(data, m.cargo).builds) && !finished(data, s).some(p => p.builds)) return;
  const wanted = kitsFor(rules, s, Math.min(plan.people, c.people + 20), plan, false).filter(id => cargoOf(data, id).kit);
  if (wanted.length > 0) tryTo(data, s, { do: 'make', world: MARS, cargo: wanted[0] });
}

/** Unpacks every crate. */
export function unpack(data: GameData, s: GameState, plan: FleetPlan): void {
  const world = worldOf(data, MARS);
  const c = s.colonies[MARS];
  if (c.people === 0) return;
  const rank = (id: string) => cargoOf(data, id).priority ?? 9;
  for (const m of crates(c).sort((a, b) => rank(a.cargo) - rank(b.cargo))) {
    const spot = plan.goodSpots ? bestSpot(data, world, c, m.cargo) : groundSpot(data, c, m.cargo);
    if (spot !== null) tryTo(data, s, { do: 'place', world: MARS, machine: m.id, spot });
  }
}
