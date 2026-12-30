// Buildings that help the whole company just by standing somewhere, such as fuel works on the Moon.
import { isCrewed } from './colony';
import { cargoOf } from './data';
import { changeConfidence } from './investors';
import type { Cargo, Effect, GameData, GameState, Machine, World } from './types';

/** For each world, the kinds of building there that help elsewhere. Worked out once. */
const known = new WeakMap<GameData, { world: string; kinds: Map<string, Cargo> }[]>();
function helpers(base: GameData) {
  let list = known.get(base);
  if (!list) {
    list = base.worlds
      .map(w => ({ world: w.id, kinds: new Map(base.cargo.filter(c => c.whileRunning && (c.onlyTo.length === 0 || c.onlyTo.includes(w.id))).map(c => [c.id, c])) }))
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
