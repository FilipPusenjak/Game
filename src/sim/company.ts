// The Earth side of the game month by month: launch pads, bills and what the company can expect to earn.
import { isJanuary } from './calendar';
import { officeBill } from './cash';
import { colonyMoney, supplyBill } from './colony';
import { worldOf } from './data';
import { contractsMonth, flyContracts } from './contracts';
import { finishMission, officeSigns, refreshOffers } from './missions';
import { usualSales } from './market';
import { cents, moveMoney } from './money';
import { tell } from './news';
import { freePads, padIsBuilt } from './pads';
import { finishSatellite, satelliteIncome, wearSatellites } from './satellites';
import { projectMoney } from './projects';
import { finishSpecial, specialsMonth } from './specials';
import { beamMoney } from './beams';
import { tankerMoney } from './tankers';
import { holidayMoney } from './holidays';
import { shiftMoney } from './shifts';
import { rulesFor } from './rules';
import { salesEachMonth } from './sales';
import { tourMoney } from './tours';
import { tradeMoney } from './trade';
import { comingTo, costsEachMonth, costsOnTheWay } from './newcomers';
import type { GameData, GameState, Group } from './types';

/** What comes in and goes out every month whatever the pads are doing. */
function steadyNet(data: GameData, s: GameState): number {
  let net = satelliteIncome(data, s) - officeBill(data, s) + projectMoney(data, s) + tradeMoney(data, s) + tourMoney(data, s) + salesEachMonth(data, s) + holidayMoney(data, s) + beamMoney(data, s) + tankerMoney(data, s) + shiftMoney(data, s);
  for (const world of data.worlds) {
    const rules = rulesFor(data, s, world.id);
    const { cost, income } = colonyMoney(rules, worldOf(rules, world.id), s.colonies[world.id], s.month);
    net += income - cost - supplyBill(rules, world, s.colonies[world.id], s.month);
  }
  return net;
}

/** What the company gains or loses on average. The money from each job is spread over its months, so cash can fall while this is above zero. */
export function usualMonthlyNet(data: GameData, s: GameState): number {
  let net = steadyNet(data, s) + usualSales(s);
  for (const pad of s.pads) {
    const { job } = pad;
    if (job?.kind === 'mission') net += (job.paid + (job.toCome * (100 - job.risk)) / 100 - job.cost) / (job.endsMonth - job.signed);
    else if (!job && padIsBuilt(s, pad)) net += data.settings.pads.smallJobsMillions;
  }
  return cents(net);
}

/** So many years a new bill should be paid for without trouble. */
const LONG = 10;
/** What an average month looks like before and after a group of settlers has come, with everybody who is on the way. The company's own bills grow every January, so a small plus does not last. */
export function monthWith(data: GameData, s: GameState, g: Group, town: string): { now: number; then: number; rise: number; lasts: boolean } {
  const now = usualMonthlyNet(data, s);
  const then = cents(now - costsOnTheWay(data, s) - costsEachMonth(data, s, g, town, comingTo(data, s, town)));
  const rise = rulesFor(data, s).settings.company.riseEachJanuaryMillions;
  return { now, then, rise, lasts: then >= LONG * rise };
}

/** Runs the company for the month: satellites pay, small jobs pay, bills are paid. */
export function runCompany(data: GameData, s: GameState): void {
  moveMoney(s, 'Small jobs on empty pads', cents(freePads(s).length * data.settings.pads.smallJobsMillions), 'income');
  moveMoney(s, 'Satellites', satelliteIncome(data, s), 'income');
  moveMoney(s, 'Company bills', -officeBill(data, s), 'cost');
}

/** At the start of a new month: rockets fly, pads come free, satellites wear out, customers come and go. */
export function startOfMonth(data: GameData, s: GameState): void {
  for (const pad of s.pads) {
    if (pad.job && pad.job.endsMonth <= s.month) {
      finishMission(data, s, pad);
      finishSatellite(data, s, pad);
      finishSpecial(data, s, pad);
      pad.job = null;
    }
    if (pad.readyMonth === s.month && s.month > 1) tell(s, 'good', `Pad ${pad.id} is ready`, 'You can put it to work.', !s.office);
  }
  wearSatellites(data, s, isJanuary(data, s.month));
  contractsMonth(data, s);
  specialsMonth(data, s);
  refreshOffers(data, s);
  if (s.office) flyContracts(data, s);
  officeSigns(data, s);
}
