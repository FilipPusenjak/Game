// Tells the story of the first two days: what happens when, where the camera looks, and what the keys do.
// How things fly, drive and stand is decided in "rules". What they look like is in "scene".
import * as THREE from 'three';
import { play as sound, setMood } from '../ui/sound/player';
import marsData from './data/mars.json';
import story from './data/story.json';
import { Hands } from './keys';
import { AHEAD, DOOR, drive, driveStars, inStorm, newRover, stonePlaces, stormAt, steer, type Rover } from './rules/drive';
import { autopilot, fly, heightOver, landingStars, newFlight, type Flight } from './rules/flight';
import { END, inCanyon, makeLand, PAD, type Land } from './rules/land';
import { clamp, mix, smooth } from './rules/noise';
import { BUILDINGS, givesAt, GOOD_TOWN, GOODS, opinions, spotAt, sums, townStars, type Good, type Spot, type Stands, type Sums } from './rules/town';
import { Dust, Storm, Tracks } from './scene/dust';
import { makeGround, makeStones } from './scene/ground';
import { lampsAt, makeBiscuit, makeCrate, makeCrystal, makePercival, makePillar, makeRover, makeShip, makeTarget, makeWreck, type Model } from './scene/models';
import { Somebody, type Round } from './scene/people';
import { Stage } from './scene/stage';
import { TownView } from './scene/townView';
import { hum, speak } from './sound';

export type Phase = 'title' | 'intro' | 'landing' | 'landed' | 'build' | 'evening' | 'drive' | 'found' | 'storm' | 'home' | 'end' | 'free' | 'roam';
type Line = [string, string];
export interface Result { land: number; town: number; drive: number; stones: number; choice: string | null; how: 'ahead' | 'dusty' | 'rescued' | null }

/** Everything that the cards on the screen show. */
export interface View {
  phase: Phase;
  paused: boolean;
  say: { who: string; text: string; shown: number; waits: boolean } | null;
  choices: { id: string; title: string; note: string }[] | null;
  goal: string | null;
  flight: { high: number; sink: number; side: number; off: number; fuel: number; burn: boolean; pilot: boolean } | null;
  town: { sums: Sums; left: Record<string, number>; picked: string | null; tip: { x: number; y: number; title: string; lines: string[]; good: boolean } | null; done: boolean } | null;
  drive: { speed: number; power: number; far: number; stones: number; all: number; behind: number | null; pilot: boolean; stuck: boolean } | null;
  best: Partial<Result>;
  result: Result;
  simple: boolean;
}

const KEPT = 'missed-window-3d';
/** Seconds in which the rover drives off by itself, while the camera looks back at the storm. */
const RUNUP = 2.4;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const CREW = ['rosa', 'uma', 'ben', 'ada', 'tom', 'noor', 'jun', 'olga'];
const lines = (x: unknown) => x as Line[];

