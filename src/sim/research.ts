// One research project at a time. It is paid for when it starts.
import { monthName } from './calendar';
import { stillNeeds } from './conditions';
import { techOf } from './data';
import { moveMoney } from './money';
import { tell } from './news';
import type { GameData, GameState } from './types';

export function whyNotResearch(data: GameData, s: GameState, id: string): string | null {
  const tech = techOf(data, id);
  if (s.tech.done.includes(id)) return 'You have already finished this.';
  if (s.tech.current) return `Your researchers are busy until ${monthName(data, s.tech.current.endsMonth)}.`;
  const missing = stillNeeds(data, s, tech.needs);
  if (missing) return `Needs ${missing} first.`;
  if (s.cash < tech.priceMillions) return `You need $${tech.priceMillions}M and have $${Math.floor(Math.max(0, s.cash))}M.`;
  return null;
}

export function startResearch(data: GameData, s: GameState, id: string): void {
  const tech = techOf(data, id);
  moveMoney(s, 'Research', -tech.priceMillions, 'cost');
  s.tech.current = { id, endsMonth: s.month + tech.months };
}

export function finishResearch(data: GameData, s: GameState): void {
  if (!s.tech.current || s.tech.current.endsMonth > s.month) return;
  const tech = techOf(data, s.tech.current.id);
  s.tech = { done: [...s.tech.done, tech.id], current: null };
  tell(s, 'good', `Research finished: ${tech.name}`, tech.note, true);
}
