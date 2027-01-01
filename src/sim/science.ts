// Science: where it comes from, and what the researchers do with it. The player picks a goal
// anywhere in the tree, and the researchers work through everything that lies on the way.
import { thinkers } from './colony';
import { met, stillNeeds } from './conditions';
import { answersFor, answersForAll, celebrate } from './great';
import { satellitePart, working } from './satellites';
import { onOrIn, techOf, midSentence, worldOf } from './data';
import { railScience } from './rails';
import { rulesFor } from './rules';
import { tell } from './news';
import type { GameData, GameState, Tech } from './types';

const round = (x: number) => Math.round(x * 100) / 100;

/** The other answer to the same question, if that was chosen. */
export const rivalOf = (data: GameData, s: GameState, tech: Tech): Tech | undefined => rivalIn(data, tech, s.tech.done);
const rivalIn = (data: GameData, tech: Tech, chosen: string[]) => (tech.fork ? data.technology.find(t => t !== tech && t.fork === tech.fork && chosen.includes(t.id)) : undefined);

/** Everything still to be learned on the way to an idea, in order, if "have" is known already. Null if it can no longer be reached. */
function road(data: GameData, id: string, have: string[], through: string[]): string[] | null {
  if (have.includes(id)) return [];
  const tech = techOf(data, id);
  if (rivalIn(data, tech, have)) return null;
  const list: string[] = [];
  const add = (more: string[] | null) => {
    for (const x of more ?? []) if (!list.includes(x)) list.push(x);
    return more !== null;
  };
  const cost = (ids: string[]) => ids.reduce((n, x) => n + techOf(data, x).science, 0);
  if (tech.after.length > 0 && !tech.after.some(a => have.includes(a))) {
    // Any one of them will do: the one the player asked for, or else the shortest way.
    const ways = tech.after.map(a => ({ a, way: road(data, a, have, through) })).filter((x): x is { a: string; way: string[] } => x.way !== null);
    if (ways.length === 0) return null;
    const wish = (x: { way: string[] }) => (x.way.some(id => through.includes(id)) ? 0 : 1);
    ways.sort((x, y) => wish(x) - wish(y) || cost(x.way) - cost(y.way));
    add(ways[0].way);
  }
  for (const n of tech.needs) if ('tech' in n && !add(road(data, n.tech, [...have, ...list], through))) return null;
  return [...list, id];
}

export interface Road {
  /** what the researchers would do, in order */
  steps: string[];
  /** questions on the way that the player has not answered yet */
  forks: { chosen: Tech; other: Tech }[];
}

/** The way to an idea. "through" names the answers the player wants, and "then" adds it to what is planned already. */
export function roadTo(data: GameData, s: GameState, id: string, through: string[] = [], then = false): Road | null {
  const have = [...s.tech.done, ...(then ? s.tech.plan : [])];
  const steps = road(data, id, have, through);
  if (!steps) return null;
  const forks = steps.filter(x => x !== id && !through.includes(x)).flatMap(x => {
    const chosen = techOf(data, x);
    const other = chosen.fork ? data.technology.find(t => t !== chosen && t.fork === chosen.fork) : undefined;
    return other ? [{ chosen, other }] : [];
  });
  return { steps, forks };
}

/** What an idea needs besides other ideas, such as people on a world. */
function needsNow(data: GameData, s: GameState, id: string): string | null {
  const tech = techOf(data, id);
  const { needs } = tech;
  const answers = answersFor(data, s, tech);
  return stillNeeds(data, s, needs.filter(n => !('tech' in n))) ?? (answers > s.science.answers ? `${answers} answers from the deep` : null);
}

export function whyNotResearch(data: GameData, s: GameState, id: string, through: string[] = [], then = false): string | null {
  const tech = data.technology.find(t => t.id === id);
  if (!tech) return 'There is no such idea.';
  const { done, plan } = s.tech;
  if (done.includes(id)) return 'You have already finished this.';
  if (then ? plan.includes(id) : plan[plan.length - 1] === id && plan.length === roadTo(data, s, id, plan)?.steps.length) return 'Your researchers are working on this already.';
  const instead = rivalIn(data, tech, then ? [...done, ...plan] : done);
  if (instead) return `You chose ${midSentence(data, instead.name)} instead.`;
  const way = roadTo(data, s, id, through, then);
  if (!way) return 'You can no longer get there.';
  for (const x of way.steps) {
    const missing = needsNow(data, s, x);
    if (missing) return x === id ? `Needs ${missing} first.` : `${techOf(data, x).name} comes before it, and needs ${missing} first.`;
  }
  const short = answersForAll(data, s, then ? [...plan, ...way.steps] : way.steps) - s.science.answers;
  if (short > 0) return `There are not enough answers from the deep for everything on the way. ${Math.ceil(short)} more would do.`;
  if (way.forks.length > 0) return `First choose: ${way.forks[0].chosen.name} or ${midSentence(data, way.forks[0].other.name)}.`;
  return null;
}

