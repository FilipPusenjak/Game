// What one sees when E is pressed: a hand that reaches for the thing, somebody who climbs into the rover, or out of it.
// The rules know only the moment in which something has happened. This puts the movement in front of that moment, and behind it.
import * as THREE from 'three';
import { clamp, mix, smooth } from './noise';
import type { Foot, Go } from './rules/foot';
import type { Pose } from './suit';
import { stuff } from './things';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Kind = 'climbs' | 'leaves' | 'reaches' | 'lifts';
/** For everything that E does: how it looks, when it has happened, and when the hands are free again. In seconds. */
export const ACTS: Record<string, { kind: Kind; hit: number; long: number }> = {
  in: { kind: 'climbs', hit: 1.05, long: 1.1 }, call: { kind: 'climbs', hit: 1.05, long: 1.1 }, out: { kind: 'leaves', hit: 0.01, long: 0.85 },
  rope: { kind: 'reaches', hit: 0.38, long: 0.7 }, hook: { kind: 'reaches', hit: 0.5, long: 0.95 }, cable: { kind: 'reaches', hit: 0.38, long: 0.7 }, plug: { kind: 'reaches', hit: 0.5, long: 0.55 },
  park: { kind: 'lifts', hit: 0.55, long: 1.1 }, stow: { kind: 'reaches', hit: 0.42, long: 0.8 }, lift: { kind: 'lifts', hit: 0.6, long: 1.1 }, seat: { kind: 'reaches', hit: 0.55, long: 0.9 },
};
/** The side of the rover on which somebody stands, and a place beside it: to the side, up, and forward. */
export const sideOf = (car: { x: number; z: number; turn: number }, f: { x: number; z: number }) => ((f.x - car.x) * Math.cos(car.turn) - (f.z - car.z) * Math.sin(car.turn) < 0 ? -1 : 1);
const DOOR = { out: 1.95, in: 1.05, up: 1.12, z: -1.55 };
interface Now { what: string; kind: Kind; t: number; hit: number; long: number; done: boolean; at: THREE.Vector3; from?: Foot; side: number }

