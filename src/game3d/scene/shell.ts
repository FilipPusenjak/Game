// The pilot's ship in pieces: the nose, the long round trunk that becomes a house, four legs, and one golden screw.
import * as THREE from 'three';
import { Heap } from './clay';
import { COLOURS } from './models';
import { ball, box, can, ring } from './shapes';

const LINE: [number, number][] = [[2.3, 0], [2.75, 0.8], [2.9, 3], [2.9, 9], [2.6, 11.6], [1.95, 13.8], [1, 15.5], [0.3, 16.2]];
/** Here it is taken apart, measured from the lower end of the trunk. */
export const CUT = 11.9;

const lathe = (from: number, to: number) => {
  const all = new THREE.SplineCurve(LINE.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60).filter(q => q.y >= from && q.y <= to);
  return new THREE.LatheGeometry(all, 40);
};
/** Where a leg hangs on the trunk: how high over the ground and how far from the middle. */
export const HINGE = { y: 4.2, r: 2.7 };
/** Where the last screw is, measured from the hinge of its leg. */
export const SCREW = { y: -2.55, z: 1.5 };

/** Trunk and nose stand at 0, with their lower end. A leg has its hinge at 0 and looks along +z. */
export function makeShell() {
  const trunk = new Heap();
  trunk.put(lathe(0, CUT), COLOURS.cream, { rough: 0.42 });
  trunk.put(ring(2.92, 0.16, 44), COLOURS.orange, { y: 3.1, rx: Math.PI / 2 }).put(can(2.96, 2.96, 1.5, 44), COLOURS.orange, { y: 8.7 });
  trunk.put(can(2.2, 2.3, 0.5, 32), COLOURS.dark, { y: -0.2 }).put(can(2.5, 2.5, 0.1, 32), '#8a4f35', { y: CUT - 0.1, of: 'wood', uv: [6, 1] });
  trunk.put(box(2.3, 3.9, 0.9, 0.16), COLOURS.cream, { y: 2.3, z: 2.42 }).put(box(1.7, 3.3, 0.3, 0.1), '#2a1b26', { y: 2.3, z: 2.76 });
  for (let i = 0; i < 3; i++) {
    const a = -0.5 + i * 0.5;
    trunk.at({ x: Math.sin(a) * 2.72, z: Math.cos(a) * 2.72, y: 10.9, ry: a }, () => { trunk.put(can(0.48, 0.48, 0.3, 18), '#ffd58a', { rx: Math.PI / 2, of: 'window' }).put(ring(0.52, 0.12, 18), COLOURS.orange, { z: 0.14 }); });
  }
  const nose = new Heap();
  const up = lathe(CUT, 17);
  up.translate(0, -CUT, 0);
  nose.put(up, COLOURS.cream, { rough: 0.42 });
  const cap = new THREE.LatheGeometry(([[1.98, 13.75], [1.55, 14.7], [1.02, 15.52], [0.32, 16.24], [0, 16.35]] as const).map(([x, y]) => new THREE.Vector2(x, y - CUT)), 36);
  nose.put(cap, COLOURS.orange, { rough: 0.45 }).put(can(2.45, 2.5, 0.1, 32), '#2a1b26', { y: 0.05 }).put(ball(0.16, 9), '#ffc54a', { y: 4.5, metal: 0.5 });
  const leg = (plate: boolean) => {
    const l = new Heap();
    l.put(can(0.2, 0.26, 4.6, 12), COLOURS.dark, { y: -2, z: 0.75, rx: -0.34 }).put(can(0.13, 0.13, 3.6, 10), COLOURS.steel, { y: -1.5, z: -0.1, rx: -0.75, metal: 0.5 }).put(can(0.9, 1, 0.24, 20), COLOURS.orange, { y: -4.1, z: 1.5 });
    if (plate) l.put(box(0.95, 0.95, 0.34, 0.1), COLOURS.orange, { y: SCREW.y, z: SCREW.z - 0.34 }).put(ring(0.34, 0.05, 20), '#ffc54a', { y: SCREW.y, z: SCREW.z - 0.16, metal: 0.5 });
    return l.mesh();
  };
  const s = new Heap();
  s.put(can(0.3, 0.3, 0.16, 20), '#ffc54a', { z: 0.02, rx: Math.PI / 2, metal: 0.4, rough: 0.35 }).put(box(0.44, 0.1, 0.05, 0.01), '#6b3a22', { z: 0.1 }).put(can(0.11, 0.07, 0.72, 10), '#c9974f', { z: -0.4, rx: -Math.PI / 2, metal: 0.4 });
  for (let i = 0; i < 4; i++) s.put(ring(0.12 - i * 0.008, 0.022, 12), '#ffc54a', { z: -0.2 - i * 0.13 });
  return { trunk: trunk.mesh(), nose: nose.mesh(), legs: [true, false, false, false].map(leg), screw: s.mesh() };
}
