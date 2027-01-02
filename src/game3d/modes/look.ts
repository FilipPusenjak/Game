// Looking round the town: drag to turn, click on people. In the middle of a story the camera turns slowly by itself.
import type { Play } from '../play';
import type { Card } from '../view';
import { Mode, type Shot } from './mode';
import { Orbit } from './orbit';

export class Look extends Mode<'rover'> {
  constructor(p: Play, public orbit: Orbit, private own: boolean, private step: (dt: number) => void = () => {}) { super(p); }
  /** For a part of the story: one may turn the camera, and nothing else. */
  static from(p: Play, orbit: Orbit, step?: (dt: number) => void) { return new Look(p, orbit, false, step); }
  move(dt: number) {
    if (this.own) this.orbit.move(dt, this.hands);
    else this.orbit.yaw += dt * 0.035;
    this.step(dt);
    return {};
  }
  shoot(shot: Shot) {
    this.orbit.shoot(shot, this.w);
    shot.speed = this.t < 1.6 ? 2.2 : this.own ? 6 : 1.3;
  }
  drag(dx: number, dy: number) { this.orbit.drag(dx, dy); }
  wheel(dy: number) { if (this.own) this.orbit.wheel(dy); }
  click(x: number, y: number) {
    if (!this.own) return;
    const who = this.w.whoAt(x, y);
    if (who) { this.p.chat(who); return; }
    const at = this.w.hit(x, y);
    if (at && Math.hypot(at.x - this.w.r.x, at.z - this.w.r.z) < 4) this.getIn();
  }
  press(code: string) { if (code === 'KeyF') this.getIn(); }
  getIn = () => { if (this.own && this.w.rover.visible) this.answer = 'rover'; };
  card(): Card | null { return this.own ? { kind: 'look' } : null; }
}
