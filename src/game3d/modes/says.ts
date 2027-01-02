// What is said during a landing. Every flight has its own words in data/landings.json, and a story may bring others.
import type { Line, Talk } from '../flow';

/** A line for each moment. A moment without a line stays silent. */
export type Says = Record<string, readonly string[] | null | undefined>;
export const lineOf = (says: Says, key: string): Line | null => { const x = says[key]; return x ? [x[0], x[1]] : null; };

/** The radio of one flight. It says everything once. */
export class Radio {
  private said = new Set<string>();
  constructor(private talk: Talk, private says: Says) {}
  say(key: string, seconds?: number) {
    if (this.said.has(key)) return;
    this.said.add(key);
    const x = lineOf(this.says, key);
    if (x) this.talk.call(x, seconds);
  }
  /** Something that may be said more than once. */
  again(key: string, seconds?: number) { this.said.delete(key); this.say(key, seconds); }
  /** Nobody is speaking. */
  get quiet() { return !this.talk.line; }
}
