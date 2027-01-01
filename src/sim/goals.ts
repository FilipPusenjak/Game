// Goals that investors suggest. The player takes one or none. Missing one never ends the game.
import { monthName } from './calendar';
import { percentFromEarth, planMonth } from './colony';
import { met, peopleOn, placesOn } from './conditions';
import { changeConfidence, ownsItself } from './investors';
import { roll } from './luck';
import { standing } from './map';
import { moveMoney } from './money';
import { tell } from './news';
import { rulesFor } from './rules';
import { working } from './satellites';
import type { GameData, GameState, Goal } from './types';

export const goalOf = (data: GameData, id: string): Goal => {
  const goal = data.investors.goals.list.find(g => g.id === id);
  if (!goal) throw new Error(`There is no goal called "${id}".`);
  return goal;
};

/** The number a goal is about, as it is now. */
export function goalNow(data: GameData, s: GameState, g: Goal): number {
  const c = g.world ? s.colonies[g.world] : undefined;
  switch (g.measure) {
    case 'people':
      return peopleOn(s, g.world!);
    case 'fromEarth': {
      if (c!.people === 0) return 100;
      const flow = planMonth(rulesFor(data, s, g.world), c!, s.month).flows[g.good!];
      return flow.need > 0 && flow.missing === 0 ? percentFromEarth(flow) : 100;
    }
    case 'satellites':
      return working(s).length;
    case 'buildings':
      return placesOn(s, g.world!).reduce((n, id) => n + standing(s.colonies[id]).length, 0);
    case 'jobs':
      return s.tally.jobs;
    case 'losses':
      return s.tally.rocketsLost + Object.values(s.colonies).reduce((n, x) => n + x.deaths, 0);
  }
}

/** The number to reach, or null if this goal makes no sense now. */
function targetOf(data: GameData, s: GameState, g: Goal): number | null {
  const now = goalNow(data, s, g);
  if (g.atMost !== undefined) return now > g.atMost + 10 ? g.atMost : null;
  if (g.atMostMore !== undefined) return now + g.atMostMore;
  const step = g.roundTo ?? 1;
  return Math.ceil((now + Math.max(g.more ?? 0, (now * (g.morePercent ?? 0)) / 100)) / step) * step;
}

const isLimit = (g: Goal) => g.atMost !== undefined || g.atMostMore !== undefined;
const reached = (g: Goal, now: number, target: number) => (isLimit(g) ? now <= target : now >= target);

/** What the goal says, with its number. Jobs are counted from the day it was taken. */
export const goalWords = (g: Goal, target: number, from: number) => g.words.replace('{n}', String(g.measure === 'jobs' ? target - from : target));

export function whyNotGoal(s: GameState, id: string): string | null {
  if (s.goal) return 'You are already working on a goal.';
  if (!s.suggested.some(g => g.id === id)) return 'Investors are not asking for this now.';
  return null;
}
export function takeGoal(s: GameState, id: string): void {
  const { until, ...goal } = s.suggested.find(g => g.id === id)!;
  s.goal = goal;
  s.suggested = [];
}

/** Every month: is the goal reached, is it too late, and is it time for new ones? */
export function goalsMonth(data: GameData, s: GameState): void {
  const { firstMonth, everyMonths, suggest, openMonths, list } = data.investors.goals;
  s.suggested = s.suggested.filter(g => g.until > s.month);
  if (s.goal) {
    const g = goalOf(data, s.goal.id);
    const late = s.month >= s.goal.due;
    const ok = reached(g, goalNow(data, s, g), s.goal.target);
    // "Nobody may die" is only kept once the time is over, and broken at once.
    const waits = g.atMostMore !== undefined;
    if (ok && (late || !waits)) {
      moveMoney(s, 'Goals for investors', g.rewardMillions, 'raised');
      changeConfidence(s, g.up, `Goal reached: ${g.name.toLowerCase()}`);
      tell(s, 'good', `Goal reached: ${g.name.toLowerCase()}`, `Your investors send $${g.rewardMillions}M and their best wishes.`, false);
      s.goal = null;
    } else if (late || (waits && !ok)) {
      changeConfidence(s, -g.down, `Goal missed: ${g.name.toLowerCase()}`);
      tell(s, 'bad', `Goal missed: ${g.name.toLowerCase()}`, `Your investors are disappointed. Confidence is now ${s.investors.confidence}.`, false);
      s.goal = null;
    }
  }
  if (s.month < firstMonth || (s.month - firstMonth) % everyMonths !== 0 || s.hold || s.goal || ownsItself(data, s)) return;
  const able = list.filter(g => met(s, g.needs)).flatMap(g => {
    const target = targetOf(data, s, g);
    return target === null ? [] : [{ id: g.id, target, from: goalNow(data, s, g), since: s.month, due: s.month + everyMonths, until: s.month + openMonths, luck: roll(s.luck, 'goal', s.month, g.id) }];
  });
  s.suggested = able.sort((a, b) => a.luck - b.luck).slice(0, suggest).map(({ luck, ...g }) => g);
  if (s.suggested.length) tell(s, 'plain', 'Your investors have a wish', `They suggest ${s.suggested.length} goals until ${monthName(data, s.month + everyMonths)}. You can take one of them, on the Company screen.`, false);
}
