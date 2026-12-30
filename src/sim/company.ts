// The Earth side of the game: launch pads, customer contracts, satellites and bills.
import { januariesSoFar, nextWindow } from './calendar';
import { colonyMoney } from './colony';
import { met } from './conditions';
import { changeConfidence } from './investors';
import { happens, roll } from './luck';
import { cents, moveMoney } from './money';
import { tell } from './news';
import type { ContractKind, GameData, GameState, Pad } from './types';

export interface Offer {
  kind: ContractKind;
  pay: number;
  endsMonth: number;
  /** average monthly pay once the chance of failure is counted */
  likelyPay: number;
  /** true if the pad is free again in time for the next window */
  freeForWindow: boolean;
}

export function contractKind(data: GameData, id: string): ContractKind {
  const kind = data.contracts.find(c => c.id === id);
  if (!kind) throw new Error(`There is no contract called "${id}".`);
  return kind;
}

/** Likely pay a month: what you expect to collect, less failure costs, spread over the months the pad was used. */
function likelyMonthlyPay(data: GameData, pay: number, months: number, failPercent: number): number {
  const fail = failPercent / 100;
  let stillGoing = 1;
  let earned = 0;
  let monthsUsed = 0;
  for (let i = 0; i < months; i++) {
    monthsUsed += stillGoing;
    earned += stillGoing * ((1 - fail) * pay - fail * data.settings.contracts.failureCostMillions);
    stillGoing *= 1 - fail;
  }
  return cents(earned / monthsUsed);
}

/** This month's offers. They depend only on the luck number and the month. */
export function offersThisMonth(data: GameData, s: GameState): Offer[] {
  const { luckLow, luckHigh } = data.settings.contracts;
  const window = nextWindow(data.worlds[0], s.month + 1);
  return data.contracts.filter(kind => met(s, kind.needs)).map(kind => {
    const luck = luckLow + (luckHigh - luckLow) * roll(s.luck, 'offer', s.month, kind.id);
    const pay = Math.round(kind.payMillions * luck * 10) / 10;
    const endsMonth = s.month + kind.months;
    return {
      kind,
      pay,
      endsMonth,
      likelyPay: likelyMonthlyPay(data, pay, kind.months, kind.failPercent),
      freeForWindow: endsMonth <= window,
    };
  });
}

export const padIsBuilt = (s: GameState, pad: Pad) => pad.readyMonth <= s.month;
export const freePads = (s: GameState) => s.pads.filter(p => padIsBuilt(s, p) && p.job === null);

/** What the satellites earn each month, best-paid batch first. */
export function satelliteIncome(data: GameData, s: GameState): number {
  const working = s.satellites.filter(b => b.worksFrom <= s.month).length;
  const earn = data.settings.satellites.earnMillions;
  let total = 0;
  for (let i = 0; i < working; i++) total += earn[Math.min(i, earn.length - 1)];
  return cents(total);
}

export function companyCost(data: GameData, month: number): number {
  const { costMillions, riseEachJanuaryMillions } = data.settings.company;
  return cents(costMillions + riseEachJanuaryMillions * januariesSoFar(data, month));
}

/** What the company expects to gain or lose in a normal month, before buying anything. */
export function usualMonthlyNet(data: GameData, s: GameState): number {
  let net = satelliteIncome(data, s) - companyCost(data, s.month);
  for (const pad of s.pads) if (pad.job?.kind === 'contract') net += pad.job.pay;
  for (const world of data.worlds) {
    const { cost, income } = colonyMoney(data, world, s.colonies[world.id]);
    net += income - cost;
  }
  return cents(net);
}

/** Cash at the start of a later month if nothing new is signed or bought. Contracts that end stop paying. */
export function expectedCash(data: GameData, s: GameState, month: number): number {
  let cash = s.cash + usualMonthlyNet(data, s) * (month - s.month);
  for (const { job } of s.pads) if (job?.kind === 'contract' && job.endsMonth < month) cash -= job.pay * (month - job.endsMonth);
  return cents(cash);
}

/** Runs the company for the month: contracts pay or fail, satellites pay, bills are paid. */
export function runCompany(data: GameData, s: GameState): void {
  const { failureCostMillions, safeMonthsAtStart } = data.settings.contracts;
  for (const pad of s.pads) {
    if (pad.job?.kind !== 'contract') continue;
    const kind = contractKind(data, pad.job.contract);
    const failed = s.month > safeMonthsAtStart && happens(kind.failPercent, s.luck, 'launchFails', s.month, `pad${pad.id}`);
    if (failed) {
      pad.job = null;
      moveMoney(s, 'Launch failure', -failureCostMillions, 'cost');
      changeConfidence(s, -data.investors.bad.launchFailure, 'A launch failure');
      tell(s, 'bad', `Launch failure on pad ${pad.id}`, `A ${kind.name} rocket was lost. It cost you $${failureCostMillions}M and the contract is over. This kind of contract fails about ${kind.failPercent}% of months.`, true);
    } else {
      moveMoney(s, 'Contracts', pad.job.pay, 'income');
    }
  }
  moveMoney(s, 'Satellites', satelliteIncome(data, s), 'income');
  moveMoney(s, 'Company bills', -companyCost(data, s.month), 'cost');
}

/** At the start of a new month: contracts end, pads come free, satellites wear out. */
export function startOfMonth(data: GameData, s: GameState): void {
  for (const pad of s.pads) {
    if (pad.job && pad.job.endsMonth <= s.month) {
      if (pad.job.kind === 'contract') {
        tell(s, 'plain', `Pad ${pad.id} is free`, `The ${contractKind(data, pad.job.contract).name} contract is finished.`, true);
      }
      pad.job = null;
    }
    if (pad.readyMonth === s.month && s.month > 1) tell(s, 'good', `Pad ${pad.id} is ready`, 'You can put it to work.', true);
  }
  const worn = s.satellites.filter(b => b.endsMonth <= s.month).length;
  if (worn > 0) {
    s.satellites = s.satellites.filter(b => b.endsMonth > s.month);
    tell(s, 'plain', 'Satellites worn out', `${worn === 1 ? 'A batch has' : `${worn} batches have`} stopped working. They earn nothing now.`, true);
  }
}
