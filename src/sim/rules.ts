// Works out the rules in force right now: the data files, plus every effect that
// technology and places have on them. Effects are written in the data as
// { "change": "greenhouse.makes.food", "to": 15 }, with "to", "times" or "plus".
import { techOf } from './data';
import type { Effect, GameData, GameState } from './types';

const original = new WeakMap<GameData, GameData>();
const known = new WeakMap<GameData, Map<string, GameData>>();

/** The data files as they apply in this game now. Give a world to include what is special about it. */
export function rulesFor(data: GameData, s: GameState, worldId = ''): GameData {
  const base = original.get(data) ?? data;
  const key = worldId + '|' + s.tech.done.join();
  let sets = known.get(base);
  if (!sets) known.set(base, (sets = new Map()));
  let rules = sets.get(key);
  if (!rules) {
    const effects = s.tech.done.flatMap(id => techOf(base, id).effects);
    for (const w of base.worlds) if (w.id === worldId) effects.push(...w.localEffects);
    rules = effects.length === 0 ? base : withEffects(base, effects, worldId);
    if (rules !== base) original.set(rules, base);
    sets.set(key, rules);
  }
  return rules;
}

/** A copy of the data with the effects applied: every "to" first, then "times", then "plus". */
export function withEffects(data: GameData, effects: Effect[], worldId = ''): GameData {
  const copy = JSON.parse(JSON.stringify(data)) as GameData;
  for (const step of ['to', 'times', 'plus'] as const) {
    for (const e of effects) {
      const amount = e[step];
      if (amount === undefined) continue;
      const place = findPlace(copy, e.change, worldId);
      if (!place) continue;
      const now = place.holder[place.key] as number;
      const next = step === 'to' ? amount : step === 'times' ? now * amount : now + amount;
      place.holder[place.key] = Math.round(next * 1e6) / 1e6;
    }
  }
  return copy;
}

/** Finds the number that "greenhouse.makes.food" points at. Null if there is no such number. */
export function findPlace(data: GameData, path: string, worldId = ''): { holder: Record<string, unknown>; key: string } | null {
  const [first, ...rest] = path.split('.');
  if (rest.length === 0) return null;
  const id = first === 'world' ? worldId : first;
  let holder: unknown = first === 'settings' ? data.settings : undefined;
  for (const list of [data.cargo, data.goods, data.worlds, data.contracts]) {
    for (const item of list as { id: string }[]) if (holder === undefined && item.id === id) holder = item;
  }
  const key = rest[rest.length - 1];
  for (const step of rest.slice(0, -1)) holder = (holder as Record<string, unknown> | undefined)?.[step];
  if (typeof (holder as Record<string, unknown> | undefined)?.[key] !== 'number') return null;
  return { holder: holder as Record<string, unknown>, key };
}
