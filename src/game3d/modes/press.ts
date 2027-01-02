// One thing to do in a picture: press a key once, or hold it until it is done. The camera belongs to the story.
import { clamp } from '../rules/noise';
import type { Play } from '../play';
import type { Card } from '../view';
import { Mode, type Noise, type Shot } from './mode';

export interface Ask {
  /** the words behind the key */
  says: string;
  /** seconds for which the key has to be held. Nothing: it is pressed once */
  hold?: number;
  /** what is done stays done when one lets go */
  stays?: boolean;
  /** the button for whoever would rather watch */
  helper?: string;
  goal?: string;
  camera: (shot: Shot, t: number, done: number, dt: number) => void;
  /** done: 0 to 1. held: the key is down just now */
  step?: (dt: number, done: number, held: boolean) => Noise | void;
}
export class Press extends Mode<'done'> {
  /** how far it is, 0 to 1 */
  done = 0;
  held = false;
  /** the button on the screen is held with the mouse */
  private touched = false;
  private look = { x: 0, y: 0 };
  constructor(p: Play, private ask: Ask) { super(p); }

  move(dt: number): Noise {
    const { hold } = this.ask;
    const free = !this.p.talk.busy && this.answer === null && this.t > 0.35;
    this.held = hold !== undefined && free && (this.pilot || this.touched || this.hands.held || this.hands.is('KeyE', 'Space', 'Enter'));
    if (hold !== undefined && this.answer === null) {
      // Letting go is allowed, and it is undone much quicker than it was done.
      this.done = clamp(this.done + (this.held ? dt / hold : this.ask.stays ? 0 : -dt * 1.6));
      if (this.done >= 1) this.answer = 'done';
    } else if (this.pilot && free && this.t > 1.2) this.answer = 'done';
    return this.ask.step?.(dt, this.done, this.held) ?? {};
  }
  shoot(shot: Shot, dt: number) {
    this.ask.camera(shot, this.t, this.done, dt);
    // One may look about a little, and the picture comes back by itself.
    const k = Math.exp(-dt * 0.8);
    this.look.x *= k;
    this.look.y *= k;
    const way = shot.aim.clone().sub(shot.eye);
    const side = way.clone().cross(shot.eye.clone().set(0, 1, 0)).normalize();
    shot.aim.addScaledVector(side, -this.look.x * way.length());
    shot.aim.y += this.look.y * way.length();
  }
  drag(dx: number, dy: number) {
    if (this.ask.hold !== undefined) return;
    this.look.x = clamp(this.look.x + dx * 0.0016, -0.55, 0.55);
    this.look.y = clamp(this.look.y + dy * 0.0016, -0.35, 0.35);
  }
  touch(on: boolean) { this.touched = on; }
  press(code: string) {
    // Somebody who has just read something may still have a finger on the key.
    if (this.ask.hold === undefined && ['KeyE', 'Space', 'Enter'].includes(code) && this.t > 0.5 && this.answer === null) this.answer = 'done';
  }
  click() { this.press('KeyE'); }
  goal() { return this.ask.goal ?? null; }
  card(): Card | null {
    if (this.answer !== null) return null;
    return { kind: 'press', key: 'E', says: this.ask.says, hold: this.ask.hold === undefined ? null : this.done, held: this.held, count: null, pilot: this.ask.helper ? this.pilot : null, helper: this.ask.helper ?? '' };
  }
}
