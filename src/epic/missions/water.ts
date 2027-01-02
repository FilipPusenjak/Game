// The water: two kilometres down into the canyon, through the ground to the ice, and out again before the sun brings the wall down.
import * as THREE from 'three';
import { LIGHTS, U } from '../air';
import { Chase } from '../chase';
import crew from '../data/crew.json';
import type { Lamp } from '../engine';
import { text, type Game, type Mission } from '../game';
import { Doing } from '../doing';
import { clock } from '../hud';
import { clamp, mix, smooth } from '../noise';
import { along, bedFor, CARVING, carved, EDGE, END, freeOf, ICE, iceAt } from '../rules/deep';
import { DRILL, PUMP, soilAt } from '../rules/drill';
import { Around } from '../rules/field';
import { newFoot } from '../rules/foot';
import { LEDGES } from '../rules/hang';
import type { Land } from '../rules/land';
import { act, castOf, CLOCK, daysOf, deep, doorOf, helper, jointOf, mark, newWater, offer, placeOf, REST, ROPED, RUN, tanks, type Cast, type Event, type Moves, type Place, type Water as W } from '../rules/water';
import type { Scene } from '../script';
import { Below } from './below';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const nameOf = (id: string) => crew.resolute.find(p => p.id === id)?.name ?? id;
/** The light of the morning, by the height of the sun. */
const SUNS = [LIGHTS.break, LIGHTS.early, LIGHTS.morning, LIGHTS.day];
export type Why = 'rope' | 'gully' | 'floor' | 'buried' | 'race' | 'up';

export class Water implements Mission {
  mouse = true;
  e: W;
  p: Place;
  below: Below;
  onDone?: () => void;
  /** the player has lost, and can go on from "again" */
  onLost?: (why: Why, again: W) => void;
  private safe: W;
  private cast: Cast;
  private play = false;
  /** the rules run on in the film, but nothing can happen */
  private coast = false;
  private done = false;
  private t = 0;
  private cam: Chase;
  private film?: { t: number; show: (t: number, c: THREE.PerspectiveCamera) => void; stand?: Parameters<Below['show']>[1]['stand']; car?: { x: number; z: number; turn: number }; pulls?: number };
  private skip = false;
  private high: number;
  private kneel = 0;
  private up = 0;
  private raise = 0;
  private told = new Set<string>();
  private doing = new Doing();
  private since = 0;
  private was = '';
  private stride = 0;
  private quiet = 0;
  private fresh = 0;
  private echo: number[] = [];
  private walked = 0;
  private wait = 0;
  private ahead = 0;
  /** where the camera on the rope looks, as the mouse has turned it */
  private turn = { yaw: 0, pitch: 0, calm: 9 };
  private at = V();
  private to = V();
  /** how many people there were before */
  private before: string[];
  constructor(private g: Game, from?: W) {
    const e = g.engine;
    e.relief.pads = [];
    e.ground.pads(CARVING);
    e.stones.free = freeOf; e.stones.reset();
    const high = (x: number, z: number) => e.relief.height(x, z, 0.25);
    const around = new Around((x, z, f) => e.relief.height(x, z, f), freeOf);
    const land: Land = { at: high, stones: (x, z, k) => around.near(x, z, k), solids: [] };
    this.p = placeOf(land);
    this.before = g.kept.night?.dead ?? [];
    this.cast = from?.cast ?? castOf(this.before);
    this.e = this.safe = from ?? newWater(this.p, this.cast);
    this.high = this.e.high;
    this.below = new Below(e.scene, high, g.smoke);
    this.cam = new Chase(high);
    g.radio.cast = { ...this.cast };
    for (const id of [...this.before, ...this.e.dead]) g.radio.silent.add(id);
    e.air.set(LIGHTS.break, e.lit.dawn);
    e.air.rises(e.rise);
    e.lens.glow = 0.08;
    g.blink(true);
    g.hud.show(true);
    if (from) g.teller.run(this.again()); else g.teller.run(this.opening());
  }
  leave() {
    const { g } = this;
    this.below.clear();
    U.uFog.value.z = 0; U.uFrost.value = 0;
    g.engine.air.rises();
    g.engine.relief.pads = [];
    g.engine.ground.pads();
    g.engine.stones.free = () => true;
    g.engine.stones.reset();
    g.engine.lens.glow = 0.05;
  }
  get people() { return crew.resolute.length + 1 + (this.g.kept.night?.park ? 1 : 0) - this.before.length - this.e.dead.length; }

