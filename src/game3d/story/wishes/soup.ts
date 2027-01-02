// Soup for the hill: a big pot without a lid on the roof of the rover, and a long way round. The soup has a will of its own.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { Driving } from '../../modes/driving';
import { Film, type Shot } from '../../modes/mode';
import type { Play } from '../../play';
import type { Feet, Rover } from '../../rules/drive';
import { choose } from '../../rules/game';
import { PLACES } from '../../rules/land';
import { clamp, smooth } from '../../rules/noise';
import { gently, HENS, judge, LONG, newSoup, onRoad, PLANKS, pushed, rattle, ROAD, roadAt, slosh, type Ride, type Soup } from '../../rules/soup';
import { findWay, follow, type Way } from '../../rules/way';
import { Bits } from '../../scene/bits';
import { Flock } from '../../scene/hens';
import { COLOURS, glue, paint, put } from '../../scene/models';
import { ball, box, can, cone, pill, ring } from '../../scene/shapes';
import type { Card, Pot } from '../../view';
import { V } from '../../world';
import type { Thing } from '../../modes/walking';
import { getOut } from '../roam';
import { lines, words } from '../words';
import type { Wish } from './index';
import { leave } from './left';
import { goalOf, home, say, star } from './ride';
import { Crossing, knocks, rings, road, type Ladles } from './road';
import { caught, cluck, sip, slosh as sloshes, splash } from './sounds';

const HILL = PLACES.aunt;
/** The lamp is never further away than the next of these. */
const STOPS = [68, HENS - 2, PLANKS.to, 330, 425];
const AMBER = '#f08a24';
const WIDE = 0.6;
const RIM = 0.78;
type Parts = { body: THREE.Group };

/** The pot, with a skin of soup that leans and ripples, and things that swim in it. */
function makePot() {
  const g = new THREE.Group();
  const iron = paint('#7d2f2a', { rough: 0.4, metal: 0.2 });
  const inside = new THREE.MeshStandardMaterial({ color: '#4c2b2b', roughness: 0.6, side: THREE.BackSide });
  put(g, can(WIDE + 0.07, WIDE - 0.02, RIM, 28, true), iron, { y: RIM / 2 });
  put(g, can(WIDE - 0.02, WIDE - 0.02, 0.06, 28), iron, { y: 0.03 });
  put(g, can(WIDE + 0.03, WIDE - 0.05, RIM, 28, true), inside, { y: RIM / 2 });
  put(g, ring(WIDE + 0.06, 0.05, 28), paint(COLOURS.cream, { rough: 0.4 }), { y: RIM, rx: Math.PI / 2 });
  for (const s of [-1, 1]) put(g, ring(0.17, 0.045, 14), paint(COLOURS.cream, { rough: 0.4 }), { x: s * (WIDE + 0.16), y: RIM * 0.68, rx: Math.PI / 2 });
  // Three straps hold it on the roof. Nothing holds the soup.
  for (const a of [0.5, 2.6, 4.7]) put(g, box(0.09, 0.9, 0.05, 0.02), paint(COLOURS.orange), { x: Math.sin(a) * (WIDE + 0.13), z: Math.cos(a) * (WIDE + 0.13), y: 0.32, ry: a, rx: -0.3 });
  glue(g);
  const skin = new THREE.RingGeometry(0.001, WIDE, 28, 6).rotateX(-Math.PI / 2);
  const soup = new THREE.Mesh(skin, new THREE.MeshStandardMaterial({ color: AMBER, roughness: 0.28, emissive: '#a8420c', emissiveIntensity: 0.35, side: THREE.DoubleSide }));
  const swims = [['#e4572e', 0.2, 0.25], ['#6fae45', -0.28, 0.1], ['#e4572e', -0.1, -0.33], ['#ffe2a6', 0.33, -0.14], ['#6fae45', 0.05, 0.02], ['#e4572e', -0.3, -0.2], ['#ffe2a6', -0.08, 0.38]].map(([c, x, z], i) => {
    const m = new THREE.Mesh(i % 3 === 0 ? can(0.075, 0.075, 0.05, 10) : ball(0.06, 9), paint(c as string, { rough: 0.5 }));
    m.userData = { x, z, a: i * 1.7 };
    return m;
  });
  g.add(soup, ...swims);
  const flat = skin.attributes.position as THREE.BufferAttribute;
  const at = (s: Soup, x: number, z: number, time: number) => {
    const level = 0.12 + s.full * 0.58;
    const wave = Math.sin(x * 9 + time * 7) * Math.cos(z * 8 - time * 6) * 0.018 * (0.4 + Math.min(2, Math.hypot(s.vx, s.vz)));
    const y = level + (x * s.x + z * s.z) * (0.42 / WIDE) + s.up * 0.25 * Math.max(0, 1 - Math.hypot(x, z) * 1.5) + wave;
    return Math.max(0.07, Math.min(RIM + 0.05, y));
  };
  g.userData.soup = (s: Soup, time: number) => {
    soup.visible = s.full > 0.005;
    for (let i = 0; i < flat.count; i++) flat.setY(i, at(s, flat.getX(i), flat.getZ(i), time));
    flat.needsUpdate = true;
    skin.computeVertexNormals();
    swims.forEach((m, i) => {
      const u = m.userData as { x: number; z: number; a: number };
      m.visible = s.full > 0.05 + i * 0.06;
      u.x = clamp(u.x + s.vx * 0.0016, -0.42, 0.42) * 0.9995;
      u.z = clamp(u.z + s.vz * 0.0016, -0.42, 0.42) * 0.9995;
      m.position.set(u.x, at(s, u.x, u.z, time) + 0.01, u.z);
      m.rotation.set(s.z + Math.sin(time * 2 + u.a) * 0.2, u.a, s.x);
    });
  };
  return g;
}

