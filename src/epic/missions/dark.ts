// The dark: a storm takes the sun away for weeks. Fetch the batteries, get home, choose what keeps its power, and go out into it twice.
import * as THREE from 'three';
import { LIGHTS, U, type Light } from '../air';
import { Chase } from '../chase';
import crew from '../data/crew.json';
import type { Lamp } from '../engine';
import { text, type Game, type Mission } from '../game';
import { Doing, sideOf } from '../doing';
import { clock } from '../hud';
import { clamp, mix, smooth } from '../noise';
import { act, castOf, freeOf, held, helper, inside, newDark, offer, online, REST, ROPE, SIGHT, solidsOf, spotsOf, stop, stowed, SWEEP, TIMES, WIND, type Cast, type Dark as D, type Event, type Moves, type Part, type Place } from '../rules/dark';
import { Around } from '../rules/field';
import { newFoot } from '../rules/foot';
import type { Land } from '../rules/land';
import { camp, freeOf as free1, LEVEL } from '../rules/place';
import { ahead, DAYS, free, gives, PUSH, SWITCHES, takes, used, type Id } from '../rules/power';
import type { Scene } from '../script';
import { Person } from '../suit';
import { Haven, type View } from './haven';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const nameOf = (id?: string) => (id === 'park' ? 'Yuna Park' : crew.resolute.find(p => p.id === id)?.name ?? '');
const first = (id?: string) => nameOf(id).split(' ')[0];
/** The morning when it comes: the sun stands low behind whoever looks at the wall. */
const MORNING: Light = { ...LIGHTS.dawn, sun: [1, 0.84, 0.66], power: 10.5, zenith: [0.1, 0.088, 0.09], horizon: [0.5, 0.36, 0.26], glow: [0.85, 0.74, 0.62], sky: [0.46, 0.41, 0.41], ground: [0.34, 0.19, 0.125], fill: 1.05, clear: 21000, haze: 2200, light: 1.05, stars: 0 };
/** The air inside the storm: how bright it is on the first day, in the weeks after that, and in the night. */
const INSIDE = { race: [[0.155, 0.078, 0.038], [0.1, 0.05, 0.025]], days: [[0.052, 0.029, 0.017], [0.03, 0.017, 0.011]], night: [[0.0105, 0.0075, 0.006], [0.006, 0.0045, 0.0038]] };
const KEYS: Record<Id, string> = { air: 'Air', sick: 'Sick', water: 'Water', garden: 'Garden', radio: 'Radio', beds: 'Beds', lamps: 'Lamps' };
export type Why = 'stalled' | 'frozen' | 'dark';
export interface Result { dead: string[]; garden: boolean; litres: number; heard: boolean }

export class Dark implements Mission {
  mouse = true;
  e: D;
  p: Place;
  haven: Haven;
  onDone?: () => void;
  onLost?: (why: Why, again: D) => void;
  private safe: D;
  private cast: Cast;
  private play = false;
  /** the rules run on in the film, but the computer plays */
  private coast = false;
  private done = false;
  private t = 0;
  private cam: Chase;
  private film?: { t: number; show: (t: number, c: THREE.PerspectiveCamera) => void; stand?: View['stand']; front?: number };
  private skip = false;
  private kneel = 0; private ground = 0;
  private told = new Set<string>();
  private doing = new Doing();
  private was = '';
  private stride = 0; private quiet = 0; private click = 0;
  /** how deep the eye is in the storm, and how dark the days are: 0 is the morning of the race, 1 the weeks, 2 the night */
  private storm = 0; private gloom = 0;
  /** the air grows thin again: 0 to 1 */
  private clears = 0;
  /** a flash of lightning, and when the next far one comes */
  private bright = 0; private far = 6;
  /** how brightly everything shines that hangs on the box */
  private on: Record<Id, number>;
  private decks = 5;
  private crowd: Person[] = [];
  private before: string[];
  /** how many people went into the storm */
  private all: number;
  constructor(private g: Game, from?: D) {
    const e = g.engine;
    const ship = { x: g.kept.down?.x ?? 200, z: g.kept.down?.z ?? -500 };
    const at = spotsOf(ship);
    e.relief.pads = [];
    for (const l of [...LEVEL.slice(1), { ...ship, r: 24 }]) e.relief.level(l.x, l.z, l.r);
    e.ground.pads();
    const none = freeOf(at, free1(ship));
    e.stones.free = none; e.stones.reset();
    const high = (x: number, z: number) => e.relief.height(x, z, 0.25);
    const around = new Around((x, z, f) => e.relief.height(x, z, f), none);
    const land: Land = { at: high, stones: (x, z, k) => around.near(x, z, k), solids: [...camp(ship).solids, ...solidsOf(at)] };
    this.p = { land, at };
    this.before = [...(g.kept.night?.dead ?? []), ...(g.kept.water?.dead ?? [])];
    this.all = crew.resolute.length + 1 + (g.kept.night?.park ? 1 : 0) - this.before.length;
    this.cast = from?.cast ?? castOf(this.before);
    this.e = this.safe = from ?? newDark(this.p, this.cast, Math.round(Math.abs(ship.x * 7 + ship.z * 13)) + this.before.length, crew.cold.filter(x => !this.before.includes(x)));
    this.haven = new Haven(e.scene, at, high);
    this.cam = new Chase(high);
    this.on = Object.fromEntries(SWITCHES.map(s => [s.id, 1])) as Record<Id, number>;
    g.radio.cast = { ...this.cast };
    for (const id of [...this.before, ...this.e.dead]) g.radio.silent.add(id);
    e.air.set(MORNING, e.lit.dawn);
    e.lens.glow = 0.08;
    g.blink(true);
    g.hud.show(true);
    if (from) { this.gloom = from.part === 'field' || from.part === 'race' ? 0 : from.part === 'black' ? 2 : 1; g.teller.run(this.enter(from.part, true)); } else g.teller.run(this.opening());
  }
  leave() {
    const { g } = this;
    this.haven.clear();
    for (const q of this.crowd) g.engine.scene.remove(q.group);
    g.engine.relief.pads = [];
    g.engine.ground.pads();
    g.engine.stones.free = () => true;
    g.engine.stones.reset();
    g.engine.lens.glow = 0.05;
    g.engine.camera.far = 90000;
    g.smoke.wind.set(0, 0, 0);
  }
  /** What the storm has left of everything. */
  get result(): Result { const e = this.e; const l = this.g.kept.water?.litres ?? 800; return { dead: e.dead, garden: !e.power.gone.includes('garden'), litres: e.power.gone.includes('water') ? Math.round(l / 2) : l, heard: e.power.heard }; }

