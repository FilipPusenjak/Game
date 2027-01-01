// Buildings that help the whole company just by standing somewhere, such as fuel works on the Moon.
import { isCrewed, keptForShips, landInStore } from './colony';
import { stillNeeds } from './conditions';
import { onOrIn, cargoOf, goesTo, worldOf } from './data';
import { addCrate } from './flights';
import { changeConfidence } from './investors';
import { takeMaterials } from './ports';
import { finished } from './projects';
import { rulesFor } from './rules';
import type { Cargo, Effect, GameData, GameState, Machine, World } from './types';

/** For each world, the kinds of building there that help elsewhere. Worked out once. */
const known = new WeakMap<GameData, { world: string; kinds: Map<string, Cargo> }[]>();
function helpers(base: GameData) {
  let list = known.get(base);
  if (!list) {
    list = base.worlds
      .map(w => ({ world: w.id, kinds: new Map(base.cargo.filter(c => c.whileRunning && goesTo(c, w)).map(c => [c.id, c])) }))
      .filter(x => x.kinds.size > 0);
    known.set(base, list);
  }
  return list;
}

/** Works by now, or still being moved, mended or tried out. */
export const helpsNow = (kind: Cargo, m: Machine, month: number) => m.spot !== null && !m.repair && m.outUntil <= month && month - m.arrived >= (kind.helpsAfterMonths ?? 0);

const helping = (base: GameData, s: GameState) =>
  helpers(base).flatMap(({ world, kinds }) => s.colonies[world].machines.filter(m => kinds.has(m.cargo) && isCrewed(kinds.get(m.cargo)!, s.colonies[world], m) && helpsNow(kinds.get(m.cargo)!, m, s.month)).map(m => ({ kind: kinds.get(m.cargo)!, perks: m.perks })));

/** What a building gives where it stands. If the spot says something else, the spot is right. */
export function givesHere(kind: Cargo, perks: string): Effect[] {
  let gives = kind.whileRunning ?? [];
  if (perks) for (const i of perks.split(',')) gives = kind.spots![Number(i)].gives ?? gives;
  return gives;
}

/** Changes whenever the help from these buildings changes. */
export const outpostKey = (base: GameData, s: GameState) => helping(base, s).map(x => `${x.kind.id}${x.perks}`).sort().join();
export const outpostEffects = (base: GameData, s: GameState): Effect[] => helping(base, s).flatMap(x => givesHere(x.kind, x.perks));