class SoupDrive extends Driving {
  soup = newSoup();
  took = 0;
  private ride: Ride = { x: 0, y: 0, z: 0 };
  private feet: Feet = { gas: 0, turn: 0, brake: false };
  private pot = makePot();
  private bits: Bits;
  private spills = 0;
  private sounds = 0;
  private carrots = 0;
  private at = 0;
  private waits = 0;
  private hens: Crossing;
  constructor(p: Play, private ladles: Ladles, private second: boolean) {
    super(p, {
      goal: goalOf('soup', 'drive'), to: { x: HILL.x - 6, z: HILL.z + 3, r: 13, name: 'Noor' }, free: true, quiet: true,
      pilot: r => this.softly(r), more: (r, dt) => this.stir(r, dt), things: () => this.next(),
    });
    this.hens = new Crossing(p, second);
    this.bits = new Bits(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ roughness: 0.45 }), 150, this.w.land.at);
  }
  begin() {
    super.begin();
    this.pot.position.set(-0.42, 1.82, -1.72);
    // Biscuit sits beside it, and has been told to hold on to something.
    const { biscuit } = this.w.passengers;
    biscuit.visible = true;
    biscuit.position.x = 0.72;
    (this.w.rover.userData as Parts).body.add(this.pot);
    this.w.scene.add(this.hens.flock.group);
    this.pot.userData.soup(this.soup, 0);
    this.w.scene.add(this.bits.mesh);
    this.was = { ...this.w.r };
    // Every key works softly today.
    const hard = this.trip.pilot!;
    this.trip.pilot = (r, on, rope) => this.soft(hard(r, on, rope));
  }
  end() {
    super.end();
    this.pot.removeFromParent();
    this.w.passengers.biscuit.position.x = 0.45;
    this.w.scene.remove(this.bits.mesh, this.hens.flock.group);
  }
  /** One lamp, and always on the road. */
  private next(): Thing[] {
    const stop = STOPS.find(m => m > this.at + 20);
    const q = stop ? roadAt(stop) : { x: HILL.x - 3, z: HILL.z - 3 };
    return [{ id: 'to', x: q.x, z: q.z, says: '', lamp: 'orange', high: stop ? 3.4 : 5, sign: true }];
  }
  /** What Biscuit does: along the ladles, and for hens it stops. */
  private way: Way | null = null;
  private softly(r: Rover): Feet {
    const { off, at } = onRoad(r.x, r.z);
    if (off < 9) this.way = null;
    else if (!this.way) { const q = roadAt(Math.min(LONG, at + 24)); this.way = [...(findWay(this.w.land, r, q) ?? []), [q.x, q.z]]; }
    const f = follow(r, this.way ?? ROAD, 10.5);
    if (!this.hens.blocks(r) || (this.waits += this.step) > 9) return f;
    return { ...f, gas: 0, brake: Math.hypot(r.x - roadAt(HENS).x, r.z - roadAt(HENS).z) < 11 && r.speed > 3 };
  }
  /** Back to the ladles, and with the nose in the right direction. */
  protected back() { return roadAt(Math.max(2, Math.min(LONG - 20, onRoad(this.w.r.x, this.w.r.z).at - 3))); }
  backOnTheWay() {
    super.backOnTheWay();
    this.was = { ...this.w.r };
    this.ride = { x: 0, y: 0, z: 0 };
    this.feet = { gas: 0, turn: 0, brake: false };
  }
  private was: Rover = this.w.r;
  private step = 1 / 60;
  private soft(f: Feet) { return (this.feet = gently(this.feet, f, this.step)); }
  move(dt: number) {
    this.step = dt;
    const h = this.hands;
    // By hand it goes through the same soft pedals as with the autopilot: both are a pilot for the rover.
    const { pilot } = this;
    const own = this.trip.pilot!;
    if (!pilot) {
      this.trip.pilot = () => this.soft({ gas: h.ahead, turn: -h.right, brake: h.is('Space') });
      this.pilot = true;
    }
    const noise = super.move(dt);
    this.trip.pilot = own;
    this.pilot = pilot;
    this.bits.move(dt);
    this.pot.userData.soup(this.soup, this.w.time);
    this.w.rover.updateMatrixWorld(true);
    const { soup, hens } = this;
    const was = hens.aboard;
    hens.move(dt, this.w.time, this.w.r, this.pot.localToWorld(V(-WIDE, RIM + 0.03, 0.05)), Math.hypot(soup.x, soup.z));
    if (!was && hens.aboard) { this.boarded = this.took; cluck(0.9); this.tells('aboard', 5); }
    if (hens.aboard && Math.hypot(soup.vx, soup.vz) > 2.6 && Math.random() < dt) cluck(0.6);
    return noise;
  }
  private boarded = Infinity;
  /** Nobody tells the same jokes over the second pot. */
  private tells(what: string, seconds: number) { if (!this.second || what === 'slow') say(this.p, 'soup', what, seconds); else if (what === 'start') say(this.p, 'soup', 'second', 5); }
  private stir(r: Rover, dt: number) {
    const was = this.was;
    this.was = { ...r };
    if (this.p.talk.busy || dt <= 0) return;
    const p = pushed(this.ride, was, r, dt);
    this.ride = p.ride;
    const full = this.soup.full;
    const now = onRoad(r.x, r.z);
    const old = this.at;
    this.at = now.at;
    if (this.took > 0.8) rings(this.ladles, now.at, now.off);
    const wood = now.off < 4 && r.ground && Math.abs(now.at - old) < 3;
    if (wood && knocks(old, now.at)) { this.w.bounce(Math.min(0.4, Math.abs(r.speed) * 0.02)); this.soup = rattle(this.soup, old, now.at, r.speed); }
    this.soup = slosh(this.soup, p.push, dt);
    const s = this.soup;
    if (this.answer === null) this.took += dt;
    this.spills = Math.max(0, this.spills - dt);
    this.sounds -= dt;
    const fast = Math.hypot(s.vx, s.vz);
    if (fast > 1.6 && this.sounds < 0) { sloshes(clamp(fast / 5)); this.sounds = 0.33; }
    if (s.spilt > 0) {
      if (this.spills < 0.1) splash();
      this.spills = 0.35;
      this.fling(s, r, clamp(s.spilt / dt / 0.5));
      if (full > 0.5 && s.full <= 0.5) this.tells('half', 5);
      else if (s.full < 0.9 && s.full > 0.55 && !this.p.talk.line) {
        this.tells('spill', 4);
        if (this.carrots++ > 90) this.tells('carrot', 5);
      }
    }
    if (Math.random() < dt * 5 * s.hot) this.w.dust.puff({ at: this.pot.localToWorld(V(0, RIM, 0)), speed: V(Math.sin(r.turn) * r.speed * 0.6, 1.2, Math.cos(r.turn) * r.speed * 0.6), spread: 0.4, size: 0.5, grows: 1.5, life: 1.1, a: 0.28, color: '#fff3e2', drag: 1 });
    if (this.took > 1.2) this.tells('start', 5);
    if (now.at > HENS - 46 && now.at < HENS) this.tells('hens', 5);
    if (now.at > PLANKS.from && now.off < 5) this.tells('bridge', 4.5);
    if (now.at > 350 && this.took > this.boarded + 9) this.tells('pecks', 4.5);
    if (this.took > 130 && now.at < 430) this.tells('slow', 5);
    if (Math.hypot(r.x - HILL.x, r.z - HILL.z) < 75) this.tells('near', 4.5);
  }
  /** Over the edge it goes, with everything that swims in it. */
  private fling(s: Soup, r: Rover, much: number) {
    const a = Math.atan2(s.x, s.z);
    const edge = this.pot.localToWorld(V(Math.sin(a) * WIDE, RIM + 0.06, Math.cos(a) * WIDE));
    const out = this.pot.localToWorld(V(Math.sin(a) * (WIDE + 1), RIM + 1.1, Math.cos(a) * (WIDE + 1))).sub(edge);
    const [vx, vz] = [Math.sin(r.turn) * r.speed, Math.cos(r.turn) * r.speed];
    for (let n = 0.6 + much * 3.4; n > Math.random(); n--) {
      const odd = Math.random();
      const k = 1 + Math.random() * (1 + much * 2);
      this.bits.add({ x: edge.x, y: edge.y, z: edge.z, vx: vx * 0.85 + out.x * k + (odd - 0.5), vy: 1 + Math.random() * (1.5 + much * 2), vz: vz * 0.85 + out.z * k + (Math.random() - 0.5), size: odd > 0.88 ? 0.26 : 0.08 + Math.random() * 0.14, color: odd > 0.94 ? '#6fae45' : odd > 0.88 ? '#e4572e' : AMBER, life: 9 });
    }
  }
  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    if (this.t < 0.02) return;
    const r = this.w.r;
    // Higher and closer than usual: one wants to see into the pot.
    shot.eye.lerp(V(r.x, r.y + 3, r.z), 0.2).add(V(0, 1.9, 0));
    shot.aim.lerp(V(r.x, r.y + 2.2, r.z), 0.45);
    shot.wide -= 4;
  }
  getOut = () => { /* Somebody has to hold the wheel. */ };
  togglePilot() { super.togglePilot(); }
  card(): Card {
    const c = super.card();
    const s = this.soup;
    const pot: Pot = { full: s.full, hot: s.hot, side: s.x, lean: s.z * 0.5 + s.up, spills: this.spills };
    return c.kind === 'drive' ? { ...c, free: false, soup: pot, air: null } : c;
  }
}

