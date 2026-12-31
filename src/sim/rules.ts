// Works out the rules in force right now: the data files, plus every effect that
// technology, storms and places have on them. Effects are written in the data as
// { "change": "greenhouse.makes.food", "to": 15 }, with "to", "times" or "plus".
import { crewEffects, crewKey } from './crew';
import { eventOf, techOf } from './data';
import { townEffects, townKey } from './mood';
import { outpostEffects, outpostKey } from './outposts';
import { satellitePart, watchedBy, working } from './satellites';
import type { Effect, GameData, GameState } from './types';

const original = new WeakMap<GameData, GameData>();
const known = new WeakMap<GameData, Map<string, GameData>>();

/** The data files as they apply in this game now. Give a world to include what is special about it. */
export function rulesFor(data: GameData, s: GameState, worldId = ''): GameData {
  const base = original.get(data) ?? data;
  const parts = [...new Set(working(s).flatMap(b => Object.values(b.build)))].filter(id => satellitePart(base, id).effects.length > 0).sort();
  const now = s.events.map(e => {
    const kind = eventOf(base, e.id);
    return { kind, seen: !!kind.ifWatched && watchedBy(base, s, kind.ifWatched.by) };
  });
  const key = [worldId, s.tech.done.join(), now.map(e => e.kind.id + (e.seen ? '+' : '')).join(), parts.join(), crewKey(s), outpostKey(base, s), townKey(base, s, worldId), s.changes.map(x => x.key).join()].join('|');
  let sets = known.get(base);
  if (!sets) known.set(base, (sets = new Map()));
  let rules = sets.get(key);
  if (!rules) {
    const effects = s.tech.done.flatMap(id => [...techOf(base, id).effects]);
    effects.push(...crewEffects(base, s, worldId), ...s.changes.flatMap(x => x.effects));
    effects.push(...outpostEffects(base, s), ...townEffects(base, s, worldId));
    for (const id of parts) effects.push(...satellitePart(base, id).effects);
    for (const w of base.worlds) if (w.id === worldId) effects.push(...w.localEffects);
    for (const { kind, seen } of now) if (kind.world === worldId) effects.push(...(seen ? kind.ifWatched!.effects : kind.effects));
    rules = effects.length === 0 ? base : withEffects(base, effects, worldId);
    if (rules !== base) original.set(rules, base);
    sets.set(key, rules);
  }
  return rules;
}

/** The same, but as if no storm or disease were going on. Used for planning ahead. */
export const calmRules = (data: GameData, s: GameState, worldId = ''): GameData => rulesFor(data, s.events.length ? { ...s, events: [] } : s, worldId);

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
  let holder: unknown = first === 'settings' || first === 'investors' || first === 'science' ? data[first] : undefined;
  for (const list of [data.cargo, data.goods, data.worlds, data.missions, data.rocketParts, data.satelliteParts, data.events]) {
    for (const item of list as { id: string }[]) if (holder === undefined && item.id === id) holder = item;
  }
  const key = rest[rest.length - 1];
  for (const step of rest.slice(0, -1)) holder = (holder as Record<string, unknown> | undefined)?.[step];
  if (typeof (holder as Record<string, unknown> | undefined)?.[key] !== 'number') return null;
  return { holder: holder as Record<string, unknown>, key };
}
