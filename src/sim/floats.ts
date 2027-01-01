// Towns that hang from balloons. Everything that stands in such a town has a weight, and how much the balloons
// carry depends on how high it hangs. The player says how high it should be. The captain steers, and may leave
// that height when bad weather comes or when the air runs low. All numbers are under "floats" in worlds.json.
import { monthName } from './calendar';
import { planMonth } from './colony';
import { cargoOf, midSentence, onOrIn, worldOf } from './data';
import { changeConfidence } from './investors';
import { roll, wholeNumber } from './luck';
import { asBuilt, settle, standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Cargo, Colony, Effect, Floating, FloatRules, GameData, GameState, Load, Weather, World } from './types';

/** A new town hangs where the data says, and its captain may steer. */
export const freshFloats = (world: World): { floats?: Floating } =>
  world.floats ? { floats: { at: world.floats.start, goal: world.floats.start, captain: true, filling: false, sank: null, weather: null, next: 0 } } : {};

/** What a building weighs in the sky. Whatever is full of air weighs less than it did on the ship. */
export const weighs = (kind: Cargo) => kind.weighs ?? kind.tonnes;

export const weightOf = (data: GameData, world: World, c: Colony): number =>
  Math.round(c.machines.reduce((n, m) => n + weighs(cargoOf(data, m.cargo)), 0) + c.people * world.floats!.personTonnes);

/** What a ship would add to that. */
export const loadWeighs = (data: GameData, world: World, load: Load): number =>
  Math.round(Object.entries(load).reduce((sum, [id, n]) => {
    const kind = cargoOf(data, id);
    return sum + n * (kind.type === 'people' ? world.floats!.personTonnes : kind.type === 'machine' ? weighs(kind) : 0);
  }, 0));

/** The same game with this town at another height, to see what it would be like. */
export function asIfAt(s: GameState, worldId: string, at: number): GameState {
  const c = s.colonies[worldId];
  return c.floats!.at === at ? s : { ...s, colonies: { ...s.colonies, [worldId]: { ...c, floats: { ...c.floats!, at } } } };
}

/** Balloons that carry something today. */
const carriers = (data: GameData, c: Colony, month: number) => standing(c).filter(m => cargoOf(data, m.cargo).lifts && !m.repair && m.outUntil <= month);

/** The tonnes that the balloons carry at a height, today's weather included. */
export function liftAt(files: GameData, s: GameState, worldId: string, at = s.colonies[worldId].floats!.at): number {
  const rules = rulesFor(files, asIfAt(s, worldId, at), worldId);
  return liftOf(rules, worldOf(rules, worldId).floats!, s.colonies[worldId], s.month, at);
}
export const liftOf = (rules: GameData, floats: FloatRules, c: Colony, month: number, at: number): number =>
  Math.floor((floats.lifts + carriers(rules, c, month).reduce((n, m) => n + asBuilt(rules, m).lifts!, 0)) * floats.levels[at].lift * floats.liftTimes);

/** How many tonnes more the town could carry at the height the player wants, with every balloon mended. Negative if it is too heavy, and without end on solid ground. */
export function spareLift(rules: GameData, world: World, c: Colony): number {
  const { floats } = world;
  if (!floats || !c.floats) return Infinity;
  const all = standing(c).reduce((n, m) => n + (asBuilt(rules, m).lifts ?? 0), floats.lifts);
  return Math.floor(all * floats.levels[c.floats.goal].lift) - weightOf(rules, world, c);
}

/** What a town would weigh once these ships and those on their way have landed, and what it could carry with every balloon in place. Posts for masts are not counted. */
export function afterLanding(rules: GameData, s: GameState, world: World, loads: Load[]): { weighs: number; carries: number } | null {
  const c = s.colonies[world.id];
  const { floats } = worldOf(rules, world.id);
  if (!floats || !c.floats) return null;
  const all = [...loads, ...s.flights.filter(f => f.world === world.id).flatMap(f => f.ships.map(x => x.load))];
  const lifts = (id: string) => cargoOf(rules, id).lifts ?? 0;
  const hung = standing(c).reduce((n, m) => n + (asBuilt(rules, m).lifts ?? 0), floats.lifts);
  const packed = c.machines.filter(m => m.spot === null).reduce((n, m) => n + lifts(m.cargo), 0);
  const coming = all.reduce((n, load) => n + Object.entries(load).reduce((k, [id, x]) => k + x * lifts(id), 0), 0);
  return { weighs: weightOf(rules, world, c) + all.reduce((n, load) => n + loadWeighs(rules, world, load), 0), carries: Math.floor((hung + packed + coming) * floats.levels[c.floats.goal].lift) };
}

// ---------- what the height and the weather change ----------

