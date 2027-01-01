import { describe, expect, test } from 'vitest';
import { alone, calm, change } from './helpers';
import { advance, apply, gameData as data, investorOffer, newGame, payoutOn, payPercent, whyNot, type GameState } from '../src/sim';

const ask = { do: 'askInvestors' } as const;
const go = (s: GameState, n: number) => {
  for (let i = 0; i < n; i++) s = advance(data, s);
  return s;
};

describe('investors', () => {
  test('give $2M a point, lose 15 points, and can be asked once a year', () => {
    let s = newGame(data, 'a');
    expect(investorOffer(data, s)).toBe(120);
    s = apply(data, s, ask);
    expect(s.cash).toBe(370);
    s = { ...s, cash: 200 };
    expect(s.investors.confidence).toBe(45);
    s = { ...s, investors: { ...s.investors, confidence: 80 } };
    expect(whyNot(data, s, ask)).toBe('You can ask once a year. Ask again in May 2031.');
    expect(whyNot(data, { ...s, month: 13 }, ask)).toBeNull();
  });
  test('stop giving money below 50, but never end the game', () => {
    let s: GameState = { ...newGame(data, 'a'), investors: { ...newGame(data, 'a').investors, confidence: 0 }, cash: 1e6 };
    expect(whyNot(data, s, ask)).toMatch(/below 50/);
    for (let i = 0; i < 60; i++) s = advance(calm, s);
    expect(s.outcome).toBeNull();
  });
  test('give nothing to a company that is already rich', () => {
    expect(whyNot(data, { ...newGame(data, 'a'), cash: 300 }, ask)).toMatch(/You have enough/);
  });
  test('leave a young company alone, then take unused cash, but less from one with people on Mars', () => {
    const rules = change(d => { d.choices.forEach(c => (c.often = 0)); });
    const at = (month: number, people: number): GameState => {
      const s: GameState = { ...newGame(rules, 'a'), month, cash: 1000 };
      s.colonies.mars = { ...s.colonies.mars, people };
      return s;
    };
    expect(payoutOn(rules, at(33, 0))).toBe(0); // the third January
    const { ifNobodyLivesThereMillions, cashAboveMillions, moreForEachPersonMillions, mostPeople } = rules.investors.payout;
    expect(payoutOn(rules, at(45, 0))).toBe(1000 - ifNobodyLivesThereMillions);
    expect(payoutOn(rules, at(45, 50))).toBe(1000 - cashAboveMillions - 50 * moreForEachPersonMillions);
    // A great pile of cash does not grow with the company for ever.
    expect(payoutOn(rules, at(45, 300))).toBe(1000 - cashAboveMillions - mostPeople * moreForEachPersonMillions);
  });
  test('write every January about last year. Pads and satellites are not losses, and their own money is not profit', () => {
    let s = apply(data, apply(data, { ...newGame(data, 'a'), cash: 250 }, { do: 'buildPad' }), { do: 'satellite', build: { job: 'phoneDish', power: 'bigPanels', orbit: 'lowOrbit' }, design: 3 });
    s = apply(data, s, ask);
    s = go(s, 7);
    const spent = s.investors.profit;
    expect(spent).toBeLessThan(0);
    expect(spent).toBeGreaterThan(-40);
    s = go(s, 1); // January 2031
    expect(s.news.some(n => n.title === 'Letter from your investors')).toBe(true);
    expect(s.investors.profit).toBe(0);
  });
  test('love milestones once each, and dislike a window with no ship', () => {
    let s: GameState = { ...newGame(alone, 'a'), month: 20 };
    s.colonies.mars = { ...s.colonies.mars, people: 30, stores: { ...s.colonies.mars.stores, food: { earth: 900, local: 0 }, air: { earth: 400, local: 0 } } };
    const before = s.investors.confidence;
    s = advance(alone, s);
    expect(s.investors.confidence - before).toBe(20);
    s = advance(alone, s);
    expect(s.investors.confidence - before).toBe(20);

    let empty: GameState = { ...newGame(alone, 'a'), month: 10 };
    empty = advance(alone, empty);
    expect(empty.investors.log.at(-1)).toMatchObject({ points: -20, why: 'No ship used the Mars window' });
  });
});

describe('what customers pay', () => {
  const at = (month: number, people: number) => {
    const s: GameState = { ...newGame(alone, 'a'), month };
    s.colonies.mars = { ...s.colonies.mars, people };
    return payPercent(data, s);
  };
  test('holds for four years, then falls every January', () => {
    expect([1, 45, 57, 69, 300].map(m => at(m, 0))).toEqual([100, 100, 90, 80, 10]);
  });
  test('comes back with people on Mars, and never goes above the full price', () => {
    expect(at(300, 10)).toBe(26);
    expect(at(300, 57)).toBe(100);
    expect(at(300, 110)).toBe(100);
  });
});
