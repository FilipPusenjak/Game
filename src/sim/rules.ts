// Works out the rules in force right now: the data files, plus every effect that
// technology, storms and places have on them. Effects are written in the data as
// { "change": "greenhouse.makes.food", "to": 15 }, with "to", "times" or "plus".
import { crewEffects, crewKey } from './crew';
import { crisisEffects, crisisKey } from './crisis';
import { bodyOf, eventOf, techOf } from './data';
import { beamEffects, beamKey } from './beams';
import { floatEffects, floatKey } from './floats';
import { iceEffects, iceKey } from './ice';
import { lakeEffects, lakeKey } from './lake';
import { railEffects, railKey } from './rails';
import { townEffects, townKey } from './mood';
import { newcomerEffects, newcomerKey } from './newcomers';
import { helpEffects, helpKey, outpostEffects, outpostKey } from './outposts';
import { projectEffects, projectKey } from './projects';
import { satellitePart, watchedBy, working } from './satellites';
import { keepAsRules, withTowns } from './towns';
import { cheaperEffects, wornEffects, wornKey } from './wear';
import type { Effect, GameData, GameState } from './types';

const original = new WeakMap<GameData, GameData>();
const known = new WeakMap<GameData, Map<string, GameData>>();

/** The data files as they apply in this game now. Give a world to include what is special about it. */
export function rulesFor(data: GameData, s: GameState, worldId = ''): GameData {
  const base = withTowns(original.get(data) ?? data, s);
  const parts = [...new Set(working(s).flatMap(b => Object.values(b.build)))].filter(id => satellitePart(base, id).effects.length > 0).sort();
  const now = s.events.map(e => {
    const kind = eventOf(base, e.id);
    return { kind, seen: !!kind.ifWatched && watchedBy(base, s, kind.ifWatched.by) };
  });
  const key = [worldId, s.tech.done.join(), now.map(e => e.kind.id + (e.seen ? '+' : '')).join(), parts.join(), crewKey(s), outpostKey(base, s), townKey(base, s, worldId), wornKey(base, s, worldId), newcomerKey(s), s.passed.length, helpKey(base, s, worldId), projectKey(base, s), crisisKey(s), floatKey(base, s, worldId), railKey(base, s, worldId), iceKey(base, s, worldId), lakeKey(base, s, worldId), beamKey(base, s, worldId), s.changes.map(x => x.key).join()].join('|');
  let sets = known.get(base);
  if (!sets) known.set(base, (sets = new Map()));
  let rules = sets.get(key);
  if (!rules) {
    const here = base.worlds.find(w => w.id === worldId);
    const body = here ? bodyOf(here) : worldId;
    const effects = s.tech.done.map(id => techOf(base, id)).filter(t => !t.on || t.on === body).flatMap(t => t.effects);
    effects.push(...crewEffects(base, s, body), ...s.changes.filter(x => !x.on || x.on === body).flatMap(x => x.effects));
    effects.push(...outpostEffects(base, s), ...townEffects(base, s, worldId), ...wornEffects(base, s, worldId), ...newcomerEffects(base, s, worldId), ...cheaperEffects(base, s), ...helpEffects(base, s, worldId), ...projectEffects(base, s, worldId), ...crisisEffects(base, s), ...floatEffects(base, s, worldId), ...railEffects(base, s, worldId), ...iceEffects(base, s, worldId), ...lakeEffects(base, s, worldId), ...beamEffects(base, s, worldId));
    for (const id of parts) effects.push(...satellitePart(base, id).effects);
    if (here) effects.push(...here.localEffects);
    for (const { kind, seen } of now) if (kind.world === body) effects.push(...(seen ? kind.ifWatched!.effects : kind.effects));
    effects.push(...alsoInTowns(base, effects));
    rules = effects.length === 0 ? base : withEffects(base, effects, worldId);
    if (rules !== base) {
      original.set(rules, base);
      keepAsRules(rules);
    }
    sets.set(key, rules);
    forget(sets, 240);
  }
  return rules;
}

/** Lets go of the oldest answers, so that a game of many years does not fill the memory. Whoever asks again gets a new copy. */
export function forget(sets: Map<string, unknown>, most: number): void {
  for (const key of sets.keys()) {
    if (sets.size <= most) return;
    sets.delete(key);
  }
}

/** What changes a world changes every town on it as well. Only good memories stay where they were made. */
function alsoInTowns(data: GameData, effects: Effect[]): Effect[] {
  const towns = data.worlds.filter(w => w.of);
  if (towns.length === 0) return [];
  return effects.flatMap(e => {
    const [first, ...rest] = e.change.split('.');
    return rest[0] === 'moodPlus' ? [] : towns.filter(w => w.of === first).map(w => ({ ...e, change: [w.id, ...rest].join('.') }));
  });
}

/** The same, but as if no storm, disease or crisis were going on. Used for planning ahead. */
export const calmRules = (data: GameData, s: GameState, worldId = ''): GameData => rulesFor(data, s.events.length || s.crisis ? { ...s, events: [], crisis: null } : s, worldId);

/** Everything that an effect can point at. */
const SECTIONS = ['settings', 'investors', 'science', 'rival', 'crises', 'market', 'trade', 'tours', 'newcomers', 'sales', 'holidays', 'beams', 'tankers'] as const;
const LISTS = ['cargo', 'goods', 'worlds', 'missions', 'rocketParts', 'satelliteParts', 'events'] as const;

/** A copy of the data with the effects applied: every "to" first, then "times", then "plus". */
export function withEffects(data: GameData, effects: Effect[], worldId = ''): GameData {
  // Only what an effect points at is copied. Everything else is shared, which makes this quick.
  const touched = new Set(effects.map(e => e.change.split('.')[0]).map(id => (id === 'world' ? worldId : id)));
  const copyOf = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  const copy: GameData = { ...data };
  for (const part of SECTIONS) if (touched.has(part)) (copy as unknown as Record<string, unknown>)[part] = copyOf(data[part]);
  for (const part of LISTS) (copy as unknown as Record<string, unknown>)[part] = (data[part] as { id: string }[]).map(item => (touched.has(item.id) ? copyOf(item) : item));
  for (const step of ['to', 'times', 'plus'] as const) {
    for (const e of effects) {
      const amount = e[step];
      if (amount === undefined) continue;
      const place = findPlace(copy, e.change, worldId);
      if (!place) continue;
      if (amount === null) {
        place.holder[place.key] = null;
        continue;
      }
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
  const section = SECTIONS.find(x => x === first);
  let holder: unknown = section && data[section];
  for (const list of LISTS) {
    for (const item of data[list] as { id: string }[]) if (holder === undefined && item.id === id) holder = item;
  }
  const key = rest[rest.length - 1];
  for (const step of rest.slice(0, -1)) holder = (holder as Record<string, unknown> | undefined)?.[step];
  if (typeof (holder as Record<string, unknown> | undefined)?.[key] !== 'number') return null;
  return { holder: holder as Record<string, unknown>, key };
}
