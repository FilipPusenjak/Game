// On foot in the cave. The air carries one while the cave breathes out, and where one climbs, the camera stands on the other side of the room.
import type * as THREE from 'three';
import { breathSound, chime, drip, splash } from '../caveSound';
import type { Play } from '../play';
import { blows, breathe, calm, COLUMNS, draws, LAKE, LEDGES, makeCave, newBreath, nextStep, ROUND, type Breath, type Cave } from '../rules/cave';
import { clamp, mix, smooth } from '../rules/noise';
import { newWalker, type Air } from '../rules/walk';
import { CRACK } from '../scene/canyonEnd';
import { CaveView, type CaveNow } from '../scene/cave';
import type { Stage } from '../scene/stage';
import { V } from '../world';
import type { Noise, Shot } from './mode';
import { Walking, type Stroll } from './walking';

/** The cave for as long as somebody is in it: its shape, its picture, its breath and its sounds. */
export class Down {
  cave: Cave;
  view: CaveView;
  b: Breath;
  /** what blows at the pilot's feet now */
  air: Air = {};
  /** false: it is silent */
  breathes: boolean;
  /** the breath for the ears: above 0 it goes out, below 0 in */
  sound = 0;
  /** how much of the breath one feels and sees, for its first weak one */
  strong = 1;
  /** the picture is finished */
  ready = false;
  /** where the light goes to, and how fast */
  to: Partial<CaveNow> = {};
  speed = 1.2;
  /** called when it begins to breathe out */
  onBreath: (() => void) | null = null;
  /** called when somebody jumps into the lake from high up */
  onSplash: (() => void) | null = null;
  private stepped = false;
  private was = { blows: false, water: 0, step: 0 };
  private nextDrip = 1;
  private stop: (() => void) | null = null;
  private dims: ((s: Stage) => void) | null = null;

  constructor(private p: Play, fallen = false) {
    const w = p.world;
    this.cave = makeCave(CRACK.x, CRACK.z, w.land.at(CRACK.x, CRACK.z), fallen);
    this.view = new CaveView(w, this.cave);
    this.breathes = !fallen;
    this.b = newBreath(6);
    w.tidy.add(this.remove);
  }
  get world() { return this.p.world; }
  /** A place in the world, from one on the plan. */
  at(u: number, v: number) { return { x: this.cave.x + u, z: this.cave.z + v }; }
  /** The same with its height over the shore. */
  spot(u: number, v: number, y: number) { return V(this.cave.x + u, this.cave.y + y, this.cave.z + v); }
  get me() { const { me } = this.p.world; return { u: me.x - this.cave.x, v: me.z - this.cave.z, h: me.y - this.cave.y }; }

  enter() {
    const w = this.p.world;
    this.view.show(true);
    this.dims = w.dims;
    w.dims = s => this.view.lightPeople(s);
    w.floor = this.cave;
    this.stop = w.also((dt, time) => this.move(dt, time));
  }
  leave() {
    if (!this.stop) return;
    const w = this.p.world;
    this.stop();
    this.stop = null;
    w.dims = this.dims;
    w.floor = w.openLand;
    this.view.show(false);
  }
  remove = () => {
    this.leave();
    this.view.remove();
    this.p.world.pilot.lamp = 0;
    this.p.world.tidy.delete(this.remove);
  };

  /** The cave breathes for one moment. The mode calls it before the feet move, and while nobody walks it goes on by itself. */
  breathe(dt: number) {
    this.stepped = true;
    if (!this.breathes) { this.air = {}; return; }
    this.air = breathe(this.b, this.p.world.me, this.cave, dt);
  }

