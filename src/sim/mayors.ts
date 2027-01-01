// Mayors. After the final test every town can get one, who does what the player would otherwise do there:
// unpack crates, build, order ships within a budget, set the town rules and lead the teams in small emergencies.
// A mayor uses the same helpers and the same rules as the player, and the player can step in at any time.
import { bestOrder, giveOrder, nextHour, onTheirOwn } from './alarms';
import { nextWindow, windowOpen } from './calendar';
import { cashAhead } from './cash';
import { buildingsWanted } from './newcomers';
import { planMonth } from './colony';
import { buysForTown } from './conditions';
import { forOthers } from './chain';
import { bodyOf, cargoOf, midSentence, onOrIn, worldOf } from './data';
import { addCrate, cargoFor, launch, planPrice, sentThisMonth, unload, whyNotLaunch } from './flights';
import { beamPlan, spareLight } from './beams';
import { spareLift, weighs } from './floats';
import { copyColony, copyGame } from './game';
import { roll } from './luck';
import { asBuilt, bedsIn, bestSpot, crates, overLand, placeAll, settle, spotWorth, standing } from './map';
import { moodReasons, moodTarget, setTownRule } from './mood';
import { tell } from './news';
import { forecast } from './outlook';
import { makeBuilding, whyNotMake } from './outposts';
import { freePads } from './pads';
import { portOf, shipStats, withYards, yardsOn } from './ports';
import { finished } from './projects';
import { feelsAt, pointsAt } from './heat';
import { depthAt, doseOf, iceLater, radiationOn } from './ice';
import { commonLand, usualRide } from './rails';
import { rocketStats } from './rockets';
import { calmRules, rulesFor } from './rules';
import { springsLeft } from './sea';
import { packSupplies } from './supplies';
import { sparePlastics } from './tankers';
import { townJobOf, withTowns } from './towns';
import type { Action, Cargo, Colony, GameData, GameState, Load, Mayor, MayorStyle, ShipPlan, World } from './types';

export const styleOf = (data: GameData, id: string): MayorStyle => data.mayors.styles.find(x => x.id === id)!;
const firstName = (m: Mayor) => m.name.split(' ')[0];

// ---------- choosing a mayor ----------

/** Who from this town would take the job in this way. The same person every time, so nobody can shop for a better name. */
export function candidate(data: GameData, s: GameState, worldId: string, style: string): { name: string; look: number } {
  const { names, families } = data.crew;
  const at = data.mayors.styles.findIndex(x => x.id === style);
  const taken = [...s.crew, ...Object.entries(s.mayors).filter(([id]) => id !== worldId).map(([, m]) => m)].map(p => p.name.split(' ')[0]);
  // Every style draws from its own part of the list, so the candidates of a town never share a name.
  const own = names.filter((n, i) => i % data.mayors.styles.length === at && !taken.includes(n));
  const pick = (list: string[], what: string) => list[Math.floor(roll(s.luck, what, 0, `${worldId}/${style}`) * list.length)];
  return { name: `${pick(own.length ? own : names, 'mayorName')} ${pick(families, 'mayorFamily')}`, look: Math.floor(roll(s.luck, 'mayorLook', 0, `${worldId}/${style}`) * 100000) };
}

type MayorWish = Omit<Extract<Action, { do: 'mayor' }>, 'do'>;

export function whyNotMayor(data: GameData, s: GameState, a: MayorWish): string | null {
  const world = data.worlds.find(w => w.id === a.world);
  if (!world || !s.colonies[a.world] || !world.peopleLiveHere) return 'There is no such place.';
  if (a.style === null) return s.mayors[a.world] ? null : 'There is no mayor there.';
  if (s.passed.length === 0) return 'Towns can have a mayor after the final test.';
  if (s.colonies[a.world].people === 0 && !s.flights.some(f => f.world === a.world)) return `Nobody lives ${onOrIn(world)}.`;
  if (!data.mayors.styles.some(x => x.id === a.style)) return 'Nobody like that wants the job.';
  if (!data.mayors.budgets.includes(a.budget)) return 'That is not one of the budgets.';
  return null;
}

export function setMayor(data: GameData, s: GameState, a: MayorWish): void {
  const { [a.world]: old, ...others } = s.mayors;
  if (a.style === null) {
    s.mayors = others;
    return;
  }
  const same = old?.style === a.style;
  // Somebody new looks around at once, and so does a mayor who may choose the town rules again.
  const curious = a.rules && (!same || !old.rules);
  const now: Mayor = { ...(same ? old : { style: a.style, ...candidate(data, s, a.world, a.style), since: s.month, ordered: 0, diary: [] }), budget: a.budget, calls: a.calls, rules: a.rules };
  s.mayors = { ...others, [a.world]: now };
  lookAfter(withTowns(data, s), s, a.world, curious);
}

/** The player set a town rule. The mayor leaves the rules alone from now on. */
export function playerRules(s: GameState, worldId: string): void {
  const m = s.mayors[worldId];
  if (m?.rules) s.mayors = { ...s.mayors, [worldId]: { ...m, rules: false } };
}

/** Remembers what a mayor did, for the player to read. */
function note(data: GameData, s: GameState, worldId: string, text: string): void {
  const m = s.mayors[worldId];
  s.mayors = { ...s.mayors, [worldId]: { ...m, diary: [...m.diary, { month: s.month, text }].slice(-data.mayors.diary) } };
}

// ---------- every month ----------

/** What the mayors do on the first day of a month, after ships and lorries have arrived. */
export function mayorsMonth(data: GameData, s: GameState): void {
  for (const id of Object.keys(s.mayors)) {
    const c = s.colonies[id];
    if (c.people === 0) {
      // A mayor waits for the first people, but not in an empty town.
      if (!s.flights.some(f => f.world === id)) setMayor(data, s, { world: id, style: null, budget: 0, calls: true, rules: true });
      continue;
    }
    lookAfter(data, s, id, s.month % data.mayors.rulesEveryMonths === 0);
  }
}