  // ------------------------------------------------------------------ the story
  private *shot(seconds: number, show: (t: number, c: THREE.PerspectiveCamera) => void, more: Partial<NonNullable<Dark['film']>> = {}): Scene {
    const f = (this.film = { t: 0, show, ...more });
    this.skip = false;
    show(0, this.g.engine.camera);
    this.g.engine.camera.updateMatrixWorld();
    this.g.engine.cut();
    yield 0.05;
    yield* this.g.clear(0.7);
    yield () => f.t > seconds || this.skip;
  }
  private *opening(): Scene {
    const { g, p } = this;
    const h = p.land.at;
    const f = p.at.field;
    const side = V(-WIND.z, 0, WIND.x);
    const spot = (u: number, v: number) => V(f.x + WIND.x * u + side.x * v, 0, f.z + WIND.z * u + side.z * v);
    g.sound.play('grief', 0.6);
    yield 0.2;
    g.teller.run((function* (): Scene { yield 1.4; g.hud.caption('The dark', 'The eighth day. Wind from the west'); yield 4; g.hud.caption(); yield g.radio.say('dark'); })());
    // First small: ten sails, and behind them a mountain range that was not there yesterday.
    yield* this.shot(11, (t, c) => { const q = smooth(0, 13, t); const a = spot(mix(120, 98, q), mix(-34, -14, q)); c.position.set(a.x, h(a.x, a.z) + mix(6, 4, q), a.z); c.fov = 44; c.lookAt(f.x - WIND.x * 200, h(f.x, f.z) + mix(44, 62, q), f.z - WIND.z * 200); });
    if (!this.skip) {
      yield* g.black(0.35);
      yield* this.shot(40, (t, c) => { const q = smooth(0, 14, t); const a = spot(mix(6, 2, q), 9); c.position.set(a.x, h(a.x, a.z) + 1.5, a.z); c.fov = 58; const b = spot(-60, mix(-24, -2, q)); c.lookAt(b.x, h(a.x, a.z) + mix(15, 21, q), b.z); if (t > 2.5 && g.radio.quiet) this.skip = true; });
    }
    if (!g.radio.quiet) g.radio.clear();
    g.radio.cast = { ...this.cast }; for (const id of this.before) g.radio.silent.add(id);
    g.hud.caption();
    yield* g.black(0.4);
    yield* this.enter('field', false);
  }
  /** The camera stands where it belongs in this part, and somebody says what this is about. */
  private *enter(part: Part, again: boolean): Scene {
    const { g, e, p } = this;
    this.film = undefined;
    this.coast = false;
    const power = e.power;
    const names = { name: first(e.cast.hurt), kw: `${Math.round(gives(power))}`, left: power.room ? `${Math.round((power.store / power.room) * 100)}%` : text('no') };
    g.hud.board(); g.hud.lines('');
    if (part === 'field') this.haven.reset();
    this.gloom = part === 'field' || part === 'race' ? 0 : part === 'black' ? 2 : 1;
    if (part !== 'field' && part !== 'race') this.storm = 1;
    g.sound.play(({ field: 'night', race: 'fall', box: 'deep', line: 'deep', lost: 'late', black: 'late' } as Record<string, string>)[part] ?? 'deep', ({ field: 0.5, race: 0.9, line: 0.35, black: 0.65 } as Record<string, number>)[part] ?? 0.45);
    this.cut();
    const d = power.day;
    if (part === 'black' && !again) { yield* this.out(); return; }
    this.play = true;
    yield 0.05;
    yield* g.clear(0.8);
    if (again && part !== 'box') return;
    if (part === 'field') g.radio.say('sails', { once: true });
    if (part === 'box') {
      const k = d === DAYS.first ? 'box' : d === DAYS.sweep ? 'boxTwo' : d === DAYS.lost ? 'boxThree' : undefined;
      if (k && !this.told.has(k)) { this.told.add(k); g.radio.say(k, { names }); if (k === 'box' && power.hurt) g.radio.say('boxHurt', { names }); }
    }
    if (part === 'line') g.radio.say('lineOut', { once: true });
    if (part === 'lost') g.radio.say('gone', { once: true, names: { name: first(e.cast.lost) } });
    void p;
  }
  private cut() {
    const { e } = this;
    const yaw = e.mode === 'car' ? e.car.turn : e.foot.turn;
    this.cam.jump(yaw, 0.12);
    this.camera(0.016);
    this.g.engine.camera.updateMatrixWorld();
    this.g.engine.cut();
  }
  /** One looks back while the wall comes over the field. The computer drives for these few seconds. */
  private *chased(): Scene {
    const { g, e } = this;
    this.play = false; this.quietHud();
    this.coast = true;
    const h = this.p.land.at;
    const c0 = { x: e.car.x, z: e.car.z };
    const road = this.p.at.road;
    const to = road[6];
    const d = Math.hypot(to.x - c0.x, to.z - c0.z);
    const [ux, uz] = [(to.x - c0.x) / d, (to.z - c0.z) / d];
    const from = V(c0.x + ux * 92 - uz * 7, 0, c0.z + uz * 92 + ux * 7); from.y = h(from.x, from.z) + 1.5;
    this.film = { t: 0, show: (t, c) => { const q = this.haven.rover.position; c.position.copy(from); const d = Math.hypot(q.x - from.x, q.z - from.z); c.fov = mix(46, 54, smooth(90, 20, d)); c.lookAt(q.x, q.y + 1.5 + d * 0.16, q.z); } };
    this.film.show(0, g.engine.camera); g.engine.camera.updateMatrixWorld(); g.engine.cut();
    g.sound.play('fall', 0.95);
    g.sound.boom(0.7);
    yield () => Math.hypot(this.e.car.x - from.x, this.e.car.z - from.z) < 15 || this.film!.t > 7;
    this.film = undefined; this.coast = false;
    this.play = true;
    this.cut();
    g.radio.say('drives', { once: true });
  }
  /** From one part to the next: dark, and then somewhere else. */
  private *next(part: Part): Scene {
    const { g } = this;
    this.play = false;
    this.quietHud();
    yield* g.black(part === 'box' && this.e.power.day > DAYS.first ? 0.7 : 1);
    if (part === 'box' && this.e.power.day === DAYS.first) { g.sound.still(); yield () => g.radio.quiet; g.hud.caption(text('daySmall').replace('{d}', '2'), 'Noon, and pitch dark outside'); yield 3; g.hud.caption(); yield 0.8; }
    this.safe = this.e;
    yield* this.enter(part, false);
  }
  /** The night when everything goes out. */
  private *out(): Scene {
    const { g, p } = this;
    const s = p.at.ship;
    const h = p.land.at;
    this.gloom = 1;
    for (const q of SWITCHES) this.on[q.id] = this.e.power.on[q.id] ? 1 : 0;
    this.decks = 5;
    g.sound.play('deep', 0.3);
    yield* this.shot(3.2, (t, c) => { const q = smooth(0, 9, t); c.position.set(s.x + mix(1.5, 0.5, q), h(s.x, s.z + 26) + 2.4, s.z + mix(26.5, 24.5, q)); c.fov = 54; c.lookAt(s.x - 6, h(s.x, s.z) + 4.4, s.z + 10); });
    this.flash(V(p.at.line[1].x - 2, 0, p.at.line[1].z + 1), 1.2);
    yield 0.35;
    for (const id of ['lamps', 'garden', 'water', 'beds', 'sick', 'radio'] as Id[]) { this.on[id] = 0; g.sound.dark(); yield 0.33; }
    this.decks = 0; this.gloom = 2;
    g.sound.still();
    yield 2;
    this.film = undefined;
    this.play = true;
    this.cut();
    g.sound.play('late', 0.7);
    g.radio.say('out', { now: true });
  }
  private *sun(): Scene {
    const { g, e, p } = this;
    const s = p.at.ship;
    const h = p.land.at;
    this.play = false;
    yield g.radio.say('holds');
    yield 0.6;
    this.quietHud();
    yield* g.black(1.6);
    g.sound.still();
    g.radio.clear(); g.radio.cast = { ...this.cast }; for (const id of [...this.before, ...e.dead]) g.radio.silent.add(id);
    const power = e.power;
    g.save({ dark: this.result });
    g.hud.caption(text('daySmall').replace('{d}', `${DAYS.sun}`), 'The wind has stopped');
    yield 3.4;
    g.hud.caption();
    yield 1;
    // Everybody who is left stands in front of the ship and looks at the ground.
    const alive = [...crew.resolute.map(q => q.id), ...(g.kept.night?.park ? ['park'] : [])].filter(id => !this.before.includes(id) && !e.dead.includes(id) && !(id === e.cast.hurt && power.hurt));
    const place = (i: number) => { const a = [[-3.6, 24.5], [0.4, 27.2], [3.4, 24.8], [-7.2, 27.8], [6.8, 28.6], [-1.6, 31]][i] ?? [0, 30]; return newFoot(s.x + a[0], s.z + a[1], -2.1 + ((i * 37) % 10) * 0.11, p.land); };
    const others: NonNullable<NonNullable<View['stand']>['others']> = alive.slice(0, 5).map((_, i) => ({ who: [this.haven.mate, this.haven.hurt, this.haven.lost][i] ?? this.extra(i - 3), foot: place(i) }));
    const me = newFoot(s.x + 1.9, s.z + 31.4, -2.3, p.land);
    g.sound.play('dawn', 0.6);
    for (const q of SWITCHES) this.on[q.id] = power.on[q.id] && !power.gone.includes(q.id) ? 1 : 0;
    this.on.beds = this.on.lamps = 1; this.decks = 5;
    this.clears = 0.001;
    yield* this.shot(70, (t, c) => {
      this.clears = Math.max(0.001, smooth(0, 15, t));
      const q = smooth(0, 26, t);
      const [x, z] = [s.x + mix(-5.5, 9, q), s.z + mix(37.5, 41, q)];
      c.position.set(x, h(x, z) + mix(1.7, 4.6, q), z); c.fov = mix(50, 56, q);
      c.lookAt(s.x + mix(3, -2, q), h(s.x, s.z) + mix(1.5, 9, smooth(6, 26, t)), s.z + mix(24, 16, q));
      if (t > 2.5 && !this.told.has('light')) { this.told.add('light'); g.teller.run(this.words()); }
      if (t > 12 && g.radio.quiet && this.told.has('last')) this.skip = true;
    }, { stand: { me, others } });
    yield 1.4;
    yield* g.black(2.4);
    this.done = true;
    this.onDone?.();
  }
  private extra(i: number) { return (this.crowd[i] ??= (() => { const q = new Person(['#c98a1d', '#8c3f5a', '#5a6e9c'][i % 3], 0.9, 12, 2, true); this.haven.props.add(q.group); return q; })()); }
  private *words(): Scene {
    const { g, e } = this;
    const gone = e.power.gone;
    yield g.radio.say(this.cast.mate && this.cast.lost && !e.dead.includes(this.cast.mate) && !e.dead.includes(this.cast.lost) ? 'light' : 'lightAlone');
    yield 1;
    yield g.radio.say(e.dead.length ? 'count' : 'countAll', { names: { n: `${this.all}`, m: `${this.all - e.dead.length}` } });
    if (gone.includes('garden')) yield g.radio.say('gardenLost');
    if (gone.includes('water')) yield g.radio.say('tankLost');
    yield 0.8;
    yield g.radio.say(e.power.heard ? 'ships' : 'surprise');
    yield 1.4;
    this.told.add('last');
  }
  private *lost(why: Why): Scene {
    const { g } = this;
    this.play = false;
    this.quietHud();
    g.sound.play('grief', 0.5);
    yield 1;
    yield* g.black(1.4);
    g.sound.still();
    yield 0.4;
    this.onLost?.(why, this.safe);
  }
  private quietHud() { const h = this.g.hud; h.lines(''); h.keys(); h.ask(); h.task(); h.side([]); h.alarm(); h.board(); h.caption(); }

