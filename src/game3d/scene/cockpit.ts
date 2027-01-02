// The inside of the pilot's own ship: small, round and warm, with three windows, a map of the stars and one button.
// It stands up in the air where the real cockpit is, so that one sees the real town through its windows. +z is the front.
import * as THREE from 'three';
import { luck, smooth } from '../rules/noise';
import { Heap } from './clay';
import { makeGift } from './gifts';
import { ball, box, can, ring } from './shapes';

const R = 2.75;
const WINDOWS = [-0.56, 0, 0.56];
/** How high the floor is over the ground. */
export const FLOOR = 12.2;

export class Cockpit {
  group = new THREE.Group();
  /** 0 to 1: lamps. 1 is as warm as at home */
  light = 0.72;
  /** 0 to 1: how far the dots on the map have come on their way home */
  way = 0;
  /** the small lamp on the map that says where one is */
  here = 0.5;
  /** the eyes of the computer, 0 to 1 */
  awake = 1;
  /** 0 to 1: the button is pressed */
  down = 0;
  /** everything shakes */
  shakes = 0;
  private body: THREE.Mesh;
  private knob: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private dots: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private eyes: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private gifts: THREE.Object3D[] = [];
  private list: THREE.Mesh;
  private c = new THREE.Color();

  constructor(gifts: string[], note: { from: string; text: string }) {
    const h = new Heap();
    const roll = luck(21);
    h.put(can(R + 0.1, R + 0.1, 0.16, 40), '#9a6238', { y: -0.08, of: 'wood', uv: [26, 1] });
    h.put(can(1.7, 1.75, 0.06, 30), '#a3265f', { y: 0.03, rough: 0.95 }).put(can(1.35, 1.35, 0.07, 30), '#fbf0e2', { y: 0.032, rough: 0.95 }).put(can(1.15, 1.15, 0.08, 30), '#e4572e', { y: 0.034, rough: 0.95 });
    // Boards all round, and plates with a round hole in front. Behind, where the eye is, there is no wall.
    const wall = (a: number, w: number, y: number, high: number, c = '#f4e3cb') => h.put(box(w, high, 0.14, 0.03), c, { x: Math.sin(a) * R, z: Math.cos(a) * R, y: y + high / 2, ry: a });
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI + ((i + 0.5) / 34) * Math.PI * 2;
      if (Math.abs(a) > 2.35) continue;
      if (Math.abs(a) > 0.84) wall(a, 0.54, 0, 3.35, i % 5 === 2 ? '#eed7b6' : '#f4e3cb');
      else { wall(a, 0.54, 0, 1.05); wall(a, 0.54, 2.55, 0.8); }
    }
    const plate = new THREE.Shape([[-0.8, -0.78], [0.8, -0.78], [0.8, 0.78], [-0.8, 0.78]].map(([x, y]) => new THREE.Vector2(x, y)));
    plate.holes.push(new THREE.Path().absarc(0, 0, 0.66, 0, Math.PI * 2, true));
    const hole = new THREE.ExtrudeGeometry(plate, { depth: 0.1, bevelEnabled: false, curveSegments: 20 });
    hole.computeBoundingSphere();
    for (const a of WINDOWS) h.at({ x: Math.sin(a) * R, z: Math.cos(a) * R, y: 1.8, ry: a + Math.PI }, () => {
      h.put(hole, '#f4e3cb', { z: -0.05 });
      h.put(ring(0.68, 0.09, 30), '#e4572e', { z: 0.07 });
      for (let i = 0; i < 8; i++) h.put(ball(0.035, 6), '#ffc54a', { x: Math.sin(i * 0.785 + 0.4) * 0.69, y: Math.cos(i * 0.785 + 0.4) * 0.69, z: 0.16, metal: 0.5, rough: 0.3 });
    });
    h.put(ring(R - 0.04, 0.09, 44), '#e4572e', { y: 3.35, rx: Math.PI / 2 }).put(ring(R - 0.06, 0.05, 44), '#1f8a9c', { y: 1.02, rx: Math.PI / 2 });
    // The ceiling is a cone of boards.
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; if (Math.cos(a) < -0.55) continue; h.put(box(0.76, 0.08, 1.9, 0.02), '#eed7b6', { x: Math.sin(a) * 1.9, z: Math.cos(a) * 1.9, y: 3.72, ry: a, rx: 0.42 }); }
    // The desk bends round whoever sits there.
    for (let i = 0; i < 9; i++) {
      const a = -1.12 + i * 0.28;
      h.put(box(0.66, 0.13, 0.86, 0.05), '#c98d57', { x: Math.sin(a) * 2.14, z: Math.cos(a) * 2.14, y: 0.98, ry: a, rx: 0.08, of: 'wood', uv: [3, 1] });
      h.put(box(0.6, 0.85, 0.1, 0.03), i % 2 ? '#1f8a9c' : '#2a9aac', { x: Math.sin(a) * 1.9, z: Math.cos(a) * 1.9, y: 0.48, ry: a });
    }
    // Small switches and lamps. Nobody knows what all of them are for.
    for (let i = 0; i < 30; i++) {
      const a = -1.1 + roll() * 2.2;
      const r = 1.86 + roll() * 0.12;
      const lamp = i % 3 === 0;
      h.put(ball(lamp ? 0.035 : 0.045, 6), ['#ffb52e', '#e4572e', '#7be06a', '#8fd0e2'][i % 4], { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 1.06, of: lamp ? 'bulb' : 'paint', n: roll(), glow: 1.8 });
    }
    // The map of the stars stands upright, a little to the left, where one cannot miss it.
    h.at({ x: -0.72, z: 1.98, y: 1.06, ry: Math.PI - 0.34, rx: 0 }, () => {
      h.put(box(1.22, 0.84, 0.06, 0.04), '#9a6238', { y: 0.42, of: 'wood', uv: [2, 2] });
      h.put(box(1.1, 0.72, 0.03, 0.02), '#1b2340', { y: 0.42, z: 0.04, rough: 0.9 });
      for (let i = 0; i < 46; i++) h.put(ball(0.005 + roll() * 0.008, 4), '#ffe9c4', { x: (roll() - 0.5) * 1.04, y: 0.1 + roll() * 0.64, z: 0.06, of: 'lamp', glow: 0.7 + roll() * 0.9 });
      for (const r of [0.16, 0.3]) h.put(ring(r, 0.004, 30), '#6f7fb0', { y: 0.42, z: 0.058, of: 'lamp', glow: 0.3 });
      h.put(ball(0.05, 10), '#ffc54a', { y: 0.42, z: 0.05, of: 'lamp', glow: 1.3 });
    });
    // The chair, a shelf with a mug, a hammock with a pillow, eight faces on a photograph, a string of lamps.
    h.put(can(0.1, 0.16, 0.5, 10), '#3a2b38', { y: 0.25, z: 0.1 }).put(can(0.5, 0.44, 0.14, 20), '#e4572e', { y: 0.55, z: 0.1 }).put(box(0.84, 0.5, 0.14, 0.07), '#e4572e', { y: 0.95, z: -0.36, rx: -0.12 });
    h.put(box(0.5, 0.06, 1.2, 0.02), '#c98d57', { x: -2.35, z: 0.3, y: 1.7, of: 'wood' });
    h.put(can(0.08, 0.07, 0.17, 12), '#fbf0e2', { x: -2.3, z: 0.1, y: 1.82 }).put(ball(0.16, 9), '#4f9a3f', { x: -2.32, z: 0.6, y: 1.98, of: 'leaf' }).put(can(0.12, 0.09, 0.16, 12), '#b4552f', { x: -2.32, z: 0.6, y: 1.8 });
    h.put(box(0.05, 0.62, 0.9, 0.02), '#fffaf4', { x: 2.6, z: 0.5, y: 1.9 });
    for (let i = 0; i < 8; i++) h.put(ball(0.07, 8), ['#8d5a3a', '#efc6a0', '#c98d68', '#6b4636'][i % 4], { x: 2.56, z: 0.18 + (i % 4) * 0.21, y: 2.0 - Math.floor(i / 4) * 0.2 });
    h.put(box(1.7, 0.1, 0.75, 0.05), '#1f8a9c', { x: 2.05, z: -0.9, y: 0.75, ry: 1.2, of: 'cloth', glow: 0 }).put(box(0.45, 0.14, 0.6, 0.07), '#fffaf4', { x: 2.25, z: -0.25, y: 0.88, ry: 1.2 });
    for (let i = 0; i < 15; i++) { const a = -1.5 + (i / 14) * 3; h.put(ball(0.05, 7), ['#ffc27a', '#ffb52e', '#ffd9a0'][i % 3], { x: Math.sin(a) * 2.5, z: Math.cos(a) * 2.5, y: 3.02 - Math.abs(Math.sin(i * 1.35)) * 0.16, of: 'bulb', n: i / 15, glow: 2.2 }); }
    // The lamp over the desk.
    h.put(can(0.02, 0.02, 0.9, 5), '#3a2b38', { y: 3.3, z: 1.1 }).put(can(0.07, 0.36, 0.26, 18), '#a3265f', { y: 2.84, z: 1.1 }).put(ball(0.13, 10), '#ffd9a0', { y: 2.72, z: 1.1, of: 'bulb', n: 0, glow: 3 });
    h.shine('#ffb566', 5.2, { y: 2.5, z: 1.1 });
    h.shine('#ff9a4a', 2.1, { x: -1.9, y: 2.3, z: 0.2 });
    h.shine('#ffb866', 1.6, { x: 1.9, y: 2.4, z: 0.1 });
    this.body = h.mesh();
    this.body.castShadow = false;
    this.group.add(this.body);

    const base = new Heap();
    base.put(can(0.34, 0.38, 0.1, 24), '#3a2b38', { x: 0.25, z: 1.92, y: 1.08, rx: 0.08 }).put(ring(0.33, 0.04, 24), '#ffc54a', { x: 0.25, z: 1.92, y: 1.13, rx: Math.PI / 2 + 0.08, metal: 0.4 });
    // The computer: a box with a tired face.
    base.put(box(0.66, 0.5, 0.34, 0.08), '#f4efe6', { x: 1.3, z: 1.62, y: 1.35, ry: Math.PI + 0.66 }).put(box(0.54, 0.36, 0.05, 0.04), '#173c44', { x: 1.3 - Math.sin(0.66) * 0.17, z: 1.62 - Math.cos(0.66) * 0.17, y: 1.37, ry: Math.PI + 0.66, rough: 0.2 });
    base.put(can(0.08, 0.14, 0.14, 12), '#8d8790', { x: 1.3, z: 1.62, y: 1.07 });
    base.shine('#ffb566', 4.4, { y: 2.5, z: 1.0 });
    const extra = base.mesh();
    this.group.add(extra);
    this.follows.push(extra);

    this.knob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e4572e', roughness: 0.25, emissive: '#ff5a22', emissiveIntensity: 1 }));
    this.knob.position.set(0.25, 1.12, 1.92);
    this.knob.rotation.x = 0.08;
    this.group.add(this.knob);

    const flat = () => new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), flat(), 18);
    this.dots.frustumCulled = false;
    this.eyes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), flat(), 3);
    this.eyes.frustumCulled = false;
    this.group.add(this.dots, this.eyes);

    // Everything that people have given along stands on the desk.
    gifts.slice(0, 11).forEach((kind, i) => {
      const a = i < 5 ? -1.16 + i * 0.13 : 0.62 + (i - 5) * 0.11;
      const r = 2.02 + (i % 2) * 0.24;
      const g = makeGift(kind, true);
      g.scale.setScalar(0.66);
      g.position.set(Math.sin(i < 5 ? a - 0.1 : a + 0.34) * r, 1.05, Math.cos(i < 5 ? a - 0.1 : a + 0.34) * r);
      g.rotation.y = a + Math.PI + Math.sin(i * 2.1) * 0.5;
      this.gifts.push(g);
      this.group.add(g);
    });
    this.list = makeNote(note.from, note.text);
    this.list.position.set(0.74, 1.3, 1.9);
    this.list.rotation.set(-0.12, Math.PI + 0.3, 0.05, 'YXZ');
    this.group.add(this.list);
  }
  private follows: THREE.Mesh[] = [];
  /** Where the eye has to be to read the note: x and z beside the middle, and how high over the floor. */
  note = { eye: new THREE.Vector3(0.5, 1.5, 0.95), aim: new THREE.Vector3(0.74, 1.3, 1.9) };

  move(dt: number, time: number) {
    for (const m of [this.body, ...this.follows, ...this.gifts] as THREE.Mesh[]) {
      const a = m.geometry.attributes.aState as THREE.BufferAttribute;
      const now = a.getX(0);
      a.setX(0, now + (this.light * (this.shakes > 0.02 ? 0.93 + 0.07 * Math.sin(time * 37) : 1) - now) * Math.min(1, dt * 14));
      a.needsUpdate = true;
    }
    this.knob.position.y = 1.12 - this.down * 0.13;
    this.knob.material.emissiveIntensity = (0.35 + 0.35 * Math.sin(time * 3.2)) * (1 - this.down) + this.down * this.way * 1.5 + 0.05;
    const m = new THREE.Matrix4();
    // Mars below on the left, the Earth above on the right, and a dotted way between them.
    const at = (k: number) => [-0.36 + 0.74 * k, 0.24 + 0.34 * k + Math.sin(k * Math.PI) * 0.13];
    const place = (i: number, x: number, y: number, s: number, c: string, bright: number) => {
      // The same place and turn as the map itself.
      const r = Math.PI - 0.34;
      m.makeScale(s, s, s * 0.5).setPosition(-0.72 + Math.cos(r) * x + Math.sin(r) * 0.07, 1.06 + y, 1.98 - Math.sin(r) * x + Math.cos(r) * 0.07);
      this.dots.setMatrixAt(i, m);
      this.dots.setColorAt(i, this.c.set(c).multiplyScalar(bright));
    };
    place(0, at(0)[0], at(0)[1], 0.05 + 0.012 * this.here * Math.sin(time * 4), '#ff6a2e', 0.5 + this.here * (1.1 + 0.5 * Math.sin(time * 4)));
    place(1, at(1)[0], at(1)[1], 0.045, '#5fb4ff', 0.9);
    for (let i = 0; i < 16; i++) {
      const k = (i + 1) / 17;
      const on = smooth(k - 0.03, k + 0.02, this.way);
      place(i + 2, at(k)[0], at(k)[1], 0.011 + 0.006 * on, '#ffe0a0', 0.16 + 1.6 * on);
    }
    this.dots.instanceMatrix.needsUpdate = this.dots.instanceColor!.needsUpdate = true;
    // Two eyes and a mouth. Without power there is only a thin line.
    const a = 0.66;
    const face = (i: number, x: number, y: number, w: number, high: number) => {
      m.makeRotationY(Math.PI + a).scale(new THREE.Vector3(w, high, 0.01)).setPosition(1.3 - Math.sin(a) * 0.202 - Math.cos(a) * x, 1.37 + y, 1.62 - Math.cos(a) * 0.202 + Math.sin(a) * x);
      this.eyes.setMatrixAt(i, m);
      this.eyes.setColorAt(i, this.c.set('#8ff0d8').multiplyScalar(0.05 + 1.3 * this.awake));
    };
    const shut = time % 4.1 < 0.12 ? 0.12 : 1;
    face(0, -0.1, 0.05, 0.035, Math.max(0.008, 0.11 * shut * this.awake));
    face(1, 0.1, 0.05, 0.035, Math.max(0.008, 0.11 * shut * this.awake));
    face(2, 0, -0.07, 0.17, 0.018);
    this.eyes.instanceMatrix.needsUpdate = this.eyes.instanceColor!.needsUpdate = true;
    // The presents are not screwed down.
    this.gifts.forEach((g, i) => { g.position.y = 1.05 + Math.abs(Math.sin(time * 31 + i * 1.7)) * 0.035 * this.shakes; g.rotation.z = Math.sin(time * 43 + i) * 0.05 * this.shakes; });
  }
}

/** A sheet of paper with a list. There is only one thing on it. */
function makeNote(from: string, text: string) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 480;
  const x = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    x.fillStyle = '#fff8ea';
    x.fillRect(0, 0, 384, 480);
    x.strokeStyle = '#d6c3a5';
    x.lineWidth = 2;
    for (let y = 150; y < 470; y += 52) { x.beginPath(); x.moveTo(26, y); x.lineTo(358, y); x.stroke(); }
    x.fillStyle = '#3a2230';
    x.font = "600 42px Fredoka, 'Nunito Sans', sans-serif";
    x.fillText(from, 30, 84);
    x.fillStyle = '#cf4520';
    x.font = "600 50px Fredoka, 'Nunito Sans', sans-serif";
    x.fillText(text, 30, 190);
    t.needsUpdate = true;
  };
  draw();
  void document.fonts?.load('600 60px Fredoka').then(draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.34, roughness: 0.9, side: THREE.DoubleSide }));
  return m;
}