  // ------------------------------------------------------------------ the story
  /** One picture of the film. It ends after so many seconds, or with Enter. */
  private *shot(seconds: number, show: (t: number, c: THREE.PerspectiveCamera) => void, more: Partial<NonNullable<Water['film']>> = {}): Scene {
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
    const { g } = this;
    const h = this.p.land.at;
    const E = EDGE;
    const car = { x: E.x, z: E.z + 7.5, turn: Math.PI };
    g.sound.play('space', 0.45);
    yield 0.2;
    g.teller.run((function* (): Scene { yield 1.6; g.hud.caption('The water', 'The edge of the canyon, minus ninety degrees'); yield 4; g.hud.caption(); yield g.radio.say('water'); })());
    yield* this.shot(13.5, (t, c) => { const q = smooth(0, 15, t); const [x, z] = [E.x + mix(15, 11.5, q), E.z + mix(25, 22, q)]; c.position.set(x, h(x, z) + mix(2.6, 2.1, q), z); c.fov = 47; c.lookAt(E.x - 9, mix(-1, -4, q), E.z - 32); }, { car });
    if (!this.skip) {
      yield* g.black(0.4);
      yield* this.shot(40, (t, c) => { const q = smooth(0, 16, t); const [x, z] = [E.x - 11.5 + q * 1.5, E.z + mix(6.4, 4.6, q)]; c.position.set(x, h(x, z) + mix(2.6, 4.4, q), z); c.fov = 62; c.lookAt(E.x + 12, mix(-34, -58, q), E.z - 54); if (t > 3 && g.radio.quiet) this.skip = true; }, { car });
    }
    if (!g.radio.quiet) g.radio.clear();
    g.radio.cast = { ...this.cast };
    g.hud.caption();
    yield* g.black(0.4);
    this.film = undefined;
    this.play = true;
    this.turn.calm = 9;
    g.sound.play('night', 0.45);
    this.cut();
    yield* g.clear(0.6);
    g.radio.say('rope', { once: true });
  }
  /** After a mistake it goes on from the last safe place. */
  private *again(): Scene {
    const { g, e } = this;
    this.play = true;
    this.up = this.raise = e.part === 'drill' || e.part === 'pump' ? 1 : 0;
    g.sound.play(({ rope: 'night', gully: 'night', floor: 'deep', drill: 'deep', pump: 'deep', race: 'fall', up: 'late' } as Record<string, string>)[e.part] ?? 'night', e.part === 'race' ? 0.9 : 0.5);
    for (const k of ['rope', 'shelf', 'radar', 'floor', 'pumps', 'gully']) g.radio.said.add(k);
    this.below.whole(e.pump.litres);
    yield 0.1;
    this.cut();
    yield* g.clear(0.8);
  }
  /** The camera jumps to where it belongs in this part. */
  private cut() {
    const { e } = this;
    this.cam.jump(e.mode === 'foot' ? this.toHole() : e.car.turn, 0.2);
    this.fresh = 2;
    this.camera(0.016);
    this.g.engine.camera.updateMatrixWorld();
    this.g.engine.cut();
  }
  /** Which way the hole is from where the player stands. */
  private toHole() { const c = this.e.car; const f = this.e.foot; return Math.atan2(c.x - Math.sin(c.turn) * 4 - f.x, c.z - Math.cos(c.turn) * 4 - f.z); }
  /** The mast of the drill stands up. */
  private *mast(): Scene {
    const { g } = this;
    this.play = false;
    this.quietHud();
    this.raise = 1;
    g.sound.clank(0.6);
    yield 0.6; g.sound.hold('motor', 0.09, 90);
    yield 2.5; g.sound.clank(1); g.shake = 0.25; g.sound.hold('motor', 0);
    yield 0.4;
    this.play = true;
    this.since = 0;
    yield g.radio.say('drills', { once: true });
  }
  private *falls(): Scene {
    const { g, e } = this;
    this.play = false;
    this.quietHud();
    g.radio.say('slide', { now: true });
    const h = this.p.land.at;
    // The rover comes towards the eye, and behind it the wall lets go. The computer drives for these few seconds.
    const x0 = e.car.x;
    const ahead = bedFor(x0 + 72, e.car.z, 0, true);
    const from = V(ahead.x, h(ahead.x, ahead.z - 9) + 2.4, ahead.z - 9);
    this.coast = true;
    this.crumble(from, 7, 1.6);
    g.sound.boom(1.3); g.shake = 0.9;
    this.film = { t: 0, show: (t, c) => { const q = this.below.rover.position; c.position.copy(from); c.fov = 52; c.lookAt(V(x0 - 20, h(x0, -4130) + 10, -4130).lerp(V(q.x, q.y + 14, q.z), mix(0.7, 0.86, smooth(0, 4, t)))); } };
    this.film.show(0, g.engine.camera); g.engine.camera.updateMatrixWorld(); g.engine.cut();
    yield 0.8; g.sound.boom(1); g.shake = 1; this.crumble(from, 12, 2.3);
    yield 1.1; g.sound.boom(1.1); g.shake = 1; this.crumble(from, 10, 2.6);
    yield 2.3;
    this.film = undefined; this.coast = false;
    this.play = true;
    g.sound.play('fall', 0.95);
    this.cut();
  }
  /** The wall lets go in many places that one can see from "from", in the picture of the film. */
  private crumble(from: THREE.Vector3, places: number, size: number) {
    const { below } = this;
    const r = () => this.g.smoke.chance();
    for (let i = 0, n = 0; i < 90 && n < places; i++) { const p = below.seen(from, -Math.PI / 2 + 0.05 + r() * 0.85, r() * 0.22, 60, 330, 0.5); if (!p || Math.hypot(p.x - this.e.car.x, p.z - this.e.car.z) < 34) continue; n++; below.breaks(p, 4, size, 0.9); for (let k = 0; k < 4; k++) below.dust(p.x + (r() - 0.5) * 20, p.y + r() * 9, p.z + (r() - 0.5) * 20, 9 + r() * 14, 0.6, 4, -4 - r() * 6, 7); }
  }
  private *upAgain(): Scene {
    const { g, e } = this;
    const h = this.p.land.at;
    this.play = false;
    this.quietHud();
    const rides = e.with === 'rides';
    const long = carved.long[0];
    // Backwards up the gully, as the rope pulls it: so far along, and its front looks down.
    const on = (s: number) => { const q = along(s); return { x: q.x, z: q.z, turn: q.turn }; };
    const side = (s: number, off: number, up: number) => { const q = along(s, off); return V(q.x, h(q.x, q.z) + up, q.z); };
    yield* g.black(0.35);
    g.sound.play('grief', 0.3);
    g.radio.say(rides ? 'atRope' : 'atRopeAlone', { now: true });
    // ---- the end of the rope: somebody hooks it on
    const start = long - 30;
    const car = on(start);
    const b = [Math.sin(car.turn), Math.cos(car.turn)];
    const me = { ...newFoot(car.x - b[0] * 4.15 + b[1] * 0.5, car.z - b[1] * 4.15 - b[0] * 0.5, car.turn, this.p.land) };
    let bites = false;
    yield* this.shot(rides ? 4.6 : 4.2, (t, c) => {
      const q = smooth(0, 5, t);
      c.position.set(car.x - b[0] * mix(6.6, 6.1, q) + b[1] * mix(3.6, 3.2, q), 0, car.z - b[1] * mix(6.6, 6.1, q) - b[0] * mix(3.6, 3.2, q)); c.position.y = h(c.position.x, c.position.z) + 1.25;
      c.fov = 50; c.lookAt(car.x - b[0] * 3.1, h(car.x, car.z) + 1.25, car.z - b[1] * 3.1);
      if (t > 2.7 && !bites) { bites = true; g.sound.clank(1.1); g.shake = 0.2; }
    }, { car, stand: { me, does: 'kneels' }, pulls: start });
    yield* g.black(0.3);
    // ---- the winch pulls
    g.sound.hold('motor', 0.1, 70);
    let s = long - 260;
    const eye = side(s - 46, 0.9, 3.4);
    const f1: NonNullable<Water['film']>['show'] = (t, c) => { s = long - 260 - t * 4.6; Object.assign(this.film!, { car: on(s), pulls: s }); const q = this.below.rover.position; c.position.copy(eye); c.fov = 50; c.lookAt(q.x, q.y + 1.6, q.z); };
    yield* this.shot(6.5, f1, { car: on(s), pulls: s });
    yield* g.black(0.5);
    g.sound.still();
    yield () => g.radio.quiet;
    // ---- three hours later, where the wall begins
    this.high = e.high;
    g.smoke.clear(); this.below.reset(); this.below.whole(e.pump.litres);
    g.sound.play('late', 0.5);
    g.sound.hold('motor', 0.1, 70);
    // Out of the gully and up against the wall, until it begins to hang.
    const way = (t: number) => { const k = clamp(t / 8); const s = 30 * (1 - k); const q = along(Math.max(1, s)); const z = Math.max(q.z, mix(q.z, EDGE.z - 203, smooth(0.55, 1, k))); return { x: mix(q.x, e.hang.x, smooth(0.5, 1, k)), z, turn: mix(q.turn, Math.PI, smooth(0.4, 1, k)) }; };
    const from = side(36, -0.8, 7);
    g.teller.run((function* (): Scene { yield 0.5; g.hud.caption('Three hours later', 'The foot of the wall'); yield 4; g.hud.caption(); })());
    yield* this.shot(8.4, (t, c) => { Object.assign(this.film!, { car: way(t) }); const q = this.below.rover.position; const k = smooth(0, 9, t); c.position.copy(from); c.fov = 54; c.lookAt(q.x, q.y + mix(2.5, 11, k), q.z); }, { car: way(0) });
    g.hud.caption();
    g.sound.hold('motor', 0);
    yield* g.black(0.5);
    this.film = undefined;
    this.below.reset(); this.below.whole(e.pump.litres);
    this.safe = mark(this.e); this.e = this.safe;
    this.play = true;
    this.turn.calm = 9;
    this.cut();
    yield* g.clear(0.9);
    g.radio.say(tanks(this.e) > 1.05 ? 'upHeavy' : 'upLight', { once: true });
  }
  private *top(): Scene {
    const { g, e } = this;
    const h = this.p.land.at;
    const E = EDGE;
    this.play = false;
    this.quietHud();
    const litres = Math.round(e.pump.litres);
    g.save({ water: { litres, dead: e.dead }, dark: undefined });
    // ---- the last pull: over the edge, and onto the plain
    const over = (t: number) => { const k = smooth(0.2, 6.4, t); return { x: mix(e.hang.x, E.x, smooth(0, 0.5, k)), z: E.z + mix(-3.4, 8.2, k), turn: Math.PI }; };
    const eye = V(E.x + 9.4, h(E.x + 9.4, E.z + 10.5) + 1.5, E.z + 10.5);
    let [lands, puffs] = [false, 0];
    yield* g.black(0.3);
    g.sound.hold('motor', 0.14, 62);
    yield* this.shot(7.6, (t, c) => {
      Object.assign(this.film!, { car: over(t) });
      const q = this.below.rover.position; const k = smooth(0, 7, t);
      c.position.copy(eye).add(V(k * 1.2, k * 0.4, k * 2.5)); c.fov = 50; c.lookAt(mix(q.x, E.x, 0.5), Math.max(q.y, E.h - 3) + 1.4, q.z - 1 + k);
      // Its belly comes down on the plain.
      if (t > 3.5 && !lands) { lands = true; g.sound.thud(1.1); g.shake = 0.35; }
      if (t > 0.6 && t < 6 && t - puffs > 0.16) { puffs = t; const r = () => g.smoke.chance() - 0.5; this.below.dust(E.x + r() * 4, E.h + 0.4, E.z - 0.5 + r() * 3, 0.9 + r() * 0.5, 0.3, 0, -1, 2.4); }
      if (t > 6.3) g.sound.hold('motor', 0);
    }, { car: over(0) });
    g.sound.hold('motor', 0);
    yield* g.black(0.6);
    g.radio.clear(); g.radio.cast = { ...this.cast }; for (const id of [...this.before, ...e.dead]) g.radio.silent.add(id);
    g.sound.still();
    g.sound.play('dawn', 0.7);
    this.below.reset();
    if (litres < PUMP.tank) this.below.tanks[0].visible = true;
    const stand = (x: number, z: number, turn: number) => ({ ...newFoot(E.x + x, E.z + z, turn, this.p.land) });
    const people = { me: stand(-12, 4.4, 2.92), guide: e.with === 'rides' ? stand(-13.9, 4.9, 3.2) : undefined };
    const car = { x: E.x + 1.5, z: E.z + 9.5, turn: Math.PI - 0.25 };
    yield* this.shot(60, (t, c) => { const q = smooth(0, 24, t); const [x, z] = [E.x - 15 + q * 1.5, E.z + mix(11, 15, q)]; c.position.set(x, h(x, z) + mix(1.7, 3.6, q), z); c.fov = 56; c.lookAt(E.x - 2 + q * 8, mix(-5, -14, q), E.z - 40); if (t > 7 && g.radio.quiet && this.told.has('last')) this.skip = true; if (t > 2 && !this.told.has('top')) { this.told.add('top'); g.teller.run(this.words(litres)); } }, { car, stand: people });
    yield 1.5;
    yield* g.black(2.2);
    this.done = true;
    this.onDone?.();
  }
  private *words(litres: number): Scene {
    const { g, e } = this;
    const names = { litres: `${litres}`, days: `${daysOf(litres, this.people)}` };
    yield g.radio.say(litres >= 1.95 * PUMP.tank ? 'topFull' : litres >= 0.95 * PUMP.tank ? 'topHalf' : 'topLittle', { names });
    for (const id of e.dead) { yield 0.8; yield g.radio.say('topLost', { names: { name: nameOf(id) } }); }
    yield 1.6;
    yield g.radio.say('brown');
    yield 1.5;
    this.told.add('last');
  }
  private *lost(why: Why): Scene {
    const { g } = this;
    this.play = false;
    this.quietHud();
    g.sound.boom(1); g.shake = 1;
    g.sound.play('grief', 0.5);
    yield 1;
    yield* g.black(1.2);
    g.sound.still();
    yield 0.4;
    this.onLost?.(why, { ...this.safe, dead: this.safe.dead });
  }
  private quietHud() { const h = this.g.hud; h.lines(''); h.keys(); h.ask(); h.task(); h.side([]); h.alarm(); }

