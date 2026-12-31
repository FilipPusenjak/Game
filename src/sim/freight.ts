// What one world gives to another: goods that it can spare, and people who want to go further.
import { crewAt } from './crew';
import { placesOn } from './conditions';
import { planMonth } from './colony';
import { peopleOut } from './exploring';
import { rulesFor } from './rules';
import type { Colony, GameData, GameState, Good } from './types';

const tidy = (x: number) => Math.round(x * 1000) / 1000;

/**
 * What the towns on a world could give away of a good. They give only what they made themselves, only
 * while they make all they need, and never so much that they would have less than these months in store.
 */
function toSpare(files: GameData, s: GameState, body: string, good: Good, leavesMonths: number): { c: Colony; amount: number }[] {
  return placesOn(s, body).flatMap(id => {
    const c = s.colonies[id];
    if (!c || c.people === 0) return [];
    const { need, made } = planMonth(rulesFor(files, s, id), c, s.month).flows[good.id];
    if (made < (need * good.localAtMostPercent) / 100 - 0.01) return [];
    const { earth, local } = c.stores[good.id];
    const amount = Math.min(local, earth + local - need * leavesMonths - (good.packPlus ?? 0));
    return amount > 0.05 ? [{ c, amount }] : [];
  });
}

/** Takes goods from the towns of a world, from each the same share of what it can spare. Returns how much there was. */
export function takeGoods(files: GameData, s: GameState, body: string, good: Good, wanted: number, leavesMonths: number): number {
  if (wanted <= 0) return 0;
  const list = toSpare(files, s, body, good, leavesMonths);
  const all = list.reduce((n, x) => n + x.amount, 0);
  const moves = Math.min(wanted, all);
  for (const { c, amount } of list) c.stores[good.id].local = tidy(Math.max(0, c.stores[good.id].local - (moves * amount) / all));
  return tidy(moves);
}

/** People in a town who could leave it: some must stay, those with a name have their work there, and explorers are away. */
function free(files: GameData, s: GameState, id: string): number {
  const c = s.colonies[id];
  if (!c || c.people === 0) return 0;
  return Math.max(0, c.people - peopleOut(rulesFor(files, s, id), c) - Math.max(files.settings.towns.stay, crewAt(s, id).length));
}

/** How many people could leave a world for another one. */
export const peopleToSpare = (files: GameData, s: GameState, body: string): number => placesOn(s, body).reduce((n, id) => n + free(files, s, id), 0);

/** They leave the town that can spare the most, one after another. */
export function takePeople(files: GameData, s: GameState, body: string, n: number): void {
  const left = placesOn(s, body).map(id => ({ id, free: free(files, s, id) }));
  for (let i = 0; i < n; i++) {
    const from = left.reduce((a, b) => (b.free > a.free ? b : a));
    from.free -= 1;
    s.colonies[from.id].people -= 1;
  }
}
