// Up the ladder, one step after the other. W climbs for as long as it is held, and nobody can fall off.
import { clamp, mix, smooth } from '../rules/noise';
import { ding } from '../music';
import type { Play } from '../play';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

export interface Ladder {
  /** its foot. "turn" is where somebody looks who climbs it */
  x: number; z: number; turn: number;
  /** how many steps it has, how high each of them is, and where the first one is */
  steps: number; each: number; y: number;
  goal: string;
  /** the direction in which there is something to see from up there */
  view: number;
  /** a step is done */
  step?: (n: number) => void;
}
const TIME = 0.5;

export class Climbing extends Mode<'up'> {
  /** steps done, with a part of the next one */
  at = 0;
  private last = 0;
  private wants = 0;
  private touched = false;
  constructor(p: Play, private l: Ladder) { super(p); }
  begin() {
    const { w, l } = this;
    w.me = { ...w.me, x: l.x, z: l.z, turn: l.turn, vx: 0, vy: 0, vz: 0, ground: true };
    w.pilot.visible = true;
    w.pilot.jumpCut();
    w.pilot.lamp = w.stage.lamps > 0.5 ? 0.8 : 0;
  }
  end() { this.w.pilot.beat = null; this.w.pilot.do('climb', 0); }

  move(dt: number): Noise {
    const { w, l, hands: h } = this;
    const up = h.ahead > 0 || h.is('Space', 'KeyE') || this.touched || this.pilot;
    const down = h.ahead < 0;
    if (up || down) this.pilot = this.pilot && !h.ahead;
    // A short press is a whole step, too.
    if (up) this.wants = Math.min(l.steps, Math.floor(this.at + 1e-6) + 1);
    else if (down) this.wants = Math.max(0, Math.ceil(this.at - 1e-6) - 1);
    const way = Math.sign(this.wants - this.at);
    if (this.answer === null) this.at = clamp(this.at + way * Math.min(Math.abs(this.wants - this.at), dt / TIME), 0, l.steps);
    const n = Math.floor(this.at + 1e-6);
    if (n > this.last) { l.step?.(n); ding('step'); }
    this.last = n;
    if (n >= l.steps && this.answer === null) this.answer = 'up';
    // Each step is a pull and a short rest.
    const part = this.at - n;
    const y = l.y + (n + smooth(0.05, 0.85, part)) * l.each;
    w.me = { ...w.me, x: l.x, z: l.z, y, turn: l.turn, vx: 0, vy: 0, vz: 0, ground: true, hit: 0, sprang: false };
    w.feels = w.me;
    w.pilot.beat = this.at;
    w.pilot.do('climb', 1);
    return { wind: 0.06 + 0.16 * (this.at / l.steps) };
  }
  shoot(shot: Shot) {
    const { w, l } = this;
    const k = smooth(0, l.steps, this.at);
    const [vx, vz] = [Math.sin(l.view), Math.cos(l.view)];
    const [ox, oz] = [-Math.sin(l.turn), -Math.cos(l.turn)];
    // First one sees how high it is. Further up the eye goes round, and behind the small figure there is the whole town.
    const out = mix(8.5, 4.6, k);
    const back = mix(3.5, 8.2, k);
    shot.eye = V(l.x + ox * out - vx * back, w.me.y + mix(0.8, 3.1, k), l.z + oz * out - vz * back);
    shot.aim = V(l.x + ox * mix(0, 1.4, k) + vx * mix(0, 5, k), w.me.y + mix(2.6, 0.5, k), l.z + oz * mix(0, 1.4, k) + vz * mix(0, 5, k));
    shot.speed = 3;
    shot.wide = 50;
    shot.model = 0.25;
    shot.shadows = 50;
    shot.light = V(l.x, 0, l.z);
  }
  touch(on: boolean) { this.touched = on; }
  goal() { return this.l.goal; }
  card(): Card | null {
    if (this.answer !== null) return null;
    return { kind: 'press', key: 'W', says: 'Climb', hold: null, held: false, count: this.last ? String(this.last) : null, pilot: this.pilot, helper: 'Climb for me' };
  }
}
