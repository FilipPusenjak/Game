// The town as it stands on the ground: buildings that unfold out of crates, tunnels between them, and the square under the mouse.
import * as THREE from 'three';
import { CELL, type Land } from '../rules/land';
import { allSpots, flatEnough, isBeside, middle, type Spot, type Stands } from '../rules/town';
import { Dust } from './dust';
import { makePool } from './sand';
import { COLOURS, makeBuilding, makeCrate, makeDrone, makeTunnel, type Model } from './models';

const WRAP: Record<string, string> = { home: COLOURS.orange, iceWorks: '#8fd0e2', greenhouse: COLOURS.green, solarField: '#1f4583', radioMast: COLOURS.amber };
/** Light from the windows on the ground at night: its colour, and how far it reaches. */
const SHINES: Record<string, [string, number]> = { home: ['#ffae55', 14], iceWorks: ['#ffd9a0', 11], greenhouse: ['#ff7fbf', 13], radioMast: ['#ffb45e', 11] };
interface House { s: Stands; model: Model; up: number; drone: Model | null; crate: THREE.Group | null; fly: number; from: THREE.Vector3; done: boolean }

export class TownView {
  group = new THREE.Group();
  houses: House[] = [];
  private tunnels = new Map<string, { g: THREE.Group; up: number }>();
  private marks: THREE.InstancedMesh;
  private ghosts = new Map<string, Model>();
  private ghost: Model | null = null;
  private square: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  free: Spot[];
  onUp: (s: Stands) => void = () => {};
  onDrop: (s: Stands) => void = () => {};