const weatherOf = (floats: FloatRules, id: string): Weather => floats.weather.find(w => w.id === id)!;

/** The weather that is there today, if it reaches this height. */
function weatherHere(world: World, c: Colony, month: number): Weather | null {
  const now = c.floats?.weather;
  if (!now || now.starts > month || now.ends <= month) return null;
  const kind = weatherOf(world.floats!, now.id);
  return c.floats!.at >= kind.from && c.floats!.at <= kind.to ? kind : null;
}
/** What is in the sky of this town now or soon, for the screen and for the card "What now?". */
export function skyOf(data: GameData, s: GameState, worldId: string): { kind: Weather; starts: number; ends: number; here: boolean } | null {
  const world = worldOf(data, worldId);
  const c = s.colonies[worldId];
  const now = c.floats?.weather;
  return now ? { kind: weatherOf(world.floats!, now.id), starts: now.starts, ends: now.ends, here: !!weatherHere(world, c, s.month) } : null;
}

const floating = (base: GameData, s: GameState, worldId: string) => {
  const c = s.colonies[worldId];
  return c?.floats && c.people > 0 ? { c, world: worldOf(base, worldId) } : null;
};
export function floatEffects(base: GameData, s: GameState, worldId: string): Effect[] {
  const x = floating(base, s, worldId);
  return x ? [...x.world.floats!.levels[x.c.floats!.at].effects, ...(weatherHere(x.world, x.c, s.month)?.effects ?? [])] : [];
}
export function floatKey(base: GameData, s: GameState, worldId: string): string {
  const x = floating(base, s, worldId);
  return x ? `${x.c.floats!.at}${weatherHere(x.world, x.c, s.month)?.id ?? ''}` : '';
}

// ---------- what the player decides ----------

export function whyNotHeight(data: GameData, s: GameState, a: { world: string; level: number }): string | null {
  const world = data.worlds.find(w => w.id === a.world);
  const c = s.colonies[a.world];
  if (!world?.floats || !c?.floats) return 'That town does not float.';
  if (c.people === 0) return `Nobody lives ${onOrIn(world)} yet.`;
  return world.floats.levels[a.level] ? null : 'There is no such height.';
}
export function setHeight(s: GameState, a: { world: string; level: number; captain: boolean }): void {
  const c = s.colonies[a.world];
  c.floats = { ...c.floats!, goal: a.level, captain: a.captain, ...(a.captain ? {} : { filling: false }) };
}

// ---------- month by month ----------

/** In the morning the sky changes, and the town rises, falls or sinks by one level. */
export function floatMonth(data: GameData, s: GameState): void {
  for (const { id, floats } of data.worlds) {
    const c = s.colonies[id];
    if (!floats || !c.floats || c.people === 0) continue;
    const world = worldOf(data, id);
    changeWeather(data, s, world, c);
    const weight = weightOf(data, world, c);
    const { at, captain } = c.floats;
    if (weight > liftAt(data, s, id)) {
      sink(data, s, world, c, weight);
      continue;
    }
    if (captain) watchTheTanks(data, s, world, c);
    const to = captain ? captainsChoice(data, s, world, c, weight) : c.floats.goal;
    if (to > at && weight <= liftAt(data, s, id, at + 1)) c.floats = { ...c.floats, at: at + 1 };
    else if (to < at) c.floats = { ...c.floats, at: at - 1 };
  }
}

function changeWeather(data: GameData, s: GameState, world: World, c: Colony): void {
  const { gapLow, gapHigh, weather, warnMonths } = worldOf(rulesFor(data, s, world.id), world.id).floats!;
  let f = c.floats!;
  if (f.next === 0) f = { ...f, next: s.month + gapHigh };
  if (f.weather && f.weather.ends <= s.month) {
    const old = weatherOf(world.floats!, f.weather.id);
    tell(s, old.good ? 'plain' : 'good', `${old.name} on ${world.name}: over`, old.over, false);
    f = { ...f, weather: null, next: s.month + wholeNumber(gapLow, gapHigh, s.luck, 'weatherGap', s.month, world.id) };
  }
  if (!f.weather && weather.length > 0 && s.month >= f.next - warnMonths) {
    let left = roll(s.luck, 'weather', s.month, world.id) * weather.reduce((n, w) => n + w.often, 0);
    const kind = weather.find(w => (left -= w.often) < 0) ?? weather[0];
    const starts = Math.max(f.next, s.month + 1);
    f = { ...f, weather: { id: kind.id, starts, ends: starts + wholeNumber(kind.monthsLow, kind.monthsHigh, s.luck, 'weatherLength', s.month, world.id) } };
    tell(s, kind.good ? 'good' : 'plain', `${world.name}: ${midSentence(data, kind.name)} in ${monthName(data, starts)}`, kind.note, false);
  }
  c.floats = f;
}