/** One look around the town: crates find a square, the steelworks gets an order, and the town rules are thought over. */
export function lookAfter(data: GameData, s: GameState, id: string, thinkOver: boolean): void {
  if (s.colonies[id].people === 0) return;
  unpack(data, s, id);
  goDeeper(data, s, id);
  keepWarm(data, s, id);
  if (!s.hold) makeSomething(data, s, id);
  if (thinkOver && s.mayors[id].rules) chooseRules(data, s, id);
}

/** Crates that came from somewhere are unpacked. What the player packed stays packed. */
function unpack(files: GameData, s: GameState, id: string): void {
  const data = calmRules(files, s, id);
  const world = worldOf(data, id);
  const c = s.colonies[id];
  const rank = (cargo: string) => cargoOf(data, cargo).priority ?? 9;
  const waiting = crates(c).filter(m => m.outUntil === 0).sort((a, b) => rank(a.cargo) - rank(b.cargo));
  for (const m of waiting) m.spot = bestSpot(data, world, c, m.cargo);
  if (waiting.length) settle(data, world, c);
}

/** Under the ice, homes and workplaces move out of the radiation as soon as there is a better room. One in a month. */
function goDeeper(files: GameData, s: GameState, id: string): void {
  const c = s.colonies[id];
  const data = calmRules(files, s, id);
  const world = worldOf(data, id);
  if (!world.ice || !c.ice || c.ice.dose <= world.ice.radiation.safe || c.machines.some(m => m.outUntil > s.month)) return;
  let best: { machine: string; spot: number; gain: number } | null = null;
  for (const m of standing(c)) {
    const kind = cargoOf(data, m.cargo);
    if (m.repair || (!kind.beds && !kind.workers) || (kind.levels && kind.levels[1] === 0) || radiationOn(world, depthAt(world, m.spot!)) <= world.ice.radiation.safe) continue;
    const without: Colony = { ...c, machines: c.machines.filter(x => x !== m) };
    const spot = bestSpot(data, world, without, m.cargo);
    if (spot === null || depthAt(world, spot) <= depthAt(world, m.spot!)) continue;
    const gain = spotWorth(data, world, without, m.cargo, spot) - spotWorth(data, world, without, m.cargo, m.spot!);
    if (gain > (best?.gain ?? 0.4)) best = { machine: m.id, spot, gain };
  }
  if (!best) return;
  const m = c.machines.find(x => x.id === best.machine)!;
  m.spot = best.spot;
  m.outUntil = s.month + data.settings.moving.monthsOut;
  settle(data, world, c);
  note(files, s, id, `Moved the ${midSentence(files, cargoOf(files, m.cargo).name)} deeper into the ice.`);
}

/** On frozen ground, whatever freezes or sinks moves to a better square. One in a month, and the weather does not count. */
function keepWarm(files: GameData, s: GameState, id: string): void {
  const c = s.colonies[id];
  const data = calmRules(files, s, id);
  const world = worldOf(data, id);
  if (!world.heat || !c.heat || c.machines.some(m => m.outUntil > s.month)) return;
  let best: { machine: string; spot: number; gain: number } | null = null;
  for (const m of standing(c)) {
    const kind = cargoOf(data, m.cargo);
    const feels = feelsAt(world.heat, kind, c.map[m.spot!], pointsAt(data, world, c, kind, m.spot!));
    if (m.repair || feels === 'fine') continue;
    const without: Colony = { ...c, machines: c.machines.filter(x => x !== m) };
    const spot = bestSpot(data, world, without, m.cargo);
    if (spot === null || spot === m.spot) continue;
    const gain = spotWorth(data, world, without, m.cargo, spot) - spotWorth(data, world, without, m.cargo, m.spot!);
    if (gain > (best?.gain ?? 0.4)) best = { machine: m.id, spot, gain };
  }
  if (!best) return;
  const m = c.machines.find(x => x.id === best.machine)!;
  m.spot = best.spot;
  m.outUntil = s.month + data.settings.moving.monthsOut;
  settle(data, world, c);
  note(files, s, id, `Moved the ${midSentence(files, cargoOf(files, m.cargo).name)} to where the ground is right for it.`);
}

/** A town that can make buildings makes what it lacks, or what the next people will need. */
function makeSomething(files: GameData, s: GameState, id: string): void {
  const data = calmRules(files, s, id);
  const c = s.colonies[id];
  const builds = finished(files, s).find(p => p.world === id && p.builds)?.builds ?? standing(c).map(m => cargoOf(data, m.cargo).builds).find(x => !!x);
  if (!builds) return;
  const kinds = cargoFor(data, s, worldOf(data, id)).filter(k => k.kit);
  if (kinds.length === 0 || c.materials[builds] < Math.min(...kinds.map(k => k.tonnes))) return;
  const style = styleOf(files, s.mayors[id].style);
  const draft = newDraft(files, s, id, kinds);
  const { supplyLine } = worldOf(data, id);
  draft.c.people += Math.max(0, Math.min(style.grows, (supplyLine ? supplyLine.mayorsCrew ?? 0 : style.upTo) - draft.c.people));
  meetNeeds(draft, style);
  if (draft.list.length === 0) extras(draft, style, 1);
  const [first] = draft.list;
  if (!first || whyNotMake(files, s, id, first)) return;
  makeBuilding(files, s, id, first);
  note(files, s, id, `Had a ${midSentence(files, cargoOf(files, first).name)} made here.`);
  unpack(files, s, id);
}

