// The first night: a reactor two kilometres away, batteries that run down, and one voice on the radio.
import * as THREE from 'three';
import crew from '../data/crew.json';
import { LIGHTS, U } from '../air';
import type { Lamp } from '../engine';
import { text, type Game, type Mission } from '../game';
import { ACTS, Doing } from '../doing';
import { clock } from '../hud';
import { clamp, mix, smooth } from '../noise';
import { act, aim, beside, helper, newErrand, offer, over, REST, type Errand, type Event, type Moves, type Place } from '../rules/errand';
import { Around } from '../rules/field';
import type { Foot } from '../rules/foot';
import { outOf, type Land } from '../rules/land';
import { COLD, decks, GREEN, lost, type Night } from '../rules/night';
import { camp, freeOf, LEVEL, NOSE, PARK, TAIL, WRECKS } from '../rules/place';
import { hookOf } from '../rules/tow';
import type { Scene } from '../script';
import { Camp } from './camp';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const minutes = (s: number) => NUMBER[clamp(Math.round(s / 60), 1, 12)];
const nameOf = (id: string) => crew.resolute.find(p => p.id === id)?.name ?? id;
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const SWAPS = 180;

export class FirstNight implements Mission {
  /** the mouse looks around, and belongs to the game while it runs */
  mouse = true;
  e: Errand;
  private p: Place;
  camp: Camp;
  onDone?: () => void;
  onLost?: () => void;
  /** the player has the keys */
  private play = false;
  private t = 0;
  private storm = 0;
  private cam = { yaw: 0, pitch: 0.16, far: 4, near: 4, calm: 9, at: V(), up: 0, slip: V() };
  private film?: { t: number; show: (t: number, c: THREE.PerspectiveCamera) => void };
  private kneel = 0;
  /** the lamps of the rover: full for whoever drives, low for whoever walks in front of them */
  private beam = 0.16;
  private told = new Set<string>();
  doing = new Doing();
  acts = ACTS;
  private was = '';
  private since = 0;
  private stride = 0;
  private drift = 0;
  private done = false;
  /** the sun comes up, 0 to 1. Before that it goes down */
  private dawn = -1;
  constructor(private g: Game) {
    const e = g.engine;
    const ship = { x: g.kept.down?.x ?? 200, z: g.kept.down?.z ?? -500 };
    e.relief.pads = [];
    for (const l of [...LEVEL.slice(1), { ...ship, r: 24 }]) e.relief.level(l.x, l.z, l.r);
    e.ground.pads();
    const free = freeOf(ship);
    e.stones.free = free;
    e.stones.reset();
    const high = (x: number, z: number) => e.relief.height(x, z, 0.25);
    const around = new Around((x, z, f) => e.relief.height(x, z, f), free);
    const place = camp(ship);
    const land: Land = { at: high, stones: (x, z, k) => around.near(x, z, k), solids: [...place.solids, ...WRECKS] };
    this.p = { land, camp: place };
    this.e = newErrand(this.p, g.kept.down?.hull ?? 1, g.kept.down?.hard ?? false);
    this.camp = new Camp(e.scene, ship, high);
    this.camp.stones = land.stones;
    this.cam.yaw = this.e.foot.turn;
    this.cam.at.set(this.e.foot.x, this.e.foot.y + 1.5, this.e.foot.z);
    e.air.blend(LIGHTS.dusk, LIGHTS.night, 0, [e.lit.dusk, e.lit.night]);
    e.lens.glow = 0.11;
    g.blink(true);
    g.hud.show(true);
    g.sound.play('night', 0.3);
    g.teller.run(this.story());
  }
  leave() {
    const { g } = this;
    this.camp.clear();
    g.engine.relief.pads = [];
    g.engine.ground.pads();
    g.engine.stones.free = () => true;
    g.engine.stones.reset();
    g.engine.lens.glow = 0.05;
    g.smoke.wind.set(0, 0, 0);
    U.uLate.value = 0;
  }

