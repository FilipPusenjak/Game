// Who works where, and which machines get power, when there is not enough for everything.
//
// Machines used to be filled one kind at a time, so every water plant got its crew before
// any greenhouse did, even when one water plant was plenty. Now the need decides:
//   1. Nobody goes short this month. What is in the stores counts. If power is short, homes go
//      dark before a machine that keeps people alive does.
//   2. Whatever comes first runs: what the player put first in line, and yards whose ships can leave this month.
//   3. Every need is met without using up the stores.
//   4. The good this world makes least of, compared with its need, gets the next machine.
//   5. Whatever can still run, runs.
// When there are enough people and power for every machine, all of them run.
import type { Cargo, Good, Stock } from './types';

const TINY = 1e-6;

export interface Staffing {
  /** how many machines of each kind run, in the same order as the kinds */
  on: number[];
  /** people left without a machine to run */
  handsLeft: number;
}

/** As much as the sums about one good need to know. */
export interface Work {
  /** every kind of machine, most important first */
  kinds: Cargo[];
  power: Good | undefined;
  upTime: number;
  /** power that comes by wire from other towns */
  wire?: Stock;
  /** what a month needs of a good with this many machines running */
  needOf(good: Good, on: number[]): number;
}

export interface Jobs extends Work {
  /** how many of each kind are in working order */
  ready: number[];
  /** how many of those come first */
  first: number[];
  people: number;
  /** people who can work */
  hands: number;
  goods: Good[];
  stores: Record<string, Stock>;
  /** pretends that power never runs out */
  freePower: boolean;
}

export const outputOf = (kind: Cargo, good: Good) => kind.makes?.[good.id] ?? 0;

/** What the running machines make of one good, and the most of its need that goods made here can cover. */
export function madeNow(job: Work, good: Good, on: number[]) {
  const { power } = job;
  const wire = good === power ? job.wire : undefined;
  let local = wire?.local ?? 0;
  let fromEarth = wire?.earth ?? 0;
  job.kinds.forEach((kind, k) => {
    if (on[k] === 0) return;
    const made = outputOf(kind, good) * job.upTime * on[k];
    if (kind.wearsOutAfterMonths) fromEarth += made;
    else local += made;
  });
  const need = job.needOf(good, on);
  return { need, local, fromEarth, localMost: (need * good.localAtMostPercent) / 100 };
}

export function shareOutWork(job: Jobs): Staffing {
  const { kinds, ready, people, goods, power, stores, upTime, freePower } = job;
  const workers = kinds.map(k => k.workers ?? 0);
  /** what one machine adds to the power, less what it uses */
  const gives = kinds.map(k => (power ? outputOf(k, power) * upTime : 0) - (k.powerKw ?? 0));
  let hands = job.hands;
  const homes = power ? people * power.eachPersonNeeds : 0;
  let spare = power ? (job.wire?.local ?? 0) + (job.wire?.earth ?? 0) - homes : Infinity;
  /** power that may be taken from the homes, so that nobody dies in a room with the lights on */
  let dark = 0;

  const allHands = ready.reduce((sum, n, k) => sum + n * workers[k], 0);
  const allPower = ready.reduce((sum, n, k) => sum + n * gives[k], spare);
  if (allHands <= hands && (freePower || allPower >= -TINY)) return { on: [...ready], handsLeft: hands - allHands };

  const on = kinds.map(() => 0);
  const change = (k: number, n: 1 | -1) => {
    on[k] += n;
    hands -= n * workers[k];
    spare += n * gives[k];
  };
  /** Starts machines that make power until there is enough, if there are hands for them. */
  const findPower = (): number[] => {
    const started: number[] = [];
    for (let k = 0; k < kinds.length && spare < -TINY; k++) {
      while (gives[k] > 0 && spare < -TINY && on[k] < ready[k] && hands >= workers[k]) {
        change(k, 1);
        started.push(k);
      }
    }
    return started;
  };
  /** Runs one more machine of a kind, with the power it needs. False if that cannot be done. */
  const start = (k: number): boolean => {
    if (on[k] >= ready[k] || hands < workers[k]) return false;
    change(k, 1);
    if (gives[k] >= 0 || spare >= -TINY) return true;
    const started = findPower();
    if (spare >= -dark - TINY || freePower) return true;
    for (const p of started) change(p, -1);
    change(k, -1);
    return false;
  };

  // Machines that need neither people nor power always run, and homes get power before most machines.
  kinds.forEach((_, k) => {
    if (workers[k] === 0 && gives[k] >= 0) while (start(k));
  });
  findPower();

  const importance = (g: Good) => kinds.findIndex(k => outputOf(k, g) > 0);
  const inOrder = goods.filter(g => g !== power && importance(g) >= 0).sort((a, b) => importance(a) - importance(b));

  // Rounds 1 to 3.
  for (const countStores of [true, false]) {
    for (const good of inOrder) {
      dark = countStores && good.whenShort.rule === 'peopleDie' ? homes : 0;
      const store = stores[good.id];
      const wouldHelp = (kind: Cargo) => {
        const { need, local, fromEarth, localMost } = madeNow(job, good, on);
        const own = local + (countStores ? store.local : 0);
        if (Math.min(own, localMost) + fromEarth + (countStores ? store.earth : 0) >= need - TINY) return false;
        return !!kind.wearsOutAfterMonths || own < localMost - TINY;
      };
      kinds.forEach((kind, k) => {
        if (outputOf(kind, good) > 0) while (wouldHelp(kind) && start(k));
      });
    }
    dark = 0;
    if (countStores) job.first.forEach((n, k) => { while (on[k] < n && start(k)); });
  }

  // Round 4. Power cannot be stored, so more of it than the need is worth nothing.
  const stuck = kinds.map(() => false);
  while (true) {
    let next = -1;
    let least = Infinity;
    for (const good of power ? [...inOrder, power] : inOrder) {
      const k = kinds.findIndex((kind, i) => outputOf(kind, good) > 0 && !kind.wearsOutAfterMonths && on[i] < ready[i] && !stuck[i]);
      if (k < 0) continue;
      const { local, localMost } = madeNow(job, good, on);
      const share = localMost > 0 ? local / localMost : Infinity;
      if (share >= least || (good === power && share >= 1)) continue;
      least = share;
      next = k;
    }
    if (next < 0) break;
    if (!start(next)) stuck[next] = true;
  }

  // Round 5.
  kinds.forEach((_, k) => {
    while (start(k));
  });
  return { on, handsLeft: hands };
}
