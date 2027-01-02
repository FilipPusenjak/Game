// Blown out of the ground. One steers in the air and comes down softly, wherever one likes.
import type { Play } from '../play';
import { clamp, mix, smooth } from '../rules/noise';
import { CRACK } from '../scene/canyonEnd';
import { V } from '../world';
import type { Noise, Shot } from './mode';
import { Walking, type Stroll } from './walking';

export class Thrown extends Walking {
  private since = 0;
  private puffs = 0;
  constructor(p: Play, trip: Stroll) {
    // The fall is as soft as at the end of a long breath.
    super(p, { ...trip, talk: false, noBuild: true, lamp: false, air: me => ({ lift: me.vy < -3.5 ? clamp((-3.5 - me.vy) * 5, 0, 9) : 0 }) });
  }
  begin() {
    super.begin();
    const { me } = this.w;
    this.w.dust.puff({ at: V(me.x, me.y, me.z), speed: V(0, 12, 0), n: 70, spread: 9, size: 1.3, grows: 2.6, life: 2.6, a: 0.42, color: '#e8a678', falls: 3, drag: 0.8 });
    this.pace = 0.6;
  }
  move(dt: number): Noise {
    const { w } = this;
    // Slow at the top, where one sees everything.
    const slow = this.t < 0.5 ? 0.8 : w.me.ground ? 1 : mix(1, 0.5, smooth(7, 1, Math.abs(w.me.vy)));
    this.pace += (slow - this.pace) * Math.min(1, dt * 4);
    super.move(dt * this.pace);
    if (this.t < 2.2 && (this.puffs -= dt) < 0) {
      this.puffs = 0.05;
      const up = 15 * (1 - this.t / 2.4);
      w.dust.puff({ at: V(CRACK.x, w.land.at(CRACK.x, CRACK.z) + 0.3, CRACK.z), speed: V(0, up, 0), n: 4, spread: 3.4, size: 1.1, grows: 2.4, life: 2.4, a: 0.34, color: '#f0b58a', falls: 2.5, drag: 0.7 });
    }
    if (w.me.ground && this.t > 1) { this.since += dt; if (this.since > 0.7) this.answer ??= 'down'; }
    return { wind: clamp(Math.abs(w.me.vy) / 14) * 0.25 };
  }
  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    // At first from low down, towards the sun. Then the camera is behind the pilot again.
    const { me, land, stage } = this.w;
    const k = 1 - smooth(4.2, 6.2, this.t);
    if (k <= 0) return;
    const s = stage.sunDir;
    const flat = Math.hypot(s.x, s.z);
    const [ex, ez] = [CRACK.x - (s.x / flat) * 15 + 3, CRACK.z - (s.z / flat) * 15];
    const eye = V(ex, land.at(ex, ez) + 1.9 + smooth(0.5, 4.5, this.t) * 5, ez);
    shot.eye.lerp(eye, k);
    shot.aim.lerp(V(mix(CRACK.x, me.x, 0.8), me.y + 0.6, mix(CRACK.z, me.z, 0.8)), k);
    shot.wide = mix(shot.wide, 58, k);
    shot.speed = Math.max(shot.speed, 9);
    this.yaw = Math.atan2(shot.aim.x - shot.eye.x, shot.aim.z - shot.eye.z);
  }
}
