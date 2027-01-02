// A landing seen from below, for once. One stands among the others, looks up, and is blown about by the engine.
import { ding as sound } from '../music';
import { PAD } from '../rules/land';
import { clamp, mix, smooth } from '../rules/noise';
import type { Play } from '../play';
import type { Somebody } from '../scene/people';
import { V } from '../world';
import type { Noise, Shot } from './mode';
import { Walking, type Stroll } from './walking';

/** Seconds from the first spark in the sky until it stands. */
const LONG = 17;
const HIGH = 240;
/** The engine starts here, and the thunder comes a little later than the light. */
const LIT = 3.6;

export class Waiting extends Walking {
  /** seconds since the ship was seen */
  since = 0;
  /** 0 to 1: how hard the engine blows here */
  blast = 0;
  /** how far everybody looks up */
  private up = 0;
  private yawIn = 0;
  private waved = false;
  private lit = false;
  constructor(p: Play, trip: Stroll, private crowd: Somebody[], private tell: (what: 'high' | 'low' | 'wave' | 'down') => void) {
    super(p, { ...trip, air: w => this.air(w) });
  }
  get landed() { return this.since >= LONG; }
  private air({ x, z, y }: { x: number; z: number; y: number }) {
    const [dx, dz] = [x - PAD.x, z - PAD.z];
    const d = Math.hypot(dx, dz) || 1;
    const k = this.blast * smooth(46, 18, d);
    const flies = y - this.w.land.at(x, z) > 0.4 ? 1 : 0.55;
    return { windX: (dx / d) * 15 * k * flies, windZ: (dz / d) * 15 * k * flies, lift: 2.7 * k };
  }
  begin() {
    super.begin();
    const f = this.w.f;
    Object.assign(f, { x: PAD.x, z: PAD.z, y: HIGH, vx: 0, vy: 0, vz: 0, how: 'flying', burn: 0 });
    this.w.legs = 0;
    this.w.hatch = 0;
    this.w.hatchOpens = false;
  }
  end() {
    super.end();
    for (const s of this.crowd) s.model.rotation.set(0, s.turn, 0);
  }

  move(dt: number): Noise {
    const { w } = this;
    const was = super.move(dt);
    const before = this.since;
    this.since += dt;
    const f = w.f;
    const g = w.land.at(PAD.x, PAD.z);
    if (this.since < LONG) {
      // It falls, lights its engine, and comes down slower and slower.
      const k = this.since / LONG;
      const y = k < LIT / LONG ? mix(HIGH, 96, k / (LIT / LONG)) : 96 * (1 - (k - LIT / LONG) / (1 - LIT / LONG)) ** 1.6;
      f.vy = (g + y - f.y) / Math.max(dt, 0.001);
      f.y = g + y;
      f.x = PAD.x + Math.sin(this.since * 0.9) * 2.4 * smooth(4, 60, y);
      f.z = PAD.z + Math.cos(this.since * 0.7) * 2 * smooth(4, 60, y);
      f.leanX = Math.sin(this.since * 1.3) * 0.06 * smooth(3, 50, y);
      f.leanZ = Math.cos(this.since * 1.1) * 0.05 * smooth(3, 50, y);
      f.burn = this.since < LIT ? 0 : clamp(0.62 + 0.3 * Math.sin(this.since * 2.1) + 0.5 * smooth(1, 0, this.since - LIT), 0.4, 1);
      if (!this.lit && this.since > LIT) { this.lit = true; w.flashes = 0.7; }
      if (before < LIT + 0.55 && this.since >= LIT + 0.55) { sound('bigLanding'); w.shake = 0.7; }
      if (y < 70) w.legs = Math.min(1, w.legs + dt * 0.7);
      const k2 = f.burn * smooth(60, 7, y);
      this.blast += (k2 - this.blast) * Math.min(1, dt * 3);
      this.dust(dt, y);
      if (before < 1 && this.since >= 1) this.tell('high');
      if (before < 6.4 && this.since >= 6.4) this.tell('low');
      if (before < 11 && this.since >= 11) { this.tell('wave'); this.wave(); }
    } else if (f.how === 'flying') {
      Object.assign(f, { x: PAD.x, z: PAD.z, y: g, vx: 0, vy: 0, vz: 0, burn: 0, leanX: 0, leanZ: 0, how: 'down' });
      w.legs = 1;
      w.shake = 0.9;
      sound('land');
      w.dust.puff({ at: V(f.x, g + 0.5, f.z), n: 120, spread: 26, size: 4, grows: 9, life: 2.8, color: '#e0986a', a: 0.5, drag: 1.5 });
      this.p.later(1.8, () => this.tell('down'));
      this.p.later(1.9, () => this.crowd.forEach((s, i) => { if (!s.walking) s.do(['cheer', 'clap', 'wave'][i % 3], 2.6 + (i % 4) * 0.4); }));
      this.p.later(3.2, () => { w.hatchOpens = true; });
    }
    if (this.landed) this.blast *= Math.exp(-dt * 1.5);
    this.lean();
    this.up += ((this.since < LONG + 0.6 ? smooth(0, 1.2, this.since) : 0) - this.up) * Math.min(1, dt * (this.landed ? 1.1 : 2));
    return { ...was, fire: f.burn * smooth(330, 10, f.y - g) * (this.since > LIT + 0.5 ? 1 : 0), wind: (was.wind ?? 0) + this.blast * 0.6 };
  }
  /** They hold on to their hats, and lean against the wind. */
  private lean() {
    const time = this.w.time;
    this.crowd.forEach((s, i) => {
      if (!s.model.visible || s.walking) return;
      const [dx, dz] = [s.x - PAD.x, s.z - PAD.z];
      const k = this.blast * smooth(48, 18, Math.hypot(dx, dz)) * (0.8 + 0.2 * Math.sin(time * 3 + i));
      s.model.rotation.x = 0.26 * k + Math.sin(time * 29 + i * 7) * 0.016 * k;
      if (this.since < LONG) s.sees = { x: this.w.f.x, y: this.w.f.y + 8, z: this.w.f.z };
      else s.sees = null;
    });
  }
  private dust(dt: number, y: number) {
    const { w } = this;
    const f = w.f;
    const k = f.burn * (1 - y / 52);
    if (y < 52) for (let i = 0; i < 3; i++) if (Math.random() < k * dt * 62) {
      const a = Math.random() * 6.283;
      w.dust.puff({ at: w.ground(f.x + Math.cos(a) * 4, f.z + Math.sin(a) * 4, 0.5), speed: V(Math.cos(a) * 26 * k, 2.2, Math.sin(a) * 26 * k), n: 2, spread: 3, size: 2.2, grows: 7, life: 1.9, a: 0.24, color: '#e0986a', drag: 1.1 });
    }
    // Quick thin sand right past one's head.
    const me = w.me;
    if (Math.random() < this.blast * dt * 60) {
      const [dx, dz] = [me.x - PAD.x, me.z - PAD.z];
      const d = Math.hypot(dx, dz) || 1;
      w.dust.puff({ at: V(me.x - (dx / d) * 9 + (Math.random() - 0.5) * 12, me.y + Math.random() * 3, me.z - (dz / d) * 9 + (Math.random() - 0.5) * 12), speed: V((dx / d) * 22, 0.4, (dz / d) * 22), n: 2, spread: 2, size: 0.25, grows: 0.5, life: 0.8, a: 0.7, color: '#ffe2c6', drag: 0.2 });
    }
    if (f.burn > 0.2 && Math.random() < dt * 40) w.dust.puff({ at: V(f.x, f.y - 7, f.z), speed: V(0, -22, 0), spread: 2, size: 2, grows: 4, life: 0.9, a: 0.16, color: '#fff0e0', drag: 1 });
  }

