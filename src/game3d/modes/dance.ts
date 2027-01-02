// The dance at the feast. One leaps with the music, higher every time, and little by little the whole town leaps along.
import { BARS, CHORDS, note } from '../band';
import { ding } from '../music';
import type { Play } from '../play';
import { BAR, dance, dancer, LAST, newDance, SOON, toLamp, untilBeat, type Dance, type Push } from '../rules/dance';
import { clamp, luck, mix, smooth } from '../rules/noise';
import { FLOOR, type FeastLights } from '../scene/feast';
import type { Somebody } from '../scene/people';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

/** Somebody else in the square: where they stand, and how they leap. */
interface Guest { s: Somebody; /** 0 is the inner ring */ row: number; a: number; r: number; /** they join when the joy is as high as this */ from: number; lag: number; high: number; y: number; on: boolean; leap: { from: number; to: number; top: number } | null }

export class Dancing extends Mode<number> {
  d: Dance;
  private guests: Guest[] = [];
  private yaw: number;
  /** at first one looks towards the ship, and later, from high up, over the town */
  private from: number;
  private dragged = 9;
  private press1 = false;
  /** so far from the middle one may land */
  private reach: number;
  private auto = dancer();
  private ground: number;
  private eye = 0;
  private said = new Set<string>();
  constructor(p: Play, private feast: FeastLights, guests: string[], private o: { /** something is called out, once: start, nearly, high, roof, last, count */ says?: (key: string) => void; seed?: number } = {}) {
    super(p);
    const { floor } = feast;
    this.reach = floor.r - 2.4;
    this.d = newDance(o.seed ?? 1, this.reach);
    this.ground = this.w.land.at(floor.x, floor.z);
    const roll = luck((o.seed ?? 1) * 23 + 5);
    this.yaw = this.from = feast.band + 0.25;
    // Two rings: the inner one dances first, and the outer one looks on for longer.
    const inner = Math.min(8, Math.ceil(guests.length * 0.55));
    guests.forEach((id, i) => {
      const row = i < inner ? 0 : 1;
      const [k, many] = row ? [i - inner, guests.length - inner] : [i, inner];
      const s = this.w.person(id);
      // The outer ring leaves room for the boards of the players.
      const a = row ? feast.band + 0.62 + ((k + 0.5) / many) * (Math.PI * 2 - 1.24) : (k / many) * Math.PI * 2 + roll() * 0.12;
      this.guests.push({ s, row, a, r: floor.r * (row ? 1.18 : 0.84), from: row ? 0.55 + (k / many) * 0.3 : 0.06 + (k / many) * 0.45, lag: roll() * 0.14, high: 1.1 + roll() * 1.1 + (s.look.child ? 0.9 : 0), y: 0, on: false, leap: null });
    });
  }
  begin() {
    const { w, feast, guests } = this;
    const { floor } = feast;
    w.standUp(floor.x, floor.z, this.yaw + Math.PI);
    w.pilot.lamp = 0;
    w.pilot.jumpCut();
    for (const q of guests) {
      const [x, z] = [floor.x + Math.sin(q.a) * q.r, floor.z + Math.cos(q.a) * q.r];
      q.s.put(x, z, q.a + Math.PI);
      q.s.free = false;
      q.s.holds = null;
      q.s.sees = null;
      q.s.floor = { at: (x, z) => w.land.at(x, z) + q.y + (q.row ? 0 : FLOOR) };
      q.s.do('clap');
    }
    feast.rise(this.d.lamps);
    this.p.cutTo();
  }
  end() {
    for (const q of this.guests) { q.s.floor = null; q.y = 0; }
    this.feast.closes(0, 0, 0);
    this.w.me = { ...this.w.me, y: this.ground + FLOOR, vx: 0, vy: 0, vz: 0, ground: true, air: 0, hit: 0, soft: 0, sprang: false };
  }

  private push(): Push {
    const h = this.hands;
    const press = this.press1;
    this.press1 = false;
    if (press || h.ahead || h.right) { if (this.pilot) this.pilot = false; }
    if (this.pilot || this.p.robot) return this.auto(this.d);
    // Whoever does not steer floats a little towards the nearest lantern by themselves.
    if (!h.ahead && !h.right && this.d.leap) { const to = toLamp(this.d); return { ahead: to.ahead * 0.35, right: 0, cam: to.cam, press }; }
    return { ahead: h.ahead, right: h.right, cam: this.yaw, press };
  }

