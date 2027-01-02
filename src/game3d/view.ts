// What the cards on the screen show. The game fills this in about twenty times a second.
import type { Choice } from './flow';
import type { Sums } from './rules/town';

export interface Tip { x: number; y: number; title: string; lines: string[]; good: boolean }
export type Card =
  | { kind: 'flight'; high: number; sink: number; side: number; off: number; fuel: number; burn: boolean; pilot: boolean }
  | { kind: 'build'; sums: Sums; people: number; tray: { id: string; n: number }[]; left: number; picked: string | null; tip: Tip | null; ready: boolean; done: string; helper: boolean }
  | { kind: 'drive'; speed: number; power: number | null; far: number | null; to: string; stones: number; all: number; behind: number | null; pilot: boolean | null; stuck: boolean; free: boolean }
  | { kind: 'look' };
export type CardOf<K extends Card['kind']> = Extract<Card, { kind: K }>;

/** A page in the middle of the screen, with buttons. */
export interface Page {
  title: string;
  /** a line with stars, or with a word behind it */
  rows?: { name: string; note?: string; stars?: number }[];
  text?: string;
  buttons: { id: string; label: string; quiet?: boolean }[];
}

export interface View {
  /** the first page is open */
  title: boolean;
  paused: boolean;
  say: { who: string; text: string; shown: number; waits: boolean } | null;
  choices: Choice[] | null;
  page: Page | null;
  goal: string | null;
  card: Card | null;
  /** the best stars so far */
  best: Record<string, number>;
  /** the picture was made simpler for a slow computer */
  simple: boolean;
}
