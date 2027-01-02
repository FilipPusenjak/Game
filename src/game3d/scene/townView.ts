// The town as it stands on the ground: buildings that unfold out of crates, tunnels, yards, the light in every window,
// sand that the storm leaves behind, and the square under the mouse.
import * as THREE from 'three';
import { AHEAD } from '../rules/drive';
import { CELL, type Land } from '../rules/land';
import { clamp, luck, smooth } from '../rules/noise';
import { allSpots, flatEnough, isBeside, middle, type Spot, type Stands } from '../rules/town';
import { clay, clayAt, clearGlass, Pile, type Bit, type State } from './clay';
import { Dust } from './dust';
import { Glow, Posts, type Pool } from './glow';
import { makeBuilding, SLAB, tunnelClay, WRAP, type House as Building } from './houses';
import { COLOURS, makeCrate, makeDrone, type Model } from './models';
import { ghostsAt, ghostYard, YardView, type Place } from './yards';

/** Something round that one bumps into on foot. */
export interface Wall { x: number; z: number; r: number; high: number }
export interface Wishes { quiet: boolean; green: boolean; yard: boolean }
/** A part of a house, and the same part in the pile that is drawn. */
interface Peg { mesh: THREE.Mesh; bit: Bit; moves: boolean }
interface Yard extends YardView { pegs: Peg[]; pool: Pool }
interface House {
  s: Stands; model: Building; up: number; drone: Model | null; crate: THREE.Group | null; fly: number; from: THREE.Vector3; done: boolean;
  /** a fixed level of light, or null for "as late as it is" */
  fixed: number | null;
  /** how dark it has to be before somebody here puts the light on */
  sleepy: number;
  pools: { p: Pool; power: number }[];
  sand: number; sandTo: number; drift: THREE.Mesh | null;
  grey: number;
  pegs: Peg[];
}
interface Tunnel { x: number; z: number; y: number; turn: number; tilt: number; red: boolean; up: number; a: string; b: string; bit: Bit | null; still: boolean; lit: number }
const key = (s: Spot) => `${s.i},${s.j}`;

export class TownView {
  group = new THREE.Group();
  /** light on the ground, also for lamps that other parts of the game carry about */
  glow: Glow;
  houses: House[] = [];
  /** what the ground is painted with. Drifts of sand look the same */
  sandPaint: THREE.Material = clay;
  private lampPosts: Posts;
  private tunnels = new Map<string, Tunnel>();
  private tubes = [false, true].map(tunnelClay);
  private yardViews: Yard[] = [];
  /** all walls in one drawing, and all glass in another */
  private clay = new Pile(clay, ['position', 'normal', 'uv', 'aTone', 'aKind', 'aWarm'], 220000);
  private panes = new Pile(clearGlass, ['position', 'normal'], 12000);
  private yardGhosts: THREE.Mesh[] = [];
  private gold = new Set<number>();
  private wishing = new Map<number, Wishes>();
  private jars = 1;
  /** how many people are in a house, beside those who live there: one sees them behind the windows */
  private full = new Map<number, number>();
  /** how bright the lamps over the yards are, 0 to 1, or null if nobody has a say in it */
  yardLight: number | null = null;
  private struck = -99;
  private now = 0;
  private marks: THREE.InstancedMesh;
  private ghosts = new Map<string, Building>();
  private ghost: Building | null = null;
  /** Squares ("i,j") that are left out of the picture for a scene: whatever stands between the camera and the table, as on a stage. */
  unseen = new Set<string>();
  private square: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  free: Spot[];
  onUp: (s: Stands) => void = () => {};
  onDrop: (s: Stands) => void = () => {};
  /** a yard has just opened out */
  onYard: (y: Place) => void = () => {};

