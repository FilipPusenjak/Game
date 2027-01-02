// A hall out of clear foil and fat ribs full of air. It is blown up for supper, so that everybody can take the helmet off and sit at one table.
import * as THREE from 'three';
import { mix, smooth } from '../rules/noise';
import { Heap } from './clay';
import { COLOURS } from './models';
import { ball, box, can, ring } from './shapes';

/** It reaches "from" one end "to" the other, measured from a place in the direction "turn". */
export interface Hall { x: number; z: number; turn: number; from: number; to: number; /** half of it */ wide: number; /** its far end is the round window of the Golden Nose */ nose?: boolean }

const CAP = 3.4;
const HIGH = 4.5;
/** the way in, at the left side of the front end, where it hides nobody */
const DOOR = { turn: -1.3, r: 1.05 };
const C = COLOURS;

export const inHall = (h: Hall, ahead: number, right: number) => ({
  x: h.x + Math.sin(h.turn) * ahead + Math.cos(h.turn) * right, z: h.z + Math.cos(h.turn) * ahead - Math.sin(h.turn) * right,
});
/** The door: "out" in front of it, so many metres. Less than nothing is inside. */
export function hallDoor(h: Hall, out: number) {
  const [a, r] = [Math.cos(DOOR.turn), Math.sin(DOOR.turn)];
  return { ...inHall(h, h.to - CAP + a * (CAP + out), r * (h.wide + out)), turn: h.turn + DOOR.turn };
}
/** How wide and high it is there, and how far its top leans back. */
function cut(h: Hall, a: number): { w: number; high: number; lean: number } {
  const end = (d: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - d / CAP) ** 2));
  const front = end(h.to - a);
  if (!h.nose) { const f = front * end(a - h.from); return { w: h.wide * f, high: HIGH * f ** 0.8, lean: 0 }; }
  const k = smooth(0, 4.2, a - h.from);
  return { w: mix(4.32, h.wide, k) * front, high: mix(6.75, HIGH, k) * front ** 0.8, lean: 0.36 * (1 - k) };
}
/** The skin, the frame with its lamps, and the floor. The origin is the middle of the world. */
export function makeHall(h: Hall, ground: (x: number, z: number) => number): { skin: THREE.BufferGeometry; frame: Heap } {
  const round = 18;
  /** a point of the arch at "a", from -1 on the left over 0 at the top to 1 on the right */
  const on = (a: number, t: number, more = 0) => {
    const { w, high, lean } = cut(h, a);
    const u = (t * Math.PI) / 2;
    const right = Math.sign(u) * Math.abs(Math.sin(u)) ** 0.86 * (w + more);
    const up = Math.cos(u) ** 0.78 * (high + more);
    const q = inHall(h, a - lean * up, right);
    return new THREE.Vector3(q.x, ground(q.x, q.z) + up, q.z);
  };
  // Close together where it is round, and one piece for every field between two ribs.
  const fields = Math.max(1, Math.round((h.to - h.from - (h.nose ? 1 : 2) * CAP) / 2.95));
  const [a0, a1] = [h.nose ? h.from : h.from + CAP, h.to - CAP];
  const ribs = Array.from({ length: fields + 1 }, (_, i) => mix(a0, a1, i / fields));
  const bow = [0.5, 0.78, 0.93, 0.985, 1].map(k => CAP * k);
  const cuts = [...(h.nose ? [] : bow.map(d => a0 - d).reverse()), ...ribs.flatMap((a, i) => (i < fields ? [a, mix(a, ribs[i + 1], 0.5)] : [a])), ...bow.map(d => a1 + d)];

  const pos: number[] = [];
  const index: number[] = [];
  cuts.forEach((a, k) => {
    // Between two ribs the foil bulges a little.
    const more = a > a0 && a < a1 && !ribs.includes(a) ? 0.1 : 0;
    for (let i = 0; i <= round; i++) pos.push(...on(a, (i / round) * 2 - 1, more).toArray());
    if (k) for (let i = 0; i < round; i++) { const [p, q] = [(k - 1) * (round + 1) + i, k * (round + 1) + i]; index.push(p, q, p + 1, q, q + 1, p + 1); }
  });
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setIndex(index);
  skin.computeVertexNormals();

  const frame = new Heap();
  const tube = (points: THREE.Vector3[], r: number, color: string, n = points.length * 2) => frame.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n, r, 7), color, { rough: 0.5 });
  ribs.forEach((a, k) => {
    tube(Array.from({ length: 13 }, (_, i) => on(a, (i / 12) * 2 - 1)), 0.15, k % 2 ? C.orange : C.cream, 26);
    for (const t of [-0.72, -0.46, -0.2, 0.2, 0.46, 0.72]) {
      const q = on(a, t, -0.3);
      frame.put(ball(0.1, 8), ['#ffe3ae', C.amber, '#ffe3ae'][Math.abs(Math.round(t * 4)) % 3], { x: q.x, y: q.y, z: q.z, s: [1, 1.25, 1], of: 'bulb', glow: 2.3, n: ((k * 0.31 + t) % 1 + 1) % 1, r: 0.1 });
    }
    const top = inHall(h, a, 0);
    frame.shine('#ffc98a', 2.2, { x: top.x, z: top.z, y: ground(top.x, top.z) + 3.4 });
  });
  // One along the top, and one on the ground all the way round, like a rubber boat.
  tube(cuts.filter(a => a >= a0 && a <= a1).map(a => on(a, 0)), 0.11, C.cream);
  const foot = [...cuts.map(a => on(a, -1)), ...[...cuts].reverse().slice(1).map(a => on(a, 1))];
  tube(foot.map(q => q.setY(q.y + 0.1)), 0.2, C.orange);

  // The floor lies on the sand, with a runner down the middle.
  const floor = (half: (a: number) => number, color: string, up: number, rough: number) => {
    const p: number[] = [];
    const n: number[] = [];
    const list = cuts.filter(a => !h.nose || a > h.from + 2.5);
    list.forEach((a, k) => {
      for (let i = 0; i <= 8; i++) { const q = inHall(h, a, half(a) * (i / 4 - 1)); p.push(q.x, ground(q.x, q.z) + up, q.z); }
      if (k) for (let i = 0; i < 8; i++) { const [u, v] = [(k - 1) * 9 + i, k * 9 + i]; n.push(u, v, u + 1, v, v + 1, u + 1); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0), 2));
    g.setIndex(n);
    g.computeVertexNormals();
    frame.put(g, color, { rough });
  };
  floor(a => cut(h, a).w, '#9c4f43', 0.05, 0.95);
  floor(a => Math.min(1.25, cut(h, a).w * 0.9), '#e0b184', 0.075, 0.95);

  // The way in: a short round tunnel with a lamp over it, and the pump that keeps everything up.
  const d = hallDoor(h, -0.25);
  const y = ground(d.x, d.z);
  frame.at({ x: d.x, y, z: d.z, ry: d.turn }, () => {
    frame.put(can(DOOR.r, DOOR.r, 1.5, 22, true), C.cream, { y: 1.02, z: 0.45, rx: Math.PI / 2, rough: 0.6 });
    for (const z of [-0.3, 1.2]) frame.put(ring(DOOR.r, 0.17, 24), C.orange, { y: 1.02, z, rough: 0.5 });
    frame.put(can(DOOR.r - 0.06, DOOR.r - 0.06, 0.08, 22), C.teal, { y: 1.02, z: 1.02, rx: Math.PI / 2 });
    frame.put(can(0.34, 0.34, 0.1, 16), '#ffdf9e', { y: 1.16, z: 1.05, rx: Math.PI / 2, of: 'bulb', glow: 1.6 });
    frame.put(ball(0.13, 8), '#ffe3ae', { y: 2.42, z: 1.25, of: 'bulb', glow: 2.6 });
    frame.shine('#ffc56a', 2.4, { y: 2.3, z: 1.7 });
  });
  const pump = inHall(h, mix(a0, a1, h.nose ? 0.6 : 0.2), -h.wide - 1.5);
  frame.at({ x: pump.x, y: ground(pump.x, pump.z), z: pump.z, ry: h.turn - Math.PI / 2 }, () => {
    frame.put(box(1.2, 0.8, 0.8, 0.1), C.teal, { y: 0.5 });
    frame.put(ring(0.26, 0.06, 16), C.cream, { y: 0.55, z: 0.42 });
    frame.put(can(0.16, 0.16, 1.2, 10), C.dark, { y: 0.4, z: -0.85, rx: Math.PI / 2 });
  });
  return { skin, frame };
}
