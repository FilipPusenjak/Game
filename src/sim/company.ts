// The Earth side of the game month by month: launch pads, bills and what the company can expect to earn.
import { isJanuary, januariesSoFar } from './calendar';
import { colonyMoney, supplyBill } from './colony';
import { worldOf } from './data';
import { finishMission, officeSigns, refreshOffers } from './missions';
import { payoutOn } from './investors';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { freePads, padIsBuilt } from './pads';
import { finishSatellite, satelliteIncome, wearSatellites } from './satellites';
import { projectMoney } from './projects';
import { rulesFor } from './rules';
import type { GameData, GameState } from './types';

export function companyCost(data: GameData, s: GameState): number {
  const { costMillions, riseEachJanuaryMillions } = rulesFor(data, s).settings.company;
  return cents(costMillions + riseEachJanuaryMillions * januariesSoFar(data, s.month));
}

/** What comes in and goes out every month whatever the pads are doing. */
function steadyNet(data: GameData, s: GameState): number {
  let net = satelliteIncome(data, s) - companyCost(data, s) + projectMoney(data, s);
  for (const world of data.worlds) {
    const rules = rulesFor(data, s, world.id);
    const { cost, income } = colonyMoney(rules, worldOf(rules, world.id), s.colonies[world.id], s.month);
    net += income - cost - supplyBill(rules, world, s.colonies[world.id], s.month);
  }
  return net;
}

/** What the company gains or loses in a normal month. The money from each job is spread over its months. */
export function usualMonthlyNet(data: GameData, s: GameState): number {
  let net = steadyNet(data, s);
  for (const pad of s.pads) {
    const { job } = pad;
    if (job?.kind === 'mission') net += (job.paid + (job.toCome * (100 - job.risk)) / 100 - job.cost) / (job.endsMonth - job.signed);
    else if (!job && padIsBuilt(s, pad)) net += data.settings.pads.smallJobsMillions;
  }
  return cents(net);
}

/** Cash at the start of a later month if nothing more is signed or bought. */
export function expectedCash(data: GameData, s: GameState, month: number): number {
  const steady = steadyNet(data, s);
  let cash = s.cash;
  for (let m = s.month; m < month; m++) {
    cash += steady;
    for (const { job, readyMonth } of s.pads) {
      if (readyMonth <= m && (!job || job.endsMonth <= m)) cash += data.settings.pads.smallJobsMillions;
      if (job?.kind === 'mission' && job.endsMonth === m + 1) cash += (job.toCome * (100 - job.risk)) / 100;
    }
    if (isJanuary(data, m + 1)) cash -= payoutOn(data, s, cash, m + 1);
  }
  return cents(cash);
}

/** Runs the company for the month: satellites pay, small jobs pay, bills are paid. */
export function runCompany(data: GameData, s: GameState): void {
  moveMoney(s, 'Small jobs on empty pads', cents(freePads(s).length * data.settings.pads.smallJobsMillions), 'income');
  moveMoney(s, 'Satellites', satelliteIncome(data, s), 'income');
  moveMoney(s, 'Company bills', -companyCost(data, s), 'cost');
}

/** At the start of a new month: rockets fly, pads come free, satellites wear out, customers come and go. */
export function startOfMonth(data: GameData, s: GameState): void {
  for (const pad of s.pads) {
    if (pad.job && pad.job.endsMonth <= s.month) {
      finishMission(data, s, pad);
      finishSatellite(data, s, pad);
      pad.job = null;
    }
    if (pad.readyMonth === s.month && s.month > 1) tell(s, 'good', `Pad ${pad.id} is ready`, 'You can put it to work.', !s.office);
  }
  wearSatellites(data, s, isJanuary(data, s.month));
  refreshOffers(data, s);
  officeSigns(data, s);
}
