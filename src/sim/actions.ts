// Everything a player can decide. The screens, the bots, the tests and the
// replays all come through here, so nobody can do anything the others cannot.
import { contractKind, freePads, offersThisMonth } from './company';
import { launch, whyNotLaunch } from './flights';
import { copyGame } from './game';
import { askInvestors, changeConfidence, whyNotAsk } from './investors';
import { startHold, whyNotHold } from './hold';
import { cents, moveMoney } from './money';
import { startResearch, whyNotResearch } from './research';
import type { Action, GameData, GameState } from './types';

/** Says in plain English why a decision is not allowed, or null if it is fine. */
export function whyNot(data: GameData, s: GameState, a: Action): string | null {
  if (s.outcome) return 'The game is over.';
  const cannotPay = (price: number) => (s.cash < price ? `You need $${price}M and have $${Math.floor(Math.max(0, s.cash))}M.` : null);
  switch (a.do) {
    case 'sign': {
      const pad = s.pads.find(p => p.id === a.pad);
      if (!pad || !freePads(s).includes(pad)) return 'That launch pad is not free.';
      if (!offersThisMonth(data, s).some(o => o.kind.id === a.contract)) return 'Nobody is offering that contract this month.';
      return null;
    }
    case 'breakContract': {
      const pad = s.pads.find(p => p.id === a.pad);
      if (pad?.job?.kind !== 'contract') return 'There is no contract on that pad.';
      return cannotPay(breakCost(data, s, a.pad));
    }
    case 'buildPad':
      if (s.pads.length >= data.settings.pads.most) return `You already have the most pads allowed (${data.settings.pads.most}).`;
      return cannotPay(data.settings.pads.priceMillions);
    case 'launchSatellites':
      if (s.satellites.length >= data.settings.satellites.earnMillions.length) return 'The market is full. Wait for a batch to wear out.';
      if (freePads(s).length === 0) return 'You need a free launch pad this month.';
      return cannotPay(data.settings.satellites.priceMillions);
    case 'launch':
      return whyNotLaunch(data, s, a.world, a.load);
    case 'research':
      return whyNotResearch(data, s, a.tech);
    case 'hold':
      return whyNotHold(data, s, a.world);
    case 'askInvestors':
      return whyNotAsk(data, s);
  }
}

export function breakCost(data: GameData, s: GameState, padId: number): number {
  const job = s.pads.find(p => p.id === padId)?.job;
  return job?.kind === 'contract' ? cents(job.pay * data.settings.contracts.breakCostMonthsOfPay) : 0;
}

/** Carries out a decision on a copy of the game and returns the copy. */
export function apply(data: GameData, before: GameState, a: Action): GameState {
  const problem = whyNot(data, before, a);
  if (problem) throw new Error(problem);
  const s = copyGame(before);
  carryOut(data, s, a);
  return s;
}

/** The same decision made directly on a game that is only a trial. True if it was allowed. */
export function tryTo(data: GameData, s: GameState, a: Action): boolean {
  if (whyNot(data, s, a)) return false;
  carryOut(data, s, a);
  return true;
}

function carryOut(data: GameData, s: GameState, a: Action): void {
  switch (a.do) {
    case 'sign': {
      const offer = offersThisMonth(data, s).find(o => o.kind.id === a.contract)!;
      const pad = s.pads.find(p => p.id === a.pad)!;
      pad.job = { kind: 'contract', contract: a.contract, pay: offer.pay, signed: s.month, endsMonth: offer.endsMonth };
      break;
    }
    case 'breakContract': {
      const pad = s.pads.find(p => p.id === a.pad)!;
      const name = pad.job?.kind === 'contract' ? contractKind(data, pad.job.contract).name : '';
      moveMoney(s, `Broke the ${name} contract`, -breakCost(data, s, a.pad), 'cost');
      changeConfidence(s, -data.investors.bad.brokenContract, 'You broke a contract');
      pad.job = null;
      break;
    }
    case 'buildPad':
      moveMoney(s, 'New launch pad', -data.settings.pads.priceMillions, 'investment');
      s.pads.push({ id: s.pads.length + 1, readyMonth: s.month + data.settings.pads.buildMonths, job: null });
      break;
    case 'launchSatellites': {
      const { priceMillions, lastMonths } = data.settings.satellites;
      moveMoney(s, 'Satellites launched', -priceMillions, 'investment');
      freePads(s)[0].job = { kind: 'launch', what: 'Your satellites', endsMonth: s.month + 1 };
      s.satellitesEver += 1;
      s.satellites.push({ id: s.satellitesEver, worksFrom: s.month + 1, endsMonth: s.month + 1 + lastMonths });
      break;
    }
    case 'launch':
      launch(data, s, a.world, a.load);
      break;
    case 'research':
      startResearch(data, s, a.tech);
      break;
    case 'hold':
      startHold(data, s, a.world);
      break;
    case 'askInvestors':
      askInvestors(data, s);
      break;
  }
}
