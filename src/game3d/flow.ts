// How the story is told: as a list of steps, one after the other. A step waits some seconds, or until something is
// true. Every step follows the clock of the game, so a pause or a new start cannot mix anything up.
import { speak } from './sound';

export type Wait = number | (() => boolean);
/** A piece of the story. It may end with an answer, such as how well a landing went. */
export type Scene<R = void> = Generator<Wait, R, void>;

/** Plays one scene. */
export class Teller {
  private scene: Scene<unknown> | null = null;
  private wait: Wait = 0;
  private then: ((answer: unknown) => void) | null = null;
  get busy() { return this.scene !== null; }
  start<R>(scene: Scene<R>, then: ((answer: R) => void) | null = null) {
    this.scene = scene;
    this.wait = 0;
    this.then = then as ((answer: unknown) => void) | null;
  }
  stop() { this.scene = null; this.then = null; }
  move(dt: number) {
    if (typeof this.wait === 'number') this.wait -= dt;
    // Several steps may be over in the same moment, but a mistake in a story must never stop the game.
    for (let i = 0; i < 60 && this.scene; i++) {
      if (typeof this.wait === 'number' ? this.wait > 0 : !this.wait()) return;
      const now = this.scene;
      const s = now.next();
      // The step itself may have begun another scene.
      if (this.scene !== now) return;
      if (s.done) {
        const then = this.then;
        this.stop();
        then?.(s.value);
        return;
      }
      this.wait = s.value;
    }
  }
}

export type Line = [who: string, text: string];
export interface Choice { id: string; title: string; note: string }

/** What people say: lines that wait for a key, and short calls over the radio that do not. */
export class Talk {
  queue: Line[] = [];
  choices: Choice[] | null = null;
  picked: string | null = null;
  shown = 0;
  private radio: { line: Line; until: number } | null = null;
  private said = new Set<string>();
  private time = 0;

  get line(): Line | null { return this.queue[0] ?? this.radio?.line ?? null; }
  /** somebody waits for the player */
  get busy() { return this.queue.length > 0 || this.choices !== null; }

  say(lines: Line[]) {
    this.queue = [...lines];
    this.radio = null;
    this.begin();
  }
  private begin() {
    this.shown = 0;
    if (this.queue[0]) speak(...this.queue[0]);
  }
  call(line: Line, seconds = 2.5 + line[1].length * 0.035) {
    if (this.queue.length) return;
    this.radio = { line, until: this.time + seconds };
    this.shown = 0;
    speak(...line);
  }
  /** Said only once until forget(). */
  once(key: string, line: Line, seconds?: number) {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.call(line, seconds);
  }
  forget() { this.said.clear(); }
  ask(choices: Choice[]) { this.choices = choices; this.picked = null; }
  choose(id: string) {
    if (!this.choices?.some(c => c.id === id)) return;
    this.picked = id;
    this.choices = null;
  }
  next() {
    if (!this.queue.length) return;
    if (this.shown < this.queue[0][1].length) { this.shown = 9999; return; }
    this.queue.shift();
    this.begin();
  }
  clear() { this.queue = []; this.radio = null; this.choices = null; this.picked = null; }
  move(dt: number) {
    this.time += dt;
    this.shown += dt * 52;
    if (this.radio && this.time > this.radio.until) this.radio = null;
  }
}