  constructor(private land: Land, private dust: Dust) {
    this.free = allSpots.filter(s => flatEnough(land, s));
    this.glow = new Glow(land);
    this.lampPosts = new Posts(land, this.glow, this.clay);
    this.panes.mesh.renderOrder = 3;
    const g = new THREE.RingGeometry(CELL * 0.635, CELL * 0.67, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff6e8', transparent: true, opacity: 0.34, depthWrite: false }), this.free.length);
    this.marks.frustumCulled = false;
    this.marks.visible = false;
    this.marks.renderOrder = 2;
    const big = new THREE.RingGeometry(CELL * 0.6, CELL * 0.69, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
    this.square = new THREE.Mesh(big, new THREE.MeshBasicMaterial({ color: '#7be06a', transparent: true, opacity: 0.95, depthWrite: false }));
    this.square.visible = false;
    this.square.renderOrder = 3;
    this.group.add(this.marks, this.square, this.glow.group, this.clay.mesh, this.panes.mesh);
  }

  private y(s: Spot) { const { x, z } = middle(s); return this.land.at(x, z); }
  private at(n: number) { return this.houses.find(h => h.s.n === n); }

  /** Puts all parts of a house or a yard into the pile. What stands in the scene itself is no longer drawn. */
  private take(g: THREE.Object3D, state: State, moving: THREE.Object3D[]): Peg[] {
    const out: Peg[] = [];
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const shape = o.userData.shape as THREE.BufferGeometry;
      const bit = (o.material === clay ? this.clay : this.panes).add(shape);
      o.layers.disableAll();
      if (o.material === clay) state.follow(bit);
      out.push({ mesh: o, bit, moves: moving.includes(o) });
    });
    return out;
  }
  /** The pile learns where everything is. What has come to rest is only looked at when it has a part that moves. */
  private follow(pegs: Peg[], root: THREE.Object3D, rests: boolean, away: boolean) {
    const still = rests && pegs.every(p => p.bit.stands);
    if (!still) root.updateMatrixWorld(true);
    for (const p of pegs) {
      if (still && p.moves) p.mesh.updateWorldMatrix(false, false);
      if (!still || p.moves) p.bit.put(p.mesh.matrixWorld);
      p.bit.show(root.visible && p.mesh.visible && !away);
      p.bit.stands = rests;
    }
  }

  // ---------- placing ----------

  /** Draws the empty squares while something is being placed. */
  showSquares(on: boolean, town: Stands[]) {
    this.marks.visible = on;
    if (!on) return;
    const m = new THREE.Matrix4();
    let k = 0;
    for (const s of this.free) {
      if (town.some(t => t.i === s.i && t.j === s.j)) continue;
      const { x, z } = middle(s);
      m.makeTranslation(x, this.y(s) + 0.22, z);
      this.marks.setMatrixAt(k++, m);
    }
    this.marks.count = k;
    this.marks.instanceMatrix.needsUpdate = true;
  }

  /** The building that hangs under the mouse. With "wishes" it shows the three lamps that this home would have here. */
  hover(id: string | null, s: Spot | null, good: boolean, time: number, { n = 1, red = false, wishes = null }: { n?: number; red?: boolean; wishes?: Wishes | null } = {}) {
    const show = id && s ? `${id}${red ? '!' : ''}${id === 'home' ? n : ''}` : null;
    let g: Building | null = null;
    if (show && id) {
      g = this.ghosts.get(show) ?? null;
      if (!g) {
        g = makeBuilding(id, n, red);
        this.ghosts.set(show, g);
        this.group.add(g);
      }
      const { x, z } = middle(s!);
      const to = new THREE.Vector3(x, this.y(s!) + 1.1 + Math.sin(time * 4) * 0.25, z);
      if (this.ghost !== g) g.position.copy(to);
      else g.position.lerp(to, 0.35);
      g.visible = good;
      g.scale.setScalar(0.94);
      const { state } = g.facts;
      state.wish = [+(wishes?.quiet ?? 0), +(wishes?.green ?? 0), +(wishes?.yard ?? 0), wishes ? 1 : 0];
      state.tell();
      this.square.position.set(x, this.y(s!) + 0.3, z);
      this.square.material.color.set(good ? '#7be06a' : '#ff5a3c');
    }
    if (this.ghost && this.ghost !== g) this.ghost.visible = false;
    this.ghost = g;
    this.square.visible = show !== null;
  }

