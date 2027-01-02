// How the story is told. A scene is a list of steps: a number waits so many seconds, a question waits until it is true.
import words from './data/words.json';
import type { Sound } from './sound';

export type Step = number | (() => boolean);
export type Scene = Generator<Step, void, unknown>;
interface Task { g: Scene; wait: Step }
export class Teller {
  private tasks: Task[] = [];
  run(g: Scene) { this.tasks.push({ g, wait: 0 }); }
  clear() { for (const t of this.tasks) t.g.return(); this.tasks = []; }
  step(dt: number) {
    for (const t of [...this.tasks]) {
      if (typeof t.wait === 'number') { t.wait -= dt; if (t.wait > 0) continue; } else if (!t.wait()) continue;
      const n = t.g.next();
      if (n.done) this.tasks = this.tasks.filter(x => x !== t); else t.wait = n.value;
    }
  }
}

export interface Line { who: string; text: string; /** seconds of silence after it */ rest?: number }
export const WORDS = words as { names: Record<string, string>; lines: Record<string, Line[]>; text: Record<string, string> };
const long = (l: Line) => 1.05 + l.text.length * 0.052 + (l.rest ?? 0);
/** The radio: one voice at a time, and the most important one first. */
export class Radio {
  now?: Line & { left: number; key: string };
  private queue: (Line & { key: string })[] = [];
  said = new Set<string>();
  /** these people will never say anything again */
  silent = new Set<string>();
  /** who plays a part today: a line can belong to "guide", and that is whoever is still alive to do it */
  cast: Record<string, string | undefined> = {};
  constructor(private sound: Sound) {}
  /** Says a whole talk. "now" throws away everything that was waiting. */
  say(key: string, how: { now?: boolean; once?: boolean; names?: Record<string, string> } = {}): () => boolean {
    if (how.once && this.said.has(key)) return () => true;
    this.said.add(key);
    const all = WORDS.lines[key];
    if (!all) throw new Error(`Nobody has any words for "${key}"`);
    const list = all.map(l => (l.who in this.cast ? { ...l, who: this.cast[l.who] ?? '' } : l)).filter(l => l.who && !this.silent.has(l.who));
    if (how.now) { this.queue = []; this.now = undefined; }
    this.queue.push(...list.map(l => ({ ...l, text: l.text.replace(/\{(\w+)\}/g, (_, n) => how.names?.[n] ?? n), key })));
    return () => this.now?.key !== key && !this.queue.some(l => l.key === key);
  }
  get quiet() { return !this.now && !this.queue.length; }
  clear() { this.queue = []; this.now = undefined; this.said.clear(); this.silent.clear(); this.cast = {}; }
  /** The player has read it. */
  next() { if (this.now) this.now.left = 0; }
  step(dt: number) {
    if (this.now && (this.now.left -= dt) <= 0) { this.now = undefined; if (!this.queue.length) this.sound.click(false); }
    if (!this.now && this.queue.length) { const l = this.queue.shift()!; this.now = { ...l, left: long(l) }; this.sound.click(true, l.who, long(l)); }
  }
}
