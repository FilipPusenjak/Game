// The words of the chapter. They are in data/chapter.json, and this file finds the right ones: for the day, and for what the player has done.
import chapter from '../data/chapter.json';
import mars from '../data/mars.json';
import people from '../data/people.json';
import type { Line } from '../flow';
import type { Play } from '../play';
import { monthOf, peopleOf, type Game } from '../rules/game';

/** Either some lines, or lines for different cases: "all" is always said, the others only when they are true. */
export type Told = Line[] | Record<string, Line[]>;
export interface DayWords {
  name: string; later: string; lamp: string | null; auto: string | null;
  goals: Record<string, string>; morning: Line[]; go: Line[];
  /** one line each, or none */
  during: Record<string, Line>;
  scenes: Record<string, Line[]>;
  after: Told; supper: Told; count: Told; night: Told;
  choices?: { id: string; title: string; note: string }[];
  [more: string]: unknown;
}
export interface WishWords { name: string; lamp: string | null; goals: Record<string, string>; begin?: Line[]; during?: Record<string, Line>; end?: Told; [more: string]: unknown }
export const words = chapter as unknown as {
  acts: { from: number; name: string }[];
  title: Record<string, string>;
  days: DayWords[];
  labels: Record<string, string>;
  evenings: Record<string, Line[]>;
  welcomeBack: Line[];
  bench: Record<string, Line>;
  wishes: Record<string, WishWords>;
  chat: Record<string, Record<string, string[]>>;
  /** things that only somebody says to whom something happened */
  chatIf: Record<string, Record<string, string[]>>;
  names: Record<'town' | 'child', { title: string; button: string; empty: string }>;
  [more: string]: unknown;
};
export const SPEAKERS = people.speakers as Record<string, { name: string; job: string; home?: string }>;

export const dayOf = (g: Game) => words.days[g.day];
/** The words of the day that it is now. */
export const today = (p: Play) => dayOf(p.game!);
export const fill = (g: Game | null, text: string) => text
  .replaceAll('{town}', g?.name || words.names.town.empty).replaceAll('{child}', g?.child || words.names.child.empty)
  .replaceAll('{n}', g ? String(peopleOf(g)) : '').replaceAll('{month}', g ? String(monthOf(g)) : '');

/** Everything that is true in this game, as the words call it. */
export function cases(g: Game): Set<string> {
  const is = new Set(['all', ...Object.values(g.choices)]);
  if (g.choices.thrown && g.choices.thrown !== 'present') is.add('kept');
  return is;
}
/** What is to be said now. More cases can be named, such as how a race went. */
export function lines(p: Play, told: Told | undefined, ...more: string[]): Line[] {
  if (!told) return [];
  const g = p.game;
  const say = ([who, text]: Line): Line => [who, fill(g, text)];
  if (Array.isArray(told)) return told.map(say);
  const is = g ? cases(g) : new Set(['all']);
  more.forEach(m => is.add(m));
  return Object.entries(told).filter(([k]) => is.has(k)).flatMap(([, v]) => v).map(say);
}
export const goal = (p: Play, key: string) => fill(p.game, today(p).goals[key] ?? '');
/** One of the small scenes of this day. */
export const scene = (p: Play, key: string, ...more: string[]) => lines(p, today(p).scenes[key], ...more);
/** A short call during the big moment, or null if there is none with this name. */
export const call = (p: Play, key: string): Line | null => {
  const line = today(p).during[key];
  return line ? [line[0], fill(p.game, line[1])] : null;
};
/** Says it over the radio once, while the player goes on playing. */
export function radio(p: Play, key: string, seconds?: number) {
  const line = call(p, key);
  if (line) p.talk.once(key, line, seconds);
}

/** What somebody says when one talks to them: the newest words that they have. */
export function chatOf(g: Game | null, who: string): string[] {
  const all = words.chat[who] ?? {};
  // After the last evening there is a last word from everybody.
  const day = (g?.day ?? 1) + (g?.day === 16 && g.did ? 1 : 0);
  const only = g && Object.entries(words.chatIf[who] ?? {}).find(([when]) => cases(g).has(when) && day >= 10);
  const from = Object.keys(all).map(Number).filter(d => d <= Math.max(1, day)).sort((a, b) => b - a);
  return [...(only ? only[1] : []), ...(from.length ? all[from[0]] : [])].map(t => fill(g, t));
}
const NAMES = { ...SPEAKERS, ...mars.crew } as Record<string, { name: string }>;
export const nameOf = (who: string) => NAMES[who]?.name ?? who;