  private build(s: Stands) {
    const model = makeBuilding(s.id, s.n, s.red ?? false);
    const { x, z } = middle(s);
    model.position.set(x, this.y(s), z);
    this.group.add(model);
    return model;
  }
  /** Something new comes by drone from "from", or stands there at once. */
  add(s: Stands, from: THREE.Vector3 | null) {
    const { x, z } = middle(s);
    const model = this.build(s);
    model.visible = false;
    if (s.id !== 'powerBank') model.facts.state.light[3] = 0;
    const roll = luck(s.n * 41 + s.i * 7 + s.j);
    const h: House = { s, model, up: 0, drone: null, crate: null, fly: 0, from: from ?? new THREE.Vector3(x, 30, z), done: false, fixed: null, sleepy: 0.06 + roll() * 0.5, pools: [], sand: 0, sandTo: 0, drift: null, grey: 0, pegs: this.take(model, model.facts.state, model.facts.moving) };
    if (from) {
      h.drone = makeDrone();
      h.crate = makeCrate(WRAP[s.id] ?? COLOURS.orange);
      h.drone.position.copy(from);
      this.group.add(h.drone, h.crate);
    } else {
      h.fly = 9;
      h.up = 1;
      h.done = true;
      model.visible = true;
    }
    this.pour(h);
    this.houses.push(h);
    this.join();
  }
  /** Its light on the ground. */
  private pour(h: House) {
    const { x, z } = middle(h.s);
    h.pools.forEach(q => this.glow.drop(q.p));
    h.pools = h.model.facts.pools.map(f => ({ power: f.power, p: this.glow.add({ x: x + f.x, z: z + f.z, r: f.r, long: f.long, turn: f.turn, color: f.color, power: 0, always: h.s.id === 'kiln', still: true }) }));
  }
  /** It gets new walls: for a cream house that Olga has just baked red ones for. Set "red" on the building first. */
  again(s: Stands) {
    const h = this.houses.find(x => x.s === s || x.s.n === s.n);
    if (!h) return;
    const light = [...h.model.facts.state.light];
    this.group.remove(h.model);
    h.pegs.forEach(p => p.bit.drop());
    h.s = s;
    h.model = this.build(s);
    h.model.facts.state.light = light;
    h.pegs = this.take(h.model, h.model.facts.state, h.model.facts.moving);
    this.pour(h);
    if (h.done) { h.done = false; h.up = 0.16; }
    const at = h.model.position;
    this.dust.puff({ at: at.clone().setY(at.y + 2), n: 40, spread: 9, size: 2.2, grows: 4, life: 1.4, a: 0.5, color: '#d8643c', drag: 2 });
    this.join();
  }
  /** Returns where it stood, for a puff of dust. */
  remove(s: Stands): THREE.Vector3 | null {
    const h = this.houses.find(x => x.s === s);
    if (!h) return null;
    this.houses = this.houses.filter(x => x !== h);
    for (const o of [h.model, h.drone, h.crate, h.drift]) if (o) this.group.remove(o);
    h.pools.forEach(q => this.glow.drop(q.p));
    h.pegs.forEach(p => p.bit.drop());
    h.drift?.geometry.dispose();
    this.join();
    return h.model.position.clone();
  }
  private drop(m: THREE.Object3D) { m.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
  clear() {
    for (const h of [...this.houses]) this.remove(h.s);
    this.yards([], [], true);
    this.posts([]);
    this.gold.clear();
    this.wishing.clear();
    this.jars = 1;
    this.full.clear();
    this.yardLight = null;
    this.unseen.clear();
  }
  get busy() { return this.houses.some(h => !h.done); }

  // ---------- light ----------

  /** 0 dark, 1 lit, null: as late as it is. */
  light(n: number, level: number | null, now = false) { const h = this.at(n); if (!h) return; h.fixed = level; if (now && level !== null) { h.model.facts.state.light[0] = level; h.model.facts.state.tell(); } }
  /** How full it is with guests, 0 to 1. */
  guests(n: number, much: number) { this.full.set(n, much); }
  /** Where its windows are, and which way they look: for somebody who wants to look in. */
  windows(n: number): { x: number; z: number; turn: number }[] {
    const h = this.at(n);
    if (!h) return [];
    const { x, z } = middle(h.s);
    return h.model.facts.pools.filter(p => p.color === '#ffbf6e').map(p => ({ x: x + p.x, z: z + p.z, turn: p.turn }));
  }
  /** How many of its windows are lit just now, 0 to 1. */
  lit(n: number) { return this.at(n)?.model.facts.state.light[0] ?? 0; }
  /** Homes with golden windows. Everybody who is not named has ordinary ones. */
  golden(ns: number[]) { this.gold = new Set(ns); }
  /** The three lamps over the door. Null takes them away. */
  wishes(n: number, w: Wishes | null) { if (w) this.wishing.set(n, { ...w }); else this.wishing.delete(n); }
  /** How full the jars in every power bank are, 0 to 1. */
  charge(much: number) { this.jars = clamp(much, 0, 1); }
  /** The iron star is struck. It swings for a while. */
  ring() { this.struck = this.now; }
  /** Lamp posts with shining stones stand here, and nowhere else. */
  posts(places: { x: number; z: number }[], color?: string) { this.lampPosts.set(places, color); }

  // ---------- sand ----------

  /** 0 to 1: how far it is buried. It comes and goes slowly, or at once with "now". */
  sand(n: number, much: number, now = false) {
    const h = this.at(n);
    if (!h) return;
    h.sandTo = clamp(much, 0, 1);
    if (now) h.sand = h.sandTo;
  }
  /** Only dust, as on solar panels that nobody brushes. */
  dusty(n: number, much: number) { const h = this.at(n); if (h) h.grey = clamp(much, 0, 1); }
  private drifts(h: House, dt: number) {
    if (h.sand === h.sandTo && (h.sand === 0 || h.drift?.userData.at === h.sand)) return;
    h.sand += clamp(h.sandTo - h.sand, -dt * 0.35, dt * 0.35);
    if (h.sand < 0.005) { if (h.drift) h.drift.visible = false; return; }
    if (!h.drift) {
      h.drift = new THREE.Mesh(driftShape(this.land, h.s), this.sandPaint);
      h.drift.receiveShadow = h.drift.castShadow = true;
      this.group.add(h.drift);
    }
    const { x, z } = middle(h.s);
    h.drift.visible = true;
    h.drift.position.set(x, this.y(h.s) - 2.6 * (1 - h.sand) ** 1.2, z);
    h.drift.userData.at = h.sand;
  }
  /** How high one stands here above the land: on the stones of a house, or on the sand that lies over it. */
  floor(x: number, z: number): number {
    const s = { i: Math.round(x / CELL), j: Math.round(z / CELL) };
    const [dx, dz] = [x - s.i * CELL, z - s.j * CELL];
    const h = this.houses.find(o => o.s.i === s.i && o.s.j === s.j && o.done);
    const on = Math.max(Math.abs(dx), Math.abs(dz)) < SLAB.half && (h || this.yardViews.some(v => v.place.i === s.i && v.place.j === s.j && !v.gone));
    const slab = on ? SLAB.high + this.y(s) - this.land.at(x, z) : 0;
    return h && h.sand > 0.01 ? Math.max(slab, driftAt(dx, dz, h.s) - 2.6 * (1 - h.sand) ** 1.2 + this.y(s) - this.land.at(x, z)) : slab;
  }

  // ---------- yards, tunnels, walls ----------

  /** Every yard that there is, and every one that there could be. New ones unfold, old ones fold up. */
  yards(list: Place[], ghosts: Place[] = [], now = false) {
    for (const v of this.yardViews) v.gone = !list.some(y => y.kind === v.place.kind && key(y) === key(v.place));
    if (now) this.yardViews = this.yardViews.filter(v => { if (v.gone) this.away(v); return !v.gone; });
    for (const y of list) {
      if (this.yardViews.some(v => !v.gone && key(v.place) === key(y))) continue;
      const { x, z } = middle(y);
      const view = new YardView({ ...y }, new THREE.Vector3(x, this.y(y), z));
      const v: Yard = Object.assign(view, { pegs: this.take(view.group, view.state, []), pool: this.glow.add({ x, z, r: 8.6, color: y.kind === 'rink' ? '#bfe2ff' : '#ffb765', power: 0, still: true }) });
      if (now) v.done();
      this.group.add(v.group);
      this.yardViews.push(v);
    }
    const names = ghosts.map(g => `${key(g)}${g.kind}`);
    this.yardGhosts = this.yardGhosts.filter(m => { const stays = names.includes(m.name); if (!stays) this.group.remove(m); return stays; });
    ghosts.forEach((g, i) => {
      if (this.yardGhosts.some(m => m.name === names[i])) return;
      const m = ghostYard(g.kind);
      const { x, z } = middle(g);
      m.name = names[i];
      m.position.set(x, this.y(g) + 0.05, z);
      this.group.add(m);
      this.yardGhosts.push(m);
    });
    this.join();
  }

  private away(v: Yard) {
    this.group.remove(v.group);
    this.glow.drop(v.pool);
    v.pegs.forEach(p => p.bit.drop());
  }

  /** Neighbours are joined, whether they are houses or yards. */
  private join() {
    const wanted = new Set<string>();
    const all = [...this.houses.map(h => ({ s: h.s as Spot, red: !!h.s.red })), ...this.yardViews.filter(v => !v.gone).map(v => ({ s: v.place as Spot, red: false }))];
    all.forEach((a, k) => all.slice(k + 1).forEach(b => {
      const [ya, yb] = [this.y(a.s), this.y(b.s)];
      if (!isBeside(a.s, b.s) || Math.abs(ya - yb) > 1) return;
      const [p, q] = [middle(a.s), middle(b.s)];
      const name = `${(p.x + q.x) / 2},${(p.z + q.z) / 2}`;
      wanted.add(name);
      const red = a.red && b.red;
      const old = this.tunnels.get(name);
      if (old) { if (old.red !== red) { old.red = red; old.bit?.drop(); old.bit = null; old.still = false; old.lit = -1; } return; }
      const along = p.x === q.x;
      const way = along ? q.z - p.z : q.x - p.x;
      this.tunnels.set(name, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: (ya + yb) / 2, turn: along ? -Math.PI / 2 : 0, tilt: Math.atan2(yb - ya, Math.abs(way)) * Math.sign(way), red, up: 0, a: key(a.s), b: key(b.s), bit: null, still: false, lit: -1 });
    }));
    for (const [name, t] of this.tunnels) if (!wanted.has(name)) { t.bit?.drop(); this.tunnels.delete(name); }
  }

