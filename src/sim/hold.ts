// The final test: holding every ship back for one whole gap between windows.
import { monthName, nextWindow, windowOpen } from './calendar';
import { tryTo } from './actions';
import { flyContracts } from './contracts';
import { bestRocket } from './missions';
import { freePads } from './pads';
import { goodOf, worldOf } from './data';
import { copyGame } from './game';
import { changeConfidence } from './investors';
import { moveMoney } from './money';
import { cheerUp } from './mood';
import { learn } from './science';
import { finishMonth } from './month';
import { tell } from './news';
import type { GameData, GameState } from './types';

export function whyNotHold(data: GameData, s: GameState, worldId: string): string | null {
  const world = worldOf(data, worldId);
  if (!world.independence) return `${world.name} does not need to live alone.`;
  if (s.passed.some(p => p.world === worldId)) return `${world.name} has shown already that it can live alone.`;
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
  // Investors hold their breath too: a goal that needs ships would be unfair now.
  s.goal = null;
  s.suggested = [];
  // Every team that is out exploring turns round and comes home.
  for (const w of data.worlds) s.colonies[w.id].trips = [];
  tell(s, 'plain', `Every ship held back`, `${world.name} is on its own until ${monthName(data, ends)}. It needs ${world.independence!.aliveToWin} people alive on that day.`, false);
}

/** At the start of the month when the next window opens: did they make it? */
export function finishHold(data: GameData, s: GameState): void {
  if (!s.hold || s.hold.ends > s.month || s.outcome) return;
  const { world: worldId, peopleAtStart, started } = s.hold;
  const world = worldOf(data, worldId);
  const alive = s.colonies[worldId].people;
  s.hold = null;
  const { aliveToWin, prize } = world.independence!;
  if (alive >= aliveToWin) {
    s.passed = [...s.passed, { world: worldId, month: s.month, alive, of: peopleAtStart }];
    changeConfidence(s, prize.confidence, `${world.name} survived without Earth`);
    for (const w of data.worlds) cheerUp(data, s, w, prize.cheers);
    moveMoney(s, 'Prize for a second home', prize.millions, 'raised');
    tell(s, 'good', `${world.name} survived without Earth`, `${alive} of ${peopleAtStart} people are alive after ${s.month - started} months without a single ship. Humanity now has two homes. ${learn(s, prize.science)}`, true);
  } else {
    tell(s, 'bad', `${world.name} was not ready`, `Only ${alive} of ${peopleAtStart} people lived through it. It needed ${world.independence!.aliveToWin}. The window is open again, so you can send help and try again later.`, true);
  }
}

export interface Rehearsal {
  trials: number;
  won: number;
  bankrupt: number;
  /** what most often started the trouble when it failed, and in how many trials */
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
    t.card = null;
    startHold(data, t, worldId);
    const passed = t.passed.length;
    let cause = '';
    const recent: Record<string, number> = {};
    while (t.hold && !t.outcome) {
      signBestOffers(data, t);
      finishMonth(data, t);
      if (!cause) cause = causeOfTrouble(data, t, worldId, recent);
    }
    if (t.passed.length > passed) result.won++;
    else {
      if (t.outcome?.kind === 'bankrupt') result.bankrupt++;
      if (cause) blame[cause] = (blame[cause] ?? 0) + 1;
    }
  }
  for (const [good, times] of Object.entries(blame)) if (!result.weakest || times > result.weakest.times) result.weakest = { good: goodOf(data, good).id, times };
  return result;
}

/**
 * Once people go short, says what began it. Air can run out because the power
 * failed, so a recent shortage of power or parts gets the blame before air does.
 */
function causeOfTrouble(data: GameData, t: GameState, worldId: string, recent: Record<string, number>): string {
  const c = t.colonies[worldId];
  for (const good of c.shortNow) recent[good] = t.month;
  const hit = data.goods.find(g => (c.shortMonths[g.id] ?? 0) > 0);
  if (!hit) return '';
  const earlier = data.goods.find(g => g.whenShort.rule !== 'peopleDie' && t.month - (recent[g.id] ?? -99) <= 6);
  return (earlier ?? hit).id;
}

/** Keeps the company ticking over in trial runs: rockets of long contracts first, and then every free pad takes the best job there is. */
function signBestOffers(data: GameData, s: GameState): void {
  flyContracts(data, s);
  if (freePads(s).length === 0) return;
  const list = s.offers.map(offer => ({ offer, best: bestRocket(data, s, offer) })).filter(x => x.best && x.best.each > data.settings.pads.smallJobsMillions).sort((a, b) => b.best!.each - a.best!.each);
  for (const { offer, best } of list) tryTo(data, s, { do: 'fly', offer: offer.id, design: best!.design.id });
}
