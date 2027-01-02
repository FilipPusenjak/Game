// Everything that stands and drives on the Mirror on the day of the race, in one hand, so that it can be taken away in one go.
import * as THREE from 'three';
import { BANK, newAhead, newRacer, withRamp, type Ahead, type Racer } from '../rules/race';
import type { World } from '../world';
import { Flames, GhostRover, Images, Sparks, VaneCar } from './raceCars';
import { RaceTrack, StartFlag } from './raceTrack';

/** Where both stand before the start, and how far to the left of the middle. */
export const SLOT = { s: -7, mine: -2.9, hers: 2.9 };
/** Where Percival waves his flag, and where he goes afterwards, because he is sensible. */
export const STARTER = { s: -1.6, off: -9.1, then: { s: 7, off: -BANK - 1 } };
const LILAC = '#cbb2e6';

export class RaceDay {
  track: RaceTrack;
  car = new VaneCar();
  ghost = new GhostRover();
  sparks = new Sparks();
  flames = new Flames();
  images: Images;
  flag = new StartFlag();
  r: Racer;
  a: Ahead;
  private was: World['land'];
  private smoke = 0;
  private hid: THREE.Object3D[] = [];
  /** her car has been drawn so many seconds */
  private time = 0;
  /** From now on the lane, its flags and her car stand on the Mirror, and one sees them from far away. */
  constructor(private w: World) {
    this.was = w.land;
    this.track = new RaceTrack(this.was);
    const level = this.was.at(-170, 360);
    this.images = new Images(level);
    this.r = newRacer(SLOT.s, SLOT.mine, w.land);
    this.a = newAhead(SLOT.s, SLOT.hers);
    this.ghost.rover.visible = false;
    w.scene.add(this.track.group, this.flag.group, this.car.group);
    this.waits(0);
  }
  /** Nobody races yet. Her car stands at the line, and smokes. */
  waits(dt: number) {
    const { w, a } = this;
    this.track.move(dt, w.time);
    this.car.set(a, this.was.at(a.x, a.z), 0, w.time, dt);
    this.holds(dt);
    this.puffs(dt);
  }
  /** One is there: the ramp is real, and the salt is a mirror. */
  begin() {
    const { w } = this;
    w.land = withRamp(this.was);
    w.scene.add(this.ghost.rover, this.sparks.points, this.flames.group, this.images.group);
    this.images.car(this.car);
    this.images.rover(w.rover);
    this.images.still(this.track.arch.group);
    this.images.many(this.track.flags);
    // Nobody can see them from here, but they would cost a third of every picture.
    for (const o of [w.town.group, w.ship, w.wreck]) if (o.visible) { o.visible = false; this.hid.push(o); }
    this.show();
  }
  /** The rover of the world goes where the race says. A whole turn in the air is only seen. */
  show() {
    const { w, r } = this;
    const k = r.spin;
    const turned = k ? k * k * (3 - 2 * k) * Math.PI * 2 : 0;
    const d = r.way - r.nose;
    w.r = { ...w.r, x: r.x, y: r.y, z: r.z, turn: r.nose + turned, speed: Math.cos(d) * r.speed, slide: -Math.sin(d) * r.speed, vy: r.vy, ground: r.ground, air: r.air, bump: r.bump };
  }
  move(dt: number) {
    const { w, a, r } = this;
    this.time += dt;
    this.track.move(dt, w.time);
    this.holds(dt);
    const goes = a.speed > 1 ? a.nose - this.way() : 0;
    this.car.set(a, this.was.at(a.x, a.z) + this.jumps(dt), Math.atan2(Math.sin(goes), Math.cos(goes)), w.time, dt);
    this.puffs(dt);
    const slip = Math.abs(goes) * clamp01(a.speed / 15);
    for (let n = (slip * 90 + a.speed * 0.5 + Math.abs(a.swing) * 50) * dt; n > Math.random(); n--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const [sx, sz] = [Math.sin(a.nose), Math.cos(a.nose)];
      w.dust.puff({ at: new THREE.Vector3(a.x - sx * 1.9 + sz * side * 1.4, this.was.at(a.x, a.z) + 0.25, a.z - sz * 1.9 - sx * side * 1.4), speed: new THREE.Vector3(sx * a.speed * 0.3, 1.5, sz * a.speed * 0.3), spread: 1.6, size: 0.7, grows: 3.4, life: 0.9, a: 0.3, color: '#f6ece8', drag: 1.5 });
    }
    this.sparks.move(dt, this.was.at(r.x, r.z) + 0.05, w.stage.renderer.domElement.height * 0.9);
    this.images.light(w.stage.sunDir);
  }
  /** Percival has the flag. */
  private holds(dt: number) {
    const waves = this.w.person('percival');
    this.flag.at(waves.x, this.was.at(waves.x, waves.z), waves.z, waves.turn);
    this.flag.move(dt, this.w.time);
  }
  private puffs(dt: number) {
    const { w, a } = this;
    this.car.group.updateMatrix();
    // It smokes more when it stands, because it is offended.
    this.smoke += dt * (a.speed > 2 ? 26 : 9);
    for (; this.smoke > 1; this.smoke--) {
      const p = this.car.pipes[Math.random() < 0.5 ? 0 : 1].clone().setZ(-3.5).applyMatrix4(this.car.group.matrix);
      const [sx, sz] = [Math.sin(a.nose), Math.cos(a.nose)];
      w.dust.puff({ at: p, speed: new THREE.Vector3(-sx * 3 + sx * a.speed * 0.35, 1.3, -sz * 3 + sz * a.speed * 0.35), spread: 0.5, size: 0.45, grows: 1.7, life: 1.1, a: 0.3, color: LILAC, drag: 1.3 });
    }
  }
  private last = { x: 0, z: 0, way: 0 };
  /** where her car really goes, which is not where its nose points */
  private way() {
    const { a, last } = this;
    const [dx, dz] = [a.x - last.x, a.z - last.z];
    if (Math.hypot(dx, dz) > 0.02) last.way = Math.atan2(dx, dz);
    last.x = a.x;
    last.z = a.z;
    return last.way;
  }
  /** Her car jumps over the ramp too, and comes down after as many metres as it did then. */
  private jump = 0;
  private jumps(dt: number) {
    const ground = this.w.land.at(this.a.x, this.a.z) - this.was.at(this.a.x, this.a.z);
    if (ground > 0.05) { this.jump = ground; this.rise = 3.1; return ground; }
    if (this.jump <= 0) return 0;
    this.rise -= 5.6 * dt;
    this.jump = Math.max(0, this.jump + this.rise * dt);
    return this.jump;
  }
  private rise = 0;
  remove() {
    const { w } = this;
    w.land = this.was;
    this.hid.forEach(o => { o.visible = true; });
    this.track.remove();
    this.ghost.remove();
    this.images.remove();
    w.feels = { x: 0, z: 0 };
    for (const o of [this.flag.group, this.car.group, this.sparks.points, this.flames.group]) o.removeFromParent();
  }
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
