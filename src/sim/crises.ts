// The great crises month by month: a warning, a year to get ready, the day it comes, and the report when it is over.
// Everybody hears of it a year before, and nothing about it is left to luck but which one it is.
import { monthName } from './calendar';
import { carry } from './choices';
import { met } from './conditions';
import { crewDeaths } from './crew';
import { canBreak, canGo, crisisOf, deadIn, fillStores, giveBack, harmAt, harmWords, hitAt, partOf, prepare, readiness } from './crisis';
import { midSentence } from './data';
import { changeConfidence } from './investors';
import { roll, wholeNumber } from './luck';
import { settle } from './map';
import { cents, moveMoney } from './money';
import { cheerUp } from './mood';
import { tell } from './news';
import { rivalIsHere, slowDown } from './rival';
import { working } from './satellites';
import type { CrisisNow, GameData, GameState, Result } from './types';

/** The first thing on the first day of a month. Nothing new begins during the final test, and what was coming waits until it is over. */
export function crisisMonth(data: GameData, s: GameState): void {
  if (s.crisis && s.crisis.ends !== null && s.crisis.ends <= s.month) finish(data, s, s.crisis);
  if (s.hold) {
    if (s.crisis?.ends === null) s.crisis = { ...s.crisis, strikes: s.crisis.strikes + 1, twist: s.crisis.twist + 1 };
    else s.nextCrisis = Math.max(s.nextCrisis, s.month + 3);
    return;
  }
  if (!s.crisis) {
    if (s.month >= s.nextCrisis) warn(data, s);
    return;
  }
  if (s.crisis.ends !== null) return;
  if (s.crisis.twist === s.month) twist(data, s, s.crisis);
  if (s.month >= s.crisis.strikes) strike(data, s, s.crisis);
}

function pick<T extends { often: number }>(list: T[], s: GameState, event: string): T {
  let left = roll(s.luck, event, s.month, 'pick') * list.reduce((n, x) => n + x.often, 0);
  return list.find(x => (left -= x.often) < 0) ?? list[list.length - 1];
}

/** Everybody hears that something is coming. Those that have never come before are first. */
function warn(data: GameData, s: GameState): void {
  const { first, warnMonths, force, twistLow, twistHigh, list } = data.crises;
  const open = list.filter(c => met(s, c.needs));
  if (open.length === 0) {
    s.nextCrisis = s.month + 3;
    return;
  }
  const seen = (id: string) => s.crisesOver.filter(x => x.id === id).length;
  const least = Math.min(...open.map(c => seen(c.id)));
  const kind = pick(open.filter(c => seen(c.id) === least), s, 'crisis');
  const years = Math.max(0, Math.floor((s.month - s.waited - first) / 12));
  const since = s.passed.length > 0 ? Math.floor((s.month - s.waited - Math.min(...s.passed.map(p => p.month))) / 12) : 0;
  s.crisis = {
    id: kind.id, warned: s.month, strikes: s.month + warnMonths, twist: s.month + wholeNumber(twistLow, twistHigh, s.luck, 'crisisTwist', s.month, kind.id),
    force: Math.round(Math.min(force.most, force.start + force.eachYear * years + force.eachYearAfterTest * since) * force.times), done: {}, leader: null, ends: null, hit: 0, ready: 0, grounds: false, closes: false, harm: null, worst: null,
  };
  // One great thing at a time.
  s.nextCard = Math.max(s.nextCard, s.month + 4);
  tell(s, 'bad', `A warning: ${midSentence(data, kind.name)}`, `${kind.warning} It is expected in ${monthName(data, s.month + warnMonths)}.`, true);
}

/** The news changes once: it will be stronger or weaker, sooner or later. */
function twist(data: GameData, s: GameState, now: CrisisNow): void {
  const { twists } = data.crises;
  if (twists.length === 0) return;
  const { name, says, force = 0, months = 0 } = pick(twists, s, 'crisisNews');
  s.crisis = { ...now, force: Math.max(10, now.force + force), strikes: Math.max(s.month + 1, now.strikes + months) };
  tell(s, 'plain', `${crisisOf(data, now.id).short}: ${midSentence(data, name)}`, `${says} It is expected in ${monthName(data, s.crisis.strikes)}.`, false);
}

/** What is true for every town, and not only for the first one. */
export function everywhere(data: GameData, s: GameState, { mood, ...r }: Result, name: string, why: string): void {
  carry(data, s, r, name, null, undefined, why);
  if (mood) for (const w of data.worlds) cheerUp(data, s, w, mood);
}
export function beginMeasure(data: GameData, s: GameState, id: string): void {
  const m = prepare(data, s, id);
  if (m.now) everywhere(data, s, m.now, m.id, m.name);
}

