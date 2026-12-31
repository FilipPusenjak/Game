// The number under the cash must be what really happens, and nobody goes bankrupt without having been told.
import { describe, expect, test } from 'vitest';
import { advance, apply, bestRocket, cashAhead, expectedCash, mustStop, needsYou, newGame, usualMonthlyNet, whyNot, type GameState } from '../src/sim';
import { calm } from './helpers';

/** A young company with a rocket on every pad. The jobs pay well, but only when the rockets have flown. */
function busy(cash: number): GameState {
  let s = newGame(calm, 'a');
  for (const offer of s.offers.slice()) {
    const best = bestRocket(calm, s, offer);
    if (best && !whyNot(calm, s, { do: 'fly', offer: offer.id, design: best.design.id })) s = apply(calm, s, { do: 'fly', offer: offer.id, design: best.design.id });
  }
  return { ...s, cash };
}

describe('the money that is coming', () => {
  test('is what really happens: bills every month, and a payment only when a rocket flies', () => {
    let s = busy(200);
    for (let i = 0; i < 12; i++) {
      const { eachMonth, nextPay } = cashAhead(calm, s);
      const next = advance(calm, s);
      if (nextPay!.month > next.month) expect(next.cash - s.cash).toBeCloseTo(eachMonth, 1);
      else {
        expect(next.month).toBe(nextPay!.month);
        expect(next.cash - s.cash).toBeCloseTo(eachMonth + nextPay!.millions, 1);
        break;
      }
      s = next;
    }
  });

  test('shows a minus while bills eat the cash, even if the jobs are good on average', () => {
    const s = busy(200);
    expect(usualMonthlyNet(calm, s)).toBeGreaterThan(0);
    expect(cashAhead(calm, s).eachMonth).toBeLessThan(0);
  });

  test('counts what new people cost from the month they land', () => {
    let s: GameState = { ...newGame(calm, 'a'), cash: 900, month: 10 };
    s.pads = s.pads.map(p => ({ ...p, job: null, readyMonth: 1 }));
    s = apply(calm, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load: { settler: 5, reactor: 1, habitat: 1, airMaker: 1, packedFood: 6 } }] });
    let later = s;
    while (later.colonies.mars.people === 0 && later.month < 24) later = advance(calm, later);
    expect(later.colonies.mars.people).toBe(5);
    // The month after they landed is the first with their bills.
    later = advance(calm, later);
    expect(expectedCash(calm, s, later.month)).toBeCloseTo(later.cash, 0);
    expect(expectedCash(calm, s, 30)).toBeLessThan(expectedCash(calm, { ...s, flights: [] }, 30) - 5);
  });

  test('warns months before the cash is gone, says when the next rocket pays, and stops the clock', () => {
    let s = busy(45);
    const warning = needsYou(calm, s).find(n => n.id === 'money')!;
    expect(warning.urgent).toBe(true);
    expect(warning.text).toMatch(/Your cash runs out in \w+ 20\d\d\. Bills take \$\d+M a month\. The next rocket brings \$\d+M in \w+ 20\d\d\. Investors would give you \$120M today\./);
    const { runsOut } = cashAhead(calm, s);
    expect(runsOut! - s.month).toBeGreaterThan(2);
    while (s.month < runsOut!) s = advance(calm, s);
    expect(s.cash).toBeGreaterThanOrEqual(0);
    expect(advance(calm, s).cash).toBeLessThan(0);

    const rich = busy(400);
    expect(cashAhead(calm, rich).runsOut).toBeNull();
    expect(needsYou(calm, rich).some(n => n.id === 'money')).toBe(false);
    expect(mustStop(calm, rich, { ...rich, cash: 20 })).toBe(true);
  });
});
