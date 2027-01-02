// The inside of the Golden Nose on the darkest evening: one lamp, one round table, everybody who lives here, and one bowl that nobody eats.
// It hangs high above the land, where nothing else is.
import * as THREE from 'three';
import { V, type World } from '../world';
import type { Darkness } from './darkness';
import { Heap } from './clay';
import { COLOURS } from './models';
import { ball, box, can, cone, dome, ring } from './shapes';

export const HIGH = 420;
const IN = 4.35;
const OUTER = 6.5;
export const LAMP = 5.1;

export class SoupRoom {
  floor = { at: () => HIGH };
  /** where nobody sits */
  empty = { x: 0, z: IN };
  private group = new THREE.Group();
  constructor(private w: World, d: Darkness) {
    const h = new Heap();
    h.put(can(12, 12, 0.3, 48), '#7a4a2e', { y: -0.15, rough: 0.85 });
    for (let i = -5; i <= 5; i++) h.put(box(0.05, 0.02, 2 * Math.sqrt(144 - (i * 2.05) ** 2) - 0.6, 0.005), '#4a2a1c', { x: i * 2.05, y: 0.005 });
    // The ribs of the ship, golden as they always were.
    for (let i = 0; i < 9; i++) h.put(ring(10.4, 0.2, 40, 0.5), '#d99a35', { ry: (i / 9) * Math.PI, y: -0.4, metal: 0.35, rough: 0.4 });
    for (const [r, y] of [[10.35, 0.5], [9.5, 4.1]]) h.put(ring(r, 0.13, 56), '#b9792a', { y, rx: Math.PI / 2, metal: 0.3, rough: 0.45 });
    // The table, the big pot on it, and the lamp above it.
    h.put(can(3.35, 3.2, 0.2, 44), '#b87440', { y: 1.0, rough: 0.6 });
    h.put(ring(3.3, 0.1, 44), '#8a5230', { y: 1.0, rx: Math.PI / 2 });
    h.put(can(0.5, 1.1, 0.95, 18), '#6b3f28', { y: 0.48 });
    h.at({ x: -0.95, z: -0.75 }, () => {
      h.put(can(0.74, 0.6, 0.62, 24), COLOURS.orange, { y: 1.41, rough: 0.35 });
      h.put(ring(0.74, 0.06, 28), COLOURS.cream, { y: 1.72, rx: Math.PI / 2 });
      h.put(can(0.68, 0.68, 0.05, 24), '#c8621f', { y: 1.67, rough: 0.25 });
      for (const x of [-1, 1]) h.put(ring(0.15, 0.04, 12), COLOURS.dark, { x: x * 0.84, y: 1.52, ry: Math.PI / 2 });
    });
    // Bread, and a pepper mill that is empty.
    h.put(ball(0.34, 14), '#c98a45', { x: 0.9, y: 1.2, z: -0.5, s: [1.5, 0.75, 1] });
    h.put(can(0.07, 0.11, 0.42, 12), COLOURS.dark, { x: 0.45, y: 1.3, z: 0.5 });
    h.put(ball(0.1, 10), COLOURS.amber, { x: 0.45, y: 1.54, z: 0.5 });
    h.put(can(0.03, 0.03, 6, 6), COLOURS.dark, { y: LAMP + 3.4 });
    h.put(cone(0.95, 0.62, 24), '#1f8a9c', { y: LAMP + 0.35, rough: 0.4 });
    h.put(ball(0.3, 16), '#fff0c8', { y: LAMP - 0.02, of: 'lamp', glow: 3.4 });
    // A bowl for everybody, and a spoon.
    this.ring(IN, 14).forEach((p, i) => {
      const k = (IN - 1.75) / IN;
      const [x, z] = [p.x * k, p.z * k];
      h.put(can(0.3, 0.17, 0.2, 18), i % 3 ? COLOURS.cream : '#9ed0cf', { x, y: 1.2, z, rough: 0.35 });
      h.put(can(0.265, 0.25, 0.03, 18), '#d9742a', { x, y: 1.285, z, rough: 0.2 });
      h.put(box(0.06, 0.025, 0.42, 0.01), COLOURS.steel, { x: x + 0.42 * Math.cos(p.a), y: 1.12, z: z - 0.42 * Math.sin(p.a), ry: p.a, metal: 0.6, rough: 0.3 });
    });
    // Stools, and one of them has a cushion and nobody on it.
    for (const p of this.ring(IN, 14)) { h.put(can(0.42, 0.36, 0.14, 16), '#9a5f38', { x: p.x, y: 0.5, z: p.z }); h.put(can(0.09, 0.13, 0.45, 8), COLOURS.dark, { x: p.x, y: 0.22, z: p.z }); }
    h.put(can(0.44, 0.42, 0.13, 18), COLOURS.teal, { x: this.empty.x, y: 0.62, z: this.empty.z, rough: 0.9 });
    h.put(ring(OUTER, 0.3, 50, 1), '#8a5230', { y: 0.55, rx: Math.PI / 2, s: [1, 1, 0.35] });
    this.group.add(h.mesh());
    const wall = new THREE.Mesh(dome(10.5, 48), new THREE.MeshStandardMaterial({ color: '#6b4024', side: THREE.BackSide, roughness: 0.75, metalness: 0.15 }));
    wall.receiveShadow = true;
    const light = new THREE.SpotLight('#ffc987', 62, 17, 1.32, 0.55, 1.25);
    light.position.set(0, LAMP - 0.35, 0);
    light.target.position.set(0, 0, 0);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.near = 0.6;
    light.shadow.radius = 4;
    light.shadow.bias = -0.002;
    const warm = new THREE.PointLight('#ff9a50', 15, 15, 1.4);
    warm.position.set(0, 2.6, 0);
    this.group.add(wall, light, light.target, warm);
    this.group.position.y = HIGH;
    d.own(this.group, () => { light.shadow.map?.dispose(); wall.material.dispose(); });
  }
  private ring(r: number, n: number) { return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return { x: Math.sin(a) * r, z: Math.cos(a) * r, a }; }); }
  /** Everybody has a place. The best ones are round the table, next to the one where nobody sits. */
  seat(all: string[]) {
    const inner = this.ring(IN, 14).slice(1);
    // Nobody in the second row sits in front of the camera.
    const outer = this.ring(OUTER, 30).filter(p => Math.abs(Math.atan2(p.x, p.z)) > 0.62);
    const order = [0, 12, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6].map(i => inner[i]);
    const back = [...outer].sort((a, b) => a.z - b.z);
    all.forEach((id, i) => {
      const s = this.w.person(id);
      const p = i < order.length ? order[i] : back[i - order.length];
      s.reset();
      if (!p) return;
      s.free = false;
      s.helmet = false;
      s.floor = this.floor;
      s.sit(p.x, p.z, p.a + Math.PI, i < order.length ? 0.57 : 0.66);
    });
  }
  remove() { this.group.removeFromParent(); }
  steam(dt: number) {
    if (Math.random() < dt * 5) this.w.dust.puff({ at: V(-0.95 + (Math.random() - 0.5) * 0.6, HIGH + 1.9, -0.75 + (Math.random() - 0.5) * 0.6), n: 1, spread: 0.2, size: 0.5, grows: 1.6, life: 2.4, a: 0.16, color: '#ffe2c0', speed: V(0.1, 0.7, 0) });
    if (Math.random() < dt * 4) this.w.dust.puff({ at: V(this.empty.x, HIGH + 1.4, IN - 1.75), n: 1, spread: 0.05, size: 0.22, grows: 1, life: 1.9, a: 0.2, color: '#fff0dc', speed: V(0.04, 0.5, 0) });
  }
}