function strike(data: GameData, s: GameState, now: CrisisNow): void {
  const kind = crisisOf(data, now.id);
  const ready = readiness(data, s);
  const hit = hitAt(now.force, ready);
  const worst = harmAt(data, s, kind, hitAt(now.force, 0));
  const harm = harmAt(data, s, kind, hit);
  for (const m of kind.measures) if (m.fills && (now.done[m.id]?.ready ?? Infinity) <= s.month) fillStores(data, s, m.fills);
  giveBack(s);
  const ends = s.month + harm.months;
  s.crisis = { ...s.crisis!, ready, hit, harm, worst, ends, grounds: !!kind.grounds && harm.months > 0, closes: !!kind.closes && harm.months > 0 };

  const { dead = 0, breaks = 0, loses = 0, satellites = 0 } = kind.blow;
  const { small, serious } = data.settings.breakdowns;
  for (const world of data.worlds) {
    const c = s.colonies[world.id];
    const killed = deadIn(s, world.id, dead, hit);
    const chosen = <T>(list: T[], n: number, what: string): T[] => {
      const left = list.slice();
      return Array.from({ length: Math.min(n, list.length) }, (_, i) => left.splice(Math.floor(roll(s.luck, what, s.month, `${world.id}${i}`) * left.length), 1)[0]);
    };
    const gone = chosen(canGo(data, s, world.id), partOf(canGo(data, s, world.id).length, loses, hit), 'crisisTakes');
    for (const m of chosen(canBreak(data, s, world.id).filter(m => !gone.includes(m)), partOf(canBreak(data, s, world.id).length, breaks, hit), 'crisisBreaks')) {
      // Between a small breakdown and a serious one.
      m.repair = { tonnes: cents((small.tonnes + serious.tonnes) / 2), months: wholeNumber(small.monthsOutLow + 1, serious.monthsOutLow + 1, s.luck, 'crisisRepair', s.month, m.id) };
    }
    if (gone.length > 0) {
      c.machines = c.machines.filter(m => !gone.includes(m));
      settle(data, world, c);
    }
    if (killed > 0) {
      c.people -= killed;
      c.deaths += killed;
      crewDeaths(data, s, world.id, killed, c.people, `They died in ${midSentence(data, kind.name)}.`);
    }
  }
  const list = working(s);
  for (let i = partOf(list.length, satellites, hit); i > 0; i--) {
    const [b] = list.splice(Math.floor(roll(s.luck, 'crisisBurns', s.month, `${i}`) * list.length), 1);
    s.satellites = s.satellites.filter(x => x !== b);
  }
  moveMoney(s, kind.name, -harm.cash, 'cost');
  if (harm.confidence) changeConfidence(s, -harm.confidence, kind.name);
  if (s.crisis.grounds) waitForIt(s, ends);

  const them = rivalIsHere(data, s) ? ` ${kind.rival.says} It costs them ${kind.rival.months} months.` : '';
  if (them) slowDown(data, s, kind.rival.months);
  s.nextCard = Math.max(s.nextCard, s.month + 5);
  s.nextSpecial = Math.max(s.nextSpecial, s.month + 4);
  s.nextAlarm = Math.max(s.nextAlarm, s.month + 3);
  if (harm.months === 0) {
    tell(s, 'good', kind.name, `It came, and it did nothing to you.${them}`, false);
    return finish(data, s, s.crisis);
  }
  const words = harmWords(harm, !!kind.grounds);
  tell(s, 'bad', kind.name, `${kind.strikes} ${words.length > 0 ? `${words.join(', ')[0].toUpperCase()}${words.join(', ').slice(1)}.` : ''}${them}`, true);
  if (harm.months > 1) s.coming = [{ month: s.month, card: kind.card, who: null, says: '', crisis: kind.id }, ...s.coming];
}

/** While no rocket may leave, everybody who waits for one waits longer. */
function waitForIt(s: GameState, ends: number): void {
  const months = ends - s.month;
  for (const p of s.pads) if (p.job && p.job.kind !== 'launch') p.job.endsMonth = Math.max(p.job.endsMonth, ends);
  s.contracts = s.contracts.map(c => ({ ...c, until: c.until + months }));
  if (s.special) s.special = { ...s.special, until: Math.max(s.special.until, ends + 1) };
  if (s.goal) s.goal = { ...s.goal, due: s.goal.due + months };
}

/** Everything is as before, except for what is gone. */
function finish(data: GameData, s: GameState, now: CrisisNow): void {
  const { gapLow, gapHigh, wellFrom, badBelow, well, badly } = data.crises;
  const kind = crisisOf(data, now.id);
  s.crisis = null;
  s.nextCrisis = s.month + wholeNumber(gapLow, gapHigh, s.luck, 'crisisGap', s.month, 'gap');
  s.crisesOver = [...s.crisesOver, { id: kind.id, struck: now.strikes, ended: s.month, ready: now.ready, harm: now.harm!, worst: now.worst! }];
  for (const m of kind.measures) {
    const back = m.returns && now.done[m.id] ? cents(now.done[m.id].paid * m.returns) : 0;
    if (back > 0) moveMoney(s, `${m.name}: sold again`, back, 'raised');
  }
  const verdict = now.ready >= wellFrom ? well : now.ready < badBelow ? badly : null;
  if (verdict) everywhere(data, s, verdict, `after${kind.id}`, kind.name);
  tell(s, now.ready >= badBelow ? 'good' : 'plain', `${kind.name}: over`, `${kind.over}${verdict ? ` ${verdict.says}` : ''}`, true);
}

/** It ends sooner, because of what the player decided. */
export function shorten(s: GameState, months: number): void {
  if (s.crisis?.ends) s.crisis = { ...s.crisis, ends: Math.max(s.month + 1, s.crisis.ends - months) };
}
