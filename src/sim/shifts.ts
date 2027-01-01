// Nobody can live for ever where the ground burns. Crews stay for one shift, and then others take their place.
// The player says how long a shift is. A short one is dear, and a long one makes people want to go home.
import { onOrIn, worldOf } from './data';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { rulesFor } from './rules';
import type { Colony, GameData, GameState, Shift, World } from './types';

export const freshShift = (world: World): { shift?: Shift } => (world.shifts ? { shift: { id: world.shifts.start, since: 1, late: false } } : {});

const optionOf = (world: World, id: string) => world.shifts!.options.find(o => o.id === id)!;

/** What it costs to bring this many people home and others here. */
export const swapCosts = (world: World, people: number): number => cents(world.shifts!.fixedMillions + world.shifts!.perPersonMillions * people);

/** The month at whose end the next crew comes. */
export const swapIn = (world: World, c: Colony): number => c.shift!.since + optionOf(world, c.shift!.id).months - 1;

/** What people think of it after so many months. */
export const shiftMood = (world: World, months: number): number => {
  const { fresh, eachMonth, least } = world.shifts!;
  return Math.max(least, Math.round(fresh - eachMonth * months));
};
export const awayFor = (c: Colony, month: number): number => Math.max(0, month - c.shift!.since);

export function whyNotShift(data: GameData, s: GameState, a: { world: string; option: string }): string | null {
  const world = data.worlds.find(w => w.id === a.world);
  if (!world?.shifts || !s.colonies[a.world]?.shift) return 'People stay there as long as they like.';
  return world.shifts.options.some(o => o.id === a.option) ? null : 'There is no such shift.';
}
export function setShift(s: GameState, a: { world: string; option: string }): void {
  const c = s.colonies[a.world];
  c.shift = { ...c.shift!, id: a.option };
}

/** At the end of a shift others come. Whoever has no money leaves people where they are. */
export function shiftsMonth(data: GameData, s: GameState): void {
  for (const { id, shifts } of data.worlds) {
    const c = s.colonies[id];
    if (!shifts || !c.shift) continue;
    const world = worldOf(rulesFor(data, s, id), id);
    if (c.people === 0) {
      c.shift = { ...c.shift, since: s.month + 1, late: false };
      continue;
    }
    if (s.month < swapIn(world, c)) continue;
    if (s.cash <= 0 && !s.silence) {
      if (!c.shift.late) tell(s, 'bad', `Nobody came to take over ${onOrIn(world)}`, 'The shift is over, but your cash is below zero. The crew stays, and is not happy about it.', true);
      c.shift = { ...c.shift, late: true };
      continue;
    }
    moveMoney(s, `New crew for ${world.name}`, -swapCosts(world, c.people), 'cost');
    c.shift = { ...c.shift, since: s.month + 1, late: false };
  }
}

/** What an average month of changing crews costs. */
export const shiftMoney = (data: GameData, s: GameState): number =>
  cents(-data.worlds.filter(w => w.shifts && s.colonies[w.id].people > 0).reduce((n, w) => n + swapCosts(worldOf(rulesFor(data, s, w.id), w.id), s.colonies[w.id].people) / optionOf(w, s.colonies[w.id].shift!.id).months, 0));

/** What changing crews costs in each of the coming months. */
export function* shiftsAhead(data: GameData, s: GameState): Generator<number, number> {
  const places = data.worlds.filter(w => w.shifts && s.colonies[w.id].people > 0).map(w => ({ world: worldOf(rulesFor(data, s, w.id), w.id), c: s.colonies[w.id], next: Math.max(s.month, swapIn(w, s.colonies[w.id])) }));
  for (let month = s.month; ; month++) {
    let sum = 0;
    for (const p of places) {
      if (month < p.next) continue;
      sum -= swapCosts(p.world, p.c.people);
      p.next = month + optionOf(p.world, p.c.shift!.id).months;
    }
    yield cents(sum);
  }
}
