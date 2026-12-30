// The final test: holding every ship back for one whole gap between windows.
import { monthName, nextWindow, windowOpen } from './calendar';
import { tryTo } from './actions';
import { offersThisMonth, freePads } from './company';
import { goodOf, worldOf } from './data';
import { copyGame } from './game';
import { finishMonth } from './month';
import { tell } from './news';
import type { GameData, GameState } from './types';

export function whyNotHold(data: GameData, s: GameState, worldId: string): string | null {
  const world = worldOf(data, worldId);
  if (!world.independence) return `${world.name} does not need to live alone.`;
  if (s.hold) return `You are already holding every ship back until ${monthName(data, s.hold.ends)}.`;
  if (!windowOpen(world, s.month)) return `You can only decide this when a window is open. The next is in ${monthName(data, nextWindow(world, s.month))}.`;
  if (s.flights.some(f => f.world === worldId)) return 'Ships are already on their way.';
  const { people } = s.colonies[worldId];
  if (people < world.independence.peopleToHold) return `${world.name} needs ${world.independence.peopleToHold} people before you can try. It has ${people}.`;
  return null;
}

export function startHold(data: GameData, s: GameState, worldId: string): void {
  const world = worldOf(data, worldId);
  const ends = nextWindow(world, s.month + 1);
  s.hold = { world: worldId, started: s.month, ends, peopleAtStart: s.colonies[worldId].people };
  tell(s, 'plain', `Every ship held back`, `${world.name} is on its own until ${monthName(data, ends)}. It needs ${world.independence!.aliveToWin} people alive on that day.`, false);
}

/** At the start of the month when the next window opens: did they make it? */
export function finishHold(data: GameData, s: GameState): void {
  if (!s.hold || s.hold.ends > s.month || s.outcome) return;
  const { world: worldId, peopleAtStart, started } = s.hold;
  const world = worldOf(data, worldId);
  const alive = s.colonies[worldId].people;
  s.hold = null;
  if (alive >= world.independence!.aliveToWin) {
    s.outcome = {
      kind: 'won',
      month: s.month,
      title: `${world.name} survived without Earth`,
      why: [`${alive} of ${peopleAtStart} people are alive after ${s.month - started} months without a single ship.`, 'Humanity now has two homes.'],
    };
  } else {
    tell(s, 'bad', `${world.name} was not ready`, `Only ${alive} of ${peopleAtStart} people lived through it. It needed ${world.independence!.aliveToWin}. The window is open again, so you can send help and try again later.`, true);
  }
}

export interface Rehearsal {
  trials: number;
  won: number;
  bankrupt: number;
  /** the good that most often ran out first when people died, and in how many trials */
  weakest: { good: string; times: number } | null;
}

/**
 * Plays the next gap between windows many times with other luck, company money
 * included. The game's real luck is never used, so this gives nothing away.
 */
export function rehearseHold(data: GameData, s: GameState, worldId: string, trials: number): Rehearsal {
  const result: Rehearsal = { trials, won: 0, bankrupt: 0, weakest: null };
  if (whyNotHold(data, s, worldId)) return result;
  const blame: Record<string, number> = {};
  for (let i = 0; i < trials; i++) {
    const t = copyGame(s);
    t.quiet = true;
    t.history = [];
    t.luck = `rehearsal ${i} of ${s.month}`;
    startHold(data, t, worldId);
    let firstShort = '';
    while (t.hold && !t.outcome) {
      signBestOffers(data, t);
      finishMonth(data, t);
      const short = t.colonies[worldId].shortMonths;
      if (!firstShort) for (const good in short) if (short[good] > 0) firstShort = good;
    }
    if (t.outcome?.kind === 'won') result.won++;
    else {
      if (t.outcome?.kind === 'bankrupt') result.bankrupt++;
      if (firstShort) blame[firstShort] = (blame[firstShort] ?? 0) + 1;
    }
  }
  for (const [good, times] of Object.entries(blame)) if (!result.weakest || times > result.weakest.times) result.weakest = { good: goodOf(data, good).id, times };
  return result;
}

/** Keeps the company ticking over in trial runs: every free pad takes the best offer. */
function signBestOffers(data: GameData, s: GameState): void {
  const free = freePads(s);
  if (free.length === 0) return;
  const best = offersThisMonth(data, s).reduce((a, b) => (b.likelyPay > a.likelyPay ? b : a));
  if (best.likelyPay <= 0) return;
  for (const pad of free) tryTo(data, s, { do: 'sign', pad: pad.id, contract: best.kind.id });
}
