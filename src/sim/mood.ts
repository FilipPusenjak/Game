// How people in a town feel, why, and what the player's town rules do about it.
// Every month the mood moves a little towards what life there is like now.
import { onOrIn, bodyOf, worldOf } from './data';
import { changeConfidence } from './investors';
import { heatReasons } from './heat';
import { iceReasons } from './ice';
import { asBuilt } from './map';
import { tell } from './news';
import type { Colony, Effect, GameData, GameState, MoodLevel, World } from './types';
import type { Plan } from './colony';
import { awayFor, shiftMood } from './shifts';
import { wornHarm, wornNow } from './wear';

export const levelOf = (data: GameData, c: Colony): MoodLevel => data.settings.mood.levels.find(l => l.id === c.level)!;
const optionOf = (data: GameData, c: Colony, rule: string) => {
  const r = data.townRules.find(x => x.id === rule)!;
  return r.options.find(o => o.id === c.rules[rule])!;
};

export function freshMood(data: GameData): Pick<Colony, 'mood' | 'level' | 'grief' | 'mourned' | 'rules' | 'nextStrike'> {
  const { start } = data.settings.mood;
  return { mood: start, level: levelAt(data, start), grief: 0, mourned: 0, rules: Object.fromEntries(data.townRules.map(r => [r.id, r.usual])), nextStrike: 0 };
}

const levelAt = (data: GameData, mood: number) => data.settings.mood.levels.filter(l => mood >= l.from).pop()!.id;

/** What the mood and the town rules change on this world. */
export function townEffects(base: GameData, s: GameState, worldId: string): Effect[] {
  const c = s.colonies[worldId];
  if (!c || c.people === 0) return [];
  return [...levelOf(base, c).effects, ...base.townRules.flatMap(r => optionOf(base, c, r.id).effects)];
}
export function townKey(base: GameData, s: GameState, worldId: string): string {
  const c = s.colonies[worldId];
  return !c || c.people === 0 ? '' : `${c.level},${base.townRules.map(r => c.rules[r.id]).join()}`;
}

export interface Reason {
  words: string;
  points: number;
}

/** Everything that makes people here happy or unhappy. The sum is where the mood is going. */
export function moodReasons(data: GameData, world: World, c: Colony, month: number, plan: Plan): Reason[] {
  const { base, bigTown, noBeds, shortOfAGood } = data.settings.mood;
  const list: Reason[] = [];
  const add = (words: string, points: number) => {
    const n = Math.round(points);
    if (n !== 0) list.push({ words, points: n });
  };
  add('Life in a small town', base);
  add('Good memories and great works', world.moodPlus);
  for (const f of world.feels ?? []) add(f.words, f.points);
  const height = world.floats && c.floats && world.floats.levels[c.floats.at];
  if (height) add(`Living in the ${height.name[0].toLowerCase()}${height.name.slice(1)}`, height.mood);
  const lead = world.rolls && c.rails && world.rolls.leads[c.rails.lead];
  if (lead) add(lead.name, lead.mood);
  if (world.shifts && c.shift) {
    const months = awayFor(c, month);
    add(months < 3 ? 'They have just come' : `${months} months without going home`, shiftMood(world, months));
  }
  for (const r of [...iceReasons(data, world, c), ...heatReasons(data, world, c)]) add(r.words, r.points);
  add('A big town wants more', -bigTown.points * Math.min(1, c.people / bigTown.people));
  add('Not enough beds', -noBeds * Math.max(0, 1 - plan.beds / c.people));
  for (const g of data.goods) {
    const flow = plan.flows[g.id];
    if (c.shortNow.includes(g.id) && g.whenShort.rule !== 'machinesBreak') add(`Not enough ${g.name.toLowerCase()}`, -shortOfAGood);
    else if (g.homeMadeCheers && flow.need > 0) add(`Fresh ${g.name.toLowerCase()}, made here`, (g.homeMadeCheers * Math.min(flow.made, flow.need)) / flow.need);
  }

  add(c.wares.length === 1 ? 'Something nice from another town' : `${c.wares.length} nice things from other towns`, c.wares.length * data.trade.cheers);
  for (const t of c.talk) add(t.words, t.points);

  // Homes are liked for what stands beside them, and other buildings are there for fun.
  let likes = 0;
  let homes = 0;
  const fun = new Map<string, { words: string; points: number }>();
  for (const m of c.machines) {
    if (m.spot === null) continue;
    const kind = asBuilt(data, m);
    if (kind.beds) {
      homes += kind.beds;
      likes += kind.beds * (kind.homeCheers ?? 0);
    }
    if (!kind.cheers || m.repair || m.outUntil > month || c.idleNow.includes(m.id)) continue;
    const now = fun.get(kind.id) ?? { words: kind.plural, points: 0 };
    now.points = Math.min(kind.cheers.points, now.points + (kind.cheers.points * kind.cheers.people) / c.people);
    fun.set(kind.id, now);
  }
  for (const f of fun.values()) add(f.words, f.points);
  if (homes > 0) add(likes > 0 ? 'What people see from their homes' : 'What stands beside their homes', likes / homes);
  for (const r of data.townRules) {
    const o = optionOf(data, c, r.id);
    add(`${r.name}: ${o.name.toLowerCase()}`, o.mood);
  }
  add('Everything is old and worn', wornHarm(data, wornNow(data, c)).mood);
  add('People they miss', -c.grief);
  return list;
}