/** Noor's camp beside the great-aunt: a tent, a lamp, two boxes to sit on. */
function makeCamp(eaten: boolean) {
  const g = new THREE.Group();
  const cloth = paint(COLOURS.orange, { rough: 0.9 });
  put(g, cone(1.5, 2, 5), cloth, { x: -3.6, y: 1, z: -2.6, ry: 0.4 });
  put(g, cone(0.5, 1.1, 3), paint('#4c2b2b', { rough: 1 }), { x: -2.75, y: 0.5, z: -1.75, ry: 0.85 });
  put(g, can(0.02, 0.02, 2.4, 6), paint(COLOURS.dark), { x: -3.6, y: 1.4, z: -2.6 });
  put(g, can(0.62, 0.55, 0.1, 18), paint('#a5693f', { rough: 0.8 }), { y: 0.62 });
  put(g, can(0.1, 0.16, 0.6, 10), paint('#a5693f', { rough: 0.8 }), { y: 0.3 });
  for (const s of [-1, 1]) put(g, box(0.55, 0.5, 0.55, 0.08), paint(s < 0 ? COLOURS.teal : COLOURS.cream), { x: s * 1.35, y: 0.25, z: 0.1 });
  put(g, pill(0.09, 0.14, 10), paint('#ffd28a', { glow: 2.4 }), { x: 0.36, y: 0.82, z: -0.25 });
  put(g, ring(0.1, 0.025, 12), paint(COLOURS.dark), { x: 0.36, y: 0.7, z: -0.25, rx: Math.PI / 2 });
  if (eaten) for (const s of [-1, 1]) {
    put(g, can(0.17, 0.09, 0.1, 14, true), paint(COLOURS.cream, { rough: 0.4 }), { x: s * 0.33, y: 0.72, z: 0.12 });
    put(g, can(0.14, 0.14, 0.01, 14), paint(AMBER, { rough: 0.3 }), { x: s * 0.33, y: 0.74, z: 0.12 });
  }
  glue(g);
  return g;
}
const camps = new Map<boolean, THREE.Group>();
/** It stands where she looks: a few steps in front of the great-aunt, on the side of the evening sun. */
function camp(p: Play, eaten: boolean): { gone: () => void; at: THREE.Vector3; turn: number } {
  const g = camps.get(eaten) ?? makeCamp(eaten);
  camps.set(eaten, g);
  const at = V(HILL.x - 1.5, 0, HILL.z - 7);
  at.y = p.world.land.at(at.x, at.z);
  const turn = Math.atan2(-HILL.x, -HILL.z);
  g.position.copy(at);
  g.rotation.y = turn;
  const q = g.localToWorld(V(0.36, 1, -0.25));
  const lamp = star(p, q.x, q.y, q.z, '#ffc070', 4);
  const gone = leave(p, { model: g, solid: 5.5, glow: [{ x: q.x, z: q.z, r: 7, color: '#ffb35c', power: 1.2 }] });
  return { gone: () => { lamp(); gone(); }, at, turn };
}

