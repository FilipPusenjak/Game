// What people put into the pilot's arms on the evening when the window home is open. The pile grows, and it wobbles.
import * as THREE from 'three';
import { clamp, smooth } from '../rules/noise';
import type { World } from '../world';
import { Heap } from './clay';
import { makeDrone } from './models';
import type { Props } from './props';
import { ball, box, can, cone, pill, pot, ring } from './shapes';

const KINDS: Record<string, (h: Heap) => void> = {
  /** a jar of brown soup with a cloth on top */
  soup: h => { h.put(can(0.2, 0.22, 0.34, 16), '#8a4a25', { y: 0.18, rough: 0.2 }).put(can(0.205, 0.205, 0.05, 16), '#e9b56f', { y: 0.33 }).put(pot('cloth', [[0.3, 0], [0.24, 0.05], [0.22, 0.07], [0, 0.09]]), '#e4572e', { y: 0.35 }).put(ring(0.215, 0.025, 14), '#fbf0e2', { y: 0.38, rx: Math.PI / 2 }); },
  /** a small box with a screw on a cushion */
  screw: h => { h.put(box(0.44, 0.14, 0.36, 0.04), '#1f8a9c', { y: 0.07 }).put(box(0.36, 0.06, 0.28, 0.03), '#fbf0e2', { y: 0.15 }).put(can(0.045, 0.02, 0.26, 8), '#ffc54a', { y: 0.22, rz: 1.2, metal: 0.6, rough: 0.3 }).put(can(0.09, 0.09, 0.04, 6), '#ffc54a', { y: 0.27, x: -0.13, rz: 1.2, metal: 0.6, rough: 0.3 }); },
  /** the stalk of a tomato on a plate */
  plate: h => { h.put(pot('plate', [[0.3, 0.06], [0.2, 0.01], [0, 0.01]]), '#fbf0e2', { y: 0.02, rough: 0.3 }).put(ball(0.05, 7), '#4f9a3f', { y: 0.07 }); for (let i = 0; i < 5; i++) h.put(cone(0.03, 0.16, 5), '#4f9a3f', { y: 0.08, x: Math.sin(i * 1.26) * 0.08, z: Math.cos(i * 1.26) * 0.08, rz: -Math.sin(i * 1.26) * 1.4, rx: Math.cos(i * 1.26) * 1.4 }); },
  /** a bottle of vitamins as large as an arm */
  pills: h => { h.put(can(0.19, 0.19, 0.38, 14), '#ffffff', { y: 0.2 }).put(can(0.13, 0.13, 0.12, 12), '#e4572e', { y: 0.44 }).put(box(0.24, 0.07, 0.04, 0.01), '#e4572e', { y: 0.22, z: 0.18 }).put(box(0.07, 0.24, 0.04, 0.01), '#e4572e', { y: 0.22, z: 0.18 }); },
  /** theories, rolled up */
  paper: h => { for (const [x, y, c] of [[-0.09, 0.09, '#fbf0e2'], [0.1, 0.09, '#fff3dc'], [0, 0.24, '#fbf0e2']] as const) h.put(can(0.09, 0.09, 0.62, 12), c, { x, y, rx: Math.PI / 2 }); h.put(ring(0.19, 0.03, 14), '#46506e', { y: 0.15, s: [1, 0.9, 1] }); },
  /** a small radio with a long wire */
  radio: h => { h.put(box(0.46, 0.3, 0.2, 0.06), '#ffb52e', { y: 0.16 }).put(can(0.09, 0.09, 0.03, 12), '#3a2b38', { x: -0.1, y: 0.16, z: 0.11, rx: Math.PI / 2 }).put(ball(0.035, 6), '#7be06a', { x: 0.13, y: 0.22, z: 0.1, of: 'steady', glow: 2 }).put(can(0.012, 0.012, 0.5, 4), '#3a2b38', { x: 0.17, y: 0.5, rz: -0.25 }); },
  /** a bell for one hand */
  bell: h => { h.put(pot('bell', [[0.22, 0], [0.18, 0.06], [0.13, 0.2], [0.08, 0.28], [0, 0.3]]), '#8d8790', { y: 0.02, metal: 0.5, rough: 0.35 }).put(can(0.035, 0.045, 0.24, 8), '#9a6238', { y: 0.42 }).put(ball(0.05, 7), '#3a2b38', { y: 0.03 }); },
  /** a knitted blanket */
  blanket: h => { for (const [i, c] of ['#a3265f', '#ffb52e', '#1f8a9c', '#fbf0e2'].entries()) h.put(box(0.66, 0.09, 0.46, 0.045), c, { y: 0.05 + i * 0.085, of: 'cloth', glow: 0, rough: 0.95 }); },
  /** the cap of somebody who drove a bus */
  cap: h => { h.put(pot('cap', [[0.23, 0], [0.24, 0.12], [0.3, 0.2], [0.2, 0.26], [0, 0.28]]), '#46506e', { y: 0.02 }).put(box(0.34, 0.03, 0.2, 0.015), '#2a1b26', { y: 0.03, z: 0.26, rx: 0.2, rough: 0.2 }).put(ball(0.05, 7), '#ffc54a', { y: 0.14, z: 0.24, metal: 0.5 }); },
  /** a small dustpan, very clean */
  pan: h => { h.put(box(0.44, 0.05, 0.36, 0.02), '#7b3fc4', { y: 0.04 }).put(box(0.44, 0.14, 0.04, 0.02), '#7b3fc4', { y: 0.1, z: -0.16 }).put(can(0.03, 0.03, 0.3, 7), '#ffc54a', { y: 0.12, z: -0.3, rx: Math.PI / 2 - 0.2 }); },
  /** a stone with a number */
  stone: h => { h.put(ball(0.2, 9), '#b4552f', { y: 0.14, s: [1.2, 0.75, 1], rough: 0.95 }).put(box(0.16, 0.1, 0.02, 0.005), '#fbf0e2', { y: 0.15, z: 0.19, rx: -0.2 }); },
  /** beans, for the way */
  beans: h => { h.put(can(0.17, 0.17, 0.4, 14), '#e4572e', { y: 0.2 }).put(can(0.172, 0.172, 0.18, 14), '#fbf0e2', { y: 0.2 }).put(can(0.175, 0.175, 0.03, 14), '#a9a5a8', { y: 0.4, metal: 0.4 }); for (let i = 0; i < 3; i++) h.put(pill(0.03, 0.05, 6), '#4f9a3f', { x: -0.06 + i * 0.06, y: 0.2, z: 0.17, rz: 0.4 }); },
};
/** warm: the light of a lamp above it is painted on, for a room where there is no real lamp. */
export function makeGift(kind: string, warm = false): THREE.Mesh {
  const h = new Heap();
  (KINDS[kind] ?? KINDS.stone)(h);
  if (warm) h.shine('#ffb566', 2.6, { y: 1.5, z: 0.7 });
  return h.mesh();
}

