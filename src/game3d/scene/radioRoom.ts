// The small room under the mast: a desk with a big old radio, a microphone, one key, a violet telephone, and a wide window.
// Through the window one sees the landing ring, and nobody is going to land on it. +z is the window.
import * as THREE from 'three';
import { luck } from '../rules/noise';
import { Heap } from './clay';
import { ball, box, can, cone, pill, ring } from './shapes';

const R = 5.1;
const HIGH = 5;
/** The window, from here to there. */
const SILL = 1.35;
const TOP = 4.15;

export class RadioRoom {
  group = new THREE.Group();
  /** 0 to 1: the lamps along the walls */
  light = 1;
  /** 0 to 1: the lamp over the desk */
  desk = 1;
  /** 0 to 1: how far the key is pressed */
  down = 0;
  /** 0 to 1: where the needle stands */
  needle = 0;
  /** the red lamp: somebody is heard on Earth */
  red = 0;
  /** the violet telephone rings */
  rings = false;
  /** 0 to 1: somebody has picked it up */
  off = 0;
  /** the wall with the door. It is only there when one looks back from the window */
  rear: THREE.Mesh;
  private shell: THREE.Mesh;
  private table: THREE.Mesh;
  private key: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private hand: THREE.Mesh;
  private phone: THREE.Mesh;
  private horn: THREE.Mesh;
  private lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private bulb = new THREE.PointLight('#ffb870', 0, 15, 1.5);
  /** what the red lamp throws on the faces when all others are out */
  private ember = new THREE.PointLight('#ff4a1c', 0, 9, 1.2);

