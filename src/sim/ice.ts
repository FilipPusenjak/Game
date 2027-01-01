// A town dug into ice. Its map is a slice, seen from the side: the top row lies under the open sky, and every row
// below is deeper. The sky is full of radiation, and ice keeps it out, so deeper is safer. But every room has to be
// melted first, and every level down needs more power. All numbers are under "ice" in worlds.json.
import { addToStore, planMonth, type Plan } from './colony';
import { crewDeaths } from './crew';
import { onOrIn, townName, worldOf } from './data';
import { changeConfidence } from './investors';
import { roll, wholeNumber } from './luck';
import { asBuilt, beside, standing } from './map';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Cargo, Colony, Effect, GameData, GameState, IceRules, Icy, Machine, World } from './types';

const tenth = (x: number) => Math.round(x * 10) / 10;

// ---------- the slice ----------

/** How deep a square lies: 0 is the top. */
export const depthAt = (world: World, spot: number): number => Math.floor(spot / world.map.wide);
const kindOf = (rules: IceRules, ground: string) => rules.kinds.find(k => k.id === ground);
/** What the walls of a room are made of, once it has been melted. */
const wallsOf = (world: World, c: Colony, spot: number) => world.ice?.kinds.find(k => k.becomes === c.map[spot]);
/** How much more often machines break in this room. */
export const breaksIn = (world: World, c: Colony, spot: number | null): number => (spot === null ? 1 : wallsOf(world, c, spot)?.breaksTimes ?? 1);
/** How much of the radiation of its level still gets into this room. */
export const wallsKeep = (world: World, c: Colony, spot: number): number => wallsOf(world, c, spot)?.shieldTimes ?? 1;
/** Whether there is still solid ice on this square. */
export const isSolid = (world: World, c: Colony, spot: number): boolean => !!kindOf(world.ice!, c.map[spot]);

/** The ice and the few rooms that the first explorers left behind, and everything about them. */
export function freshIce(world: World, luck: string): { map: string[]; ice: Icy } | null {
  const rules = world.ice;
  if (!rules) return null;
  const { wide, shape } = world.map;
  const map: string[] = [];
  shape!.forEach((row, y) => {
    for (let x = 0; x < wide; x++) {
      const open = rules.floors[row[x]];
      if (open) {
        map.push(open);
        continue;
      }
      const here = rules.kinds.filter(k => y >= k.from && y <= k.to);
      const near = [map[y * wide + x - 1], map[(y - 1) * wide + x]].filter((k, i) => (i === 1 || x > 0) && here.some(h => h.id === k));
      const spot = `${world.id}/${y * wide + x}`;
      if (near.length > 0 && roll(luck, 'iceStays', 0, spot) * 100 < rules.staysPercent) {
        map.push(near[0]);
        continue;
      }
      let left = roll(luck, 'iceKind', 0, spot) * here.reduce((n, k) => n + k.often, 0);
      map.push((here.find(k => (left -= k.often) < 0) ?? here[0]).id);
    }
  });
  return { map, ice: { queue: [], done: 0, auto: false, hide: true, above: 0, dose: 0, ill: 0, storm: null, next: 1 } };
}

/** The deepest level that somebody has opened. */
export function deepest(world: World, c: Colony): number {
  for (let i = c.map.length - 1; i >= 0; i--) if (!isSolid(world, c, i)) return depthAt(world, i);
  return 0;
}

// ---------- the drills ----------

/** How many months of work a square is for one drill. */
export function workAt(world: World, c: Colony, spot: number): number {
  const rules = world.ice!;
  return tenth((kindOf(rules, c.map[spot])?.work ?? 0) * rules.levels[depthAt(world, spot)].work * rules.workTimes);
}

/** Squares that could be put on the list: solid, and beside a room that is open or will be open by then. */
export function canMelt(world: World, c: Colony): number[] {
  const { queue } = c.ice!;
  return c.map.map((_, i) => i).filter(i => isSolid(world, c, i) && !queue.includes(i) && beside(world, i).some(k => queue.includes(k) || !isSolid(world, c, k)));
}