export function startResearch(data: GameData, s: GameState, id: string, through: string[] = [], then = false): void {
  const { steps } = roadTo(data, s, id, through, then)!;
  s.tech = { ...s.tech, plan: then ? [...s.tech.plan, ...steps] : steps };
}

/** The rows of the tree that the player can see now. */
export const rowsNow = (data: GameData, s: GameState) => data.science.rows.filter(r => met(s, r.opens ?? []));

/** Ideas that could be a goal now. */
export const openIdeas = (data: GameData, s: GameState) => data.technology.filter(t => !s.tech.done.includes(t.id) && !rivalOf(data, s, t) && !needsNow(data, s, t.id));

export interface Source {
  words: string;
  points: number;
}

/** Where the science of a month comes from. */
export function scienceSources(files: GameData, s: GameState): Source[] {
  const everywhere = rulesFor(files, s);
  const { officeEachMonth, times } = everywhere.science;
  const list: Source[] = [{ words: 'Your office on Earth', points: officeEachMonth }];
  // The best of a kind counts in full, and the next ones less and less.
  const add = (words: string, best: number[], nextOneTimes = 1) => {
    let share = 1;
    let points = 0;
    for (const n of best.sort((a, b) => b - a)) {
      points += n * share;
      share *= nextOneTimes;
    }
    if (points > 0) list.push({ words, points });
  };
  for (const world of files.worlds) {
    const kinds = thinkers(rulesFor(files, s, world.id), s.colonies[world.id], s.month);
    for (const id of new Set(kinds.map(k => k.id))) {
      const same = kinds.filter(k => k.id === id);
      add(`${same.length === 1 ? same[0].name : same[0].plural} ${onOrIn(world)}`, same.map(k => k.thinks!), same[0].nextOneTimes);
    }
  }
  list.push(...railScience(files, s));
  const jobs = working(s).flatMap(b => Object.values(b.build)).map(id => satellitePart(everywhere, id)).filter(p => p.thinks);
  for (const id of new Set(jobs.map(p => p.id))) {
    const same = jobs.filter(p => p.id === id);
    add(`${same[0].name} in the sky`, same.map(p => p.thinks!), same[0].nextOneTimes);
  }
  if (times !== 1) list.push({ words: times > 1 ? 'Clever people in your crew' : 'Trouble in your crew', points: list.reduce((n, x) => n + x.points, 0) * (times - 1) });
  return list.map(x => ({ ...x, points: round(x.points) }));
}
export const sciencePerMonth = (data: GameData, s: GameState) => round(scienceSources(data, s).reduce((n, x) => n + x.points, 0));

/** Months until each idea on the list is ready, if nothing changes. */
export function whenReady(data: GameData, s: GameState): { id: string; months: number }[] {
  const each = sciencePerMonth(data, s);
  let sum = -s.science.points;
  return s.tech.plan.map(id => {
    sum += techOf(data, id).science;
    return { id, months: Math.max(1, Math.ceil(sum / each)) };
  });
}

/** Adds science that came all at once, and says so in a few words for the news. */
export function learn(s: GameState, points: number): string {
  if (points <= 0) return '';
  s.science = { ...s.science, points: round(s.science.points + points) };
  return `+${points} science.`;
}

/** At the start of a month: science comes in, firsts are noticed, and ideas get finished. */
export function scienceMonth(data: GameData, s: GameState): void {
  s.science = { ...s.science, points: round(s.science.points + sciencePerMonth(data, s)) };
  for (const f of data.science.firsts) {
    if (s.science.firsts.includes(f.id) || !met(s, f.needs)) continue;
    s.science = { ...s.science, firsts: [...s.science.firsts, f.id] };
    tell(s, 'good', f.name, `Nobody has ever done this before. ${learn(s, f.science)}`, false);
  }
  while (s.tech.plan.length > 0) {
    const tech = techOf(data, s.tech.plan[0]);
    if (s.science.points < tech.science || needsNow(data, s, tech.id)) return;
    s.science = { ...s.science, points: round(s.science.points - tech.science), answers: round(s.science.answers - answersFor(data, s, tech)) };
    s.tech = { done: [...s.tech.done, tech.id], plan: s.tech.plan.slice(1) };
    if (tech.great) {
      celebrate(data, s, tech);
      continue;
    }
    const last = s.tech.plan.length === 0 && openIdeas(data, s).length > 0;
    const great = data.projects.find(p => p.needs.some(n => 'tech' in n && n.tech === tech.id));
    tell(s, 'good', `Research finished: ${midSentence(data, tech.name)}`, `${tech.note}${great ? ` Your engineers wait for you on ${worldOf(data, great.world).name}.` : ''}${last ? ' Your researchers need a new goal.' : ''}`, last || !!great);
  }
}
