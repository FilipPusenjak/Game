// The race on the Mirror: two cars, three rounds, and a slide that turns blue.
import type { Line } from '../flow';
import { ding } from '../music';
import type { Play } from '../play';
import { clamp, mix, smooth } from '../rules/noise';
import { ahead, fetched, HALF, laneAt, LENGTH, newAhead, newRacer, olga, race, ROUNDS, SHOWS, SPARKS, sparks, touch, type Hands, type Racer } from '../rules/race';
import type { KeptFlight } from '../save';
import { screech } from '../raceSound';
import { SLOT, STARTER, type RaceDay } from '../scene/raceDay';
import { beside } from '../scene/raceTrack';
import type { Card } from '../view';
import { V } from '../world';
import * as THREE from 'three';
import { Mode, type Noise, type Shot } from './mode';

export interface Raced { won: boolean; time: number; laps: number[]; best: number; /** how many seconds she came later than the player; below zero she was first */ lead: number; pushes: number; hits: number; trace: number[] }
export interface RaceWords { goals: Record<string, string>; during: Record<string, Line>; /** the words on the button of the autopilot */ auto: string | null }
/** One's own best race is written down ten times a second: where, how high, and where the nose pointed. */
const TRACE = 0.1;
const SIZE = 4;
const YELLOW = new THREE.Color('#ff9a14').multiplyScalar(1.5);
const BLUE = new THREE.Color('#0a72ff').multiplyScalar(1.9);
const SALT = '#fbf3ee';
/** The hours between the start and the finish. Every round is later than the one before, and the last one is blue. */
export const EVENING = { from: 16.2, to: 17.4 };
/** Nobody waits for ever: so long after her, the race is over. */
const PATIENCE = 45;
/** So far behind the line the rover comes to a stop. */
const STOPS = 17;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Racing extends Mode<Raced> {
  /** seconds since the start, below zero while the lamps count */
  clock: number;
  private state: 'up' | 'count' | 'race' | 'done';
  private laps: number[] = [];
  private lapAt = 0;
  private hers = 0;
  private time = 0;
  private trace: number[] = [];
  private pushes = 0;
  private said = new Set<string>();
  private sinceSaid = 99;
  private toast: { text: string; small: string; until: number; n: number } | null = null;
  private lit = -1;
  private pressed = -9;
  private gas = false;
  private look = 0;
  private cam = { way: 0, dip: 0, dipV: 0, high: 0, side: 0, over: 0 };
  private overAt = 0;
  private fastest = 20;
  /** seconds of driving before the race */
  private roams = 0;
  /** when it began to stand at the line, and whether one sees both cars from the front */
  private stood = 0;
  private front = false;
  private led = 0;
  /** how far the sun has come, in metres of the race */
  private sun = 0;
  private tried = { slide: 0, blue: 0, jumps: 0 };
  constructor(p: Play, private day: RaceDay, private told: RaceWords, private best: KeptFlight | null, private from: 'hairpin' | 'line') {
    super(p);
    this.state = from === 'line' ? 'count' : 'up';
    this.clock = -4.2;
  }
  begin() {
    const { day, w } = this;
    day.r = this.from === 'line' ? newRacer(SLOT.s, SLOT.mine, w.land) : newRacer(-78, 0, w.land, 9);
    day.a = newAhead(SLOT.s, SLOT.hers);
    day.track.light(0);
    w.rover.visible = true;
    w.tracks.lift();
    this.cam.way = day.r.way;
    day.show();
  }
  end() {
    this.p.hurry = 'no';
    this.day.flames.group.visible = false;
    this.day.ghost.rover.visible = false;
    screech(0, 0);
  }
  togglePilot() {
    super.togglePilot();
    this.hands.clear();
    // Whoever has seen enough of Olga may go to the end.
    this.p.hurry = this.pilot && this.state === 'race' ? 'may' : 'no';
  }

  get racer() { return this.day.r; }
  get round() { return this.laps.length; }

  private say(key: string, seconds?: number, gap = 5) {
    const line = this.told.during[key];
    if (!line || this.said.has(key) || this.p.talk.line || this.sinceSaid < gap) return;
    this.said.add(key);
    this.sinceSaid = 0;
    this.p.talk.call(line, seconds);
  }
  private shout(text: string, small = '', seconds = 2.2) { this.toast = { text, small, until: this.t + seconds, n: (this.toast?.n ?? 0) + 1 }; }

  move(real: number): Noise {
    const dt = real * this.pace;
    const { day, w, hands: h } = this;
    this.sinceSaid += real;
    w.feels = day.r;
    this.sun = Math.max(this.sun, Math.min(day.r.s, LENGTH * ROUNDS));
    w.hour(mix(EVENING.from, EVENING.to, this.sun / (LENGTH * ROUNDS)));
    const gas = h.ahead > 0;
    if (gas && !this.gas) this.pressed = this.clock;
    this.gas = gas;
    let feet: Hands = { gas: h.ahead, turn: -h.right, hold: h.is('Space') };
    if (this.state === 'up') feet = this.drivesUp(feet, dt);
    else if (this.state === 'count') { this.counts(dt); feet = { gas: 0, turn: 0, hold: true }; } else if (this.state === 'done') feet = olga(day.r); else if (this.pilot) feet = olga(day.r);
    const old = day.r;
    if (this.state === 'count' && this.clock < 0) this.lineUp(dt);
    else {
      if (this.state !== 'up') this.clock += dt;
      let r = race(old, feet, w.land, dt);
      if (this.state === 'done') r = this.stops(r, old, dt);
      else if (r.lost > 0.6 || r.wrong > 4 || r.stuck > 2.6) r = this.back(r);
      if (this.state !== 'up') {
        day.a = ahead(day.a, r, dt, this.clock);
        const x = touch(r, day.a);
        r = x.r;
        day.a = x.a;
        if (x.hit) this.crash(x.hit);
      }
      day.r = r;
      this.feel(old, dt);
    }
    day.show();
    day.move(dt);
    this.spray(dt);
    if (this.state === 'race' || this.state === 'done') this.counting();
    const d = angle(day.r.way - day.r.nose);
    w.steers = clamp(d / 0.42 + day.r.steer * 0.6, -1, 1);
    const r = day.r;
    const fast = clamp(Math.abs(r.speed) / 27);
    const slides = r.ground ? clamp(Math.abs(d) * 1.9 - 0.12) * fast : 0;
    screech(slides, r.drift ? clamp(r.charge / SPARKS[1]) : 0, r.push > 0 ? 1 : 0);
    const revs = this.state === 'count' && gas ? 0.75 : 0;
    return { motor: 0.45 + 0.5 * Math.max(Math.abs(feet.gas), revs), turns: Math.max(fast * (r.push > 0 ? 1 : 0.86), revs), wind: 0.05 + fast * 0.2 + (r.push > 0 ? 0.15 : 0) };
  }

  /** Over the line, and then sideways to a stop, always in the same place, so that everybody gets some salt. */
  private stops(r: Racer, old: Racer, dt: number): Racer {
    const p = laneAt(r.s);
    const left = LENGTH * ROUNDS + STOPS - r.s;
    if (left > STOPS) return r;
    const speed = this.fastest * Math.sqrt(Math.max(0, left / STOPS));
    return { ...r, way: p.turn - clamp((r.off - 1) * 0.05, -0.3, 0.3), nose: old.nose + angle(p.turn + 1.25 - old.nose) * Math.min(1, dt * 4.5), speed: speed < 1.2 ? 0 : speed, drift: 0, charge: 0, push: 0 };
  }
  /** The last metres to the line: one drives oneself, and from the arch on the rover finds its place alone. */
  private drivesUp(feet: Hands, dt: number): Hands {
    const { r } = this.day;
    this.say('start', 5, 0);
    if (this.pilot) feet = { ...olga(r, 1), gas: r.speed < 13 ? 1 : 0 };
    // Somebody took the long way round, or went for a walk on the salt.
    if (r.speed > 2) this.roams += dt;
    if (r.s > 12 || this.roams > 25) this.day.r = this.back({ ...r, s: -20, off: 0 });
    else if (r.s > -24 && Math.abs(r.off) < HALF + 3) { this.state = 'count'; this.clock = -5.4; this.stood = this.t; }
    return feet;
  }
  /** Softly into the place beside her. */
  private lineUp(dt: number) {
    const { day, w } = this;
    const r = day.r;
    const to = newRacer(SLOT.s, SLOT.mine, w.land);
    const [dx, dz] = [to.x - r.x, to.z - r.z];
    const far = Math.hypot(dx, dz);
    const speed = Math.min(Math.max(r.speed, 4), far * 2.6);
    const k = far > 0.02 ? Math.min(1, (speed * dt) / far) : 1;
    day.r = { ...r, x: r.x + dx * k, z: r.z + dz * k, y: to.y, way: to.way, nose: r.nose + angle(to.nose - r.nose) * Math.min(1, dt * 4), speed: far > 0.3 ? speed : 0, s: SLOT.s, off: SLOT.mine, drift: 0, charge: 0, push: 0, steer: 0 };
    w.tracks.lift();
  }
  private counts(dt: number) {
    const far = Math.hypot(this.day.r.x - laneAt(SLOT.s).x, this.day.r.z - laneAt(SLOT.s).z);
    // The lamps wait until both stand, and until nobody speaks any more.
    if (this.clock < -3 && (far > 5 || this.p.talk.line)) { this.clock = Math.max(this.clock, -3.6); if (this.t < 14) { this.clock = -3.6; return; } }
    this.clock += dt;
    const n = this.clock < -2.4 ? 0 : this.clock < -1.6 ? 1 : this.clock < -0.8 ? 2 : this.clock < 0 ? 3 : 4;
    if (n !== this.lit) {
      this.lit = n;
      this.day.track.light(n);
      if (n) ding(n > 3 ? 'raceGo' : 'raceCount');
      if (n) ding(n > 3 ? 'triumph' : 'tap', { loud: n > 3 ? 0.35 : 0.9 });
    }
    if (n < 4) return;
    this.state = 'race';
    this.clock = 0;
    if (this.pilot) this.p.hurry = 'may';
    this.day.flag.wave();
    const starter = this.w.person('percival');
    starter.do('cheer', 2);
    this.p.later(1.6, () => { const a = beside(STARTER.then.s, STARTER.then.off); starter.go(a.x, a.z, () => starter.face(this.day.a.x, this.day.a.z)); });
    for (const s of this.w.people.values()) if (s.model.visible && s.id !== 'percival') s.do('cheer', 2 + Math.random() * 2);
    // Exactly with the last lamp: a good start.
    if (this.pressed > -0.3) this.goodStart();
  }
  private goodStart() {
    this.day.r = { ...this.day.r, push: 1.5, level: 2, speed: 9 };
    this.shout('What a start');
    this.pushed(2);
  }
  /** R, or after a while by itself: back on the lane, a little further back, and rolling. */
  private back(r = this.day.r) {
    ding('drive');
    this.w.tracks.lift();
    const n = fetched(r, this.w.land);
    this.cam.way = n.way;
    this.p.cutTo();
    this.shout('Back on the lane', '', 1.4);
    return n;
  }

  /** Rounds, who is in front, and what somebody says about it. */
  private counting() {
    const { day, w } = this;
    const { r, a } = day;
    const gap = r.s - a.s;
    if (this.state === 'race') {
      while (this.trace.length / SIZE <= this.clock / TRACE) this.trace.push(...[r.x, r.y, r.z, r.nose + (r.spin ? r.spin * Math.PI * 2 : 0)].map(x => Math.round(x * 100) / 100));
      if (r.s >= LENGTH * (this.laps.length + 1)) {
        const lap = this.clock - this.lapAt;
        const quickest = this.laps.length > 0 && lap < Math.min(...this.laps);
        this.lapAt = this.clock;
        this.laps.push(lap);
        if (this.laps.length < ROUNDS) {
          this.shout(this.laps.length === ROUNDS - 1 ? 'Last round' : `Round ${this.laps.length + 1}`, `${lap.toFixed(1)} s${quickest ? ', your best' : ''}`);
          ding('raceRound');
          ding('ding', { loud: 0.7 });
        }
      }
      if (!this.hers && a.s >= LENGTH * ROUNDS) this.hers = this.clock;
      if (this.laps.length === ROUNDS) this.finish(this.clock);
      else if (this.hers && this.clock - this.hers > PATIENCE) this.finish(this.clock + ((LENGTH * ROUNDS - r.s) / 12));
      const side = Math.sign(gap);
      if (Math.abs(gap) > 2.5 && side !== this.led) {
        if (this.led && this.clock > 4) { ding(side > 0 ? 'racePass' : 'racePassed'); if (side > 0) ding('tap', { loud: 0.6 }); }
        this.led = side;
      }
      this.comments(gap);
    } else if (!this.hers && a.s >= LENGTH * ROUNDS) this.hers = this.clock;
    if (this.state === 'done') {
      // Slowly over the line, so that one sees who it was.
      const past = this.t - this.overAt;
      this.pace = mix(0.32, 0.8, smooth(0.9, 2, past));
      if (past > 3.6) {
        this.pace = 1;
        const lead = this.hers ? this.hers - this.time : Math.max(0.1, (LENGTH * ROUNDS - a.s) / Math.max(8, a.speed));
        this.answer = { won: lead > 0, time: this.time, laps: this.laps, best: Math.min(...this.laps, 999), lead, pushes: this.pushes, hits: a.hits, trace: this.trace };
      }
    }
    const b = this.best;
    const k = this.clock / TRACE;
    const i = Math.min(Math.floor(k), (b?.trace.length ?? 0) / SIZE - 2);
    if (b && i >= 0 && this.clock < b.time + 1) {
      const at = (j: number) => mix(b.trace[i * SIZE + j], b.trace[(i + 1) * SIZE + j], clamp(k - i));
      day.ghost.set(at(0), at(1), at(2), at(3), Math.hypot(at(0) - r.x, at(2) - r.z));
    } else day.ghost.rover.visible = false;
    w.people.forEach(s => { if (s.model.visible && !s.walking && s.pose === '' && (Math.hypot(s.x - r.x, s.z - r.z) < 34 || Math.hypot(s.x - a.x, s.z - a.z) < 26)) s.do(Math.random() < 0.6 ? 'cheer' : 'wave', 1.5 + Math.random()); });
  }
  private finish(time: number) {
    this.time = time;
    this.state = 'done';
    this.p.hurry = 'no';
    this.overAt = this.t;
    this.fastest = clamp(this.day.r.speed, 14, 30);
    while (this.laps.length < ROUNDS) this.laps.push(99);
    ding('triumph');
    ding('raceOver');
    this.toast = null;
    const at = this.day.r;
    const colours = ['#ff7a3a', '#ffe2a0', '#b57bff', '#5fe0d0'].map(c => new THREE.Color(c));
    for (let i = 0; i < 120; i++) this.day.sparks.throw(V(at.x + Math.sin(at.way) * 9 + (Math.random() - 0.5) * 9, at.y + 7 + Math.random() * 2, at.z + Math.cos(at.way) * 9 + (Math.random() - 0.5) * 16), V(0, 2, 0), 3.5, colours[i % 4], { size: 0.16, life: 2.6, falls: 2.2 });
  }
  /** Most of it was said eleven minutes ago, and it shows. */
  private comments(gap: number) {
    const { r, a } = this.day;
    const round = this.laps.length;
    if (!this.pilot && a.s > 40) this.say('mine');
    if (r.s > 95) this.say('salt');
    if (this.tried.blue < 1 && r.s > 300 && round < 1 && r.s > 430) this.say('slide');
    if (a.s > RAMPED) this.say('ramp');
    if (round === 1) {
      if (gap > 8) this.say('ahead');
      else if (gap < -14) this.say('behind');
      if (r.s > LENGTH * 1.3 && Math.abs(gap) < 12) this.say('alone');
    }
    if (round === ROUNDS - 1) this.say('last', undefined, 1);
    if (r.wrong > 0.7) this.say('spin', undefined, 1);
    if (a.s > LENGTH * ROUNDS - SHOWS - 12) this.say('shows', undefined, 1);
  }

  private crash(hard: number) {
    const { w, day } = this;
    const { r, a } = day;
    w.shake = Math.max(w.shake, 0.25 + hard * 0.5);
    w.bounce(hard);
    ding('crate', { loud: 0.4 + hard * 0.6 });
    ding('raceBump');
    const at = V((r.x + a.x) / 2, r.y + 1, (r.z + a.z) / 2);
    day.sparks.throw(at, V(Math.sin(r.way) * r.speed * 0.6, 3, Math.cos(r.way) * r.speed * 0.6), 5, YELLOW, { n: 22, size: 0.14, life: 0.5 });
    if (this.pilot) return;
    if (!this.said.has('bump')) this.say('bump', undefined, 0);
    else this.say('bump2', undefined, 4);
  }
  /** What a push sounds and looks like. */
  private pushed(level: number) {
    const { w, day } = this;
    const { r } = day;
    ding(level > 1 ? 'raceBlue' : 'raceYellow');
    ding('drive', { loud: 0.9 });
    w.bounce(-0.5);
    if (level > 1) this.pushes++;
    for (const k of [-1, 1]) day.sparks.throw(V(r.x - Math.sin(r.nose) * 2.5 + Math.cos(r.nose) * k * 1.4, r.y + 0.4, r.z - Math.cos(r.nose) * 2.5 - Math.sin(r.nose) * k * 1.4), V(Math.sin(r.way) * r.speed * 0.3, 2, Math.cos(r.way) * r.speed * 0.3), 5, level > 1 ? BLUE : YELLOW, { n: 16, size: 0.2, life: 0.45 });
  }
  private feel(old: RaceDay['r'], dt: number) {
    const { w, day } = this;
    const { r } = day;
    const c = this.cam;
    if (r.push > old.push) this.pushed(r.level);
    if (!old.drift && r.drift) { this.tried.slide++; w.bounce(0.3); }
    if (old.drift && !r.drift && old.charge >= SPARKS[1]) this.tried.blue++;
    if (r.drift && sparks(r.charge) > sparks(old.charge)) {
      const blue = sparks(r.charge) > 1;
      ding(blue ? 'raceSparkBlue' : 'raceSpark');
      ding('ding', { loud: blue ? 0.55 : 0.25 });
      const back = -Math.sin(r.nose) * 1.9;
      const backZ = -Math.cos(r.nose) * 1.9;
      day.sparks.throw(V(r.x + back, r.y + 0.3, r.z + backZ), V(Math.sin(r.way) * r.speed * 0.55, 2.5, Math.cos(r.way) * r.speed * 0.55), 4.5, blue ? BLUE : YELLOW, { n: 20, size: 0.17, life: 0.5 });
    }
    if (old.ground && !r.ground) { this.tried.jumps++; ding('raceJump'); w.tracks.lift(); }
    if (!old.ground && r.ground) {
      const hard = clamp(-old.vy / 9);
      c.dipV -= hard * 7;
      w.bounce(hard);
      w.shake = Math.max(w.shake, hard * 0.3);
      ding('crate', { loud: 0.3 + hard * 0.4 });
      if (old.spin >= 1) this.shout('All the way round', `${old.air.toFixed(1)} s in the air`);
      else if (!old.spin && old.air > 1.2) this.shout(`${old.air.toFixed(1)} s`, 'in the air', 1.5);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * 6.283;
        w.dust.puff({ at: V(r.x + Math.sin(a) * 2, r.y + 0.2, r.z + Math.cos(a) * 2), speed: V(Math.sin(a) * 6 + Math.sin(r.way) * r.speed * 0.6, 2 + hard * 2, Math.cos(a) * 6 + Math.cos(r.way) * r.speed * 0.6), spread: 1, size: 1.1, grows: 4, life: 1.1, a: 0.34, color: SALT, drag: 1.5 });
      }
    } else if (r.bump > 0.3) {
      w.shake = Math.max(w.shake, r.bump * 0.6);
      w.bounce(r.bump);
      ding('crate', { loud: r.bump });
    }
    // Crushed salt rattles under the wheels.
    if (r.ground && Math.abs(r.off) > HALF + 0.4 && r.speed > 6) { w.shake = Math.max(w.shake, 0.1); if (Math.random() < dt * 12) w.bounce(0.22); }
    const f = day.track.springs.pass(r.x, r.z, r.way, r.speed);
    if (f) { ding('raceFlag'); ding(f === 'flag' ? 'fewer' : 'crate', { loud: 0.5 }); w.bounce(f === 'flag' ? 0.2 : 0.5); if (f === 'board') w.shake = Math.max(w.shake, 0.2); }
    day.track.springs.pass(day.a.x, day.a.z, day.a.nose, day.a.speed);
    c.dipV += (-c.dip * 70 - c.dipV * 11) * dt;
    c.dip = clamp(c.dip + c.dipV * dt, -1.1, 0.7);
  }

  private spray(dt: number) {
    const { w, day } = this;
    const { r } = day;
    const [sx, sz] = [Math.sin(r.nose), Math.cos(r.nose)];
    const [gx, gz] = [Math.sin(r.way) * r.speed, Math.cos(r.way) * r.speed];
    const d = angle(r.way - r.nose);
    const turned = r.spin ? 1 : 0;
    day.flames.set({ x: r.x, y: r.y, z: r.z, turn: r.nose + turned * r.spin * 6.283 }, smooth(0, 0.5, r.push), r.level > 1, this.t);
    if (r.push > 0 && this.state !== 'count') {
      const c = r.level > 1 ? BLUE : YELLOW;
      const k = smooth(0, 0.35, r.push);
      for (const side of [-1, 1]) {
        // A glow where it burns, and a ribbon of light that stays behind for a moment.
        const at = V(r.x - sx * 2.9 + sz * side * 0.75, r.y + 1.15, r.z - sz * 2.9 - sx * side * 0.75);
        day.sparks.throw(at, V(gx, 0, gz), 0.1, c, { size: 1.5 * k, life: 0.05, falls: 0 });
        if (r.ground) day.sparks.throw(V(r.x - sx * 2.4 + sz * side * 1.55, r.y + 0.16, r.z - sz * 2.4 - sx * side * 1.55), V(0, 0, 0), 0.05, c, { size: 0.42 * k, life: 0.5, falls: 0 });
        if (Math.random() < dt * 40) day.sparks.throw(at, V(gx * 0.55, 1.5, gz * 0.55), 3, c, { size: 0.16, life: 0.4 });
      }
    }
    if (!r.ground || this.state === 'count') return;
    w.tracks.add(r.x, r.z, w.land, 0.3 + clamp(Math.abs(d) * 1.2) * 0.5);
    const fast = clamp(r.speed / 24);
    const rough = smooth(HALF, HALF + 2, Math.abs(r.off));
    const out = -Math.sign(angle(r.nose - r.way)) || 1;
    for (let n = (fast * 20 + rough * 70 + clamp(Math.abs(d) * 1.6 - 0.1) * 95) * dt; n > Math.random(); n--) {
      const k = Math.random() < 0.5 ? -1 : 1;
      const wide = clamp(Math.abs(d) * 1.6);
      w.dust.puff({ at: V(r.x - sx * 2 + sz * k * 1.6, r.y + 0.25, r.z - sz * 2 - sx * k * 1.6), speed: V(gx * 0.42 + sz * out * wide * 5, 1.2 + wide * 2, gz * 0.42 - sx * out * wide * 5), spread: 1.3, size: 0.55 + rough * 0.3, grows: 3.2, life: 0.85, a: 0.24 + rough * 0.2, color: SALT, drag: 1.6, falls: 1.5 });
    }
    // The last one, sideways: a whole wall of it.
    if (this.state === 'done' && Math.abs(d) > 0.25) for (let n = r.speed * 22 * dt; n > Math.random(); n--) {
      const k = (Math.random() - 0.5) * 5;
      const u = 0.5 + Math.random() * 0.6;
      w.dust.puff({ at: V(r.x + sx * k + (gx / r.speed) * 1.5, r.y + 0.3, r.z + sz * k + (gz / r.speed) * 1.5), speed: V(gx * u, 2.5 + Math.random() * 3.5, gz * u), spread: 1.6, size: 0.5, grows: 2.6, life: 1.1, a: 0.5, color: SALT, drag: 1.5, falls: 6 });
    }
    const level = sparks(r.charge);
    if (r.drift) for (const k of [-1, 1]) {
      const at = V(r.x - sx * 2.1 + sz * k * 1.65, r.y + 0.14, r.z - sz * 2.1 - sx * k * 1.65);
      for (let n = (level ? 75 : 16) * dt; n > Math.random(); n--) day.sparks.throw(at, V(gx * 0.5 - sx * 4, 2.6 + level, gz * 0.5 - sz * 4), 2.4, level > 1 ? BLUE : YELLOW, { size: level > 1 ? 0.17 : 0.11, life: 0.42 });
      // A little light where the wheel touches the ground.
      if (level) day.sparks.throw(at, V(gx, 0, gz), 0.2, level > 1 ? BLUE : YELLOW, { size: 0.75, life: 0.07, falls: 0 });
    }
  }

  shoot(shot: Shot, dt: number) {
    const { day, w, hands: h, cam: c } = this;
    const r = day.r;
    if (!h.held) this.look *= Math.max(0, 1 - dt * 1.8);
    c.way += angle(r.way - c.way) * Math.min(1, dt * (r.ground ? 5.2 : 2));
    c.high += ((r.ground ? 0 : 1) - c.high) * Math.min(1, dt * 2.5);
    c.side += (r.drift * clamp(Math.abs(angle(r.nose - r.way))) - c.side) * Math.min(1, dt * 3);
    const fast = clamp(r.speed / 24);
    const push = smooth(0, 0.6, r.push);
    shot.model = 0.12;
    shot.shadows = 62;
    shot.light = V(r.x, r.y, r.z);
    if (this.state === 'done') return this.photo(shot);
    if (this.state === 'count') {
      const p = laneAt(SLOT.s);
      const [sx, sz] = [Math.sin(p.turn), Math.cos(p.turn)];
      const at = (on: number, left: number, up: number) => V(p.x + sx * on + sz * left, r.y + up, p.z + sz * on - sx * left);
      if (this.clock < -2.55) {
        // Nose to nose: on one side somebody who wants to win, on the other side nobody at all.
        const k = smooth(0, 3.4, this.t - this.stood);
        shot.eye = at(10.5 - k * 1.2, 1.6 - k * 2.2, 1.25 + k * 0.25);
        shot.aim = at(0, 0.2, 1.55);
        shot.wide = 50;
        shot.model = 0.5;
        shot.speed = this.front ? 30 : 1e3;
        this.front = true;
        return;
      }
      // Behind them, towards the lamps.
      const k = smooth(-2.55, -0.2, this.clock);
      shot.eye = at(-mix(11.4, 9.4, k), mix(0.6, SLOT.mine * 0.75, k), mix(2.9, 3.5, k));
      shot.aim = at(9, mix(0.4, SLOT.mine, k), 2.8);
      shot.wide = 58;
      shot.speed = this.front ? 1e3 : 8;
      this.front = false;
      c.way = p.turn;
      return;
    }
    const back = h.is('KeyQ') ? Math.PI : 0;
    // In a slide one looks into the bend, and past the rover's side.
    const a = c.way + this.look + back + c.side * 0.1;
    const [sa, ca] = [Math.sin(a), Math.cos(a)];
    const far = mix(8.2, 9.6, fast) + push * 1.2;
    const high = mix(4.3, 4.45, fast) + c.high * 1.2 + c.dip;
    const out = -c.side * 1.5;
    shot.eye = V(r.x - sa * far + ca * out, r.y + high, r.z - ca * far - sa * out);
    // If her car comes between the eye and the rover, one looks over it.
    const back2 = (day.a.x - r.x) * -sa + (day.a.z - r.z) * -ca;
    const aside = Math.abs((day.a.x - r.x) * ca - (day.a.z - r.z) * sa);
    const hides = smooth(1.5, 4, back2) * smooth(far + 4, far + 0.5, back2) * smooth(4.6, 2.6, aside);
    c.over += (hides - c.over) * Math.min(1, dt * 4);
    shot.eye.y += c.over * 2.3;
    shot.eye.x += sa * c.over * 1.2;
    shot.eye.z += ca * c.over * 1.2;
    shot.eye.y = Math.max(shot.eye.y, w.land.at(shot.eye.x, shot.eye.z) + 1.6);
    shot.aim = V(r.x + sa * 9, r.y + 1.5 - c.high * 0.9 + c.dip * 0.4, r.z + ca * 9);
    shot.speed = back ? 30 : 11;
    shot.wide = mix(54, 68, fast) + push * 9;
    if (push > 0.5 && r.ground) w.shake = Math.max(w.shake, 0.06);
  }
  /** Who was first over the line, as seen by somebody who lies in the salt beside it. */
  private photo(shot: Shot) {
    const { r } = this.day;
    const past = this.t - this.overAt;
    const k = smooth(0, 3.4, past);
    // From the side where nobody stands, so that the people with their banner are behind the rover.
    const p = laneAt(mix(20, 26.5, k));
    const side = mix(HALF - 1, HALF - 0.6, k);
    shot.eye = V(p.x + Math.cos(p.turn) * side, r.y + 1.1 + k * 1.3, p.z - Math.sin(p.turn) * side);
    const q = laneAt(3);
    const on = smooth(0.2, 1.2, past);
    shot.aim = V(mix(q.x, r.x, 0.5 + on * 0.42), r.y + mix(2.3, 1.7, on), mix(q.z, r.z, 0.5 + on * 0.42));
    shot.wide = mix(64, 56, k);
    shot.speed = past < 0.06 ? 1e3 : 7;
    shot.model = 0.4;
  }
  drag(dx: number) { this.look -= dx * 0.005; }
  press(code: string) { if (code === 'KeyR' && this.state === 'race') this.day.r = this.back(); }

  goal() { return this.state === 'up' || (this.state === 'count' && this.clock < -3) ? this.told.goals.start : this.state === 'count' ? this.told.goals.race : null; }
  card(): Card {
    const { day, tried } = this;
    const { r, a } = day;
    const level = r.drift ? sparks(r.charge) : 0;
    let round = 0;
    for (let k = 6; k <= 30; k += 3) round += laneAt(r.s + k).bend * 3;
    const learns = this.state === 'race' && !this.pilot && tried.blue < 2;
    const tip = !this.pilot && !this.gas && Math.abs(r.speed) < 2 && (this.state === 'race' ? this.clock > 2.5 : this.state === 'up') ? 'gas' : !learns ? null : r.drift ? (level > 1 ? 'go' : 'hold') : r.ground && r.speed > 12 && Math.abs(round) > 0.5 && tried.slide < 6 ? (round > 0 ? 'left' : 'right') : !r.ground && tried.jumps > 1 && tried.jumps < 4 && !r.spin ? 'spin' : null;
    return {
      kind: 'race', state: this.state, round: Math.min(ROUNDS, this.laps.length + 1), rounds: ROUNDS, first: r.s >= a.s, gap: Math.abs(r.s - a.s), time: Math.max(0, this.state === 'done' ? this.time : this.clock), best: this.best?.time ?? null,
      me: [r.x, r.z], her: [a.x, a.z], ghost: day.ghost.rover.visible ? [day.ghost.rover.position.x, day.ghost.rover.position.z] : null, tip, level, charge: r.drift ? clamp(r.charge / SPARKS[1]) : 0, push: r.push > 0, wrong: r.wrong > 0.7, off: r.lost > 0.1, pilot: this.pilot, helper: this.told.auto,
      toast: this.toast && this.t < this.toast.until ? { text: this.toast.text, small: this.toast.small, n: this.toast.n } : null, learnt: tried.blue > 1,
    };
  }
}
/** Her words about the ramp come when she is long past it. */
const RAMPED = LENGTH + 330;