/** Tries every mix of town rules and takes the best: nobody goes short, the work gets done, and people are as happy as this mayor wants them. */
function chooseRules(files: GameData, s: GameState, id: string): void {
  const c = s.colonies[id];
  const goal = styleOf(files, s.mayors[id].style).moodGoal;
  let mixes: Record<string, string>[] = [{}];
  for (const r of files.townRules) mixes = mixes.flatMap(mix => r.options.map(o => ({ ...mix, [r.id]: o.id })));
  /** what a month looks like under these rules, once people feel like this */
  const under = (mix: Record<string, string>, mood: number) => {
    const as = { ...c, rules: mix, mood };
    const data = calmRules(files, { ...s, colonies: { ...s.colonies, [id]: as } }, id);
    const world = worldOf(data, id);
    const plan = planMonth(data, as, s.month);
    return { data, world, plan, mood: moodTarget(moodReasons(data, world, as, s.month, plan)) };
  };
  const worth = (mix: Record<string, string>) => {
    // Grumpy people work less, so what counts is the month when the mood has settled.
    const { data, world, plan, mood } = under(mix, under(mix, c.mood).mood);
    let sum = 0;
    for (const g of data.goods) {
      if (g.whenShort.rule === 'machinesBreak' || world.supplyLine?.priceMillions[g.id] !== undefined) continue;
      const { need, made, earth, crates: fromStore } = plan.flows[g.id];
      if (need > 0) sum -= 300 * Math.max(0, 1 - (made + earth - fromStore) / need);
    }
    for (const i of plan.idle) {
      if (i.why !== 'noWorkers') continue;
      const { workers = 0, beams } = cargoOf(data, i.machine.cargo);
      // While nobody stands at a cannon it is dark in another town.
      sum -= beams ? 40 : 3 * workers;
    }
    return sum + 2 * Math.min(mood, goal) + 0.25 * Math.max(0, mood - goal) - files.townRules.filter(r => mix[r.id] !== r.usual).length;
  };
  let best = c.rules;
  // Rules that change all the time make nobody happy, so a new mix has to be clearly better.
  let most = worth(c.rules) + 3;
  for (const mix of mixes) {
    const n = worth(mix);
    if (n > most) [best, most] = [mix, n];
  }
  const changed = files.townRules.filter(r => best[r.id] !== c.rules[r.id]);
  if (changed.length === 0) return;
  for (const r of changed) setTownRule(s, id, r.id, best[r.id]);
  note(files, s, id, `New town rules. ${changed.map(r => `${r.name}: ${r.options.find(o => o.id === best[r.id])!.name.toLowerCase()}`).join('. ')}.`);
}

// ---------- emergencies ----------

/** The mayor sends the teams, hour by hour, until it is over. */
export function leadTeams(data: GameData, s: GameState): void {
  const { world, id } = s.alarm!;
  for (let i = 0; i < 400 && s.alarm; i++) {
    if (s.alarm.teams < 1) {
      nextHour(data, s);
      continue;
    }
    const { spot, order } = bestOrder(data, s);
    giveOrder(data, s, spot, order);
  }
  note(data, s, world, `Led the teams. ${data.emergencies.find(e => e.id === id)!.over}.`);
}

/** The player leaves it to the people there. A mayor leads them well. Without one they do what they can. */
export function handOver(data: GameData, s: GameState): void {
  if (s.alarm && s.mayors[s.alarm.world]) leadTeams(data, s);
  else onTheirOwn(data, s);
}

// ---------- what a town lacks ----------

/** A town as it will be when the next ship lands, and what a mayor would add to it. */
interface Draft {
  files: GameData;
  data: GameData;
  /** the rules in every storm that can come */
  storms: GameData[];
  world: World;
  month: number;
  /** when help could come again after this ship, and when if that one is lost */
  until: number;
  after: number;
  c: Colony;
  /** what stands there already, and how many beds that is */
  stood: Set<string>;
  bedsNow: number;
  kinds: Cargo[];
  /** what was added, in order */
  list: string[];
  room: number;
  money: number;
  seats: number;
  big: boolean;
  /** what a tonne costs on top of the price of the thing itself */
  freight: number;
  /** buildings that the main job of the town makes better */
  favours: string[];
  /** how many of some buildings there have to be, because settlers were promised them */
  promised: Record<string, number>;
  /** kilowatts of light that no dish catches yet, and those that are still wanted somewhere */
  light: number;
  dark: number;
  /** tonnes of plastics a month that no shop needs yet */
  toMould: number;
  /** while everybody gets ready for the long silence: what this town should make for others */
  forOthers: Record<string, number> | null;
}

function promisedIn(files: GameData, s: GameState, id: string): Record<string, number> {
  const most: Record<string, number> = {};
  for (const x of buildingsWanted(files, s, id)) most[x] = (most[x] ?? standing(s.colonies[id]).filter(m => m.cargo === x).length) + 1;
  return most;
}

function newDraft(files: GameData, s: GameState, id: string, only?: Cargo[]): Draft {
  const data = calmRules(files, usualRide(s, worldOf(files, id)), id);
  const world = worldOf(data, id);
  const landing = s.month + world.travelMonths;
  const c = copyColony(s.colonies[id]);
  const stood = new Set(standing(c).map(m => m.id));
  const bedsNow = bedsIn(data, c);
  for (const f of s.flights) if (f.world === id) for (const { load } of f.ships) unload(data, world, c, load, f.lands);
  // Good ground beside a train is gone again next month.
  if (world.rolls) c.map = overLand(world, c.map, commonLand(world));
  // Rooms that will be open by then.
  if (world.ice) c.map = iceLater(data, world, c, world.travelMonths);
  placeAll(data, world, c);
  const until = world.windows.everyMonths > 1 ? nextWindow(world, s.month + 1) + world.travelMonths : landing + data.mayors.nearOrdersEveryMonths;
  // What wears out before help can come again is as good as gone.
  c.machines = c.machines.filter(m => {
    const lasts = cargoOf(data, m.cargo).wearsOutAfterMonths;
    return !lasts || m.arrived + lasts > until;
  });
  settle(data, world, c);
  const storms = files.events.filter(e => e.world === bodyOf(world) && e.effects.length > 0).map(e => rulesFor(files, { ...s, events: [{ id: e.id, ends: s.month + 1 }] }, id));
  const after = until + (world.windows.everyMonths > 1 ? world.windows.everyMonths : data.mayors.nearOrdersEveryMonths);
  return { files, data, storms, world, month: s.month, until, after, c, stood, bedsNow, kinds: only ?? cargoFor(data, s, world).filter(k => k.type === 'machine'), list: [], room: Infinity, money: Infinity, seats: 0, big: true, freight: 0, promised: promisedIn(files, s, id), favours: (townJobOf(files, s, id)?.effects ?? []).map(e => e.change.split('.')[0]), toMould: sparePlastics(files, s), forOthers: s.fleet.ready ? forOthers(files, s, id) : null, ...lightFor(files, s, id, c) };
}