  // ------------------------------------------------------------------ the rules
  /** What the hand goes to. */
  private where(what: string): THREE.Vector3 | undefined {
    const { car, hurt, who, part } = this.e; const h = this.p.land.at;
    if (what === 'lift') { const q = part === 'lost' ? who : hurt.foot; return V(q.x, h(q.x, q.z) + 0.25, q.z); }
    if (what === 'stow') return V(0, 1.45, -3.9).applyMatrix4(this.haven.rover.matrixWorld);
    if (what === 'seat') { const s = sideOf(car, this.e.foot); return V(s * 1.4, 1.6, -1.55).applyMatrix4(this.haven.rover.matrixWorld); }
    return undefined;
  }
  private moves(): Moves {
    const k = this.g.keys;
    if (this.g.auto || this.coast) return helper(this.e, this.p, this.t);
    const [a, s] = [k.ahead, k.side];
    const d = Math.hypot(a, s) || 1;
    const [sn, cs] = [Math.sin(this.cam.yaw), Math.cos(this.cam.yaw)];
    const space = k.down.has('space');
    const box = this.e.part === 'box' || this.e.part === 'black';
    const pick = box ? (k.hit.delete('s') ? 1 : 0) - (k.hit.delete('w') ? 1 : 0) : 0;
    return { ...REST, go: { x: (a * sn - s * cs) / d, z: (a * cs + s * sn) / d, run: k.down.has('shift'), jump: space && this.e.part === 'field' }, drive: { ahead: a, side: s, burn: space }, use: k.down.has('e'), press: k.hit.delete('e'), pick, push: space, pass: this.e.part === 'box' && k.hit.delete('enter'), rescue: k.hit.delete('r') };
  }
  step(dt: number) {
    if (this.done) return;
    this.t += dt;
    if (!this.play && !this.coast) return;
    const was = this.e;
    const m = this.doing.pass(this.moves(), offer(was, this.p)?.what, was.foot, was.car, w => this.where(w), dt);
    const [q, list] = act(was, m, this.p, dt);
    const e = held(q, m);
    this.e = e;
    for (const x of list) this.happens(x, was);
    if (e.part !== was.part) {
      if (e.part === 'race') { this.safe = { ...e, clog: TIMES.clog }; if (!this.film) this.g.teller.run(this.chased()); } else if (e.part === 'days') this.pass(); else if (e.part === 'sun') this.g.teller.run(this.sun()); else this.g.teller.run(this.next(e.part));
    }
    this.tells(was);
  }
  /** The days go by, and one sees the camp from outside. */
  private pass() {
    const { g, p } = this;
    const s = p.at.ship; const h = p.land.at;
    this.quietHud();
    for (const q of SWITCHES) this.on[q.id] = this.e.power.on[q.id] ? 1 : 0;
    this.film = { t: 0, show: (t, c) => { c.position.set(s.x + 3.5 - t * 0.12, h(s.x, s.z + 27) + 2.7, s.z + 27.5); c.fov = 55; c.lookAt(s.x - 6, h(s.x, s.z) + 4.2, s.z + 10); } };
    this.film.show(0, g.engine.camera); g.engine.camera.updateMatrixWorld(); g.engine.cut();
  }
  private tells(was: D) {
    const { g, e } = this;
    const once = (k: string, if1: boolean, names?: Record<string, string>) => { if (if1 && !g.radio.said.has(k)) g.radio.say(k, { once: true, names }); };
    if (e.part === 'race') once('dusty', e.clog < 78 && was.clog >= 78);
    if (e.part === 'line') { const n = e.power.fins.filter(f => f >= 1).length; once('fin', n >= 1); once('fins', n >= 4); once('coldHands', e.warm < 55 && was.warm >= 55); }
    if (e.part === 'lost' && e.cast.lost && !e.dead.includes(e.cast.lost)) { once('goneTalk', e.left < 150 && !e.carry); once('goneTalk2', e.left < 118 && !e.carry); }
  }
  private happens(x: Event, was: D) {
    const { g, e } = this;
    const say = (k: string, how = {}) => g.radio.say(k, { once: true, ...how });
    const hurt = { name: first(this.cast.hurt), hurt: first(this.cast.hurt) };
    switch (x) {
      case 'took': g.sound.clank(0.5); break;
      case 'stowed': g.sound.clank(0.8); g.sound.thud(0.4); break;
      case 'mateStowed': g.sound.clank(0.3); break;
      case 'warned': g.sound.alarm(); say('warned', { now: true }); g.sound.play('night', 0.8); break;
      case 'torn': g.sound.whoosh(1.2); g.sound.clank(1.2); g.shake = 0.5; if (e.hurt.does === 'lies') say(this.cast.mate ? 'tears' : 'tearsAlone', { now: true, names: hurt }); g.sound.play('fall', 0.8); break;
      case 'free': g.sound.whoosh(0.7); this.haven.fly(e.hurt); say('cutFree', { now: true }); break;
      case 'lifted': g.sound.thud(0.4); if (e.part === 'lost') say('brings'); break;
      case 'hurtIn': g.sound.clank(0.7); say('hurtIn', { now: true, names: { air: `${Math.max(1, Math.round(e.leak / 60))}` } }); break;
      case 'calls': g.sound.clank(0.5); say(this.cast.mate ? 'calls' : 'calledAlone'); this.cam.calm = 9; break;
      case 'out': g.sound.clank(0.4); break;
      case 'aboard': g.sound.clank(0.6); break;
      case 'left': { const id = e.dead[e.dead.length - 1]; g.radio.silent.add(id); g.radio.say('leaves', { now: true, names: { name: first(id) } }); break; }
      case 'hit': g.sound.boom(0.9); g.shake = 0.8; say(this.cast.mate && e.mate.does === 'aboard' ? 'swallowed' : 'swallowedAlone', { now: true }); g.sound.play('deep', 0.7); break;
      case 'bump': g.shake = Math.max(g.shake, 0.3); if (this.quiet <= 0) { g.sound.thud(0.7); this.quiet = 0.25; } break;
      case 'stalled': g.teller.run(this.lost('stalled')); break;
      case 'frozen': g.teller.run(this.lost('frozen')); break;
      case 'dark': g.teller.run(this.lost('dark')); break;
      case 'home': say('lights', { now: true }); break;
      case 'hurtDead': g.radio.silent.add(this.cast.hurt!); g.radio.say(e.part === 'black' ? 'sickDies' : 'hurtDies', { names: hurt }); g.sound.play('grief', 0.5); break;
      case 'flip': g.sound.lever(e.power.on[SWITCHES[e.pick].id]); break;
      case 'stuck': case 'refused': g.sound.beep(240, 0.08, 0.16); break;
      case 'passes': g.sound.whoosh(0.5); break;
      case 'day': g.sound.beep(330, 0.02, 0.05); if (e.power.day === DAYS.call + 1) g.radio.say(e.power.heard ? 'earth' : 'unheard', { once: true, now: true }); break;
      case 'fuse': g.sound.dark(); g.sound.clank(0.8); for (const q of SWITCHES) if (q.id !== 'air') this.on[q.id] = 0; this.told.delete('fused'); g.radio.say('fused', { now: true }); break;
      case 'lostIt': { g.sound.dark(); const now = e.power.gone.find(id => !was.power.gone.includes(id)); if (now === 'garden') say('gardenNow', { now: true }); if (now === 'water') say('tankNow', { now: true }); break; }
      case 'glows': g.sound.alarm(); say('blue', { now: true }); break;
      case 'bolt': { const f = e.foot; const q = this.p.at.line.reduce((a, b) => (Math.hypot(b.x - f.x, b.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? b : a)); this.flash(V(q.x, 0, q.z), 1); break; }
      case 'spark': g.sound.crack(0.9); g.shake = 1; g.flash = 0.7; say('hitYou', { now: true }); break;
      case 'swept': g.sound.ping(); break;
      case 'felt': g.sound.ping(); say('feels', { now: true }); break;
      case 'found': say('finds', { now: true }); g.sound.play('dawn', 0.4); break;
      case 'lostDead': g.radio.silent.add(this.cast.lost!); g.sound.play('grief', 0.5); g.radio.say(was.left > 0 && e.left > 0 ? 'leaveLost' : 'lostAir', { now: true }); break;
      case 'on': { const id = SWITCHES[e.pick].id; const lit = e.start.on[id]; g.sound.lever(lit); if (lit) { g.sound.light(); if (id === 'air') say(this.before.length + e.dead.length ? 'airOnFew' : 'airOn', { now: true, names: { n: text(g.kept.night?.park ? 'twelve' : 'eleven') } }); } break; }
      case 'trip': g.sound.dark(); g.sound.alarm(); g.shake = 0.6; g.radio.say('tripped', { now: true }); break;
      case 'again': g.sound.light(); break;
      case 'dies': { const id = e.dead[e.dead.length - 1]; g.radio.silent.add(id); g.sound.dark(); g.radio.say(this.told.has('died') ? 'moreDies' : 'firstDies', { now: true, names: { name: first(id) } }); this.told.add('died'); g.sound.play('grief', 0.7); break; }
      case 'rescued': g.sound.beep(600); this.cam.jump(e.car.turn, 0.14); break;
    }
  }
  /** Lightning strikes close to a place. */
  private flash(at: THREE.Vector3, size: number) {
    const { g, haven } = this;
    const y = this.p.land.at(at.x, at.z);
    haven.strike(V(at.x + (g.smoke.chance() - 0.5) * 9, y + 26, at.z + (g.smoke.chance() - 0.5) * 9), V(at.x, y + 1.8, at.z), g.engine.camera.position, Math.round(this.t * 60));
    this.bright = 1; g.flash = Math.max(g.flash, 0.25 * size); g.shake = Math.max(g.shake, 0.6 * size);
    g.sound.crack(size);
  }

  // ------------------------------------------------------------------ the picture
  show(dt: number) {
    const { g, e } = this;
    const c = g.engine.camera;
    this.quiet -= dt;
    if (g.keys.hit.has('t') && this.play) { g.auto = !g.auto; g.sound.beep(g.auto ? 1100 : 760); this.was = ''; }
    if (g.keys.hit.has('enter') && this.film && e.part !== 'days') this.skip = true;
    if (e.part !== 'days' && this.film && !this.coast && this.play) this.film = undefined;
    const o = this.play ? offer(e, this.p) : undefined;
    const use = g.auto || g.keys.down.has('e');
    const busy = !!o && use && ['pull', 'cut', 'sweep'].includes(o.what) && Math.hypot(e.foot.vx, e.foot.vz) < 0.6;
    const down = this.play && (e.part === 'line' || e.part === 'lost') && (e.down > 0 || (g.auto ? e.was && e.part === 'line' : g.keys.down.has('space')));
    this.kneel = clamp(this.kneel + (busy ? dt : -dt) * 4); this.ground = clamp(this.ground + (down ? dt : -dt) * 4);
    if (this.film) { if (g.engine.ready) this.film.t += dt; this.film.show(this.film.t, c); c.near = 0.3; c.updateProjectionMatrix(); } else this.camera(dt);
    c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.light(dt);
    this.power(dt);
    const lamps: Lamp[] = [];
    // A small lamp on the back of the suit, so that others find whoever wears it
    if ((e.part === 'line' || e.part === 'lost') && !this.film) { const b = V(-0.25, 0.95, -1.15).applyMatrix4(this.haven.me.group.matrixWorld); lamps.push({ at: b, color: [1, 0.74, 0.5], power: 2.6, reach: 7 }); }
    const glow = e.part === 'line' && this.play ? Math.max(smooth(SWEEP.warn, 0.4, e.flash), e.charge ** 3 * 0.5) : 0;
    this.haven.beam += ((e.mode === 'car' ? 1 : 0.3) - this.haven.beam) * Math.min(1, dt * 2.5);
    this.haven.doing = this.doing;
    this.haven.show(e, { t: this.t, dt, eye: c.position, lamps, storm: this.storm * (1 - this.clears), lit: this.lit, kneel: this.kneel, ground: this.ground, on: this.on, decks: this.decks, stand: this.film?.stand, glow, rope: e.part === 'lost' && !e.carry && this.roped(), front: this.film?.front });
    const bolt = this.haven.bolt; bolt.visible = this.bright > 0.02; (bolt.material as THREE.ShaderMaterial).uniforms.uK.value = this.bright * (0.6 + 0.4 * Math.sin(this.t * 90));
    if (this.bright > 0.02) lamps.push({ at: c.position.clone().add(V(0, 9, 0)), color: [0.75, 0.82, 1], power: 900 * this.bright, reach: 70 });
    g.engine.lamps = lamps;
    this.spots();
    this.weather(dt);
    this.noise(dt);
    const on = this.film ? (e.part === 'race' ? this.haven.rover.position : e.part === 'field' ? V(this.p.at.field.x, this.p.land.at(this.p.at.field.x, this.p.at.field.z), this.p.at.field.z) : V(this.p.at.ship.x, this.p.land.at(this.p.at.ship.x, this.p.at.ship.z), this.p.at.ship.z + 20)) : e.mode === 'car' ? this.haven.rover.position : V(e.foot.x, e.foot.y, e.foot.z);
    g.engine.shade.at.copy(on);
    g.engine.shade.wide = this.film ? (e.part === 'race' ? 60 : e.part === 'field' ? 90 : 46) : 40;
    if (this.play && !this.film) this.signs();
    if (e.part === 'days' && this.play) { const q = e.pass[Math.min(e.pass.length - 1, Math.max(0, Math.floor(e.day) - 1))] ?? e.power; const n = Math.floor(e.day) ? q : e.power; g.hud.caption(text('darkDays').replace('{n}', `${n.day}`), `${text('stores')} ${Math.round((n.store / (n.room || 1)) * 100)}%`); }
  }
  private roped() { const s = this.p.at.line[this.p.at.torn]; const q = this.p.at.line.slice(0, this.p.at.torn + 1); return Math.hypot(this.e.foot.x - s.x, this.e.foot.z - s.z) < 9 || online(q, this.e.foot).d > 7; }
  /** Everything that hangs on the box gets brighter or darker. */
  private power(dt: number) {
    const e = this.e;
    const q = Math.min(1, dt * 9);
    if (e.part === 'field' || e.part === 'race') { for (const s of SWITCHES) this.on[s.id] = s.id === 'sick' ? 0 : 1; this.decks = 5; return; }
    if (this.film && e.part !== 'days') return;
    for (const s of SWITCHES) { const want = e.part === 'black' ? e.start.on[s.id] && e.start.rest <= 0 : e.power.on[s.id] && !e.power.gone.includes(s.id) && !e.power.dark.includes(s.id); this.on[s.id] += ((want ? 1 : 0) - this.on[s.id]) * q; }
    this.decks = e.part === 'black' ? (this.on.air > 0.5 ? 1 : 0) + (this.on.beds > 0.5 ? 2 : 0) : this.on.beds > 0.5 ? 5 : 1;
  }
  /** How much one needs lamps. */
  private get lit() { const r = this.e.part === 'field' || this.e.part === 'race'; return r ? clamp(0.25 + this.storm * 0.9) : this.clears > 0 ? 1 - 0.9 * this.clears : 1; }
  private light(dt: number) {
    const a = this.g.engine.air;
    const { e, g } = this;
    const eye = g.engine.camera.position;
    const wants = e.part === 'field' || e.part === 'race' ? inside(e, eye, this.p.at) : 1;
    // While one drives away from it, the sun goes out slowly.
    this.storm += (wants - this.storm) * Math.min(1, dt * 1.6);
    if (this.bright > 0) this.bright = Math.max(0, this.bright - dt * (this.bright > 0.5 ? 5 : 2.2));
    a.blend(MORNING, MORNING, 0);
    U.uLate.value = 0;
    const s = smooth(0, 1, this.storm) * (1 - this.clears);
    g.engine.camera.far = s > 0.97 ? 2600 : 90000;
    if (s <= 0) return;
    const k = this.gloom;
    const pick = (i: 0 | 1) => { const [p, q, r] = [INSIDE.race[i], INSIDE.days[i], INSIDE.night[i]]; return V(...(k <= 1 ? p.map((x, j) => mix(x, q[j], k)) : q.map((x, j) => mix(x, r[j], k - 1))) as [number, number, number]); };
    // In the film of the days it gets light and dark again.
    const day = e.part === 'days' ? 0.35 + 1.5 * (0.5 - 0.5 * Math.cos(e.day * 6.283)) : 1;
    const f = this.bright * this.bright;
    const sight = e.part === 'field' || e.part === 'race' ? SIGHT.race * 0.95 : e.part === 'line' || e.part === 'lost' ? SIGHT.line * 1.25 : 17;
    U.uHaze.value.x = 1 / Math.exp(mix(Math.log(1 / U.uHaze.value.x), Math.log(sight), s ** 0.45));
    U.uHorizon.value.lerp(pick(0).multiplyScalar(day).add(V(0.5, 0.52, 0.6).multiplyScalar(f)), s);
    U.uZenith.value.lerp(pick(1).multiplyScalar(day).add(V(0.35, 0.37, 0.45).multiplyScalar(f)), s);
    // The sun is a dull disc for a while, and then it is gone.
    const sun = Math.max(0, 1 - s * 1.25);
    U.uSunCol.value.multiplyScalar(sun); U.uGlow.value.multiplyScalar((1 - s) ** 2);
    a.sun.intensity *= sun ** 2; U.uSunPow.value *= sun;
    U.uSkyCol.value.lerp(pick(0).multiplyScalar(1.5 * day).add(V(0.5, 0.55, 0.7).multiplyScalar(f)), s);
    g.engine.scene.environmentIntensity = mix(a.light.fill, [0.16, 0.06, 0.012][0] * (k <= 1 ? mix(1, 0.4, k) : mix(0.4, 0.07, k - 1)) * day + f * 0.5, s);
  }
  private camera(dt: number) {
    const { g, e, cam, p } = this;
    const c = g.engine.camera;
    const look = g.keys.look;
    if (e.part === 'box' || e.part === 'black') {
      // Over the shoulder: the switches in front, and behind them everything that lives on them.
      const b = p.at.box; const y = p.land.at(b.x, b.z);
      const w = Math.sin(this.t * 0.5) * 0.02;
      c.position.set(b.x + 3.2 + w, y + 2.25, b.z + 4); c.fov = 52; c.near = 0.15; c.updateProjectionMatrix();
      c.lookAt(b.x + 3.2 - 6.4, y + 1.95 + w * 0.5, b.z + 4 - 7.68);
      return;
    }
    cam.look(look, g.kept.mouse, dt);
    if (e.mode === 'car') {
      const v = Math.abs(e.car.speed); const s = this.storm;
      cam.move(c, { at: V(e.car.x, e.car.y + 2.5, e.car.z), far: mix(10.5 + Math.min(4, v * 0.17), 10.2, s), yaw: v > 0.8 || cam.calm > 6 ? e.car.turn : undefined, pitch: mix(0.14, 0.33, s), quick: 2.6 * Math.min(1, Math.max(0.3, v / 3)), rest: 1.3, fov: 56 + Math.min(12, v * 0.45), near: 0.5, floor: 1.1, over: mix(1.6, 0.9, s) }, dt);
      if (e.car.bump > 0.15) g.shake = Math.max(g.shake, e.car.bump * 1.3);
    } else {
      const v = Math.hypot(e.foot.vx, e.foot.vz);
      const to = Math.atan2(e.foot.vx, e.foot.vz);
      const [s, k] = [Math.sin(e.car.turn) * 1.8, Math.cos(e.car.turn) * 1.8];
      cam.move(c, { at: V(e.foot.x, e.foot.y + 1.52 - this.ground * 0.4, e.foot.z), far: (e.part === 'field' ? 4 : 3.3) + Math.min(0.7, v * 0.12), yaw: v > 0.6 && Math.abs(Math.atan2(Math.sin(to - cam.yaw), Math.cos(to - cam.yaw))) < 2.3 ? to : undefined, pitch: e.part === 'field' ? 0.06 : 0.13, quick: e.part === 'field' ? 0.9 : 1.15, rest: 2, fov: e.part === 'field' ? 56 : 52, side: 0.52, near: 0.15, floor: 0.35, solids: [{ x: e.car.x - s, z: e.car.z - k, x2: e.car.x + s, z2: e.car.z + k, r: 1.5, high: 4 }, ...p.land.solids.filter(q => q.name !== 'mast' && Math.hypot(q.x - e.foot.x, q.z - e.foot.z) < 30)] }, dt);
    }
    if (this.storm > 0.3) g.shake = Math.max(g.shake, 0.05 + 0.04 * Math.sin(this.t * 0.9));
  }
  private spots() {
    const { e, haven: m } = this;
    const { spot, spot2 } = this.g.engine;
    const car = m.rover.matrixWorld;
    const put = (s: THREE.SpotLight, a: THREE.Vector3, b: THREE.Vector3, power: number, angle: number, long: number, color: number) => { s.position.copy(a); s.target.position.copy(b); s.target.updateMatrixWorld(); s.intensity = power; s.angle = angle; s.distance = long; s.color.setHex(color); };
    const lit = this.lit;
    const drives = e.part === 'field' || e.part === 'race';
    if (drives) put(spot, V(0, 3.45, 1.9).applyMatrix4(car), V(0, 0.9, 34).applyMatrix4(car), 4200 * m.beam * lit * mix(1, 0.3, this.storm), 0.52, 190, 0xffe9c9);
    else { const q = this.p.at.ship; put(spot, V(q.x + 4.2, this.p.land.at(q.x + 4.2, q.z + 18.6) + 5, q.z + 18.6), V(q.x - 2, this.p.land.at(q.x, q.z + 14) + 0.6, q.z + 13.6), 230 * this.on.lamps, 0.75, 40, 0xffc98a); }
    if (e.mode === 'foot') { const h = m.me.bones.head.matrixWorld; const box = e.part === 'box' || e.part === 'black'; put(spot2, V(0, 0.26, 0.2).applyMatrix4(h), V(0, box ? -0.3 : -0.55, 3).applyMatrix4(h), (box ? 9 : 120 - 70 * this.kneel) * Math.max(0.15, lit) * (drives ? mix(0.2, 1, this.storm) : 1), 0.6, 45, 0xe8f1ff); if (!m.me.group.visible) spot2.intensity = 0; } else put(spot2, V(0, 1.7, 3.2).applyMatrix4(car), V(0, 0.5, 14).applyMatrix4(car), 400 * m.beam * lit, 0.75, 70, 0xffe9c9);
  }
  private weather(dt: number) {
    const { g, e } = this;
    const s = g.smoke; const r = () => s.chance();
    const eye = g.engine.camera.position;
    const h = this.p.land.at;
    const drives = e.part === 'field' || e.part === 'race';
    const near = drives ? smooth(-3600, -300, e.wall - ((eye.x - this.p.at.field.x) * WIND.x + (eye.z - this.p.at.field.z) * WIND.z)) : 1 - this.clears;
    const v = mix(5, 22, near);
    s.wind.set(WIND.x * v, 0, WIND.z * v);
    s.blow(eye, (0.12 + 0.75 * near) * (this.clears ? 1 - this.clears : 1), dt);
    const c = e.car; const q = Math.abs(c.speed);
    if (e.mode === 'car' && q > 2.5 && c.ground && r() < dt * (5 + q * 1.3)) { const b = [Math.sin(c.turn), Math.cos(c.turn)]; const side = r() < 0.5 ? 1.7 : -1.7; const [x, z] = [c.x - b[0] * 2.9 + b[1] * side, c.z - b[1] * 2.9 - b[0] * side]; s.puff({ x, y: h(x, z) + 0.35, z, vx: b[0] * q * 0.35 + (r() - 0.5) * 2, vz: b[1] * q * 0.35 + (r() - 0.5) * 2, vy: 0.9 + r() * 1.8, size: 0.9 + r() * 0.9, grows: 1.7 + q * 0.08, thick: 0.12 + Math.min(0.26, q * 0.012), flat: 0.8, drag: 0.5, life: 2 + r() * 2 }); }
    // The fingers of the wall run ahead of it.
    if (e.part === 'race' && this.storm < 0.8) { const gap = (c.x - this.p.at.field.x) * WIND.x + (c.z - this.p.at.field.z) * WIND.z - e.wall; if (r() < dt * 16 * smooth(900, 150, gap)) { const side = (r() < 0.5 ? -1 : 1) * (9 + r() * 45); const back = -40 + r() * 70; const [x, z] = [c.x + WIND.x * back - WIND.z * side, c.z + WIND.z * back + WIND.x * side]; s.puff({ x, y: h(x, z) + 3 + r() * 9, z, vx: WIND.x * 30, vz: WIND.z * 30, vy: 1, size: 7 + r() * 11, grows: 3, thick: 0.5, flat: 0.8, drag: 0, life: 3 }); } }
    // Brushed off, the dust flies away with the wind.
    if (this.kneel > 0.5 && e.part === 'line' && r() < dt * 30) s.puff({ x: e.foot.x + Math.sin(e.foot.turn) * 0.7 + (r() - 0.5), y: e.foot.y + 0.7 + r() * 1.1, z: e.foot.z + Math.cos(e.foot.turn) * 0.7 + (r() - 0.5), vx: WIND.x * 4, vz: WIND.z * 4, vy: 0.5, size: 0.3 + r() * 0.3, grows: 1.4, thick: 0.35, flat: 1, drag: 1, life: 1.1 + r() * 0.6 });
  }
  private noise(dt: number) {
    const { g, e } = this;
    const s = g.sound;
    const live = this.play || this.coast;
    const drives = e.part === 'field' || e.part === 'race';
    const car = e.mode === 'car';
    const v = Math.abs(e.car.speed);
    const gap = drives ? -(e.wall - ((g.engine.camera.position.x - this.p.at.field.x) * WIND.x + (g.engine.camera.position.z - this.p.at.field.z) * WIND.z)) : 0;
    const near = drives ? smooth(4200, 200, gap) : 1 - this.clears;
    const black = e.part === 'black';
    s.hold('motor', car && live ? 0.05 + Math.min(0.1, v * 0.006) : 0, 52 + v * 6.2 - (e.part === 'race' && e.clog < 60 ? Math.random() * 14 : 0));
    s.hold('wind', (0.03 + 0.16 * near) * (black ? 0.7 : 1) * (e.part === 'box' ? 0.7 : 1), 330 + 220 * near + Math.sin(this.t * 0.7) * 110 + Math.sin(this.t * 2.3) * 50);
    s.hold('roar', drives ? 0.28 * smooth(2600, 0, gap) * (1 - 0.6 * this.storm) : 0.05 * near, 260 + 120 * Math.sin(this.t * 0.4));
    s.hold('rumble', drives ? 0.55 * smooth(3000, 100, gap) * (1 - 0.5 * this.storm) : 0.1 * near, 90);
    // Sand on the helmet
    s.hold('hiss', (drives ? this.storm : near) * (car ? 0.03 : 0.045) * (0.7 + 0.3 * Math.sin(this.t * 1.7)), 4200);
    s.hold('grit', car && live && e.car.ground ? Math.min(0.2, v * 0.011) : this.kneel > 0.5 && e.part === 'line' ? 0.16 : 0, car ? 480 + v * 30 : 1700);
    s.hold('breath', live && !car && e.part !== 'box' ? 0.05 + Math.min(0.05, Math.hypot(e.foot.vx, e.foot.vz) * 0.01) : 0);
    s.hold('hum', e.part === 'black' ? (e.start.rest > 0 ? 0 : 0.02 + 0.06 * (e.start.power / PUSH.most)) : e.part === 'box' ? 0.035 : e.part === 'line' ? 0.05 * smooth(26, 5, Math.hypot(e.foot.x - this.p.at.core.x, e.foot.z - this.p.at.core.z)) : 0, black ? 34 + e.start.power * 1.1 + e.start.heat * 16 : 52);
    if (!car && live && e.foot.ground && Math.floor(e.foot.steps) !== this.stride) { this.stride = Math.floor(e.foot.steps); s.step(0.5 + Math.hypot(e.foot.vx, e.foot.vz) * 0.11); }
    // The air is charged: ticks that come faster and faster.
    if (e.part === 'line' && live && (this.click -= dt) <= 0) { const k = Math.max(e.charge, smooth(SWEEP.warn, 0, e.flash)); this.click = mix(0.7, 0.03, k) * (0.5 + Math.random()); if (k > 0.12) s.tick(0.4 + k); }
    if (black && live && e.start.heat > 0.72 && e.start.rest <= 0 && (this.click -= dt) <= 0) { this.click = mix(0.34, 0.1, (e.start.heat - 0.72) / 0.28); s.beep(1250, 0.05); }
    // Far away something flashes now and then.
    if (!drives && !this.clears && e.part !== 'days' && (this.far -= dt) <= 0) { this.far = 7 + Math.random() * 11; if (this.bright < 0.1 && !(e.part === 'line' && e.flash < 4)) { this.bright = 0.33 + Math.random() * 0.12; this.haven.bolt.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)); } s.hold('rumble', 0.5, 70, 0.4); }
  }

  // ------------------------------------------------------------------ what stands on the glass
  private signs() {
    const { g, e, p } = this;
    const h = g.hud;
    const y = p.land.at;
    const at = p.at;
    const o = offer(e, p);
    const me = e.mode === 'car' ? e.car : e.foot;
    const name = { hurt: first(e.cast.hurt), lost: first(e.cast.lost) };
    const put = (k: string, who = '') => text(k).replace('{name}', who);
    const away = (q: { x: number; z: number }) => Math.hypot(q.x - me.x, q.z - me.z);
    const mark = (k: string, q: { x: number; z: number }, up: number, label: string, hot = false, from = 3.4) => { const d = away(q); if (d > from) h.mark(k, { at: V(q.x, y(q.x, q.z) + up, q.z), label: d > 45 ? `${label} ${d > 950 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`}` : label, hot, always: true }); };
    const bar = (v: number): 'bad' | 'warn' | '' => (v < 0.25 ? 'bad' : v < 0.5 ? 'warn' : '');
    const side: Parameters<typeof h.side>[0] = [];
    let alarm: string | undefined; let task = '';
    const all = (['mate', 'hurt'] as const).every(w => ['aboard', 'none', 'dead'].includes(e[w].does));
    if (e.part === 'field') {
      const left = e.boxes.filter(b => b !== 'car').length;
      task = e.hurt.does === 'lies' ? put(e.cut < 1 ? 'darkCut' : 'darkLift', name.hurt) : e.carry === 'hurt' ? put('darkLift', name.hurt) : e.mode === 'car' ? text(all ? 'darkGo' : 'darkWait') : left && e.t < 90 ? text('darkField') : text('darkFieldLast');
      const s = Math.max(0, -e.wall / e.quick);
      side.push([text('wallBar'), s > 0 ? clock(s) : text('isHere'), s < 30 ? 'bad' : s < 70 ? 'warn' : '', s / TIMES.wall], [text('boxesBar'), `${stowed(e)} / 10`, '', stowed(e) / 10]);
      if (e.hurt.does === 'lies') { h.mark('hurt', { at: V(e.hurt.foot.x, e.hurt.foot.y + 1.5, e.hurt.foot.z), label: name.hurt, hot: true, always: true }); }
      if (e.power.hurt || e.hurt.does === 'lies' || e.hurt.does === 'held') side.push([put('airHurt', name.hurt), clock(e.leak), bar(e.leak / TIMES.leak), e.leak / TIMES.leak]);
      if (e.mode === 'foot') {
        if (e.carry || e.t > 62) mark('car', e.car, 4.1, text('carRover'), e.t > 92 || e.carry === 'hurt', 6);
        // The nearest boxes that nobody is busy with
        if (!e.carry && e.hurt.does !== 'lies' && e.t < 104) at.sails.map((q, i) => ({ q, i })).filter(q => e.boxes[q.i] === 'sail' && e.mate.box !== q.i && e.hurt.box !== q.i).sort((a, b) => away(a.q) - away(b.q)).slice(0, 2).forEach((q, i) => mark(`box${i}`, q.q, 0.95, '', false, 2.2));
      }
      if (e.t > TIMES.warn && e.t < TIMES.warn + 5) alarm = text('windAlarm');
    }
    if (e.part === 'race') {
      task = text('darkRace');
      const d = away(at.ship);
      if (this.storm < 0.5) mark('ship', at.ship, 30, text('shipMark'));
      side.push([text('shipBar'), d > 950 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`]);
      if (this.storm > 0.5) side.push([text('motorBar'), `${Math.round((e.clog / TIMES.clog) * 100)}%`, bar(e.clog / TIMES.clog), e.clog / TIMES.clog]);
      if (e.power.hurt) side.push([put('airHurt', name.hurt), clock(e.leak), bar(e.leak / TIMES.leak), e.leak / TIMES.leak]);
      if (e.off > (online(at.road, e.car).i > 0 ? 17 : 70)) { alarm = text('offLine'); const q = at.road[Math.min(at.road.length - 1, Math.ceil(online(at.road, e.car).i + 0.5))]; mark('post', q, 2, text('lampMark'), true, 2); } else if (e.clog < 40) alarm = text('stallAlarm');
    }
    if (e.part === 'line') {
      const n = e.power.fins.filter(f => f >= 1).length;
      const near = away(at.core) < 15;
      task = text(n >= 4 ? 'darkHome' : near ? 'darkFins' : 'darkLine');
      side.push([text('warmBar'), clock(e.warm), bar(e.warm / TIMES.warm), e.warm / TIMES.warm], [text('chargeBar'), `${Math.round(e.charge * 100)}%`, e.charge > 0.8 ? 'bad' : e.charge > 0.55 ? 'warn' : '', e.charge]);
      if (e.fins > 0) side.push([text('finsBar'), `${n} / 4`, '', n / 4]);
      if (e.flash < SWEEP.warn || e.charge > 0.85) alarm = text('handDown');
      if (near) at.fins.forEach((q, i) => { if (e.power.fins[i] < 1 && away(q) > 1.4) h.mark(`fin${i}`, { at: V(q.x, y(q.x, q.z) + 1.9, q.z) }); });
      if (n >= 4) mark('home', at.stand, 2.4, text('shipMark'), false, 9);
    }
    if (e.part === 'lost') {
      const dead = !!e.cast.lost && e.dead.includes(e.cast.lost);
      task = e.carry ? put('darkBring', name.lost) : dead ? text('darkHome') : e.found ? put('darkLiftOut', name.lost) : text(e.felt ? 'darkFollow' : 'darkSearch');
      if (!dead) side.push([put('airLost', name.lost), clock(e.left), bar(e.left / TIMES.left), e.left / TIMES.left]);
      side.push([text('warmBar'), clock(e.warm), bar(e.warm / TIMES.warm), e.warm / TIMES.warm]);
      if (!e.carry && !dead) { const d = away(at.line[at.torn]); side.push([text('ropeBar'), `${Math.round(Math.max(0, ROPE.long - d))} m`, '', d / ROPE.long]); }
      if (e.found && !e.carry && !dead) mark('lost', e.who, 1, name.lost, true, 2);
      if (e.carry || dead) { const q = online(at.line.slice(0, at.torn + 1), e.foot); if (q.d > 7) mark('post', at.line[Math.max(0, Math.min(at.torn, Math.round(q.i)))], 2, text('lastPost'), true, 2); }
    }
    if (e.part === 'box' || e.part === 'black') { task = text(e.part === 'box' ? 'darkBox' : 'darkBlack'); h.side([]); h.board(e.part === 'box' ? this.board() : this.start()); } else { h.side(side); h.board(); }
    h.task(task); h.alarm(alarm);
    const words: Record<string, string> = { pull: 'unhook', stow: 'stow', cut: 'cutIt', lift: 'liftUp', seat: 'seatIn', call: 'callIn', out: 'outAgain', sweep: 'brush', home: 'goIn', giveUp: 'giveUp' };
    const early = o?.what === 'call' && e.t < 40 && e.boxes.some(b => b === 'sail');
    if (o && !g.auto && !early && !(o.what === 'giveUp' && e.warm > TIMES.warm - 20) && !(o.what === 'out' && !e.boxes.some(b => b === 'sail') && e.hurt.does !== 'lies')) h.ask('E', put(words[o.what], e.part === 'lost' ? name.lost : name.hurt), o.what === 'pull' ? e.pull / TIMES.pull : o.what === 'cut' ? e.cut : o.what === 'sweep' ? e.power.fins[o.i!] : undefined, o.what === 'sweep' || o.what === 'pull'); else h.ask();
    const now = `${e.part}${e.mode}${g.auto}`;
    if (now === this.was) return;
    this.was = now;
    const auto: [string, string] = ['T', text(g.auto ? 'autoOn' : 'autoOff')];
    if (g.auto) h.keys([auto]);
    else if (e.part === 'box') h.keys([['W S', text('choose')], ['E', text('switchIt')], auto]);
    else if (e.part === 'black') h.keys([['Space', text('push')], ['W S', text('choose')], ['E', text('switchIt')], auto]);
    else if (e.mode === 'car') h.keys([['W A S D', text('drives')], ['Space', text('brakes')], ['R', text('toLamps')], auto]);
    else h.keys([['W A S D', text('walk')], ['Shift', text('runs')], ...(e.part === 'line' ? [['Space', text('toGround')] as [string, string]] : []), ['Mouse', text('looks')], auto]);
  }
  private days(n: number) { return n <= 1 ? text('aDay') : text('someDays').replace('{n}', `${n}`); }
  /** The switch box on a quiet day: what runs, what that costs, and what will come of it. */
  private board(): string {
    const { power: p, pick, cast } = this.e;
    const to = stop(this.e);
    const f = ahead(p, to);
    const [have, want] = [gives(p), takes(p)];
    const over = want > have;
    const l = this.g.kept.water?.litres ?? 800;
    const rows = SWITCHES.map((s, i) => {
      const k = KEYS[s.id];
      const lit = p.on[s.id];
      const gone = p.gone.includes(s.id) || (s.id === 'sick' && !p.hurt);
      if (s.id === 'sick' && !p.hurt && !p.gone.includes('sick')) return '';
      const left = s.days === undefined ? 0 : Math.max(1, s.days + 1 - p.without[s.id]);
      let note = gone ? text('isGone') : lit ? (k === 'Radio' ? text(p.day > DAYS.call ? 'noRadioLate' : 'noRadio') : k === 'Air' ? text('noAir') : text(`has${k}`)) : text(k === 'Radio' && p.day > DAYS.call ? 'noRadioLate' : `no${k}`);
      note = note.replace('{n}', this.days(left)).replace('{l}', `${l}`).replace('{d}', `${DAYS.call}`).replace('{name}', first(cast.hurt));
      const bad = f.gone.includes(s.id) || (s.id === 'sick' && !lit && p.hurt) ? 'bad' : !lit && !gone && s.id === 'radio' && p.day <= DAYS.call ? 'warn' : '';
      return `<div class="row ${gone ? 'lost' : lit ? 'lit' : 'off'}${i === pick ? ' now' : ''}"><i></i><b>${text(`sw${k}`)}</b><span>${s.kw} kW</span><em class="${bad}">${note}</em></div>`;
    }).join('');
    const says = f.fuse !== undefined ? `<p class="bad">${text('fuseOn').replace('{d}', `${f.fuse}`)}</p>` : f.gone.length ? `<p class="bad">${text('lossOn').replace('{d}', `${to}`).replace('{what}', f.gone.map(id => (id === 'sick' ? first(cast.hurt) : text(id === 'water' ? 'halfWater' : 'theGarden'))).join(', '))}</p>` : `<p>${text(f.store >= p.room - 0.01 ? 'full' : 'enough').replace('{d}', `${to}`).replace('{p}', `${Math.round((f.store / (p.room || 1)) * 100)}`)}</p>`;
    return `<small>${text('daySmall').replace('{d}', `${p.day}`)}</small><div class="top"><div><small>${text('makes')}</small><span>${have.toFixed(0)} kW</span></div><div class="${over ? 'warn' : ''}"><small>${text('uses')}</small><span>${want} kW</span></div><div class="${p.store < 6 ? 'bad' : ''}"><small>${text('stores')}</small><span>${Math.round((p.store / (p.room || 1)) * 100)}%</span></div></div><div class="bar"><i style="width:${Math.round((p.store / (p.room || 1)) * 100)}%"></i></div>${rows}<div class="says">${says}<div><kbd>Enter</kbd>${text('letPass')}</div></div>`;
  }
  /** The box in the night: how much there is, how hot it is, and how many seconds everything has left. */
  private start(): string {
    const { start: s, pick, cast } = this.e;
    const spare = free(s);
    const rows = SWITCHES.map((x, i) => {
      const k = KEYS[x.id];
      const lit = s.on[x.id];
      const gone = s.gone.includes(x.id) || this.e.power.gone.includes(x.id);
      if (x.id === 'sick' && !this.e.power.hurt && !gone) return '';
      const left = s.left[x.id];
      const note = gone ? text('isGone') : lit ? text('isOn') : left < Infinity ? clock(left) : '';
      const bad = !lit && !gone && left < 15 ? 'bad' : !lit && left < 35 ? 'warn' : '';
      const fits = !lit && !gone && spare >= x.kw;
      return `<div class="row ${gone ? 'lost' : lit ? 'lit' : 'off'}${i === pick ? ' now' : ''}"><i></i><b>${text(`sw${k}`)}</b><span style="${fits ? 'color:#a8efb1' : ''}">${x.kw} kW</span>${note ? `<em class="${bad}">${x.id === 'sick' && !lit && !gone ? `${first(cast.hurt)}: ` : ''}${note}</em>` : ''}</div>`;
    }).join('');
    const [w, u] = [(s.power / PUSH.most) * 100, (used(s) / PUSH.most) * 100];
    const hot = s.rest > 0 || s.heat > 0.8 ? 'bad' : s.heat > 0.6 ? 'warn' : '';
    return `<div class="top"><div><small>${text('makes')}</small><span>${s.rest > 0 ? 0 : s.power.toFixed(0)} kW</span></div><div><small>${text('freeBar')}</small><span>${s.rest > 0 ? 0 : Math.max(0, spare).toFixed(0)} kW</span></div></div><div class="bar"><i style="width:${w.toFixed(0)}%"></i><u style="left:${u.toFixed(0)}%"></u></div><div class="${hot}"><small>${s.rest > 0 ? text('tripBar').replace('{s}', `${Math.ceil(s.rest)}`) : text('heatBar')}</small><div class="bar"><i style="width:${Math.round(s.heat * 100)}%;${hot ? 'background:currentColor' : ''}"></i></div></div>${rows}`;
  }
}
