// Under an umbrella, high over a sea of dust. One leans to the side, ahead or back, and the wind takes one home.
import type { Play } from '../play';
import { blowing, carried, plumesTo, sail, type Plume, type Sail } from '../rules/cave';
import { CELL } from '../rules/land';
import { clamp, mix, smooth } from '../rules/noise';
import { around, heightAt } from '../rules/walk';
import { flap } from '../caveSound';
import type { DustSea, Umbrella } from '../scene/dustSea';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';
import { marksOf } from './walking';

/** How high the glass roof of a yard is. */
const GLASS = 4.4;

export interface Flown {
  from: Sail;
  /** Where one ends up who comes down on a roof here: a free piece of ground nearby */
  room: (x: number, z: number) => { x: number; z: number };
  /** the middles of all yards under glass */
  glass: { x: number; z: number }[];
  /** the middle of the town, and how large the hole in the dust gets there */
  home: { x: number; z: number; r: number };
  goal?: string;
  more?: (s: Sail, dt: number) => void;
}
export class Sailing extends Mode<string> {
  s: Sail;
  private plumes: Plume[];
  private cam = { turn: 0, y: 0, tip: 0, drag: 0, look: 0, since: 9 };
  private known = 0;
  private twirl = { at: 0, v: 0, rest: 0 };
  private wake = 0;
  /** one has come down on a roof, and bounces off it */
  private hop: { from: Sail; to: { x: number; z: number }; t: number; long: number } | null = null;
  constructor(p: Play, private sea: DustSea, private brolly: Umbrella, private trip: Flown) {
    super(p);
    this.s = trip.from;
    this.plumes = plumesTo(trip.from, trip.home);
  }
  begin() { this.cam.turn = this.s.turn; this.cam.y = this.s.y; this.w.pilot.do('hang'); }

