// Sitting in the rover, with or without something heavy on a rope behind it.
import { ding as sound } from '../music';
import words from '../data/rope.json';
import { inStorm, newRover, openLand, steer, stormAt, type Feet, type Rover } from '../rules/drive';
import { iceFoot, inCanyon, LIMIT } from '../rules/land';
import { clamp, mix } from '../rules/noise';
import { haul, newRope, reach, type Load, type Rope } from '../rules/rope';
import { fetcher } from '../rules/way';
import type { Hands } from '../keys';
import { complains, strain } from '../ropeSound';
import type { Play } from '../play';
import type { Card } from '../view';
import { NO_STORM, V } from '../world';
import { Mode, type Noise, type Shot } from './mode';
import { marksOf, type Thing } from './walking';

export interface Trip {
  goal?: string;
  /** it is over when the rover comes this close */
  to?: { x: number; z: number; r: number; name: string };
  /** what the autopilot does, if there is one. With "loads" and "home" there always is one */
  pilot?: (r: Rover, on: Load | null, rope: Rope) => Feet;
  /** other rules for what the keys do */
  hands?: (h: Hands, r: Rover) => Feet;
  /** the storm is behind, and had a start of so many seconds */
  storm?: { late: number };
  /** how much of its usual speed the rover has */
  quick?: number;
  /** the battery never gets empty */
  free?: boolean;
  /** heavy things that can be hooked with E. Where they are in the end stands in them */
  loads?: Load[];
  /** it is over when a hooked load comes this close */
  home?: { x: number; z: number; r: number; name?: string };
  /** lamps to drive to. What they stand for is done on foot */
  things?: () => Thing[];
  /** nobody comments on the driving */
  quiet?: boolean;
  /** something to pick up on the way */
  stones?: { here: number; all: number };
  /** the rover starts by itself, and the camera looks at it from the front */
  runUp?: number;
  /** called in every moment, with how deep it is in the storm */
  more?: (r: Rover, dt: number, depth: number) => void;
}
export type Arrived = 'there' | 'rescued' | 'out' | 'towed';

// What these sounds are called until the game has its own.
const HEARD = { hook: 'choose', off: 'fewer', thump: 'crate', jump: 'ding' } as const;
/** Sand in the sun. */
const LIGHT = '#fbc9a2';
const hear = (what: keyof typeof HEARD, loud = 1) => sound(HEARD[what], { loud: Math.min(1, loud) });

/** Nobody wants to see the ice from inside. Only whoever is in its cave has the camera there, too. */
export function outOfTheIce(eye: Shot['eye'], r: Rover) {
  const edge = iceFoot(eye.x) + 1;
  if (eye.z < edge && eye.z > edge - 40 && r.z >= iceFoot(r.x) - 0.1) eye.z = edge;
}

export class Driving extends Mode<Arrived> {
  /** seconds since the storm began to run */
  clock: number;
  /** seconds inside the storm */
  dusty = 0;
  /** what hangs on the rope */
  on: Load | null = null;
  rope: Rope = newRope();
  /** how often the load has overtaken, and the longest time in the air */
  over = 0;
  longest = 0;
  private loads: Load[];
  /** what the camera keeps in the picture */
  private sees: Load | null = null;
  private near: { load: Load; how: 'yes' | 'front' } | null = null;
  private fetch: ReturnType<typeof fetcher> | null = null;
  private deep = 0;
  private stuck = 0;
  private turn = 0;
  private look = 0;
  /** the camera on its own soft springs */
  private cam = { dip: 0, dipV: 0, bend: 0, high: 0, tow: 0, far: 0, was: 0 };
  private air: { s: number; until: number } | null = null;
  private sinceWords = 99;
  private cried = 0;
  /** places where the rover stood well, the newest last */
  private good: { x: number; z: number; turn: number }[] = [];
  constructor(p: Play, public trip: Trip) {
    super(p);
    this.clock = trip.storm?.late ?? 0;
    this.loads = trip.loads ?? [];
    if (trip.home && this.loads.length) this.fetch = fetcher(this.w.land, trip.home);
  }
  begin() {
    this.w.rover.visible = true;
    this.turn = this.cam.was = this.w.r.turn;
    this.w.tracks.lift();
    this.w.loads.hold(this.loads);
  }
  end() {
    this.w.rope.on = null;
    this.w.loads.leave(this.loads);
  }

