// The ground of a world: which squares are ice or high ground, and what a
// building gains or loses from where it stands.
import { bodyOf, cargoOf, goesTo, midSentence } from './data';
import { comfortWith, warmUp } from './heat';
import { breaksIn, depthAt, exposure, levelFits, levelWords, wallsKeep } from './ice';
import { wholeNumber } from './luck';
import type { Cargo, Colony, GameData, Machine, SpotRule, World } from './types';

/** The squares that share a side with this one. */
export function beside(world: World, spot: number): number[] {
  const { wide, deep } = world.map;
  const x = spot % wide;
  const y = (spot - x) / wide;
  const out: number[] = [];
  if (y > 0) out.push(spot - wide);
  if (x < wide - 1) out.push(spot + 1);
  if (y < deep - 1) out.push(spot + wide);
  if (x > 0) out.push(spot - 1);
  return out;
}

/** Draws the map of a world. The same luck number always gives the same map. */
export function drawMap(data: GameData, world: World, luck: string): string[] {
  const { wide, deep, shape, around } = world.map;
  const sign = (i: number) => shape?.[(i - (i % wide)) / wide][i % wide] ?? '';
  const map: string[] = Array.from({ length: wide * deep }, (_, i) => world.heat?.floors[sign(i)] ?? (around && sign(i) === '.' ? around : data.terrain[0].id));
  const isFree = (i: number) => map[i] === data.terrain[0].id;
  const far = (i: number) => (i % wide) + (i - (i % wide)) / wide <= (wide + deep) / 2 - 3;
  let n = 0;
  const pick = (list: number[]) => list[wholeNumber(0, list.length - 1, luck, 'map', n++, world.id)];
  for (const usual of data.terrain) {
    const kind = world.map.ground ? { ...usual, ...(world.map.ground[usual.id] ?? { patches: 0 }) } : usual;
    const free = (i: number) => isFree(i) && (!kind.atTheBack || far(i));
    for (let p = 0; p < (kind.patches ?? 0); p++) {
      const size = wholeNumber(kind.tilesLow!, kind.tilesHigh!, luck, 'patch', p, `${world.id}/${kind.id}`);
      // Big patches start at the edge, so there is room to build in the middle.
      const all = map.map((_, i) => i).filter(free);
      const start = size > 2 ? all.filter(i => beside(world, i).length < 4 && beside(world, i).every(isFree)) : all.filter(i => beside(world, i).every(isFree));
      let at = pick(start.length ? start : all);
      const patch = [at];
      map[at] = kind.id;
      while (patch.length < size) {
        const edge = [...new Set(patch.flatMap(i => beside(world, i)))].filter(free);
        if (edge.length === 0) break;
        // Squares that touch the patch twice are likelier, which keeps it round.
        const round = edge.filter(i => beside(world, i).filter(k => patch.includes(k)).length > 1);
        at = pick(round.length ? round : edge);
        patch.push(at);
        map[at] = kind.id;
      }
    }
  }
  return map;
}

/** Whether anything can be built on a square. Beside a train there is only land that passes by. */
export const canBuildOn = (data: GameData, world: World, c: Colony, spot: number): boolean =>
  !!data.terrain.find(t => t.id === c.map[spot])?.build && (!world.rolls || Object.values(world.rolls.floors).includes(c.map[spot]));

/** Some buildings can stand only on certain ground, such as the shore of a lake. */
export const fitsGround = (item: Cargo, c: Colony, spot: number): boolean => !item.standsOn || item.standsOn.includes(c.map[spot]);

export const standing = (c: Colony) => c.machines.filter(m => m.spot !== null);
export const crates = (c: Colony) => c.machines.filter(m => m.spot === null);

/** Which rules hold for a building of this kind on this square. "stands" says what is built where. */
function rulesAt(world: World, c: Colony, stands: Map<number, string>, item: Cargo, spot: number): number[] {
  const ground = c.map[spot];
  const near = beside(world, spot);
  const holds = (r: SpotRule) =>
    (r.only === undefined || r.only === bodyOf(world)) &&
    (r.from === undefined || depthAt(world, spot) >= r.from) &&
    (r.to === undefined || depthAt(world, spot) <= r.to) &&
    (r.on === undefined || ground === r.on) &&
    (r.notOn === undefined || ground !== r.notOn) &&
    (r.beside === undefined || near.some(i => c.map[i] === r.beside || stands.get(i) === r.beside) || (r.beside === world.map.around && near.length < 4));
  return (item.spots ?? []).map((r, i) => (holds(r) ? i : -1)).filter(i => i >= 0);
}

const whatStands = (c: Colony) => {
  const stands = new Map<number, string>();
  for (const m of c.machines) if (m.spot !== null) stands.set(m.spot, m.cargo);
  return stands;
};

/** Works out again what every building gains from its neighbours. Call it whenever something moves. */
export function settle(data: GameData, world: World, c: Colony): void {
  const stands = whatStands(c);
  for (const m of c.machines) m.perks = m.spot === null ? '' : rulesAt(world, c, stands, cargoOf(data, m.cargo), m.spot).join();
  warmUp(data, world, c);
}