export class Doing {
  now?: Now;
  /** Stands between the keys and the rules. "where" says what the hand goes to. */
  pass<M extends { press: boolean; use: boolean; go: Go; drive: { ahead: number; side: number; burn: boolean } }>(m: M, what: string | undefined, foot: Foot, car: { x: number; z: number; turn: number }, where: (what: string) => THREE.Vector3 | undefined, dt: number): M {
    const act = what ? ACTS[what] : undefined;
    if (!this.now && m.press && act) {
      const at = where(what!) ?? V(foot.x + Math.sin(foot.turn) * 0.6, foot.y + 0.9, foot.z + Math.cos(foot.turn) * 0.6);
      this.now = { what: what!, ...act, t: 0, done: false, at, side: act.kind === 'leaves' ? 1 : sideOf(car, foot) };
    }
    const n = this.now;
    if (!n) return m;
    n.t += dt;
    const press = !n.done && n.t >= n.hit;
    if (press) n.done = true;
    if (n.t >= n.long) this.now = undefined;
    return { ...m, press, use: false, go: { x: 0, z: 0, run: false, jump: false }, drive: { ahead: 0, side: 0, burn: true } };
  }
  /** How far the door of the rover is open, 0 to 1, and on which side. */
  get door() { const n = this.now; if (!n || (n.kind !== 'climbs' && n.kind !== 'leaves')) return { k: 0, side: 1 }; return { k: n.kind === 'climbs' ? smooth(0.05, 0.4, n.t) : 1 - smooth(0.4, 0.85, n.t), side: n.side }; }
  /** Changes the way somebody stands, and says on what. Gives nothing back if there is nothing to change. "make" is how this body would stand otherwise. */
  show(foot: Foot, car: THREE.Object3D, make: (f: Foot) => Pose, high: (x: number, z: number) => number): { pose: Pose; ground: (x: number, z: number) => number } | undefined {
    const n = this.now;
    if (!n) return;
    if (n.kind === 'climbs' || n.kind === 'leaves') {
      const p = (out: number, up: number) => V(n.side * out, up, DOOR.z).applyMatrix4(car.matrixWorld);
      const step = p(DOOR.out, 0); step.y = high(step.x, step.z);
      const sill = p(DOOR.in, DOOR.up);
      const into = Math.atan2(sill.x - step.x, sill.z - step.z);
      const c = n.kind === 'climbs';
      // To the door, up on the step with one hand on the rail, and in. The way out is a small jump.
      const [walks, up, goes] = c ? [smooth(0, 0.42, n.t), smooth(0.36, 0.82, n.t), smooth(0.62, 1.05, n.t)] : [1 - smooth(0.42, 0.85, n.t), 1 - smooth(0.16, 0.52, n.t) ** 1.5, 1 - smooth(0, 0.34, n.t)];
      const start = V(foot.x, foot.y, foot.z);
      const at = start.clone().lerp(step, walks);
      const far = start.distanceTo(step);
      at.lerp(V(sill.x, at.y, sill.z), goes * 0.95);
      const base = high(at.x, at.z);
      at.y = mix(base, Math.max(base, sill.y), up);
      const moving = c ? n.t < 0.4 : n.t > 0.5;
      const v = moving ? Math.min(3.2, far / 0.42) : 0;
      const turn = c ? foot.turn + Math.atan2(Math.sin(into - foot.turn), Math.cos(into - foot.turn)) * smooth(0, 0.3, n.t) : into + Math.PI;
      const pose = make({ ...foot, x: at.x, y: at.y, z: at.z, vx: Math.sin(turn) * v, vz: Math.cos(turn) * v, turn, ground: true, steps: foot.steps + walks * far / 0.95 });
      const k = Math.sin(Math.PI * clamp(up)) * (c ? 1 : 0.5) + (c ? up * goes * 0.3 : 0);
      if (k > 0.02) {
        pose.low = (pose.low ?? 0) + k * 0.2;
        pose.lean = [(pose.lean?.[0] ?? 0) + k * (c ? 0.34 : 0.16), 0];
        // One foot is up already, and the other one follows.
        pose.left = [0.13, 0.26 * k, c ? 0.34 * k : 0.05]; pose.right = [0.12, -0.16 * k, 0.1 * k];
        pose.bones = { ...pose.bones, head: [-0.25 * k, 0, 0], shoulderL: [mix(0, c ? -1.75 : -0.6, k), 0, -0.16], elbowL: [mix(-0.2, -0.5, k), 0, 0], shoulderR: [mix(0, c ? -1.25 : -0.5, k), 0, 0.16], elbowR: [mix(-0.2, -0.9, k), 0, 0] };
      }
      const y = at.y;
      return { pose, ground: up > 0.02 ? () => y : high };
    }
    // ---- a hand goes to something, and comes back with it
    const k = smooth(0, n.hit * 0.9, n.t) * (1 - smooth(n.hit + 0.08, n.long, n.t));
    const want = Math.atan2(n.at.x - foot.x, n.at.z - foot.z);
    const turn = foot.turn + Math.atan2(Math.sin(want - foot.turn), Math.cos(want - foot.turn)) * smooth(0, 0.22, n.t) * (1 - smooth(n.hit + 0.1, n.long, n.t));
    const pose = make({ ...foot, turn });
    const deep = clamp((1.15 - (n.at.y - foot.y)) / 1.0);
    const low = k * (n.kind === 'lifts' ? 0.42 : 0.34 * deep);
    const lean = k * (n.kind === 'lifts' ? 0.62 : 0.14 + 0.5 * deep);
    pose.low = (pose.low ?? 0) + low;
    pose.lean = [(pose.lean?.[0] ?? 0) + lean, 0];
    if (low > 0.1) { pose.left = [0.15, 0.22 * k, 0]; pose.right = [0.13, -0.2 * k, 0.06 * k]; }
    // Where the shoulder is now, and how the arm has to bend so that the glove gets there.
    const shoulder = foot.y + 1.47 - low - (1 - Math.cos(lean)) * 0.5; const on = Math.sin(lean) * 0.5;
    const flat = Math.max(0.16, Math.hypot(n.at.x - foot.x, n.at.z - foot.z) - on); const down = n.at.y - shoulder;
    const d = clamp(Math.hypot(flat, down), 0.3, 0.56);
    const bend = Math.PI - Math.acos(clamp((0.085 + 0.085 - d * d) / 0.17, -1, 1));
    const raise = -(Math.PI / 2 + Math.atan2(down, flat)) + bend / 2 + lean;
    const b = pose.bones ?? {};
    const arm = (s: 'L' | 'R', by: number) => { const [u, e] = [b[`shoulder${s}`] ?? [0, 0, 0], b[`elbow${s}`] ?? [0, 0, 0]]; const q = s === 'L' ? -1 : 1; return { [`shoulder${s}`]: [mix(u[0], raise, by), mix(u[1], 0, by), mix(u[2], q * 0.36, by)], [`elbow${s}`]: [mix(e[0], -bend, by), mix(e[1], q * 0.15, by), 0] }; };
    pose.bones = { ...b, ...arm('R', k), ...arm('L', n.kind === 'lifts' || n.what === 'stow' || n.what === 'seat' ? k : k * 0.75), head: [mix(b.head?.[0] ?? 0, 0.1 + deep * 0.2 - lean * 0.4, k), 0, 0] };
    return { pose, ground: high };
  }
}
/** The door of the rover, which opens when somebody gets in or out. */
export function doors(rover: THREE.Group) {
  const m = stuff();
  const inside = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.17, 0.08), fog: false });
  const both = [-1, 1].map(s => {
    const g = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.28, 0.74), inside); hole.position.set(s * 1.366, 2.05, DOOR.z);
    const dark = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.74), m.dark); dark.position.set(s * 1.37, 1.68, DOOR.z);
    // The leaf turns on its rear edge.
    const hinge = new THREE.Group(); hinge.position.set(s * 1.4, 2.05, DOOR.z - 0.38);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.76), m.paint); leaf.position.z = 0.38; leaf.castShadow = leaf.receiveShadow = true;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.3), m.orange); grip.position.set(s * 0.05, -0.05, 0.6);
    hinge.add(leaf, grip); g.add(hole, dark, hinge); g.visible = false; rover.add(g);
    return { g, hinge, s };
  });
  return (d: { k: number; side: number }) => { for (const q of both) { q.g.visible = d.k > 0.01 && d.side === q.s; if (q.g.visible) q.hinge.rotation.y = q.s * d.k * 1.9; } };
}