  /** The rope goes on, or comes off. */
  hook(load: Load | null) {
    const was = this.on;
    this.on = load;
    this.rope = newRope();
    this.w.rope.on = load ? { load, rope: this.rope } : null;
    if (load) {
      hear('hook');
      this.says((words.hooked as Record<string, string>)[load.id] ?? '', 4.5);
    } else if (was) hear('off');
  }
  /** Biscuit has an opinion, but not all the time. */
  private says(text: string, seconds = 3.4) {
    if (!text || this.trip.quiet || !this.w.passengers.biscuit.visible || this.p.talk.busy) return;
    this.sinceWords = 0;
    this.p.talk.call(['biscuit', text], seconds);
  }

  move(dt: number): Noise {
    const w = this.w;
    const h = this.hands;
    const { trip } = this;
    const talking = this.p.talk.busy;
    this.sinceWords += dt;
    if (trip.storm) {
      if (!talking) this.clock += dt;
      w.front = stormAt(this.clock);
    }
    const depth = w.front < NO_STORM ? inStorm(w.r.x, w.r.z, w.front) : 0;
    w.feels = w.r;
    let feet: Feet = { gas: 0, turn: 0, brake: true };
    if (!talking && !this.answer) {
      feet = trip.hands?.(h, w.r) ?? { gas: h.ahead, turn: -h.right, brake: h.is('Space') };
      if (this.pilot || this.t < (trip.runUp ?? 0)) {
        if (trip.pilot) feet = trip.pilot(w.r, this.on, this.rope);
        else if (this.fetch) {
          const does = this.fetch(w.r, this.loads, this.on, this.rope);
          feet = does.feet;
          if (does.hook && !this.on && this.near?.how === 'yes') this.hook(this.near.load);
        }
      }
    }
    const old = w.r;
    const was = this.rope;
    const done = haul(w.r, feet, this.loads, this.on, this.rope, w.land, dt, depth, w.time, { quick: trip.quick });
    w.r = done.r;
    done.loads.forEach((l, i) => Object.assign(this.loads[i], l));
    const r = w.r;
    if (trip.free) r.power = 1;
    if (this.on) {
      this.rope = done.rope;
      w.rope.on = { load: this.on, rope: this.rope };
      if (!done.on) {
        this.hook(null);
        this.says(words.slipped, 5);
      }
    }
    const went = Math.hypot(r.x - old.x, r.z - old.z) / dt;
    this.stuck = !talking && Math.abs(feet.gas) > 0 && went < (this.on ? 0.6 : 1.6) && !this.rope.winds ? this.stuck + dt : 0;
    w.steers = feet.turn;
    this.feel(old, was, dt);
    const fast = clamp(Math.abs(r.speed) / 25);
    this.dust(feet, fast, dt);
    if (r.ground) w.tracks.add(r.x, r.z, w.land, 0.55 + Math.min(0.45, Math.abs(r.slide) * 0.12));
    else w.tracks.lift();
    if (!this.answer && !talking) {
      if (trip.storm) {
        if (depth > 0.15) this.dusty += dt;
        this.deep = depth > 0.7 ? this.deep + dt : Math.max(0, this.deep - dt);
        if (this.deep > 13 || r.power <= 0) this.answer = 'rescued';
      }
      if (trip.to && Math.hypot(r.x - trip.to.x, r.z - trip.to.z) < trip.to.r) this.answer = 'there';
      if (trip.home && this.on && Math.hypot(this.on.x - trip.home.x, this.on.z - trip.home.z) < trip.home.r) this.answer = 'towed';
    }
    if (Math.max(Math.abs(r.x), Math.abs(r.z)) > LIMIT - 1 && !trip.quiet) this.p.talk.once('edge', ['biscuit', words.edge], 4.5);
    this.seek();
    trip.more?.(r, dt, depth);
    if (this.on) strain(clamp(this.rope.tight / 3), this.on.ground ? clamp(Math.hypot(this.on.vx, this.on.vz) / 9) : 0);
    const turns = this.rope.winds ? 0.35 : this.on ? clamp(Math.abs(r.speed) / 13) : fast;
    return { motor: 0.5 + 0.5 * Math.abs(talking ? 0 : feet.gas), turns, wind: 0.06 + fast * 0.14 + depth * 0.5 + (r.ground ? 0 : 0.1) };
  }

