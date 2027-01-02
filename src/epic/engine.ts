// The camera, the light and the land, and how much of all that this computer can paint in time.
import * as THREE from 'three';
import { Air, U } from './air';
import { unpack, type Ready } from './bake';
import { Ground } from './ground';
import { Lens } from './lens';
import { Pace, RUNGS } from './pace';
import { Pebbles } from './pebbles';
import type { Relief } from './relief';

/** How finely the picture is painted. The game finds the right one by itself, and the player may choose. */
export interface Fine { name: string; points: number; shadow: number; ground: number; samples: number; stones: number; steps: number }
export const FINES: Fine[] = [
  { name: 'Simple', points: 0.7e6, shadow: 1024, ground: 96, samples: 0, stones: 0.5, steps: 26 },
  { name: 'Light', points: 1.25e6, shadow: 2048, ground: 96, samples: 2, stones: 0.5, steps: 32 },
  { name: 'Good', points: 2.5e6, shadow: 2048, ground: 128, samples: 4, stones: 1, steps: 44 },
  { name: 'Best', points: 5.5e6, shadow: 4096, ground: 160, samples: 4, stones: 1, steps: 64 },
];
/** A lamp somewhere on Mars. Only the nearest ones really shine on things. */
export interface Lamp { at: THREE.Vector3; color: [number, number, number]; power: number; reach: number }

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 0.2, 90000);
  lens: Lens;
  air!: Air;
  ground!: Ground;
  stones!: Pebbles;
  relief!: Relief;
  lit!: Ready['lit'];
  rise!: Uint8Array;
  lamps: Lamp[] = [];
  /** the lamps of a rover or a helmet: one that throws shadows, and one that does not */
  spot = new THREE.SpotLight('#ffffff', 0, 130, 0.5, 0.6, 1.6);
  spot2 = new THREE.SpotLight('#ffffff', 0, 60, 0.6, 0.7, 1.8);
  private points = [0, 1, 2].map(() => new THREE.PointLight('#ffffff', 0, 60, 2));
  fine = 2;
  auto = true;
  time = 0;
  /** which part of its points the picture has at the moment */
  private share = 1;
  private clock = new Pace();
  /** milliseconds between two pictures, as an average */
  get pace() { return this.clock.now; }
  /** false in space, where there is no land */
  land = true;
  /** where the fine shadows lie, and how wide */
  shade = { at: new THREE.Vector3(), wide: 70 };
  private last = new THREE.Vector3();
  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: location.hash.includes('test') });
    const r = this.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    this.scene.fog = new THREE.Fog('#fff', 1, 2);
    this.lens = new Lens(r);
    const s = this.spot;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.camera.near = 0.5;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.03;
    this.scene.add(s, s.target, this.spot2, this.spot2.target, ...this.points);
  }
  /** Opens the land and everything that was worked out before. */
  load(file: ArrayBuffer) {
    const w = unpack(file);
    this.relief = w.relief;
    this.lit = w.lit;
    this.rise = w.rise;
    this.air = new Air(this.relief, this.scene, this.renderer);
    this.build();
    addEventListener('resize', () => this.size());
  }
  private build() {
    const f = FINES[this.fine];
    if (this.ground) { this.scene.remove(this.ground.group, this.stones.group); this.ground.close(); }
    this.ground = new Ground(this.relief, f.ground);
    const free = this.stones?.free;
    this.stones = new Pebbles(this.relief, f.stones);
    if (free) this.stones.free = free;
    this.scene.add(this.ground.group, this.stones.group);
    this.air.sun.shadow.mapSize.set(f.shadow, f.shadow);
    // A wider blur is made of scattered points, and on smooth metal one sees them as a grid.
    this.air.sun.shadow.radius = 1;
    this.air.sun.shadow.map?.dispose();
    this.air.sun.shadow.map = null;
    this.lens.samples(f.samples);
    U.uSteps.value = f.steps;
    this.size();
  }
  setFine(i: number) { if (i === this.fine || i < 0 || i >= FINES.length) return; const g = FINES[this.fine].ground !== FINES[i].ground || FINES[this.fine].stones !== FINES[i].stones; this.fine = i; if (g) { this.build(); this.cut(); } else { const f = FINES[i]; this.air.sun.shadow.mapSize.set(f.shadow, f.shadow); this.air.sun.shadow.map?.dispose(); this.air.sun.shadow.map = null; this.lens.samples(f.samples); U.uSteps.value = f.steps; this.size(); } }
  size() {
    const [w, h] = [this.canvas.clientWidth || innerWidth, this.canvas.clientHeight || innerHeight];
    const k = Math.min(devicePixelRatio, 2, Math.sqrt((FINES[this.fine].points * (this.auto ? this.share : 1)) / (w * h)));
    const [a, b] = [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(a, b, false);
    this.lens.size(a, b);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  /** The camera has jumped to another place: everything there has to be ready before one sees it. */
  cut() { this.last.copy(this.camera.position); this.ground.jump(); this.stones.all(this.camera.position, this.high()); }
  high() { const p = this.camera.position; return p.y - this.relief.height(p.x, p.z, 30); }
  get ready() { return !this.land || (this.ground.ready && this.stones.ready); }
  /** Before every picture: the land, the lamps and the shadows follow the camera. */
  follow(dt: number) {
    const p = this.camera.position;
    this.time += dt;
    U.uTime.value = this.time;
    this.ground.group.visible = this.stones.group.visible = this.land;
    if (this.land) {
      const quick = dt > 0 ? Math.min(3000, p.distanceTo(this.last) / dt) : 0;
      this.last.copy(p);
      this.ground.move(p, quick > 2500 ? 0 : quick, dt || 0.016);
      this.stones.move(p, this.high());
      this.air.follow(this.shade.at, this.shade.wide);
    }
    const near = [...this.lamps].sort((a, b) => a.at.distanceTo(p) / Math.sqrt(a.power + 1) - b.at.distanceTo(p) / Math.sqrt(b.power + 1));
    this.points.forEach((l, i) => { const n = near[i]; if (!n) { l.intensity = 0; return; } l.position.copy(n.at); l.color.setRGB(...n.color); l.intensity = n.power; l.distance = n.reach; });
  }
  /** The three lamps that shine into the dust. */
  glows() { const p = this.camera.position; return [...this.lamps].sort((a, b) => a.at.distanceTo(p) / Math.sqrt(a.power + 1) - b.at.distanceTo(p) / Math.sqrt(b.power + 1)).slice(0, 3); }
  draw() { this.renderer.info.reset(); this.lens.draw(this.scene, this.camera, this.time); }
  /** Measures how long a picture takes. The game finds the sharpest picture that is still quick enough. */
  measure(ms: number) { const r = this.clock.add(ms); if (this.auto && r !== undefined) this.take(r); }
  /** A new mission begins. */
  fresh() { const r = this.clock.again(); if (this.auto) this.take(r); }
  private take(rung: number) { const { fine, share } = RUNGS[rung]; this.share = share; if (fine !== this.fine) this.setFine(fine); else this.size(); }
}
