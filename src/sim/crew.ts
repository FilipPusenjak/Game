// People with a name: hiring them, giving them a job, sending them to another world and losing them.
import { isJanuary } from './calendar';
import { bodyOf, worldOf } from './data';
import { changeConfidence } from './investors';
import { happens, roll } from './luck';
import { tell } from './news';
import type { CrewJob, Effect, Flaw, GameData, GameState, Person } from './types';

export const jobOf = (data: GameData, id: string): CrewJob => {
  const job = data.crew.jobs.find(j => j.id === id);
  if (!job) throw new Error(`There is no crew job called "${id}".`);
  return job;
};
export const flawOf = (data: GameData, id: string): Flaw => {
  const flaw = data.crew.flaws.find(f => f.id === id);
  if (!flaw) throw new Error(`There is no flaw called "${id}".`);
  return flaw;
};
/** 2 is great, 1 is fair, 0 is no idea. */
export const levelAt = (p: Person, job: string) => p.skills[job] ?? 0;
export const crewAt = (s: GameState, place: string | null) => s.crew.filter(p => p.where === place && !p.flying);
export const holderOf = (s: GameState, job: string) => s.crew.find(p => p.job === job);

/** Half of a change: 0.7 times becomes 0.85 times, and plus 2 becomes plus 1. */
function half(e: Effect): Effect {
  if (e.times !== undefined) return { change: e.change, times: (1 + e.times) / 2 };
  return e.plus !== undefined ? { change: e.change, plus: Math.floor(e.plus / 2) } : e;
}

/** A short text that is different whenever the crew changes the rules in another way. */
export const crewKey = (s: GameState) => s.crew.filter(p => p.job).map(p => `${p.job}${levelAt(p, p.job!)}${p.flaw}`).join();

/** What the crew changes in the rules of one world. Jobs on Earth and flaws count everywhere. */
export function crewEffects(data: GameData, s: GameState, worldId: string): Effect[] {
  const list: Effect[] = [];
  for (const p of s.crew) {
    if (!p.job) continue;
    const job = jobOf(data, p.job);
    const level = levelAt(p, job.id);
    if (level > 0 && (job.on === null || job.on === worldId)) list.push(...(level > 1 ? job.effects : job.effects.map(half)));
    list.push(...flawOf(data, p.flaw).effects);
  }
  return list;
}

/** Three strangers, each great at one thing, fair at another, and with one flaw. */
function applicants(data: GameData, s: GameState): Person[] {
  const { jobs, flaws, names, families, hiring } = data.crew;
  const pick = <T>(list: T[], what: string, i: number) => list[Math.floor(roll(s.luck, what, s.month, `applicant${i}`) * list.length)];
  const out: Person[] = [];
  for (let i = 1; i <= hiring.applicants; i++) {
    // One for Earth, one for another world, and the others for anything.
    const free = jobs.filter(j => !out.some(p => p.skills[j.id] === 2));
    const main = pick(free.filter(j => i > 2 || (j.on === null) === (i === 1)), 'hireSkill', i);
    const second = pick(jobs.filter(j => j !== main), 'hireSecond', i);
    const flaw = pick(flaws.filter(f => (!f.staysOnEarth && !f.leavesAfterMonths) || main.on === null).filter(f => !out.some(p => p.flaw === f.id)), 'hireFlaw', i);
    const known = [...s.crew, ...out].map(p => p.name.split(' ')[0]);
    const name = `${pick(names.filter(n => !known.includes(n)), 'hireName', i)} ${pick(families, 'hireFamily', i)}`;
    out.push({ id: s.month * 10 + i, name, look: Math.floor(roll(s.luck, 'hireLook', s.month, `applicant${i}`) * 100000), skills: { [second.id]: 1, [main.id]: 2 }, flaw: flaw.id, where: null, flying: false, job: null, since: s.month, joined: s.month });
  }
  return out;
}

function isHiringMonth(data: GameData, month: number): boolean {
  const { firstRounds, everyMonths } = data.crew.hiring;
  const last = firstRounds[firstRounds.length - 1];
  return firstRounds.includes(month) || (month > last && (month - last) % everyMonths === 0);
}

/** Takes the job they are best at, if nobody is doing it. */
export function settleIn(data: GameData, s: GameState, p: Person): void {
  const open = data.crew.jobs.filter(j => j.on === bodyWhere(data, p) && !holderOf(s, j.id) && levelAt(p, j.id) > 0).sort((a, b) => levelAt(p, b.id) - levelAt(p, a.id));
  if (open.length > 0) giveJob(s, p, open[0].id);
}
/** The world they are on, whichever town they live in. Null for Earth. */
const bodyWhere = (data: GameData, p: Person) => (p.where === null ? null : bodyOf(worldOf(data, p.where)));
function giveJob(s: GameState, p: Person, job: string | null): void {
  p.job = job;
  p.since = s.month;
}

export function whyNotHire(s: GameState, id: number): string | null {
  return s.applicants.some(p => p.id === id) ? null : 'That person has gone.';
}
export function hire(data: GameData, s: GameState, id: number): void {
  const p = { ...s.applicants.find(x => x.id === id)!, joined: s.month };
  s.applicants = [];
  s.crew.push(p);
  settleIn(data, s, p);
}

