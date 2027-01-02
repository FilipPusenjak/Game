// A door with a hill of sand behind it. Every push opens it a little further, and then it gives.
import { doorGives, sand } from '../leakSound';
import type { Play } from '../play';
import { clamp, mix, smooth } from '../rules/noise';
import { newWalker } from '../rules/walk';
import { words } from '../story/words';
import type { Doorway } from '../scene/doorway';
import { ROOM } from '../scene/doorway';
import { LIT } from '../scene/sandfield';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

/** How far it is open after each push. */
const STOPS = [0, 0.045, 0.1, 0.17, 0.26, 0.38];

export class Pushing extends Mode<'out'> {
  private n = 0;
  private since = 9;
  private out = 0;
  private held = 0;
  constructor(p: Play, private door: Doorway, private aim: string) { super(p); }
  begin() {
    const { w } = this;
    w.floor = { at: () => ROOM, up: () => [0, 1, 0], walls: [] };
    w.me = newWalker(0.15, -1.15, 0, w.floor);
    w.pilot.jumpCut();
    w.pilot.visible = true;
    w.pilot.lamp = 0;
  }
  end() { this.w.pilot.do(''); this.w.floor = this.w.openLand; }
  private push() {
    if (this.since < 0.32 || this.out || this.p.talk.busy) return;
    this.since = 0;
    this.n++;
    doorGives();
    sand(0.25 + this.n * 0.09, 0.2);
    const { w } = this;
    w.shake = Math.max(w.shake, 0.12 + this.n * 0.04);
    w.pilot.do('push', 0.9);
    const wide = STOPS[Math.min(this.n, STOPS.length - 1)];
    w.dust.puff({ at: V(1.15 - wide * 1.2, ROOM + 0.9, -0.15), n: 5 + this.n * 2, speed: V(-0.3, 0.3, -1.5 - this.n * 0.25), spread: 0.9, size: 0.1, grows: 0.5, life: 2.2, a: 0.5, color: LIT, falls: 0.5, drag: 0.6 });
    if (this.n >= STOPS.length) this.out = 0.001;
  }
  press(code: string) { if (['KeyW', 'KeyE', 'Space', 'ArrowUp', 'KeyD', 'KeyA'].includes(code)) { this.pilot = false; this.push(); } }
  click() { this.push(); }
  move(dt: number): Noise {
    const { w, door, hands: h } = this;
    this.since += dt;
    // Whoever leans on it all the time gets out as well.
    this.held = h.is('KeyW', 'KeyE', 'Space', 'ArrowUp') || this.pilot ? this.held + dt : 0;
    if (this.held > 0.75) { this.held = 0; this.push(); }
    if (this.out) {
      this.out += dt;
      door.open = mix(door.open, 1, 1 - Math.exp(-dt * 7));
      w.flashes = Math.max(w.flashes, smooth(0.05, 0.75, this.out) * 2);
      if (this.out > 0.85) this.answer = 'out';
    } else {
      // The sand pushes back a little after every push.
      const to = STOPS[this.n] + 0.03 * Math.sin(clamp(this.since / 0.5) * Math.PI) * (this.n ? 1 : 0);
      door.open += (to - door.open) * (1 - Math.exp(-dt * 11));
    }
    door.line = smooth(0, 3, this.t) * (0.92 + 0.08 * Math.sin(w.time * 1.7));
    door.px = w.me.x;
    door.move(w.time);
    if (Math.random() < dt * 9 * door.open) w.dust.puff({ at: V(0.6 - Math.random() * 1.5, ROOM + 0.4 + Math.random() * 2, -0.6 - Math.random() * 3), speed: V(-0.1, 0.05, -0.15), spread: 0.15, size: 0.035, grows: 0.01, life: 3, a: 0.7, color: '#ffe2b8', drag: 0 });
    return { wind: 0 };
  }
  card(): Card { return { kind: 'walk', rover: false, keys: null, pilot: this.pilot }; }
  hint() { return this.p.talk.busy || this.out ? null : words.labels.door; }
  goal() { return this.aim; }
  shoot(shot: Shot) {
    const k = smooth(0, 9, this.t) + this.door.open;
    shot.eye = V(-1.15, ROOM + 1.95, -7.4 + k * 0.7);
    shot.aim = V(0.05, ROOM + 1.35, 0);
    shot.wide = 42;
    shot.speed = 4;
    shot.model = 0.2;
    shot.shadows = 9;
  }
}