  /** What one hears and feels of it: bumps, jumps, jerks of the rope, and a load with a will of its own. */
  private feel(old: Rover, was: Rope, dt: number) {
    const w = this.w;
    const r = w.r;
    const c = this.cam;
    if (r.bump > 0.14) {
      w.shake = Math.max(w.shake, r.bump * 0.9);
      w.bounce(r.bump);
      hear('thump', r.bump * 1.6);
    }
    if (old.ground && !r.ground && openLand(r.x, r.z) > 0.5) for (const k of [-1, 1]) for (let i = 0; i < 5; i++) {
      w.dust.puff({ at: V(r.x - Math.sin(r.turn) * (1 + i) + Math.cos(r.turn) * k * 1.6, r.y, r.z - Math.cos(r.turn) * (1 + i) - Math.sin(r.turn) * k * 1.6), speed: V(Math.sin(r.turn) * r.speed * 0.3, 1.5 + Math.max(0, r.vy) * 0.3, Math.cos(r.turn) * r.speed * 0.3), spread: 1.4, size: 1.2, grows: 4, life: 1.4, a: 0.26, color: LIGHT, drag: 1.4 });
    }
    if (!old.ground && r.ground) {
      const s = r.air ?? 0;
      const hard = clamp(-old.vy / 11);
      c.dipV -= hard * 9;
      w.bounce(hard * 0.8);
      for (let i = 0; i < 6 + hard * 16; i++) {
        const a = Math.random() * 6.283;
        w.dust.puff({ at: V(r.x + Math.sin(a) * 2, r.y + 0.2, r.z + Math.cos(a) * 2), speed: V(Math.sin(a) * (3 + hard * 8) + Math.sin(r.turn) * r.speed * 0.75, 1 + hard * 3.2, Math.cos(a) * (3 + hard * 8) + Math.cos(r.turn) * r.speed * 0.75), spread: 1.2, size: 1.5, grows: 5, life: 1.6, a: 0.2 + hard * 0.16, color: LIGHT, drag: 1.5 });
      }
      this.longest = Math.max(this.longest, s);
      if (s > words.air) {
        this.air = { s, until: this.t + 2.6 };
        hear('jump', 0.7);
        if (this.sinceWords > 14 && !this.on) this.says(words.jump[Math.floor(s * 10) % words.jump.length].replace('{s}', s.toFixed(1)));
      }
    }
    c.dipV += (-c.dip * 70 - c.dipV * 11) * dt;
    c.dip = clamp(c.dip + c.dipV * dt, -1.3, 0.8);
    c.high += ((r.ground ? 0 : 1) - c.high) * Math.min(1, dt * (r.ground ? 3 : 1.6));
    this.sees = this.on ?? (this.near?.how === 'yes' ? this.near.load : this.sees);
    const wants = this.on ? 1 : this.near ? 0.8 : 0;
    c.tow += (wants - c.tow) * Math.min(1, dt * 1.5);
    const bends = Math.atan2(Math.sin(r.turn - c.was), Math.cos(r.turn - c.was)) / dt;
    c.was = r.turn;
    c.bend += (clamp((bends * r.speed) / 24, -1, 1) - c.bend) * Math.min(1, dt * 3.5);
    const on = this.on;
    if (!on) return;
    // The slack is gone: a jerk that one feels in the seat.
    if (this.rope.tight > 1.7 && was.tight < 0.4) {
      const jerk = clamp(this.rope.tight / 8);
      w.shake = Math.max(w.shake, jerk * 0.35);
      w.bounce(jerk * 0.5);
    }
    if (on.bump && on.bump > 0.1) {
      hear('thump', on.bump * 1.3);
      if (this.t - this.cried > 0.5) { complains(on.id, on.bump); this.cried = this.t; }
    }
    if (on.hit === 'rover' && on.bump) w.shake = Math.max(w.shake, on.bump * 0.8);
    if (this.rope.ahead && !was.ahead) {
      this.over++;
      if (this.sinceWords > 9) this.says(words.over[(this.over - 1) % words.over.length]);
    }
    if (this.rope.winds && !was.winds && this.sinceWords > 9) this.p.talk.once('winch', ['biscuit', words.winch], 4.5);
  }