/** Too heavy: it goes down one level. At the very bottom something has to go overboard. */
function sink(data: GameData, s: GameState, world: World, c: Colony, weight: number): void {
  const f = c.floats!;
  const first = f.sank === null || f.sank < s.month - 1;
  if (f.at > 0) {
    const below = world.floats!.levels[f.at - 1];
    const carries = liftAt(data, s, world.id);
    c.floats = { ...f, at: f.at - 1, sank: s.month };
    tell(s, 'bad', `${world.name} is sinking`, `The town weighs ${weight} t, and the balloons carry only ${carries} t up there. It is now in the ${midSentence(data, below.name)}. More balloons or less weight would help.`, first);
    return;
  }
  c.floats = { ...f, sank: s.month };
  // Homes and balloons are never cut loose. Next come things without which people die, then the last one of its kind.
  const vital = new Set(data.goods.filter(g => g.whenShort.rule === 'peopleDie').map(g => g.id));
  const rank = (kind: Cargo) => {
    const makes = Object.keys(kind.makes ?? {});
    if (makes.length === 0) return 0;
    if (c.machines.filter(m => m.cargo === kind.id).length > 1) return 1;
    return makes.some(g => vital.has(g)) ? 3 : 2;
  };
  const loose = (kind: Cargo) => !kind.beds && !kind.lifts;
  const list = c.machines.filter(m => loose(cargoOf(data, m.cargo))).sort((a, b) => rank(cargoOf(data, a.cargo)) - rank(cargoOf(data, b.cargo)) || weighs(cargoOf(data, b.cargo)) - weighs(cargoOf(data, a.cargo)) || (a.id < b.id ? -1 : 1));
  if (list.length === 0) return;
  c.machines = c.machines.filter(m => m !== list[0]);
  settle(data, world, c);
  const name = midSentence(data, cargoOf(data, list[0].cargo).name);
  changeConfidence(s, -data.investors.bad.smallCrewDied / 3, `A ${name} fell off ${world.name}`);
  tell(s, 'bad', `Overboard: a ${name}`, `${world.name} was so heavy that it sank to the very bottom of the clouds. To save themselves, the crew cut the ropes of a ${name}. It fell for twenty minutes.`, true);
}

/** Things without which people die, and which no supply ship brings: how much is made here in a month, and how long the store lasts. */
function tanks(files: GameData, s: GameState, worldId: string, at: number): { enough: boolean; months: number; full: boolean } {
  const then = asIfAt(s, worldId, at);
  const rules = rulesFor(files, then, worldId);
  const world = worldOf(rules, worldId);
  const c = s.colonies[worldId];
  const { flows } = planMonth(rules, c, s.month);
  let [enough, months, full] = [true, Infinity, true];
  for (const g of rules.goods) {
    if (g.whenShort.rule !== 'peopleDie' || world.supplyLine?.priceMillions[g.id] !== undefined) continue;
    const { need, made } = flows[g.id];
    const has = c.stores[g.id].earth + c.stores[g.id].local;
    if (made < need - 0.01) {
      enough = false;
      months = Math.min(months, has / (need - made));
    }
    if (has < Math.min((world.stores[g.id] ?? 0) * 0.8, need * 10)) full = false;
  }
  return { enough, months, full };
}

/** So many months of air have to be left. Going down takes time too. */
const LOW = 4;
function watchTheTanks(data: GameData, s: GameState, world: World, c: Colony): void {
  const f = c.floats!;
  const up = tanks(data, s, world.id, f.goal);
  if (!f.filling && !up.enough && up.months < LOW) c.floats = { ...f, filling: true };
  else if (f.filling && (up.enough || up.full)) c.floats = { ...f, filling: false };
}

/** The nearest height to the one that the player wants, out of bad weather, and not higher than the balloons can go. */
function captainsChoice(data: GameData, s: GameState, world: World, c: Colony, weight: number): number {
  const { goal, filling, weather } = c.floats!;
  const { levels } = world.floats!;
  let wanted = goal;
  if (filling) while (wanted > 0 && !tanks(data, s, world.id, wanted).enough) wanted--;
  const kind = weather && weather.starts - 1 <= s.month && weather.ends > s.month ? weatherOf(world.floats!, weather.id) : null;
  const bad = (l: number) => !!kind && !kind.good && l >= kind.from && l <= kind.to;
  if (!bad(wanted)) return wanted;
  const list = levels.map((_, l) => l).filter(l => !bad(l) && (l <= c.floats!.at || weight <= liftAt(data, s, world.id, l))).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || b - a);
  return list[0] ?? wanted;
}
