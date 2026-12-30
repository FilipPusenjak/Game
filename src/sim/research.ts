// One research project at a time. It is paid for when it starts.
import { monthName } from './calendar';
import { met, stillNeeds } from './conditions';
import { techOf } from './data';
import { spend } from './money';
import { tell } from './news';
import { rulesFor } from './rules';
import type { GameData, GameState, Tech } from './types';

/** Months a project takes for this company today. */
export const researchMonths = (data: GameData, s: GameState, tech: Tech) => Math.max(1, Math.round(tech.months * rulesFor(data, s).settings.research.monthsTimes));

export function whyNotResearch(data: GameData, s: GameState, id: string): string | null {
  const tech = techOf(data, id);
  if (s.tech.done.includes(id)) return 'You have already finished this.';
  if (s.tech.current) return `Your researchers are busy until ${monthName(data, s.tech.current.endsMonth)}.`;
  const instead = rivalOf(data, s, tech);
  if (instead) return `You chose ${instead.name.toLowerCase()} instead.`;
  const missing = stillNeeds(data, s, tech.needs);
  if (missing) return `Needs ${missing} first.`;
  if (s.cash < tech.priceMillions) return `You need $${tech.priceMillions}M and have $${Math.floor(Math.max(0, s.cash))}M.`;
  return null;
}

/** The other answer to the same question, if that was chosen. */
export const rivalOf = (data: GameData, s: GameState, tech: Tech) => (tech.fork ? data.technology.find(t => t !== tech && t.fork === tech.fork && (s.tech.done.includes(t.id) || s.tech.current?.id === t.id)) : undefined);
/** What could be started now if there were money. */
export const openProjects = (data: GameData, s: GameState) => (s.tech.current ? [] : data.technology.filter(t => !s.tech.done.includes(t.id) && !rivalOf(data, s, t) && met(s, t.needs)));

export function startResearch(data: GameData, s: GameState, id: string): void {
  const tech = techOf(data, id);
  spend(s, 'Research', tech.priceMillions, 'cost');
  s.tech.current = { id, endsMonth: s.month + researchMonths(data, s, tech) };
}

export function finishResearch(data: GameData, s: GameState): void {
  if (!s.tech.current || s.tech.current.endsMonth > s.month) return;
  const tech = techOf(data, s.tech.current.id);
  s.tech = { done: [...s.tech.done, tech.id], current: null };
  tell(s, 'good', `Research finished: ${tech.name}`, tech.note, true);
}