/** Plastics that a moulding shop uses in a month. */
const eats = (d: Draft, k: Cargo) => (k.moulds ? k.burns?.[d.data.tankers.feeds] ?? 0 : 0);

/** Every dish has its cannon, and there is one more for the next one. */
function lightFor(files: GameData, s: GameState, id: string, c: Colony): { light: number; dark: number } {
  const one = Math.max(0, ...files.cargo.map(k => k.beams ?? 0));
  if (one === 0 || !files.worlds.some(w => w.rolls && s.colonies[w.id].people > 0)) return { light: 0, dark: 0 };
  const light = spareLight(files, s);
  if (!worldOf(files, id).rolls) return { light, dark: 0 };
  const { towns, most } = beamPlan(files, s);
  const waiting = Object.values(s.colonies).flatMap(x => x.machines.filter(m => m.spot === null)).reduce((n, m) => n + (cargoOf(files, m.cargo).catches ?? 0), 0);
  const coming = c.machines.filter(m => !s.colonies[id].machines.some(x => x.id === m.id && x.spot !== null)).reduce((n, m) => n + (cargoOf(files, m.cargo).beams ?? 0), 0);
  return { light, dark: towns.reduce((n, t) => n + t.could, 0) + waiting + one - most - coming };
}

interface Balance {
  need: number;
  makes: number;
  /** what is left of it in the worst storm */
  inStorm: number;
  /** what is left of it if the ship after this one is lost, because some machines wear out */
  lasting: number;
  sources: number;
}

/** What the town will need and make every month, for everything that no supply line brings. */
function balance(d: Draft): Map<string, Balance> {
  const out = new Map<string, Balance>();
  const { flows } = planMonth(d.data, d.c, d.month);
  const stand = standing(d.c);
  for (const g of d.data.goods) {
    // Whoever gets ready does not count on supply ships, except for what only the home world can grow.
    if (d.world.supplyLine?.priceMillions[g.id] !== undefined && !(d.forOthers && !d.files.silence.larder.includes(g.id) && d.kinds.some(k => k.makes?.[g.id]))) continue;
    const sum = (rules: GameData) => stand.reduce((n, m) => n + (asBuilt(rules, m).makes?.[g.id] ?? 0), 0);
    const own = g.whenShort.rule === 'machinesStop' ? d.c.people * g.eachPersonNeeds + stand.reduce((n, m) => n + (cargoOf(d.data, m.cargo).powerKw ?? 0), 0) : g.whenShort.rule === 'peopleDie' ? d.c.people * g.eachPersonNeeds : (flows[g.id].need * g.localAtMostPercent) / 100;
    const need = own + (d.forOthers?.[g.id] ?? 0);
    const makes = sum(d.data);
    const lasting = stand.reduce((n, m) => n + (m.arrived + (cargoOf(d.data, m.cargo).wearsOutAfterMonths ?? Infinity) > d.after ? asBuilt(d.data, m).makes?.[g.id] ?? 0 : 0), 0);
    out.set(g.id, { need, makes, lasting, inStorm: Math.min(makes, ...d.storms.map(sum)), sources: stand.filter(m => (cargoOf(d.data, m.cargo).makes?.[g.id] ?? 0) > 0).length });
  }
  return out;
}

/** Beds as the launch rules count them: what neighbours add to a home counts only once they stand there. */
const bedsFor = (d: Draft) => standing(d.c).reduce((n, m) => n + (d.stood.has(m.id) ? 0 : cargoOf(d.data, m.cargo).beds ?? 0), d.bedsNow);

const vital = (d: Draft, good: string) => d.data.goods.find(g => g.id === good)!.whenShort.rule !== 'machinesBreak';

interface Lack {
  good: string;
  /** which number of the balance is too small, by how much, and what share of the need there is */
  what: 'makes' | 'inStorm' | 'lasting';
  lacks: number;
  share: number;
}

/** The good that is furthest from enough, or null if there is enough of everything. */
function worstNeed(d: Draft, style: MayorStyle, tried: Set<string>): Lack | null {
  let worst: Lack | null = null;
  for (const [good, b] of balance(d)) {
    if (b.need <= 0 || tried.has(good)) continue;
    const goal = b.need * (vital(d, good) ? style.margin : 1);
    const offer = (makes: number, wanted: number, what: Lack['what']) => {
      const share = makes / wanted + (vital(d, good) ? 0 : 1);
      if (makes < wanted - 0.01 && (!worst || share < worst.share)) worst = { good, what, lacks: wanted - makes, share };
    };
    offer(b.makes, goal, 'makes');
    offer(b.inStorm, b.need * style.inStorm, 'inStorm');
    if (vital(d, good)) offer(b.lasting, b.need * style.lasting, 'lasting');
    // A small town never hangs on a single machine.
    if (vital(d, good) && b.sources === 1) offer(b.need * 0.99, b.need, 'makes');
  }
  return worst;
}