  // ------------------------------------------------------------------ the story
  private *story(): Scene {
    const { g } = this;
    const ship = this.camp.ship.group.position;
    // First the ship, and the last light behind it.
    this.film = { t: 0, show: (t, c) => { const q = smooth(0, 15, t); c.position.set(ship.x + mix(66, 58, q), ship.y + mix(3, 4.5, q), ship.z + mix(52, 60, q)); c.fov = 46; c.lookAt(ship.x + 4, ship.y + mix(25, 21, q), ship.z); } };
    yield 0.2;
    yield* g.clear(2);
    yield 0.6;
    g.hud.caption('The first night', 'Mars, minus sixty degrees');
    yield 3.6;
    g.hud.caption();
    g.radio.say('night', { names: { time: minutes(this.e.n.warm) } });
    yield () => this.film === undefined || this.film.t > 13 || g.radio.now?.who === 'weir';
    yield* g.black(0.45);
    this.film = undefined;
    this.play = true;
    yield 0.2;
    yield* g.clear(0.6);
    yield () => (this.e.mode === 'car' && Math.hypot(this.e.car.x - ship.x, this.e.car.z - ship.z) > 120) || this.e.n.t > 75;
    yield () => g.radio.quiet || this.e.n.t > 95;
    g.sound.play('night', 0.45);
    yield g.radio.say('voice', { names: { air: minutes(this.e.n.air) } });
    this.told.add('voice');
  }
  /** The reactor runs. */
  private *warm(): Scene {
    const { g, e: { n } } = this;
    const ship = this.camp.ship.group.position;
    g.hud.lines(''); g.hud.keys(); g.hud.ask(); g.hud.task(); g.hud.side([]);
    this.play = false;
    this.camp.back = 0;
    g.sound.play('dawn', 0.7);
    yield 0.9;
    const from = V(ship.x + 50, 0, ship.z + 62);
    from.y = this.p.land.at(from.x, from.z) + 2.4;
    this.film = { t: 0, show: (t, c) => { const q = smooth(0, 16, t); c.position.copy(from).add(V(q * 5, q * 3, q * 7)); c.fov = 52; c.lookAt(ship.x + 4, ship.y + mix(19, 29, q), ship.z); } };
    g.engine.cut();
    g.radio.say('on', { now: true });
    yield 1.6;
    for (let i = 1; i <= 5; i++) { this.camp.back = i; g.sound.light(); yield i === 1 ? 2.1 : 1.15; }
    yield 1.5;
    if (n.park === 'waits') {
      yield () => g.radio.quiet;
      yield* g.black(0.5);
      this.film = undefined;
      this.play = true;
      this.told.add('voice');
      yield* g.clear(0.5);
      g.sound.play('late', 0.7);
      const s = Math.round(this.e.n.air);
      yield g.radio.say('parkStill', { names: { air: s > 75 ? `${minutes(s)} minutes` : `${Math.round(s / 10) * 10} seconds` } });
      yield () => over(this.e);
      this.play = false;
      g.hud.task(); g.hud.side([]); g.hud.keys(); g.hud.ask();
      yield () => g.radio.quiet;
      yield 0.8;
    } else yield () => g.radio.quiet;
    yield* this.sunrise();
  }
  private *sunrise(): Scene {
    const { g } = this;
    const { n } = this.e;
    const ship = this.camp.ship.group.position;
    yield* g.black(1.2);
    const park = n.park === 'aboard' || n.park === 'home';
    g.save({ night: { dead: n.dead, park, warm: Math.round(n.warm) }, water: undefined, dark: undefined });
    this.dawn = 0;
    this.e = { ...this.e, storm: 0, mode: 'foot', rope: { ...this.e.rope, on: false } };
    g.engine.air.blend(LIGHTS.night, LIGHTS.dawn, 0.6, [g.engine.lit.night, g.engine.lit.dawn]);
    // The commander stands behind the ship, and looks past it to where the sun comes up. "On" is towards it, "right" beside it.
    const d = (LIGHTS.dawn.turn * Math.PI) / 180;
    const at = (on: number, right: number) => ({ x: ship.x + Math.cos(d) * on - Math.sin(d) * right, z: ship.z + Math.sin(d) * on + Math.cos(d) * right });
    const stand = (on: number, right: number, turn: number): Foot => { const q = at(on, right); return { ...this.e.foot, ...q, y: this.p.land.at(q.x, q.z), vx: 0, vz: 0, vy: 0, ground: true, turn: Math.PI / 2 - d + turn }; };
    this.e.foot = stand(-46, 27, 0.08);
    if (park) { this.e.park = stand(-44.8, 28.7, -0.25); this.e.n = { ...n, park: 'walks' }; }
    this.film = { t: 0, show: (t, c) => { const q = smooth(0, 26, t); const a = at(mix(-52, -58, q), mix(25.5, 24, q)); const b = at(0, mix(13, 9, q)); const y = this.p.land.at(a.x, a.z) + mix(1.45, 1.9, q); c.position.set(a.x, y, a.z); c.fov = 54; c.lookAt(b.x, y + mix(6, 12, q), b.z); } };
    g.engine.cut();
    yield 0.1;
    yield* g.clear(2.6);
    yield 1;
    const left = crew.resolute.length - n.dead.length;
    yield g.radio.say(!n.dead.length ? (park ? 'allHereAndPark' : 'allHere') : left === 1 ? 'oneLeft' : park ? 'someGoneAndPark' : 'someGone', { now: true, names: { n: NUMBER[left] } });
    yield 1.6;
    yield g.radio.say('morning');
    yield 3;
    yield* g.black(2);
    this.done = true;
    this.onDone?.();
  }
  private *nobody(): Scene {
    const { g } = this;
    yield 3.5;
    this.play = false;
    yield* g.black(3);
    yield 1;
    this.done = true;
    this.onLost?.();
  }