export class Play {
  stage: Stage;
  land: Land = makeLand();
  hands: Hands;
  phase: Phase = 'title';
  paused = false;
  result: Result = { land: 0, town: 0, drive: 0, stones: 0, choice: null, how: null };
  private best: Partial<Result> = {};
  private listeners = new Set<() => void>();
  private view!: View;
  private sinceView = 0;
  private time = 0;
  /** seconds since this part of the story began */
  private t = 0;
  // what is there
  private dust = new Dust();
  private tracks = new Tracks();
  private storm = new Storm();
  private town: TownView;
  private stands: Stands[] = [];
  private people = new Map<string, Somebody>();
  private ship: Model = makeShip();
  private target: Model = makeTarget(PAD.r);
  private shadow: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private thread: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private rover: Model = makeRover();
  private passengers: Record<string, Model>;
  private wreck = makeWreck();
  private vent: THREE.PointLight;
  private pillar = makePillar('#a45cff');
  private door = makePillar('#ffb14a', 3.2, 90);
  private stones: { g: THREE.Group; x: number; z: number; here: boolean }[] = [];
  private crates: THREE.Group[] = [];
  // flying
  private f: Flight = newFlight();
  private legs = 0;
  private hatch = 0;
  private pilot = false;
  private said = new Set<string>();
  // building
  private picked: string | null = null;
  private spot: Spot | null = null;
  private yaw = 0.62;
  private pitch = 0.72;
  private far = 92;
  private mid = { x: 2, z: -6 };
  private number = 10;
  // driving
  private r: Rover;
  private r2 = { turn: 0, look: 0, tilt: new THREE.Quaternion(), spin: 0, bounce: 0, bounceV: 0 };
  private front = 999;
  private clock = 0;
  private dusty = 0;
  private swallowed = 0;
  private found = 0;
  private stuck = 0;
  // the camera
  private eye = V(60, 50, 60);
  private aim = V(0, 0, 0);
  private wide = 46;
  private shake = 0;
  // speaking and fading
  private queue: Line[] = [];
  private after: (() => void) | null = null;
  private shown = 0;
  private radio: { line: Line; until: number } | null = null;
  private choosing = false;
  private fade = { now: 1, to: 0, then: null as (() => void) | null, speed: 1.1 };
  private hourTo = 17.25;
  private hourSpeed = 1;
  private weather = 0;
  private flashes = 0;
  private soon: { at: number; what: () => void }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.hands = new Hands(canvas);
    try {
      this.best = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Partial<Result>;
    } catch { /* nothing was kept */ }
    const s = this.stage.scene;
    this.town = new TownView(this.land, this.dust);
    this.shadow = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85, depthWrite: false }));
    this.thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.35 }));
    this.thread.frustumCulled = false;
    s.add(makeGround(this.land, this.stage.sunDir), makeStones(this.land), this.dust.points, this.tracks.mesh, this.storm.group, this.town.group, this.ship, this.target, this.shadow, this.thread, this.rover, this.pillar, this.door);
    for (const id of [...CREW, 'biscuit', 'percival']) {
      const p = new Somebody(id);
      this.people.set(id, p);
      s.add(p.model);
    }
    const body = this.rover.userData.body as THREE.Group;
    this.passengers = { biscuit: makeBiscuit(), percival: makePercival() };
    this.passengers.biscuit.position.set(0.45, 1.8, -1.7);
    this.passengers.biscuit.scale.setScalar(0.85);
    this.passengers.percival.position.set(-0.55, 1.8, -1.75);
    this.passengers.percival.scale.setScalar(0.85);
    body.add(this.passengers.biscuit, this.passengers.percival);
    this.target.position.set(PAD.x, this.land.at(PAD.x, PAD.z), PAD.z);
    this.wreck.position.set(END.x + 9, this.land.at(END.x + 9, END.z - 7), END.z - 7);
    this.wreck.rotation.y = -0.6;
    this.vent = new THREE.PointLight('#ff9a4a', 0, 40, 1.5);
    this.vent.position.set(END.x + 1, this.land.at(END.x + 1, END.z + 7) + 1.4, END.z + 7);
    // A crack that follows the ground, wide in the middle and thin at the ends.
    const edge: THREE.Vector3[] = [];
    for (let i = 0; i < 14; i++) {
      const k = i / 13 - 0.5;
      const wide = (0.25 - k * k) * 3.4 + 0.05;
      const [cx, cz] = [this.vent.position.x + k * 9, this.vent.position.z + Math.sin(i * 1.9) * 0.55 + k * 3];
      for (const side of [-1, 1]) edge.push(this.ground(cx, cz + side * wide, 0.09));
    }
    const split = new THREE.BufferGeometry().setFromPoints(edge);
    split.setIndex(Array.from({ length: 13 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
    const crack = new THREE.Mesh(split, new THREE.MeshBasicMaterial({ color: '#1c0907', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    s.add(this.wreck, this.vent, crack);
    this.pillar.position.x = END.x - 2;
    this.pillar.position.z = END.z - 2;
    this.pillar.position.y += this.land.at(END.x, END.z);
    this.door.position.set(DOOR.x, this.door.position.y, DOOR.z);
    for (const p of stonePlaces()) {
      const g = makeCrystal();
      g.position.set(p.x, this.land.at(p.x, p.z), p.z);
      s.add(g);
      this.stones.push({ g, ...p, here: true });
    }
    this.r = newRover(DOOR.x + 3, DOOR.z, this.outward(), this.land);
    this.town.onDrop = () => { this.shake = Math.max(this.shake, 0.25); sound('crate'); };
    this.town.onUp = () => { sound('build'); this.everybody('cheer', 1.4); };
    this.hands.onPress = code => this.press(code);
    this.hands.onClick = (x, y) => this.click(x, y);
    this.hands.onDrag = (dx, dy) => this.drag(dx, dy);
    this.hands.onWheel = dy => { this.far = clamp(this.far * (1 + clamp(dy, -120, 120) * 0.0012), 30, 190); };
    window.addEventListener('resize', () => this.stage.resize());
    this.openTitle();
    this.look();
  }

  // ---------- what the screen needs ----------

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  getView = () => this.view;

  private look() {
    const line = this.queue[0] ?? this.radio?.line ?? null;
    const f = this.f;
    const flying = this.phase === 'landing';
    const high = heightOver(f, this.land);
    const falls = Math.max(0, -f.vy);
    const driving = this.phase === 'drive' || this.phase === 'storm' || this.phase === 'roam';
    const s = sums(this.stands);
    this.view = {
      phase: this.phase,
      paused: this.paused,
      say: line ? { who: line[0], text: line[1], shown: Math.floor(this.shown), waits: this.queue.length > 0 } : null,
      choices: this.choosing ? story.choices : null,
      goal: this.goal(),
      flight: flying ? {
        high, sink: falls, side: Math.hypot(f.vx, f.vz), off: Math.hypot(f.x - PAD.x, f.z - PAD.z), fuel: f.fuel,
        // The engine needs this far to stop the fall, and people need a moment to think.
        burn: falls > 3.5 && high < ((falls * falls) / (2 * 7.2)) * 1.3 + falls * 0.45 + 2, pilot: this.pilot,
      } : null,
      town: this.phase === 'build' ? { sums: s, left: this.left(), picked: this.picked, tip: this.tip(), done: s.enough && this.allPlaced() && !this.town.busy } : null,
      drive: driving ? {
        speed: Math.abs(this.r.speed) * 3.6, power: this.r.power, far: this.phase === 'storm' ? Math.hypot(this.r.x - DOOR.x, this.r.z - DOOR.z) : Math.hypot(this.r.x - END.x, this.r.z - END.z),
        stones: this.found, all: this.stones.length, behind: this.phase === 'storm' ? Math.max(0, this.gap()) : null, pilot: this.pilot, stuck: this.stuck > 2.5,
      } : null,
      best: this.best,
      result: this.result,
      simple: this.stage.finery < 2,
    };
    this.listeners.forEach(f2 => f2());
  }

  private goal(): string | null {
    if (this.queue.length || this.choosing) return null;
    switch (this.phase) {
      case 'landing': return 'Land softly inside the ring';
      case 'build': return this.allPlaced() ? 'Is everybody happy here?' : 'Build a town for eight people';
      case 'drive': return 'Follow the violet light to the end of the canyon';
      case 'storm': return 'Home, before the storm gets you';
      default: return null;
    }
  }

  // ---------- speaking ----------

  private talk(what: Line[], then: (() => void) | null = null) {
    this.queue = [...what];
    this.after = then;
    this.radio = null;
    this.begin();
  }
  private begin() {
    this.shown = 0;
    const l = this.queue[0];
    if (l) speak(...l);
    else {
      const then = this.after;
      this.after = null;
      then?.();
    }
    this.look();
  }
  private call(line: Line, seconds = 4.5) {
    if (this.queue.length) return;
    this.radio = { line, until: this.time + seconds };
    this.shown = 0;
    speak(...line);
  }
  /** Each of these is said once in every flight or drive. */
  private once(key: string, line: Line, seconds?: number) {
    if (this.said.has(key)) return;
    this.said.add(key);
    this.call(line, seconds);
  }
  next = () => {
    if (!this.queue.length) return;
    if (this.shown < this.queue[0][1].length) {
      this.shown = 9999;
      this.look();
      return;
    }
    this.queue.shift();
    this.begin();
  };

  // ---------- small helpers ----------

  /** Like setTimeout, but it waits while the game waits, and is forgotten when the story starts again. */
  private later(seconds: number, what: () => void) { this.soon.push({ at: this.time + seconds, what }); }

  private person = (id: string) => this.people.get(id)!;
  private everybody(pose: string, seconds: number) { for (const p of this.people.values()) if (p.model.visible && !p.walking) p.do(pose, seconds); }
  private curtain(then: () => void, speed = 1.6) { this.fade = { ...this.fade, to: 1, then, speed }; }
  private go(phase: Phase) {
    this.phase = phase;
    this.t = 0;
    this.pilot = false;
    this.said.clear();
    this.hands.clear();
    this.look();
  }
  private hour(h: number, seconds = 0) {
    this.hourTo = h;
    this.hourSpeed = seconds ? Math.abs(h - this.stage.hour) / seconds : 1e9;
  }
  private outward() { return Math.atan2(92 - 58, 24 - 16); }
  private ground(x: number, z: number, up = 0) { return V(x, this.land.at(x, z) + up, z); }
  private keep() {
    for (const k of ['land', 'town', 'drive', 'stones'] as const) this.best[k] = Math.max(this.best[k] ?? 0, this.result[k]);
    try {
      localStorage.setItem(KEPT, JSON.stringify(this.best));
    } catch { /* it is only for the stars on the first page */ }
  }

  // ---------- the parts of the story ----------

  private openTitle() {
    this.clean();
    this.buildAll();
    this.landShip(PAD.x, PAD.z);
    this.placePeople();
    this.stage.hour = 17.1;
    this.hour(17.1);
    setMood('mars');
    this.go('title');
  }
  private clean() {
    this.soon = [];
    this.town.clear();
    this.stands = [];
    this.picked = null;
    this.choosing = false;
    this.queue = [];
    this.after = null;
    this.radio = null;
    this.front = 999;
    this.weather = 0;
    for (const p of this.people.values()) { p.hide(); p.free = true; p.do(''); }
    for (const c of this.crates) this.stage.scene.remove(c);
    this.crates = [];
    this.rover.visible = false;
    this.stones.forEach(s => { s.here = true; });
    this.passengers.percival.visible = false;
    this.passengers.biscuit.visible = true;
    const p = this.person('percival');
    p.put(END.x + 3.5, END.z - 3.5, -2.2);
    p.free = false;
  }
  private buildAll() {
    for (const s of GOOD_TOWN) {
      this.stands.push(s);
      this.town.add(s, null);
    }
  }
  private landShip(x: number, z: number) {
    this.f = { ...newFlight(), x, z, y: this.land.at(x, z), vx: 0, vy: 0, vz: 0, how: 'down' };
    this.legs = 1;
    this.hatch = 1;
  }
  private placePeople() {
    [...CREW, 'biscuit'].forEach((id, i) => {
      const a = i * 0.72;
      this.person(id).put(8 + Math.cos(a) * 9, 10 + Math.sin(a) * 7, a);
      this.person(id).free = true;
    });
  }

  /** Buttons on the first and the last page. */
  start = (from: 'landing' | 'build' | 'drive') => this.curtain(() => {
    this.result = { land: 0, town: 0, drive: 0, stones: 0, choice: null, how: null };
    this.clean();
    if (from === 'landing') this.openIntro(lines(story.intro));
    else if (from === 'build') { this.landShip(PAD.x + 4, PAD.z - 3); this.placePeople(); this.openBuild(); }
    else { this.landShip(PAD.x + 4, PAD.z - 3); this.buildAll(); this.openDrive(); }
  });

  private openIntro(what: Line[]) {
    this.f = newFlight();
    this.legs = 0;
    this.hatch = 0;
    this.stage.hour = 9.2;
    this.hour(9.2);
    setMood('sky');
    this.go('intro');
    this.eye.set(this.f.x + 60, this.f.y + 26, this.f.z + 50);
    this.talk(what, () => this.go('landing'));
  }

  private down() {
    const f = this.f;
    const hit = f.hit!;
    if (f.how === 'broken') {
      this.flashes = 1;
      this.shake = 2.4;
      sound('bigLoss');
      this.dust.puff({ at: V(f.x, f.y + 3, f.z), n: 130, spread: 30, size: 5, grows: 12, life: 2.6, color: '#c9683e', a: 0.7, drag: 2 });
      this.dust.puff({ at: V(f.x, f.y + 3, f.z), n: 60, spread: 22, size: 3, grows: 7, life: 1.2, color: '#ffc06a', a: 0.9, drag: 2 });
      this.go('landed');
      this.ship.visible = false;
      this.later(1.5, () => this.curtain(() => { this.ship.visible = true; this.openIntro(lines(story.dream)); }));
      return;
    }
    sound('land');
    this.shake = 0.3 + hit.speed * 0.16;
    this.dust.puff({ at: V(f.x, f.y + 0.5, f.z), n: 90, spread: 24, size: 4, grows: 8, life: 2.4, color: '#e0986a', a: 0.5, drag: 1.6 });
    const stars = f.how === 'far' ? 1 : landingStars(hit);
    this.result.land = stars;
    this.keep();
    const far = f.how === 'far';
    this.go('landed');
    setMood('mars');
    const open = () => {
      this.talk(far ? [] : lines(story.landed[String(stars) as '1' | '2' | '3']), () => {
        sound('join');
        [...CREW, 'biscuit'].forEach((id, i) => this.later(0.9 + i * 0.62, () => this.stepOut(id, i)));
        this.later(8.6, () => this.openBuild());
      });
    };
    if (far) this.talk(lines(story.far), () => this.curtain(() => { this.landShip(PAD.x, PAD.z); this.hatch = 0; open(); }));
    else this.later(0.9, open);
  }
  private shipTurn() { return Math.atan2(-this.f.x, -this.f.z); }
  private stepOut(id: string, i: number) {
    const p = this.person(id);
    const a = this.shipTurn();
    p.put(this.f.x + Math.sin(a) * 3, this.f.z + Math.cos(a) * 3, a);
    const side = ((i % 3) - 1) * 4.5;
    const on = 15 + Math.floor(i / 3) * 4.5;
    p.free = false;
    const foot = () => p.go(this.f.x + Math.sin(a) * on + Math.cos(a) * side, this.f.z + Math.cos(a) * on - Math.sin(a) * side, () => { p.do(i % 3 === 1 ? 'cheer' : 'look', 4); p.free = true; });
    p.go(this.f.x + Math.sin(a) * 10.5, this.f.z + Math.cos(a) * 10.5, foot);
  }

  private openBuild() {
    this.go('build');
    this.hatch = 1;
    this.yaw = -0.42;
    this.pitch = 0.8;
    this.far = 96;
    this.mid = { x: 0, z: -4 };
    this.stage.hour = Math.max(this.stage.hour, 9.2);
    this.hour(10, 4);
    marsData.crates.forEach((id, i) => {
      const c = makeCrate({ home: '#e4572e', iceWorks: '#8fd0e2', greenhouse: '#4f9a3f', solarField: '#1f4583', radioMast: '#ffb52e' }[id] ?? '#e4572e');
      const a = this.shipTurn() + 1.1 + i * 0.3;
      const [x, z] = [this.f.x + Math.sin(a) * 14, this.f.z + Math.cos(a) * 14];
      c.position.set(x, this.land.at(x, z), z);
      c.rotation.y = i * 0.7;
      c.userData.id = id;
      this.stage.scene.add(c);
      this.crates.push(c);
    });
    this.talk(lines(story.build));
  }
  private left(): Record<string, number> {
    const n: Record<string, number> = {};
    for (const id of marsData.crates) n[id] = (n[id] ?? 0) + 1;
    for (const s of this.stands) n[s.id] = (n[s.id] ?? 0) - 1;
    return n;
  }
  private allPlaced() { return this.stands.length >= marsData.crates.length; }
  /** The button puts a crate down again on the second click. The key always takes it. */
  pick = (id: string, always = false) => {
    if (this.phase !== 'build' || (this.left()[id] ?? 0) <= 0) return;
    if (this.queue.length) { this.queue = []; this.after = null; }
    this.picked = this.picked === id && !always ? null : id;
    this.look();
  };
  private canPlace(s: Spot | null) { return !!s && this.town.free.some(q => q.i === s.i && q.j === s.j) && !this.stands.some(t => t.i === s.i && t.j === s.j); }
  private place(id: string, s: Spot) {
    const it: Stands = { id, i: s.i, j: s.j, n: this.number++ };
    const crate = this.crates.find(c => c.userData.id === id);
    const from = crate ? crate.position.clone() : this.ground(this.f.x + 12, this.f.z);
    if (crate) {
      this.stage.scene.remove(crate);
      this.crates = this.crates.filter(c => c !== crate);
    }
    this.stands.push(it);
    this.town.add(it, from);
    sound('drive');
    if ((this.left()[id] ?? 0) <= 0) this.picked = null;
    this.hour(10 + this.stands.length * 0.75, 5);
    const some = [...this.people.values()].filter(p => p.free && p.model.visible).slice(0, 3);
    const at = { x: s.i * 14, z: s.j * 14 };
    some.forEach((p, i) => p.go(at.x + Math.cos(i * 2 + 1) * 8, at.z + Math.sin(i * 2 + 1) * 8, () => { p.face(at.x, at.z); p.do('work', 3); }));
    this.judge();
  }
  private judged = '';
  private judge() {
    if (!this.allPlaced()) { this.judged = ''; return; }
    const s = sums(this.stands);
    const missing = GOODS.find(g => s.has[g] < s.needs[g]);
    const key = missing ?? 'ready';
    if (key === this.judged) return;
    this.judged = key;
    if (missing) this.call([missing === 'food' ? 'ben' : 'uma', story.short[missing as Good]], 9);
    else this.call(lines(story.ready)[0], 8);
  }
  /** Whoever would rather not build lets Uma do it. */
  buildForMe = () => {
    if (this.phase !== 'build') return;
    this.picked = null;
    this.queue = [];
    for (const s of [...this.stands]) this.lift(s, false);
    GOOD_TOWN.forEach((s, i) => this.later(i * 0.45, () => { if (this.phase === 'build' && this.canPlace(s)) this.place(s.id, s); }));
  };
  private lift(s: Stands, hold = true) {
    const at = this.town.remove(s);
    this.stands = this.stands.filter(t => t !== s);
    if (at) this.dust.puff({ at: at.add(V(0, 1, 0)), n: 24, spread: 7, size: 2.5, grows: 4, life: 1, color: '#e0986a', a: 0.4, drag: 2 });
    sound('crate');
    if (hold) this.picked = s.id;
    this.judged = '';
  }

  finishTown = () => {
    if (this.phase !== 'build' || !sums(this.stands).enough) return;
    this.result.town = townStars(this.stands);
    this.keep();
    this.picked = null;
    for (const c of this.crates) this.stage.scene.remove(c);
    this.crates = [];
    this.go('evening');
    sound('triumph');
    this.everybody('cheer', 2);
    this.hour(17.52, 5);
    this.yaw = 1.98;
    this.pitch = 0.13;
    this.far = 84;
    this.mid = { x: 0, z: -4 };
    const near = [...this.people.values()].filter(p => p.model.visible && p.id !== 'percival');
    near.forEach((p, i) => {
      p.free = false;
      const k = (i % 5) * 2.5 - 5;
      const row = Math.floor(i / 5) * 2.4;
      p.go(33 + k * 0.41 + row, 3 + k * 0.91 - row * 0.4, () => { p.turn = -0.92; p.do('look'); });
    });
    this.later(4.2, () => this.talk(lines(story.evening), () => {
      this.hour(20.6, 6);
      const { loud, green } = opinions(this.stands);
      this.later(2.6, () => this.talk([story.night[loud ? 'loud' : 'calm'], story.night[green ? 'green' : 'bare'], ...story.call] as Line[], () => this.curtain(() => this.openDrive())));
    }));
  };

  private openDrive() {
    this.stage.hour = 8.1;
    this.hour(8.1);
    this.go('drive');
    setMood('mars');
    this.found = 0;
    this.front = 999;
    this.weather = 0;
    this.rover.visible = true;
    this.hatch = 1;
    this.placePeople();
    this.person('rosa').hide();
    this.person('biscuit').hide();
    this.passengers.biscuit.visible = true;
    this.passengers.percival.visible = false;
    const wave = CREW.filter(id => id !== 'rosa');
    wave.forEach((id, i) => {
      const p = this.person(id);
      p.free = false;
      p.put(50 + (i % 4) * 2.1, 24 + Math.floor(i / 4) * 2.3 + (i % 2), 2.6);
      p.do('wave', 14);
    });
    this.later(15, () => wave.forEach(id => { this.person(id).free = true; }));
    this.r = newRover(DOOR.x + 3, DOOR.z, this.outward(), this.land);
    this.r2.turn = this.r.turn;
    this.tracks.lift();
    this.eye.copy(this.ground(this.r.x - 4, this.r.z + 14, 5));
    this.talk(lines(story.drive));
  }

  private arrive() {
    this.result.stones = this.found;
    this.go('found');
    setMood('quiet');
    sound('bigArrival', { loud: 0.5 });
    this.person('percival').do('wave', 4);
    this.later(1.8, () => this.talk(lines(story.found), () => {
      this.front = stormAt(-5);
      this.t = 100;
      setMood('danger');
      sound('warning');
      this.talk(lines(story.storm), () => { this.choosing = true; this.look(); });
    }));
  }
  choose = (id: string) => {
    if (!this.choosing) return;
    const c = story.choices.find(x => x.id === id)!;
    this.choosing = false;
    this.result.choice = id;
    sound('choose');
    this.talk([c.says as Line], () => {
      if (id === 'friend') { this.person('percival').hide(); this.passengers.percival.visible = true; }
      if (id === 'battery') this.r.power = 1;
      this.r = { ...this.r, turn: Math.atan2(338 - this.r.x, -124 - this.r.z), speed: 0, slide: 0 };
      this.r2.turn = this.r.turn;
      this.r2.look = 0;
      this.tracks.lift();
      this.clock = id === 'warm' ? 3 : 0;
      this.dusty = 0;
      this.swallowed = 0;
      this.go('storm');
      this.call(['biscuit', story.go], 4);
    });
  };
  /** How far the storm is behind the rover. */
  private gap() { return -(this.r.x * AHEAD.x + this.r.z * AHEAD.z) < this.front ? this.front + (this.r.x * AHEAD.x + this.r.z * AHEAD.z) : 0; }

  private openHome(how: 'ahead' | 'dusty' | 'rescued') {
    this.result.how = how;
    this.result.stones = this.found;
    this.result.drive = driveStars(this.found, this.dusty, how === 'rescued');
    this.keep();
    const begin = () => {
      this.go('home');
      sound('relief');
      this.yaw = 2.2;
      this.pitch = 0.27;
      this.far = 78;
      this.mid = { x: 2, z: -4 };
      const door = { x: 30, z: 12 };
      this.r = { ...this.r, x: door.x, z: door.z, y: this.land.at(door.x, door.z), turn: -1.9, speed: 0, slide: 0 };
      this.r2.turn = this.r.turn;
      this.tracks.lift();
      // Nobody stands outside in a storm.
      for (const p of this.people.values()) if (p.id !== 'percival' || this.result.choice === 'friend') p.hide();
      this.front = Math.min(this.front, 260);
      this.hour(17.2, 14);
      this.talk(lines(story.home[how]));
    };
    if (how === 'rescued') this.curtain(begin);
    else begin();
  }
  private clearSky() {
    this.front = 999;
    this.stage.hour = 17.3;
    this.hour(17.3);
    setMood('mars');
    this.placePeople();
    this.person('rosa').put(33, 16, -1);
    if (this.result.choice !== 'battery') {
      const p = this.person('percival');
      p.put(27, 17, -2);
      p.free = true;
      this.passengers.percival.visible = false;
    }
    this.everybody('cheer', 3);
    const c = this.result.choice ?? 'friend';
    this.talk(lines(story.after[c as 'friend']), () => { this.go('end'); sound('triumph'); });
  }
  lookAround = () => {
    this.go('free');
    this.pitch = 0.5;
    this.far = 80;
    this.hour(17.3);
  };
  toTitle = () => this.curtain(() => this.openTitle());
  togglePilot = () => { this.pilot = !this.pilot; this.look(); };
  togglePause = () => { this.paused = !this.paused; this.hands.clear(); this.look(); };
  /** In or out of the rover, when nothing else is to do. */
  getIn = () => {
    if (this.phase === 'free') { this.go('roam'); this.person('rosa').hide(); this.r2.look = 0; }
    else if (this.phase === 'roam') { this.go('free'); this.person('rosa').put(this.r.x + 3, this.r.z + 2); this.person('rosa').free = true; this.mid = { x: this.r.x, z: this.r.z }; }
  };
  /** Puts the rover back into the middle of the way. */
  free = () => {
    if (!['drive', 'storm', 'roam'].includes(this.phase)) return;
    const back = this.phase === 'storm';
    // A few steps along the way, where there is certainly room.
    let best = { x: DOOR.x, z: DOOR.z, turn: this.outward() };
    let near = Infinity;
    for (let i = 0; i <= 200; i++) {
      const probe = newRover(...inCanyon(i / 200), 0, this.land);
      const d = Math.hypot(probe.x - this.r.x, probe.z - this.r.z);
      if (d < near) {
        near = d;
        const [nx, nz] = inCanyon(clamp(i / 200 + (back ? -0.02 : 0.02)));
        best = { x: probe.x, z: probe.z, turn: Math.atan2(nx - probe.x, nz - probe.z) };
      }
    }
    this.r = { ...newRover(best.x, best.z, best.turn, this.land), power: this.r.power, drove: this.r.drove };
    this.r2.turn = this.r.turn;
    this.stuck = 0;
    this.tracks.lift();
    sound('drive');
  };

  // ---------- keys and mouse ----------

  private press(code: string) {
    if (code === 'Escape' || code === 'KeyP') {
      if (this.picked) { this.picked = null; this.look(); return; }
      if (this.phase !== 'title' && this.phase !== 'end') this.togglePause();
      return;
    }
    if (this.paused) return;
    if (this.phase === 'title' && (code === 'Space' || code === 'Enter') && !(document.activeElement instanceof HTMLButtonElement)) { this.start('landing'); return; }
    if ((code === 'Space' || code === 'Enter') && this.queue.length) { this.next(); return; }
    if (this.phase === 'build' && /^Digit[1-5]$/.test(code)) this.pick(BUILDINGS[Number(code.slice(5)) - 1].id, true);
    if (code === 'KeyR') this.free();
    if (code === 'KeyE') this.getIn();
  }

  private ray(x: number, y: number): THREE.Ray {
    const c = new THREE.Raycaster();
    c.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), this.stage.camera);
    return c.ray;
  }
  /** Where a line from the eye meets the ground. */
  private hit(x: number, y: number): THREE.Vector3 | null {
    const ray = this.ray(x, y);
    const p = ray.origin.clone();
    for (let i = 0; i < 600; i++) {
      p.addScaledVector(ray.direction, 0.8);
      if (p.y < this.land.at(p.x, p.z)) return p;
    }
    return null;
  }
  private click(x: number, y: number) {
    if (this.paused) return;
    if (this.queue.length) { this.next(); return; }
    if (this.phase === 'build' && this.picked) {
      const p = this.hit(x, y);
      const s = p && spotAt(p.x, p.z);
      if (s && this.canPlace(s)) this.place(this.picked, s);
      return;
    }
    if (!['build', 'free', 'title'].includes(this.phase)) return;
    const cast = new THREE.Raycaster();
    cast.ray.copy(this.ray(x, y));
    const here = [...this.people.values()].filter(p => p.model.visible);
    const who = cast.intersectObjects(here.map(p => p.model.userData.hit as THREE.Object3D))[0]?.object.userData.who as Somebody | undefined;
    if (who && this.phase !== 'title') {
      const all = (story.chat as Record<string, string[]>)[who.id] ?? [];
      const n = ((who.model.userData.n as number) ?? -1) + 1;
      who.model.userData.n = n;
      who.face(this.eye.x, this.eye.z);
      if (!who.walking) who.do('wave', 2);
      if (all.length) this.call([who.id, all[n % all.length]], 6);
      this.look();
      return;
    }
    if (this.phase === 'build') {
      const p = this.hit(x, y);
      const s = p && spotAt(p.x, p.z);
      const there = s && this.stands.find(t => t.i === s.i && t.j === s.j);
      if (there && !this.town.busy) { this.lift(there); this.look(); }
    }
    if (this.phase === 'free') {
      const p = this.hit(x, y);
      if (p && Math.hypot(p.x - this.r.x, p.z - this.r.z) < 4) this.getIn();
    }
  }
  private drag(dx: number, dy: number) {
    if (['build', 'free', 'evening', 'home', 'end'].includes(this.phase)) {
      this.yaw -= dx * 0.0052;
      this.pitch = clamp(this.pitch + dy * 0.0042, 0.12, 1.4);
    } else if (['drive', 'storm', 'roam'].includes(this.phase)) this.r2.look -= dx * 0.005;
  }

  private tip(): NonNullable<View['town']>['tip'] {
    if (!this.hands.mouse.inside || !this.spot || this.hands.dragging) return null;
    const { x, y } = this.hands.mouse;
    const here = this.stands.find(t => t.i === this.spot!.i && t.j === this.spot!.j);
    const word = (id: string, s: Spot, others: Stands[]) => {
      const { gives, why } = givesAt(id, s, others);
      const made = GOODS.filter(g => gives[g] > 0).map(g => `${gives[g]} ${g}`);
      return [...made, ...why];
    };
    const named = (id: string) => BUILDINGS.find(b => b.id === id)!.name;
    if (here && !this.picked) return { x, y, title: named(here.id), lines: [...word(here.id, here, this.stands.filter(t => t !== here)), 'Click to move it'], good: true };
    if (!this.picked) return null;
    if (!this.canPlace(this.spot)) return { x, y, title: here ? 'Something stands here' : 'Too steep', lines: [], good: false };
    const say = word(this.picked, this.spot, this.stands);
    // Neighbours can gain from it too.
    const now = sums(this.stands);
    const then = sums([...this.stands, { id: this.picked, ...this.spot, n: -1 }]);
    const own = givesAt(this.picked, this.spot, this.stands).gives;
    for (const g of GOODS) {
      const more = then.has[g] - now.has[g] - own[g];
      if (more > 0) say.push(`+${more} ${g} for a neighbour`);
    }
    return { x, y, title: named(this.picked), lines: say, good: true };
  }

  // ---------- every moment ----------

  /** One step of everything. Long steps are cut into short ones, so that nothing flies through the ground. */
  update(dt: number) {
    if (this.paused) { hum({}); return; }
    this.time += dt;
    this.t += dt;
    this.shown += dt * 52;
    if (this.radio && this.time > this.radio.until) this.radio = null;
    const due = this.soon.filter(x => x.at <= this.time);
    if (due.length) {
      this.soon = this.soon.filter(x => x.at > this.time);
      due.forEach(x => x.what());
    }
    // the curtain
    const c = this.fade;
    if (c.now !== c.to) c.now = c.to > c.now ? Math.min(c.to, c.now + dt * c.speed) : Math.max(c.to, c.now - dt * c.speed);
    // Also when it was dark already, or a button pressed in the dark would wait for ever.
    if (c.now === 1 && c.then) {
      const then = c.then;
      c.then = null;
      c.to = 0;
      then();
    }
    const gapH = this.hourTo - this.stage.hour;
    this.stage.hour += Math.sign(gapH) * Math.min(Math.abs(gapH), this.hourSpeed * dt);
    this.flashes = Math.max(0, this.flashes - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * (1.2 + this.shake));
    const n = Math.max(1, Math.ceil(dt / 0.0167));
    let noise = { fire: 0, motor: 0, turns: 0, wind: 0.05 };
    if (this.phase === 'landing') noise = { ...noise, ...this.flyStep(dt, n) };
    if (['drive', 'storm', 'roam', 'found'].includes(this.phase)) noise = { ...noise, ...this.driveStep(dt, n) };
    this.models(dt);
    this.cameraStep(dt);
    hum({ ...noise, wind: Math.max(noise.wind, this.weather * 0.9) });
    this.sinceView += dt;
    if (this.sinceView > 0.05) {
      this.sinceView = 0;
      this.look();
    }
  }

  private heading() {
    const dx = PAD.x - newFlight().x;
    const dz = PAD.z - newFlight().z;
    const d = Math.hypot(dx, dz);
    return { fx: dx / d, fz: dz / d };
  }
  private flyStep(dt: number, n: number) {
    const h = this.hands;
    const { fx, fz } = this.heading();
    for (let i = 0; i < n && this.f.how === 'flying'; i++) {
      const own = { engine: h.is('Space') || h.held ? 1 : 0, x: fx * h.ahead - fz * h.right, z: fz * h.ahead + fx * h.right };
      this.f = fly(this.f, this.pilot ? autopilot(this.f, this.land) : own, this.land, dt / n);
    }
    const f = this.f;
    const high = heightOver(f, this.land);
    if (high < 62) this.legs = Math.min(1, this.legs + dt * 0.8);
    if (high < 62) this.once('legs', ['uma', 'Legs out. They are all there. I counted twice.'], 3);
    if (high < 120 && Math.hypot(f.x - PAD.x, f.z - PAD.z) > 60) this.once('side', ['rosa', 'The ring is over there. Lean towards it, and burn.'], 3.5);
    if (f.fuel < 0.25) this.once('fuel', ['biscuit', 'The tank is nearly empty. I mention it only because it is nearly empty.'], 4);
    if (f.burn > 0.1 && high < 46) {
      const k = f.burn * (1 - high / 46);
      if (Math.random() < k * dt * 90) {
        const a = Math.random() * 6.283;
        this.dust.puff({ at: this.ground(f.x + Math.cos(a) * 3, f.z + Math.sin(a) * 3, 0.5), speed: V(Math.cos(a) * 24 * k, 2.5, Math.sin(a) * 24 * k), n: 2, spread: 3, size: 2.5, grows: 8, life: 1.7, a: 0.34, color: '#e0986a', drag: 1.3 });
      }
    }
    if (f.burn > 0.2 && Math.random() < dt * 40) this.dust.puff({ at: V(f.x, f.y - 7, f.z), speed: V(f.vx, f.vy - 26, f.vz), spread: 2, size: 2, grows: 4, life: 0.9, a: 0.16, color: '#fff0e0', drag: 1 });
    if (f.burn > 0.3) this.shake = Math.max(this.shake, 0.12);
    if (f.how !== 'flying') this.down();
    return { fire: f.burn, wind: clamp(Math.abs(f.vy) / 50) * 0.5 };
  }

  private driveStep(dt: number, n: number) {
    const h = this.hands;
    const storms = this.phase === 'storm';
    const talking = this.queue.length > 0 || this.phase === 'found';
    if (storms && !talking) this.clock += dt;
    if (storms) this.front = stormAt(this.clock);
    const depth = this.front < 990 ? inStorm(this.r.x, this.r.z, this.front) : 0;
    let bump = 0;
    for (let i = 0; i < n; i++) {
      const own = talking ? { gas: 0, turn: 0, brake: true } : { gas: h.ahead, turn: -h.right, brake: h.is('Space') };
      const feet = ((storms && this.t < RUNUP) || (this.pilot && this.phase !== 'roam')) && !talking ? steer(this.r, storms ? -1 : 1) : own;
      const quick = !storms ? 1 : this.result.choice === 'friend' ? 0.9 : this.result.choice === 'battery' ? 1.1 : 1;
      this.r = drive(this.r, feet, this.land, dt / n, depth, this.time, { quick });
      if (this.phase === 'roam') this.r.power = 1;
      bump = Math.max(bump, this.r.bump);
      this.stuck = !talking && Math.abs(feet.gas) > 0 && Math.abs(this.r.speed) < 1 ? this.stuck + dt / n : 0;
    }
    const r = this.r;
    if (bump > 0.18) {
      this.shake = Math.max(this.shake, bump * 0.9);
      this.r2.bounceV -= bump * 5;
      sound('crate', { loud: Math.min(1, bump * 1.6) });
    }
    const fast = clamp(Math.abs(r.speed) / 25);
    if (r.ground && Math.random() < (fast + Math.abs(r.slide) * 0.12) * dt * 95) {
      const s = Math.random() < 0.5 ? -1 : 1;
      const [sx, sz] = [Math.sin(r.turn), Math.cos(r.turn)];
      this.dust.puff({ at: V(r.x - sx * 2.3 + sz * s * 1.6, r.y + 0.3, r.z - sz * 2.3 - sx * s * 1.6), speed: V(-sx * r.speed * 0.15, 1.1 + fast, -sz * r.speed * 0.15), spread: 1.3, size: 1.6, grows: 4.6, life: 1.7, a: 0.2, color: '#d08a60', drag: 1.2 });
    }
    if (r.ground) this.tracks.add(r.x, r.z, this.land, 0.55 + Math.min(0.45, Math.abs(r.slide) * 0.12));
    else this.tracks.lift();
    for (const s of this.stones) if (s.here && Math.hypot(s.x - r.x, s.z - r.z) < 4.4) {
      s.here = false;
      this.found += 1;
      sound('idea');
      this.dust.puff({ at: this.ground(s.x, s.z, 1.5), n: 26, spread: 6, size: 0.8, grows: 0.3, life: 1, color: '#8fe3ff', a: 0.95, drag: 1.5 });
      if (this.found === 3) this.once('three', ['noor', 'Three already! They hum when you hold them. I am writing that down.']);
      if (this.found === this.stones.length) this.once('all', ['noor', 'That is all of them! I may have to sit down.']);
    }
    if (this.phase === 'drive' && !talking) {
      if (r.power < 0.3) this.once('power', ['biscuit', 'The battery is getting low. Do you drive at home like this, too?']);
      if (r.power <= 0) { this.r.power = 0.35; this.call(['biscuit', 'Empty. I have lent you some of mine. I can feel my toes going.']); }
      if (Math.hypot(r.x - END.x, r.z - END.z) < 17) this.arrive();
    }
    if (storms && !talking) {
      if (depth > 0.15) this.dusty += dt;
      this.swallowed = depth > 0.7 ? this.swallowed + dt : Math.max(0, this.swallowed - dt);
      if (depth > 0.3) this.once('inside', ['rosa', 'It has got us! Keep to the middle and don\'t stop!']);
      else if (this.gap() < 60 && this.clock > 9) this.once('close', ['biscuit', 'It is close. I can read it its rights from here.']);
      if (Math.hypot(r.x - DOOR.x, r.z - DOOR.z) < DOOR.r || r.x < DOOR.x) this.openHome(this.dusty < 1 ? 'ahead' : 'dusty');
      else if (this.swallowed > 13 || r.power <= 0) this.openHome('rescued');
    }
    return { motor: this.phase === 'found' ? 0.3 : 0.5 + 0.5 * Math.abs(talking ? 0 : h.ahead), turns: fast, wind: 0.06 + fast * 0.14 + depth * 0.5 };
  }

  private models(dt: number) {
    const time = this.time;
    const f = this.f;
    // the ship
    const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.shipTurn0());
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.leanZ, 0, -f.leanX));
    this.ship.quaternion.copy(lean).multiply(turn);
    this.ship.position.set(f.x, f.y, f.z);
    (this.ship.userData.set as (a: number, b: number, c: number) => void)(f.burn, this.legs, time);
    const hatch = this.ship.userData.hatch!;
    const opens = (this.phase === 'landed' && this.t > 1 && f.how === 'down' && !this.queue.length) || !['landed', 'intro', 'landing'].includes(this.phase);
    if (opens) this.hatch = Math.min(1, this.hatch + dt * 0.9);
    hatch.rotation.x = smooth(0, 1, this.hatch) * 2.09;
    hatch.scale.y = 1 + smooth(0.3, 1, this.hatch) * 0.9;
    const flying = this.phase === 'landing' || this.phase === 'intro';
    this.target.visible = flying || this.phase === 'landed' || this.phase === 'title';
    this.target.userData.move?.(time, dt);
    this.shadow.visible = this.thread.visible = this.phase === 'landing';
    if (this.shadow.visible) {
      const g = this.land.at(f.x, f.z);
      this.shadow.position.set(f.x, g + 0.5, f.z);
      const near = Math.hypot(f.x - PAD.x, f.z - PAD.z) < PAD.r;
      this.shadow.material.color.set(near ? '#7be06a' : '#ffffff');
      this.shadow.scale.setScalar(1 + (f.y - g) * 0.013);
      const p = this.thread.geometry.attributes.position as THREE.BufferAttribute;
      p.setXYZ(0, f.x, g + 0.4, f.z);
      p.setXYZ(1, f.x, f.y, f.z);
      p.needsUpdate = true;
    }
    // the town
    const m = this.hands.mouse;
    if (this.phase === 'build' && m.inside && !this.hands.dragging) {
      const p = this.hit(m.x, m.y);
      this.spot = p ? spotAt(p.x, p.z) : null;
      if (this.spot && Math.hypot(this.spot.i, this.spot.j) > 6) this.spot = null;
    } else if (this.phase !== 'build') this.spot = null;
    this.town.showSquares(this.phase === 'build' && !!this.picked, this.stands);
    this.town.hover(this.phase === 'build' ? this.picked : null, this.spot, this.canPlace(this.spot), time);
    this.town.move(dt, time, this.stage.sunDir, this.stage.lamps);
    // everybody
    const rounds: Round[] = this.stands.map(s => ({ x: s.i * 14, z: s.j * 14, r: 6.6 }));
    if (this.phase !== 'landed') rounds.push({ x: f.x, z: f.z, r: 6 });
    const places = this.stands.length
      ? [...this.stands.map(s => ({ x: s.i * 14, z: s.j * 14, work: true })), { x: 10, z: 12, work: false }]
      : [{ x: f.x + 22, z: f.z - 8, work: false }, { x: -30, z: 8, work: false }, { x: -8, z: -4, work: false }];
    const a = this.shipTurn();
    for (const p of this.people.values()) {
      p.move(dt, time, this.land, rounds, places);
      if (this.phase !== 'landed') continue;
      // On the ramp they stand higher than the ground.
      const on = (p.x - f.x) * Math.sin(a) + (p.z - f.z) * Math.cos(a);
      if (Math.hypot(p.x - f.x, p.z - f.z) < 9.5) p.model.position.y = f.y + 3.5 * (1 - smooth(3, 9.2, on));
    }
    this.roverModel(dt);
    for (const b of Object.values(this.passengers)) (b.userData.pose as (...x: unknown[]) => void)(0, 0, '', time);
    // light and weather
    for (const s of this.stones) {
      s.g.visible = s.here;
      s.g.rotation.y = time * 0.8;
      s.g.position.y = this.land.at(s.x, s.z) + 0.25 + Math.sin(time * 2 + s.x) * 0.2;
    }
    const show = (x: THREE.Mesh, on: boolean) => {
      x.visible = on;
      (x.material as THREE.ShaderMaterial).uniforms.time.value = time;
    };
    show(this.pillar, this.phase === 'drive');
    show(this.door, this.phase === 'storm');
    // The ground breathes: eleven seconds here, eleven minutes in the story.
    const breath = Math.max(0, Math.sin((time / 11) * 6.283));
    this.vent.intensity = 8 + breath * 42;
    if (breath > 0.1 && Math.random() < breath * dt * 16 && Math.hypot(this.eye.x - END.x, this.eye.z - END.z) < 160) {
      this.dust.puff({ at: this.vent.position.clone().setY(this.vent.position.y - 1), speed: V(0.4, 3.4 * breath, 0.2), spread: 1, size: 1.3, grows: 2.2, life: 3, color: '#ffe3cc', a: 0.3, drag: 0.35 });
    }
    if (this.phase === 'found' && this.front < 990) this.front = Math.max(stormAt(0), this.front - dt * 5);
    if (this.phase === 'home') this.front -= dt * (this.front > 60 ? 42 : 34);
    const over = this.phase === 'home' && this.front < -330;
    if (over && !this.queue.length && this.t > 7 && this.weather < 0.06) this.clearSky();
    const at = this.phase === 'home' ? { x: 0, z: 0 } : this.r;
    const near = this.front > 990 ? 0 : this.phase === 'home' ? smooth(210, 20, this.front) * smooth(-330, -170, this.front) : Math.max(0.3 * smooth(420, 60, this.gap()), inStorm(at.x, at.z, this.front));
    this.weather += (near - this.weather) * Math.min(1, dt * 1.6);
    this.stage.storm = this.weather;
    this.storm.move(this.front, time, dt, this.front < 990 ? smooth(-330, -120, this.front) : 0, 0.55 + 0.5 * (1 - this.stage.lamps));
    if (this.storm.lightning && this.phase !== 'found') {
      this.flashes = Math.max(this.flashes, 0.1);
      sound('bigCrisis', { loud: 0.28 });
    }
    if (this.weather > 0.35 && Math.random() < this.weather * dt * 90) {
      const w = V(AHEAD.x, 0, AHEAD.z).multiplyScalar(36);
      const p = this.eye.clone().add(V((Math.random() - 0.5) * 60, (Math.random() - 0.4) * 18, (Math.random() - 0.5) * 60)).addScaledVector(w, -0.35);
      this.dust.puff({ at: p, speed: w, spread: 5, size: 3, grows: 6, life: 1.1, a: 0.2 * this.weather, color: '#c0764a', drag: 0.1 });
    }
    // Dust that drifts past on a quiet day.
    if (Math.random() < dt * 7) this.dust.puff({ at: this.aim.clone().add(V((Math.random() - 0.5) * 120, 0.5 + Math.random() * 5, (Math.random() - 0.5) * 120)), speed: V(3.2, 0.25, 1.3), spread: 0.6, size: 0.16, grows: 0.05, life: 5, a: 0.55, color: '#ffe2c6', drag: 0 });
    this.dust.move(dt, this.land, this.stage.renderer.domElement.height * 0.9, 0.35 + 0.65 * (1 - this.stage.lamps * (1 - this.weather)));
  }
  /** While it flies it does not turn, so that nobody gets dizzy. */
  private shipTurn0() { return this.phase === 'landing' || this.phase === 'intro' ? Math.atan2(-PAD.x, -PAD.z) : this.shipTurn(); }

  private roverModel(dt: number) {
    const r = this.r;
    if (!this.rover.visible) return;
    const u = this.rover.userData as unknown as { body: THREE.Group; wheels: { arm: THREE.Group; roll: THREE.Group; x: number; z: number }[]; whip: THREE.Group; flag: THREE.Mesh; spot: THREE.SpotLight; driver: Model };
    const up = r.ground ? V(...this.land.up(r.x, r.z)) : V(0, 1, 0);
    const tilt = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up.lerp(V(0, 1, 0), 0.15).normalize());
    this.r2.tilt.slerp(tilt, Math.min(1, dt * (r.ground ? 9 : 1.5)));
    this.rover.position.set(r.x, r.y, r.z);
    this.rover.quaternion.copy(this.r2.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r.turn));
    // The body hangs on springs.
    const s = this.r2;
    s.bounceV += (-s.bounce * 130 - s.bounceV * 9 + (r.ground ? 0 : 14)) * dt;
    s.bounce = clamp(s.bounce + s.bounceV * dt, -0.35, 0.3);
    u.body.position.y = s.bounce;
    u.body.rotation.set(clamp(-r.slide * 0.002, -0.05, 0.05) - s.bounceV * 0.008, 0, clamp(r.slide * 0.028, -0.14, 0.14));
    s.spin += (r.speed / 0.72) * dt;
    const steerTo = ['drive', 'storm', 'roam'].includes(this.phase) && !this.queue.length ? (this.pilot && this.phase !== 'roam' ? steer(r, this.phase === 'storm' ? -1 : 1).turn : -this.hands.right) : 0;
    for (const w of u.wheels) {
      const p = V(w.x, 0.72, w.z).applyQuaternion(this.rover.quaternion).add(this.rover.position);
      const g = this.land.at(p.x, p.z) + 0.72 - p.y;
      w.arm.position.y += (0.72 + clamp(g, -0.35, 0.45) - w.arm.position.y) * Math.min(1, dt * 18);
      w.roll.rotation.x = s.spin;
      const way = w.z > 0.5 ? steerTo * 0.42 : w.z < -0.5 ? -steerTo * 0.25 : 0;
      w.arm.rotation.y += (way - w.arm.rotation.y) * Math.min(1, dt * 9);
    }
    u.whip.rotation.set(-clamp(r.speed * 0.012, -0.3, 0.35) + Math.sin(this.time * 9) * 0.03, 0, Math.sin(this.time * 7) * 0.04 + r.slide * 0.03);
    u.spot.intensity = (0.1 + Math.max(this.stage.lamps, this.weather)) * 620;
  }

  // ---------- the camera ----------

  private cameraStep(dt: number) {
    let eye = this.eye.clone();
    let aim = this.aim.clone();
    let speed = 3;
    let wide = 46;
    let model = 1;
    let shadows = 95;
    const f = this.f;
    const h = this.hands;
    const orbit = (cx: number, cz: number, up = 2) => {
      const c = this.ground(cx, cz, up);
      const flat = Math.cos(this.pitch) * this.far;
      eye = c.clone().add(V(Math.sin(this.yaw) * flat, Math.sin(this.pitch) * this.far, Math.cos(this.yaw) * flat));
      aim = c;
    };
    switch (this.phase) {
      case 'title': {
        const a = 0.55 + Math.sin(this.time * 0.05) * 0.5;
        eye = V(Math.sin(a) * 62 - 14, 17, Math.cos(a) * 62);
        aim = V(-13, 9, -6);
        model = 1;
        break;
      }
      case 'intro': {
        const a = 0.9 + this.t * 0.06;
        eye = V(f.x + Math.sin(a) * 34, f.y + 15, f.z + Math.cos(a) * 34);
        aim = V(f.x + 6, f.y + 6, f.z - 4);
        model = 0.3;
        speed = this.t < 0.1 ? 1e3 : 2;
        break;
      }
      case 'landing': {
        const high = heightOver(f, this.land);
        const { fx, fz } = this.heading();
        const k = smooth(8, 130, high);
        const back = mix(37, 48, k);
        eye = V(f.x - fx * back, f.y + mix(25, 40, k), f.z - fz * back);
        // The eye goes to the ring while the ship is high, and to the ship when it is low.
        aim = V(mix(f.x, PAD.x, 0.3 * k), mix(f.y + 4, (f.y + 6) * 0.7, k), mix(f.z, PAD.z, 0.3 * k));
        speed = 4.5;
        wide = 52;
        model = 0.15;
        break;
      }
      case 'landed': {
        const a = this.shipTurn() + 0.55;
        const d = f.how === 'broken' ? 60 : 37;
        eye = V(f.x + Math.sin(a) * d, f.y + (f.how === 'broken' ? 26 : 8), f.z + Math.cos(a) * d);
        aim = V(f.x, f.y + 7.6, f.z);
        speed = 1.9;
        model = 0.7;
        break;
      }
      case 'found': {
        const p = this.ground(END.x + 3.5, END.z - 3.5, 1.6);
        if (this.t > 99) {
          // Looks back over everybody's heads, to what is coming.
          const r = this.r;
          const l = Math.hypot(END.x + 6 - r.x, END.z - r.z) || 1;
          const [fx, fz] = [(END.x + 6 - r.x) / l, (END.z - r.z) / l];
          eye = this.ground(r.x - fx * 15 - fz * 6, r.z - fz * 15 + fx * 6, 5.2);
          // First up to the storm, and then down again to those who have to decide.
          aim = V(r.x + fx * 40, r.y + (this.choosing ? 1 : 19), r.z + fz * 40);
          wide = 64;
          speed = 1.6;
        } else {
          const a = -2.3 + this.t * 0.025;
          eye = this.ground(p.x + Math.sin(a) * 14, p.z + Math.cos(a) * 14, 3.6);
          aim = p;
          speed = 1.8;
        }
        model = 0.5;
        break;
      }
      case 'drive': case 'storm': case 'roam': {
        const r = this.r;
        if (this.queue.length && this.phase === 'drive') {
          eye = this.ground(r.x + 3, r.z + 11, 4);
          aim = V(r.x - 1, r.y + 1.6, r.z);
          speed = 2.5;
          model = 0.8;
          break;
        }
        if (!h.held) this.r2.look *= Math.max(0, 1 - dt * 1.6);
        this.r2.turn += Math.atan2(Math.sin(r.turn - this.r2.turn), Math.cos(r.turn - this.r2.turn)) * Math.min(1, dt * 3.2);
        const fast = clamp(Math.abs(r.speed) / 25);
        const behind = h.is('KeyQ') ? Math.PI : 0;
        const a = this.r2.turn + this.r2.look + behind;
        const back = mix(10.5, 13.5, fast);
        if (this.phase === 'storm' && this.t < RUNUP) {
          const [fx, fz] = [Math.sin(r.turn), Math.cos(r.turn)];
          eye = this.ground(r.x + fx * 15 - fz * 5, r.z + fz * 15 + fx * 5, 2.6);
          aim = V(r.x, r.y + 4.5, r.z);
          wide = 62;
          speed = this.t < 0.1 ? 1e3 : 7;
          break;
        }
        eye = V(r.x - Math.sin(a) * back, r.y + 5.1, r.z - Math.cos(a) * back);
        eye.y = Math.max(eye.y, this.land.at(eye.x, eye.z) + 2.2);
        aim = V(r.x + Math.sin(a) * 8, r.y + 1.9, r.z + Math.cos(a) * 8);
        speed = h.is('KeyQ') || (this.phase === 'storm' && this.t < RUNUP + 0.2) ? 30 : 7;
        wide = mix(52, 66, fast);
        model = 0.25;
        shadows = 70;
        break;
      }
      default: {
        if (['build', 'free'].includes(this.phase)) {
          const k = (this.far / 92) * 42 * dt;
          const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
          this.mid.x = clamp(this.mid.x + (c * h.right - s * h.ahead) * k, -95, 75);
          this.mid.z = clamp(this.mid.z + (-s * h.right - c * h.ahead) * k, -75, 75);
          if (h.is('KeyQ')) this.yaw -= dt * 1.3;
        } else this.yaw += dt * 0.035;
        orbit(this.mid.x, this.mid.z, this.phase === 'build' ? 1 : 4);
        speed = this.phase === 'build' || this.phase === 'free' ? 6 : 1.3;
        if (this.phase === 'build') model = 0.55;
        if (this.t < 1.6) speed = 2.2;
      }
    }
    const k = this.t < 0.05 && this.fade.now > 0.9 ? 1 : 1 - Math.exp(-speed * dt);
    this.eye.lerp(eye, k);
    this.aim.lerp(aim, k);
    const floor = this.land.at(this.eye.x, this.eye.z) + 1.1;
    if (this.eye.y < floor) this.eye.y = floor;
    this.wide += (wide - this.wide) * Math.min(1, dt * 3);
    const cam = this.stage.camera;
    const q = this.shake * 0.5;
    cam.position.copy(this.eye).add(V(Math.sin(this.time * 61) * q, Math.sin(this.time * 73) * q, Math.sin(this.time * 67) * q));
    cam.lookAt(this.aim);
    if (Math.abs(cam.fov - this.wide) > 0.05) { cam.fov = this.wide; cam.updateProjectionMatrix(); }
    this.stage.model += (model - this.stage.model) * Math.min(1, dt * 3);
    const middle = this.phase === 'landing' ? V(mix(f.x, PAD.x, 0.5), 0, mix(f.z, PAD.z, 0.5)) : this.phase === 'build' || this.phase === 'free' ? V(this.mid.x, 0, this.mid.z) : this.aim;
    this.stage.light(middle, this.phase === 'landing' ? 130 : shadows, this.time);
    lampsAt(this.stage.lamps);
    this.stage.flash(this.flashes * 0.8);
    this.stage.black(this.fade.now * this.fade.now * (3 - 2 * this.fade.now));
  }

  /** Draws pictures for ever, as fast as the screen wants them. */
  run() {
    let last = performance.now();
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const dt = (now - last) / 1000;
      last = now;
      if (dt <= 0) return;
      if (this.stage.pace(dt)) this.look();
      this.update(Math.min(dt, 0.066));
      this.stage.draw();
    };
    requestAnimationFrame(frame);
  }
}
