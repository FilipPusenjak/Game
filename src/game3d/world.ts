// Everything that stands, drives, walks and blows on this piece of Mars, and how it moves from picture to picture.
// It knows nothing of the story and nothing of keys. Whoever plays tells it where things are.
import * as THREE from 'three';
import { ding as sound } from './music';
import { AHEAD, inStorm, newRover, type Rover } from './rules/drive';
import { newFlight, type Flight } from './rules/flight';
import { makeLand, PAD, type Land } from './rules/land';
import { clamp, smooth } from './rules/noise';
import type { Stands } from './rules/town';
import { Bench } from './scene/bench';
import { Camp } from './scene/camp';
import { around, heightAt, lightEnds, newWalker, type Floor, type Walker, type Wall } from './rules/walk';
import { Dust, Storm, Tracks } from './scene/dust';
import { makeCanyonEnd } from './scene/canyonEnd';
import { makeGround, makeStones } from './scene/ground';
import { groundPaint } from './scene/sand';
import { Crowd } from './scene/crowd';
import { Somebody, type Mover, type Round } from './scene/people';
import { paintSoil, Places } from './scene/places';
import { glue, makeBiscuit, makePercival, makeRover, makeShip, makeTarget, type Model, windowPaint } from './scene/models';
import { Loads } from './scene/loads';
import { RopeView } from './scene/rope';
import { SoilView } from './scene/soil';
import { Pilot } from './scene/pilot';
import { rockWalls, shapeOf, townWalls, wallOf, type Shape } from './scene/solid';
import { Stage } from './scene/stage';
import { TownView } from './scene/townView';
import { ding } from './music';

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const CREW = ['rosa', 'uma', 'ben', 'ada', 'tom', 'noor', 'jun', 'olga'];
/** No storm anywhere near. */
export const NO_STORM = 999;

interface RoverParts { body: THREE.Group; wheels: { arm: THREE.Group; roll: THREE.Group; x: number; z: number }[]; whip: THREE.Group; flag: THREE.Mesh; spot: THREE.SpotLight; driver: Model }

export class World {
  stage: Stage;
  scene: THREE.Scene;
  land: Land = makeLand();
  dust = new Dust();
  tracks = new Tracks();
  storm = new Storm();
  town: TownView;
  /** ice, salt, the arch, the great-aunt and the flags, far outside */
  places: Places;
  /** ice and warm ground that the player laid */
  soil = new SoilView(this.land, this.dust);
  /** Uma's bench, only there while it is open */
  bench = new Bench(this.land, this.dust);
  stands: Stands[] = [];
  people = new Map<string, Somebody>();
  crowd: Crowd;
  /** whoever else comes along on foot, such as the player. People step aside for them */
  walkers: Mover[] = [];
  time = 0;

  ship: Model = makeShip();
  target: Model = makeTarget(PAD.r);
  f: Flight = newFlight();
  /** 0 folded, 1 out */
  legs = 0;
  /** 0 closed, 1 open */
  hatch = 0;
  hatchOpens = false;
  /** how the ship is turned when it stands or flies without leaning */
  shipTurn = 0;

  wreck: Model;
  rover: Model = makeRover();
  r: Rover;
  /** -1 to 1: where the front wheels point */
  steers = 0;
  passengers: Record<string, Model> = { biscuit: makeBiscuit(), percival: makePercival() };
  private r2 = { tilt: new THREE.Quaternion(), spin: 0, bounce: 0, bounceV: 0, was: 0, pitch: 0 };
  /** heavy things in the land, and the rope that one tows them with */
  loads!: Loads;
  /** the pot, the ladder and the lamps between the ship and the town */
  camp!: Camp;
  rope!: RopeView;