  /** Wheels throw sand behind them, and a slide throws a whole curtain of it to the outside. */
  private dust(feet: Feet, fast: number, dt: number) {
    const { w } = this;
    const r = w.r;
    if (!r.ground) return;
    const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
    const slip = Math.abs(r.slide);
    const wild = openLand(r.x, r.z);
    const spin = this.rope.winds ? 0.7 : Math.max(0, Math.abs(feet.gas) - Math.abs(r.speed) / 7) * 0.5;
    let many = (fast * 1.15 + spin) * dt * 110;
    for (; many > Math.random(); many--) {
      const s = Math.random() < 0.5 ? -1 : 1;
      w.dust.puff({ at: V(r.x - sx * 2.3 + sz * s * 1.6, r.y + 0.3, r.z - sz * 2.3 - sx * s * 1.6), speed: V(-sx * (r.speed * 0.12 + spin * 5), 0.9 + fast * 1.5, -sz * (r.speed * 0.12 + spin * 5)), spread: 1.3, size: 1.4, grows: 4.6, life: 1.5 + fast * 0.9, a: 0.17 + wild * fast * 0.13, color: wild > 0.5 ? LIGHT : '#d08a60', drag: 1.2 });
    }
    if (slip < 1.1) return;
    const out = Math.sign(r.slide);
    const much = clamp((slip - 1.1) / 6);
    for (let k = (0.25 + much) * dt * 130; k > Math.random(); k--) {
      const at = (Math.random() - 0.6) * 4;
      const fling = 2 + much * 6;
      w.dust.puff({ at: V(r.x + sx * at - sz * out * 1.7, r.y + 0.25, r.z + sz * at + sx * out * 1.7), speed: V(-sz * out * fling + sx * r.speed * 0.25, 1.4 + much * 3.2, sx * out * fling + sz * r.speed * 0.25), spread: 1.1, size: 0.9, grows: 4.8, life: 1.6, a: 0.26 + much * 0.14, color: LIGHT, drag: 1.4, falls: 0.8 });
    }
  }

  /** What could be hooked from here, and where the rover last stood well. */
  private seek() {
    const { w } = this;
    const r = w.r;
    this.near = null;
    let close = Infinity;
    if (!this.on && !this.answer) for (const load of this.loads) {
      const how = reach(r, load);
      // The nearest one, but never one in front if another one can be hooked at once.
      const far = Math.hypot(load.x - r.x, load.z - r.z) + (how === 'yes' ? 0 : 100);
      if (how === 'no' || far > close) continue;
      close = far;
      this.near = { load, how };
    }
    if (!r.ground || Math.abs(r.speed) < 3 || r.bump > 0 || w.land.up(r.x, r.z)[1] < 0.93) return;
    const last = this.good[this.good.length - 1];
    if (last && Math.hypot(last.x - r.x, last.z - r.z) < 7) return;
    if (w.land.boulders.some(b => Math.hypot(b.x - r.x, b.z - r.z) < b.r + 4.5)) return;
    this.good.push({ x: r.x, z: r.z, turn: r.speed < 0 ? r.turn + Math.PI : r.turn });
    if (this.good.length > 40) this.good.shift();
  }