  constructor(private land: Land, private dust: Dust) {
    this.free = allSpots.filter(s => flatEnough(land, s));
    const g = new THREE.RingGeometry(CELL * 0.635, CELL * 0.67, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff6e8', transparent: true, opacity: 0.34, depthWrite: false }), this.free.length);
    this.marks.frustumCulled = false;
    this.marks.visible = false;
    this.marks.renderOrder = 2;
    const big = new THREE.RingGeometry(CELL * 0.6, CELL * 0.69, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
    this.square = new THREE.Mesh(big, new THREE.MeshBasicMaterial({ color: '#7be06a', transparent: true, opacity: 0.95, depthWrite: false }));
    this.square.visible = false;
    this.square.renderOrder = 3;
    this.group.add(this.marks, this.square);
  }

  private y(s: Spot) { const { x, z } = middle(s); return this.land.at(x, z); }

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

  /** The building that hangs under the mouse. */
  hover(id: string | null, s: Spot | null, good: boolean, time: number) {
    const show = id && s ? id : null;
    let g: Model | null = null;
    if (show) {
      g = this.ghosts.get(show) ?? null;
      if (!g) {
        g = makeBuilding(show, 1);
        this.ghosts.set(show, g);
        this.group.add(g);
      }
      const { x, z } = middle(s!);
      const to = new THREE.Vector3(x, this.y(s!) + 1.1 + Math.sin(time * 4) * 0.25, z);
      if (this.ghost !== g) g.position.copy(to);
      else g.position.lerp(to, 0.35);
      g.visible = good;
      g.scale.setScalar(0.94);
      this.square.position.set(x, this.y(s!) + 0.3, z);
      this.square.material.color.set(good ? '#7be06a' : '#ff5a3c');
    }
    if (this.ghost && this.ghost !== g) this.ghost.visible = false;
    this.ghost = g;
    this.square.visible = show !== null;
  }

  add(s: Stands, from: THREE.Vector3 | null) {
    const model = makeBuilding(s.id, s.n);
    const { x, z } = middle(s);
    model.position.set(x, this.y(s), z);
    if (SHINES[s.id]) {
      const p = makePool(...SHINES[s.id]);
      p.position.y = 0.07;
      model.add(p);
    }
    model.visible = false;
    this.group.add(model);
    const h: House = { s, model, up: 0, drone: null, crate: null, fly: 0, from: from ?? new THREE.Vector3(x, 30, z), done: false };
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
    this.houses.push(h);
    this.join();
  }
  /** Returns where it stood, for a puff of dust. */
  remove(s: Stands): THREE.Vector3 | null {
    const h = this.houses.find(x => x.s === s);
    if (!h) return null;
    this.houses = this.houses.filter(x => x !== h);
    for (const o of [h.model, h.drone, h.crate]) if (o) this.group.remove(o);
    this.join();
    return h.model.position.clone();
  }
  clear() { for (const h of [...this.houses]) this.remove(h.s); }
  get busy() { return this.houses.some(h => !h.done); }

  private join() {
    const wanted = new Set<string>();
    this.houses.forEach((a, k) => this.houses.slice(k + 1).forEach(b => {
      if (!isBeside(a.s, b.s) || Math.abs(this.y(a.s) - this.y(b.s)) > 1) return;
      const [p, q] = [middle(a.s), middle(b.s)];
      const key = `${(p.x + q.x) / 2},${(p.z + q.z) / 2}`;
      wanted.add(key);
      if (this.tunnels.has(key)) return;
      const g = makeTunnel();
      g.position.set((p.x + q.x) / 2, this.y(a.s), (p.z + q.z) / 2);
      if (p.x === q.x) g.rotation.y = Math.PI / 2;
      g.visible = false;
      this.group.add(g);
      this.tunnels.set(key, { g, up: 0 });
    }));
    for (const [key, t] of this.tunnels) if (!wanted.has(key)) {
      this.group.remove(t.g);
      this.tunnels.delete(key);
    }
  }

  move(dt: number, time: number, sun: THREE.Vector3, lamps: number) {
    for (const h of this.houses) {
      const { x, z } = middle(h.s);
      const ground = this.y(h.s);
      if (h.drone && h.crate) {
        h.fly += dt / 2.5;
        const t = Math.min(1, h.fly);
        const ease = t * t * (3 - 2 * t);
        const d = h.drone.position;
        const far = t >= 1 ? Math.max(0, 1 - (h.fly - 1) * 2.6) : 1;
        d.set(h.from.x + (x - h.from.x) * ease, 0, h.from.z + (z - h.from.z) * ease);
        d.y = Math.max(h.from.y + 4, ground + 4.1) + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 17 * far;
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
            h.drone = h.crate = null;
          }
        } else h.crate.position.set(d.x, d.y - 4, d.z);
        if (h.drone) {
          const lean = Math.sin(t * Math.PI) * 0.25;
          h.drone.rotation.set((z - h.from.z) * 0.004 * lean * 10, 0, -(x - h.from.x) * 0.004 * lean * 10);
          h.drone.userData.move?.(time, dt);
        }
      }
      if (h.up >= 1 && !h.done) {
        h.done = true;
        this.onUp(h.s);
      }
      // Springs up, a little too high, and settles.
      const t = h.up;
      const spring = t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 2.6) * Math.exp(-t * 4.6);
      h.model.scale.set(0.35 + 0.65 * Math.min(1, t * 2.4) * (2 - spring), Math.max(0.02, spring), 0.35 + 0.65 * Math.min(1, t * 2.4) * (2 - spring));
      if (t >= 1) h.model.scale.setScalar(1);
      h.model.userData.sunX = Math.max(-0.6, Math.min(0.6, sun.z * 0.8));
      h.model.userData.sunZ = Math.max(-0.7, Math.min(0.7, -sun.x * 0.9));
      if (t > 0.5) h.model.userData.move?.(time, dt);
      const puff = h.model.userData.puff as THREE.Vector3 | undefined;
      if (puff && t >= 1 && Math.random() < dt * 5) {
        this.dust.puff({ at: puff.clone().add(h.model.position), speed: new THREE.Vector3(1.1, 2.6, 0.5), spread: 0.7, size: 1.1, grows: 1.9, life: 2.6, color: lamps > 0.5 ? '#aeb6d6' : '#fff6ee', a: 0.3, drag: 0.4 });
      }
    }
    for (const t of this.tunnels.values()) {
      const near = this.houses.filter(h => Math.hypot(middle(h.s).x - t.g.position.x, middle(h.s).z - t.g.position.z) < CELL * 0.6);
      if (near.every(h => h.done)) t.up = Math.min(1, t.up + dt * 2);
      t.g.visible = t.up > 0;
      t.g.scale.set(1, Math.max(0.02, t.up), Math.max(0.02, t.up));
    }
  }
}
