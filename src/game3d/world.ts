// Everything that stands, drives, walks and blows on this piece of Mars, and how it moves from picture to picture.
// It knows nothing of the story and nothing of keys. Whoever plays tells it where things are.
import * as THREE from 'three';
import { play as sound } from '../ui/sound/player';
import { AHEAD, inStorm, newRover, type Rover } from './rules/drive';
import { newFlight, type Flight } from './rules/flight';
import { CELL, makeLand, PAD, type Land } from './rules/land';
import { clamp, smooth } from './rules/noise';
import type { Stands } from './rules/town';
import { Dust, Storm, Tracks } from './scene/dust';
import { makeCanyonEnd } from './scene/canyonEnd';
import { makeGround, makeStones } from './scene/ground';
import { makeBiscuit, makePercival, makeRover, makeShip, makeTarget, type Model } from './scene/models';
import { Somebody, type Round } from './scene/people';
import { Stage } from './scene/stage';
import { TownView } from './scene/townView';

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
  stands: Stands[] = [];
  people = new Map<string, Somebody>();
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
  private r2 = { tilt: new THREE.Quaternion(), spin: 0, bounce: 0, bounceV: 0 };

  /** how far the storm's wall is from the town, NO_STORM when there is none */
  front = NO_STORM;
  /** how much of the storm one sees from where the camera is, 0 to 1 */
  weather = 0;
  /** where the weather is felt */
  feels: { x: number; z: number } = { x: 0, z: 0 };
  flashes = 0;
  shake = 0;
  private hourTo = 10;
  private hourSpeed = 1;
  /** small lasting things of other parts of the game: they get every moment too */
  private helpers = new Set<(dt: number, time: number) => void>();

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.scene = this.stage.scene;
    this.town = new TownView(this.land, this.dust);
    this.r = newRover(30, 12, -1.9, this.land);
    this.scene.add(makeGround(this.land, this.stage.sunDir), makeStones(this.land), this.dust.points, this.tracks.mesh, this.storm.group, this.town.group, this.ship, this.target, this.rover);
    for (const id of [...CREW, 'biscuit', 'percival']) {
      const p = new Somebody(id);
      this.people.set(id, p);
      this.scene.add(p.model);
    }
    const back = this.rover.userData.body as THREE.Group;
    Object.entries({ biscuit: [0.45, -1.7], percival: [-0.55, -1.75] }).forEach(([id, [x, z]]) => {
      this.passengers[id].position.set(x, 1.8, z);
      this.passengers[id].scale.setScalar(0.85);
      back.add(this.passengers[id]);
    });
    this.target.position.set(PAD.x, this.land.at(PAD.x, PAD.z), PAD.z);
    this.wreck = makeCanyonEnd(this);
    this.town.onDrop = () => { this.shake = Math.max(this.shake, 0.25); sound('crate'); };
    this.town.onUp = () => { sound('build'); this.everybody('cheer', 1.4); };
  }

  // ---------- small helpers ----------

  ground(x: number, z: number, up = 0) { return V(x, this.land.at(x, z) + up, z); }
  person = (id: string) => this.people.get(id)!;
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
    this.everyone(dt);
    this.roverModel(dt);
    for (const b of Object.values(this.passengers)) (b.userData.pose as (...x: unknown[]) => void)(0, 0, '', this.time);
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
  }

  private everyone(dt: number) {
    const f = this.f;
    const rounds: Round[] = this.stands.map(s => ({ x: s.i * CELL, z: s.j * CELL, r: 6.6 }));
    const a = this.shipTurn;
    // Nobody walks through the ship, except down its ramp.
    const ramp = this.hatch < 1 || [...this.people.values()].some(p => p.model.visible && Math.hypot(p.x - f.x, p.z - f.z) < 9.5);
    if (!ramp && this.ship.visible) rounds.push({ x: f.x, z: f.z, r: 6 });
    const places = this.stands.length
      ? [...this.stands.map(s => ({ x: s.i * CELL, z: s.j * CELL, work: true })), { x: 10, z: 12, work: false }]
      : [{ x: f.x + 22, z: f.z - 8, work: false }, { x: -30, z: 8, work: false }, { x: -8, z: -4, work: false }];
    for (const p of this.people.values()) {
      p.move(dt, this.time, this.land, rounds, places);
      if (!ramp) continue;
      // On the ramp they stand higher than the ground.
      const on = (p.x - f.x) * Math.sin(a) + (p.z - f.z) * Math.cos(a);
      if (Math.hypot(p.x - f.x, p.z - f.z) < 9.5) p.model.position.y = f.y + 3.5 * (1 - smooth(3, 9.2, on));
    }
  }

  /** Bumps shake the body on its springs. */
  bounce(hard: number) { this.r2.bounceV -= hard * 5; }

  private roverModel(dt: number) {
    const r = this.r;
    if (!this.rover.visible) return;
    const u = this.rover.userData as unknown as RoverParts;
    const up = r.ground ? V(...this.land.up(r.x, r.z)) : V(0, 1, 0);
    const tilt = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up.lerp(V(0, 1, 0), 0.15).normalize());
    this.r2.tilt.slerp(tilt, Math.min(1, dt * (r.ground ? 9 : 1.5)));
    this.rover.position.set(r.x, r.y, r.z);
    this.rover.quaternion.copy(this.r2.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r.turn));
    const s = this.r2;
    s.bounceV += (-s.bounce * 130 - s.bounceV * 9 + (r.ground ? 0 : 14)) * dt;
    s.bounce = clamp(s.bounce + s.bounceV * dt, -0.35, 0.3);
    u.body.position.y = s.bounce;
    u.body.rotation.set(clamp(-r.slide * 0.002, -0.05, 0.05) - s.bounceV * 0.008, 0, clamp(r.slide * 0.028, -0.14, 0.14));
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
    u.spot.intensity = (0.1 + Math.max(this.stage.lamps, this.weather)) * 620;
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
    this.dust.move(dt, this.land, this.stage.renderer.domElement.height * 0.9, 0.35 + 0.65 * (1 - this.stage.lamps * (1 - this.weather)));
  }
}