  /** How high the ground or a roof is below this place. */
  private ground(x: number, z: number) {
    const f = this.w.openLand;
    const roof = this.trip.glass.some(g => Math.abs(g.x - x) < CELL / 2 && Math.abs(g.z - z) < CELL / 2) ? f.at(x, z) + GLASS : -999;
    return Math.max(roof, heightAt({ at: f.at, up: f.up, walls: around(f, x, z, 2).map(n => n.w) }, x, z, 999));
  }
  /** From the roof down to the nearest free piece of ground, in one bounce. */
  private bounce(h: NonNullable<Sailing['hop']>, dt: number): Noise {
    const { w } = this;
    h.t += dt;
    const k = clamp(h.t / h.long);
    const low = w.land.at(h.to.x, h.to.z);
    this.s = { ...this.s, x: mix(h.from.x, h.to.x, k), z: mix(h.from.z, h.to.z, k), y: mix(h.from.y, low, k * k) + 4 * k * (1 - k) * (1.5 + h.long * 3), bank: this.s.bank * Math.exp(-6 * dt), speed: 0, vy: 0 };
    const { s } = this;
    w.me = { ...w.me, x: s.x, y: s.y, z: s.z, vx: 0, vz: 0, vy: 0, ground: false, air: 2, hit: 0 };
    w.feels = w.me;
    w.pilot.rotation.z = -s.bank * 0.9;
    this.brolly.group.rotation.set(0.1, this.twirl.at += dt * 9 * (1 - k), 0);
    this.trip.more?.(s, dt);
    if (k >= 1 && this.answer === null) {
      w.me = { ...w.me, y: low, ground: true, hit: 3, air: 0 };
      w.pilot.rotation.z = 0;
      w.pilot.do('');
      this.answer = 'down';
    }
    return { wind: 0.03 };
  }
  move(dt: number): Noise {
    if (this.hop) return this.bounce(this.hop, dt);
    const { w, sea, trip, hands: h } = this;
    let [side, ahead] = [h.right, h.ahead];
    if (side || ahead) { this.pilot = false; this.known += dt; }
    if (this.pilot) {
      const off = Math.atan2(trip.home.x - this.s.x, trip.home.z - this.s.z) - this.s.turn;
      side = clamp(-Math.atan2(Math.sin(off), Math.cos(off)) * 1.6, -1, 1);
      ahead = 0;
    }
    const d = Math.hypot(trip.home.x - this.s.x, trip.home.z - this.s.z);
    // The dust makes room over the town as soon as one comes near.
    sea.hole = { x: trip.home.x, z: trip.home.z, r: sea.hole.r + ((d < 210 ? trip.home.r + 10 : 0) - sea.hole.r) * (1 - Math.exp(-0.8 * dt)) };
    const inside = d < sea.hole.r - 8;
    const ground = this.ground(this.s.x, this.s.z);
    this.s = carried(sail(this.s, side, ahead, inside ? -200 : sea.at(this.s.x, this.s.z), dt), trip.home, ground, this.plumes, dt);
    const s = this.s;
    const t = this.twirl;
    t.rest -= dt;
    t.v *= Math.exp(-1.7 * dt);
    t.at += (0.25 + t.v) * dt;
    const turning = s.bank * 0.9;
    w.me = { ...w.me, x: s.x, y: s.y, z: s.z, turn: s.turn, vx: Math.sin(s.turn) * s.speed, vz: Math.cos(s.turn) * s.speed, vy: s.vy, ground: false, air: 2, hit: 0, sprang: false, soft: 0 };
    w.feels = w.me;
    this.brolly.group.rotation.set(0.1 - s.vy * 0.02, t.at, 0);
    w.pilot.rotation.z = -turning;
    // The ground blows up through the dust, and where the feet come near to it they draw a line.
    for (const p of this.plumes) {
      const k = blowing(p, s.t);
      if (k < 0.1 || Math.hypot(p.x - s.x, p.z - s.z) > 330) continue;
      if (Math.random() < dt * 55 * k) {
        const a = Math.random() * 6.3;
        const r = Math.random() * 5;
        w.dust.puff({ at: V(p.x + Math.sin(a) * r, sea.at(p.x, p.z) - 2, p.z + Math.cos(a) * r), speed: V(Math.sin(a) * 1.5, 24 + Math.random() * 9, Math.cos(a) * 1.5), n: 1, spread: 2.5, size: 3.2, grows: 6, life: 3.4, a: 0.42, color: Math.random() < 0.6 ? '#ffd9bb' : '#ffc29a', falls: 7, drag: 0.35 });
      }
    }
    const over = s.y - sea.at(s.x, s.z);
    if (!inside && over < 4.5 && (this.wake -= dt) < 0) {
      this.wake = 0.045;
      w.dust.puff({ at: V(s.x, s.y - over * 0.8, s.z), speed: V(w.me.vx * 0.25, 2.6, w.me.vz * 0.25), n: 2, spread: 2.2, size: 0.8, grows: 2.6, life: 1.7, a: 0.4, color: '#ffd9a8', falls: 2, drag: 0.9 });
    }
    trip.more?.(s, dt);
    const down = inside && s.y <= ground + 0.15 && this.answer === null;
    const to = down ? trip.room(s.x, s.z) : s;
    const away = Math.hypot(to.x - s.x, to.z - s.z);
    // On a roof, or squeezed in between two walls: one bounces to where the friends have room.
    if (down && (away > 2.5 || ground > w.land.at(s.x, s.z) + 0.9)) {
      this.hop = { from: { ...s, y: ground }, to, t: 0, long: 0.75 + away * 0.045 };
      w.dust.puff({ at: V(s.x, ground + 0.1, s.z), n: 12, spread: 2.4, size: 0.5, grows: 1.4, life: 0.9, a: 0.3, color: '#f0b58a', drag: 2 });
      flap();
    } else if (down) {
      w.me = { ...w.me, y: ground, vx: 0, vz: 0, vy: 0, ground: true, hit: 3, air: 0 };
      w.pilot.rotation.z = 0;
      w.pilot.do('');
      this.answer = 'down';
    }
    return { wind: 0.03 + smooth(14, 22, s.speed) * 0.25 };
  }
  press(code: string) {
    if (code !== 'Space' || this.twirl.rest > 0) return;
    // A twirl, and a little hop in the air
    this.twirl = { ...this.twirl, v: 15, rest: 1.1 };
    this.s = { ...this.s, vy: this.s.vy + 3.2 };
    this.known += 0.4;
    flap();
  }
  goal() { return this.trip.goal ?? null; }
  /** A lamp over the town, for whoever has turned round once too often. */
  lamps() {
    const { home } = this.trip;
    const off = Math.atan2(home.x - this.s.x, home.z - this.s.z) - this.cam.turn;
    // Straight ahead it would only sit on the pilot's back.
    return Math.cos(off) > 0.8 || Math.hypot(home.x - this.s.x, home.z - this.s.z) < home.r || this.answer !== null ? [] : marksOf(this.w, [{ id: 'home', x: home.x, z: home.z, y: this.sea.level, high: 6, says: '', lamp: 'orange', sign: true }], this.s);
  }
  card(): Card { return { kind: 'sail', pilot: this.pilot, keys: this.t > 0.8 && this.t < 26 && this.known < 5 }; }
  drag(dx: number, dy: number) { const c = this.cam; c.drag = clamp(c.drag - dx * 0.005, -3.1, 3.1); c.look = clamp(c.look + dy * 0.004, -0.3, 0.7); c.since = 0; }

  shoot(shot: Shot, dt: number) {
    const { s, cam: c, trip } = this;
    c.since = this.hands.dragging ? 0 : c.since + dt;
    if (c.since > 1.6) { const k = Math.exp(-1.6 * dt); c.drag *= k; c.look *= k; }
    c.turn += Math.atan2(Math.sin(s.turn - c.turn), Math.cos(s.turn - c.turn)) * (1 - Math.exp(-1.9 * dt));
    c.y += (s.y - c.y) * (1 - Math.exp(-3.5 * dt));
    const d = Math.hypot(trip.home.x - s.x, trip.home.z - s.z);
    // Over the hole it looks down into the town.
    const down = smooth(trip.home.r + 55, trip.home.r - 20, d) * smooth(4, 24, s.y - this.ground(s.x, s.z));
    c.tip += (down - c.tip) * (1 - Math.exp(-1.2 * dt));
    const a = c.turn + c.drag;
    const far = mix(10.5, 13, c.tip);
    const tip = mix(0.1, 0.62, c.tip) + c.look;
    shot.eye = V(s.x - Math.sin(a) * far * Math.cos(tip), c.y + 2.6 + Math.sin(tip) * far, s.z - Math.cos(a) * far * Math.cos(tip));
    shot.aim = V(s.x + Math.sin(a) * 4 * (1 - c.tip), c.y + mix(2.5, 0.8, c.tip), s.z + Math.cos(a) * 4 * (1 - c.tip));
    shot.speed = Math.min(60, 3 + this.t * 6);
    shot.wide = mix(56, 62, smooth(14, 21, s.speed));
    shot.model = 0.16;
    shot.shadows = 70;
    shot.light = V(s.x, this.ground(s.x, s.z), s.z);
  }
}