const noIce = (data: GameData, s: GameState, id: string): string | null => {
  const world = data.worlds.find(w => w.id === id);
  const c = s.colonies[id];
  if (!world?.ice || !c?.ice) return 'There is no ice to live in.';
  return c.people === 0 ? 'Nobody is there to melt it yet.' : null;
};
export function whyNotMelt(data: GameData, s: GameState, a: { world: string; spot: number }): string | null {
  const no = noIce(data, s, a.world);
  if (no) return no;
  const world = worldOf(data, a.world);
  const c = s.colonies[a.world];
  if (c.ice!.queue.includes(a.spot)) return null;
  if (c.map[a.spot] === undefined) return 'That is off the map.';
  if (!isSolid(world, c, a.spot)) return 'This room is open already.';
  if (c.ice!.queue.length >= world.ice!.queue) return `Only ${world.ice!.queue} squares can wait for the drills.`;
  return canMelt(world, c).includes(a.spot) ? null : 'It is too far. Melt the ice beside an open room first.';
}
export function setMelt(data: GameData, s: GameState, a: { world: string; spot: number }): void {
  const c = s.colonies[a.world];
  const ice = c.ice!;
  if (!ice.queue.includes(a.spot)) {
    c.ice = { ...ice, queue: [...ice.queue, a.spot] };
    return;
  }
  // Whatever was only reached through this square goes too.
  const world = worldOf(data, a.world);
  const queue: number[] = [];
  for (const i of ice.queue) if (i !== a.spot && beside(world, i).some(k => queue.includes(k) || !isSolid(world, c, k))) queue.push(i);
  c.ice = { ...ice, queue, done: queue[0] === ice.queue[0] ? ice.done : 0 };
}
export const whyNotIceRules = noIce;
export function setIceRules(data: GameData, s: GameState, a: { world: string; auto: boolean; hide: boolean }): void {
  const c = s.colonies[a.world];
  c.ice = { ...c.ice!, auto: a.auto, hide: a.hide };
  c.ice = { ...c.ice, above: hidesAbove(worldOf(rulesFor(data, s, a.world), a.world), c, s.month) };
}

/** Work that the drills could do in a month, if all of them had people and power. */
export const drillsDo = (data: GameData, c: Colony): number => standing(c).reduce((n, m) => n + (m.repair || m.wish === 'rest' ? 0 : asBuilt(data, m).melts ?? 0), 0);

/** With a mayor or a foreman nobody has to ask the player what to melt. */
export const digsAlone = (s: GameState, worldId: string): boolean => !!s.colonies[worldId].ice?.auto || !!s.mayors[worldId];

/** Rooms that are open and empty, without those under the sky. */
export function freeRooms(data: GameData, world: World, c: Colony): number[] {
  const taken = new Set(standing(c).map(m => m.spot));
  return c.map.map((_, i) => i).filter(i => depthAt(world, i) > 0 && !taken.has(i) && !isSolid(world, c, i) && !!data.terrain.find(t => t.id === c.map[i])?.build);
}

/** What a good foreman melts next: one straight shaft down to the bottom, and then rooms where they are safe and quick to make. */
export function foremansIce(data: GameData, world: World, c: Colony): number | null {
  const list = canMelt(world, c);
  if (list.length === 0) return null;
  const bottom = world.map.deep - 1;
  const at = deepest(world, c);
  const middle = (world.map.wide - 1) / 2;
  // While there is nowhere to put what has landed, rooms come before the shaft.
  const room = freeRooms(data, world, c).length > c.machines.filter(m => m.spot === null).length;
  const worth = (i: number) => {
    const level = world.ice!.levels[depthAt(world, i)];
    const good = data.cargo.some(k => (k.spots ?? []).some(r => r.on === kindOf(world.ice!, c.map[i])!.becomes && !r.bad && k.onlyTo.includes(world.id)));
    const down = at < bottom && room ? (depthAt(world, i) > at ? 100 : 0) : 0;
    const shore = at === bottom && depthAt(world, i) === bottom ? 4 : 0;
    return down + shore - workAt(world, c, i) - level.radiation / 8 + (good ? 3 : 0) - Math.abs((i % world.map.wide) - middle) / 10;
  };
  return list.reduce((best, i) => (worth(i) > worth(best) ? i : best), list[0]);
}