/** What a building costs over the years, with its flight, its crew and its power. */
function costOf(d: Draft, k: Cargo): number {
  const { months, tonneMillions, workerMillions, kilowattMillions } = d.data.mayors.buying;
  const again = k.wearsOutAfterMonths ? Math.max(1, months / k.wearsOutAfterMonths) : 1;
  return (k.priceMillions + k.tonnes * tonneMillions) * again + (k.workers ?? 0) * workerMillions + (k.powerKw ?? 0) * kilowattMillions;
}

/** In a town that floats there is always something left over, for a balloon that breaks. */
const SPARE = 15;
const fits = (d: Draft, k: Cargo) =>
  (k.catches ?? 0) <= d.light && eats(d, k) <= d.toMould && (!k.springFed || springsLeft(d.data, d.c) > 0) && (!d.world.floats || !!k.lifts || weighs(k) + SPARE <= spareLift(d.data, d.world, d.c)) && k.tonnes <= d.room && k.priceMillions + k.tonnes * d.freight <= d.money && (!k.big || d.big) && !k.scouts && (k.atMost === undefined || d.c.machines.filter(m => m.cargo === k.id).length < k.atMost);

/** Puts a building on its best square. Null if there is no free square. */
function tryOut(d: Draft, k: Cargo): (() => void) | null {
  const spot = bestSpot(d.data, d.world, d.c, k.id);
  if (spot === null) return null;
  addCrate(d.world, d.c, k.id, d.month + d.world.travelMonths);
  d.c.machines[d.c.machines.length - 1].spot = spot;
  settle(d.data, d.world, d.c);
  return () => {
    d.c.machines.pop();
    d.c.arrivals[k.id] -= 1;
    settle(d.data, d.world, d.c);
  };
}

function add(d: Draft, k: Cargo): boolean {
  if (!tryOut(d, k)) return false;
  d.list.push(k.id);
  d.light -= k.catches ?? 0;
  d.dark -= k.beams ?? 0;
  d.toMould -= eats(d, k);
  d.room -= k.tonnes;
  d.money -= k.priceMillions + k.tonnes * d.freight;
  return true;
}

/** The kind that brings the most for its price, as measured by "gain". Every kind is tried on its best square. */
function bestKind(d: Draft, kinds: Cargo[], gain: () => number, least = 0): Cargo | null {
  let best: Cargo | null = null;
  let most = 0;
  const before = gain();
  for (const k of kinds) {
    if (!fits(d, k)) continue;
    const undo = tryOut(d, k);
    if (!undo && k.levels) continue;
    if (!undo) return null;
    const more = gain() - before;
    undo();
    if (more > least && more / costOf(d, k) > most) [best, most] = [k, more / costOf(d, k)];
  }
  return best;
}

/** A town that floats gets balloons first, until it could carry one more big building. */
function keepAfloat(d: Draft): void {
  if (!d.world.floats) return;
  while (spareLift(d.data, d.world, d.c) < 2 * SPARE) {
    const k = bestKind(d, d.kinds.filter(x => x.lifts), () => spareLift(d.data, d.world, d.c));
    if (!k || !add(d, k)) return;
  }
}

/** A train gets drills first, until they dig a little more than the rails take. */
function keepRolling(d: Draft): void {
  const { rolls } = d.world;
  if (!rolls) return;
  const digs = () => standing(d.c).reduce((n, m) => n + (asBuilt(d.data, m).digs?.[rolls.of] ?? 0), 0);
  while (digs() < 1.2 * rolls.tonnes) {
    const k = bestKind(d, d.kinds.filter(x => x.digs?.[rolls.of]), digs);
    if (!k || !add(d, k)) return;
  }
}

/** A town in the ice always has two drills, and walls of water while too much radiation gets in. */
function keepDigging(d: Draft): void {
  if (!d.world.ice) return;
  const melts = () => standing(d.c).reduce((n, m) => n + (cargoOf(d.data, m.cargo).melts ?? 0), 0);
  while (melts() < 2) {
    const k = bestKind(d, d.kinds.filter(x => x.melts), melts);
    if (!k || !add(d, k)) break;
  }
  const shields = new Set(d.data.cargo.flatMap(k => (k.spots ?? []).filter(r => r.shieldTimes && r.beside).map(r => r.beside!)));
  const quiet = () => -doseOf(d.data, d.world, { ...d.c, ice: { ...d.c.ice!, storm: null, above: 0 } }, planMonth(d.data, d.c, d.month), d.month).dose;
  for (let i = 0; i < 2 && -quiet() > d.world.ice.radiation.safe; i++) {
    const k = bestKind(d, d.kinds.filter(x => shields.has(x.id)), quiet, 1);
    if (!k || !add(d, k)) break;
  }
}

/** Adds buildings until everybody has a bed, air, food, power and parts. False if something vital is still missing. */
function meetNeeds(d: Draft, style: MayorStyle): boolean {
  keepAfloat(d);
  keepRolling(d);
  keepDigging(d);
  while (bedsFor(d) < d.c.people) {
    const lacks = d.c.people;
    const k = bestKind(d, d.kinds.filter(x => x.beds), () => Math.min(lacks, bedsFor(d)));
    if (!k || !add(d, k)) return false;
  }
  const tried = new Set<string>();
  let fine = true;
  for (let i = 0; i < 60; i++) {
    const worst = worstNeed(d, style, tried);
    if (!worst) break;
    const { good, lacks, what } = worst;
    const now = () => balance(d).get(good)![what];
    const start = now();
    const k = bestKind(d, d.kinds.filter(x => (x.makes?.[good] ?? 0) > 0), () => Math.min(lacks, now() - start));
    if (k && add(d, k)) continue;
    tried.add(good);
    const b = balance(d).get(good)!;
    if (vital(d, good) && b.makes < b.need) fine = false;
  }
  return fine;
}