  // ------------------------------------------------------------------ the rules
  private moves(): Moves {
    const k = this.g.keys;
    if (this.g.auto) return helper(this.e, this.p, this.t);
    const [a, s] = [k.ahead, k.side];
    const d = Math.hypot(a, s) || 1;
    const [sn, cs] = [Math.sin(this.cam.yaw), Math.cos(this.cam.yaw)];
    const space = k.down.has('space');
    // The camera on the rope looks at the wall, so its right is the other side of the world.
    return { ...REST, go: { x: (a * sn - s * cs) / d, z: (a * cs + s * sn) / d, run: k.down.has('shift'), jump: space }, drive: { ahead: a, side: s, burn: space }, ropes: { down: this.e.part === 'up' ? -a : a, side: -s, kick: space }, bit: a, use: k.down.has('e'), press: k.hit.delete('e'), rescue: k.hit.delete('r') };
  }
  step(dt: number) {
    if (this.done) return;
    this.t += dt;
    if (this.coast) { const w = this.e; const [e] = act(w, helper(w, this.p, this.t), this.p, dt); this.e = { ...e, slide: { ...w.slide, at: e.car.x - RUN.soon }, hull: w.hull, left: w.left, rolling: [], next: w.next, part: w.part }; }
    if (!this.play) return;
    const was = this.e;
    const [e, list] = act(was, this.doing.pass(this.moves(), offer(was)?.what, was.foot, was.car, () => undefined, dt), this.p, dt);
    this.e = e;
    for (const x of list) this.happens(x, was);
    if (e.part !== was.part && e.part !== 'up' && e.part !== 'done') { this.safe = mark(e); this.e = this.safe; this.since = 0; }
    this.tells(was);
  }
  /** Things that somebody says when one comes past a place or a time. */
  private tells(was: W) {
    const { g, e } = this;
    const once = (k: string, if1: boolean, names?: Record<string, string>) => { if (if1 && !g.radio.said.has(k)) g.radio.say(k, { once: true, names }); };
    if (e.part === 'rope') once('swing', deep(e) > 150 && g.radio.quiet);
    if (e.part === 'gully') {
      const s = carved.near(e.car.x, e.car.z)?.s ?? 0;
      once('gully', s > 90 && g.radio.quiet); once('bend', s > 900 && g.radio.quiet); once('fog', e.car.y < -1560);
    }
    if (e.part === 'floor') {
      const d = Math.hypot(e.car.x - ICE.x, e.car.z - ICE.z);
      once('nearIce', d < 230);
      this.walked += Math.abs(e.car.speed) / 60;
      if (this.walked > 2) { this.walked = 0; this.echo.push(iceAt(e.car.x, e.car.z)); if (this.echo.length > 80) this.echo.shift(); }
      if (g.keys.down.has('e') && offer(e)?.what === 'deeper') once('deepIce', true);
    }
    if (e.part === 'pump') {
      const t = e.pump.litres;
      once('talk1', t > 130 && e.pump.ice < 0 && g.radio.quiet && e.with === 'works'); once('talk2', t > 520 && e.pump.ice < 0 && g.radio.quiet && e.with === 'works');
      if (e.mode === 'car' && e.with === 'runs' && Math.abs(e.car.speed) > 2.5) once('wait', true);
    }
    if (e.part === 'floor' || e.part === 'drill' || e.part === 'pump') { if (e.left < 62 && was.left >= 62) { once('stones', true); g.sound.play('late', 0.6); } }
    if (e.part === 'race' && e.slide.on && e.car.x - e.slide.at < 42) once('close', e.with === 'rides');
  }
  private happens(x: Event, was: W) {
    const { g, e, below } = this;
    const say = (k: string, how = {}) => g.radio.say(k, { once: true, ...how });
    switch (x) {
      case 'bump': { const hard = was.hull - e.hull; g.shake = Math.max(g.shake, Math.min(1, 0.15 + hard * 0.05)); if (this.quiet <= 0) { g.sound.thud(Math.min(1.3, 0.35 + hard * 0.07)); if (hard > 5) g.sound.clank(0.9); this.quiet = 0.2; } break; }
      case 'stone': g.shake = 1; g.sound.thud(1.3); g.sound.clank(1.3); break;
      // It breaks out of the wall with a cloud and a crack, so that one looks up in time.
      case 'rolls': { const q = e.rolling.at(-1)!; const y = this.p.land.at(q.x, q.z); for (let i = 0; i < 7; i++) below.dust(q.x + (g.smoke.chance() - 0.5) * 9, y + g.smoke.chance() * 6, q.z + (g.smoke.chance() - 0.5) * 9, 4 + g.smoke.chance() * 6, 0.6, 0, -4, 4); below.breaks(V(q.x, 0, q.z), 3, 0.6, 0.8); g.sound.thud(0.8); break; }
      case 'shower': g.sound.alarm(); if (!g.radio.said.has('shower')) say('shower', { now: true }); else if (e.shower === 3) say('shower2'); break;
      case 'ledge': say('ledge'); break;
      case 'foot': g.sound.ping(); say('shelf', { now: true }); this.cam.jump(Math.PI, 0.3); break;
      case 'floor': say('floor'); say('radar'); g.sound.play('deep', 0.5); this.echo = []; g.teller.run((function* (): Scene { g.hud.caption('The floor', 'Two kilometres below the edge'); yield 4; g.hud.caption(); })()); break;
      case 'drills': g.teller.run(this.mast()); break;
      case 'jam': g.sound.clank(1.1); g.sound.alarm(); g.shake = 0.4; say('jam'); break;
      case 'loose': g.sound.clank(0.5); break;
      case 'gas': g.sound.alarm(); say('gas', { now: true }); break;
      case 'vented': g.sound.whoosh(0.9); this.gas(0.7); say('vented'); break;
      case 'blown': g.sound.boom(0.8); g.shake = 1; this.gas(1.6); say('blown', { now: true }); break;
      case 'ice': g.sound.ping(); say('ice', { now: true }); break;
      case 'deep': g.sound.light(); break;
      case 'pumps': say(e.with === 'works' ? 'pumps' : 'pumpsAlone', { now: true }); this.cam.jump(this.toHole(), 0.2); this.fresh = 1; break;
      case 'froze': g.sound.beep(520, 0.07, 0.3); if (!g.radio.said.has('froze')) say('froze'); break;
      case 'thawed': g.sound.ping(); break;
      case 'one': g.sound.ping(); say('one', { names: { days: `${daysOf(PUMP.tank, this.people)}` } }); break;
      case 'full': g.sound.ping(); say('full', { now: true }); break;
      case 'in': case 'out': g.sound.clank(0.5); g.sound.thud(0.3); this.cam.calm = 9; break;
      case 'aboard': g.sound.clank(0.5); say('aboardWater'); break;
      case 'hose': g.sound.clank(0.8); g.sound.whoosh(0.4); this.raise = 0; break;
      case 'slide': if (e.part === 'race') g.teller.run(this.falls()); else { g.sound.boom(1.2); g.shake = 1; g.sound.play('fall', 0.95); say('slide', { now: true }); this.wait = 0; } break;
      case 'left': g.radio.silent.add(this.cast.guide!); g.radio.say('leftBehind', { now: true, names: { name: nameOf(this.cast.guide!) } }); break;
      case 'buried': case 'wreck': g.teller.run(this.lost(x === 'buried' ? 'buried' : e.part as Why)); break;
      case 'rope': g.teller.run(this.upAgain()); break;
      case 'bolt': g.sound.clank(1.4); g.sound.alarm(); g.shake = 0.5; g.radio.say(e.bolts > 1 ? 'bolt2' : 'bolt1', { now: true }); break;
      case 'torn': g.sound.boom(0.6); g.sound.clank(1.5); g.shake = 1; g.radio.say('torn', { now: true, names: { name: nameOf(this.cast.rig) } }); if (was.pump.litres > e.pump.litres) below.drop(); g.sound.play('grief', 0.6); g.teller.run((function* (id: string): Scene { yield 2; g.radio.silent.add(id); })(this.cast.rig)); break;
      case 'dropped': g.sound.clank(1.2); below.drop(); say('dropped'); break;
      case 'top': g.teller.run(this.top()); break;
      case 'rescued': g.hud.alarm(text('stuck')); g.sound.beep(600); break;
    }
  }
  /** Old air comes up beside the pipe. */
  private gas(k: number) { const s = this.g.smoke; const r = () => s.chance(); const p = V(-0.35, 0.3, -4.05).applyMatrix4(this.below.rover.matrixWorld); for (let i = 0; i < 40 * k; i++) s.puff({ x: p.x, y: p.y, z: p.z, vx: (r() - 0.5) * 5, vz: (r() - 0.5) * 5, vy: 5 + r() * 15 * k, size: 0.5, grows: 1.8, thick: 0.3, flat: 1, drag: 1.2, life: 1.6 + r() * 2, dark: -0.6 }); }

