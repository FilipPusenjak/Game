// Groups of people who want to live on Mars. They pay once, and cost money every month like everybody else. Whoever
// gets what they asked for brings something that no money can buy. All of them are in newcomers.json.
import { monthName, nextWindow, windowOpen } from './calendar';
import { planMonth } from './colony';
import { met, placesOn } from './conditions';
import { cargoOf, midSentence, onOrIn, townName, worldOf } from './data';
import { changeConfidence } from './investors';
import { happens, wholeNumber } from './luck';
import { bedsIn, standing } from './map';
import { cents, moveMoney } from './money';
import { cheerUp } from './mood';
import { tell } from './news';
import { grounded } from './pads';
import { rivalIsHere, slowDown } from './rival';
import { rulesFor } from './rules';
import type { Effect, GameData, GameState, Group, Load, Newcomers, Want, World } from './types';

export const freshNewcomers = (): Newcomers => ({ asking: null, coming: [], homes: {}, refused: {}, next: 0 });
export const newcomersOpen = (data: GameData, s: GameState): boolean => met(s, data.newcomers.needs);
export const groupOf = (data: GameData, id: string): Group => data.newcomers.groups.find(g => g.id === id)!;

/** Several names in one row of words, with a single "and" before the last. */
const allOf = (names: string[]): string => names.join(', ').replace(/ and /g, ', ').replace(/, ([^,]*)$/, ' and $1');

/** The circus has, the beekeepers have. */
export const does = (g: Group, one: string, many: string): string => `${g.name} ${g.single ? one : many}`;

/** The towns where they could live. */
export const homesFor = (data: GameData, s: GameState): World[] => placesOn(s, data.newcomers.to).filter(id => s.colonies[id]?.people > 0).map(id => worldOf(data, id));
/** What they pay, half of it when they hear yes and half when nothing is missing. */
export const halfPay = (data: GameData, s: GameState, g: Group): number => cents((g.millions * rulesFor(data, s).newcomers.payTimes) / 2);
/** What they cost every month from the day they land, in the town where they live. Only the first people of a town earn money with TV, so it matters how many come before them. */
export function costsEachMonth(data: GameData, s: GameState, g: Group, town: string, before = 0): number {
  const { upkeepMillions, earnsMillions } = worldOf(rulesFor(data, s, town), town);
  const c = s.colonies[town];
  const earns = Math.max(0, Math.min(earnsMillions.firstPeople - c.people - before, g.people)) * earnsMillions.perPerson;
  return cents(g.people * upkeepMillions.perPerson - earns + g.eachMonth);
}

/** What everybody who was told yes and has not landed yet will cost every month. */
export function costsOnTheWay(data: GameData, s: GameState): number {
  const before: Record<string, number> = {};
  let sum = 0;
  for (const { id, town } of s.newcomers.coming) {
    const g = groupOf(data, id);
    sum += costsEachMonth(data, s, g, town, before[town]);
    before[town] = (before[town] ?? 0) + g.people;
  }
  return cents(sum);
}

/** People who will live in a town soon: those who were told yes and have not landed yet. */
export const comingTo = (data: GameData, s: GameState, town: string): number => s.newcomers.coming.filter(x => x.town === town).reduce((n, x) => n + groupOf(data, x.id).people, 0);

/** When those who have not left yet will land, and with how many people. */
export function landingsAhead(data: GameData, s: GameState): { town: string; lands: number; load: Load }[] {
  const person = data.cargo.find(k => k.type === 'people')!.id;
  return s.newcomers.coming.filter(x => x.lands === null).map(x => ({ town: x.town, lands: leavesIn(data, s) + worldOf(data, x.town).travelMonths, load: { [person]: groupOf(data, x.id).people } }));
}
/** The next month in which a ship with settlers can leave Earth. */
export const leavesIn = (data: GameData, s: GameState): number => nextWindow(worldOf(data, data.newcomers.to), Math.max(s.month + 1, grounded(s) ?? 0));

export interface Asked {
  words: string;
  ok: boolean;
  /** the building that is missing, if that is what it is about */
  building?: string;
  /** how many of them */
  lacks?: number;
  /** beds that are kept for others who are coming too */
  others?: number;
}