  /** Where one stands in front of its door, and how one is turned to look at it. */
  door(n: number): { x: number; z: number; turn: number } {
    const h = this.at(n);
    if (!h) return { x: 0, z: 0, turn: 0 };
    const { x, z } = middle(h.s);
    const d = h.model.facts.door;
    return { x: x + d.x, z: z + d.z, turn: d.turn };
  }
  /** Everything one bumps into on foot. "high" is measured from the ground, so that one can jump over a tunnel. */
  walls(): Wall[] {
    const out: Wall[] = [];
    for (const h of this.houses) {
      const { x, z } = middle(h.s);
      for (const b of h.model.facts.bodies) out.push({ x: x + b.x, z: z + b.z, r: b.r, high: b.high });
    }
    for (const v of this.yardViews) if (!v.gone) out.push({ ...middle(v.place), r: SLAB.half, high: 5 });
    for (const t of this.tunnels.values()) for (const k of [-1.7, 0, 1.7]) out.push({ x: t.x + (t.turn ? 0 : k), z: t.z + (t.turn ? k : 0), r: 1.05, high: 1.25 });
    return out;
  }

  // ---------- every moment ----------

  move(dt: number, time: number, sun: THREE.Vector3, lamps: number) {
    this.now = time;
    clayAt(time, lamps);
    for (const h of this.houses) {
      this.flies(h, dt, time);
      if (h.drift) h.drift.visible = h.sand > 0.005 && !this.unseen.has(key(h.s));
      if (h.up >= 1 && !h.done) {
        h.done = true;
        this.onUp(h.s);
      }
      // Springs up, a little too high, and settles.
      const t = h.up;
      const spring = t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 2.6) * Math.exp(-t * 4.6);
      const wide = t >= 1 ? 1 : 0.35 + 0.65 * Math.min(1, t * 2.4) * (2 - spring);
      h.model.scale.set(wide, Math.max(0.02, spring), wide);
      if (t > 0.5) h.model.userData.move?.(time, dt);
      (h.model.userData.turnTo as ((a: number, b: number) => void) | undefined)?.(clamp(sun.z * 0.8, -0.6, 0.6), clamp(-sun.x * 0.9, -0.7, 0.7));
      (h.model.userData.swing as ((t: number) => void) | undefined)?.(time - this.struck);
      this.follow(h.pegs, h.model, h.up >= 1, this.unseen.has(key(h.s)));
      this.lights(h, dt, lamps);
      this.drifts(h, dt);
      if (t >= 1) for (const p of h.model.facts.puffs) {
        if (Math.random() > dt * p.often * (p.of === 'smoke' && h.s.id === 'home' ? 0.35 + 0.65 * lamps : 1)) continue;
        const steam = p.of === 'steam';
        this.dust.puff({ at: p.at.clone().add(h.model.position), speed: new THREE.Vector3(1.1, steam ? 2.6 : 2, 0.5), spread: 0.45, size: steam ? 1 : 0.7, grows: steam ? 1.9 : 1.4, life: steam ? 2.6 : 3.2, color: steam ? (lamps > 0.5 ? '#c3c6dc' : '#fff6ee') : lamps > 0.5 ? '#8d86a0' : '#e6cdbd', a: steam ? 0.3 : 0.26, drag: 0.4 });
      }
    }
    this.yardViews = this.yardViews.filter(v => {
      const was = v.gone;
      v.move(dt);
      const want = smooth(0.15, 0.6, lamps) * smooth(1.6, 2.4, v.t) * (this.yardLight ?? 1);
      const level = this.yardLight === null ? want : v.state.light[0] + clamp(want - v.state.light[0], -dt * 2.5, dt * 2.5);
      if (Math.abs(v.state.light[0] - level) > 0.004) { v.state.light[0] = level; v.state.tell(); v.pool.power = level * 0.95; }
      if (v.cheer) {
        const at = v.group.position.clone().setY(v.group.position.y + 3.5);
        for (const c of v.cheer) this.dust.puff({ at, n: 26, spread: 7, speed: new THREE.Vector3(0, 3.5, 0), size: 0.34, grows: 0, life: 1.9, a: 0.95, color: c, falls: 3.5, drag: 1.1 });
        v.cheer = null;
        this.onYard(v.place);
      }
      const away = this.unseen.has(key(v.place));
      this.follow(v.pegs, v.group, v.t > 3 && !v.gone, away);
      if (away) v.pool.power = 0; else if (v.pool.power === 0) v.pool.power = level * 0.95;
      if (!was || v.t > 0) return true;
      this.away(v);
      return false;
    });
    ghostsAt(time);
    this.tunnelsMove(dt);
    this.lampPosts.move(dt, lamps);
    this.glow.move(dt, lamps);
  }

  private flies(h: House, dt: number, time: number) {
    if (!h.drone || !h.crate) { if (h.up < 1) h.up = Math.min(1, h.up + dt / 1.05); return; }
    const { x, z } = middle(h.s);
    const ground = this.y(h.s);
    h.fly += dt / 2.5;
    const t = Math.min(1, h.fly);
    const ease = t * t * (3 - 2 * t);
    const d = h.drone.position;
    d.set(h.from.x + (x - h.from.x) * ease, 0, h.from.z + (z - h.from.z) * ease);
    d.y = Math.max(h.from.y + 4, ground + 4.1) + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 17;
    if (t >= 1) {
      // It hangs up the rope, and flies home.
      const away = h.fly - 1;
      if (h.crate.visible) {
        h.crate.visible = false;
        h.model.visible = true;
        this.onDrop(h.s);
        this.dust.puff({ at: new THREE.Vector3(x, ground + 0.4, z), n: 46, spread: 9, size: 3, grows: 5, life: 1.7, a: 0.42, color: '#e0986a', drag: 2 });
      }
      d.set(x + (h.from.x - x) * Math.min(1, away * 0.75) ** 2, ground + 4.1 + away * 16, z + (h.from.z - z) * Math.min(1, away * 0.75) ** 2);
      h.up = Math.min(1, h.up + dt / 1.05);
      if (away > 1.5) {
        this.group.remove(h.drone, h.crate);
        this.drop(h.drone);
        h.drone = h.crate = null;
        return;
      }
    } else h.crate.position.set(d.x, d.y - 4, d.z);
    const lean = Math.sin(t * Math.PI) * 2.5;
    h.drone.rotation.set((z - h.from.z) * 0.004 * lean, 0, -(x - h.from.x) * 0.004 * lean);
    h.drone.userData.move?.(time, dt);
  }

  /** Every house has its own light, and somebody in it who decides when it is dark enough. */
  private lights(h: House, dt: number, lamps: number) {
    const { state, least } = h.model.facts;
    // While it unfolds, every window blinks once.
    const blink = h.up < 1 ? smooth(0.25, 0.5, h.up) * smooth(1, 0.7, h.up) : 0;
    const wants = h.fixed ?? Math.max(least, smooth(h.sleepy, h.sleepy + 0.3, lamps));
    const gold = this.gold.has(h.s.n) && h.fixed !== 0 && h.up >= 1 ? 1 : 0;
    const w = this.wishing.get(h.s.n);
    const [l, g, , j] = state.light;
    const near = (a: number, b: number, speed: number) => a + clamp(b - a, -dt * speed, dt * speed);
    const light = [near(l, Math.max(wants, blink), blink ? 6 : 0.8), near(g, gold, 0.8), Math.max(h.grey, smooth(0, 0.7, h.sand) * 0.62), near(j, h.s.id === 'powerBank' ? this.jars : this.full.get(h.s.n) ?? 0, 0.6)];
    const wish = [near(state.wish[0], w?.quiet ? 1 : 0, 2), near(state.wish[1], w?.green ? 1 : 0, 2), near(state.wish[2], w?.yard ? 1 : 0, 2), near(state.wish[3], w && h.up >= 1 ? 1 : 0, 3)];
    if (light.some((v, i) => Math.abs(v - state.light[i]) > 1e-4) || wish.some((v, i) => Math.abs(v - state.wish[i]) > 1e-4)) {
      state.light = light;
      state.wish = wish;
      state.tell();
    }
    const free = this.unseen.has(key(h.s)) ? 0 : 1 - smooth(0.1, 0.8, h.sand);
    for (const q of h.pools) q.p.power = q.power * (q.p.always ? 1 : light[0]) * (1 + 0.9 * light[1]) * free * smooth(0.8, 1, h.up);
  }

  private tunnelsMove(dt: number) {
    const ready = new Map<string, number>();
    for (const h of this.houses) if (h.done) ready.set(key(h.s), h.model.facts.state.light[0]);
    for (const v of this.yardViews) if (v.up >= 0.5) ready.set(key(v.place), v.state.light[0]);
    for (const t of this.tunnels.values()) {
      t.bit?.show(!this.unseen.has(t.a) && !this.unseen.has(t.b));
      const [a, b] = [ready.get(t.a), ready.get(t.b)];
      if (a !== undefined && b !== undefined) t.up = Math.min(1, t.up + dt * 2);
      if (t.up <= 0) continue;
      t.bit ??= this.clay.add(this.tubes[t.red ? 1 : 0]);
      const lit = Math.min(a ?? 0, b ?? 0);
      if (lit !== t.lit) t.bit.tell([t.lit = lit, 0, 0, 1], NOTHING);
      if (t.still) continue;
      // They come out of the ground, a little too far, and settle.
      const s = t.up >= 1 ? 1 : 1 - Math.cos(t.up * 7) * Math.exp(-t.up * 4);
      t.bit.put(M.compose(P.set(t.x, t.y - (1 - Math.min(1, s)) * 1.3, t.z), Q.setFromEuler(E.set(0, t.turn, t.tilt, 'YXZ')), S.set(1, Math.max(0.05, s), Math.max(0.05, s))));
      t.still = t.up >= 1;
    }
  }
}
const NOTHING = [0, 0, 0, 0];
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const S = new THREE.Vector3();
const E = new THREE.Euler();