  move(dt: number): Noise {
    const { w, d, feast, p } = this;
    const was = d.high;
    const told = dance(d, this.push(), this.reach, dt);
    if (told.bar !== null && d.last !== 'over') this.play1(told.bar);
    for (const i of told.lit) { note('box', 86 + [0, 2, 5, 7, 9, 12][i % 6], { loud: 0.1, long: 2 }); note('box', 74 + [0, 2, 5, 7, 9, 12][i % 6], { loud: 0.05, long: 2, after: 0.07 }); }
    if (told.leapt) {
      feast.hit(told.leapt === 'last' ? 'great' : told.leapt);
      if (told.leapt !== 'off') note('pluck', 43, { loud: 0.16, long: 0.5 });
      ding('jump');
    }
    if (told.landed) { w.shake = Math.max(w.shake, 0.08 + was * 0.01); this.sand(d.last === 'over' ? 26 : 8); }
    if (told.leapt === 'last') this.everybody();
    for (const q of this.guests) this.guest(q, told.bar, dt);

    const f = feast.floor;
    const vy = (d.high - was) / Math.max(dt, 1e-4);
    const v = Math.hypot(d.vx, d.vz);
    const me = w.me;
    Object.assign(me, {
      x: f.x + d.x, z: f.z + d.z, y: this.ground + FLOOR + d.high, vx: d.vx, vz: d.vz, vy,
      ground: !d.leap, air: d.leap ? d.t - d.leap.from : 0, hit: told.landed ? Math.min(6.5, 2 + was) : 0, sprang: told.leapt !== null, soft: 0,
    });
    if (v > 0.5) me.turn += Math.atan2(Math.sin(Math.atan2(d.vx, d.vz) - me.turn), Math.cos(Math.atan2(d.vx, d.vz) - me.turn)) * Math.min(1, dt * 5);
    // High up the arms go wide.
    if (d.leap && d.leap.top > 4 && vy < 3 && vy > -3) w.pilot.do('cheer', 0.35);
    w.feels = me;
    // The warm light goes along, so that one never loses oneself in the crowd.
    w.camp.glowAt = { x: me.x, y: me.y + 2.2, z: me.z, power: 9 + Math.min(8, d.high) };
    if (d.leap && told.leapt !== 'off' && Math.random() < 0.55) w.dust.puff({ at: V(me.x, me.y + 0.3, me.z), speed: V(0, -0.4, 0), spread: 0.35, size: 0.1, grows: -0.05, life: 1.1, a: 0.9, color: '#ffd27a', drag: 1 });
    feast.closes(me.x, me.z, d.leap ? untilBeat(d) : 0);
    // At the top of the last leap time nearly stands still.
    const top = d.last === 'up' && d.leap ? 1 - Math.abs((d.t - d.leap.from) / (d.leap.to - d.leap.from) - 0.5) * 2 : 0;
    this.pace = mix(1, 0.62, smooth(0.35, 0.8, top));
    const bars = Math.floor(d.t / BAR);
    if (d.t > 0.9) this.say('start');
    if (d.t > 4.4) this.say('nearly');
    if (d.leap && d.leap.top > 4.5 && d.high > d.leap.top * 0.8 && d.last === 'no') this.say('high');
    if (d.joy > 0.8 && d.last === 'no') this.say('roof');
    if (bars >= LAST - 2 || (d.joy > 0.97 && d.leap && d.leap.to > SOON * BAR - 0.1) || d.last === 'up') this.say('last');
    if (top > 0.5) this.say('count');
    if (d.last === 'over' && this.answer === null) { ding('bell'); this.answer = d.lamps.filter(l => l.lit !== null).length; }
    if (!p.talk.busy) this.dragged += dt;
    return { wind: 0.04 + clamp(d.high / 20) * 0.2 };
  }
  private guest(q: Guest, bar: number | null, dt: number) {
    const { d } = this;
    if (!q.on && d.joy > q.from) { q.on = true; q.s.do('cheer', 0.7); }
    if (q.on && d.joy < q.from - 0.2) q.on = false;
    if (q.leap) {
      const u = (d.t - q.leap.from) / (q.leap.to - q.leap.from);
      if (u >= 1) { q.leap = null; q.y = 0; } else if (u > 0) {
        q.y = q.leap.top * 4 * u * (1 - u);
        // The inner ring goes round, but only while the feet are off the ground.
        if (d.joy > 0.45 && d.last === 'no' && !q.row) q.a += 0.2 * (1 / Math.max(1, (q.leap.to - q.leap.from) / BAR)) * dt;
        const f = this.feast.floor;
        q.s.put(f.x + Math.sin(q.a) * q.r, f.z + Math.cos(q.a) * q.r, q.a + Math.PI);
        q.s.do(q.leap.top > 2.2 ? 'cheer' : 'dance');
      }
    }
    if (bar === null || d.last !== 'no') return;
    if (!q.on) { if (q.s.pose !== 'clap') q.s.do('clap'); return; }
    if (!q.leap && (bar + Math.round(q.a * 3)) % 2 === 0) {
      const bars = d.joy > 0.6 && this.aside(q) > 0.5 ? 2 : 1;
      q.leap = { from: d.t + q.lag, to: d.t + bars * BAR + q.lag * 0.5, top: q.high * (bars === 2 ? 1.9 : 0.9) * (0.7 + 0.5 * d.joy) * (0.2 + 0.8 * this.aside(q)) };
    }
  }
  /** 0: right in front of the camera, where one only hops a little, so that the dancer is never hidden. 1: anywhere else. */
  private aside(q: Guest) { return smooth(0.35, 0.8, Math.abs(Math.atan2(Math.sin(q.a - this.yaw - Math.PI), Math.cos(q.a - this.yaw - Math.PI)))); }
  /** The last leap. Nobody stays down. */
  private everybody() {
    const { d } = this;
    for (const q of this.guests) {
      q.on = true;
      const long = (d.leap!.to - d.leap!.from) * 0.5;
      q.leap = { from: d.t + long * (0.5 + q.lag), to: d.t + long * (1.5 + q.lag), top: q.high * (0.8 + 1.4 * this.aside(q)) };
    }
  }
  private say(key: string) {
    if (this.said.has(key)) return;
    // One after the other. Only the last two do not wait.
    if (key !== 'last' && key !== 'count' && this.p.talk.busy) return;
    this.said.add(key);
    this.o.says?.(key);
  }
  private sand(n: number) {
    const { w } = this;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      w.dust.puff({ at: V(w.me.x + Math.sin(a) * 0.5, w.me.y + 0.1, w.me.z + Math.cos(a) * 0.5), speed: V(Math.sin(a) * 2.4, 0.7, Math.cos(a) * 2.4), spread: 0.5, size: 0.4, grows: 1.2, life: 1.3, a: 0.34, color: '#e9a06e', drag: 2.2 });
    }
  }
  /** One bar of the waltz. The more people dance, the more of the players join in. */
  private play1(bar: number) {
    const { joy, last } = this.d;
    // In the slow last leap the players are slower, too.
    const beat = BAR / 3 / this.pace;
    const [bass, a, b] = CHORDS[bar % 16];
    const all = last === 'up';
    note('bass', bass, { loud: 0.11 + joy * 0.05, long: beat * 1.6 });
    for (const k of [1, 2]) for (const n of [a, b]) note('pluck', n, { loud: 0.03 + joy * 0.02, after: k * beat, pan: 0.25 });
    for (const q of BARS[bar % 16]) {
      const after = q.at * beat;
      const long = q.long * beat;
      if (bar < 16 || joy < 0.3) note('box', q.note, { loud: 0.07, after, long: long + 0.7, pan: -0.1 });
      if (joy > 0.16 || all) note('bow', q.note - 12, { loud: 0.045 + joy * 0.02, after, long, pan: -0.35 });
      if (joy > 0.5 || all) note('bow', q.note, { loud: 0.028, after, long, pan: 0.35 });
      if (joy > 0.8 || all) note('box', q.note + 12, { loud: 0.03, after, long });
    }
    this.feast.pulse(0.25 + joy * 0.3);
  }

  togglePilot() { this.pilot = !this.pilot; }
  press(code: string) { if (code === 'Space' || code === 'Enter') this.press1 = true; }
  click() { this.press1 = true; }
  drag(dx: number) { this.yaw -= dx * 0.005; this.dragged = 0; }
  goal() { return null; }
  card(): Card {
    const { d } = this;
    return { kind: 'dance', high: d.last === 'up' ? d.leap?.top ?? 0 : d.high, best: d.best, learns: d.hits < 3, now: d.leap ? untilBeat(d) < 0.34 : d.joy < 0.9 && (d.t % BAR) < 0.55, pilot: this.pilot };
  }

  shoot(shot: Shot, dt: number) {
    const { w, d } = this;
    const me = w.me;
    const up = d.high;
    if (this.dragged > 5) {
      const town = this.from + 2.1 * smooth(0.3, 1, d.joy);
      this.yaw += clamp(Math.atan2(Math.sin(town - this.yaw), Math.cos(town - this.yaw)) * 0.5, -0.16, 0.16) * dt;
    }
    // It rises less than the dancer. So up there one sees a small figure in the sky, and all the lamps below.
    this.eye += (up - this.eye) * Math.min(1, dt * 2.6);
    const e = this.eye;
    const far = 11 + e * 0.92;
    const f = this.feast.floor;
    const [x, z] = [mix(f.x, me.x, 0.55), mix(f.z, me.z, 0.55)];
    shot.eye = V(x - Math.sin(this.yaw) * far, 0, z - Math.cos(this.yaw) * far);
    shot.eye.y = Math.max(w.land.at(shot.eye.x, shot.eye.z) + 1.6, this.ground + 4.5 + d.joy * 1.1 + e * 0.62);
    // Never in a house, always over its roof.
    for (const o of w.walls()) if (o.high > 1 && (shot.eye.x - o.x) ** 2 + (shot.eye.z - o.z) ** 2 < (o.r + 1) ** 2) shot.eye.y = Math.max(shot.eye.y, w.land.at(o.x, o.z) + Math.min(o.high, 9) + 1);
    // A little to the left, because words come from the right.
    const right = far * 0.045;
    shot.aim = V(x - Math.cos(this.yaw) * right, this.ground + 2.2 + up * 0.3 + e * 0.27, z + Math.sin(this.yaw) * right);
    shot.wide = 50;
    shot.speed = 7;
    shot.model = 0.75;
    shot.light = V(f.x, this.ground, f.z);
    shot.shadows = 34;
  }
}