/** What a group needs in a town, and what is there already. Beds come first, and everybody wants one. */
export function wantsIn(files: GameData, s: GameState, g: Group, town: string): Asked[] {
  const data = rulesFor(files, s, town);
  const c = s.colonies[town];
  const here = s.newcomers.homes[g.id]?.town === town;
  const waits = comingTo(files, s, town);
  const soon = here ? c.people : c.people + waits + (s.newcomers.coming.some(x => x.id === g.id && x.town === town) ? 0 : g.people);
  const beds = bedsIn(data, c);
  const others = waits - (s.newcomers.coming.some(x => x.id === g.id && x.town === town) ? g.people : 0);
  // Whatever kills people if it is missing has to be made here, for them as well.
  const { flows } = planMonth(data, { ...c, people: soon }, s.month);
  const vital = data.goods.filter(x => x.whenShort.rule === 'peopleDie');
  const enough = vital.every(({ id }) => flows[id].made + flows[id].earth - flows[id].crates >= flows[id].need * 0.999);
  const list: Asked[] = [
    { words: here ? 'A bed for everybody' : `${g.people} free beds`, ok: beds >= soon, ...(!here && others > 0 && { others }) },
    { words: `${allOf(vital.map((x, i) => (i === 0 ? x.name : midSentence(data, x.name))))} for ${here ? 'everybody' : `${g.people} more`}`, ok: enough },
  ];
  const say = (w: Want): Asked => {
    if ('has' in w) {
      const { name, plural } = cargoOf(data, w.has);
      const n = w.count ?? 1;
      const have = standing(c).filter(m => m.cargo === w.has).length;
      return { words: n === 1 ? name : `${n} ${midSentence(data, plural)}`, ok: have >= n, ...(have < n ? { building: w.has, lacks: n - have } : {}) };
    }
    if ('mood' in w) return { words: `A mood of ${w.mood} or more`, ok: c.mood >= w.mood };
    if ('ware' in w) return { words: data.trade.wares.find(x => x.id === w.ware)!.name, ok: c.wares.includes(w.ware) };
    if ('job' in w) return { words: `Main job: ${data.townJobs.find(j => j.id === w.job)!.name.toLowerCase()}`, ok: s.townJobs[town]?.job === w.job && s.townJobs[town].from <= s.month };
    return { words: `No more than ${w.atMost} people in town`, ok: soon <= w.atMost };
  };
  return [...list, ...g.wants.map(say)];
}

/** Buildings that settlers in this town, or on their way to it, still wait for. Mayors read it too. */
export function buildingsWanted(files: GameData, s: GameState, town: string): string[] {
  const ids = [...s.newcomers.coming.filter(x => x.town === town).map(x => x.id), ...Object.entries(s.newcomers.homes).filter(([, h]) => h.town === town && h.happy === null).map(([id]) => id)];
  const most: Record<string, number> = {};
  for (const id of ids) for (const w of wantsIn(files, s, groupOf(files, id), town)) if (w.building) most[w.building] = Math.max(most[w.building] ?? 0, w.lacks!);
  return Object.entries(most).flatMap(([id, n]) => Array<string>(n).fill(id));
}

// ---------- what they bring ----------

const living = (s: GameState) => Object.entries(s.newcomers.homes).filter(([, h]) => s.colonies[h.town]?.people > 0);
const atHome = (s: GameState) => living(s).filter(([, h]) => h.happy !== null);
export const newcomerKey = (s: GameState): string => living(s).map(([id, h]) => `${id}@${h.town}${h.happy === null ? '' : '+'}`).join();
/** What they bring once they feel at home, and what they cost from the day they land. */
export const newcomerEffects = (data: GameData, s: GameState, worldId: string): Effect[] =>
  living(s).flatMap(([id, h]) => {
    const { gives, eachMonth } = groupOf(data, id);
    return [...(h.town === worldId ? [{ change: 'world.upkeepMillions.fixed', plus: eachMonth }] : []), ...(h.happy !== null && (gives.everywhere || h.town === worldId) ? gives.effects : [])];
  });
/** How many live there already and still lack something. */
export const stillWaiting = (s: GameState): number => living(s).length - atHome(s).length;
/** How many groups have everything they asked for. */
export const groupsAtHome = (s: GameState): number => atHome(s).length;

// ---------- what the player decides ----------

export function whyNotWelcome(data: GameData, s: GameState, town: string | null): string | null {
  if (!s.newcomers.asking) return 'Nobody asks for a home now.';
  if (town === null) return null;
  return homesFor(data, s).some(w => w.id === town) ? null : 'Choose one of your towns.';
}

const nextAsk = (data: GameData, s: GameState) => {
  const { low, high } = rulesFor(data, s).newcomers;
  return s.month + wholeNumber(Math.round(low), Math.round(high), s.luck, 'newcomersGap', s.month, 'gap');
};

export function welcome(data: GameData, s: GameState, town: string | null): void {
  const g = groupOf(data, s.newcomers.asking!.id);
  s.newcomers = { ...s.newcomers, asking: null, next: nextAsk(data, s) };
  if (town === null) {
    sentAway(data, s, g);
    return;
  }
  moveMoney(s, 'Settlers', halfPay(data, s, g), 'income');
  s.newcomers = { ...s.newcomers, coming: [...s.newcomers.coming, { id: g.id, town, lands: null }] };
}

function sentAway(data: GameData, s: GameState, g: Group): void {
  const { refusedHelps } = data.newcomers;
  s.newcomers = { ...s.newcomers, refused: { ...s.newcomers.refused, [g.id]: s.month } };
  const there = rivalIsHere(data, s);
  if (there) slowDown(data, s, -refusedHelps);
  tell(s, 'plain', `${g.name}: not now`, there ? `${data.rival.short} has asked them to dinner.` : 'They will ask again some day.', false);
}