  private get waves() { return this.since > 1 && this.since < LONG + 2 && super.hint() === null && !this.p.talk.busy; }
  private wave() {
    this.crowd.forEach((s, i) => { if (!s.walking) this.p.later(i * 0.07, () => s.do('wave', 3 + (i % 3))); });
  }
  hint() { return super.hint() ?? (this.waves ? 'Wave' : null); }
  press(code: string) {
    if (code !== 'KeyE' || !this.waves) return super.press(code);
    this.w.pilot.do('wave', 1.6);
    if (!this.waved || this.since > 10) this.crowd.filter((_, i) => i % 3 === 0).forEach(s => { if (!s.walking) s.do('wave', 2); });
    this.waved = true;
  }

  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    const { w, up } = this;
    if (up < 0.004) return;
    const me = w.me;
    // Low behind one's own back, and then up along the ship.
    const to = Math.atan2(w.f.x - me.x, w.f.z - me.z);
    if (this.yawIn === 0) this.yawIn = to;
    this.yawIn += Math.atan2(Math.sin(to - this.yawIn), Math.cos(to - this.yawIn)) * Math.min(1, dt * 2.5);
    const [sin, cos] = [Math.sin(this.yawIn), Math.cos(this.yawIn)];
    const eye = V(me.x - sin * 4.9 - cos * 1.3, me.y + 1.5, me.z - cos * 4.9 + sin * 1.3);
    const high = Math.atan2(w.f.y + 9 - eye.y, Math.max(6, Math.hypot(w.f.x - eye.x, w.f.z - eye.z)));
    // The heads of the others stay in the picture, and the ship stands in the upper left of it, for what somebody says comes in from the right.
    const tilt = mix(0.1, Math.min(0.72, Math.max(0.2, high - 0.44)), smooth(0.3, 2.4, this.since));
    const [s2, c2] = [Math.sin(this.yawIn - 0.13), Math.cos(this.yawIn - 0.13)];
    const aim = V(eye.x + s2 * 20 * Math.cos(tilt), eye.y + 20 * Math.sin(tilt), eye.z + c2 * 20 * Math.cos(tilt));
    this.yaw = this.yawIn;
    shot.eye.lerp(eye, up);
    shot.aim.lerp(aim, up);
    shot.wide = mix(shot.wide, 74, up);
    shot.speed = mix(shot.speed, 9, up);
    shot.model = 0.3 * (1 - up);
    shot.shadows = 60;
    shot.light = V(mix(me.x, PAD.x, 0.4), me.y, mix(me.z, PAD.z, 0.4));
  }
}