  // ------------------------------------------------------------------ the picture
  show(dt: number) {
    const { g, e } = this;
    const c = g.engine.camera;
    this.since += dt;
    this.quiet -= dt;
    if (g.keys.hit.has('t') && this.play) { g.auto = !g.auto; g.sound.beep(g.auto ? 1100 : 760); this.was = ''; }
    if (g.keys.hit.has('enter')) this.skip = true;
    const busy = this.play && e.mode === 'foot' && offer(e)?.what === 'thaw' && (g.auto || g.keys.down.has('e'));
    this.kneel = clamp(this.kneel + (busy ? dt : -dt) * 4);
    this.up = clamp(this.up + clamp(this.raise - this.up, -dt / 3, dt / 3));
    this.light(dt);
    if (this.film) { if (g.engine.ready) this.film.t += dt; this.film.show(this.film.t, c); c.near = 0.3; c.updateProjectionMatrix(); } else this.camera(dt);
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const lamps: Lamp[] = [];
    const lit = this.lit;
    this.below.doing = this.doing;
    this.below.beam += ((e.mode === 'car' && !this.film ? 1 : 0.3) - this.below.beam) * Math.min(1, dt * 2.5);
    this.below.show(e, { t: this.t, dt, eye: c.position, kneel: this.kneel, lamps, lit, thick: 0.02 + U.uFog.value.z * (c.position.y > -2000 && c.position.y < -1600 ? 9 : 2.5), up: this.up, car: this.film?.car, stand: this.film?.stand, pulls: this.film?.pulls });
    g.engine.lamps = lamps;
    this.spots(lit);
    this.weather(dt);
    this.noise();
    const at = this.film ? (this.film.car ? this.below.rover.position.clone() : c.position) : this.below.rover.position.clone();
    // Whoever drives sees further ahead than behind, and the shadows have to be there before one comes.
    if (!this.film && e.mode === 'car' && e.part !== 'rope' && e.part !== 'up') at.copy(this.below.rover.position).add(V(Math.sin(e.car.turn), 0, Math.cos(e.car.turn)).multiplyScalar(20));
    g.engine.shade.at.copy(e.mode === 'foot' && !this.film ? V(e.foot.x, e.foot.y, e.foot.z) : at);
    g.engine.shade.wide = this.film ? (this.film.car ? 40 : 160) : e.part === 'rope' || e.part === 'up' ? 46 : e.mode === 'foot' ? 34 : 58;
    if (this.play) this.signs();
  }
  /** How much one needs lamps. */
  private get lit() { return clamp(mix(1, 0, smooth(6, 15, this.high)) + (this.g.engine.camera.position.y < -1700 ? 0.6 * smooth(0.001, 0.008, U.uFog.value.z) : 0)); }
  private light(dt: number) {
    const a = this.g.engine.air;
    const e = this.e;
    this.high += (e.high - this.high) * Math.min(1, dt * 2);
    const h = clamp(this.high, LIGHTS.break.high, LIGHTS.day.high);
    let i = 0;
    while (i < SUNS.length - 2 && h > SUNS[i + 1].high) i++;
    a.fade(SUNS[i], SUNS[i + 1], clamp((h - SUNS[i].high) / (SUNS[i + 1].high - SUNS[i].high)));
    // The sun burns the fog away.
    U.uFog.value.set(-1960, -1640, mix(0.012, 0.0011, smooth(6.6, 9.9, h)) * smooth(20, 13, h), 22);
    U.uFrost.value = smooth(18, 9, h);
    const y = this.g.engine.camera.position.y;
    const under = smooth(-1640, -1960, y) * smooth(0, 0.01, U.uFog.value.z);
    this.g.engine.scene.environmentIntensity = a.light.fill * mix(1, 1.75, under);
  }
  private camera(dt: number) {
    const { g, e, cam, p } = this;
    const c = g.engine.camera;
    const look = g.keys.look;
    if (e.part === 'rope' || e.part === 'up') {
      const up = e.part === 'up';
      const q = this.turn;
      if (look.x || look.y) { q.calm = 0; q.yaw = clamp(q.yaw - look.x * 0.0021 * g.kept.mouse, -1.9, 0.45); q.pitch = clamp(q.pitch + look.y * 0.0018 * g.kept.mouse, -0.9, 0.7); } else if ((q.calm += dt) > 1.6) { const k = Math.min(1, dt * 1.2); q.yaw -= q.yaw * k; q.pitch -= q.pitch * k; }
      const h = e.hang;
      // It hangs in the air in front of the wall, and looks where the way goes.
      const a = 0.85 + q.yaw;
      const far = 23;
      const from = V(h.x - Math.sin(a) * far, h.y + (up ? -7 : 12) + q.pitch * 15, h.z - Math.cos(a) * far);
      from.y = Math.max(from.y, p.land.at(from.x, from.z) + 2.5);
      for (const n of p.noses) { const d = V(from.x - n.x, from.y - n.high!, from.z - n.z); const r = n.r + 4; if (d.length() < r) from.copy(V(n.x, n.high!, n.z)).addScaledVector(d.normalize(), r); }
      const at = V(h.x + Math.sin(a) * 2, h.y + (up ? 9 : -5.5) + clamp(h.vy * 0.5, -6, 4), h.z);
      const k = this.fresh > 0 ? 1 : Math.min(1, dt * 4.5);
      this.at.lerp(from, k); this.to.lerp(at, this.fresh > 0 ? 1 : Math.min(1, dt * 6));
      c.position.copy(this.at); c.lookAt(this.to);
      c.fov = 60; c.near = 0.5; c.updateProjectionMatrix();
      if (this.fresh > 0) this.fresh--;
      return;
    }
    cam.look(look, g.kept.mouse, dt);
    if (e.part === 'drill') {
      const s = e.car;
      cam.move(c, { at: V(s.x - Math.sin(s.turn) * 3.6, s.y + 2.4, s.z - Math.cos(s.turn) * 3.6), far: 8.6, yaw: s.turn + 0.95, pitch: 0.12, quick: 1.6, rest: 2.5, fov: 50, floor: 0.5, over: 0.3, side: 2.6 }, dt);
    } else if (e.mode === 'car') {
      const v = Math.abs(e.car.speed);
      cam.move(c, { at: V(e.car.x, e.car.y + 2.5, e.car.z), far: 10 + Math.min(4, v * 0.17), yaw: v > 0.8 || cam.calm > 6 ? e.car.turn : undefined, pitch: clamp(0.17 + Math.max(0, e.car.pitch) * 0.85, 0, 0.9), quick: 2.6 * Math.min(1, Math.max(0.3, v / 3)), rest: 1.3, fov: 54 + Math.min(13, v * 0.5), near: 0.5, floor: 1.1, over: 0.9 }, dt);
      if (e.car.bump > 0.15) g.shake = Math.max(g.shake, e.car.bump * 1.3);
    } else {
      const v = Math.hypot(e.foot.vx, e.foot.vz);
      const to = Math.atan2(e.foot.vx, e.foot.vz);
      const [s, k] = [Math.sin(e.car.turn) * 1.8, Math.cos(e.car.turn) * 1.8];
      cam.move(c, { at: V(e.foot.x, e.foot.y + 1.52, e.foot.z), far: 3.6 + Math.min(0.7, v * 0.12), yaw: v > 0.6 && Math.abs(Math.atan2(Math.sin(to - cam.yaw), Math.cos(to - cam.yaw))) < 2.3 ? to : undefined, pitch: 0.13, quick: 1.15, rest: 2, fov: 50, side: 0.52, near: 0.15, floor: 0.35, solids: [{ x: e.car.x - s, z: e.car.z - k, x2: e.car.x + s, z2: e.car.z + k, r: 1.5, high: 4 }] }, dt);
    }
    if (e.slide.on && e.slide.at < 2030) g.shake = Math.max(g.shake, 0.1 + 0.55 * smooth(130, 25, e.car.x - e.slide.at));
  }
  private spots(lit: number) {
    const { g, e, below: m } = this;
    const { spot, spot2 } = g.engine;
    const car = m.rover.matrixWorld;
    const put = (s: THREE.SpotLight, a: THREE.Vector3, b: THREE.Vector3, power: number, angle: number, long: number, color: number) => { s.position.copy(a); s.target.position.copy(b); s.target.updateMatrixWorld(); s.intensity = power; s.angle = angle; s.distance = long; s.color.setHex(color); };
    // On the rope the wall is close, and the same lamps would be far too bright.
    const near = (e.part === 'rope' || e.part === 'up') ? 0.16 : 1;
    put(spot, V(0, 3.45, 1.9).applyMatrix4(car), V(0, 0.9, 34).applyMatrix4(car), 4200 * m.beam * lit * near, 0.52, 190, 0xffe9c9);
    if (e.mode === 'foot' && !this.film) { const h = m.me.bones.head.matrixWorld; put(spot2, V(0, 0.26, 0.2).applyMatrix4(h), V(0, -0.55, 3).applyMatrix4(h), (110 - 70 * this.kneel) * Math.max(0.3, lit), 0.55, 45, 0xe8f1ff); } else put(spot2, V(0, 1.7, 3.2).applyMatrix4(car), V(0, 0.5, 14).applyMatrix4(car), 400 * m.beam * lit * Math.sqrt(near), 0.75, 70, 0xffe9c9);
  }
  private weather(dt: number) {
    const { g, e, below } = this;
    const s = g.smoke;
    const r = () => s.chance();
    s.wind.set(-1.6, 0, 0.8);
    const c = e.car;
    const eye = g.engine.camera.position;
    const v = Math.abs(c.speed);
    const h = this.p.land.at;
    const hangs = e.part === 'rope' || e.part === 'up';
    if (!this.film && !hangs && v > 2.5 && c.ground && r() < dt * (5 + v * 1.3)) {
      const b = [Math.sin(c.turn), Math.cos(c.turn)];
      const side = r() < 0.5 ? 1.7 : -1.7;
      const [x, z] = [c.x - b[0] * 2.9 + b[1] * side, c.z - b[1] * 2.9 - b[0] * side];
      s.puff({ x, y: h(x, z) + 0.35, z, vx: b[0] * v * 0.35 + (r() - 0.5) * 2, vz: b[1] * v * 0.35 + (r() - 0.5) * 2, vy: 0.9 + r() * 1.8, size: 0.9 + r() * 0.9, grows: 1.7 + v * 0.08, thick: 0.12 + Math.min(0.26, v * 0.012), flat: 0.8, drag: 0.9, life: 2.2 + r() * 2 });
    }
    // Wheels on the wall loosen sand that falls past the rover.
    if (this.play && hangs && e.hang.on && Math.abs(e.hang.vy) > 2 && r() < dt * 14) { const q = V((r() - 0.5) * 3.4, 0.1, (r() - 0.5) * 4).applyMatrix4(below.rover.matrixWorld); s.puff({ x: q.x, y: q.y, z: q.z - 0.3, vx: (r() - 0.5) * 1.5, vz: -0.6 - r(), vy: e.hang.vy * 0.5, size: 0.35 + r() * 0.4, grows: 0.9, thick: 0.2, flat: 1, drag: 0.5, life: 1.6 + r() }); }
    if (e.part === 'drill' && this.play && e.drill.push > 0.05 && !e.drill.stuck && e.drill.at > e.drill.hole - 0.05) {
      const ice = soilAt(e.under, e.drill.hole).what === 'ice';
      if (r() < dt * 16) { const q = V(-0.35, 0.25, -4.05).applyMatrix4(below.rover.matrixWorld); s.puff({ x: q.x, y: h(q.x, q.z) + 0.25, z: q.z, vx: (r() - 0.5) * 2.2, vz: (r() - 0.5) * 2.2, vy: 1 + r() * 1.6, size: 0.3 + r() * 0.3, grows: 0.7, thick: ice ? 0.3 : 0.22, flat: 0.9, drag: 1.2, life: 1.2 + r(), dark: ice ? -2.2 : 0 }); }
    }
    if (e.mode === 'foot' && e.foot.lands > 0.3) for (let i = 0; i < 5; i++) s.puff({ x: e.foot.x + (r() - 0.5) * 0.4, y: e.foot.y + 0.1, z: e.foot.z + (r() - 0.5) * 0.4, vx: (r() - 0.5) * 2.4, vz: (r() - 0.5) * 2.4, vy: 0.4, size: 0.25, grows: 0.8, thick: 0.2, flat: 0.5, drag: 1.4, life: 1.3 });
    if (e.part !== 'race' && e.part !== 'pump') return;
    // ------------------------------------------------ the wall
    const warns = !e.slide.on && e.left < 62;
    const far = e.slide.on ? e.slide.at : (e.site?.x ?? 0) - 160;
    if (warns && (this.wait -= dt) <= 0) { this.wait = 3 + r() * 3; const p = below.seen(eye, r() * 6.28, 0.04 + r() * 0.22, 30, 300, 0.4); if (p) { below.breaks(p, 5, 0.5, 0.5); below.dust(p.x, p.y + 2, p.z, 6, 0.4, 0, -2); } g.sound.thud(0.5); g.shake = Math.max(g.shake, 0.18); }
    if (this.film && !this.film.car) { for (let i = 0; i < 2; i++) if (r() < dt * 24) { const p = below.seen(eye, -Math.PI / 2 + r() * 0.95, r() * 0.2 - 0.02, 50, 330, 0.3); if (p) below.dust(p.x, p.y + r() * 12, p.z, 10 + r() * 18, 0.55, 5 + r() * 7, -6 - r() * 9, 7); } }
    if (!e.slide.on || this.film) return;
    const live = e.slide.at < 2000;
    if (live && r() < dt * 15) { const x = far - r() * 45; const z = c.z + 110 - r() * 240; below.dust(x, h(x, z) + 6 + r() * 30, z, 15 + r() * 18, 0.6, e.slide.v * 0.9, -6 - r() * 8, 6); }
    if (live && (this.wait -= dt) <= 0) { this.wait = 0.45 + r() * 0.4; below.breaks(V(far + 10, 0, c.z + 20 + r() * 90), 6, 1.5, 1.2); g.sound.thud(0.55 + r() * 0.3); }
    // In front of the driver the wall is letting go, too.
    if (live && (this.ahead -= dt) <= 0) {
      const p = below.seen(eye, c.turn - 0.06 - r() * 0.75, r() * 0.2 - 0.03, 45, 430, 0.34);
      if (p && (carved.near(p.x, p.z)?.d ?? 99) > 30) { this.ahead = 0.28 + r() * 0.3; below.breaks(p, 4, 1.25, 1.1); for (let i = 0; i < 3; i++) below.dust(p.x + (r() - 0.5) * 16, p.y + r() * 8, p.z + (r() - 0.5) * 16, 7 + r() * 12, 0.5, 2, -4 - r() * 6, 5); if (r() < 0.3) g.sound.thud(0.5); }
    }
    // The cloud runs in front of the wall, and its fingers reach past the rover.
    if (live && r() < dt * 9) { const gap = c.x - far; const side = r() < 0.72 ? 1 : -1; const x = c.x - 16 - r() * 14; const z = c.z + side * (7 + r() * 26); below.dust(x, h(x, z) + 2 + r() * 7, z, 5 + r() * 7, 0.34 * smooth(210, 80, gap) + 0.06, e.slide.v * 1.5, side * -1.5, 3.4); }
  }
  private noise() {
    const { g, e } = this;
    const s = g.sound;
    const live = this.play;
    const hangs = e.part === 'rope' || e.part === 'up';
    const inside = e.mode === 'car';
    const v = hangs ? Math.abs(e.hang.feed) * 1.6 : Math.abs(e.car.speed);
    const near = inside ? 1 : 0.25;
    const drills = e.part === 'drill';
    if (drills && live) s.hold('motor', e.drill.stuck > 0 ? 0.1 : 0.05 + e.drill.push * 0.07, e.drill.stuck > 0 ? 44 : 120 - e.drill.push * 38 - e.drill.heat * 18);
    else if (!(this.raise && this.up < 1)) s.hold('motor', live ? near * (0.045 + Math.min(0.1, v * 0.006)) : 0, 52 + v * 6.2);
    s.hold('grit', live ? (drills ? e.drill.push * 0.13 : (hangs ? e.hang.on : e.car.ground) ? near * Math.min(0.2, v * 0.011) * (e.part === 'gully' ? 1.35 : 1) : 0) : 0, drills ? 700 + e.drill.heat * 900 : 480 + v * 30);
    const falls = e.slide.on && e.slide.at < 2040 ? smooth(260, 20, e.car.x - e.slide.at) : 0;
    s.hold('rumble', this.film && !this.film.car ? 0.7 : falls * 0.75, 80 + falls * 70);
    s.hold('roar', this.film && !this.film.car ? 0.3 : falls * 0.26, 300 + falls * 300);
    s.hold('wind', hangs ? 0.05 + (e.hang.on ? 0 : 0.07) : 0.018 + (e.part === 'gully' ? 0.02 : 0), 320 + Math.sin(this.t * 0.4) * 80 + (hangs ? Math.abs(e.hang.vy) * 18 : 0));
    s.hold('breath', live && !inside ? 0.05 + Math.min(0.05, Math.hypot(e.foot.vx, e.foot.vz) * 0.01) : 0);
    s.hold('hiss', live && e.part === 'pump' && e.pump.on ? (e.pump.ice < 0 ? 0.035 : 0.006) : 0, 2100);
    s.hold('hum', live && e.part === 'pump' && e.pump.on ? 0.045 : 0, e.pump.ice < 0 ? 58 : 46);
    if (!inside && e.foot.ground && Math.floor(e.foot.steps) !== this.stride) { this.stride = Math.floor(e.foot.steps); if (live) s.step(0.6 + Math.hypot(e.foot.vx, e.foot.vz) * 0.12); }
    if (live && e.part === 'up' && e.hang.load > ROPED.limit && Math.floor(this.t * 1.4) !== Math.floor((this.t - 1 / 60) * 1.4)) s.clank(0.25);
    if (live && drills && e.drill.heat > 0.8 && !e.drill.stuck && Math.floor(this.t * 4) !== Math.floor((this.t - 0.017) * 4)) s.beep(1250, 0.05);
  }

