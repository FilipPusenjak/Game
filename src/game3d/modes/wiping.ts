// Dust on glass, and a cloth in one's hand. It follows the mouse, rubs while the button is held, and every stroke stays where it was.
import { ding as sound } from '../music';
import * as THREE from 'three';
import type { Play } from '../play';
import { clamp, noise, smooth } from '../rules/noise';
import { CELLS, CLOTH, cleanOf, lane, rub, type Panel } from '../rules/wipe';
import { Bits } from '../scene/bits';
import { COLOURS, paint, put } from '../scene/models';
import { rub as squeak } from '../story/wishes/sounds';
import type { Card } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';

/** Something flat with dust on it. Its frame lies in the middle of it, and the dust lies on the side of its y. */
export interface Dusty { frame: THREE.Object3D; panel: Panel; /** how the dust looks before and after */ mesh: THREE.Mesh; high: number; round?: boolean }

const DOTS = 96;
/** The dust as a small landscape of its own: it lies thick, and every stroke cuts a way through it. */
class Veil {
  private dots = new Uint8Array(DOTS * DOTS * 4);
  private picture = new THREE.DataTexture(this.dots, DOTS, DOTS);
  private grain = new Float32Array(DOTS * DOTS);
  private paint: THREE.MeshStandardMaterial;
  private hill: THREE.PlaneGeometry;
  private mesh: THREE.Mesh;
  constructor(private on: Dusty, seed: number) {
    for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) this.grain[j * DOTS + i] = noise(i / 2.3, j / 7 + seed * 9, 7) * 0.7 + noise(i / 9, j / 9 + seed * 5, 8) * 0.5 - 0.6;
    this.picture.magFilter = this.picture.minFilter = THREE.LinearFilter;
    this.paint = (on.mesh.material as THREE.MeshStandardMaterial).clone();
    Object.assign(this.paint, { alphaMap: this.picture, opacity: 1, transparent: true, vertexColors: true, color: new THREE.Color('#ffffff') });
    const { w, d } = on.panel;
    this.hill = new THREE.PlaneGeometry(w, d, CELLS - 1, CELLS - 1).rotateX(-Math.PI / 2);
    const colors = new Float32Array(CELLS * CELLS * 3);
    const c = new THREE.Color();
    for (let k = 0; k < CELLS * CELLS; k++) c.set('#b7693f').lerp(new THREE.Color('#dc9a68'), clamp(0.5 + noise((k % CELLS) / 5, Math.floor(k / CELLS) / 5 + seed * 3, 3) * 0.6 + (Math.random() - 0.5) * 0.25)).toArray(colors, k * 3);
    this.hill.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.mesh = new THREE.Mesh(this.hill, this.paint);
    this.mesh.receiveShadow = true;
    on.mesh.visible = false;
    on.frame.add(this.mesh);
    this.draw();
  }
  draw() {
    const { dust, w } = this.on.panel;
    const q = this.hill.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
      const k = j * CELLS + i;
      const rim = Math.min(i, j, CELLS - 1 - i, CELLS - 1 - j);
      const lump = 0.75 + noise(i / 6, j / 6, 5) * 0.35 + noise(i / 1.7, j / 1.7, 4) * 0.12;
      q.setY(k, this.on.high + dust[k] * lump * Math.min(1, 0.25 + rim * 0.22) * Math.min(0.11, w * 0.09));
    }
    q.needsUpdate = true;
    this.hill.computeVertexNormals();
    for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) {
      // The picture is upside down compared with the squares.
      const [u, v] = [((i + 0.5) / DOTS) * CELLS - 0.5, (1 - (j + 0.5) / DOTS) * CELLS - 0.5];
      const [a, b] = [clamp(Math.floor(u), 0, CELLS - 2), clamp(Math.floor(v), 0, CELLS - 2)];
      const [fu, fv] = [clamp(u - a), clamp(v - b)];
      const k = b * CELLS + a;
      const d = (dust[k] * (1 - fu) + dust[k + 1] * fu) * (1 - fv) + (dust[k + CELLS] * (1 - fu) + dust[k + CELLS + 1] * fu) * fv;
      const at = j * DOTS + i;
      const round = this.on.round ? smooth(0.5, 0.47, Math.hypot((i + 0.5) / DOTS - 0.5, (j + 0.5) / DOTS - 0.5)) : 1;
      this.dots[at * 4 + 1] = 255 * round * smooth(0.04, 0.72, d + this.grain[at] * 0.55 * Math.min(1, d * 3) * (1.1 - d * 0.6));
      this.dots[at * 4 + 3] = 255;
    }
    this.picture.needsUpdate = true;
  }
  remove() { this.mesh.removeFromParent(); this.hill.dispose(); this.paint.dispose(); this.picture.dispose(); this.on.mesh.visible = true; }
}

export interface Rubbing {
  on: Dusty[];
  goal: string;
  shoot: (shot: Shot, t: number, hand: THREE.Vector3) => void;
  /** how much has to be clean, 0 to 1 */
  enough?: number;
  /** how wide the cloth is, if it is not the usual one */
  r?: number;
  /** called while something comes off: how clean all of it is now */
  more?: (clean: number, dt: number) => void;
}

