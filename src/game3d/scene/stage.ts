// The stage: camera, sun, sky, air and how fine the picture is. Nothing here knows the story.
import * as THREE from 'three';
import { clamp, luck, mix, smooth } from '../rules/noise';
import { AIR, Sky } from './air';
import { Finish } from './finish';
import { poolsAt } from './sand';

/** Colours and numbers of one kind of light. Every look needs all of them. */
interface Look {
  zenith: string; horizon: string; away: string; glow: string; halo: string; sun: string; above: string; below: string;
  power: number; fill: number; fog: number; mist: number; light: number; glowing: number; rich: number; cool: string; warm: string;
}
const COLOURS = ['zenith', 'horizon', 'away', 'glow', 'halo', 'sun', 'above', 'below', 'cool', 'warm'] as const;
const NUMBERS = ['power', 'fill', 'fog', 'mist', 'light', 'glowing', 'rich'] as const;
const DAY: Look = {
  zenith: '#b4746e', horizon: '#f8cbaa', away: '#e4b09c', glow: '#ffdab6', halo: '#a8d4ff', sun: '#fff0d8', above: '#d7d3f2', below: '#c4704c',
  power: 3.5, fill: 1.15, fog: 0.00115, mist: 0.00028, light: 0.92, glowing: 0.1, rich: 1.08, cool: '#f2f4ff', warm: '#fffaf2',
};
const MORNING: Look = {
  zenith: '#aa8380', horizon: '#ffd6b0', away: '#dcab9c', glow: '#ffd3a8', halo: '#a8d4ff', sun: '#ffdfb6', above: '#c9c8f4', below: '#b9644a',
  power: 3.5, fill: 1.35, fog: 0.00135, mist: 0.0009, light: 1.06, glowing: 0.17, rich: 1.08, cool: '#eef1ff', warm: '#fff8ee',
};
// Low sun: long shadows, gold on one side of everything and blue on the other.
const GOLD: Look = {
  zenith: '#5c6a8e', horizon: '#ffca98', away: '#e0a694', glow: '#ffc074', halo: '#9fd0ff', sun: '#ffc487', above: '#a9b4f2', below: '#a85a4a',
  power: 4.1, fill: 1.1, fog: 0.0013, mist: 0.0008, light: 1.08, glowing: 0.13, rich: 1.08, cool: '#e9edff', warm: '#fff6ea',
};
// On Mars the sky turns blue around the sun when it goes down.
const DUSK: Look = {
  zenith: '#3b3c66', horizon: '#b08a8c', away: '#7f6478', glow: '#9fd0ff', halo: '#58a6f6', sun: '#c2d6ff', above: '#8fa8f4', below: '#7a4650',
  power: 3.1, fill: 1.0, fog: 0.0012, mist: 0.0008, light: 1.08, glowing: 0.16, rich: 1.2, cool: '#e6ecff', warm: '#fff8f0',
};
const NIGHT: Look = {
  zenith: '#060b20', horizon: '#2b3358', away: '#1c2142', glow: '#8fb0ff', halo: '#3f78bc', sun: '#9dbaff', above: '#5f7fd6', below: '#3c2440',
  power: 1.5, fill: 0.5, fog: 0.0014, mist: 0.0009, light: 1.12, glowing: 0.2, rich: 1.25, cool: '#eef2ff', warm: '#fffaf4',
};
const STORM: Look = {
  zenith: '#6b2c16', horizon: '#b85426', away: '#98431f', glow: '#ffb27a', halo: '#c77a48', sun: '#ffa468', above: '#b5684a', below: '#5f2c1c',
  power: 0.8, fill: 1.25, fog: 0.0044, mist: 0.006, light: 1.12, glowing: 0.18, rich: 1.06, cool: '#fff4ec', warm: '#fffaf2',
};
// When a storm has gone, the finest dust still hangs in the air: everything is pale, blue and very quiet.
const HUSH: Look = {
  zenith: '#5f7ba6', horizon: '#c3d2de', away: '#9fb0c8', glow: '#eef6ff', halo: '#9fd0ff', sun: '#dbe9ff', above: '#a9c2f4', below: '#8f5a52',
  power: 2.3, fill: 1.35, fog: 0.0019, mist: 0.0022, light: 1.04, glowing: 0.16, rich: 0.98, cool: '#e6eeff', warm: '#fbfcff',
};