  constructor() {
    const h = new Heap();
    const roll = luck(8);
    h.put(can(R + 0.2, R + 0.2, 0.2, 40), '#9a6238', { y: -0.1, of: 'wood', uv: [34, 1] });
    h.put(can(2.5, 2.55, 0.05, 32), '#1f8a9c', { y: 0.02, z: -0.4, rough: 0.95 }).put(can(2.1, 2.1, 0.06, 32), '#fbf0e2', { y: 0.022, z: -0.4, rough: 0.95 }).put(can(1.85, 1.85, 0.07, 32), '#e4572e', { y: 0.024, z: -0.4, rough: 0.95 });
    // Boards all round. In front there is the window, and behind, where the eye is, nothing.
    const board = (a: number, y: number, high: number, c: string) => h.put(box(0.82, high, 0.16, 0.03), c, { x: Math.sin(a) * R, z: Math.cos(a) * R, y: y + high / 2, ry: a });
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI + ((i + 0.5) / 40) * Math.PI * 2;
      if (Math.abs(a) > 2.5) continue;
      const c = i % 4 === 1 ? '#e9cfa6' : '#f4e3cb';
      if (Math.abs(a) > 0.66) { board(a, 0, 1.25, i % 3 ? '#1f8a9c' : '#2a9aac'); board(a, 1.25, HIGH - 1.25, c); }
      else { board(a, 0, 1.25, i % 3 ? '#1f8a9c' : '#2a9aac'); board(a, TOP, HIGH - TOP, c); }
    }
    h.put(ring(R - 0.06, 0.06, 44), '#e4572e', { y: 1.27, rx: Math.PI / 2 }).put(ring(R - 0.05, 0.1, 44), '#e4572e', { y: HIGH, rx: Math.PI / 2 });
    // The frame of the window, with two thin bars.
    for (let i = 0; i < 9; i++) { const a = -0.66 + (i / 8) * 1.32; for (const y of [SILL + 0.05, TOP - 0.03]) h.put(box(0.9, 0.2, 0.3, 0.06), '#e4572e', { x: Math.sin(a) * (R - 0.02), z: Math.cos(a) * (R - 0.02), y, ry: a }); }
    for (const a of [-0.7, -0.23, 0.23, 0.7]) h.put(box(Math.abs(a) > 0.5 ? 0.26 : 0.1, TOP - SILL, 0.2, 0.04), '#e4572e', { x: Math.sin(a) * R, z: Math.cos(a) * R, y: (TOP + SILL) / 2, ry: a });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; if (Math.cos(a) < -0.96) continue; h.put(box(1.36, 0.1, 3.6, 0.02), '#e9cfa6', { x: Math.sin(a) * 3.5, z: Math.cos(a) * 3.5, y: HIGH + 0.55, ry: a, rx: 0.32 }); }
    // Shelves with everything that once was a radio, and a map of Mars with pins in it.
    for (const s of [-1, 1]) for (const y of [2, 2.9]) {
      const a = s * 1.35;
      h.at({ x: Math.sin(a) * (R - 0.4), z: Math.cos(a) * (R - 0.4), y, ry: a + Math.PI }, () => {
        h.put(box(3, 0.08, 0.6, 0.02), '#c98d57', { of: 'wood', uv: [4, 1] });
        for (let i = 0; i < 6; i++) {
          const x = -1.2 + i * 0.48;
          const c = ['#ffb52e', '#e4572e', '#8fd0e2', '#4f9a3f', '#fbf0e2', '#8d5a3a'][Math.floor(roll() * 6)];
          const what = Math.floor(roll() * 4);
          if (what === 0) h.put(box(0.38, 0.34, 0.3, 0.05), c, { x, y: 0.21 }).put(can(0.09, 0.09, 0.04, 10), '#3a2b38', { x: x - 0.06, y: 0.21, z: 0.16, rx: Math.PI / 2 }).put(can(0.01, 0.01, 0.4, 4), '#3a2b38', { x: x + 0.14, y: 0.5, rz: 0.3 });
          else if (what === 1) { for (let k = 0; k < 3; k++) h.put(box(0.09, 0.3 + k * 0.05, 0.28, 0.01), ['#a3265f', '#1f8a9c', '#ffb52e'][k], { x: x - 0.1 + k * 0.1, y: 0.2 }); }
          else if (what === 2) h.put(can(0.1, 0.1, 0.24, 12), c, { x, y: 0.16 }).put(ball(0.15, 8), '#4f9a3f', { x, y: 0.38, of: 'leaf' });
          else h.put(ring(0.15, 0.05, 14), '#3a2b38', { x, y: 0.1, rx: Math.PI / 2 }).put(ring(0.15, 0.05, 14), c, { x, y: 0.19, rx: Math.PI / 2 });
        }
      });
    }
    h.at({ x: Math.sin(-0.92) * (R - 0.14), z: Math.cos(-0.92) * (R - 0.14), y: 2.5, ry: -0.92 + Math.PI }, () => {
      h.put(box(1.5, 1.2, 0.05, 0.02), '#fbf0e2').put(can(0.48, 0.48, 0.02, 24), '#d9764a', { z: 0.04, rx: Math.PI / 2 });
      for (let i = 0; i < 9; i++) h.put(ball(0.03, 6), i % 3 ? '#1f8a9c' : '#ffb52e', { x: (roll() - 0.5) * 0.7, y: (roll() - 0.5) * 0.7, z: 0.07 });
    });
    // A coat hook on the other side. There is nothing on it yet.
    h.at({ x: Math.sin(0.92) * (R - 0.14), z: Math.cos(0.92) * (R - 0.14), y: 2.75, ry: 0.92 + Math.PI }, () => { h.put(box(1.2, 0.18, 0.08, 0.03), '#c98d57', { of: 'wood' }); for (const x of [-0.4, 0, 0.4]) h.put(pill(0.035, 0.16, 6), '#ffc54a', { x, y: 0.02, z: 0.12, rx: 1.1, metal: 0.5 }); });
    for (let i = 0; i < 17; i++) { const a = -1.9 + (i / 16) * 3.8; h.put(ball(0.07, 7), ['#ffc27a', '#ffb52e', '#ffd9a0'][i % 3], { x: Math.sin(a) * (R - 0.4), z: Math.cos(a) * (R - 0.4), y: HIGH - 0.35 - Math.abs(Math.sin(i * 1.35)) * 0.22, of: 'bulb', n: i / 17, glow: 2.2 }); }
    h.shine('#ffb061', 7, { x: -3, y: 3.6, z: 0.4 });
    h.shine('#ffb061', 7, { x: 3, y: 3.6, z: 0.4 });
    this.shell = h.mesh();
    const b = new Heap();
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI + ((i + 0.5) / 40) * Math.PI * 2;
      if (Math.abs(a) <= 2.5) continue;
      for (const [y, tall, c] of [[0, 1.25, i % 3 ? '#1f8a9c' : '#2a9aac'], [1.25, HIGH - 1.25, i % 4 === 1 ? '#e9cfa6' : '#f4e3cb']] as const) b.put(box(0.82, tall, 0.16, 0.03), c, { x: Math.sin(a) * R, z: Math.cos(a) * R, y: y + tall / 2, ry: a });
    }
    b.at({ x: 0.5, z: -R + 0.24 }, () => { b.put(box(1.9, 3.3, 0.14, 0.1), '#b87f4c', { y: 1.65, of: 'wood', uv: [2, 3] }).put(can(0.36, 0.36, 0.08, 20), '#ffd58a', { y: 2.35, z: 0.08, rx: Math.PI / 2, of: 'lamp', glow: 0.7 }).put(ring(0.38, 0.07, 20), '#e4572e', { y: 2.35, z: 0.12 }).put(ball(0.09, 8), '#ffc54a', { x: 0.68, y: 1.5, z: 0.14, metal: 0.5 }); });
    b.shine('#ffb061', 6, { y: 3.6, z: -2 });
    this.rear = b.mesh();
    this.rear.visible = false;

    // ---------- the desk ----------

    const d = new Heap();
    d.put(box(5.6, 0.16, 1.5, 0.06), '#c98d57', { y: 1.06, z: 3.15, of: 'wood', uv: [5, 2] });
    for (const x of [-2.5, 2.5]) d.put(box(0.5, 1, 1.2, 0.06), '#b87f4c', { x, y: 0.5, z: 3.15, of: 'wood' });
    // The radio: a big cabinet with a round cloth, a dial and more buttons than it needs.
    d.at({ x: 1.35, y: 1.14, z: 3.4, ry: -0.2 }, () => {
      d.put(box(2, 1.15, 0.7, 0.14), '#8a4f35', { y: 0.58, of: 'wood', uv: [2, 2] }).put(box(1.84, 0.98, 0.06, 0.08), '#f4e3cb', { y: 0.58, z: -0.36 });
      d.put(can(0.36, 0.36, 0.05, 22), '#c9974f', { x: 0.5, y: 0.64, z: -0.4, rx: Math.PI / 2, of: 'cloth', glow: 0 }).put(ring(0.37, 0.04, 22), '#e4572e', { x: 0.5, y: 0.64, z: -0.42 });
      d.put(box(0.86, 0.46, 0.05, 0.03), '#ffdf9a', { x: -0.38, y: 0.74, z: -0.38, of: 'lamp', glow: 0.85 }).put(ring(0.17, 0.008, 18, 0.5), '#3a2b38', { x: -0.38, y: 0.62, z: -0.42, s: [1.9, 1.9, 1] });
      for (let i = 0; i < 5; i++) d.put(can(0.07, 0.08, 0.1, 10), i % 2 ? '#e4572e' : '#3a2b38', { x: -0.72 + i * 0.2, y: 0.28, z: -0.42, rx: Math.PI / 2 });
    });
    // The microphone, and the plate under the key.
    d.put(can(0.26, 0.32, 0.1, 18), '#3a2b38', { x: -0.05, y: 1.18, z: 2.95 }).put(can(0.035, 0.035, 0.62, 8), '#ffc54a', { x: -0.05, y: 1.5, z: 2.95, metal: 0.6, rough: 0.3 });
    d.put(pill(0.17, 0.2, 14), '#c9c4cb', { x: -0.05, y: 1.95, z: 2.9, metal: 0.5, rough: 0.35 }).put(ring(0.175, 0.03, 18), '#ffc54a', { x: -0.05, y: 1.94, z: 2.9, rx: Math.PI / 2, metal: 0.5 });
    for (let i = 0; i < 4; i++) d.put(ring(0.172, 0.012, 16), '#6f6a74', { x: -0.05, y: 1.84 + i * 0.07, z: 2.9, rx: Math.PI / 2 });
    d.put(box(0.95, 0.07, 0.62, 0.03), '#3a2b38', { x: -0.05, y: 1.18, z: 2.5 });
    // A cup, a pencil and the card with the three words.
    d.put(can(0.1, 0.09, 0.2, 12), '#fbf0e2', { x: -0.95, y: 1.24, z: 2.62 }).put(can(0.02, 0.02, 0.36, 6), '#ffb52e', { x: 0.68, y: 1.16, z: 2.62, rx: Math.PI / 2, rz: 0.6 });
    d.put(box(0.52, 0.02, 0.36, 0.005), '#fffaf0', { x: -0.62, y: 1.16, z: 2.94, ry: 0.2 });
    d.at({ y: 4.15, z: 2.1 }, () => { d.put(can(0.02, 0.02, 1, 5), '#3a2b38', { y: 0.5 }).put(can(0.08, 0.46, 0.34, 20), '#a3265f', {}).put(ball(0.17, 10), '#ffd9a0', { y: -0.15, of: 'bulb', n: 0, glow: 3 }); });
    d.shine('#ffb566', 6, { y: 3.4, z: 2.3 });
    this.table = d.mesh();

    // The key has a small light of its own, so that one finds it in the dark.
    this.key = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.16, 26), new THREE.MeshStandardMaterial({ color: '#e4572e', emissive: '#ff3a12', emissiveIntensity: 0.2, roughness: 0.3 }));
    this.key.castShadow = true;
    const n = new Heap();
    n.put(cone(0.02, 0.36, 5), '#cf4520', { y: 0.17 });
    this.hand = n.mesh();
    const f = new Heap();
    f.put(box(0.66, 0.28, 0.5, 0.1), '#7b3fc4', { y: 0.14 }).put(can(0.17, 0.2, 0.08, 18), '#ffc54a', { y: 0.3, z: -0.06, rx: -0.3, metal: 0.5, rough: 0.3 }).put(can(0.07, 0.07, 0.1, 10), '#7b3fc4', { y: 0.33, z: -0.07, rx: -0.3 });
    for (const s of [-0.2, 0.2]) f.put(pill(0.045, 0.1, 7), '#ffc54a', { x: s, y: 0.34, z: 0.12, metal: 0.5 });
    f.shine('#ffb566', 2.6, { y: 1.8, z: -0.5 });
    this.phone = f.mesh();
    const o = new Heap();
    o.put(pill(0.065, 0.56, 9), '#8f52d8', { rz: Math.PI / 2 }).put(can(0.13, 0.1, 0.14, 12), '#8f52d8', { x: -0.32, y: -0.07 }).put(can(0.13, 0.1, 0.14, 12), '#8f52d8', { x: 0.32, y: -0.07 });
    o.shine('#ffb566', 2.6, { y: 1.6, z: -0.5 });
    this.horn = o.mesh();
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), new THREE.MeshStandardMaterial({ color: '#8c2413', emissive: '#ff3a18', emissiveIntensity: 0, roughness: 0.3 }));
    this.lamp.position.set(0.42, 1.28, 2.95);
    this.bulb.position.set(0, 3.1, 1.5);
    this.ember.position.set(0.1, 1.9, 1.9);
    this.group.add(this.rear, this.shell, this.table, this.key, this.hand, this.phone, this.horn, this.lamp, this.bulb, this.ember);
  }
  static KEY = new THREE.Vector3(-0.05, 1.28, 2.5);
  static PHONE = new THREE.Vector3(-1.6, 1.14, 2.95);

  move(dt: number, time: number) {
    const go = (m: THREE.Mesh, to: number) => {
      const a = m.geometry.attributes.aState as THREE.BufferAttribute;
      const now = a.getX(0);
      a.setX(0, now + (to - now) * Math.min(1, dt * 7));
      a.needsUpdate = true;
    };
    go(this.shell, this.light);
    go(this.rear, this.light);
    for (const m of [this.table, this.hand, this.phone, this.horn]) go(m, this.desk);
    this.bulb.intensity = 20 * this.light + 8 * this.desk;
    this.key.position.copy(RadioRoom.KEY).y -= this.down * 0.1;
    this.key.material.emissiveIntensity += (0.18 + this.down * 1.5 - this.key.material.emissiveIntensity) * Math.min(1, dt * 12);
    this.ember.intensity += (this.red * (1 - this.light) * 8 - this.ember.intensity) * Math.min(1, dt * 8);
    this.lamp.material.emissiveIntensity += (this.red * (1.9 + 0.5 * Math.sin(time * 9)) - this.lamp.material.emissiveIntensity) * Math.min(1, dt * 12);
    // The needle trembles a little as long as anybody is there.
    const at = new THREE.Vector3(-0.38, 0.6, -0.44).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.2).add(new THREE.Vector3(1.35, 1.14, 3.4));
    this.hand.position.copy(at);
    this.hand.rotation.set(0, -0.2, 0.95 - this.needle * 1.8 + Math.sin(time * 13) * 0.03 * (0.3 + this.needle));
    const shake = this.rings && time % 1.6 < 0.9 ? Math.sin(time * 70) * 0.05 : 0;
    this.phone.position.copy(RadioRoom.PHONE);
    this.phone.rotation.set(0, Math.PI + 0.35, shake);
    const up = this.off;
    // Somebody has laid it beside the telephone, so that everybody can hear.
    this.horn.position.copy(RadioRoom.PHONE).add(new THREE.Vector3(up * 0.72, 0.46 + Math.abs(shake) * 1.5 + Math.sin(up * Math.PI) * 0.5 - up * 0.3, up * -0.16));
    this.horn.rotation.set(up * Math.PI, Math.PI + 0.35 + up * 0.5, shake * 2);
  }
}
