// Great discoveries: ideas at the end of the old rows that need answers from the sea under the ice. Each one
// changes a rule of the game. This file holds their price, the day one is found, and the two new things they
// bring: wires between towns, and children. Numbers are in science.json, and the ideas in technology.json.
import { calendarMonth } from './calendar';
import { planMonth } from './colony';
import { met, placesOn } from './conditions';
import { onOrIn, techOf, worldOf } from './data';
import { changeConfidence } from './investors';
import { bedsIn } from './map';
import { cheerUp } from './mood';
import { tell } from './news';
import { rulesFor } from './rules';
import type { GameData, GameState, Tech, World } from './types';

/** All of them, as soon as somebody could know about them. */
export const discoveries = (data: GameData, s: GameState): Tech[] => (met(s, data.science.great.opens) ? data.technology.filter(t => t.great) : []);

/** How many answers an idea takes. Every great discovery makes the next one harder. "ahead" counts those that are planned before it. */
export const answersFor = (data: GameData, s: GameState, tech: Tech, ahead = 0): number =>
  (tech.answers ?? 0) + (tech.great ? data.science.great.more * (Object.keys(s.science.found).length + ahead) : 0);

/** What all these ideas take together, if they are found in this order. */
export function answersForAll(data: GameData, s: GameState, ids: string[]): number {
  let ahead = 0;
  return ids.reduce((sum, id) => {
    const tech = techOf(data, id);
    return sum + answersFor(data, s, tech, tech.great ? ahead++ : 0);
  }, 0);
}

/** The discovery of this month, if there is one. */
export const foundNow = (data: GameData, s: GameState): Tech | undefined => data.technology.find(t => t.great && s.science.found[t.id] === s.month);

/** The day a great discovery is made. Everybody hears of it. */
export function celebrate(data: GameData, s: GameState, tech: Tech): void {
  const { confidence, cheers } = data.science.great;
  s.science = { ...s.science, found: { ...s.science.found, [tech.id]: s.month } };
  changeConfidence(s, confidence, `A great discovery: ${tech.name}`);
  for (const w of data.worlds) cheerUp(data, s, w, cheers);
  tell(s, 'good', `A great discovery: ${tech.name}`, `${tech.note} ${tech.great!.now}`, true);
}

/** On the first day of a month: towns on one world share their power, once there is a wire that loses nothing. */
export function wiresMonth(files: GameData, s: GameState): void {
  for (const body of files.worlds) {
    if (body.of) continue;
    const ids = placesOn(s, body.id).filter(id => s.colonies[id]?.people > 0);
    for (const id of ids) if (s.colonies[id].wire) s.colonies[id].wire = undefined;
    if (ids.length < 2 || !rulesFor(files, s, body.id).settings.towns.wires) continue;
    const towns = ids.flatMap(id => {
      const rules = rulesFor(files, s, id);
      const power = rules.goods.find(g => g.whenShort.rule === 'machinesStop');
      return power ? [{ c: s.colonies[id], flow: planMonth(rules, s.colonies[id], s.month).flows[power.id] }] : [];
    });
    const sum = (f: (x: (typeof towns)[number]['flow']) => number) => towns.reduce((n, t) => n + f(t.flow), 0);
    const [lacks, local, earth] = [sum(x => x.missing), sum(x => x.spareLocal), sum(x => x.spareEarth)];
    const spare = local + earth;
    const moves = Math.min(lacks, spare);
    if (moves < 1) continue;
    for (const t of towns) {
      const gets = (moves * t.flow.missing) / lacks;
      // Power from a reactor that only Earth can replace still counts as coming from Earth.
      if (gets > 0) t.c.wire = { local: Math.round((gets * local) / spare), earth: Math.round((gets * earth) / spare) };
    }
  }
}

/** Why no children are born in a town this month, or null. */
export function whyNoChildren(files: GameData, s: GameState, world: World): string | null {
  const c = s.colonies[world.id];
  const rules = rulesFor(files, s, world.id);
  const { births } = worldOf(rules, world.id);
  if (!births?.perThousand) return 'nobody knows how yet';
  if (c.people < births.peopleAtLeast) return `fewer than ${births.peopleAtLeast} people live there`;
  if (c.shortNow.length > 0) return 'something is running short';
  if (c.mood < births.moodAtLeast) return 'people are not happy enough';
  return bedsIn(rules, c) > c.people ? null : 'no bed is free';
}

/** At the end of a month: in a happy town with a free bed, somebody is born. */
export function birthsMonth(files: GameData, s: GameState): void {
  for (const world of files.worlds) {
    const c = s.colonies[world.id];
    if (!world.births || !c || whyNoChildren(files, s, world) !== null) continue;
    const rules = rulesFor(files, s, world.id);
    const { perThousand } = worldOf(rules, world.id).births!;
    const now = c.children ?? { part: 0, year: 0, all: 0 };
    const part = now.part + (c.people * perThousand) / 1000;
    const born = Math.min(Math.floor(part + 1e-9), bedsIn(rules, c) - c.people);
    c.people += born;
    c.children = { part: Math.round(Math.min(1, part - born) * 1000) / 1000, year: now.year + born, all: now.all + born };
    const first = born > 0 && files.worlds.every(w => w.id === world.id || !s.colonies[w.id].children?.all) && now.all === 0;
    if (first) tell(s, 'good', `The first child is born ${onOrIn(world)}`, 'It weighs a third of what a child weighs on Earth, and it is twice as loud. The whole town has held it.', true);
  }
  if (calendarMonth(files, s.month) !== 12) return;
  for (const world of files.worlds) {
    const c = s.colonies[world.id];
    if (!c?.children?.year) continue;
    tell(s, 'good', `${c.children.year} ${c.children.year === 1 ? 'child' : 'children'} ${onOrIn(world)}`, `Born this year. ${c.children.all} since the first one.`, false);
    c.children = { ...c.children, year: 0 };
  }
}