/** What a building of this kind would gain or lose on this square. */
export function perksAt(data: GameData, world: World, c: Colony, cargo: string, spot: number): SpotRule[] {
  const item = cargoOf(data, cargo);
  return rulesAt(world, c, whatStands(c), item, spot).map(i => item.spots![i]);
}

const known = new WeakMap<Cargo, Map<string, Cargo>>();

/** The building as it works where it stands: its kind, changed by its spot. */
export function asBuilt(data: GameData, m: Pick<Machine, 'cargo' | 'perks'>): Cargo {
  const base = cargoOf(data, m.cargo);
  let kinds = known.get(base);
  if (!kinds) known.set(base, (kinds = new Map()));
  let kind = kinds.get(m.perks);
  if (!kind) {
    const rules = m.perks === '' ? [] : m.perks.split(',').map(i => base.spots![Number(i)]);
    let times = rules.some(r => r.sheltered) ? 1 : Math.max(base.stormAtLeast ?? 0, base.exposedTimes ?? 1);
    let workers = base.workers ?? 0;
    let beds = base.beds ?? 0;
    let earns = base.earnsMillions ?? 0;
    let homeCheers = 0;
    let fun = 1;
    let lasts = 1;
    let lifts = base.lifts ?? 0;
    let guests = base.guestBeds ?? 0;
    const beams = base.beams;
    let shield = 1;
    for (const r of rules) {
      shield *= r.shieldTimes ?? 1;
      lifts *= r.liftsTimes ?? 1;
      guests *= r.guestsTimes ?? 1;
      times *= r.makesTimes ?? 1;
      workers += r.workers ?? 0;
      beds += r.beds ?? 0;
      earns *= r.earnsTimes ?? 1;
      homeCheers += r.cheers ?? 0;
      fun *= r.cheersTimes ?? 1;
      lasts *= r.lastsTimes ?? 1;
    }
    const makes: Record<string, number> = {};
    for (const good in base.makes) makes[good] = Math.round(base.makes[good] * times * 1000) / 1000;
    const digs: Record<string, number> = {};
    for (const id in base.digs) digs[id] = Math.round(base.digs[id] * times * 1000) / 1000;
    const vein = base.digsVein && { ...base.digsVein, times: Math.round(base.digsVein.times * times * 1000) / 1000, lastsMonths: Math.round(base.digsVein.lastsMonths * lasts) };
    kind = { ...base, homeCheers, ...(shield !== 1 ? { shield: Math.round(shield * 100) / 100 } : {}), ...(base.studies ? { studies: Math.round(base.studies * times * 100) / 100 } : {}), ...(base.melts ? { melts: Math.round(base.melts * times * 100) / 100 } : {}), ...(base.lifts ? { lifts: Math.round(lifts) } : {}), ...(base.guestBeds ? { guestBeds: Math.round(guests) } : {}), ...(beams ? { beams: Math.round(beams * times) } : {}), ...(vein ? { digsVein: vein } : {}), ...(base.cheers ? { cheers: { ...base.cheers, points: Math.round(base.cheers.points * fun * 10) / 10 } } : {}), digs, workers: Math.max(0, workers), beds: Math.max(0, beds), makes, ...(base.thinks ? { thinks: Math.round(base.thinks * times * 100) / 100 } : {}), earnsMillions: Math.round(earns * 100) / 100 };
    kinds.set(m.perks, kind);
  }
  return kind;
}

export function whyNotPlace(data: GameData, world: World, c: Colony, id: string, spot: number): string | null {
  const m = c.machines.find(x => x.id === id);
  if (!m) return 'That building is not there.';
  if (!Number.isInteger(spot) || c.map[spot] === undefined) return 'That is off the map.';
  const ground = data.terrain.find(t => t.id === c.map[spot])!;
  if (!canBuildOn(data, world, c, spot)) return `${ground.name}: ${world.rolls ? 'the train only drives past' : ground.note.toLowerCase()}`;
  if (!levelFits(world, cargoOf(data, m.cargo), spot)) return `It can only stand ${levelWords(world, cargoOf(data, m.cargo))}.`;
  if (!fitsGround(cargoOf(data, m.cargo), c, spot)) return `It can only stand here: ${cargoOf(data, m.cargo).standsOn!.map(id => midSentence(data, data.terrain.find(t => t.id === id)!.name)).join(' or ')}.`;
  if (c.machines.some(x => x.spot === spot && x !== m)) return 'Something already stands there.';
  if (m.spot === spot) return 'It already stands there.';
  return null;
}

