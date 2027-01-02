// Ground that the player has changed: squares of ice, and squares with warm water below.
import * as THREE from 'three';
import { CELL, type Land } from '../rules/land';
import { hills, luck, smooth } from '../rules/noise';
import { middle, same, type Soil, type Spot } from '../rules/town';
import type { Dust } from './dust';
import { paint, put, type Model } from './models';

type Kind = 'ice' | 'warm';
const WIDE = CELL + 3;

// From the middle of a hot spring outwards: deep water, shallow water, and the rings that like it less and less hot.
const SPRING: [number, number, number, number][] = [[0, 22, 124, 150], [0.2, 52, 176, 190], [0.34, 150, 220, 205], [0.42, 246, 218, 130], [0.54, 240, 150, 58], [0.68, 190, 84, 40], [0.9, 128, 56, 36]];
function spring(at: number) {
  const k = Math.max(1, SPRING.findIndex(([r]) => r >= at));
  const [p, q] = at >= SPRING[SPRING.length - 1][0] ? [SPRING[SPRING.length - 1], SPRING[SPRING.length - 1]] : [SPRING[k - 1], SPRING[k]];
  const t = q === p ? 0 : smooth(p[0], q[0], at);
  return [1, 2, 3].map(c => p[c] + (q[c] - p[c]) * t);
}
/** A patch with an uneven edge, painted once for each kind. */
function picture(kind: Kind): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const n = 256;
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  const c = make();
  const x = c.getContext('2d')!;
  const d = x.createImageData(n, n);
  const e = make();
  const y = e.getContext('2d')!;
  const f = y.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [u, v] = [(i / n - 0.5) * 2, (j / n - 0.5) * 2];
    const wob = hills(u * 3 + 9, v * 3 + 4, kind === 'ice' ? 3 : 8, 4) - 0.5;
    const edge = Math.pow(Math.pow(Math.abs(u), 5) + Math.pow(Math.abs(v), 5), 0.2) + wob * 0.42;
    const a = 1 - smooth(0.74, kind === 'ice' ? 0.86 : 0.95, edge);
    const k = (j * n + i) * 4;
    const t = hills(u * 7, v * 7 + 12, 5, 3);
    let rgb: number[];
    let wet = 0;
    if (kind === 'ice') {
      // Cracks are where two hills are equally high.
      const crack = 1 - smooth(0, 0.018, Math.abs(hills(u * 4.2 + 30, v * 4.2, 21, 3) - 0.5));
      rgb = [206 + t * 46 - crack * 34, 230 + t * 24 - crack * 20, 246 + t * 9 - crack * 8];
      wet = 0.3;
    } else {
      const far = Math.hypot(u, v) * 0.86 + wob * 0.5 + (hills(u * 9, v * 9, 33, 3) - 0.5) * 0.14;
      rgb = spring(Math.max(0, far)).map(q => q * (0.88 + t * 0.24));
      wet = 1 - smooth(0.36, 0.46, far);
    }
    d.data.set([...rgb, a * 255], k);
    const r = kind === 'ice' ? 255 * 0.3 : 200 - 180 * wet;
    f.data.set([r, r, r, 255], k);
  }
  x.putImageData(d, 0, 0);
  y.putImageData(f, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, rough: new THREE.CanvasTexture(e) };
}
const skins = new Map<Kind, THREE.MeshStandardMaterial>();
function skin(kind: Kind) {
  let m = skins.get(kind);
  if (!m) {
    const { map, rough } = picture(kind);
    m = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, transparent: true, depthWrite: false, metalness: 0.02 });
    skins.set(kind, m);
  }
  return m;
}
const ground = new THREE.PlaneGeometry(WIDE, WIDE).rotateX(-Math.PI / 2);