  /** the player on foot */
  me: Walker;
  /** their figure. It is hidden while they sit in the rover or in the ship */
  pilot = new Pilot();
  /** what the pilot walks on now: the open land, unless a cave says otherwise. The camera stays above it too */
  floor: Floor;
  openLand: Floor;
  /** other solid things, for as long as they stand there (see solid() in scene/solid.ts) */
  solids = new Set<Wall>();
  private rocks: Wall[];
  private built = { key: '', walls: [] as Wall[] };
  private shapes: { rover?: Shape; wreck?: Shape } = {};

  /** how far the storm's wall is from the town, NO_STORM when there is none */
  front = NO_STORM;
  /** how much of the storm one sees from where the camera is, 0 to 1 */
  weather = 0;
  /** where the weather is felt */
  feels: { x: number; z: number } = { x: 0, z: 0 };
  flashes = 0;
  shake = 0;
  /** the last word about sun and sky, for an evening or a night that is darker than others */
  dims: ((s: Stage) => void) | null = null;
  /** the crack at the end of the canyon breathes. One day it does not */
  breathes = true;
  /** What stands here only for one big moment. Whoever goes to the first page in the middle of it takes it all away. */
  tidy = new Set<() => void>();
  private hourTo = 10;
  private hourSpeed = 1;
  /** small lasting things of other parts of the game: they get every moment too */
  private helpers = new Set<(dt: number, time: number) => void>();

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.scene = this.stage.scene;
    this.town = new TownView(this.land, this.dust);
    this.r = newRover(30, 12, -1.9, this.land);
    const ground = paintSoil(groundPaint(this.stage.sunDir, this.land));
    this.town.sandPaint = ground;
    this.places = new Places(this.land, ground, this.scene.fog!.color);
    const stones = makeStones(this.land);
    this.rocks = rockWalls(this.land, stones);
    const walls = () => this.walls();
    this.floor = this.openLand = { at: this.land.at, up: this.land.up, get walls() { return walls(); } };
    this.me = newWalker(4, 14, 0, { at: this.land.at, up: this.land.up, walls: [] });
    this.pilot.visible = false;
    this.scene.add(this.pilot, this.pilot.loose);
    this.scene.add(makeGround(this.land, ground), stones, this.places.group, this.dust.points, this.tracks.mesh, this.storm.group, this.town.group, this.ship, this.target, this.rover, this.soil.group, this.bench.group);
    this.crowd = new Crowd(this.people, this.stage.camera);
    this.scene.add(this.crowd.group);
    [...CREW, 'biscuit', 'percival'].forEach(this.person);
    // The rover is on nearly every picture, and it was made of more than a hundred pieces.
    const u = this.rover.userData as unknown as RoverParts;
    u.wheels.forEach(x => glue(x.roll));
    glue(u.body, [u.driver, u.whip, u.spot]);
    this.crowd.adopt(u.driver, ...Object.values(this.passengers));
    this.crowd.onStep = (x, z, run) => this.dust.puff({ at: this.ground(x, z, 0.1), n: 3, spread: 0.7, size: 0.3, grows: 0.9, life: 0.7, a: 0.3 * run, color: '#e0986a', drag: 2 });
    const back = u.body;
    Object.entries({ biscuit: [0.45, -1.7], percival: [-0.55, -1.75] }).forEach(([id, [x, z]]) => {
      this.passengers[id].position.set(x, 1.8, z);
      this.passengers[id].scale.setScalar(0.85);
      back.add(this.passengers[id]);
    });
    this.ship.traverse(o => { const m = o as THREE.Mesh; if (m.material === windowPaint) m.material = this.windows.paint; });
    this.target.position.set(PAD.x, this.land.at(PAD.x, PAD.z), PAD.z);
    this.wreck = makeCanyonEnd(this);
    this.loads = new Loads(this);
    this.camp = new Camp(this);
    this.rope = new RopeView(this);
    this.town.onDrop = () => { this.shake = Math.max(this.shake, 0.25); sound('crate'); };
    this.town.onUp = () => { sound('build'); this.everybody('cheer', 1.4); };
    this.always = { things: new Set(this.scene.children), helpers: new Set(this.helpers) };
  }
  /** What belongs to Mars itself. Everything else was brought by some moment. */
  private always: { things: Set<THREE.Object3D>; helpers: Set<unknown> };
  /** Takes away whatever a moment has left behind, for example because somebody went to the first page in the middle of it. */
  sweep() {
    for (const o of [...this.scene.children]) {
      if (this.always.things.has(o)) continue;
      this.scene.remove(o);
      o.traverse(m => { if (m instanceof THREE.Mesh || m instanceof THREE.Points) (m.geometry as THREE.BufferGeometry).dispose(); });
    }
    for (const h of [...this.helpers]) if (!this.always.helpers.has(h)) this.helpers.delete(h);
    this.solids.clear();
    this.dims = null;
  }

  // ---------- small helpers ----------

  /** Light on the ground, for everything that carries a lamp. */
  get glow() { return this.town.glow; }

  ground(x: number, z: number, up = 0) { return V(x, this.land.at(x, z) + up, z); }
  /** Everybody has a place here from the first time that they are named. Nobody is seen before put(). */
  person = (id: string) => {
    let p = this.people.get(id);
    if (!p) {
      p = new Somebody(id);
      this.people.set(id, p);
      this.scene.add(p.model);
      this.always?.things.add(p.model);
    }
    return p;
  };
  everybody(pose: string, seconds: number) { for (const p of this.people.values()) if (p.model.visible && !p.walking) p.do(pose, seconds); }
  /** The clock in the sky goes to this hour, at once or in some seconds. */
  hour(h: number, seconds = 0) {
    this.hourTo = h;
    this.hourSpeed = seconds ? Math.abs(h - this.stage.hour) / seconds : 1e9;
    if (!seconds) this.stage.hour = h;
  }
  /** Called in every moment from now on, until the returned function is called. */
  also(f: (dt: number, time: number) => void) { this.helpers.add(f); return () => { this.helpers.delete(f); }; }

  /** A line from the eye through a point of the screen. */
  ray(x: number, y: number): THREE.Ray {
    const c = new THREE.Raycaster();
    c.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), this.stage.camera);
    return c.ray;
  }
  /** Where that line meets the ground. */
  hit(x: number, y: number): THREE.Vector3 | null {
    const ray = this.ray(x, y);
    const p = ray.origin.clone();
    for (let i = 0; i < 600; i++) {
      p.addScaledVector(ray.direction, 0.8);
      if (p.y < this.land.at(p.x, p.z)) return p;
    }
    return null;
  }
  /** Who stands under the mouse. */
  whoAt(x: number, y: number): Somebody | null {
    const cast = new THREE.Raycaster();
    cast.ray.copy(this.ray(x, y));
    const here = [...this.people.values()].filter(p => p.model.visible);
    return (cast.intersectObjects(here.map(p => p.model.userData.hit as THREE.Object3D))[0]?.object.userData.who as Somebody | undefined) ?? null;
  }
  /** Puts the camera's picture of a place on the screen, in points. Null when it is behind the eye. */
  onScreen(p: THREE.Vector3): { x: number; y: number } | null {
    const q = p.clone().project(this.stage.camera);
    return q.z > 1 ? null : { x: ((q.x + 1) / 2) * window.innerWidth, y: ((1 - q.y) / 2) * window.innerHeight };
  }

  /** A ship that has stood here for a while. */
  landShip(x: number, z: number) {
    this.f = { ...newFlight(), x, z, y: this.land.at(x, z), vx: 0, vy: 0, vz: 0, how: 'down' };
    this.legs = 1;
    this.hatch = 1;
    this.hatchOpens = true;
    this.shipTurn = Math.atan2(-x, -z);
  }

  /** The round windows of the ship: 0 dark, 1 somebody is at home, null: as late as it is. */
  shipLight(level: number | null) { this.windows.level = level; }
  private windows = { level: null as number | null, paint: windowPaint.clone() };

  /** The player stands here on foot from now on. */
  standUp(x: number, z: number, turn = 0) {
    this.floor = this.openLand;
    this.me = newWalker(x, z, turn, this.floor);
    this.pilot.visible = true;
    this.pilot.jumpCut();
  }

  /** The buildings that are in the picture. */
  get seen(): Stands[] { const { unseen } = this.town; return unseen.size ? this.stands.filter(s => !unseen.has(`${s.i},${s.j}`)) : this.stands; }
  /** Everything that one bumps into on foot. It is put together again only when something has changed. */
  walls(): Wall[] {
    const { f, rover, wreck, ship } = this;
    const stands = ship.visible && f.y - this.land.at(f.x, f.z) < 0.3;
    const key = [...this.stands.map(s => `${s.id}${s.i},${s.j}`), Math.round(this.stage.sunDir.x * 6), Math.round(this.stage.sunDir.z * 6), stands && [f.x, f.z, this.shipTurn, this.hatch.toFixed(1)], rover.visible, wreck.visible, this.solids.size].join();
    if (key === this.built.key) return this.built.walls;
    const walls = [...this.rocks, ...this.solids, ...townWalls(this.stands, this.land, this.stage.sunDir)];
    const where = () => this.r;
    if (stands) walls.push(wallOf(shapeOf(ship, 11), { x: f.x, z: f.z, turn: this.shipTurn }));
    if (rover.visible) walls.push(wallOf((this.shapes.rover ??= shapeOf(rover, 4)), { get x() { return where().x; }, get z() { return where().z; }, get turn() { return where().turn; } }));
    if (wreck.visible) walls.push(wallOf((this.shapes.wreck ??= shapeOf(wreck, 9)), { x: wreck.position.x, z: wreck.position.z, turn: wreck.rotation.y }));
    this.built = { key, walls };
    return walls;
  }

  // ---------- every moment ----------

  move(dt: number) {
    this.time += dt;
    const gap = this.hourTo - this.stage.hour;
    this.stage.hour += Math.sign(gap) * Math.min(Math.abs(gap), this.hourSpeed * dt);
    this.flashes = Math.max(0, this.flashes - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * (1.2 + this.shake));
    this.shipModel(dt);
    this.target.userData.move?.(this.time, dt);
    this.town.move(dt, this.time, this.stage.sunDir, this.stage.lamps);
    this.soil.move(dt);
    this.camp.move(dt, this.time);
    this.everyone(dt);
    this.roverModel(dt);
    (this.rover.userData as unknown as RoverParts).driver.visible = !this.pilot.visible;
    if (this.pilot.visible) {
      // The feet feel for the ground many times, so only what stands near is asked.
      const near: Floor = { at: this.floor.at, up: this.floor.up, walls: around(this.floor, this.me.x, this.me.z, 2).map(n => n.w) };
      this.pilot.move(dt, this.time, this.me, {
        height: (x, z, below) => heightAt(near, x, z, below), land: this.floor.at, dust: this.dust, eye: this.stage.camera.position, dark: this.stage.lamps, ding,
        free: (from, way, far) => lightEnds(this.floor, from, way, far),
      });
    } else this.pilot.loose.children.forEach(o => { o.visible = o === this.pilot.prints.mesh; });
    this.pilot.prints.move(dt, this.floor.at);
    for (const b of Object.values(this.passengers)) (b.userData.pose as (...x: unknown[]) => void)(0, 0, '', this.time);
    this.places.move(dt, this.time);
    this.helpers.forEach(f => f(dt, this.time));
    this.air(dt);
  }

  private shipModel(dt: number) {
    const f = this.f;
    const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.shipTurn);
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.leanZ, 0, -f.leanX));
    this.ship.quaternion.copy(lean).multiply(turn);
    this.ship.position.set(f.x, f.y, f.z);
    (this.ship.userData.set as (a: number, b: number, c: number) => void)(f.burn, this.legs, this.time);
    const hatch = this.ship.userData.hatch!;
    if (this.hatchOpens) this.hatch = Math.min(1, this.hatch + dt * 0.9);
    hatch.rotation.x = smooth(0, 1, this.hatch) * 2.09;
    hatch.scale.y = 1 + smooth(0.3, 1, this.hatch) * 0.9;
    const { level, paint } = this.windows;
    const to = level === null ? windowPaint.emissiveIntensity : level * 3.2;
    paint.emissiveIntensity += (to - paint.emissiveIntensity) * Math.min(1, dt * 7);
  }

  private everyone(dt: number) {
    const f = this.f;
    const r = this.r;
    const rounds: Round[] = [...this.camp.rounds];
    const a = this.shipTurn;
    // Nobody walks through the ship, except down its ramp.
    const stands = this.ship.visible && f.how !== 'flying';
    const ramp = stands && (this.hatch < 1 || [...this.people.values()].some(p => p.model.visible && Math.hypot(p.x - f.x, p.z - f.z) < 9.5));
    if (!ramp && stands) rounds.push({ x: f.x, z: f.z, r: 6 });
    const movers = [...this.walkers];
    if (this.pilot.visible) movers.push({ x: this.me.x, z: this.me.z, r: 0.6, vx: this.me.vx, vz: this.me.vz });
    if (this.rover.visible) {
      const v = { vx: Math.sin(r.turn) * r.speed, vz: Math.cos(r.turn) * r.speed };
      if (Math.abs(r.speed) > 0.5) movers.push({ x: r.x, z: r.z, r: 2.6, ...v });
      else rounds.push({ x: r.x, z: r.z, r: 3 });
    }
    this.crowd.move(dt, this.time, { land: this.land, town: this.seen, rounds, movers, lamps: this.stage.lamps, spots: [{ x: f.x + 22, z: f.z - 8 }, { x: -30, z: 8 }, { x: -8, z: -4 }] });
    if (!ramp) return;
    // On the ramp they stand higher than the ground.
    for (const p of this.people.values()) {
      const on = (p.x - f.x) * Math.sin(a) + (p.z - f.z) * Math.cos(a);
      const off = (p.x - f.x) * Math.cos(a) - (p.z - f.z) * Math.sin(a);
      if (on > 0 && on < 9.5 && Math.abs(off) < 1.7) p.model.position.y = f.y + 3.5 * (1 - smooth(3, 9.2, on));
    }
  }

  /** Bumps shake the body on its springs. */
  bounce(hard: number) { this.r2.bounceV -= hard * 5; }

  private roverModel(dt: number) {
    const r = this.r;
    if (!this.rover.visible) return;
    const u = this.rover.userData as unknown as RoverParts;
    const up = r.ground ? V(...this.land.up(r.x, r.z)).lerp(V(0, 1, 0), 0.15) : V(0, 1, 0);
    if (!r.ground) {
      // In the air the nose follows the way it flies, and close to the ground the wheels look for it.
      const nose = clamp(r.vy / Math.max(9, Math.abs(r.speed)), -0.5, 0.35) * Math.sign(r.speed || 1);
      up.set(-Math.sin(r.turn) * nose, 1, -Math.cos(r.turn) * nose);
      const high = r.y - this.land.at(r.x, r.z);
      if (r.vy < 0) up.normalize().lerp(V(...this.land.up(r.x + Math.sin(r.turn) * 3, r.z + Math.cos(r.turn) * 3)), clamp(1 - high / 3.5));
    }
    const tilt = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up.normalize());
    this.r2.tilt.slerp(tilt, Math.min(1, dt * (r.ground ? 9 : 4)));
    this.rover.position.set(r.x, r.y, r.z);
    this.rover.quaternion.copy(this.r2.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r.turn));
    const s = this.r2;
    s.bounceV += (-s.bounce * 130 - s.bounceV * 9 + (r.ground ? 0 : 14)) * dt;
    s.bounce = clamp(s.bounce + s.bounceV * dt, -0.35, 0.3);
    u.body.position.y = s.bounce;
    // It squats when it starts and dives when it brakes.
    s.pitch += (clamp((r.speed - s.was) / Math.max(dt, 0.004) * -0.0055, -0.085, 0.1) - s.pitch) * Math.min(1, dt * 7);
    s.was = r.speed;
    u.body.rotation.set(s.pitch - s.bounceV * 0.008, 0, clamp(r.slide * 0.028, -0.17, 0.17));
    s.spin += (r.speed / 0.72) * dt;
    for (const w of u.wheels) {
      const p = V(w.x, 0.72, w.z).applyQuaternion(this.rover.quaternion).add(this.rover.position);
      const g = this.land.at(p.x, p.z) + 0.72 - p.y;
      w.arm.position.y += (0.72 + clamp(g, -0.35, 0.45) - w.arm.position.y) * Math.min(1, dt * 18);
      w.roll.rotation.x = s.spin;
      const way = w.z > 0.5 ? this.steers * 0.42 : w.z < -0.5 ? -this.steers * 0.25 : 0;
      w.arm.rotation.y += (way - w.arm.rotation.y) * Math.min(1, dt * 9);
    }
    u.whip.rotation.set(-clamp(r.speed * 0.012, -0.3, 0.35) + Math.sin(this.time * 9) * 0.03, 0, Math.sin(this.time * 7) * 0.04 + r.slide * 0.03);
    // Somebody on foot is not to be blinded by their own rover.
    u.spot.intensity = (0.1 + Math.max(this.stage.lamps, this.weather)) * (this.pilot.visible ? 150 : 620);
  }

  /** How far the storm is behind a place. Below zero it has gone over it. */
  gap(x: number, z: number) { return this.front + (x * AHEAD.x + z * AHEAD.z); }

  private air(dt: number) {
    const time = this.time;
    const gap = this.gap(this.feels.x, this.feels.z);
    // Before the wall there is haze, inside it there is nothing to see, and behind it the sky comes back.
    const near = this.front >= NO_STORM ? 0 : Math.max(0.3 * smooth(420, 60, gap), inStorm(this.feels.x, this.feels.z, this.front)) * smooth(-330, -170, gap);
    this.weather += (near - this.weather) * Math.min(1, dt * 1.6);
    this.stage.storm = this.weather;
    this.storm.move(this.front, time, dt, this.front < NO_STORM ? smooth(-330, -120, this.front) : 0, 0.55 + 0.5 * (1 - this.stage.lamps));
    const eye = this.stage.camera.position;
    if (this.weather > 0.35 && Math.random() < this.weather * dt * 90) {
      const w = V(AHEAD.x, 0, AHEAD.z).multiplyScalar(36);
      const p = eye.clone().add(V((Math.random() - 0.5) * 60, (Math.random() - 0.4) * 18, (Math.random() - 0.5) * 60)).addScaledVector(w, -0.35);
      this.dust.puff({ at: p, speed: w, spread: 5, size: 3, grows: 6, life: 1.1, a: 0.2 * this.weather, color: '#c0764a', drag: 0.1 });
    }
    // Dust that drifts past on a quiet day.
    if (Math.random() < dt * 7) {
      const ahead = new THREE.Vector3();
      this.stage.camera.getWorldDirection(ahead);
      const p = eye.clone().addScaledVector(ahead, 55);
      p.y = this.land.at(p.x, p.z);
      this.dust.puff({ at: p.add(V((Math.random() - 0.5) * 120, 0.5 + Math.random() * 5, (Math.random() - 0.5) * 120)), speed: V(3.2, 0.25, 1.3), spread: 0.6, size: 0.16, grows: 0.05, life: 5, a: 0.55, color: '#ffe2c6', drag: 0 });
    }
    this.dust.move(dt, this.floor, this.stage.renderer.domElement.height * 0.9, 0.35 + 0.65 * (1 - this.stage.lamps * (1 - this.weather)));
  }
}