  // ------------------------------------------------------------------ the rules
  private moves(dt: number): Moves {
    const k = this.g.keys;
    if (this.g.auto) return helper(this.e, this.p, this.t);
    const [a, s] = [k.ahead, k.side];
    const d = Math.hypot(a, s) || 1;
    const [sn, cs] = [Math.sin(this.cam.yaw), Math.cos(this.cam.yaw)];
    const press = k.hit.delete('e');
    const rescue = k.hit.delete('r');
    void dt;
    return { go: { x: (a * sn - s * cs) / d, z: (a * cs + s * sn) / d, run: k.down.has('shift'), jump: k.down.has('space') }, drive: { ahead: a, side: s, burn: k.down.has('space') }, use: k.down.has('e'), press, rods: a, rescue };
  }
  step(dt: number) {
    if (this.done) return;
    this.t += dt;
    if (!this.play) { if (this.dawn < 0 && this.e.n.start.on) this.e.n = { ...this.e.n, t: this.e.n.t + dt }; return; }
    const was = this.e;
    const [e, list] = act(was, this.doing.pass(this.moves(dt), offer(was, this.p)?.what, was.foot, was.car, w => this.where(w), dt), this.p, dt);
    this.e = e;
    for (const x of list) this.happens(x, was);
    const { g } = this;
    const { n } = e;
    if (n.park === 'waits' && n.air < 120 && was.n.air >= 120 && this.told.has('voice')) g.radio.say('air2', { once: true });
    if (e.pulled && !this.told.has('pulls')) { this.told.add('pulls'); g.teller.run((function* (): Scene { yield 5; yield () => g.radio.quiet; g.radio.say('pulls', { once: true }); })()); }
    if (e.rope.on && !this.told.has('near') && Math.hypot(e.core.x - this.p.camp.ring.x, e.core.z - this.p.camp.ring.z) < 210) { this.told.add('near'); g.radio.say('near', { once: true }); }
    if (!this.told.has('tail') && Math.hypot(e.car.x - e.core.x, e.car.z - e.core.z) < 55) { this.told.add('tail'); g.radio.say('tail', { once: true }); }
    if (n.warm < 150 && was.n.warm >= 150 && !n.start.on) g.sound.play('late', 0.75);
  }
  private happens(x: Event, was: Errand) {
    const { g, e } = this;
    const { n } = e;
    switch (x) {
      case 'in': case 'out': g.sound.clank(0.5); g.sound.thud(0.3); this.cam.calm = 9; break;
      case 'band': g.sound.clank(1); break;
      case 'freed': g.radio.say('free', { once: true }); break;
      case 'took': case 'cable': g.sound.clank(0.4); break;
      case 'hooked': g.sound.clank(0.9); break;
      case 'short': if (g.radio.quiet) g.radio.say('short'); g.sound.thud(0.3); break;
      case 'slipped': g.sound.clank(1.2); g.sound.whoosh(0.5); this.told.add('slipped'); break;
      case 'helped': g.radio.say('found', { once: true }); break;
      case 'aboard': { const late = was.rope.on || n.start.on; g.sound.clank(0.5); g.radio.say(late ? 'aboardLate' : 'aboard', { once: true }); if (n.start.on) g.radio.say('parkHome'); break; }
      case 'there': g.radio.say('there', { once: true }); g.sound.ping(); break;
      case 'plugged': g.sound.clank(0.8); g.radio.say('plugged', { once: true }); this.cam.calm = 9; break;
      case 'trip': g.sound.dark(); g.sound.alarm(); g.radio.say('trip', { now: true }); break;
      case 'on': g.sound.light(); g.shake = 0.4; g.teller.run(this.warm()); break;
      case 'deck': { g.sound.dark(); const d = decks(n); g.radio.say(`deck${d}`, { once: true }); break; }
      case 'parkGone': if (this.told.has('voice')) { if (n.start.on) g.radio.clear(); g.radio.say('parkGone'); g.sound.play('grief', 0.5); g.teller.run(this.later(26)); } break;
      case 'dead': for (const id of n.dead.slice(was.n.dead.length)) {
        g.radio.silent.add(id);
        g.sound.dark();
        if (n.dead.length >= crew.cold.length) break;
        g.radio.say(g.radio.silent.has('lindqvist') ? 'dies2' : 'dies', { now: n.dead.length > 1, names: { name: nameOf(id) } });
        if (n.dead.length === crew.cold.length - 1) g.radio.say('allGone');
      } g.sound.play('grief', 0.6); break;
      case 'lost': g.sound.still(); g.teller.run(this.nobody()); break;
      case 'rescued': g.hud.alarm(text('stuck')); g.sound.beep(600); this.told.add('stuck'); this.since = 0; break;
    }
  }
  /** Some time after something sad, the night goes on. */
  private *later(s: number): Scene { yield s; if (!this.e.n.start.on && !this.e.n.dead.length) this.g.sound.play(this.e.n.warm < 150 ? 'late' : 'night', 0.5); }