export const moodTarget = (reasons: Reason[]) => Math.max(0, Math.min(100, reasons.reduce((n, r) => n + r.points, 0)));

/** The end of a month in a town. */
export function moodMonth(data: GameData, s: GameState, world: World, c: Colony, plan: Plan): void {
  const { moveEachMonth, grief, strike, levels } = data.settings.mood;
  if (c.people === 0) {
    Object.assign(c, freshMood(data), { mourned: c.deaths, rules: c.rules });
    return;
  }
  const died = c.deaths - c.mourned;
  c.mourned = c.deaths;
  c.grief = Math.round(100 * Math.min(grief.most, c.grief * grief.keepsTimes + (died > 0 ? grief.fixed + (grief.ifAllDied * died) / (died + c.people) : 0))) / 100;
  if (c.grief < 0.5) c.grief = 0;
  const reasons = moodReasons(data, world, c, s.month, plan);
  const target = moodTarget(reasons);
  c.mood += Math.max(-moveEachMonth, Math.min(moveEachMonth, target - c.mood));
  noteLevel(data, s, world, c, reasons);
  if (bodyOf(world) === strike.world && c.level === levels[0].id && s.month >= c.nextStrike) {
    c.nextStrike = s.month + strike.gapMonths;
    s.coming = [...s.coming, { month: s.month + 1, card: strike.card, who: null, says: '', ...(world.of ? { world: world.id } : {}) }];
  }
}

/** Changes the level when the mood has clearly left it, so that it never flickers between two. */
function noteLevel(data: GameData, s: GameState, world: World, c: Colony, reasons: Reason[]): void {
  const { levels } = data.settings.mood;
  const at = levels.findIndex(l => l.id === c.level);
  const should = levels.findIndex(l => l.id === levelAt(data, c.mood));
  if (should === at || (should < at && c.mood > levels[at].from - 2)) return;
  const next = levels[should];
  c.level = next.id;
  if (should < at && next.confidence) changeConfidence(s, next.confidence, `People ${onOrIn(world)} are ${next.name}`);
  if (s.quiet) return;
  const why = reasons.slice(1).filter(r => (should < at ? r.points < 0 : r.points > 0)).sort((a, b) => (should < at ? a.points - b.points : b.points - a.points)).slice(0, 2).map(r => r.words);
  const says = why.length ? ` ${should < at ? 'The worst of it' : 'They like it here'}: ${why.map(x => x[0].toLowerCase() + x.slice(1)).join(' and ')}.` : '';
  tell(s, should < at ? 'bad' : 'good', `People ${onOrIn(world)} are ${next.name}`, `${next.note}.${says}`, should === 0);
}

/** What people feel at once after something happened. */
export function cheerUp(data: GameData, s: GameState, world: World, points: number): void {
  const c = s.colonies[world.id];
  if (c.people === 0) return;
  c.mood = Math.max(0, Math.min(100, c.mood + points));
  c.level = levelAt(data, c.mood);
}

export function whyNotTownRule(data: GameData, s: GameState, worldId: string, rule: string, option: string): string | null {
  const c = s.colonies[worldId];
  if (!c) return 'There is no such place.';
  const r = data.townRules.find(x => x.id === rule);
  if (!r || !r.options.some(o => o.id === option)) return 'There is no such rule.';
  if (c.people === 0) return `Nobody lives ${onOrIn(worldOf(data, worldId))} yet.`;
  return c.rules[rule] === option ? 'That is already the rule.' : null;
}

export function setTownRule(s: GameState, worldId: string, rule: string, option: string): void {
  const c = s.colonies[worldId];
  c.rules = { ...c.rules, [rule]: option };
}