export function whyNotAssign(data: GameData, s: GameState, id: number, job: string | null): string | null {
  const p = s.crew.find(x => x.id === id);
  if (!p) return 'Nobody here has that name.';
  if (p.flying) return `${p.name} is away on a ship.`;
  if (job === null) return p.job ? null : 'They have no job now.';
  const kind = data.crew.jobs.find(j => j.id === job);
  if (!kind) return 'There is no such job.';
  if (kind.on !== bodyWhere(data, p)) return `This job is on ${kind.on === null ? 'Earth' : worldOf(data, kind.on).name}.`;
  return p.job === job ? 'They are doing it already.' : null;
}
export function assign(s: GameState, id: number, job: string | null): void {
  const p = s.crew.find(x => x.id === id)!;
  const before = job && holderOf(s, job);
  if (before) giveJob(s, before, null);
  giveJob(s, p, job);
}

/** Why these people cannot fly on one ship, or null. They are some of the people already on board. */
export function whyNotBoard(data: GameData, s: GameState, ids: number[], people: number): string | null {
  for (const id of ids) {
    const p = s.crew.find(x => x.id === id);
    if (!p || p.where !== null || p.flying) return 'Somebody on the list is not on Earth.';
    if (flawOf(data, p.flaw).staysOnEarth) return `${p.name} will never get on a rocket.`;
  }
  if (new Set(ids).size !== ids.length) return 'Nobody can fly twice.';
  return ids.length > people ? `${ids.length} of your crew want to fly, and there is room for ${people} people.` : null;
}
export function board(s: GameState, ids: number[]): void {
  for (const p of s.crew) {
    if (!ids.includes(p.id)) continue;
    p.flying = true;
    p.job = null;
  }
}
export function land(data: GameData, s: GameState, ids: number[], worldId: string): void {
  for (const p of s.crew) {
    if (!ids.includes(p.id)) continue;
    p.flying = false;
    p.where = worldId;
    settleIn(data, s, p);
  }
}

/** Somebody who was away on a special mission is back at work. */
export function comeHome(data: GameData, s: GameState, id: number): void {
  const p = s.crew.find(x => x.id === id);
  if (!p) return;
  p.flying = false;
  settleIn(data, s, p);
}

export function lose(data: GameData, s: GameState, ids: number[], how: string): void {
  for (const p of s.crew.filter(x => ids.includes(x.id))) {
    s.fallen = [...s.fallen, { name: p.name, look: p.look, month: s.month, how }];
    tell(s, 'bad', `${p.name} is dead`, `${how}${p.job ? ` You have no ${jobOf(data, p.job).name.toLowerCase()} now.` : ''}`, true);
  }
  s.crew = s.crew.filter(p => !ids.includes(p.id));
}

/** When people die on a world, luck decides whether somebody with a name is among them. */
export function crewDeaths(data: GameData, s: GameState, worldId: string, dead: number, left: number, how: string): void {
  const here = crewAt(s, worldId);
  const gone = here.filter(p => left === 0 || happens((100 * dead) / (dead + left), s.luck, 'crewDies', s.month, `crew${p.id}`));
  for (const p of here) if (here.length - gone.length > left && !gone.includes(p)) gone.push(p);
  lose(data, s, gone.map(p => p.id), how);
}

/** Below this many people with a name, the clock stops when somebody wants to join. Later they simply wait. */
const FEW = 3;

/** At the start of a month: people learn, leave, annoy the investors, and new ones knock on the door. */
export function crewMonth(data: GameData, s: GameState): void {
  const { learnMonths } = data.crew.hiring;
  for (const p of s.crew) {
    if (p.job && levelAt(p, p.job) < 2 && s.month - p.since > 0 && (s.month - p.since) % learnMonths === 0) {
      p.skills = { ...p.skills, [p.job]: levelAt(p, p.job) + 1 };
      tell(s, 'good', `${p.name} has learned a lot`, `They are now ${levelAt(p, p.job) === 2 ? 'great' : 'fair'} at ${jobOf(data, p.job).skill}.`, false);
    }
    const flaw = flawOf(data, p.flaw);
    if (p.job && flaw.confidenceEachJanuary && isJanuary(data, s.month)) changeConfidence(s, flaw.confidenceEachJanuary, `${p.name}: ${flaw.name.toLowerCase()}`);
    if (flaw.leavesAfterMonths && p.where === null && !p.flying) {
      const left = p.joined + flaw.leavesAfterMonths - s.month;
      if (left === 12) tell(s, 'plain', `${p.name} is losing patience`, `They will leave in a year if you do not send them to ${data.worlds[0].name}.`, true);
      if (left === 0) tell(s, 'bad', `${p.name} has left the company`, `They dreamed of ${data.worlds[0].name}, and you never sent them.`, true);
    }
  }
  s.crew = s.crew.filter(p => {
    const { leavesAfterMonths } = flawOf(data, p.flaw);
    return !leavesAfterMonths || p.where !== null || p.flying || p.joined + leavesAfterMonths > s.month;
  });
  if (s.silence || !isHiringMonth(data, s.month)) return;
  s.applicants = applicants(data, s);
  tell(s, 'plain', `${s.applicants.length} people want to work for you`, 'You can hire one of them. They wait until the next ones come.', s.crew.length < FEW);
}