/** Buildings that change the rules of the world they stand on, such as a school. */
function helpingHere(base: GameData, s: GameState, worldId: string): Cargo[] {
  const c = s.colonies[worldId];
  if (!c || c.people === 0) return [];
  const kinds = new Map<string, Cargo>();
  for (const m of c.machines) {
    const kind = cargoOf(base, m.cargo);
    if (kind.helpsHere && !kinds.has(kind.id) && (!kind.catches || c.beams > 0) && isCrewed(kind, c, m) && helpsNow(kind, m, s.month)) kinds.set(kind.id, kind);
  }
  return [...kinds.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}
export const helpKey = (base: GameData, s: GameState, worldId: string) => helpingHere(base, s, worldId).map(k => k.id).join();
export const helpEffects = (base: GameData, s: GameState, worldId: string): Effect[] => helpingHere(base, s, worldId).flatMap(k => k.helpsHere!);

/** Catapults: goods that fly to the first world without a ship. Nothing comes while ships are held back. */
export function throwThings(files: GameData, s: GameState): void {
  const { id } = files.worlds[0];
  if (s.hold || s.colonies[id].people === 0) return;
  const target = worldOf(rulesFor(files, s, id), id);
  for (const from of files.worlds) {
    const c = s.colonies[from.id];
    const kept = keptForShips(rulesFor(files, s, from.id), c);
    for (const m of c.machines) {
      const kind = cargoOf(files, m.cargo);
      if (!kind.throws || !isCrewed(kind, c, m) || !helpsNow(kind, m, s.month)) continue;
      if (Object.entries(kind.throws.uses).some(([id, n]) => c.materials[id] - (kept[id] ?? 0) < n)) continue;
      takeMaterials(c, kind.throws.uses);
      for (const [good, n] of Object.entries(kind.throws.brings)) landInStore(s.colonies[target.id].stores[good], target.stores[good] ?? 0, n);
    }
  }
}

/** What makes buildings on a world: a finished project, which never stands still, or a building such as a steelworks. */
function makerOn(data: GameData, s: GameState, worldId: string): { builds: string; name: string; always: boolean } | null {
  const great = finished(data, s).find(p => p.world === worldId && p.builds);
  if (great) return { builds: great.builds!, name: great.name, always: true };
  const kind = s.colonies[worldId].machines.filter(m => m.spot !== null).map(m => cargoOf(data, m.cargo)).find(k => k.builds);
  return kind ? { builds: kind.builds!, name: kind.name, always: false } : null;
}

export function whyNotMake(files: GameData, s: GameState, worldId: string, cargo: string): string | null {
  const data = rulesFor(files, s, worldId);
  const world = data.worlds.find(w => w.id === worldId);
  const c = s.colonies[worldId];
  const kind = data.cargo.find(x => x.id === cargo);
  if (!world || !c) return 'There is no such place.';
  if (!kind?.kit || !goesTo(kind, world) || (kind.scouts && c.land.length === 0)) return 'That cannot be made here.';
  const { builds, name, always } = makerOn(data, s, worldId) ?? {};
  if (!builds || !name) return `Nothing ${onOrIn(world)} can make buildings.`;
  if (!always && !c.machines.some(m => cargoOf(data, m.cargo).builds && isCrewed(cargoOf(data, m.cargo), c, m) && helpsNow(cargoOf(data, m.cargo), m, s.month))) return `The ${name.toLowerCase()} is not working.`;
  const missing = stillNeeds(data, s, kind.needs);
  if (missing) return `Needs ${missing} first.`;
  if (kind.atMost !== undefined && howMany(s, world, cargo) >= kind.atMost) return kind.atMost === 1 ? 'One is enough.' : `You can have ${kind.atMost}.`;
  const have = Math.floor(c.materials[builds]);
  if (have < kind.tonnes) return `Needs ${kind.tonnes} t. You have ${have} t.`;
  return null;
}

/** The finished building waits in a crate until somebody chooses its square. */
export function makeBuilding(files: GameData, s: GameState, worldId: string, cargo: string): void {
  const data = rulesFor(files, s, worldId);
  const c = s.colonies[worldId];
  takeMaterials(c, { [makerOn(data, s, worldId)!.builds]: cargoOf(data, cargo).tonnes });
  c.machines = c.machines.slice();
  addCrate(worldOf(data, worldId), c, cargo, s.month);
}

/** How many of a kind there are on a world, on their way, or in these loads. */
export function howMany(s: GameState, world: World, cargo: string, loads: Record<string, number>[] = []): number {
  const coming = s.flights.filter(f => f.world === world.id).flatMap(f => f.ships.map(x => x.load));
  return s.colonies[world.id].machines.filter(m => m.cargo === cargo).length + [...coming, ...loads].reduce((n, l) => n + (l[cargo] ?? 0), 0);
}

/** Investors enjoy some buildings every January. */
export function outpostsInJanuary(data: GameData, s: GameState): void {
  const kinds = new Set(Object.values(s.colonies).flatMap(c => c.machines.filter(m => m.spot !== null).map(m => m.cargo)));
  for (const id of kinds) {
    const { confidenceEachJanuary, name } = cargoOf(data, id);
    if (confidenceEachJanuary) changeConfidence(s, confidenceEachJanuary, `Pictures from your ${name.toLowerCase()}`);
  }
}