/** More people, a few at a time, each time with everything they need. Returns how many. */
function grow(d: Draft, most: number, style: MayorStyle): number {
  const { peopleAtATime } = d.data.mayors.buying;
  const person = d.data.cargo.find(k => k.type === 'people')!;
  let came = 0;
  while (came < most) {
    const n = Math.min(peopleAtATime, most - came, d.seats);
    const price = n * (person.priceMillions + person.tonnes * d.freight);
    if (n < 1 || d.room < n * person.tonnes || d.money < price) break;
    const before = { c: copyColony(d.c), list: d.list.slice(), room: d.room, money: d.money, seats: d.seats, light: d.light, dark: d.dark, toMould: d.toMould };
    d.c.people += n;
    d.room -= n * person.tonnes;
    d.money -= price;
    d.seats -= n;
    if (!meetNeeds(d, style)) {
      Object.assign(d, before);
      break;
    }
    came += n;
  }
  return came;
}

/** Things that make people happy, help the main job of the town, or make it safer. */
function extras(d: Draft, style: MayorStyle, most: number): number {
  let n = 0;
  const people = Math.max(1, d.c.people);
  const mood = () => moodTarget(moodReasons(d.data, d.world, d.c, d.month, planMonth(d.data, d.c, d.month)));
  for (const k of d.kinds) {
    while (n < most && d.c.machines.filter(m => m.cargo === k.id).length < (d.promised[k.id] ?? 0) && fits(d, k) && add(d, k)) n++;
  }
  const handsFor = (k: Cargo) => {
    const { hands, jobs } = planMonth(d.data, d.c, d.month);
    return hands - jobs >= (k.workers ?? 0);
  };
  while (n < most && mood() < style.moodGoal) {
    const k = bestKind(d, d.kinds.filter(x => x.cheers && (!x.workers || handsFor(x))), mood, 1);
    if (!k || !add(d, k)) break;
    n++;
  }
  const count = (id: string) => d.c.machines.filter(m => m.cargo === id).length;
  const sends = d.kinds.find(k => k.beams);
  const useful = d.kinds.filter(k => d.favours.includes(k.id)).filter(k => count(k.id) < (k.makes && Object.keys(k.makes).length ? Math.ceil(people / 12) : Math.ceil(people / 25)));
  // Under the ice the job is always the same: labs, docks, and wet labs once there is a dock.
  const has = (what: 'dives' | 'studies') => standing(d.c).some(m => cargoOf(d.data, m.cargo)[what]);
  const deep = d.world.ice ? d.kinds.filter(k => (k.dives && count(k.id) < Math.ceil(people / 30)) || (k.studies && has('dives') && count(k.id) < Math.ceil(people / 18)) || (k.thinks && !k.atMost && count(k.id) < (has('dives') && has('studies') ? Math.ceil(people / 14) : 1))).sort((a, b) => (b.dives ?? 0) - (a.dives ?? 0) || (b.studies ?? 0) - (a.studies ?? 0)) : [];
  // At a lake too: boats, a refinery for what they bring, and a station that sends it away. Every kind once, before any kind twice.
  const tons = (what: 'usesUp' | 'boats' | 'pours' | 'tidal') => (k: Cargo) => !!k[what];
  const wharf = !d.world.lake ? [] : ([['boats', 11], ['usesUp', 14], ['pours', 18], ['tidal', 14]] as const)
    .flatMap(([what, each]) => d.kinds.filter(tons(what)).map(k => ({ k, has: count(k.id), most: Math.ceil(people / each) })))
    .filter(x => x.has < x.most).sort((a, b) => a.has - b.has).map(x => x.k);
  // What the world itself asks for comes early. Everything else that helps once is for bigger towns.
  const early = (k: Cargo) => !!k.helpsHere && !!d.world.road?.steps.some(x => x.cargo === k.id);
  const once = d.kinds.filter(k => (k.helpsHere || k.teams) && (people >= 35 || early(k) || !!k.catches || !!k.moulds) && count(k.id) === 0);
  for (const k of [...(sends && d.dark > 0 ? [sends] : []), ...deep, ...wharf, ...useful, ...once]) {
    if (n >= most) break;
    if (!fits(d, k) || !handsFor(k)) continue;
    if (k.digsVein || k.beams || k.dives || k.studies || wharf.includes(k)) {
      // A mine is only worth it with everything it needs, and that is mostly power. So is a cannon that sends power away, and a dock.
      const before = { c: copyColony(d.c), list: d.list.slice(), room: d.room, money: d.money, light: d.light, dark: d.dark, toMould: d.toMould };
      if (add(d, k) && meetNeeds(d, style)) n++;
      else Object.assign(d, before);
      continue;
    }
    const undo = tryOut(d, k);
    if (!undo && k.levels) continue;
    if (!undo) break;
    const b = [...balance(d)].every(([good, x]) => !vital(d, good) || x.makes >= x.need);
    undo();
    if (b && add(d, k)) n++;
  }
  return n;
}

/** How well off the town would be, to compare one ship with another. */
function wellBeing(d: Draft, style: MayorStyle): number {
  let sum = 60 * Math.min(1, bedsFor(d) / Math.max(1, d.c.people));
  for (const [good, b] of balance(d)) {
    if (b.need <= 0) continue;
    const weight = vital(d, good) ? 100 : 25;
    sum += weight * Math.min(1, b.makes / b.need) + weight * 0.2 * Math.min(1, b.makes / (b.need * style.margin)) + weight * 0.3 * Math.min(1, b.inStorm / (b.need * style.inStorm));
    if (vital(d, good)) sum += 40 * Math.min(1, b.lasting / (b.need * style.lasting));
    if (vital(d, good) && b.sources > 1) sum += 10;
  }
  return sum + d.c.people * 3;
}