/** The map as it will be in some months, if the drills work as they do now. */
export function iceLater(data: GameData, world: World, c: Colony, months: number): string[] {
  const then: Colony = { ...c, map: c.map.slice(), ice: { ...c.ice! } };
  let work = drillsDo(data, c) * months * 0.8;
  while (work > 0) {
    const [first, ...rest] = then.ice!.queue;
    const spot = first ?? foremansIce(data, world, then);
    if (spot === null) break;
    work -= workAt(world, then, spot);
    if (work >= 0) then.map[spot] = kindOf(world.ice!, then.map[spot])!.becomes;
    then.ice = { ...then.ice!, queue: rest };
  }
  return then.map;
}

/** The drills melt what is on the list. Every square becomes a room, and leaves some water behind. */
function melt(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  const rules = world.ice!;
  let work = plan.running.reduce((n, m) => n + (asBuilt(data, m).melts ?? 0), 0);
  let { queue, done } = c.ice!;
  const opened: number[] = [];
  const next = () => {
    if (queue.length > 0 || !digsAlone(s, world.id)) return;
    const spot = foremansIce(data, world, c);
    if (spot !== null) queue = [spot];
    c.ice = { ...c.ice!, queue };
  };
  next();
  while (work > 0 && queue.length > 0) {
    const left = workAt(world, c, queue[0]) - done;
    if (work < left - 1e-6) {
      done = tenth(done + work);
      break;
    }
    work -= Math.max(0, left);
    done = 0;
    const [spot, ...rest] = queue;
    queue = rest;
    const map = c.map.slice();
    map[spot] = kindOf(rules, map[spot])!.becomes;
    const before = deepest(world, c);
    c.map = map;
    c.ice = { ...c.ice!, queue };
    opened.push(spot);
    for (const [good, n] of Object.entries(rules.leaves)) addToStore(c.stores[good], world.stores[good] ?? 0, 'local', n);
    const level = depthAt(world, spot);
    if (level > before) {
      const last = level === world.map.deep - 1;
      tell(s, 'good', last ? `${world.name}: the drill is through` : `${world.name}: ${rules.levels[level].name.toLowerCase()}`, `${rules.levels[level].note} ${rules.levels[level].under}.`, last && !s.mayors[world.id]);
    }
    next();
  }
  c.ice = { ...c.ice!, queue, done };
  if (opened.length > 0 && queue.length === 0 && canMelt(world, c).length > 0) tell(s, 'plain', `The drills on ${world.name} have nothing to do`, 'Tap the ice beside an open room to say what they should melt next.', false);
}

// ---------- radiation ----------

/** How many times as much radiation there is this month. */
export const stormTimes = (world: World, c: Colony, month: number): number => {
  const storm = c.ice?.storm;
  return storm && month >= storm.starts && month < storm.ends ? world.ice!.storms.times : 1;
};
/** The radiation on a level on a quiet day. */
export const radiationOn = (world: World, level: number): number => tenth(world.ice!.levels[level].radiation * world.ice!.radiation.times);

/** While everybody hides, nobody works on the squares before this one. */
function hidesAbove(world: World, c: Colony, month: number): number {
  const { hide, storm } = c.ice!;
  if (!storm || month < storm.starts || month >= storm.ends || !hide) return 0;
  const first = world.ice!.levels.findIndex((_, l) => radiationOn(world, l) <= world.ice!.storms.hideAbove);
  // Nobody can hide below the deepest room.
  return Math.min(first < 0 ? world.map.deep : first, deepest(world, c)) * world.map.wide;
}

export interface Dose {
  /** what people get where they sleep, where they work, and on average */
  sleep: number;
  work: number;
  dose: number;
  /** how many in a hundred would be ill from it if it stayed like this */
  illPercent: number;
  dyingPercent: number;
}

