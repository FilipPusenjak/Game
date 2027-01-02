// The last landing. There is no ring on the ground any more, only people with lamps, and a great deal of dust.
import words from '../data/landings.json';
import type { Play } from '../play';
import { heightOver, type Flight } from '../rules/flight';
import { blows, gustNow, LAST_FROM, LAST_GUSTS, LAST_PAD, pilotLast, WARNS } from '../rules/landings';
import { PAD } from '../rules/land';
import { mix, smooth } from '../rules/noise';
import { GAP, type Evening } from '../scene/evening';
import { V } from '../world';
import { Landing } from './landing';
import type { Noise, Shot } from './mode';
import { Radio, type Says } from './says';

/** The story may bring other words. "roll" are the keys of those who say that they are here, one after the other. */
export interface LastWords { goal?: string; roll?: string[]; during?: Says }

/** What is said when all of them are there. */
const AFTER = ['many', 'gap', 'gapAnswer', 'wind'];
/** When the first one answers, and how long each of them has, in seconds. */
const ROLL = { at: 4.3, each: 1.72 };

export class LastLanding extends Landing {
  private radio: Radio;
  private roll: string[];
  private helps = 0;
  private told = 0;
  constructor(p: Play, private evening: Evening, by: LastWords = {}) {
    super(p, { pad: LAST_PAD, from: LAST_FROM, goal: by.goal ?? words.last.goal });
    this.radio = new Radio(p.talk, { ...words.last.during, ...by.during });
    this.roll = by.roll ?? words.last.roll;
  }
  begin() {
    super.begin();
    this.w.target.visible = false;
    this.evening.blows = true;
    this.evening.ring.lit = 0;
    // The hatch looks to the gap, and so to the town.
    this.w.shipTurn = Math.atan2(Math.cos(GAP), Math.sin(GAP));
  }
  protected auto(f: Flight) { return pilotLast(f, this.w.land); }

  move(dt: number): Noise {
    const noise = super.move(dt);
    this.speak(dt);
    const f = this.w.f;
    // The sand flies before the gust comes.
    const g = gustNow(LAST_GUSTS, f.time);
    const k = g ? blows(g, f.time) : 0;
    const much = g ? Math.max(k, smooth(g.at - WARNS, g.at, f.time) * 0.7) : 0;
    this.evening.gust = g ? { x: g.x * Math.max(k, 0.4), z: g.z * Math.max(k, 0.4), much } : { x: 0, z: 0, much: 0 };
    return { ...noise, wind: Math.max(noise.wind ?? 0, this.evening.thick * (0.35 + 0.5 * much)) };
  }

  /** One after the other says "here", and with every voice a part of the ring begins to shine. */
  private speak(dt: number) {
    const { radio } = this;
    const { ring } = this.evening;
    const f = this.w.f;
    const high = heightOver(f, this.w.land);
    if (f.how !== 'flying') return;
    const k = (this.t - ROLL.at) / ROLL.each;
    const n = this.roll.length;
    if (this.t > 0.7) radio.say('dark', 3.2);
    for (let i = 0; i < n; i++) if (k >= i && k < i + 1) radio.say(this.roll[i], ROLL.each + 0.4);
    const to = Math.min(1, Math.max(0, Math.floor(k) + 1) / n);
    ring.lit = Math.min(to, ring.lit + dt * 0.14);
    if (k < n + 0.3) return;
    if (f.vy < -14 && high < 90) radio.say('fast', 2.6);
    if (f.fuel < 0.15) radio.say('fuel', 3);
    if (high < 16) { radio.say('faces', 3); return; }
    if (!radio.quiet) return;
    this.helps -= dt;
    // Only somebody who is far away from the middle needs to be told.
    const way = this.onScreen(PAD.x - f.x - f.vx * 1.2, PAD.z - f.z - f.vz * 1.2);
    if (high < 80 && this.helps <= 0 && Math.max(Math.abs(way.x), Math.abs(way.y)) > 15) {
      radio.again(Math.abs(way.x) >= Math.abs(way.y) ? (way.x < 0 ? 'left' : 'right') : way.y > 0 ? 'on' : 'back', 2.3);
      this.helps = 1.6;
      return;
    }
    const next = AFTER[this.told];
    if (!next || (next === 'wind' && !gustNow(LAST_GUSTS, f.time))) return;
    this.told++;
    radio.say(next, 2.7);
  }

  protected marks() {
    super.marks();
    // Nobody can see the ground from high up, and near the people no drawn ring is needed.
    this.shadow.visible = this.thread.visible = false;
  }

  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    const f = this.w.f;
    const high = heightOver(f, this.w.land);
    const { fx, fz } = this.heading();
    const g = this.w.land.at(PAD.x, PAD.z);
    // First one sees the whole sky over a sea of dust. Then the camera bows down to what is below.
    const sky = smooth(168, 214, high);
    shot.eye.lerp(V(f.x - fx * 46, f.y + 15, f.z - fz * 46), sky);
    shot.aim.lerp(V(f.x + fx * 30, f.y - 1, f.z + fz * 30), sky);
    // At last it sinks with the ship, until it stands in the gap among the people. Ship and lamps are always both in the picture.
    const low = smooth(74, 20, high);
    const r = this.evening.ring.r + 12 + Math.max(0, high - 6) * 1.05;
    const [sx, sz] = [PAD.x + Math.cos(GAP + 0.1) * r, PAD.z + Math.sin(GAP + 0.1) * r];
    shot.eye.lerp(V(sx, Math.max(this.w.land.at(sx, sz) + 2.2, g + 2.2 + Math.max(0, high - 7) * 0.68), sz), low);
    shot.aim.lerp(V(mix(f.x, PAD.x, 0.35), g + 7.5 + high * 0.5, mix(f.z, PAD.z, 0.35)), low);
    shot.wide = mix(52, 56, low);
    shot.speed = mix(2.6, 2.4, low);
    shot.model = 0;
    shot.shadows = mix(120, 60, low);
    shot.light = V(PAD.x, 0, PAD.z);
  }

  card() {
    const c = super.card();
    const g = gustNow(LAST_GUSTS, this.w.f.time);
    return { ...c, bare: true, still: this.t > 11, helper: 'Let Rosa fly', wind: g ? { ...this.onScreen(g.x, g.z), now: this.w.f.time > g.at } : null };
  }
}