  /** From the balcony into the warm water: the whole hall answers. */
  private plunge() {
    const w = this.p.world;
    const { me } = w;
    const y = this.cave.y + LAKE.y + 0.1;
    splash(1);
    for (const r of [0, 1.2, 2.4]) this.view.splash(me.x + r * 0.4, me.z - r * 0.3, 2.4 - r * 0.5);
    // A crown of water, and in the middle of it a column
    for (let i = 0; i < 90; i++) {
      const a = i * 2.4;
      const out = i % 3 ? 3.4 + (i % 7) * 0.35 : 0.5;
      w.dust.puff({ at: V(me.x + Math.sin(a) * 0.5, y, me.z + Math.cos(a) * 0.5), speed: V(Math.sin(a) * out, (i % 3 ? 5.5 : 10.5) + (i % 5) * 0.7, Math.cos(a) * out), n: 1, spread: 0.7, size: 0.16 + (i % 4) * 0.07, grows: 0.05, life: 1.9, falls: 9, a: 0.9, color: i % 2 ? '#d8fff8' : '#7df0dc', drag: 0.05 });
    }
    w.dust.puff({ at: V(me.x, y, me.z), speed: V(0, 2.2, 0), n: 16, spread: 3.2, size: 1, grows: 2.2, life: 1.3, a: 0.3, color: '#9ff5e6', drag: 1 });
    this.view.ringOut(me.x, me.z);
    [5, 3.6, 2.4, 1.4, 0.6].forEach((long, i) => chime(long, 1.3, 0.05 + i * 0.17));
    this.view.now.lake = 1.9;
    this.to.lake = 1;
    w.shake = Math.max(w.shake, 0.25);
    w.me.stumble = 0;
    this.onSplash?.();
  }
  private move(dt: number, time: number) {
    const w = this.p.world;
    const { view, cave, b } = this;
    const { now } = view;
    if (!this.stepped) this.breathe(dt);
    this.stepped = false;
    const k = 1 - Math.exp(-this.speed * dt);
    for (const [name, to] of Object.entries(this.to) as [Exclude<keyof CaveNow, 'dayColor'>, number][]) now[name] += (to - now[name]) * k;
    const out = this.breathes ? blows(b) * this.strong : 0;
    const draw = this.breathes ? draws(b) * this.strong : 0;
    this.sound = out > 0 ? out : -draw * 0.7;
    now.blows += (Math.max(out, b.last ? 1 : 0) - now.blows) * (1 - Math.exp(-7 * dt));
    now.hot += (Math.max(out, draw * 0.35) - now.hot) * (1 - Math.exp(-(out ? 7 : 1.6) * dt));
    if (this.breathes) view.marks(nextStep(b, w.me.y - cave.y), 0.55 + 0.45 * smooth(0, 0.5, now.hot), dt);
    breathSound(Math.max(out, b.last && !b.out ? 1 : 0), draw);
    const { me } = w;
    const [u, v] = [me.x - cave.x, me.z - cave.z];
    if (out > 0.2 && !this.was.blows) {
      w.shake = Math.max(w.shake, 0.1);
      view.splash(cave.x + LAKE.u + Math.sin(time) * 3, cave.z + LAKE.v + Math.cos(time * 1.7) * 3, 1);
      this.onBreath?.();
    }
    this.was.blows = out > 0.2;
    // Warm air takes sand along, and it is drawn back before the next breath.
    if (Math.random() < out * dt * 34) {
      const a = Math.random() * 6.3;
      const r = 1.5 + Math.random() * 6;
      const [x, z] = [me.x + Math.sin(a) * r, me.z + Math.cos(a) * r];
      const y = cave.y + Math.min(cave.top(x - cave.x, z - cave.z), me.y - cave.y + 1);
      w.dust.puff({ at: V(x, y + 0.2, z), speed: V(0, 5 + Math.random() * 4, 0), spread: 0.8, size: 0.35, grows: 0.9, life: 1.5, a: 0.13, color: u > -40 && now.lake > 0.3 ? '#3f6f8a' : '#8a5a40', drag: 0.5 });
    }
    if (Math.random() < draw * dt * 26) {
      const a = Math.random() * 6.3;
      w.dust.puff({ at: V(me.x + Math.sin(a) * 5, me.y + 1.5 + Math.random() * 3, me.z + Math.cos(a) * 5), speed: V(0, -3.4, 0), spread: 0.5, size: 0.25, grows: 0.2, life: 0.8, a: 0.14, color: '#8a5a40', drag: 0.2 });
    }
    // Crystals ring when one comes by, but not before they have their light.
    if (now.wave > 20) view.touch(me.x, me.y + 1.2, me.z, 2.3).slice(0, 2).forEach((long, i) => chime(long, 0.8, i * 0.09));
    // Feet in the lake
    const wet = Math.hypot((u - LAKE.u) / LAKE.ru, (v - LAKE.v) / LAKE.rv) < 1.02 && me.y < cave.y + LAKE.y + 0.15;
    if (wet) {
      if (me.hit > 5) this.plunge();
      else if (me.hit > 1.5) { view.splash(me.x, me.z, 1.6); splash(clamp(me.hit / 9)); w.dust.puff({ at: V(me.x, cave.y + LAKE.y + 0.1, me.z), speed: V(0, 2 + me.hit * 0.5, 0), n: 14, spread: 2.4, size: 0.16, grows: 0, life: 0.9, falls: 6, a: 0.8, color: '#9ff5e6', drag: 0.1 }); }
      this.was.water += Math.hypot(me.vx, me.vz) * dt;
      if (this.was.water > 1.5) { this.was.water = 0; view.splash(me.x, me.z, 0.8); splash(0.05); }
    }
    if ((this.nextDrip -= dt) < 0) {
      this.nextDrip = 1.6 + Math.random() * 4;
      if (u > -60) { drip(u > -36 ? 1 : 0.4); view.splash(cave.x + LAKE.u + (Math.random() - 0.5) * LAKE.ru * 1.3, cave.z + LAKE.v + (Math.random() - 0.5) * LAKE.rv * 1.3, 0.45 * Math.min(1, now.ripple * 2)); }
    }
  }
}

