// What all missions share: the picture, the keys, the radio, the sound, and the clock that moves them.
import * as THREE from 'three';
import { Engine } from './engine';
import { Hud } from './hud';
import { Keys } from './keys';
import { clamp } from './noise';
import { Radio, Teller, WORDS, type Scene } from './script';
import { Smoke } from './smoke';
import { Sound } from './sound';
import { Space } from './space';
import { KEEP, type Kept } from './keep';

export interface Mission {
  /** the mouse belongs to the game while this runs */
  mouse?: boolean;
  /** the rules: small steps, many times a second */
  step(dt: number): void;
  /** the picture: once for every picture */
  show(dt: number): void;
  leave(): void;
}
export const text = (k: string) => { const t = WORDS.text[k]; if (!t) throw new Error(`There are no words for "${k}"`); return t; };
export class Game {
  engine: Engine;
  keys: Keys;
  hud = new Hud();
  sound = new Sound();
  radio = new Radio(this.sound);
  teller = new Teller();
  space = new Space();
  smoke!: Smoke;
  mission?: Mission;
  kept: Kept = KEEP.read();
  paused = false;
  /** the computer plays */
  auto = false;
  /** how dark the picture is, and how dark it wants to be */
  private dark = { now: 1, to: 1, speed: 1 };
  shake = 0;
  flash = 0;
  private t = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas);
    this.keys = new Keys(canvas);
  }
  open(file: ArrayBuffer) {
    this.engine.load(file);
    this.smoke = new Smoke((x, z) => this.engine.relief.height(x, z, 2));
    this.engine.scene.add(this.smoke.mesh, this.space.mesh);
  }
  save(k: Partial<Kept>) { Object.assign(this.kept, k); KEEP.write(this.kept); }
  /** Everything of one mission goes, and the next one comes. */
  begin(make: () => Mission) {
    this.mission?.leave();
    this.mission = undefined;
    this.teller.clear();
    this.radio.clear();
    this.smoke.clear();
    this.smoke.wind.set(0, 0, 0);
    this.sound.still();
    this.hud.clear();
    this.hud.close();
    this.engine.lamps = [];
    this.engine.spot.intensity = this.engine.spot2.intensity = 0;
    this.space.mesh.visible = false;
    this.engine.land = true;
    this.engine.lens.open = 0;
    this.engine.fresh();
    this.engine.camera.up.set(0, 1, 0);
    this.auto = false;
    this.shake = this.flash = 0;
    this.paused = false;
    this.mission = make();
  }
  /** The picture turns black, or comes back. */
  *black(s = 0.8): Scene { this.dark.to = 1; this.dark.speed = 1 / s; yield () => this.dark.now >= 1; }
  *clear(s = 1.2): Scene { yield () => this.engine.ready; this.dark.to = 0; this.dark.speed = 1 / s; }
  blink(on: boolean) { this.dark.now = this.dark.to = on ? 1 : 0; }
  *until(key: string, how: Parameters<Radio['say']>[1] = {}): Scene { yield this.radio.say(key, how); }
  /** One moment of everything. */
  step(ms: number) {
    const dt = Math.min(0.1, ms / 1000);
    const e = this.engine;
    if (!this.paused && this.mission) {
      this.teller.step(dt);
      this.radio.step(dt);
      const n = Math.max(1, Math.ceil(dt * 60 - 0.2));
      for (let i = 0; i < n; i++) this.mission?.step(dt / n);
      this.dark.now += clamp(this.dark.to - this.dark.now, -dt * this.dark.speed, dt * this.dark.speed);
      this.t += dt;
      this.mission?.show(dt);
      this.shake = Math.max(0, this.shake - dt * (0.6 + this.shake * 1.8));
      this.flash = Math.max(0, this.flash - dt * 1.7);
      if (this.shake > 0.001) { const s = this.shake; const w = (a: number) => Math.sin(this.t * 31 * a + a * 7) * Math.sin(this.t * 17.3 * a); e.camera.rotateX(w(1) * s * 0.02); e.camera.rotateY(w(1.37) * s * 0.02); e.camera.rotateZ(w(0.81) * s * 0.012); }
      e.camera.updateMatrixWorld();
      e.follow(dt);
      const look = new THREE.Vector3(0, 0, 1);
      const s = e.spot;
      if (s.intensity > 0) look.copy(s.target.position).sub(s.position).normalize();
      if (e.land) this.smoke.step(dt, e.camera.position, e.glows(), s.intensity > 0 ? { at: s.position, to: look, power: s.intensity * 0.012 } : undefined);
      this.hud.radio(this.radio.now);
      this.hud.draw(e.camera);
      this.keys.rest();
    }
    e.lens.black = this.dark.now;
    e.lens.flash = Math.min(1, this.flash);
    e.lens.light = e.air.light.light;
    this.sound.score();
  }
  draw() { this.engine.draw(); }
}
/** Puts a thing into the scene, and remembers it, so that everything can be taken out again. */
export class Props {
  group = new THREE.Group();
  constructor(private scene: THREE.Scene) { scene.add(this.group); }
  add<T extends THREE.Object3D>(o: T): T { this.group.add(o); return o; }
  clear() { this.scene.remove(this.group); this.group.traverse(o => { const m = o as THREE.Mesh; if (m.geometry && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh) m.geometry.dispose(); }); }
}