/** A piece of it for the hand or for a box. */
export function makePatch(kind: Kind): Model {
  const g = new THREE.Group() as Model;
  const roll = luck(kind === 'ice' ? 4 : 9);
  if (kind === 'ice') {
    const ice = paint('#cfeefa', { rough: 0.15 });
    const blue = paint('#8fd0e2', { rough: 0.2 });
    for (let i = 0; i < 9; i++) {
      const s = 1.6 + roll() * 2.2;
      put(g, new THREE.OctahedronGeometry(1, 0), i % 3 ? ice : blue, { x: (roll() - 0.5) * 7, z: (roll() - 0.5) * 7, y: s * 0.55, s: [s * 0.8, s, s * 0.8], ry: roll() * 6, rz: roll() * 0.5 });
    }
  } else {
    for (const [r, high, color] of [[5.2, 0.6, '#b5502f'], [4.5, 0.75, '#f0963a'], [3.7, 0.9, '#f6da82'], [3.1, 1, '#34b0be']] as const) put(g, new THREE.CylinderGeometry(r, r + 0.3, high, 24), paint(color, { rough: color === '#34b0be' ? 0.1 : 0.8 }), { y: high / 2 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      put(g, new THREE.DodecahedronGeometry(0.8 + roll() * 0.7, 0), paint('#8a4630', { rough: 0.9 }), { x: Math.cos(a) * 5, z: Math.sin(a) * 5, y: 0.6, ry: roll() * 6 });
    }
  }
  return g;
}

export class SoilView {
  group = new THREE.Group();
  private ghosts = new Map<Kind, THREE.Mesh>();
  private patches: { s: Spot; kind: Kind; mesh: THREE.Mesh; up: number }[] = [];
  constructor(private land: Land, private dust: Dust) {}

  show(soil: Soil, slowly = false) {
    const wanted = (['ice', 'warm'] as const).flatMap(kind => soil[kind].map(s => ({ s, kind })));
    for (const p of this.patches) if (!wanted.some(w => w.kind === p.kind && same(w.s, p.s))) this.group.remove(p.mesh);
    this.patches = this.patches.filter(p => p.mesh.parent);
    for (const { s, kind } of wanted) {
      if (this.patches.some(p => p.kind === kind && same(p.s, s))) continue;
      const mesh = new THREE.Mesh(ground, skin(kind));
      const { x, z } = middle(s);
      mesh.position.set(x, this.land.at(x, z) + 0.07, z);
      mesh.rotation.y = ((Math.abs(s.i * 3 + s.j * 5) % 4) * Math.PI) / 2;
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      this.group.add(mesh);
      this.patches.push({ s, kind, mesh, up: slowly ? 0 : 1 });
      if (slowly) this.dust.puff({ at: new THREE.Vector3(x, this.land.at(x, z) + 0.6, z), n: 40, spread: 9, size: 2.4, grows: 4, life: 1.8, color: kind === 'ice' ? '#e8f8ff' : '#ffd9bd', a: 0.4, drag: 2 });
    }
  }
  /** How it would look there. */
  ghost(kind: Kind | null, s: Spot | null) {
    for (const [k, m] of this.ghosts) if (k !== kind || !s) m.visible = false;
    if (!kind || !s) return;
    let m = this.ghosts.get(kind);
    if (!m) {
      const see = skin(kind).clone();
      see.opacity = 0.72;
      m = new THREE.Mesh(ground, see);
      m.renderOrder = 2;
      this.ghosts.set(kind, m);
      this.group.add(m);
    }
    const { x, z } = middle(s);
    m.position.set(x, this.land.at(x, z) + 0.14, z);
    m.visible = true;
  }
  move(dt: number) {
    for (const p of this.patches) {
      p.up = Math.min(1, p.up + dt * 1.1);
      const k = 1 - Math.pow(1 - p.up, 3);
      p.mesh.scale.set(k, 1, k);
      // Warm ground steams.
      if (p.kind === 'warm' && Math.random() < dt * 3) {
        const a = Math.random() * 6.283;
        this.dust.puff({ at: p.mesh.position.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 0.4, Math.sin(a) * 2.6)), speed: new THREE.Vector3(0.6, 2, 0.2), spread: 0.6, size: 2.2, grows: 1.6, life: 3.6, color: '#fff6ee', a: 0.5, drag: 0.25 });
      }
    }
  }
}