/** Where the camera stands while one climbs: on the other side of the room, and it sees the next step too. */
interface Stand { x: number; z: number; /** how far it is from the middle */ back: number; /** where it looks, as an angle */ way: number; /** how high it is over the pilot, and how high it looks */ up: number; aim: number; wide: number }
const angle = (c: { u: number; v: number }, mid = { u: 0, v: 0 }) => Math.atan2(c.u - mid.u, c.v - mid.v);
const turnBy = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

export class Caving extends Walking {
  private cam = { on: 0, x: 0, z: 0, back: 0, way: 0, y: 0, up: 5, aim: 3, wide: 60 };
  private looks = 0;
  private sinks = 0;
  private eased = 0;
  /** A place for the camera that the story asks for, and how much it is there already. */
  watches: (() => { eye: THREE.Vector3; aim: THREE.Vector3; wide: number } | null) | null = null;
  private watched = { k: 0, eye: V(0, 0, 0), aim: V(0, 0, 0), wide: 50 };

  constructor(p: Play, public down: Down, trip: Stroll) {
    super(p, { ...trip, floor: down.cave, air: () => down.air, noBuild: true, talk: trip.talk ?? false });
    this.far = 10.4;
  }
  begin() {
    const { w, trip, down } = this;
    const { from } = trip;
    if (from) {
      // On top of whatever stands there, such as the balcony, and not under it.
      w.me = { ...newWalker(from.x, from.z, from.turn, down.cave), x: from.x, z: from.z, y: down.cave.y + down.cave.top(from.x - down.cave.x, from.z - down.cave.z) };
      w.pilot.jumpCut();
      trip.from = undefined;
    }
    super.begin();
    if (from && !from.glide) { this.yaw = from.turn; this.p.cutTo(); }
    this.cam.y = w.me.y;
  }

  move(dt: number): Noise {
    this.down.breathe(dt);
    super.move(dt);
    const h = this.hands;
    const steers = Boolean(h.ahead || h.right) || this.pilot;
    if (this.down.breathes) calm(this.w.me, steers, this.down.b, dt);
    return { wind: 0.03 + clamp(Math.abs(this.w.me.vy) / 16) * 0.2, breath: this.down.sound };
  }
  drag(dx: number, dy: number) { super.drag(dx, dy); this.looks = clamp(this.looks - dx * 0.0052, -1.6, 1.6); this.eased = 0; }

  private stand(): Stand | null {
    const { cave, b, me } = this.down;
    if (b.part === 'chimney') {
      const c = COLUMNS[Math.max(0, b.best - 1)];
      // On the last step one looks down, to where the breath will come from.
      if (b.best === COLUMNS.length && (b.last ? b.t < 0.45 : me.h > c.high - 1)) return { x: cave.x, z: cave.z, back: 3.8, way: c.a, up: 6.4, aim: -3.8, wide: 76 };
      return { x: cave.x, z: cave.z, back: 4.4, way: b.best ? c.a + 0.5 : c.a + 0.12, up: 3.3, aim: 4.3, wide: 68 };
    }
    if (b.part === 'round' && (me.h < 11 || b.best)) {
      const next = [LEDGES.a, LEDGES.b, LEDGES.c][Math.min(2, b.best)];
      // After the last step it looks into the passage.
      return { x: cave.x + ROUND.u, z: cave.z + ROUND.v, back: 7.6, way: angle(next, ROUND) - (b.best ? 0.3 : -0.15) * (b.best > 2 ? 0 : 1), up: 5.2, aim: 2.9, wide: 60 };
    }
    // Before the two steps it is so high that one sees what is on top of the next one.
    if (b.part === 'steps' || b.part === 'round') return { x: cave.x + me.u, z: cave.z - 40 + (me.v + 40) * 0.6, back: 7.4, way: Math.PI / 2, up: 6.2, aim: 2.2, wide: 58 };
    return null;
  }

