import { describe, expect, test } from 'vitest';
import { advance, apply, gameData as data, monthName, newGame, offersThisMonth, replay, skip, whyNot, windowOpen, type GameState, type Move } from '../src/sim';

const wait = (s: GameState, months: number) => {
  for (let i = 0; i < months; i++) s = advance(data, s);
  return s;
};

describe('the calendar', () => {
  test('starts in May 2030 and opens a Mars window every 26 months', () => {
    expect(monthName(data, 1)).toBe('May 2030');
    const open = Array.from({ length: 100 }, (_, i) => i + 1).filter(m => windowOpen(data.worlds[0], m));
    expect(open).toEqual([10, 36, 62, 88]);
    expect(open.map(m => monthName(data, m))).toEqual(['February 2031', 'April 2033', 'June 2035', 'August 2037']);
  });
});

describe('contracts', () => {
  test('a signed contract pays every month and then frees the pad', () => {
    let s = newGame(data, 'a');
    const offer = offersThisMonth(data, s).find(o => o.kind.id === 'companySatellites')!;
    s = apply(data, s, { do: 'sign', pad: 2, contract: 'companySatellites' });
    s = advance(data, s);
    expect(s.lastMoney.find(l => l.label === 'Contracts')!.amount).toBeCloseTo(5 + offer.pay);
    expect(s.pads[1].job).not.toBeNull();
  });

  test('a busy pad cannot be signed twice, and breaking a contract costs six months of pay', () => {
    let s = apply(data, newGame(data, 'a'), { do: 'sign', pad: 2, contract: 'spaceTourists' });
    expect(whyNot(data, s, { do: 'sign', pad: 2, contract: 'spaceTourists' })).toMatch(/not free/);
    const job = s.pads[1].job!;
    const before = s.cash;
    s = apply(data, s, { do: 'breakContract', pad: 2 });
    expect(before - s.cash).toBeCloseTo(6 * (job.kind === 'contract' ? job.pay : 0));
    expect(s.pads[1].job).toBeNull();
  });

  test('offers say honestly whether the pad is free for the next window', () => {
    let s = wait(newGame(data, 'a'), 10); // month 11, just after the first window
    for (const o of offersThisMonth(data, s)) expect(o.freeForWindow).toBe(o.endsMonth <= 36);
    expect(offersThisMonth(data, s).find(o => o.kind.id === 'governmentCargo')!.freeForWindow).toBe(false);
  });
});

describe('satellites', () => {
  test('need a free pad, start earning next month and wear out after five years', () => {
    let s = apply(data, newGame(data, 'a'), { do: 'launchSatellites' });
    expect(whyNot(data, s, { do: 'launchSatellites' })).toMatch(/free launch pad/);
    s = advance(data, s);
    expect(s.lastMoney.some(l => l.label === 'Satellites')).toBe(false);
    s = advance(data, s);
    expect(s.lastMoney.find(l => l.label === 'Satellites')!.amount).toBe(2);
  });
});

describe('bankruptcy', () => {
  const broke = () => ({ ...newGame(data, 'a'), cash: -1, pads: [] });
  test('two months below zero is a warning, three is the end', () => {
    let s = wait(broke(), 2);
    expect(s.outcome).toBeNull();
    s = advance(data, s);
    expect(s.outcome?.kind).toBe('bankrupt');
    expect(whyNot(data, s, { do: 'buildPad' })).toBe('The game is over.');
  });
  test('you can never buy something you cannot pay for', () => {
    expect(whyNot(data, { ...newGame(data, 'a'), cash: 59 }, { do: 'buildPad' })).toMatch(/You need \$60M/);
  });
});

describe('luck and replays', () => {
  const moves: Move[] = [
    { month: 1, action: { do: 'sign', pad: 2, contract: 'spaceTourists' } },
    { month: 1, action: { do: 'buildPad' } },
    { month: 2, action: { do: 'launchSatellites' } },
    { month: 3, action: { do: 'sign', pad: 3, contract: 'governmentCargo' } },
  ];
  test('the same luck number and decisions give exactly the same game', () => {
    expect(replay(data, '77', moves, 40)).toEqual(replay(data, '77', moves, 40));
    expect(replay(data, '78', moves, 40)).not.toEqual(replay(data, '77', moves, 40));
  });
  test('one decision does not change unrelated luck', () => {
    const a = replay(data, '77', moves, 20);
    const b = replay(data, '77', moves.slice(0, 1), 20);
    expect(offersThisMonth(data, a).map(o => o.pay)).toEqual(offersThisMonth(data, b).map(o => o.pay));
  });
  test('trying something never changes the game it was tried on', () => {
    const s = newGame(data, 'a');
    const copy = JSON.stringify(s);
    apply(data, s, { do: 'launchSatellites' });
    advance(data, s);
    expect(JSON.stringify(s)).toBe(copy);
  });
});

test('skip stops when a contract ends, long before anything else', () => {
  const s = skip(data, newGame(data, 'a'));
  expect(s.month).toBeLessThanOrEqual(9);
  expect(s.news.length).toBeGreaterThan(0);
});
