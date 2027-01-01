// Big projects: works that take years, are paid month by month, and are never forgotten.
// Only one is built at a time, and nothing is built while ships are held back.
import { placesOn, stillNeeds } from './conditions';
import { changeConfidence } from './investors';
import { cents, moveMoney } from './money';
import { cheerUp } from './mood';
import { tell } from './news';
import { learn } from './science';
import type { Effect, GameData, GameState, Project } from './types';

export function projectOf(data: GameData, id: string): Project {
  const project = data.projects.find(p => p.id === id);
  if (!project) throw new Error(`There is no big project called "${id}".`);
  return project;
}

export const monthsBuilt = (s: GameState, id: string) => s.projects.built[id] ?? 0;
export const isFinished = (s: GameState, p: Project) => monthsBuilt(s, p.id) >= p.months;
export const finished = (data: GameData, s: GameState) => data.projects.filter(p => isFinished(s, p));

/** Where it can be seen: there now, or known and waiting for somebody to begin. */
export const projectsOn = (data: GameData, s: GameState, worldId: string) => data.projects.filter(p => p.world === worldId && (monthsBuilt(s, p.id) > 0 || !stillNeeds(data, s, p.needs)));

export const projectKey = (data: GameData, s: GameState) => finished(data, s).map(p => p.id).join();
/** What the finished ones change on a world. */
export const projectEffects = (data: GameData, s: GameState, worldId: string): Effect[] =>
  finished(data, s).filter(p => p.everywhere || p.world === worldId || (p.everyTown && placesOn(s, p.world).includes(worldId))).flatMap(p => p.effects);

/** A finished project that is a ship of its own. It leaves once at every window, for nothing. */
export const greatShip = (data: GameData, s: GameState, id?: string) => finished(data, s).find(p => p.id === id && p.ship);

export function whyNotProject(data: GameData, s: GameState, id: string | null): string | null {
  if (id === null) return s.projects.now ? null : 'Nothing is being built.';
  const p = data.projects.find(x => x.id === id);
  if (!p) return 'There is no such project.';
  if (isFinished(s, p)) return 'It is finished.';
  if (s.projects.now === id) return 'It is being built already.';
  const missing = stillNeeds(data, s, p.needs);
  return missing ? `Needs ${missing} first.` : null;
}

export function startProject(s: GameState, id: string | null): void {
  s.projects = { ...s.projects, now: id };
}

/** Why no work is done this month although a project was begun, or null. */
export function whyStill(data: GameData, s: GameState): string | null {
  if (!s.projects.now) return null;
  const p = projectOf(data, s.projects.now);
  if (s.hold) return 'It rests during the final test.';
  if (s.silence) return 'It rests while Earth is silent.';
  const c = s.colonies[p.world];
  if (c.people < p.people) return `It needs ${p.people} people who live there. There are ${c.people}.`;
  if (s.cash < p.millionsEachMonth) return 'There is no money for it.';
  for (const [id, n] of Object.entries(p.uses ?? {})) if (c.materials[id] < n) return `It needs ${n} t of ${data.materials.find(m => m.id === id)!.name.toLowerCase()} every month.`;
  return null;
}

/** What the big projects cost and earn in a month as things are now. */
export function projectMoney(data: GameData, s: GameState): number {
  const earns = finished(data, s).reduce((n, p) => n + (p.earnsMillions ?? 0), 0);
  return earns - (s.projects.now && !whyStill(data, s) ? projectOf(data, s.projects.now).millionsEachMonth : 0);
}

/** One month of work, and what the finished ones bring. */
export function projectsMonth(data: GameData, s: GameState): void {
  for (const p of finished(data, s)) {
    if (p.earnsMillions) moveMoney(s, p.name, cents(p.earnsMillions), 'income');
    const { materials } = s.colonies[p.world];
    for (const [id, n] of Object.entries(p.digs ?? {})) materials[id] = Math.min(data.materials.find(m => m.id === id)!.most, materials[id] + n);
  }
  if (!s.projects.now || whyStill(data, s)) return;
  const p = projectOf(data, s.projects.now);
  const { materials } = s.colonies[p.world];
  moveMoney(s, p.name, -cents(p.millionsEachMonth), 'investment');
  for (const [id, n] of Object.entries(p.uses ?? {})) materials[id] = Math.round((materials[id] - n) * 1000) / 1000;
  const built = monthsBuilt(s, p.id) + 1;
  const done = built >= p.months;
  s.projects = { now: done ? null : p.id, built: { ...s.projects.built, [p.id]: built } };
  if (done) {
    changeConfidence(s, p.confidence, `${p.name} is finished`);
    for (const w of data.worlds) cheerUp(data, s, w, p.cheers);
    tell(s, 'good', `${p.name} is finished`, `${p.done} ${learn(s, p.science)}`.trim(), true);
  } else if (built * 2 >= p.months && (built - 1) * 2 < p.months) tell(s, 'plain', `${p.name} is half built`, 'You can see it from the window.', false);
}