/** How good a square is for a building, counting what it does to its neighbours. */
export function spotWorth(data: GameData, world: World, c: Colony, cargo: string, spot: number, stands = whatStands(c)): number {
  const worth = (item: Cargo, at: number) => {
    // A square where a mine has dug before has less to give.
    let sum = (item.digsVein ? -Math.min(1, (c.dug[at] ?? 0) / item.digsVein.lastsMonths) * 2 : 0) + comfortWith(data, world, c, stands, item, at);
    for (const i of rulesAt(world, c, stands, item, at)) {
      const r = item.spots![i];
      sum += (r.makesTimes ?? 1) - 1 + (r.liftsTimes ?? 1) - 1 + ((r.guestsTimes ?? 1) - 1) * 2 + (r.beds ?? 0) / 10 - (r.workers ?? 0) / 12 + (r.cheers ?? 0) / 50 + (r.worth ?? 0);
      if (world.ice && r.shieldTimes) sum += exposure(world, item, at, 1 - r.shieldTimes);
    }
    return sum;
  };
  const near = beside(world, spot).filter(i => stands.has(i));
  const before = near.reduce((n, i) => n + worth(cargoOf(data, stands.get(i)!), i), 0);
  stands.set(spot, cargo);
  const after = near.reduce((n, i) => n + worth(cargoOf(data, stands.get(i)!), i), 0);
  const item = cargoOf(data, cargo);
  const own = worth(item, spot);
  stands.delete(spot);
  // Special ground is scarce, so it is kept for the buildings that gain from it.
  const usual = world.rolls ? Object.values(world.rolls.floors)[0] : world.ice ? world.ice.kinds[0].becomes : data.terrain[0].id;
  const wasted = c.map[spot] !== usual && !(world.ice && depthAt(world, spot) === 0) && !(item.spots ?? []).some(r => r.on === c.map[spot]) && !item.standsOn && !(world.heat && (world.heat.grounds[c.map[spot]] ?? 0) > 0) ? 0.5 : 0;
  return own + after - before - wasted - exposure(world, item, spot, wallsKeep(world, c, spot)) - (breaksIn(world, c, spot) - 1) / 4;
}

/** The best free square for a building, or null if the map is full. */
/** The rows beside a train, where land passes by. None in a town that stands still. */
export const landRows = (world: World): number[] => (world.rolls ? world.map.shape!.map((row, y) => (row[0] in world.rolls!.floors ? -1 : y)).filter(y => y >= 0) : []);

/** The map of a train if only this kind of ground lay beside it. */
export function overLand(world: World, map: string[], kind: string): string[] {
  const rows = landRows(world);
  return map.map((g, i) => (rows.includes(Math.floor(i / world.map.wide)) ? kind : g));
}

/** What a square is worth for a building. A train drives past every kind of ground, so there the average counts. */
export function usualWorth(data: GameData, world: World, c: Colony, cargo: string, spot: number, stands = whatStands(c)): number {
  if (!world.rolls) return spotWorth(data, world, c, cargo, spot, stands);
  let [sum, all] = [0, 0];
  for (const { land, often } of world.rolls.ways) {
    const total = Object.values(land).reduce((a, b) => a + b, 0);
    for (const [kind, n] of Object.entries(land)) {
      const share = (often * n) / total;
      sum += share * spotWorth(data, world, { ...c, map: overLand(world, c.map, kind) }, cargo, spot, stands);
      all += share;
    }
  }
  return sum / all;
}

export function bestSpot(data: GameData, world: World, c: Colony, cargo: string): number | null {
  const stands = whatStands(c);
  let best: number | null = null;
  let most = -Infinity;
  for (let i = 0; i < c.map.length; i++) {
    if (stands.has(i) || !canBuildOn(data, world, c, i) || !levelFits(world, cargoOf(data, cargo), i) || !fitsGround(cargoOf(data, cargo), c, i)) continue;
    const worth = usualWorth(data, world, c, cargo, i, stands);
    if (worth > most) [best, most] = [i, worth];
  }
  return best;
}

/** Whether this can ever be true on a world: some of it has no high ground, or nobody may build a dock there. */
export function canHappen(data: GameData, world: World, r: SpotRule): boolean {
  if (r.only && r.only !== bodyOf(world)) return false;
  const ground = world.ice ? Object.fromEntries([...Object.values(world.ice.floors), ...world.ice.kinds.flatMap(k => [k.id, k.becomes])].map(id => [id, 1])) : world.rolls ? Object.fromEntries([...Object.values(world.rolls.floors), ...world.rolls.ways.flatMap(w => Object.keys(w.land))].map(id => [id, 1])) : world.heat ? Object.fromEntries([...Object.values(world.heat.floors), ...Object.keys(world.map.ground ?? {})].map(id => [id, 1])) : world.map.ground ?? Object.fromEntries(data.terrain.filter(t => t.patches).map(t => [t.id, 1]));
  return [r.on, r.beside].every(x => {
    if (x === undefined || x === world.map.around) return true;
    const kind = data.cargo.find(c => c.id === x);
    return kind ? goesTo(kind, world) : x in ground;
  });
}

/** Unpacks every crate onto its best square. Used for looking ahead. */
export function placeAll(data: GameData, world: World, c: Colony): void {
  const rank = (m: Machine) => cargoOf(data, m.cargo).priority ?? 9;
  const waiting = crates(c).sort((a, b) => rank(a) - rank(b));
  for (const m of waiting) m.spot = bestSpot(data, world, c, m.cargo);
  if (waiting.length) settle(data, world, c);
}

export const bedsIn = (data: GameData, c: Colony) => c.machines.reduce((n, m) => (m.spot === null ? n : n + (asBuilt(data, m).beds ?? 0)), 0);