  // ------------------------------------------------------------------ what stands on the glass
  private signs() {
    const { g, e, p } = this;
    const h = g.hud;
    const y = p.land.at;
    const o = offer(e);
    const me = e.mode === 'car' ? e.car : e.foot;
    const near = Math.hypot(e.car.x - ICE.x, e.car.z - ICE.z);
    const go = e.left < 25 || e.slide.on || e.pump.litres >= 2 * PUMP.tank;
    const task = e.part === 'rope' ? 'waterDown' : e.part === 'gully' ? 'waterGully' : e.part === 'floor' ? (near < 190 ? 'waterSearch' : 'waterFloor')
      : e.part === 'drill' ? (e.drill.stuck > 0 ? 'waterStuck' : e.drill.gas >= 0 ? 'waterGas' : 'waterDrill')
      : e.part === 'pump' ? (e.mode === 'car' ? (e.with === 'runs' ? 'waterWait' : 'waterBack') : go ? 'waterRun' : e.pump.ice >= 0 ? 'waterThaw' : 'waterPump')
      : e.part === 'race' ? (e.slide.on ? 'waterRace' : 'waterBack') : 'waterUp';
    h.task(text(task));
    const say = (k: string, at: { x: number; z: number }, up: number, name: string, hot = false, from = 3.2) => { const d = Math.hypot(at.x - me.x, at.z - me.z); if (d > from) h.mark(k, { at: V(at.x, y(at.x, at.z) + up + Math.max(0, d - 60) * 0.07, at.z), label: d > 45 ? `${name} ${d > 950 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`}` : name, hot, always: true }); };
    const side: Parameters<typeof h.side>[0] = [];
    const bar = (v: number): 'bad' | 'warn' | '' => (v < 30 ? 'bad' : v < 55 ? 'warn' : '');
    let alarm: string | undefined;
    // ------------------------------------------------ on the rope
    if (e.part === 'rope' || e.part === 'up') {
      const d = deep(e);
      side.push(e.part === 'rope' ? [text('depth'), `${Math.round(d)} m`] : [text('toEdge'), `${Math.max(0, Math.round(d - 6))} m`]);
      const next = LEDGES.find(l => l > d - 2);
      if (e.part === 'rope' && next && next - d < 52 && e.hang.vy < -2.5) alarm = next - d < 20 && e.hang.vy < -6 ? text('brakeNow') : text('ledgeIn').replace('{m}', `${Math.max(5, Math.round((next - d) / 5) * 5)}`);
      e.stones.forEach((f, i) => { if (!f.gone && f.y > e.hang.y - 4) h.mark(`rock${i}`, { at: V(f.x, f.y, f.z), label: f.y - e.hang.y > 14 ? text('rockMark') : '', hot: true, always: true }); });
      if (e.part === 'up') {
        const over = e.hang.load > ROPED.limit;
        side.push([text('boltBar'), text(`bolts${Math.min(2, e.bolts)}`), e.bolts > 1 ? 'bad' : e.bolts ? 'warn' : '', clamp(e.anchor)]);
        side.push([text('loadBar'), `${Math.round((e.hang.load / ROPED.limit) * 100)}%`, e.hang.load > 2.2 ? 'bad' : over ? 'warn' : '']);
        side.push([text('waterBar'), `${Math.round(e.pump.litres)} l`]);
      }
    }
    if (e.part === 'gully') { const s = carved.near(e.car.x, e.car.z)?.s ?? 0; const d = carved.long[0] - s; side.push([text('toFloor'), d > 950 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`]); }
    // ------------------------------------------------ on the floor
    const counts = ['floor', 'drill', 'pump', 'race'].includes(e.part) && !e.slide.on;
    if (counts) side.push([text('sunClock'), clock(e.left), e.left < 60 ? 'bad' : e.left < 130 ? 'warn' : '', e.left / CLOCK]);
    if (e.part === 'floor' && near > 130) say('ice', ICE, 7, text('iceMark'));
    if (e.part === 'pump') {
      const t = e.pump.litres;
      side.push([text('tankA'), `${Math.round(Math.min(PUMP.tank, t))} l`, '', clamp(t / PUMP.tank)], [text('tankB'), `${Math.round(Math.max(0, t - PUMP.tank))} l`, '', clamp(t / PUMP.tank - 1)]);
      if (e.pump.ice >= 0 && e.mode === 'foot') { const q = jointOf(e.car, e.pump.ice); h.mark('joint', { at: V(q.x, y(q.x, q.z) + 0.9, q.z), label: text('jointMark'), hot: true, always: true }); }
      if (go && e.mode === 'foot') say('car', doorOf(e.car), 3.6, text('roverMark'), true);
      if (e.mode === 'car' && e.with === 'runs') { alarm = Math.abs(e.car.speed) > 2.5 ? text('sitsOut') : undefined; h.mark('guide', { at: V(e.guide.x, e.guide.y + 2.3, e.guide.z), always: true }); }
    }
    if (e.part === 'race' || (e.part === 'pump' && e.mode === 'car')) say('rope', END, 5, text('ropeMark'));
    if (e.slide.on && e.part !== 'up') { const gap = Math.max(0, me.x - e.slide.at); if (gap < 400) side.push([text('slideBar'), `${Math.round(gap)} m`, gap < 45 ? 'bad' : gap < 80 ? 'warn' : '', clamp(gap / 200)]); if (gap < 45) alarm = text('faster'); }
    if (e.part === 'race') e.rolling.forEach((f, i) => { if (!f.hit && f.z > e.car.z - 4 && Math.hypot(f.x - e.car.x, f.z - e.car.z) > 12 && (f.x - e.car.x) > 0) h.mark(`roll${i}`, { at: V(f.x, y(f.x, f.z) + f.r * 2.4, f.z), hot: true }); });
    if (e.part !== 'drill' && e.part !== 'pump') side.push([text('roverShort'), `${Math.round(e.hull)}%`, bar(e.hull), e.hull / 100]);
    h.side(side);
    if (e.part !== 'drill') h.alarm(alarm);
    // ------------------------------------------------ what E does
    const words: Record<string, string> = { drill: 'drillHere', deeper: 'tooDeep', thaw: 'warmIt', in: e.part === 'pump' && e.pump.litres > 20 ? 'getGo' : 'in', drop: 'dropIt' };
    if (o && !g.auto && !(o.what === 'drop' && e.bolts === 0 && e.hang.load < ROPED.limit)) h.ask('E', text(words[o.what]), o.what === 'thaw' ? e.pump.thaw : o.what === 'drop' ? e.drop : undefined, o.what === 'drop'); else h.ask();
    // ------------------------------------------------ keys
    const now = `${e.part}${e.mode}${g.auto}`;
    if (now !== this.was) { this.was = now; this.since = 0; }
    const auto: [string, string] = ['T', text(g.auto ? 'autoOn' : 'autoOff')];
    if (g.auto) h.keys([auto]);
    else if (e.part === 'rope') h.keys([['W S', text('down')], ['A D', text('sideways')], ['Space', text('kick')], auto]);
    else if (e.part === 'up') h.keys([['W S', text('upDown')], ['A D', text('sideways')], auto]);
    else if (e.part === 'drill') h.keys([['W S', text('pushes')], auto]);
    else if (e.mode === 'car') h.keys([['W A S D', text('drives')], ['Space', text('brakes')], ['R', text('stuckKey')], auto]);
    else h.keys([['W A S D', text('walk')], ['Shift', text('runs')], ['Mouse', text('looks')], auto]);
    if (e.part === 'floor') this.radar(); else if (e.part === 'drill') this.bore(); else h.lines('');
  }
  /** What the radar has seen on the last hundred and fifty metres: the ground, and the ice below it. */
  private radar() {
    const now = iceAt(this.e.car.x, this.e.car.z);
    const [w, k] = [Math.min(360, innerWidth * 0.3), Math.min(128, innerHeight * 0.2)];
    const [x, y] = [innerWidth - 30 - w, innerHeight - 42 - k];
    const at = (d: number) => y + 16 + (clamp(d / 32) * (k - 22));
    const list = [...this.echo, now];
    const n = 80;
    const px = (i: number) => x + w - (list.length - 1 - i) * (w / n);
    const ok = now < DRILL.most;
    let svg = `<rect x="${x}" y="${y}" width="${w}" height="${k}" fill="rgba(8,7,6,.5)"/><path d="M${x} ${y + 16}h${w}" stroke="#efe9df" stroke-width="1.5" opacity=".7"/>`;
    svg += `<path d="M${x} ${at(DRILL.most).toFixed(1)}h${w}" stroke="#7fd48a" stroke-width="1" stroke-dasharray="4 5" opacity=".8"/>`;
    if (list.length > 1) { const line = list.map((d, i) => `${px(i).toFixed(1)} ${at(d).toFixed(1)}`).join('L'); svg += `<path d="M${line}L${px(list.length - 1).toFixed(1)} ${y + k}L${px(0).toFixed(1)} ${y + k}Z" fill="#bfe3ff" opacity=".22"/><path d="M${line}" fill="none" stroke="#bfe3ff" stroke-width="2.5"/>`; }
    svg += `<circle cx="${x + w}" cy="${at(now).toFixed(1)}" r="4.5" fill="${ok ? '#7fd48a' : '#bfe3ff'}"/>`;
    svg += `<text x="${x + 10}" y="${y - 9}" fill="#efe9df" font-size="11" letter-spacing="1.8" opacity=".75">${text('radar').toUpperCase()}</text><text x="${x + w}" y="${y - 9}" text-anchor="end" fill="${ok ? '#a8efb1' : '#efe9df'}" font-size="21" font-weight="300">${text('iceWord')} ${now.toFixed(0)} m</text>`;
    this.g.hud.lines(svg);
  }
  /** The hole, from the side, and how hot the bit is. */
  private bore() {
    const { drill: d, under, site } = this.e;
    const all = site!.ice + DRILL.into + 0.4;
    const k = Math.min(430, innerHeight * 0.5);
    const [x, y] = [innerWidth * 0.74, innerHeight * 0.29];
    const at = (m: number) => y + (Math.min(m, all) / all) * k;
    const paint: Record<string, string> = { sand: '#b98355', gravel: '#8c5d3c', rock: '#5c4436', frost: '#7d7476', gas: '#1b1513', ice: '#cfe6f5' };
    let svg = `<rect x="${x}" y="${y}" width="64" height="${k}" fill="rgba(8,7,6,.55)"/>`;
    for (const l of under) {
      if (l.from > d.hole) break;
      const b = Math.min(l.to, d.hole);
      svg += `<rect x="${x}" y="${at(l.from).toFixed(1)}" width="64" height="${Math.max(0, at(b) - at(l.from)).toFixed(1)}" fill="${paint[l.what]}" opacity=".85"/>`;
      if (at(b) - at(l.from) > 13) svg += `<text x="${x + 76}" y="${((at(l.from) + at(b)) / 2 + 4).toFixed(1)}" fill="#efe9df" font-size="12.5" opacity=".85">${text(l.what === 'frost' ? 'frost2' : l.what)}</text>`;
    }
    svg += `<path d="M${x - 8} ${at(site!.ice).toFixed(1)}h80" stroke="#cfe6f5" stroke-width="1.5" stroke-dasharray="4 4"/><text x="${x + 76}" y="${(at(site!.ice) + 4).toFixed(1)}" fill="#cfe6f5" font-size="12.5">${d.hole < site!.ice - 0.5 ? `${text('iceWord').toLowerCase()}, ${site!.ice.toFixed(1)} m` : ''}</text>`;
    svg += `<path d="M${x + 32} ${y - 14}V${at(d.at).toFixed(1)}" stroke="#efe9df" stroke-width="5"/><path d="M${x + 22} ${(at(d.at) - 9).toFixed(1)}h20l-10 13z" fill="${d.heat > 0.8 ? '#ff4a30' : d.heat > 0.55 ? '#ff8a4f' : '#efe9df'}"/>`;
    // Heat
    const [hx, hk] = [x - 62, k];
    const hot = d.stuck > 0 ? '#ff4a30' : d.heat > 0.8 ? '#ff4a30' : d.heat > 0.55 ? '#ff8a4f' : '#efe9df';
    svg += `<rect x="${hx}" y="${y}" width="13" height="${hk}" fill="rgba(8,7,6,.55)"/><rect x="${hx}" y="${y}" width="13" height="${(hk * 0.18).toFixed(1)}" fill="#ff4a30" opacity=".4"/><rect x="${hx}" y="${(y + hk * (1 - clamp(d.heat))).toFixed(1)}" width="13" height="${(hk * clamp(d.heat)).toFixed(1)}" fill="${hot}"/>`;
    svg += `<text x="${hx + 6}" y="${y + hk + 20}" text-anchor="middle" fill="#efe9df" font-size="11" letter-spacing="1.5">${text('heat').toUpperCase()}</text><text x="${x + 32}" y="${y + hk + 20}" text-anchor="middle" fill="#efe9df" font-size="13">${d.hole.toFixed(1)} m</text>`;
    this.g.hud.lines(svg);
    this.g.hud.alarm(d.gas >= 0 ? text('waterGas') : d.stuck > 0 || d.heat > 0.8 ? text('hotBit') : undefined);
  }
}