/** What a month does to the people, with the buildings where they stand. */
export function doseOf(data: GameData, world: World, c: Colony, plan: Plan, month: number): Dose {
  const times = stormTimes(world, c, month);
  const here = (m: Machine, kind: Cargo) => radiationOn(world, depthAt(world, m.spot!)) * times * (kind.shield ?? 1) * wallsKeep(world, c, m.spot!);
  // The best beds are taken first. Whoever has none sleeps in the corridor at the top.
  const homes = standing(c).map(m => ({ m, kind: asBuilt(data, m) })).filter(x => x.kind.beds).map(x => ({ beds: x.kind.beds!, gets: here(x.m, x.kind) })).sort((a, b) => a.gets - b.gets);
  let left = c.people;
  let sleep = 0;
  for (const h of homes) {
    const n = Math.min(left, h.beds);
    sleep += n * h.gets;
    left -= n;
  }
  sleep = (sleep + left * radiationOn(world, 1) * times) / Math.max(1, c.people);
  // In a storm everybody puts a mattress on the floor of the deepest room.
  if (c.ice!.above > 0) sleep = Math.min(sleep, radiationOn(world, deepest(world, c)) * times);
  let busy = 0;
  let work = 0;
  for (const m of plan.running) {
    const kind = asBuilt(data, m);
    if (!kind.workers) continue;
    busy += kind.workers;
    work += kind.workers * here(m, kind);
  }
  const home = Math.max(0, c.people - busy);
  work = (work + home * sleep) / Math.max(1, busy + home);
  const dose = (sleep + work) / 2;
  const { safe, illEachPoint, illMost, deadly, dyingPercent } = world.ice!.radiation;
  return { sleep: tenth(sleep), work: tenth(work), dose: tenth(dose), illPercent: Math.round(Math.max(0, Math.min(illMost, (dose - safe) * illEachPoint))), dyingPercent: dose > deadly ? dyingPercent : 0 };
}

/** The same, for this month or for the worst day of a storm. */
export function doseNow(files: GameData, s: GameState, worldId: string, storm = false): Dose {
  const rules = rulesFor(files, s, worldId);
  const world = worldOf(rules, worldId);
  const c = s.colonies[worldId];
  if (!storm) return doseOf(rules, world, c, planMonth(rules, c, s.month), s.month);
  const then: Colony = { ...c, ice: { ...c.ice!, storm: { starts: s.month, ends: s.month + 1 } } };
  then.ice = { ...then.ice!, above: hidesAbove(world, then, s.month) };
  return doseOf(rules, world, then, planMonth(rules, then, s.month), s.month);
}

/** People get used to less radiation as slowly as they fall ill from more. */
function radiate(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  const now = doseOf(data, world, c, plan, s.month);
  const dose = tenth((c.ice!.dose + now.dose) / 2);
  const { safe, illEachPoint, illMost, deadly, dyingPercent } = world.ice!.radiation;
  const ill = Math.min(c.people, Math.round((c.people * Math.max(0, Math.min(illMost, (dose - safe) * illEachPoint))) / 100));
  const before = c.ice!.ill;
  c.ice = { ...c.ice!, dose, ill };
  if (ill > before && before === 0) tell(s, 'bad', `Radiation makes people ill ${onOrIn(world)}`, `${ill} of ${c.people} people cannot work. Homes and workplaces further down, or behind a wall of water, would help.`, !s.mayors[world.id]);
  if (dose <= deadly) return;
  const dead = Math.min(c.people, Math.ceil((c.people * dyingPercent) / 100));
  c.people -= dead;
  c.deaths += dead;
  c.ice = { ...c.ice!, ill: Math.min(c.people, ill) };
  crewDeaths(data, s, world.id, dead, c.people, `The radiation on ${world.name} was too strong.`);
  tell(s, 'bad', `${dead} ${dead === 1 ? 'person has' : 'people have'} died ${onOrIn(world)}`, `The radiation was too strong. ${c.people === 0 ? 'Nobody is left alive.' : `${c.people} ${c.people === 1 ? 'is' : 'are'} alive, and they need to go deeper.`}`, true);
  if (c.people === 0) changeConfidence(s, -data.investors.bad.smallCrewDied, `Everyone ${onOrIn(world)} died`);
}

/** What the drills and the radiation do in one real month. */
export function iceWork(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  if (!world.ice || !c.ice) return;
  melt(data, s, world, c, plan);
  radiate(data, s, world, c, plan);
}