/** From the table to where the last ladles go down the hill. */
const BACK = V(-0.9, 0, 0.44).normalize();

function* carry(p: Play): Scene<boolean> {
  const w = p.world;
  const hour = w.stage.hour;
  const noor = w.person('noor');
  let ladles: Ladles | null = null;
  for (let second = false; ; second = true) {
    yield* p.dark();
    if (ladles) ladles.all(false); else ladles = road(p, false);
    w.pilot.visible = false;
    w.hour(16.4);
    w.hour(17.9, 75);
    w.passengers.percival.visible = false;
    const start = roadAt(1);
    w.r = { ...w.r, ...start, y: w.land.at(start.x, start.z), speed: 0, slide: 0, vy: 0, ground: true };
    w.tracks.lift();
    const tom = w.person('tom');
    const by = roadAt(13, 3.6);
    tom.free = false;
    tom.holds = null;
    tom.put(by.x, by.z, by.turn + Math.PI + 0.5);
    tom.do('wave', 6);
    const c = camp(p, false);
    const seat = V(1.35, 0, 0.1).applyAxisAngle(V(0, 1, 0), c.turn).add(c.at);
    noor.model.visible = true;
    noor.free = false;
    noor.holds = null;
    noor.sit(seat.x, seat.z, c.turn - 0.8, 0.5, c.at.y - w.land.at(seat.x, seat.z));
    p.light();
    const drive = new SoupDrive(p, ladles, second);
    p.leave = 'Not now';
    const how: string = yield* p.play(drive);
    p.leave = null;
    if (how === 'left') { yield* home(p, hour); return false; }

    // Dinner for two, and one pot.
    const got = drive.soup;
    const how2 = judge(got.full);
    yield* p.dark(2.5);
    w.r = { ...w.r, speed: 0, slide: 0, x: c.at.x - 9, z: c.at.z + 9, y: w.land.at(c.at.x - 9, c.at.z + 9) };
    w.hour(18.35, 14);
    c.gone();
    const eaten = camp(p, got.full > 0.05);
    const mine = V(-1.35, 0, 0.1).applyAxisAngle(V(0, 1, 0), c.turn).add(c.at);
    getOut(p);
    w.standUp(mine.x, mine.z, c.turn + 0.85);
    w.me = { ...w.me, y: c.at.y + 0.24 };
    w.pilot.do('sit');
    const pot = makePot();
    pot.position.copy(V(0.2, 0, 1.5).applyAxisAngle(V(0, 1, 0), c.turn).add(c.at));
    pot.userData.soup({ ...newSoup(Math.max(0, got.full - 0.1)) }, 0);
    const gonePot = leave(p, { model: pot });
    // Whoever has come all this way stays for dinner, on the table.
    const q = V(0.02, 0.67, -0.05).applyAxisAngle(V(0, 1, 0), c.turn).add(c.at);
    const hen = new Flock({ x: q.x, z: q.z, r: 9, at: () => q.y }, 1, 9, true);
    const her = hen.hens[0];
    const goneHen = leave(p, { model: hen.group, move: (dt, time) => {
      Object.assign(her, { x: q.x, z: q.z, turn: c.turn + 1.35 + (time % 9 > 6 ? -2.2 : 0), left: 5, alarm: 0, what: got.full > 0.05 && time % 4 < 1.6 ? 'pecks' : 'stands' });
      hen.move(dt, time);
    } });
    const clear = () => { gonePot(); goneHen(); eaten.gone(); };
    const out = V(Math.sin(c.turn), 0, Math.cos(c.turn));
    const side = V(out.z, 0, -out.x);
    p.enter(new Film(p, (shot, t) => {
      shot.eye = c.at.clone().addScaledVector(out, 5.6 - t * 0.05).addScaledVector(side, -2.1 + t * 0.06).add(V(0, 1.7, 0));
      shot.aim = c.at.clone().addScaledVector(out, -1).add(V(0, 1.15, 0));
      shot.wide = 40; shot.model = 0.5; shot.shadows = 16; shot.speed = 2;
    }));
    p.light();
    if (how2 === 'full') caught(); else sip();
    yield 1.1;
    yield* p.say(lines(p, (words.wishes.soup.end as Record<string, Line[]>)[second ? `${how2}2` : how2]));
    let again = false;
    if (how2 !== 'full' && p.game!.choices['soup again'] === undefined) {
      again = (yield* p.ask([{ id: 'again', title: 'Fetch the second pot', note: 'Tom always cooks two.' }, { id: 'no', title: 'Eat what there is', note: how2 === 'half' ? 'It is good soup.' : 'There is one carrot.' }])) === 'again';
      if (again) p.game = choose(p.game!, 'soup again', 'yes');
    }
    yield 0.8;
    if (again) { clear(); continue; }
    p.game = choose(p.game!, 'soup', how2);
    // And then one looks back at the way one has come.
    yield* p.dark(2);
    w.hour(18.75, 8);
    w.rover.visible = false;
    p.enter(new Film(p, (shot, t) => {
      // It starts behind the two of them, and flies over their heads until one sees every single light.
      const up = smooth(0.8, 9.5, t);
      shot.eye = c.at.clone().addScaledVector(BACK, -6 + up * 19).addScaledVector(V(BACK.z, 0, -BACK.x), -3.4 + up * 1.4).add(V(0, 2.3 + up * 6.5, 0));
      shot.aim = c.at.clone().addScaledVector(BACK, 46).add(V(0, 0.5 + up * 1, 0));
      shot.wide = 48; shot.model = 0.35; shot.shadows = 40; shot.speed = t < 0.1 ? 4000 : 3;
    }));
    p.light();
    yield 2.6;
    yield* p.say(lines(p, (words.wishes.soup.end as Record<string, Line[]>).look));
    yield 1.6;
    yield* home(p, Math.max(hour, 17.3), clear, 'soup');
    return true;
  }
}

/** The stain on the roof never came off, up on the hill a table for two stands ready, and nobody has fetched the ladles. */
function stays(p: Play) {
  road(p, true);
  camp(p, true);
  const body = (p.world.rover.userData as Parts).body;
  const stain = new THREE.Group();
  const soup = paint(AMBER, { rough: 0.5 });
  for (const [x, z, r] of [[0.15, -1.5, 0.42], [-0.35, -1.75, 0.3], [0.5, -2.05, 0.26], [-0.1, -2.2, 0.22], [0.75, -1.45, 0.12]]) put(stain, can(r, r, 0.016, 16), soup, { x, z, y: 1.828 + x * 0.004 });
  for (const [x, l] of [[0.42, 0.34], [0.2, 0.52], [-0.3, 0.26]]) put(stain, box(0.13, l, 0.03, 0.02), soup, { x, y: 1.66 - l / 2 + 0.05, z: -2.655 });
  glue(stain);
  body.add(stain);
  leave(p, { undo: () => stain.removeFromParent() });
}

export const wish: Wish = {
  go: carry,
  // Dinner is in the evening, and at least one of them has to sit on the hill already.
  off: p => !p.game!.did,
  stays,
};
