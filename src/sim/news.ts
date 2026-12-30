import type { GameState, News } from './types';

const KEEP = 400;

export function tell(s: GameState, tone: News['tone'], title: string, text: string, stop: boolean): void {
  if (s.quiet) return;
  s.news.push({ month: s.month, tone, title, text, stop });
  if (s.news.length > KEEP) s.news.splice(0, s.news.length - KEEP);
}
