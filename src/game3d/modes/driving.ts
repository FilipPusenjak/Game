// Sitting in the rover.
import { play as sound } from '../../ui/sound/player';
import { drive, inStorm, newRover, steer, stormAt, type Feet, type Rover } from '../rules/drive';
import { inCanyon } from '../rules/land';
import { clamp, mix } from '../rules/noise';
import type { Play } from '../play';
import type { Card } from '../view';
import { NO_STORM, V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

export interface Trip {
  goal?: string;
  /** it is over when the rover comes this close */
  to?: { x: number; z: number; r: number; name: string };
  /** what the autopilot does, if there is one */
  pilot?: (r: Rover) => Feet;
  /** the storm is behind, and had a start of so many seconds */
  storm?: { late: number };
  /** how much of its usual speed the rover has */
  quick?: number;
  /** the battery never gets empty */
  free?: boolean;
  /** something to pick up on the way */
  stones?: { here: number; all: number };
  /** the rover starts by itself, and the camera looks at it from the front */
  runUp?: number;
  /** called in every moment, with how deep it is in the storm */
  more?: (r: Rover, dt: number, depth: number) => void;
}
export type Arrived = 'there' | 'rescued' | 'out';

export class Driving extends Mode<Arrived> {
  /** seconds since the storm began to run */
  clock: number;
  /** seconds inside the storm */
  dusty = 0;
  private deep = 0;
  private stuck = 0;
  private turn = 0;
  private look = 0;
  constructor(p: Play, public trip: Trip) {
    super(p);
    this.clock = trip.storm?.late ?? 0;
  }
  begin() {
    this.w.rover.visible = true;
    this.turn = this.w.r.turn;
    this.w.tracks.lift();
  }

  move(dt: number): Noise {
    const w = this.w;
    const h = this.hands;
    const { trip } = this;
    const talking = this.p.talk.busy;
    if (trip.storm) {
      if (!talking) this.clock += dt;
      w.front = stormAt(this.clock);
    }
    const depth = w.front < NO_STORM ? inStorm(w.r.x, w.r.z, w.front) : 0;
    w.feels = w.r;
    const n = Math.max(1, Math.ceil(dt / 0.0167));
    let bump = 0;
    let feet: Feet = { gas: 0, turn: 0, brake: true };
    for (let i = 0; i < n; i++) {
      if (!talking && !this.answer) {
        feet = { gas: h.ahead, turn: -h.right, brake: h.is('Space') };
        if (trip.pilot && (this.pilot || this.t < (trip.runUp ?? 0))) feet = trip.pilot(w.r);
      }
      w.r = drive(w.r, feet, w.land, dt / n, depth, w.time, { quick: trip.quick });
      if (trip.free) w.r.power = 1;
      bump = Math.max(bump, w.r.bump);
      this.stuck = !talking && Math.abs(feet.gas) > 0 && Math.abs(w.r.speed) < 1 ? this.stuck + dt / n : 0;
    }
    w.steers = feet.turn;
    const r = w.r;
    if (bump > 0.18) {
      w.shake = Math.max(w.shake, bump * 0.9);
      w.bounce(bump);
      sound('crate', { loud: Math.min(1, bump * 1.6) });
    }
    const fast = clamp(Math.abs(r.speed) / 25);
    if (r.ground && Math.random() < (fast + Math.abs(r.slide) * 0.12) * dt * 95) {
      const s = Math.random() < 0.5 ? -1 : 1;
      const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
      w.dust.puff({ at: V(r.x - sx * 2.3 + sz * s * 1.6, r.y + 0.3, r.z - sz * 2.3 - sx * s * 1.6), speed: V(-sx * r.speed * 0.15, 1.1 + fast, -sz * r.speed * 0.15), spread: 1.3, size: 1.6, grows: 4.6, life: 1.7, a: 0.2, color: '#d08a60', drag: 1.2 });
    }
    if (r.ground) w.tracks.add(r.x, r.z, w.land, 0.55 + Math.min(0.45, Math.abs(r.slide) * 0.12));
    else w.tracks.lift();
    if (!this.answer && !talking) {
      if (trip.storm) {
        if (depth > 0.15) this.dusty += dt;
        this.deep = depth > 0.7 ? this.deep + dt : Math.max(0, this.deep - dt);
        if (this.deep > 13 || r.power <= 0) this.answer = 'rescued';
      }
      if (trip.to && Math.hypot(r.x - trip.to.x, r.z - trip.to.z) < trip.to.r) this.answer = 'there';
    }
    trip.more?.(r, dt, depth);
    return { motor: 0.5 + 0.5 * Math.abs(talking ? 0 : feet.gas), turns: fast, wind: 0.06 + fast * 0.14 + depth * 0.5 };
  }

  shoot(shot: Shot, dt: number) {
    const { w, hands: h, trip } = this;
    const r = w.r;
    if (!h.held) this.look *= Math.max(0, 1 - dt * 1.6);
    this.turn += Math.atan2(Math.sin(r.turn - this.turn), Math.cos(r.turn - this.turn)) * Math.min(1, dt * 3.2);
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
    const far = mix(10.5, 13.5, fast);
    shot.eye = V(r.x - Math.sin(a) * far, r.y + 5.1, r.z - Math.cos(a) * far);
    shot.eye.y = Math.max(shot.eye.y, w.land.at(shot.eye.x, shot.eye.z) + 2.2);
    shot.aim = V(r.x + Math.sin(a) * 8, r.y + 1.9, r.z + Math.cos(a) * 8);
    shot.speed = back || (run && this.t < run + 0.2) ? 30 : 7;
    shot.wide = mix(52, 66, fast);
  }
  drag(dx: number) { this.look -= dx * 0.005; }

  press(code: string) {
    if (code === 'KeyR') this.backOnTheWay();
    if (code === 'KeyF') this.getOut();
  }
  getOut = () => { if (this.trip.free && Math.abs(this.w.r.speed) < 12) this.answer = 'out'; };
  /** Puts the rover back to where there is certainly room. */
  backOnTheWay() {
    const w = this.w;
    let best = { x: w.r.x, z: w.r.z, turn: w.r.turn };
    let near = Infinity;
    for (let i = 0; i <= 200; i++) {
      const [x, z] = inCanyon(i / 200);
      const d = Math.hypot(x - w.r.x, z - w.r.z);
      if (d >= near) continue;
      near = d;
      const [nx, nz] = inCanyon(clamp(i / 200 + (this.trip.storm ? -0.02 : 0.02)));
      best = { x, z, turn: Math.atan2(nx - x, nz - z) };
    }
    w.r = { ...newRover(best.x, best.z, best.turn, w.land), power: w.r.power, drove: w.r.drove };
    this.turn = w.r.turn;
    this.stuck = 0;
    w.tracks.lift();
    sound('drive');
  }

  goal() { return this.trip.goal ?? null; }
  card(): Card {
    const { trip, w } = this;
    const r = w.r;
    return {
      kind: 'drive', speed: Math.abs(r.speed) * 3.6, power: trip.free ? null : r.power, far: trip.to ? Math.hypot(r.x - trip.to.x, r.z - trip.to.z) : null, to: trip.to?.name ?? '',
      stones: trip.stones?.here ?? 0, all: trip.stones?.all ?? 0, behind: trip.storm ? Math.max(0, w.gap(r.x, r.z)) : null, pilot: trip.pilot ? this.pilot : null, stuck: this.stuck > 2.5, free: !!trip.free,
    };
  }
}
export const canyonPilot = (way: 1 | -1) => (r: Rover) => steer(r, way);