/** On the first day of a month: storms are seen coming, begin and end. */
export function iceMonth(files: GameData, s: GameState): void {
  for (const { id, ice } of files.worlds) {
    const c = s.colonies[id];
    if (!ice || !c.ice) continue;
    const { storms } = ice;
    if (c.people === 0) {
      c.ice = { ...c.ice, dose: 0, ill: 0, storm: null, above: 0, next: s.month + storms.gapLow };
      continue;
    }
    const world = worldOf(rulesFor(files, s, id), id);
    let { storm, next } = c.ice;
    if (!storm && s.month >= next - storms.warnMonths) {
      storm = { starts: next, ends: next + wholeNumber(storms.monthsLow, storms.monthsHigh, s.luck, 'iceStorm', next, id) };
      tell(s, 'plain', `${storms.name} in ${storms.warnMonths} months`, storms.note, false);
    }
    if (storm && s.month >= storm.ends) {
      next = storm.ends + wholeNumber(storms.gapLow, storms.gapHigh, s.luck, 'iceGap', s.month, id);
      storm = null;
      tell(s, 'plain', `${townName(world)}: the sky is quiet again`, storms.over, false);
    }
    c.ice = { ...c.ice, storm, next };
    c.ice = { ...c.ice, above: hidesAbove(world, c, s.month) };
    if (c.ice!.queue.length === 0 && digsAlone(s, id)) {
      const spot = foremansIce(files, world, c);
      if (spot !== null) c.ice = { ...c.ice!, queue: [spot] };
    }
    if (storm?.starts === s.month) tell(s, 'bad', `${storms.name} ${onOrIn(world)}`, c.ice!.above > 0 ? `There is ${storms.times} times as much radiation. Everybody has gone below.` : `There is ${storms.times} times as much radiation, and everybody goes on working.`, false);
  }
}

// ---------- what depth changes ----------

const livedIn = (base: GameData, s: GameState, worldId: string) => {
  const c = s.colonies[worldId];
  return c?.ice && c.people > 0 ? { c, world: worldOf(base, worldId) } : null;
};
/** Lifts and pumps: the deeper the town, the more power everybody needs. */
export function iceEffects(base: GameData, s: GameState, worldId: string): Effect[] {
  const x = livedIn(base, s, worldId);
  const level = x ? deepest(x.world, x.c) : 0;
  const power = base.goods.find(g => g.whenShort.rule === 'machinesStop');
  return x && power && level > 1 ? [{ change: `${power.id}.eachPersonNeeds`, plus: tenth(10 * x.world.ice!.liftKw * (level - 1)) / 10 }] : [];
}
export function iceKey(base: GameData, s: GameState, worldId: string): string {
  const x = livedIn(base, s, worldId);
  return x ? `${deepest(x.world, x.c)}` : '';
}

/** What people think of it: how deep their homes are, who is ill, and nights on a mattress. */
export function iceReasons(data: GameData, world: World, c: Colony): { words: string; points: number }[] {
  const { ice } = world;
  if (!ice || !c.ice) return [];
  let [beds, sum] = [0, 0];
  for (const m of standing(c)) {
    const n = asBuilt(data, m).beds ?? 0;
    beds += n;
    sum += n * ice.levels[depthAt(world, m.spot!)].mood;
  }
  const list = beds > 0 ? [{ words: sum < 0 ? 'So much ice above their beds' : 'The view from their beds', points: sum / beds }] : [];
  if (c.ice.ill > 0) list.push({ words: `${c.ice.ill} ill from the radiation`, points: (-ice.radiation.mood * c.ice.ill) / c.people });
  if (c.ice.above > 0) list.push({ words: 'Everybody sleeps on the floor below', points: ice.storms.mood });
  return list;
}

/** What it costs to put people or a whole building on a square, for the helpers: radiation, and rooms that had to be melted. */
export function exposure(world: World, item: Cargo, spot: number, shield: number): number {
  if (!world.ice) return 0;
  const level = depthAt(world, spot);
  const people = (item.beds ?? 0) + 2 * (item.workers ?? 0);
  return (radiationOn(world, level) * shield * people) / 300 + (level > 0 ? 0.15 : 0);
}

/** Whether a building may stand on this level. */
export const levelFits = (world: World, item: Cargo, spot: number): boolean => !item.levels || !world.ice || (depthAt(world, spot) >= item.levels[0] && depthAt(world, spot) <= item.levels[1]);
export const levelWords = (world: World, item: Cargo): string => {
  const [from, to] = item.levels!;
  const name = (l: number) => world.ice!.levels[l].name.toLowerCase();
  return from === to ? name(from) : `between ${name(from)} and ${name(to)}`;
};

/** People who lie in bed and cannot work. */
export const illIn = (c: Colony): number => c.ice?.ill ?? 0;
