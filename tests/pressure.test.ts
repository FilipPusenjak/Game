// The two rules that stop a player from waiting for ever.
import { describe, expect, test } from 'vitest';
import { advance, apply, gameData as data, moneyAfter, needsYou, newGame, offersThisMonth, packEssentials, payoutOn, payPercent, worldOf, type GameState } from '../src/sim';

const january = (year: number) => (year - 2030) * 12 - 3;

describe('waiting costs money', () => {
  test('prices hold for ten years, then fall every January, but never to nothing', () => {
    expect(payPercent(data, 1)).toBe(100);
    expect(payPercent(data, january(2040))).toBe(100);
    expect(payPercent(data, january(2041) - 1)).toBe(100);
    expect(payPercent(data, january(2041))).toBe(90);
    expect(payPercent(data, january(2043))).toBe(70);
    expect(payPercent(data, january(2080))).toBe(20);
  });
  test('new offers follow the price, signed contracts keep theirs, and the news says so', () => {
    let s: GameState = { ...newGame(data, 'a'), cash: 200, month: january(2041) - 1 };
    const offer = offersThisMonth(data, s)[0];
    s = apply(data, s, { do: 'sign', pad: 2, contract: offer.kind.id });
    s = advance(data, s);
    expect(s.news.some(n => n.title === 'Customers pay less from now on')).toBe(true);
    const job = s.pads[1].job;
    expect(job?.kind === 'contract' && job.pay).toBe(offer.pay);
    const late: GameState = { ...newGame(data, 'a'), month: january(2060) };
    for (const o of offersThisMonth(data, late)) expect(o.pay).toBeLessThan(o.kind.payMillions * 0.3);
  });
  test('each January investors take half of the cash above 300 million, and nothing below', () => {
    expect(payoutOn(data, 300)).toBe(0);
    expect(payoutOn(data, 500)).toBe(100);
    const at = (cash: number): GameState => ({ ...newGame(data, 'a'), cash, month: january(2031) - 1, pads: [] });
    const rich = advance(data, at(1008));
    expect(rich.money.find(l => l.label === 'Paid out to investors')!.amount).toBe(-350);
    expect(advance(data, at(200)).money.some(l => l.label === 'Paid out to investors')).toBe(false);
    expect(needsYou(data, at(1000)).some(n => n.id === 'payout')).toBe(true);
  });
  test('the money line on the launch screen is close to what happens', () => {
    const calm = structuredClone(data);
    for (const c of calm.contracts) c.failPercent = 0;
    calm.contracts = calm.contracts.slice(0, 1);
    calm.settings.contracts.luckLow = calm.settings.contracts.luckHigh = 1;
    let s: GameState = { ...newGame(calm, 'a'), cash: 280, month: 10 };
    s.pads = s.pads.map(p => ({ ...p, job: null }));
    const mars = worldOf(calm, 'mars');
    const load = packEssentials(calm, s, mars, { settler: 4 });
    const says = moneyAfter(calm, s, mars, load);
    s = apply(calm, s, { do: 'launch', world: 'mars', load });
    while (s.month < 36) {
      for (const p of s.pads) if (!p.job) s = apply(calm, s, { do: 'sign', pad: p.id, contract: calm.contracts[0].id });
      s = advance(calm, s);
    }
    expect(Math.abs(says.busy - s.cash)).toBeLessThan(12);
    expect(says.quiet).toBeLessThan(says.busy);
  });
});