  /** How far one can see from over the pilot's head in this direction before there is rock. */
  private free(way: number, up: number, far: number): number {
    const { cave, me } = this.down;
    for (let d = 1; d <= far; d += 0.8) if (cave.rock(me.u - Math.sin(way) * d, me.v - Math.cos(way) * d, me.h + 1.9 + up * d) < 0.45) return d - 0.8;
    return far;
  }
  /** Where the camera has no room, it slides along the wall to the nearest side where it has. */
  private squeezed(shot: Shot, dt: number) {
    const { me } = this.w;
    if (this.hands.dragging || Math.hypot(shot.eye.x - me.x, shot.eye.y - me.y - 1.9, shot.eye.z - me.z) > 5) return;
    for (const off of [0.45, 0.9, 1.35, 1.8, 2.3, 3]) for (const side of [this.slides, -this.slides]) {
      if (this.free(this.yaw + off * side, 0.36, 7.4) < 7) continue;
      this.slides = side;
      this.yaw += side * Math.min(off, dt * 2.8);
      return;
    }
  }
  private slides = 1;

  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    const { w, cam } = this;
    const { me } = w;
    this.squeezed(shot, dt);
    shot.wide = Math.max(shot.wide, 54);
    shot.model = 0.25;
    const s = this.stand();
    const ease = (k: number) => 1 - Math.exp(-k * dt);
    if (s) {
      if (cam.on < 0.01) Object.assign(cam, s, { way: this.yaw, y: me.y });
      cam.x += (s.x - cam.x) * ease(3);
      cam.z += (s.z - cam.z) * ease(3);
      for (const k of ['back', 'up', 'aim', 'wide'] as const) cam[k] += (s[k] - cam[k]) * ease(3);
      cam.way = turnBy(cam.way, s.way, ease(1.9));
    }
    cam.y += (me.y - cam.y) * ease(me.vy > 6 ? 6 : me.vy < -6 ? 9 : 3.4);
    cam.on += ((s ? 1 : 0) - cam.on) * ease(s ? 2.2 : 1.5);
    this.eased = this.hands.dragging ? 0 : this.eased + dt;
    this.looks *= Math.exp(-dt * smooth(0.8, 2, this.eased) * 1.5);
    const seen = this.watches?.() ?? null;
    const o = this.watched;
    if (seen) {
      const e = o.k < 0.02 ? 1 : ease(2.4);
      o.eye.lerp(seen.eye, e);
      o.aim.lerp(seen.aim, e);
      o.wide = seen.wide;
    }
    o.k += ((seen ? 1 : 0) - o.k) * ease(seen ? 2.6 : 1.8);
    if (o.k > 0.01) {
      const q = smooth(0, 0.97, o.k);
      shot.eye.lerp(o.eye, q);
      shot.aim.lerp(o.aim, q);
      shot.wide = mix(shot.wide, o.wide, q);
      if (seen) this.yaw = turnBy(this.yaw, Math.atan2(shot.aim.x - shot.eye.x, shot.aim.z - shot.eye.z), q);
      return;
    }
    // Over the lake it looks after whoever falls.
    const below = me.ground || me.vy > -2 || this.down.b.part !== 'hall' ? 0 : Math.max(0, shot.aim.y - me.y - 0.4);
    this.sinks += (below - this.sinks) * ease(below > this.sinks ? 5 : 1.6);
    shot.aim.y -= this.sinks;
    shot.eye.y -= this.sinks * 0.35;
    const k = smooth(0.02, 0.98, cam.on);
    if (k <= 0) return;
    const way = cam.way + this.looks;
    const [sin, cos] = [Math.sin(way), Math.cos(way)];
    const last = this.down.b.last ? smooth(0.4, 0.8, this.down.b.t) : 0;
    const eye = V(cam.x - sin * cam.back, cam.y + mix(cam.up, -4.4, last), cam.z - cos * cam.back);
    // Where the wall is too near, it comes closer.
    const { cave } = this.down;
    for (let i = 0; i < 9 && !last && cave.rock(eye.x - cave.x, eye.z - cave.z, eye.y - cave.y) < 0.6; i++) eye.lerp(V(me.x, me.y + 2.6, me.z), 0.12);
    const roof = w.floor.roof?.(eye.x, eye.z) ?? 999;
    eye.y = Math.min(eye.y, roof - 0.8);
    // Somewhere between the pilot and the next step
    const aim = V(mix(cam.x + sin * 7.6, me.x, 0.42), cam.y + mix(cam.aim, 7, last), mix(cam.z + cos * 7.6, me.z, 0.42));
    shot.eye.lerp(eye, k);
    shot.aim.lerp(aim, k);
    shot.wide = mix(shot.wide, mix(cam.wide, 74, last), k);
    this.yaw = turnBy(this.yaw, Math.atan2(shot.aim.x - shot.eye.x, shot.aim.z - shot.eye.z), k);
  }
}