// ---------- ordering ships ----------

export type Order = { ships: ShipPlan[]; price: number; people: number; list: Load } | { why: string };

/** What a mayor would send for now, with the pads, yards and money that are left. */
function orderFor(files: GameData, s: GameState, id: string, others: number): Order {
  const m = s.mayors[id];
  const data = rulesFor(files, s, id);
  const world = worldOf(data, id);
  // A supply line brings food and parts, and there the crew stays as big as it is.
  const near = !!world.supplyLine;
  if (s.hold) return { why: 'Every ship is held back.' };
  // Bills go on after the ships have left, so the whole coming year has to be paid for, even if no new customer comes.
  const most = Math.min(m.budget, s.cash - data.mayors.leavesMillions, cashAhead(files, s).least.cash);
  if (most < 20) return { why: 'There is not enough cash.' };
  // Every other mayor who still has to choose gets a fair share of the pads.
  const free = slotsFor(files, s, world);
  if (free.length === 0) return { why: 'No launch pad is free.' };
  const slots = free.slice(0, Math.max(1, Math.min(data.mayors.buying.mostShips, Math.floor(free.length / (others + 1)))));
  const style = styleOf(data, m.style);

  const start = newDraft(files, s, id);
  const reserve = near ? 0 : supplies(data, s, world, [{ ...firstPlan(data, s, world, slots[0]), load: {} }], style).wanted;
  let extra = 0;
  let less = 0;
  for (let i = 0; i < 4; i++) {
    const draft = { ...start, c: copyColony(start.c), list: [] as string[] };
    const ships = fleet(files, s, draft, slots, style, reserve + extra, most - less, Math.max(0, Math.min(style.grows, (near ? world.supplyLine!.mayorsCrew ?? 0 : style.upTo) - draft.c.people)));
    if (ships.length === 0) return { why: 'The town has everything it needs.' };
    const packed = near ? { ships, wanted: 0, packed: 0 } : supplies(data, s, world, ships, style);
    const price = planPrice(data, s, packed.ships);
    const lacks = packed.wanted - packed.packed;
    if (i < 3 && lacks > 0) {
      extra += lacks + 1;
      continue;
    }
    if (price > most) {
      less += price - most + 1;
      continue;
    }
    const full = packed.ships.filter(x => Object.values(x.load).some(n => n > 0));
    const problem = full.length === 0 ? 'The town has everything it needs.' : whyNotLaunch(files, s, id, full);
    if (problem) return { why: problem };
    const list: Load = {};
    for (const x of full) for (const [k, n] of Object.entries(x.load)) if (n > 0) list[k] = (list[k] ?? 0) + n;
    return { ships: full, price, people: Object.entries(list).reduce((n, [k, x]) => n + (cargoOf(data, k).type === 'people' ? x : 0), 0), list };
  }
  return { why: 'There is not enough money for what the town needs.' };
}

/** Where ships could still leave from: a ship that a big project left us, then the yards, then Earth. */
function slotsFor(files: GameData, s: GameState, world: World): (string | undefined)[] {
  const gone = s.flights.filter(f => f.launched === s.month).flatMap(f => f.ships.map(x => x.from));
  const great = bodyOf(world) === files.worlds[0].id ? finished(files, s).filter(p => p.ship && !gone.includes(p.id)).map(p => p.id) : [];
  const yards = withYards(files, s).filter(w => w.id !== bodyOf(world)).flatMap(w => {
    const port = portOf(files, s, w.id)!;
    const ready = yardsOn(files, s, w.id).length - gone.filter(x => x === w.id).length;
    const enough = Math.min(...Object.entries(port.uses).map(([k, n]) => Math.floor(s.colonies[w.id].materials[k] / n)));
    return Array<string>(Math.max(0, Math.min(ready, enough))).fill(w.id);
  });
  return [...great, ...yards, ...freePads(s).map(() => undefined)];
}

function supplies(data: GameData, s: GameState, world: World, ships: ShipPlan[], style: MayorStyle) {
  const p = packSupplies(data, s, world, ships, style.cover);
  const sum = (x: Load) => Object.values(x).reduce((a, b) => a + b, 0);
  return { ships: p.ships, wanted: sum(p.wanted), packed: Object.entries(p.packed).reduce((n, [k, x]) => n + Math.min(x, p.wanted[k] ?? 0), 0) };
}

/** Drawings that can land there, each kind only once. */
function drawings(data: GameData, s: GameState, world: World, from: string | undefined) {
  const seen = new Set<string>();
  return s.designs.filter(d => {
    const parts = Object.values(d.build).join();
    if (seen.has(parts)) return false;
    seen.add(parts);
    return world.ship.mustHave.every(x => shipStats(data, s, world, { design: d.id, from }).can.includes(x));
  });
}
const firstPlan = (data: GameData, s: GameState, world: World, from: string | undefined): ShipPlan => ({ design: (drawings(data, s, world, from)[0] ?? s.designs[0]).id, ...(from ? { from } : {}), load: {} });