  /** What the hand goes to. */
  where(what: string): THREE.Vector3 | undefined {
    const { car, core } = this.e; const h = this.p.land.at;
    const q = what === 'rope' ? { ...hookOf(car), up: 0.95 } : what === 'hook' || what === 'plug' ? { x: mix(this.e.foot.x, core.x, 0.5), z: mix(this.e.foot.z, core.z, 0.5), up: what === 'hook' ? 0.55 : 1.05 } : what === 'cable' ? { ...this.p.camp.plug, up: 1 } : what === 'park' ? { x: PARK.x, z: PARK.z, up: 0.6 } : undefined;
    return q && V(q.x, h(q.x, q.z) + q.up, q.z);
  }
  // ------------------------------------------------------------------ the picture
  private moment = 0;
  show(dt: number) {
    const { g, e } = this;
    this.moment = dt;
    this.since += dt;
    const c = g.engine.camera;
    if (g.keys.hit.has('t') && this.play) { g.auto = !g.auto; g.sound.beep(g.auto ? 1100 : 760); this.was = ''; }
    this.storm += (e.storm * (this.dawn >= 0 ? 0 : 1) - this.storm) * Math.min(1, dt * (this.dawn >= 0 ? 50 : 0.6));
    const o = offer(e, this.p);
    const busy = e.mode === 'foot' && o?.what === 'band' && this.play && (g.auto || g.keys.down.has('e'));
    this.kneel = clamp(this.kneel + (busy ? dt : -dt) * 4);
    this.light();
    if (this.film) { if (this.film.t > 0 || g.engine.ready) this.film.t += dt; this.film.show(this.film.t, c); c.near = 0.3; c.updateProjectionMatrix(); } else this.camera(dt);
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.beam += ((e.mode === 'car' ? 1 : 0.16) - this.beam) * Math.min(1, dt * 2.5);
    this.camp.beam = this.beam;
    const lamps: Lamp[] = [];
    this.camp.doing = this.doing;
    this.camp.show(e, this.t, dt, this.storm, c.position, this.kneel, lamps, this.dawn >= 0 ? 0 : 1);
    g.engine.lamps = lamps;
    this.spots();
    this.weather(dt);
    this.noise(dt);
    const at = this.film ? this.camp.ship.group.position : this.cam.at;
    g.engine.shade.at.set(at.x, at.y + (this.film ? 18 : 0), at.z);
    g.engine.shade.wide = this.film ? 75 : 34;
    if (this.play) this.signs(o);
  }
  /** The evening turns into night, the storm takes what is left, and much later the sun comes up. */
  private light() {
    const a = this.g.engine.air;
    if (this.dawn >= 0) { const q = smooth(0, 1, (this.dawn += this.moment / 17)); a.blend(LIGHTS.night, { ...LIGHTS.dawn, high: mix(1.5, LIGHTS.dawn.high, q) }, mix(0.66, 1, q)); return; }
    a.blend(LIGHTS.dusk, LIGHTS.night, Math.min(1, this.e.n.t / SWAPS));
    const s = smooth(0, 1, this.storm);
    if (s <= 0) return;
    const clear = 1 / U.uHaze.value.x;
    U.uHaze.value.x = 1 / Math.exp(mix(Math.log(clear), Math.log(95), s));
    U.uHorizon.value.lerp(V(0.062, 0.044, 0.033), s);
    U.uZenith.value.lerp(V(0.017, 0.012, 0.0095), s);
    U.uSunCol.value.multiplyScalar(1 - 0.85 * s);
    a.sun.intensity *= 1 - 0.85 * s;
    U.uStars.value *= 1 - s;
  }
  private camera(dt: number) {
    const { g, e, cam } = this;
    const c = g.engine.camera;
    const car = e.mode === 'car';
    const k = g.kept.mouse;
    const l = g.keys.look;
    if (l.x || l.y) { cam.calm = 0; cam.yaw -= l.x * 0.0023 * k; cam.pitch = clamp(cam.pitch + l.y * 0.0019 * k, -0.25, 1.15); } else cam.calm += dt;
    const fast = car ? Math.abs(e.car.speed) : Math.hypot(e.foot.vx, e.foot.vz);
    // Whoever pulls something sees it, too: the camera stands further back and higher.
    // Whoever does not touch the mouse gets a camera that comes round behind them.
    if (e.mode === 'rods') {
      const b = beside(e, this.p);
      if (cam.calm > 2) { cam.yaw += turnTo(cam.yaw, Math.atan2(b.dx, b.dz) - 0.12) * Math.min(1, dt * 2.2); cam.pitch += (0.03 - cam.pitch) * Math.min(1, dt * 2.2); }
    } else if (cam.calm > (car ? 1.3 : 2) && fast > 0.6) {
      const to = car ? e.car.turn : Math.atan2(e.foot.vx, e.foot.vz);
      const off = turnTo(cam.yaw, to);
      if (car ? e.car.speed > 1 : Math.abs(off) < 2.3) cam.yaw += off * Math.min(1, dt * (car ? 2.6 : 1.15) * Math.min(1, fast / 3));
      cam.pitch += ((car ? (e.rope.on ? 0.36 : 0.15) : 0.13) - cam.pitch) * Math.min(1, dt * 0.9);
    } else if (car && cam.calm > 9) { cam.yaw += turnTo(cam.yaw, e.car.turn) * Math.min(1, dt * 1.5); }
    const want = car ? V(e.car.x, e.car.y + 2.5, e.car.z) : e.mode === 'rods' ? V(mix(e.foot.x, e.core.x, 0.6), e.core.y + 1.5, mix(e.foot.z, e.core.z, 0.6)) : V(e.foot.x, e.foot.y + 1.52, e.foot.z);
    // Up and down it follows softly, so that the picture does not shake over every stone.
    const jump = cam.at.distanceTo(want) > 12;
    const leap = V(cam.at.x - want.x, 0, cam.at.z - want.z);
    if (jump) cam.slip.set(0, 0, 0); else if (leap.length() > 0.9 + dt * 40) cam.slip.add(leap); else cam.slip.multiplyScalar(Math.exp(-dt * 4.5));
    cam.at.x = want.x; cam.at.z = want.z;
    cam.at.y = jump ? want.y : cam.at.y + (want.y - cam.at.y) * Math.min(1, dt * 9);
    const far = e.mode === 'rods' ? 4.9 : car ? (e.rope.on ? 28 : 9.4) + Math.min(3.4, fast * 0.15) : 3.5 + Math.min(0.7, fast * 0.12);
    cam.far += (far - cam.far) * Math.min(1, dt * 3.2);
    if (jump) cam.far = cam.near = far;
    const [sn, cs, sp, cp] = [Math.sin(cam.yaw), Math.cos(cam.yaw), Math.sin(cam.pitch), Math.cos(cam.pitch)];
    const side = car || e.mode === 'rods' ? 0 : 0.52;
    const from = V(cam.at.x + cam.slip.x - cs * side, cam.at.y, cam.at.z + cam.slip.z + sn * side);
    const high = this.p.land.at;
    // Nothing solid between the eye and whoever is being followed
    const [cs2, sn2] = [Math.cos(e.car.turn) * 1.8, Math.sin(e.car.turn) * 1.8];
    const solid = car || e.mode === 'rods' ? this.p.land.solids : [...this.p.land.solids, { x: e.core.x, z: e.core.z, r: 1.0, high: 2.5 }, { x: e.car.x - sn2, z: e.car.z - cs2, x2: e.car.x + sn2, z2: e.car.z + cs2, r: 1.45, high: 3.7 }];
    const room = (yaw: number) => { const [s2, c2] = [Math.sin(yaw), Math.cos(yaw)]; for (let i = 1; i <= 8; i++) { const q = (cam.far * i) / 8; const [x, z, y] = [from.x - s2 * cp * q, from.z - c2 * cp * q, from.y + sp * q]; if (solid.some(s => outOf(s, x, z)[2] < 0.35 && (s.high === undefined || y < high(s.x, s.z) + s.high + 0.4) && y < high(s.x, s.z) + 13)) return Math.max(0.9, q - cam.far / 8); } return cam.far; };
    let d = room(cam.yaw);
    // Too close: then it looks down from above.
    if (e.mode === 'foot' && d < 2.8 && cam.calm > 0.6) cam.pitch += (0.72 - cam.pitch) * Math.min(1, dt * 3);
    cam.near += (d - cam.near) * Math.min(1, dt * (d < cam.near ? 14 : 3));
    d = cam.near;
    c.position.set(from.x - sn * cp * d, from.y + sp * d, from.z - cs * cp * d);
    const floor = high(c.position.x, c.position.z) + (car ? 0.7 : 0.35);
    cam.up += (Math.max(0, floor - c.position.y) - cam.up) * Math.min(1, dt * 12);
    c.position.y = Math.max(c.position.y + cam.up, floor - 0.1);
    c.lookAt(from.x + sn * 20 * cp, from.y - sp * 20 + (car ? 0.9 : 0.2), from.z + cs * 20 * cp);
    c.fov += ((car ? 52 + Math.min(12, fast * 0.42) : 50) - c.fov) * Math.min(1, dt * 3);
    c.near = car ? 0.5 : 0.15;
    c.updateProjectionMatrix();
    if (car && e.car.bump > 0.15) g.shake = Math.max(g.shake, e.car.bump * 1.4);
  }
  /** The lamps of the rover throw shadows, and so does the one on the helmet when the rover is far away. */
  private spots() {
    const { g, e, camp: m } = this;
    const { spot, spot2 } = g.engine;
    if (this.dawn >= 0) { spot.intensity = spot2.intensity = 0; return; }
    const car = m.rover.matrixWorld;
    const near = e.mode === 'car' || Math.hypot(e.foot.x - e.car.x, e.foot.z - e.car.z) < 70;
    const put = (s: THREE.SpotLight, a: THREE.Vector3, b: THREE.Vector3, power: number, angle: number, long: number, color: number) => { s.position.copy(a); s.target.position.copy(b); s.target.updateMatrixWorld(); s.intensity = power; s.angle = angle; s.distance = long; s.color.setHex(color); };
    const head = m.me.bones.head;
    const [ha, hb] = [V(0, 0.26, 0.2).applyMatrix4(head.matrixWorld), V(0, -0.55, 3).applyMatrix4(head.matrixWorld)];
    if (near) put(spot, V(0, 3.45, 1.9).applyMatrix4(car), V(0, 0.9, 34).applyMatrix4(car), 4600 * this.beam, 0.52, 190, 0xffe9c9);
    else put(spot, ha, hb, 130, 0.5, 45, 0xe8f1ff);
    if (e.mode === 'car') put(spot2, V(0, 1.7, 3.2).applyMatrix4(car), V(0, 0.5, 14).applyMatrix4(car), 420, 0.75, 70, 0xffe9c9);
    else if (near) put(spot2, ha, hb, 120 - 85 * this.kneel, 0.55, 45, 0xe8f1ff);
    else spot2.intensity = 0;
  }
  private weather(dt: number) {
    const { g, e } = this;
    const s = g.smoke;
    const eye = g.engine.camera.position;
    const k = this.storm;
    const r = () => s.chance();
    const gust = 1 + 0.35 * Math.sin(this.t * 0.5) * Math.sin(this.t * 0.23);
    s.wind.set(-(2.5 + k * 15) * gust, 0, (1.2 + k * 8) * gust);
    s.blow(eye, 0.1 + k * 1.5, dt);
    // Behind the wheels, and behind the sledge
    const c = e.car;
    const v = Math.abs(c.speed);
    if (v > 2.5 && c.ground && r() < dt * (4 + v * 1.1)) {
      const b = [Math.sin(c.turn), Math.cos(c.turn)];
      const side = r() < 0.5 ? 1.7 : -1.7;
      const at = -2.9 * Math.sign(c.speed);
      const [x, z] = [c.x + b[0] * at + b[1] * side, c.z + b[1] * at - b[0] * side];
      s.puff({ x, y: this.p.land.at(x, z) + 0.35, z, vx: b[0] * c.speed * 0.3 + (r() - 0.5) * 2, vz: b[1] * c.speed * 0.3 + (r() - 0.5) * 2, vy: 0.8 + r() * 1.6, size: 0.8 + r() * 0.8, grows: 1.5 + v * 0.07, thick: 0.1 + Math.min(0.24, v * 0.011), flat: 0.8, drag: 0.9, life: 2.2 + r() * 2 });
    }
    const w = Math.hypot(e.core.vx, e.core.vz);
    if (w > 1.5 && r() < dt * (3 + w)) s.puff({ x: e.core.x + (r() - 0.5) * 1.6, y: this.p.land.at(e.core.x, e.core.z) + 0.3, z: e.core.z + (r() - 0.5) * 1.6, vx: e.core.vx * 0.3, vz: e.core.vz * 0.3, vy: 0.6 + r(), size: 0.9 + r(), grows: 1.8, thick: 0.16 + r() * 0.1, flat: 0.7, drag: 0.9, life: 2.5 + r() * 2 });
    // The wreck still smokes.
    const at = this.camp.ember;
    const far = eye.distanceTo(at);
    if (far < 900 && this.dawn < 0) {
      const size = far > 250 ? 2.2 : 1;
      if (r() < dt * (far > 250 ? 1.4 : 5)) s.puff({ x: at.x + (r() - 0.5) * 6, y: at.y + 2.5 + r() * 2, z: at.z + (r() - 0.5) * 6, vy: 3.4 + r() * 2.4, size: (2.4 + r() * 2) * size, grows: 1.7 * size, thick: 0.34, flat: 1, drag: 0.16, life: 9 + r() * 5, dark: 0.85 });
      if (far < 250 && r() < dt * 9) s.puff({ x: at.x + (r() - 0.5) * 5, y: at.y + r() * 3, z: at.z + (r() - 0.5) * 5, vx: (r() - 0.5) * 2, vz: (r() - 0.5) * 2, vy: 2 + r() * 4, size: 0.05 + r() * 0.06, grows: 0, thick: 1, flat: 1, drag: 0.5, life: 1.6 + r() * 1.6, glow: 1 });
    }
    if (this.e.mode === 'foot' && this.e.foot.lands > 0.3) for (let i = 0; i < 5; i++) s.puff({ x: e.foot.x + (r() - 0.5) * 0.4, y: e.foot.y + 0.1, z: e.foot.z + (r() - 0.5) * 0.4, vx: (r() - 0.5) * 2.4, vz: (r() - 0.5) * 2.4, vy: 0.4, size: 0.25, grows: 0.8, thick: 0.2, flat: 0.5, drag: 1.4, life: 1.3 });
  }
  private noise(dt: number) {
    const { g, e } = this;
    const s = g.sound;
    const v = Math.abs(e.car.speed);
    const inside = e.mode === 'car';
    const near = inside ? 1 : clamp(1 - Math.hypot(e.foot.x - e.car.x, e.foot.z - e.car.z) / 30) * 0.4;
    const pull = e.rope.on ? 1.25 : 1;
    s.hold('motor', this.play || v > 0.1 ? near * (0.05 + Math.min(0.1, v * 0.006) * pull) : 0, 52 + v * 6.2 * pull);
    s.hold('grit', e.car.ground ? near * Math.min(0.16, v * 0.009) : 0, 500 + v * 30);
    s.hold('wind', (0.02 + this.storm * 0.2) * (inside ? 0.7 : 1) * (1 + 0.3 * Math.sin(this.t * 0.7)), 330 + this.storm * 260 + Math.sin(this.t * 0.4) * 60);
    s.hold('breath', this.play && !inside ? 0.05 + Math.min(0.05, Math.hypot(e.foot.vx, e.foot.vz) * 0.01) : 0);
    const k = e.n.plug === 'in' ? (e.n.start.on ? 1 : e.n.start.power) : 0;
    s.hold('hum', k * 0.09 * (this.film || e.mode !== 'car' ? 1 : 0.2), 48 + k * 26);
    if (e.mode === 'foot' && e.foot.ground && Math.floor(e.foot.steps) !== this.stride) { this.stride = Math.floor(e.foot.steps); if (this.play) s.step(0.6 + Math.hypot(e.foot.vx, e.foot.vz) * 0.12); }
    if (e.car.bump > 0.25 && this.drift <= 0) { s.thud(Math.min(1.2, e.car.bump * 1.6)); this.drift = 0.25; }
    if (e.core.bump > 0.35 && this.drift <= 0) { s.clank(e.core.bump); this.drift = 0.3; }
    this.drift -= dt;
    if (e.mode === 'rods' && !e.n.start.on && e.n.start.power > GREEN.to && Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) s.beep(1250, 0.05);
  }