/** A look as plain numbers, so that two of them can be mixed sixty times a second. */
type Mixed = number[];
const C = new THREE.Color();
const plain = (l: Look): Mixed => [...COLOURS.flatMap(k => C.set(l[k]).toArray() as number[]), ...NUMBERS.map(k => l[k])];
const [day, morning, gold, dusk, night, storm, hush] = [DAY, MORNING, GOLD, DUSK, NIGHT, STORM, HUSH].map(plain);
const blend = (a: Mixed, b: Mixed, t: number): Mixed => t <= 0 ? a : t >= 1 ? b : a.map((x, i) => x + (b[i] - x) * t);
const colour = (l: Mixed, k: (typeof COLOURS)[number]) => COLOURS.indexOf(k) * 3;
const number = (l: Mixed, k: (typeof NUMBERS)[number]) => l[COLOURS.length * 3 + NUMBERS.indexOf(k)];

/** Three kinds of picture, from rich to light, and how sharp each of them is. A weak computer walks down here, and never up again. */
interface Rung { finery: number; sharp: number }

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 1.6, 0.5, 2600);
  sun = new THREE.DirectionalLight('#fff', 3);
  fill = new THREE.HemisphereLight('#fff', '#a55', 1);
  /** 0 to 24. The sun is highest at 12. */
  hour = 10;
  /** 0 is clear air and 1 the middle of a dust storm */
  storm = 0;
  /** The blue quiet after a storm, 0 to 1. A storm brings it by itself, and it is gone after about a minute. A story may also set it. */
  hush = 0;
  /** how much the picture looks like a small model, 0 to 1 */
  model = 1;
  /** How many metres away the sharpest thing is. 0 means: whatever the light follows. */
  focus = 0;
  /** how bright windows should be, 0 to 1 */
  lamps = 0;
  /** thin high clouds, 0 to 1. They show only in the morning and in the evening. */
  clouds = 0.8;
  sunDir = new THREE.Vector3(0.4, 0.7, 0.3);
  /** The Earth, a small blue light after sunset. A story may point at it, or move it. */
  earthDir: THREE.Vector3;
  /** how bright the Earth is now, 0 to 1. "earthUp" makes it brighter when somebody speaks of it. */
  earth = 0;
  earthUp = 1;
  readonly sky = new Sky(luck(5));
  private finish: Finish;
  private look: Mixed = day;
  private time = 0;
  private lastHour = 10;
  private sharpest = 60;
  private flashes = 0;
  private dark = 0;
  // how fast this computer is
  private rungs: Rung[];
  private rung = 0;
  private usual = 0.016;
  private tired = 0;
  private rest = 1.5;
  private vain = 0;
  private lastTime = 1;
  private extra = 1;
  private leaving = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
    const r = this.renderer;
    const best = Math.min(window.devicePixelRatio || 1, 2);
    this.rungs = [{ finery: 2, sharp: best }];
    for (const k of [0.82, 0.66]) if (best * k > 1) this.rungs.push({ finery: 2, sharp: best * k });
    const low = Math.min(1, best);
    this.rungs.push({ finery: 1, sharp: Math.min(1.25, best) }, { finery: 1, sharp: low * 0.85 }, { finery: 0, sharp: low * 0.85 }, { finery: 0, sharp: low * 0.7 });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    this.scene.fog = new THREE.FogExp2('#f6cfa8', 0.001);
    this.earthDir = this.sky.earthDir;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0009;
    s.shadow.normalBias = 0.28;
    s.shadow.radius = 1.5;
    s.shadow.camera.near = 10;
    s.shadow.camera.far = 620;
    this.scene.add(this.sky.group, s, s.target, this.fill);
    this.finish = new Finish(r);
    this.resize();
  }

  /** 2 is everything, 1 is without soft corners and glitter, 0 is as light as possible */
  get finery() { return this.rungs[this.rung].finery; }
  get sharp() { return this.rungs[this.rung].sharp; }
  /** For a switch in a menu, or a test. */
  setFinery(level: number) { this.step(Math.max(0, this.rungs.findIndex(x => x.finery === level))); }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.sharp);
    this.renderer.setSize(w, h, false);
    const c = this.renderer.domElement;
    this.finish.setLevel(this.finery, c.width, c.height);
    this.finish.size(c.width, c.height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private step(to: number) {
    const before = this.finery;
    this.rung = clamp(to, 0, this.rungs.length - 1);
    this.leaving = false;
    this.extra = 1;
    this.rest = 1;
    this.tired = 0;
    if (before !== this.finery) {
      const size = this.finery ? 2048 : 1024;
      const s = this.sun.shadow;
      if (s.mapSize.x !== size) {
        s.mapSize.set(size, size);
        s.map?.dispose();
        s.map = null;
      }
    }
    this.resize();
  }

  /**
   * A weak computer gets a simpler picture instead of a slow one: first a little less sharp, and only then without some of the fine things,
   * which fade away before they go. It never comes back up, because a picture that changes all the time is worse than a plain one.
   * Returns true when something was taken away.
   */
  pace(dt: number): boolean {
    // Whoever looks at another page for a while is not slow.
    if (dt > 0.25) return false;
    if (this.leaving) {
      this.extra = Math.max(0, this.extra - dt / 0.7);
      if (this.extra > 0) return false;
      this.step(this.rung + 1);
      return true;
    }
    if (this.rest > 0) { this.rest -= dt; this.usual = mix(this.usual, dt, 0.1); return false; }
    this.usual = mix(this.usual, dt, 0.05);
    if (this.rung >= this.rungs.length - 1 || this.vain >= 3) return false;
    this.tired = this.usual > 0.0235 ? this.tired + dt * (this.usual > 0.045 ? 2.5 : 1) : Math.max(0, this.tired - dt * 2);
    if (this.tired < 1.4) return false;
    // Some browsers show only thirty pictures a second to save the battery. Then nothing that is taken away helps, and it stays.
    const same = this.usual > 0.031 && this.usual < 0.036 && Math.abs(this.usual - this.lastTime) < 0.0015;
    this.vain = same ? this.vain + 1 : 0;
    this.lastTime = this.usual;
    if (this.vain >= 3) return false;
    if (this.rungs[this.rung + 1].finery < this.finery) { this.leaving = true; return false; }
    this.step(this.rung + 1);
    return false;
  }

  flash(x: number) { this.flashes = x; }
  black(x: number) { this.dark = x; }

  /** Where the sun and the shadows look. "wide" is how far around it there are shadows. */
  light(at: THREE.Vector3, wide: number, time: number) {
    const dt = clamp(time - this.time, 0, 0.1);
    this.time = time;
    const turn = ((this.hour - 6) / 12) * Math.PI;
    const high = Math.sin(turn);
    const low = 1 - smooth(0.24, 0.58, high);
    const late = 1 - smooth(0.03, 0.235, high);
    const dark = 1 - smooth(-0.2, 0.06, high);
    const calm = 1 - this.storm;
    let l = this.hour < 12 ? blend(day, morning, 1 - smooth(0.5, 0.95, high)) : day;
    l = blend(blend(blend(l, gold, low), dusk, late), night, dark);
    // When the clock jumps, a new scene has begun, and the old storm is forgotten.
    if (Math.abs(this.hour - this.lastHour) > 1) this.hush = 0;
    this.lastHour = this.hour;
    this.hush = this.storm > 0.7 ? 1 : Math.max(0, this.hush - dt / 60);
    l = blend(l, hush, smooth(0, 0.7, this.hush) * 0.8 * (1 - dark));
    l = this.look = blend(l, blend(storm, night, dark * 0.6), this.storm);
    this.lamps = Math.max((1 - smooth(0.05, 0.42, high)) * 0.9, dark, this.storm * 0.9);
    poolsAt(this.lamps);
    // By night the light comes from a small moon on the other side.
    const isDay = dark < 0.5;
    const h = Math.max(0.1, isDay ? high : 0.55);
    this.sunDir.set(Math.cos(turn) * 0.8 * (isDay ? 1 : 0.4) + 0.12, h * 0.86, 0.52).normalize();
    const sun = this.sun;
    sun.color.fromArray(l, colour(l, 'sun'));
    sun.intensity = number(l, 'power') * (1 - 0.95 * Math.max(0, 1 - Math.abs(dark - 0.5) * 2));
    this.fill.color.fromArray(l, colour(l, 'above'));
    this.fill.groundColor.fromArray(l, colour(l, 'below'));
    this.fill.intensity = number(l, 'fill') * Math.PI * 0.5;
    const grid = wide / 512;
    const ax = Math.round(at.x / grid) * grid;
    const az = Math.round(at.z / grid) * grid;
    sun.target.position.set(ax, at.y, az);
    sun.position.copy(sun.target.position).addScaledVector(this.sunDir, 300);
    const c = sun.shadow.camera;
    if (c.right !== wide) {
      c.left = c.bottom = -wide;
      c.right = c.top = wide;
      c.updateProjectionMatrix();
    }
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.fromArray(l, colour(l, 'horizon'));
    fog.density = number(l, 'fog');
    // Everything that the air needs to know, for all materials at once.
    const a = AIR;
    const put = (i: number, k: (typeof COLOURS)[number], w: number) => { const j = colour(l, k); a[i * 4] = l[j]; a[i * 4 + 1] = l[j + 1]; a[i * 4 + 2] = l[j + 2]; a[i * 4 + 3] = w; };
    V.set(Math.cos(turn) * 0.8 + 0.12, high * 0.86, 0.52).normalize();
    a.set([V.x, V.y, V.z, this.storm], 0);
    put(1, 'horizon', fog.density);
    put(2, 'zenith', 1 / 42);
    const disc = smooth(-0.3, 0.02, high) * (1 - 0.92 * this.storm);
    const blue = (1 - smooth(0.06, 0.34, high)) * (1 - dark * 0.5) * smooth(-0.62, -0.15, high) * calm;
    put(3, 'glow', disc * (1 - 0.72 * blue));
    put(4, 'halo', blue);
    put(5, 'away', this.lamps);
    a.set([this.sunDir.x, this.sunDir.y, this.sunDir.z, this.finery], 24);
    put(7, 'below', number(l, 'mist'));
    const bounce = 0.3 * sun.intensity / 3.5 + 0.12;
    for (let i = 28; i < 31; i++) a[i] *= bounce;
    a.set([1 / (2 * wide), 1 / 610, time, mix(1, 0.16, dark) * mix(1, 0.3, this.storm)], 32);
    const flat = Math.hypot(V.x, V.z) || 1;
    a.set([V.x / flat, V.z / flat, this.extra * 1.5 * calm, 0], 36);
    const evening = smooth(0.85, 0.35, high);
    this.earth = this.hour > 12 ? smooth(0.12, -0.3, high) * calm * this.earthUp : 0;
    this.sky.set({ stars: clamp(dark * calm), clouds: this.clouds * evening * (1 - dark) * calm, moons: clamp(0.25 + dark) * calm, earth: this.earth, time, dots: this.sharp * clamp(window.innerHeight / 820, 0.85, 1.7) });
    // The lens looks at what the light follows, unless somebody says how far away it is. It needs a moment for that, like an eye.
    const to = this.focus > 0 ? this.focus : clamp(V.copy(at).sub(this.camera.position).dot(this.camera.getWorldDirection(W)), 3, 400);
    this.sharpest += (to - this.sharpest) * (dt > 0 ? 1 - Math.exp(-dt * 5) : 1);
  }

  draw() {
    const l = this.look;
    TINT[0].fromArray(l, colour(l, 'cool'));
    TINT[1].fromArray(l, colour(l, 'warm'));
    this.finish.draw(this.scene, this.camera, {
      focus: this.sharpest, model: this.model, corners: this.extra, light: number(l, 'light'), glow: number(l, 'glowing'), rich: number(l, 'rich'),
      flash: this.flashes, black: this.dark, time: this.time, cool: TINT[0], warm: TINT[1],
    });
  }
}
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const TINT = [new THREE.Vector3(), new THREE.Vector3()];
