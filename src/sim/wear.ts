// What changes once a world has passed the final test. Life gets cheaper, but towns get old: every month they
// wear a little more, so less work gets done, things break more often and people grumble, until the player has
// them renovated. Everything about it is in settings.json and worlds.json.
import { onOrIn } from './data';
import { standing } from './map';
import { cheerUp } from './mood';
import { spend } from './money';
import { tell } from './news';
import type { Colony, Effect, GameData, GameState, World } from './types';

/** How old a town is for the rules. It counts in steps, so that the numbers on the screen do not change every month. */
export const wornNow = (data: GameData, c: Colony): number => Math.floor(c.worn / data.settings.wear.step) * data.settings.wear.step;

/** What it does to a town that is this old, from 0 to 100. */
export function wornHarm(data: GameData, worn: number): { workTimes: number; breaksTimes: number; mood: number } {
  const { workTimes, breaksTimes, mood } = data.settings.wear.worst;
  const share = worn / 100;
  return { workTimes: 1 - (1 - workTimes) * share, breaksTimes: 1 + (breaksTimes - 1) * share, mood: Math.round(mood * share) };
}

export function wornEffects(data: GameData, s: GameState, worldId: string): Effect[] {
  const c = s.colonies[worldId];
  const worn = c && c.people > 0 ? wornNow(data, c) : 0;
  if (worn === 0) return [];
  const { workTimes, breaksTimes } = wornHarm(data, worn);
  return [{ change: 'settings.work.handsTimes', times: workTimes }, { change: 'settings.breakdowns.percentEachMonth', times: breaksTimes }];
}
export const wornKey = (data: GameData, s: GameState, worldId: string): string => {
  const c = s.colonies[worldId];
  return c && c.people > 0 ? String(wornNow(data, c)) : '';
};

/** Life is cheaper everywhere once a world no longer needs Earth. */
export const cheaperEffects = (data: GameData, s: GameState): Effect[] =>
  s.passed.flatMap(p => {
    const times = data.worlds.find(w => w.id === p.world)?.independence?.thenCostsTimes ?? 1;
    return times === 1 ? [] : data.worlds.filter(w => !w.of).map(w => ({ change: `${w.id}.upkeepMillions.perPerson`, times }));
  });

/** Every building costs the same. The older the town, the more there is to do. */
export const renovationPrice = (data: GameData, c: Colony): number =>
  Math.max(1, Math.round((standing(c).length * data.settings.wear.millionsForEachBuilding * c.worn) / 100));

/** While Earth is silent nothing can be bought, so people mend old walls with what they have. */
export const renovationParts = (data: GameData, c: Colony): { tonnes: number; good: string } => ({ tonnes: Math.max(1, Math.round(renovationPrice(data, c) * data.silence.renovate.eachMillion)), good: data.silence.renovate.good });

/** All towns that are at least so old, the oldest first. */
export const oldTowns = (data: GameData, s: GameState, from = data.settings.wear.asksAt): World[] =>
  data.worlds.filter(w => s.colonies[w.id]?.people > 0 && wornNow(data, s.colonies[w.id]) >= from).sort((a, b) => s.colonies[b.id].worn - s.colonies[a.id].worn);

export function whyNotRenovate(data: GameData, s: GameState, worldId: string): string | null {
  const c = s.colonies[worldId];
  if (!c || c.people === 0) return 'Nobody lives there.';
  if (wornNow(data, c) === 0) return 'Everything here is as good as new.';
  const price = renovationPrice(data, c);
  if (s.silence) {
    const { tonnes, good } = renovationParts(data, c);
    const have = Math.floor(c.stores[good].earth + c.stores[good].local);
    return have < tonnes ? `It takes ${tonnes} t of spare parts, and there are ${have} t.` : null;
  }
  return s.cash < price ? `It costs $${price}M, and you have $${Math.floor(Math.max(0, s.cash))}M.` : null;
}

export function renovate(data: GameData, s: GameState, world: World): void {
  const c = s.colonies[world.id];
  if (s.silence) {
    const { tonnes, good } = renovationParts(data, c);
    const local = Math.min(c.stores[good].local, tonnes);
    c.stores[good] = { local: c.stores[good].local - local, earth: c.stores[good].earth - (tonnes - local) };
  }
  spend(s, 'Renovating towns', renovationPrice(data, c), 'cost');
  c.worn = 0;
  cheerUp(data, s, world, data.settings.wear.cheers);
}

/** One more month, for every town. It begins when a world has passed the final test. */
export function wearTowns(data: GameData, s: GameState): void {
  if (s.passed.length === 0) return;
  const { years, healsEachMonth, asksAt, badAt } = data.settings.wear;
  for (const w of data.worlds) {
    const c = s.colonies[w.id];
    if (!c) continue;
    const before = wornNow(data, c);
    c.worn = c.people === 0 ? 0 : Math.max(0, Math.min(100, Math.round((c.worn + 100 / (years * 12) - healsEachMonth) * 1000) / 1000));
    const now = wornNow(data, c);
    if (before < asksAt && now >= asksAt) tell(s, 'plain', `Old buildings ${onOrIn(w)}`, 'Paint is coming off and doors no longer close. Less work gets done and things break more often, until somebody renovates the town.', false);
    if (before < badAt && now >= badAt) tell(s, 'bad', `Things are falling apart ${onOrIn(w)}`, 'Nobody has renovated anything for years. Less and less work gets done, and something breaks every week.', true);
  }
}