export class Wiping extends Mode<'clean'> {
  clean = 0;
  private veils: Veil[];
  private hand = new THREE.Group();
  private sleeve: THREE.Mesh;
  private crumbs: Bits;
  /** the point on the screen that the hand follows, when it is moved with keys */
  private at = { x: 0, y: 0, keys: false };
  private last: { k: number; x: number; z: number } | null = null;
  private place = V(0, 0, 0);
  private up = V(0, 1, 0);
  private seen = { x: -1, y: -1 };
  private auto = 0;
  private quiet = 0;
  private r: number;
  private hints = true;
  private rubs = 0;
  constructor(p: Play, private o: Rubbing) {
    super(p);
    this.r = o.r ?? CLOTH;
    this.veils = o.on.map((d, i) => new Veil(d, i));
    const s = this.r / CLOTH;
    const cloth = new THREE.BoxGeometry(0.44, 0.05, 0.4, 8, 1, 8);
    const q = cloth.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + Math.sin(q.getX(i) * 21) * 0.012 + Math.sin(q.getZ(i) * 17 + 1) * 0.014 + 0.03);
    cloth.computeVertexNormals();
    put(this.hand, cloth, paint('#ffe9c8', { rough: 0.95 }), {});
    for (const x of [-0.11, 0.11]) put(this.hand, new THREE.BoxGeometry(0.05, 0.062, 0.4, 1, 1, 6), paint(COLOURS.orange, { rough: 0.95 }), { x, y: 0.032 });
    // A thick glove, four fingers and a thumb.
    const glove = paint(COLOURS.cream, { rough: 0.7 });
    put(this.hand, new THREE.SphereGeometry(0.15, 18, 12), glove, { y: 0.13, z: 0.06, s: [1, 0.62, 1] });
    for (let i = 0; i < 4; i++) put(this.hand, new THREE.CapsuleGeometry(0.038, 0.11, 4, 10), glove, { x: -0.105 + i * 0.07, y: 0.11, z: -0.1 + Math.abs(i - 1.4) * 0.016, rx: 1.25 });
    put(this.hand, new THREE.CapsuleGeometry(0.04, 0.09, 4, 10), glove, { x: -0.16, y: 0.1, z: 0.05, rx: 1.3, rz: 0.9 });
    put(this.hand, new THREE.TorusGeometry(0.1, 0.035, 8, 20), paint(COLOURS.orange), { y: 0.19, z: 0.17, rx: 0.5 });
    this.sleeve = put(this.hand, new THREE.CapsuleGeometry(0.1, 0.9, 6, 16).translate(0, 0.5, 0), glove, { y: 0.17, z: 0.14 });
    this.hand.scale.setScalar(s);
    this.crumbs = new Bits(new THREE.IcosahedronGeometry(0.5, 0), paint('#c2764f', { rough: 1 }), 90, this.w.land.at);
  }
  begin() {
    this.w.scene.add(this.hand, this.crumbs.mesh);
    const first = this.o.on[0];
    this.place.copy(first.frame.localToWorld(V(0, first.high, 0)));
  }
  end() {
    this.veils.forEach(v => v.remove());
    this.w.scene.remove(this.hand, this.crumbs.mesh);
  }

  private work(k: number, x: number, z: number, dt: number) {
    const d = this.o.on[k];
    const from = this.last?.k === k ? this.last : { x, z };
    const fast = Math.hypot(x - from.x, z - from.z) / Math.max(dt, 1e-3);
    const off = rub(d.panel, from, { x, z }, this.r);
    this.last = { k, x, z };
    this.quiet -= dt;
    if (fast > 0.4 && this.quiet < 0) { squeak(clamp(fast / 6), this.clean); this.quiet = 0.1; }
    if (off < 0.4) return;
    this.veils[k].draw();
    this.rubs += dt;
    const s = Math.min(1, this.r / CLOTH);
    for (let n = Math.min(4, off * 0.09); n > Math.random(); n--) {
      const a = V(x + (Math.random() - 0.5) * this.r, d.high + 0.05, z + (Math.random() - 0.5) * this.r);
      const v = d.frame.localToWorld(a.clone());
      const way = d.frame.localToWorld(a.clone().add(V((x - from.x) * 6, 0.9, (z - from.z) * 6 + 0.2))).sub(v);
      this.crumbs.add({ x: v.x, y: v.y, z: v.z, vx: (clamp(way.x, -2, 2) + (Math.random() - 0.5)) * s, vy: (0.7 + Math.random() * 1.1) * s, vz: (clamp(way.z, -2, 2) + (Math.random() - 0.5)) * s, size: (0.03 + Math.random() * 0.06) * s ** 1.7, life: 1.6, color: ['#c2764f', '#d08a60', '#b0643f'][n & 1] });
    }
  }
  /** Where the point of the screen meets the glass: on a panel, or beside all of them on the plane of the nearest. */
  private find(x: number, y: number): { k: number; x: number; z: number; on: boolean } | null {
    const ray = this.w.ray(x, y);
    let best: { k: number; x: number; z: number; on: boolean; off: number } | null = null;
    this.o.on.forEach((d, k) => {
      const back = d.frame.matrixWorld.clone().invert();
      const from = ray.origin.clone().applyMatrix4(back);
      const way = ray.direction.clone().transformDirection(back);
      const t = (d.high - from.y) / way.y;
      if (!(t > 0)) return;
      const q = from.addScaledVector(way, t);
      const [ox, oz] = [Math.max(0, Math.abs(q.x) - d.panel.w / 2), Math.max(0, Math.abs(q.z) - d.panel.d / 2)];
      const off = Math.hypot(ox, oz);
      if (!best || off < best.off) best = { k, x: q.x, z: q.z, off, on: off < this.r * 0.8 };
    });
    return best;
  }

  move(dt: number): Noise {
    const h = this.hands;
    const { mouse } = h;
    this.o.on.forEach(d => d.frame.updateWorldMatrix(true, false));
    const keys = h.right !== 0 || h.ahead !== 0;
    if (!this.at.keys && keys && this.at.x === 0) { this.at.x = window.innerWidth / 2; this.at.y = window.innerHeight / 2; }
    if (mouse.x !== this.seen.x || mouse.y !== this.seen.y) { this.at = { x: mouse.x, y: mouse.y, keys: false }; this.seen = { x: mouse.x, y: mouse.y }; if (h.held) this.pilot = false; }
    if (keys) {
      const far = dt * Math.min(window.innerWidth, 1400) * 0.62;
      this.at = { x: clamp(this.at.x + h.right * far, 20, window.innerWidth - 20), y: clamp(this.at.y - h.ahead * far, 20, window.innerHeight - 20), keys: true };
      this.pilot = false;
    }
    let to: THREE.Vector3 | null = null;
    let k = this.last?.k ?? 0;
    if (this.pilot) {
      const next = this.o.on.findIndex(d => cleanOf(d.panel) < 0.97);
      if (next >= 0) {
        if (next !== this.last?.k) this.auto = 0;
        const d = this.o.on[next];
        this.auto = (this.auto + (dt * 2.9 * (this.r / CLOTH)) / (Math.ceil(d.panel.w / (this.r * 1.5)) * d.panel.d)) % 1;
        const q = lane(d.panel, this.auto, this.r);
        k = next;
        this.work(k, q.x, q.z, dt);
        to = d.frame.localToWorld(V(q.x, d.high, q.z));
      }
    } else if (this.at.x > 0) {
      const q = this.find(this.at.x, this.at.y);
      if (q) {
        k = q.k;
        const d = this.o.on[k];
        if (q.on && (h.held || this.at.keys || h.is('Space')) && this.answer === null) this.work(k, q.x, q.z, dt); else this.last = null;
        const lim = 0.5;
        to = d.frame.localToWorld(V(clamp(q.x, -d.panel.w / 2 - lim, d.panel.w / 2 + lim), d.high + (this.last ? 0 : 0.16 * (this.r / CLOTH)), clamp(q.z, -d.panel.d / 2 - lim, d.panel.d / 2 + lim)));
      }
    }
    if (to) this.place.lerp(to, 1 - Math.exp(-(this.pilot ? 20 : 34) * dt));
    const plane = this.o.on[k].frame;
    this.up.lerp(V(0, 1, 0).transformDirection(plane.matrixWorld), 1 - Math.exp(-12 * dt)).normalize();
    this.hand.position.copy(this.place);
    // The fingers point away from whoever looks, and the arm comes from below.
    const cam = this.w.stage.camera;
    const away = V(0, 0, -1).applyQuaternion(cam.quaternion).projectOnPlane(this.up).normalize();
    const m = new THREE.Matrix4().makeBasis(away.clone().cross(this.up), this.up, away.clone().negate());
    this.hand.quaternion.setFromRotationMatrix(m);
    const elbow = cam.position.clone().add(V(0.5, -1.5, -0.6).applyQuaternion(cam.quaternion));
    const dir = this.hand.worldToLocal(elbow).normalize();
    this.sleeve.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    this.crumbs.move(dt);

    const all = this.o.on.reduce((n, d) => n + d.panel.w * d.panel.d, 0);
    this.clean = this.o.on.reduce((n, d) => n + cleanOf(d.panel) * d.panel.w * d.panel.d, 0) / all;
    this.o.more?.(this.clean, dt);
    if (this.rubs > 1.2) this.hints = false;
    if (this.clean >= (this.o.enough ?? 0.86) && this.answer === null) { this.answer = 'clean'; sound('choose'); }
    return { wind: 0.12 };
  }
  shoot(shot: Shot) { this.o.shoot(shot, this.t, this.place); }
  goal() { return this.o.goal; }
  card(): Card {
    return { kind: 'hand', hints: this.hints ? [['drag', 'hold the mouse button and rub']] : [], bar: clamp(this.clean / (this.o.enough ?? 0.86)), pilot: this.pilot, helper: 'Let Biscuit rub', mine: 'I rub myself' };
  }
}
