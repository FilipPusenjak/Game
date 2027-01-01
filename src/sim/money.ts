import type { GameState, MoneyKind } from './types';

/** Money is kept to the nearest $10,000, so long games never drift. */
export const cents = (x: number) => Math.round(x * 100) / 100;

/** Adds (or, if negative, takes) money and writes down what it was for. */
export function moveMoney(s: GameState, label: string, amount: number, kind: MoneyKind): void {
  // Earth is the bank. While it is silent, nothing is paid and nothing comes in.
  if (amount === 0 || s.silence) return;
  s.cash = cents(s.cash + amount);
  const line = s.money.find(l => l.label === label && l.kind === kind);
  if (line) line.amount = cents(line.amount + amount);
  else s.money.push({ label, amount: cents(amount), kind });
}

/** A large one-off payment. It is also remembered, to explain a bankruptcy. */
export function spend(s: GameState, label: string, amount: number, kind: 'cost' | 'investment'): void {
  moveMoney(s, label, -amount, kind);
  if (!s.quiet && amount > 0 && !s.silence) s.bigSpends.push({ month: s.month, label, amount });
}