/** Loads one ship after another, each with the drawing that does the town the most good for its price. */
function fleet(files: GameData, s: GameState, draft: Draft, slots: (string | undefined)[], style: MayorStyle, reserve: number, money: number, people: number): ShipPlan[] {
  const { data, world } = draft;
  const person = data.cargo.find(k => k.type === 'people')!.id;
  const ships: ShipPlan[] = [];
  let now = draft;
  let left = money;
  let wanted = Math.max(0, people);
  slots.forEach((from, i) => {
    const port = from ? portOf(files, s, from) : undefined;
    let best: { d: Draft; plan: ShipPlan; worth: number; price: number; came: number } | null = null;
    const before = wellBeing(now, style);
    for (const design of drawings(data, s, world, from)) {
      const stats = shipStats(data, s, world, { design: design.id, from });
      const kept = i === 0 ? Math.min(reserve, stats.carries) : 0;
      if (stats.price > left) continue;
      const d: Draft = { ...now, c: copyColony(now.c), list: [], room: stats.carries - kept, money: left - stats.price - kept * 0.5, seats: stats.seats, big: stats.can.includes('big'), freight: port?.freightMillions ?? 0 };
      const fine = meetNeeds(d, style);
      const came = fine ? grow(d, wanted, style) : 0;
      if (fine) extras(d, style, 3);
      const load: Load = {};
      for (const id of d.list) load[id] = (load[id] ?? 0) + 1;
      if (came > 0) load[person] = came;
      const price = left - d.money;
      const risk = from && !port ? 0 : rocketStats(data, s, design.build).landRisk;
      const pays = (k: Cargo) => !!(k.digsVein || k.beams || k.moulds || k.boats || k.pours);
      const mines = d.list.filter(id => pays(cargoOf(data, id))).length;
      const worth = wellBeing(d, style) - before + d.list.length * 3 + mines * data.mayors.buying.mineWorth - price * 0.1 - risk;
      if (!best || worth > best.worth) best = { d, plan: { design: design.id, ...(from ? { from } : {}), load }, worth, price, came };
    }
    const b = best as { d: Draft; plan: ShipPlan; worth: number; price: number; came: number } | null;
    // A rocket has to be worth its price, unless the town cannot wait for the next one.
    const good = !!b && b.worth > 0 && Object.keys(b.plan.load).length > 0;
    if (!b || !(good || (i === 0 && (lacksSomething(now) || (reserve > 0 && runsShort(files, s, now)))))) return;
    ships.push(b.plan);
    now = b.d;
    left -= b.price;
    wanted -= b.came;
  });
  return ships;
}

const lacksSomething = (d: Draft) => bedsFor(d) < d.c.people || [...balance(d)].some(([good, b]) => vital(d, good) && b.makes < b.need);

/** Whether something would run out before the ship after this one could land. */
function runsShort(files: GameData, s: GameState, d: Draft): boolean {
  const { runsOut } = forecast(files, s, d.world, { flights: s.flights, months: d.until - s.month + 1 });
  return Object.values(runsOut).some(x => x !== null && x <= d.until);
}

/** The towns whose mayors want to buy something now, those that lack the most first. */
function buyers(files: GameData, s: GameState): string[] {
  const worst = (id: string) => {
    const d = newDraft(files, s, id);
    return Math.min(1, ...[...balance(d)].filter(([good, b]) => vital(d, good) && b.need > 0).map(([, b]) => Math.min(b.makes, b.lasting) / b.need));
  };
  const list = Object.keys(s.mayors).filter(id => buysForTown(s, id) && s.colonies[id].people > 0 && windowOpen(worldOf(files, id), s.month) && !sentAlready(files, s, id));
  return list.map(id => ({ id, worst: worst(id), people: s.colonies[id].people })).sort((a, b) => a.worst - b.worst || a.people - b.people || (a.id < b.id ? -1 : 1)).map(x => x.id);
}

function sentAlready(files: GameData, s: GameState, id: string): boolean {
  if (worldOf(files, id).windows.everyMonths === 1) return s.mayors[id].ordered > 0 && s.month - s.mayors[id].ordered < files.mayors.nearOrdersEveryMonths;
  return sentThisMonth(s, id);
}

/** At the end of a month with an open window the mayors send for what their towns need. The player has had the whole month to go first. */
export function mayorsBuy(files: GameData, s: GameState): Record<string, Order> {
  const done: Record<string, Order> = {};
  if (s.silence) return done;
  const list = buyers(files, s);
  list.forEach((id, i) => {
    const order = orderFor(files, s, id, list.length - 1 - i);
    done[id] = order;
    const world = worldOf(files, id);
    const near = world.windows.everyMonths === 1;
    s.mayors = { ...s.mayors, [id]: { ...s.mayors[id], ordered: s.month } };
    if ('why' in order) {
      if (!near) note(files, s, id, `Sent for nothing. ${order.why}`);
      return;
    }
    launch(files, s, id, order.ships);
    const words = loadInWords(files, order.list);
    note(files, s, id, `Sent for ${words}. It cost $${Math.round(order.price)}M.`);
    tell(s, 'plain', `${firstName(s.mayors[id])} has been shopping`, `The mayor ${ofTown(world)} sent for ${words}, for $${Math.round(order.price)}M.`, false);
  });
  return done;
}

/** What every mayor will send for if the player does nothing else this month. The game itself does not change. */
export function mayorsPlan(files: GameData, s: GameState): Record<string, Order> {
  const trial = copyGame(s);
  trial.quiet = true;
  return mayorsBuy(withTowns(files, trial), trial);
}

/** "of Port Ares", or "on the Moon" where there is only one town */
export const ofTown = (world: World): string => onOrIn(world).replace(/^in /, 'of ');

/** "8 people, a greenhouse and 2 homes" */
export function loadInWords(data: GameData, load: Load): string {
  const kinds = Object.entries(load).filter(([, n]) => n > 0).map(([id, n]) => ({ k: cargoOf(data, id), n }));
  const rank = { people: 0, machine: 1, supplies: 2 };
  const words = kinds.sort((a, b) => rank[a.k.type] - rank[b.k.type]).map(({ k, n }) => {
    if (k.type === 'supplies') return `${n} t of ${midSentence(data, k.plural)}`;
    if (k.type === 'people') return `${n} ${n === 1 ? 'person' : 'people'}`;
    if (n > 1) return `${n} ${midSentence(data, k.plural)}`;
    const name = midSentence(data, k.name);
    return name.endsWith('s') ? name : `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
  });
  return words.length < 2 ? words.join() : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