  shoot(shot: Shot, dt: number) {
    const { w, hands: h, trip, cam: c } = this;
    const r = w.r;
    if (!h.held) this.look *= Math.max(0, 1 - dt * 1.6);
    this.turn += Math.atan2(Math.sin(r.turn - this.turn), Math.cos(r.turn - this.turn)) * Math.min(1, dt * mix(3.2, 2.1, c.tow));
    const fast = clamp(Math.abs(r.speed) / 25);
    const back = h.is('KeyQ') ? Math.PI : 0;
    const a = this.turn + this.look + back;
    const run = trip.runUp ?? 0;
    shot.model = 0.25;
    shot.shadows = 70;
    if (this.t < run) {
      const [fx, fz] = [Math.sin(r.turn), Math.cos(r.turn)];
      shot.eye = w.ground(r.x + fx * 15 - fz * 5, r.z + fz * 15 + fx * 5, 2.6);
      shot.aim = V(r.x, r.y + 4.5, r.z);
      shot.wide = 62;
      shot.speed = this.t < 0.1 ? 1e3 : 7;
      return;
    }
    const [sa, ca] = [Math.sin(a), Math.cos(a)];
    // With something on the rope the camera looks at the middle between both, and stands behind them.
    const on = c.tow > 0.02 ? this.sees : null;
    const behind = on && !back && (this.on || this.near) ? clamp(-((on.x - r.x) * sa + (on.z - r.z) * ca), 0, 13) : 0;
    c.far += (behind - c.far) * Math.min(1, dt * 2.5);
    const half = on ? (c.far / 13) * 0.6 : 0;
    const mid = on ? V(mix(r.x, on.x, half), mix(r.y, on.y, half), mix(r.z, on.z, half)) : V(r.x, r.y, r.z);
    mid.lerp(V(r.x, r.y, r.z), 1 - c.tow);
    const far = mix(mix(10.5, 13.5, fast), 15.5 + c.far * 0.35, c.tow);
    const high = mix(5.1 - Math.abs(c.bend) * 1.5 * fast, back ? 9 : 8.2 + c.far * 0.12, c.tow) + c.high * 1.3 + c.dip;
    // In a bend it swings out a little, and looks into the bend.
    const out = c.bend * 1.9 * (1 - c.tow);
    shot.eye = V(mid.x - sa * far - ca * out, mid.y + high, mid.z - ca * far + sa * out);
    outOfTheIce(shot.eye, r);
    shot.eye.y = Math.max(shot.eye.y, w.land.at(shot.eye.x, shot.eye.z) + 2.2 + c.tow * 2);
    // No hill may stand between the camera and the rover: then it looks over the top.
    let over = 0;
    for (let k = 0.15; k < 0.9; k += 0.15) {
      const top = w.land.at(mix(shot.eye.x, r.x, k), mix(shot.eye.z, r.z, k)) + 0.8;
      over = Math.max(over, (top - mix(shot.eye.y, r.y + 1.6, k)) / (1 - k));
    }
    shot.eye.y += Math.min(12, over);
    const ahead = mix(8, back ? 9 : 3.5, c.tow);
    shot.aim = V(mid.x + sa * ahead + ca * out * 0.8, mid.y + mix(1.9, 1.1, c.tow) - c.high * 0.6 + c.dip * 0.4, mid.z + ca * ahead - sa * out * 0.8);
    shot.speed = back || (run && this.t < run + 0.2) ? 30 : 7;
    shot.wide = mix(52, 66, fast) + c.high * 4;
  }
  drag(dx: number) { this.look -= dx * 0.005; }