const HIGH: Record<string, number> = { soup: 0.4, screw: 0.3, plate: 0.13, pills: 0.47, paper: 0.32, radio: 0.31, bell: 0.46, blanket: 0.35, cap: 0.27, pan: 0.16, beans: 0.41 };
interface Carried { mesh: THREE.Object3D; from: THREE.Vector3; t: number; x: number; y: number; z: number; turn: number }
/** In both arms, and later in a net under a small drone. */
export class Pile {
  all: Carried[] = [];
  private high = 0;
  private sway = { x: 0, z: 0, vx: 0, vz: 0 };
  private was = { vx: 0, vz: 0 };
  private drone: THREE.Group | null = null;
  private net: THREE.Mesh | null = null;
  constructor(private w: World, private props: Props) { props.also((dt, time) => this.move(dt, time)); }
  take(kind: string, from: THREE.Vector3) {
    const mesh = this.props.add(makeGift(kind));
    const n = this.all.length;
    // One on top of the other, as somebody does who cannot say no.
    this.all.push({ mesh, from, t: 0, x: Math.sin(n * 2.4) * 0.07, y: this.high, z: Math.cos(n * 1.9) * 0.05, turn: Math.sin(n * 3.1) * 0.7 });
    this.high += HIGH[kind] ?? 0.28;
    this.w.pilot.carries = true;
  }
  /** A drone takes everything up. */
  lift() {
    this.w.pilot.carries = false;
    const d = this.props.add(makeDrone());
    d.scale.setScalar(0.62);
    d.position.set(this.w.me.x, this.w.me.y + 9, this.w.me.z);
    this.drone = d;
    const h = new Heap();
    h.put(pot('net', [[0.75, 0.5], [0.72, 0.2], [0.5, 0.02], [0, 0]].reverse() as [number, number][], 16), '#c98d57', { of: 'wood', uv: [26, 3] });
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.78; h.put(can(0.02, 0.02, 1.9, 4), '#6b4636', { x: Math.sin(a) * 0.4, z: Math.cos(a) * 0.4, y: 1.35, rz: Math.sin(a) * 0.4, rx: -Math.cos(a) * 0.4 }); }
    this.net = this.props.add(h.mesh());
  }
  private move(dt: number, time: number) {
    const { w, sway: s } = this;
    const me = w.me;
    // Whoever starts or stops too quickly has it in their face.
    const [ax, az] = [(me.vx - this.was.vx) / Math.max(dt, 0.004), (me.vz - this.was.vz) / Math.max(dt, 0.004)];
    this.was = { vx: me.vx, vz: me.vz };
    s.vx += (-s.x * 70 - s.vx * 5 - clamp(ax, -40, 40) * 0.5) * dt;
    s.vz += (-s.z * 70 - s.vz * 5 - clamp(az, -40, 40) * 0.5) * dt;
    s.x = clamp(s.x + s.vx * dt, -0.4, 0.4);
    s.z = clamp(s.z + s.vz * dt, -0.4, 0.4);
    const [sin, cos] = [Math.sin(me.turn), Math.cos(me.turn)];
    const base = new THREE.Vector3(me.x + sin * 0.74, me.y + 1.02 + Math.sin(time * 2) * 0.012, me.z + cos * 0.78);
    let turn = me.turn;
    if (this.drone && this.net) {
      const d = this.drone.position;
      // Beside the climber, always a little above.
      const to = new THREE.Vector3(me.x + cos * 2.6 - sin * 0.9, me.y + 4 + Math.sin(time * 1.3) * 0.15, me.z - sin * 2.6 - cos * 0.9);
      d.lerp(to, Math.min(1, dt * 1.8));
      this.drone.userData.move?.(time, dt);
      this.net.position.set(d.x + Math.sin(time * 1.1) * 0.08, d.y - 2.6, d.z);
      base.copy(this.net.position).add(new THREE.Vector3(0, 0.1, 0));
      turn = 0;
    }
    for (const g of this.all) {
      g.t = Math.min(1, g.t + dt / 0.62);
      const k = smooth(0, 1, g.t);
      const high = g.y * g.y * 0.42 + g.y * 0.2;
      const [s2, c2] = [Math.sin(turn), Math.cos(turn)];
      const small = this.drone ? 0.55 : 1;
      const [gx, gz] = this.drone ? [Math.sin(g.turn * 9) * 0.55, Math.cos(g.turn * 9) * 0.55] : [g.x, g.z];
      const to = new THREE.Vector3(base.x + (c2 * gx + s2 * gz) * small + s.x * high, base.y + g.y * (this.drone ? 0.24 : 1), base.z + (-s2 * gx + c2 * gz) * small + s.z * high);
      g.mesh.position.lerpVectors(g.from, to, k);
      g.mesh.position.y += Math.sin(Math.PI * g.t) * 1.1;
      g.mesh.rotation.set(s.z * g.y * 0.7 + (1 - k) * 6, turn + g.turn, -s.x * g.y * 0.7);
    }
  }
}