// ---------- month by month ----------

/** At the end of a month whoever still waits for something lets the town know. */
export function missingMonth(data: GameData, s: GameState): void {
  const { mood, words } = data.newcomers.missing;
  for (const h of Object.values(s.newcomers.homes)) {
    const c = s.colonies[h.town];
    if (h.happy === null && c?.people > 0 && !c.talk.some(t => t.words === words)) c.talk = [...c.talk, { words, points: mood }];
  }
}

/** In the morning: ships leave and land, and somebody may ask for a home. */
export function newcomersMonth(files: GameData, s: GameState): void {
  if (!newcomersOpen(files, s)) return;
  const { first, waits, again, groups, to, atHome: thanks } = files.newcomers;
  if (s.newcomers.next === 0) s.newcomers = { ...s.newcomers, next: s.month + first };
  const world = worldOf(files, to);
  // They have a ship of their own, but even they have to wait for a window.
  if (windowOpen(world, s.month) && !grounded(s) && !s.hold) for (const x of s.newcomers.coming) if (x.lands === null) leave(files, s, x);
  for (const x of s.newcomers.coming) {
    if (x.lands === null || x.lands > s.month) continue;
    s.newcomers = { ...s.newcomers, coming: s.newcomers.coming.filter(y => y !== x), homes: { ...s.newcomers.homes, [x.id]: { town: x.town, since: s.month, happy: null } } };
  }
  for (const [id, h] of Object.entries(s.newcomers.homes)) {
    if (h.happy !== null || s.colonies[h.town].people === 0) continue;
    const g = groupOf(files, id);
    if (wantsIn(files, s, g, h.town).some(w => !w.ok)) continue;
    moveMoney(s, 'Settlers', halfPay(files, s, g), 'income');
    s.newcomers = { ...s.newcomers, homes: { ...s.newcomers.homes, [id]: { ...h, happy: s.month } } };
    cheerUp(files, s, worldOf(files, h.town), thanks.mood);
    changeConfidence(s, thanks.confidence, `${does(g, 'feels', 'feel')} at home`);
    tell(s, 'good', `${does(g, 'feels', 'feel')} at home`, `${g.home} ${g.gives.words}.`, false);
  }
  if (s.silence) return;
  const { asking } = s.newcomers;
  if (asking) {
    if (asking.until > s.month) return;
    const g = groupOf(files, asking.id);
    s.newcomers = { ...s.newcomers, asking: null, next: nextAsk(files, s), refused: { ...s.newcomers.refused, [g.id]: s.month } };
    tell(s, 'plain', `${does(g, 'has', 'have')} stopped waiting`, 'They may ask again in a few years.', false);
    return;
  }
  // Word gets round: nobody new asks while too many still wait for what they were promised.
  if (s.month < s.newcomers.next || s.hold || stillWaiting(s) >= files.newcomers.mostWaiting) return;
  const free = groups.filter(g => !s.newcomers.homes[g.id] && !s.newcomers.coming.some(x => x.id === g.id) && (s.newcomers.refused[g.id] ?? -again) + again <= s.month && met(s, g.needs));
  if (free.length === 0 || homesFor(files, s).length === 0) {
    s.newcomers = { ...s.newcomers, next: nextAsk(files, s) };
    return;
  }
  const g = free[wholeNumber(0, free.length - 1, s.luck, 'newcomers', s.month, 'who')];
  s.newcomers = { ...s.newcomers, asking: { id: g.id, until: s.month + waits } };
  tell(s, 'plain', `${g.people} ${g.one} want to live ${onOrIn(world)}`, g.note, false);
}

function leave(files: GameData, s: GameState, x: Newcomers['coming'][number]): void {
  const g = groupOf(files, x.id);
  const towns = homesFor(files, s);
  const home = towns.find(w => w.id === x.town) ?? towns[0];
  if (!home) return;
  const c = s.colonies[home.id];
  const lands = s.month + home.travelMonths;
  c.flightsSent += 1;
  const person = files.cargo.find(k => k.type === 'people')!.id;
  const look = s.designs[happens(50, s.luck, 'newcomersShip', s.month, g.id) ? 0 : s.designs.length - 1];
  s.flights.push({ id: `${home.id}/flight${c.flightsSent}`, world: home.id, launched: s.month, lands, group: g.id, ships: [{ name: 'Their ship', paint: look.paint, build: look.build, crew: [], load: { [person]: g.people }, risk: 0 }] });
  s.newcomers = { ...s.newcomers, coming: s.newcomers.coming.map(y => (y === x ? { ...x, town: home.id, lands } : y)) };
  tell(s, 'good', `${does(g, 'has', 'have')} left Earth`, `${g.people} people land in ${monthName(files, lands)}, and will live in ${townName(home)}.`, false);
}