  press(code: string) {
    if (code === 'KeyR') this.backOnTheWay();
    if (code === 'KeyF') this.getOut();
    if (code === 'KeyE') this.use();
  }
  /** E: hooks what is near, or lets go. */
  use = () => {
    if (this.answer) return;
    if (this.on) this.hook(null);
    else if (this.near?.how === 'yes') this.hook(this.near.load);
  };
  getOut = () => { if (this.trip.free && Math.abs(this.w.r.speed) < 12) this.answer = 'out'; };
  /** Where "back on the way" is, for whoever has a way of their own. */
  protected back(): { x: number; z: number; turn: number } | null { return null; }
  /** Puts the rover back to where there is certainly room: the middle of the canyon, or the last place where it stood well. */
  backOnTheWay() {
    const w = this.w;
    const mine = this.back();
    let best = mine ?? { x: w.r.x, z: w.r.z, turn: w.r.turn };
    if (mine) this.good = [];
    else if (openLand(w.r.x, w.r.z) > 0) {
      // Whoever asks again gets further back.
      while (this.good.length > 1 && Math.hypot(this.good[this.good.length - 1].x - w.r.x, this.good[this.good.length - 1].z - w.r.z) < 9) this.good.pop();
      best = this.good[this.good.length - 1] ?? best;
    } else {
      let near = Infinity;
      for (let i = 0; i <= 200; i++) {
        const [x, z] = inCanyon(i / 200);
        const d = Math.hypot(x - w.r.x, z - w.r.z);
        if (d >= near) continue;
        near = d;
        const [nx, nz] = inCanyon(clamp(i / 200 + (this.trip.storm || this.on ? -0.02 : 0.02)));
        best = { x, z, turn: Math.atan2(nx - x, nz - z) };
      }
    }
    w.r = { ...newRover(best.x, best.z, best.turn, w.land), power: w.r.power, drove: w.r.drove };
    if (this.on) {
      // What hangs on the rope comes along.
      const far = this.on.r + 6;
      const [x, z] = [best.x - Math.sin(best.turn) * far, best.z - Math.cos(best.turn) * far];
      Object.assign(this.on, { x, z, y: w.land.at(x, z), vx: 0, vy: 0, vz: 0, turn: best.turn, ground: true });
      this.rope = newRope();
    }
    this.turn = this.cam.was = w.r.turn;
    this.stuck = 0;
    w.tracks.lift();
    sound('drive');
  }

  goal() { return this.trip.goal ?? null; }
  lamps() { return this.p.talk.busy || this.answer !== null ? [] : marksOf(this.w, (this.trip.things?.() ?? []).filter(t => !t.off), this.w.r); }
  card(): Card {
    const { trip, w, rope } = this;
    const r = w.r;
    const to = this.on && trip.home ? { ...trip.home, name: trip.home.name ?? 'the town' } : trip.to;
    return {
      kind: 'drive', speed: Math.abs(r.speed) * 3.6, power: trip.free ? null : r.power, far: to ? Math.hypot(r.x - to.x, r.z - to.z) : null, to: to?.name ?? '',
      stones: trip.stones?.here ?? 0, all: trip.stones?.all ?? 0, behind: trip.storm ? Math.max(0, w.gap(r.x, r.z)) : null, pilot: trip.pilot || this.fetch ? this.pilot : null, stuck: this.stuck > 2.5, free: !!trip.free,
      hook: this.near?.how ?? null,
      rope: this.on ? { tight: rope.tight, out: rope.out, ahead: rope.ahead, comes: !rope.ahead && rope.tight < 0.05 && this.on.vx * Math.sin(r.turn) + this.on.vz * Math.cos(r.turn) > r.speed + 1, winds: rope.winds, stuck: rope.stuck > 1.5 && !rope.winds, name: (words.names as Record<string, string>)[this.on.id] ?? this.on.id } : null,
      air: this.air && this.t < this.air.until ? this.air.s : null,
    };
  }
}
export const canyonPilot = (way: 1 | -1) => (r: Rover) => steer(r, way);