/** A ladder that somebody has screwed to the ship, and the round door at its end. */
export function makeLadder(steps: number, each: number, first: number): THREE.Mesh {
  const h = new Heap();
  const top = first + steps * each + 0.9;
  for (const s of [-0.42, 0.42]) h.put(can(0.07, 0.07, top, 8), '#ffb52e', { x: s, y: top / 2, metal: 0.2 });
  for (let i = 0; i < steps; i++) h.put(can(0.055, 0.055, 0.84, 7), '#e4572e', { y: first + (i + 1) * each - 0.12, rz: Math.PI / 2 });
  for (const y of [top * 0.45, top * 0.9]) for (const s of [-0.42, 0.42]) h.put(box(0.1, 0.1, 0.75, 0.03), '#3a2b38', { x: s, y, z: -0.34 });
  h.put(box(1.5, 0.12, 0.7, 0.04), '#c98d57', { y: top - 0.86, z: -0.12, of: 'wood', uv: [3, 1] });
  // The door stands open, and it is warm in there.
  h.at({ y: top + 0.1, z: -0.5 }, () => {
    h.put(can(0.95, 0.95, 0.2, 24), '#ffb866', { rx: Math.PI / 2, of: 'steady', glow: 1.15 });
    h.put(ring(0.98, 0.14, 24), '#1f8a9c', { z: 0.08 });
    h.at({ x: 1.0, z: 0.1, ry: 1.9 }, () => h.put(can(0.92, 0.92, 0.14, 24), '#1f8a9c', { x: 0.95, rx: Math.PI / 2 }).put(ring(0.3, 0.05, 14), '#fbf0e2', { x: 0.95, z: 0.1 }));
    h.shine('#ffb866', 4, { z: 0.8 });
  });
  const m = h.mesh();
  m.userData.door = top + 0.1;
  return m;
}