/** How high the sand lies round a house: up to the windows on the side the storm came from, and a long tail behind. */
export function driftAt(x: number, z: number, s: Spot): number {
  const r = Math.hypot(x, z);
  const wind = r ? (-x * AHEAD.x - z * AHEAD.z) / r : 0;
  const wall = 4.3;
  const lump = 0.35 * Math.sin(x * 0.7 + s.i * 2.1) * Math.sin(z * 0.8 + s.j * 1.7) + 0.18 * Math.sin(x * 1.9 + z * 1.3);
  const top = 1.75 + 0.95 * wind + lump;
  const reach = 9.3 + 0.9 * wind + 0.4 * Math.sin(Math.atan2(z, x) * 5 + s.i);
  const t = clamp((r - wall) / (reach - wall), 0, 1);
  return top * (1 - t) ** 1.6 * (1 + 0.5 * t) - 0.35 * smooth(0.8, 1, t);
}
/** What the paint of the ground has to know: this is sand that the wind has brought, without salt or cracks. */
export function pureSand(g: THREE.BufferGeometry) {
  const soil = new Uint8Array(g.attributes.position.count * 4).map((_, i) => (i % 4 === 2 ? 190 : 0));
  g.setAttribute('soil', new THREE.BufferAttribute(soil, 4, true));
}
function driftShape(land: Land, s: Spot) {
  const { x, z } = middle(s);
  const many = 30;
  const g = new THREE.PlaneGeometry(21, 21, many, many).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const y0 = land.at(x, z);
  for (let i = 0; i < p.count; i++) p.setY(i, driftAt(p.getX(i), p.getZ(i), s) + land.at(x + p.getX(i), z + p.getZ(i)) - y0);
  pureSand(g);
  g.computeVertexNormals();
  return g;
}