  // ------------------------------------------------------------------ what stands on the glass
  private signs(o: ReturnType<typeof offer>) {
    const { g, e, p } = this;
    const { n } = e;
    const h = g.hud;
    const a = aim(e, p);
    const voice = this.told.has('voice') || g.radio.said.has('voice');
    const waits = n.park === 'waits' && voice;
    const y = p.land.at;
    const to = waits && e.mode === 'foot' && Math.hypot(e.foot.x - PARK.x, e.foot.z - PARK.z) < 70;
    const task = to ? 'toPark' : a.what === 'park' || (a.what === 'rover' && n.start.on) ? 'parkStill'
      : a.what === 'rover' ? (e.carry || e.rope.on || this.told.has('tail') ? 'back' : 'toRover')
      : a.what === 'core' ? (waits ? (Math.hypot(e.car.x - PARK.x, e.car.z - PARK.z) < 260 ? 'toPark' : 'two') : n.park === 'aboard' ? 'parkRides' : 'toTail')
      : a.what === 'bands' ? 'bands' : a.what === 'rope' ? (this.told.has('slipped') ? 'slipped' : 'rope') : a.what === 'hook' ? 'hook'
      : a.what === 'home' ? (waits ? 'homeTwo' : 'home') : a.what === 'cable' ? 'plug' : a.what === 'plug' ? 'connect' : a.what === 'rods' ? 'start' : 'warm';
    h.task(text(task));
    // Where to go
    const me = e.mode === 'car' ? e.car : e.foot;
    const say = (k: string, at: { x: number; z: number }, high: number, name: string, hot = false) => { const d = Math.hypot(at.x - me.x, at.z - me.z); if (d > 3.2) h.mark(k, { at: V(at.x, y(at.x, at.z) + high, at.z), label: d > 45 ? `${name} ${d > 950 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`}` : name, hot, always: true }); };
    if (waits) say('park', PARK, 3.4, text('parkMark'), n.air < 120);
    if (e.mode === 'car') {
      if (a.what === 'core') say('core', e.core, 4, text('reactor'));
      if (a.what === 'home') say('home', p.camp.ring, 3, text('homeMark'));
    } else if (e.mode === 'foot' && !to) {
      if (a.what === 'rover' || a.what === 'rope') say('aim', a.what === 'rope' ? a.at : e.car, a.what === 'rope' ? 1.6 : 4.2, text('roverMark'));
      if (a.what === 'bands' || a.what === 'hook' || a.what === 'plug') say('aim', a.at, a.what === 'bands' ? 1 : 2.9, a.what === 'bands' ? '' : text('reactor'));
      if (a.what === 'cable') say('aim', a.at, 1.6, text('cableMark'));
    }
    // What E does
    const words: Record<string, string> = { in: 'in', out: 'out', band: 'band', rope: 'takeRope', hook: 'doHook', park: 'help', cable: 'takeCable', plug: 'doPlug', far: 'far' };
    const quietOut = o?.what === 'out' && !['rover', 'bands', 'rope', 'cable', 'park'].includes(a.what) && !(a.what === 'core' && Math.hypot(e.car.x - e.core.x, e.car.z - e.core.z) < 22) && !(waits && Math.hypot(e.car.x - PARK.x, e.car.z - PARK.z) < 40);
    if (o && !quietOut && !g.auto) h.ask('E', text(words[o.what]), o.what === 'band' ? n.bands[o.band!] : undefined); else h.ask();
    // The keys: for a while after something has changed
    const now = `${e.mode}${g.auto}`;
    if (now !== this.was) { this.was = now; this.since = 0; }
    const auto: [string, string] = ['T', text(g.auto ? 'autoOn' : 'autoOff')];
    if (g.auto) h.keys([auto]);
    else if (e.mode === 'rods') h.keys([['W S', text('rods')], auto]);
    else if (e.mode === 'car') h.keys([['W A S D', text('drives')], ['Space', text('brakes')], ['R', text('stuckKey')], auto]);
    else h.keys([['W A S D', text('walk')], ['Shift', text('runs')], ['Space', text('jumps')], ['Mouse', text('looks')], auto]);
    // Numbers
    const list: Parameters<typeof h.side>[0] = [];
    if (!n.start.on) list.push(n.warm > 0 ? [text('warmth'), clock(n.warm), n.warm < 90 ? 'bad' : n.warm < 200 ? 'warn' : '', n.warm / n.had] : [text('frost'), `${crew.cold.length - n.dead.length} alive`, 'bad']);
    if (waits) list.push([text('airLeft'), clock(n.air), n.air < 90 ? 'bad' : n.air < 180 ? 'warn' : '', n.air / COLD.air]);
    if (e.rope.on) list.push([text('ropeBar'), e.rope.stretch > 0.72 ? 'slipping' : e.rope.stretch > 0.45 ? 'tight' : 'holds', e.rope.stretch > 0.72 ? 'bad' : e.rope.stretch > 0.45 ? 'warn' : '', e.rope.stretch]);
    h.side(list);
    h.alarm(e.rope.on && e.rope.stretch > 0.72 ? text('slowly') : this.told.has('stuck') && this.since < 3 ? text('stuck') : undefined);
    if (e.mode === 'rods' && !n.start.on) this.gauge(n); else h.lines('');
  }
  /** The needle of the reactor. */
  private gauge(n: Night) {
    const s = n.start;
    const [x, y, r] = [innerWidth * 0.76, innerHeight * 0.62, Math.min(118, innerHeight * 0.17)];
    const at = (v: number, q: number) => { const a = (-115 + (clamp(v / 1.4) * 230)) * (Math.PI / 180); return `${(x + Math.sin(a) * q).toFixed(1)} ${(y - Math.cos(a) * q).toFixed(1)}`; };
    const arc = (a: number, b: number, q: number) => `M${at(a, q)}A${q} ${q} 0 ${(b - a) / 1.4 * 230 > 180 ? 1 : 0} 1 ${at(b, q)}`;
    const inside = s.power > GREEN.from && s.power < GREEN.to;
    let svg = `<path d="${arc(0, 1.4, r)}" fill="none" stroke="rgba(8,6,5,.55)" stroke-width="20"/><path d="${arc(0, 1.4, r)}" fill="none" stroke="#efe9df" stroke-width="3" opacity=".5"/><path d="${arc(GREEN.from, GREEN.to, r)}" fill="none" stroke="#7fd48a" stroke-width="${inside ? 13 : 9}"/><path d="${arc(GREEN.trip, 1.4, r)}" fill="none" stroke="#ff4a30" stroke-width="9"/>`;
    svg += `<path d="M${at(s.power, r * 0.2)}L${at(s.power, r * 1.12)}" stroke="${s.rest > 0 ? '#ff4a30' : inside ? '#bdf5c4' : '#efe9df'}" stroke-width="3.5"/>`;
    svg += `<text x="${x}" y="${y + 24}" text-anchor="middle" fill="#efe9df" font-size="12" letter-spacing="1.5">${s.rest > 0 ? `SHUT DOWN ${Math.ceil(s.rest)}` : text('power').toUpperCase()}</text>`;
    // How long it has been in the green
    svg += `<path d="M${x - 60} ${y + 36}h120" stroke="#efe9df" stroke-width="3" opacity=".25"/><path d="M${x - 60} ${y + 36}h${(120 * clamp(s.held / GREEN.hold)).toFixed(1)}" stroke="#7fd48a" stroke-width="3"/>`;
    // The rods
    svg += `<path d="M${x + r + 36} ${y - r}v${r + 36}" stroke="#efe9df" stroke-width="3" opacity=".25"/><path d="M${x + r + 36} ${y + 36}v${(-(r + 36) * s.rods).toFixed(1)}" stroke="#9fe0ff" stroke-width="3"/>`;
    this.g.hud.lines(svg);
  }
}
export { REST, NOSE, TAIL, lost };
