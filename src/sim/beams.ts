// Power that travels as light. Sun cannons send it, and power dishes in the other towns catch it. The player's own
// towns come first, and Earth buys the rest. Numbers are in beams.json, and what each building can do is in cargo.json.
import { planMonth } from './colony';
import { met } from './conditions';
import { cargoOf, goesTo, onOrIn, worldOf } from './data';
import { asBuilt, standing } from './map';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Colony, Effect, GameData, GameState } from './types';

export const beamsOpen = (data: GameData, s: GameState): boolean => met(s, data.beams.needs);

/** Dishes that could catch something this month. */
const dishes = (data: GameData, c: Colony, month: number) => standing(c).filter(m => cargoOf(data, m.cargo).catches && !m.repair && m.outUntil <= month);
const couldCatch = (data: GameData, c: Colony, month: number): number => dishes(data, c, month).reduce((n, m) => n + cargoOf(data, m.cargo).catches!, 0);

export interface BeamPlan {
  /** kilowatts that leave the sun cannons this month */
  sent: number;
  /** what would leave them if every one of them had power and a crew */
  most: number;
  /** who has dishes, what they could catch, and what reaches them */
  towns: { id: string; could: number; gets: number }[];
  /** what nobody catches, and what Earth pays for it */
  sold: number;
  pays: number;
}

export function beamPlan(files: GameData, s: GameState): BeamPlan {
  let [sent, most] = [0, 0];
  for (const { id } of files.worlds) {
    const c = s.colonies[id];
    if (!c || c.people === 0 || !c.machines.some(m => m.spot !== null && cargoOf(files, m.cargo).beams)) continue;
    const rules = rulesFor(files, s, id);
    const sum = (list: Colony['machines']) => list.reduce((n, m) => n + (asBuilt(rules, m).beams ?? 0), 0);
    sent += sum(planMonth(rules, c, s.month).running);
    most += sum(standing(c));
  }
  const towns = files.worlds.map(({ id }) => ({ id, could: s.colonies[id]?.people > 0 ? couldCatch(files, s.colonies[id], s.month) : 0, gets: 0 })).filter(t => t.could > 0);
  // One dish for everybody, then the second one. The biggest town is always the first.
  towns.sort((a, b) => s.colonies[b.id].people - s.colonies[a.id].people || (a.id < b.id ? -1 : 1));
  let left = sent;
  const one = Math.max(1, ...files.cargo.map(k => k.catches ?? 0));
  for (let again = true; again && left > 0; ) {
    again = false;
    for (const t of towns) {
      const n = Math.min(one, t.could - t.gets, left);
      if (n <= 0) continue;
      t.gets += n;
      left -= n;
      again = true;
    }
  }
  const { kwMillions, kwMost } = rulesFor(files, s).beams;
  const sold = Math.round(left);
  const buys = Math.min(sold, kwMost);
  // The first streets to shine at night pay the most.
  return { sent: Math.round(sent), most: Math.round(most), towns, sold, pays: cents(kwMillions * buys * (1 - buys / (2 * kwMost))) };
}

/** Light that still looks for a dish, when those that are packed or on their way have got theirs. */
export function spareLight(files: GameData, s: GameState): number {
  if (!beamsOpen(files, s)) return 0;
  const waiting = Object.values(s.colonies).flatMap(c => c.machines.filter(m => m.spot === null).map(m => cargoOf(files, m.cargo).catches ?? 0));
  const flying = s.flights.flatMap(f => f.ships).flatMap(x => Object.entries(x.load).map(([id, n]) => (cargoOf(files, id).catches ?? 0) * n));
  return Math.max(0, beamPlan(files, s).sold - [...waiting, ...flying].reduce((a, b) => a + b, 0));
}

/** Towns that could have a power dish, and those where light arrives. */
export function litTowns(files: GameData, s: GameState): { lit: number; all: number } {
  const towns = files.worlds.filter(w => s.colonies[w.id].people > 0 && files.cargo.some(k => k.catches && goesTo(k, w)));
  return { lit: towns.filter(w => s.colonies[w.id].beams > 0).length, all: towns.length };
}

export const beamMoney = (files: GameData, s: GameState): number => (beamsOpen(files, s) ? beamPlan(files, s).pays : 0);

/** What Earth pays for the light of this month. */
export function payForBeams(files: GameData, s: GameState): void {
  moveMoney(s, 'Light sold to Earth', beamMoney(files, s), 'income');
}

/** On the first day of a month the cannons are pointed again. */
export function beamsMonth(files: GameData, s: GameState): void {
  const { towns } = beamsOpen(files, s) ? beamPlan(files, s) : { towns: [] };
  for (const [id, c] of Object.entries(s.colonies)) {
    const gets = Math.round(towns.find(t => t.id === id)?.gets ?? 0);
    if (gets === 0 && c.beams > 0 && couldCatch(files, c, s.month) > 0) tell(s, 'bad', `It is dark ${onOrIn(worldOf(files, id))}`, 'No light reaches the power dishes there any more.', true);
    c.beams = gets;
  }
}

/** A dish gives only what it catches. */
export function beamEffects(base: GameData, s: GameState, worldId: string): Effect[] {
  const share = shareOf(base, s, worldId);
  if (share === null || share >= 1) return [];
  return base.cargo.filter(k => k.catches).flatMap(k => Object.keys(k.makes ?? {}).map(good => ({ change: `${k.id}.makes.${good}`, times: share })));
}
export const beamKey = (base: GameData, s: GameState, worldId: string): string => `${shareOf(base, s, worldId) ?? ''}`;
function shareOf(base: GameData, s: GameState, worldId: string): number | null {
  const c = s.colonies[worldId];
  if (!c || c.people === 0) return null;
  const could = couldCatch(base, c, s.month);
  return could === 0 ? null : Math.round((100 * Math.min(could, c.beams)) / could) / 100;
}
