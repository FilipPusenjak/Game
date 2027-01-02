// Where Percival has sat since he gave his battery away: a wide old chair at the edge of the landing ring, turned to the sun.
// Nobody has said that one may leave something there. Everybody has.
import * as THREE from 'three';
import { PAD } from '../rules/land';
import { luck } from '../rules/noise';
import { Heap } from './clay';
import { ball, box, can, pill, pot, ring } from './shapes';

/** It looks over the ring that he has swept every evening. */
export const SEAT = { x: -71.5, z: 11.5, turn: Math.atan2(PAD.x + 71.5, PAD.z - 11.5), high: 0.3 };

export function makeSeat(): THREE.Mesh {
  const h = new Heap();
  const roll = luck(14);
  h.put(can(1.9, 2, 0.08, 28), '#a3265f', { y: 0.03, of: 'cloth', glow: 0, rough: 1 }).put(can(1.6, 1.6, 0.09, 28), '#fbf0e2', { y: 0.032, of: 'cloth', glow: 0, rough: 1 }).put(can(1.35, 1.35, 0.1, 28), '#1f8a9c', { y: 0.034, of: 'cloth', glow: 0, rough: 1 });
  // The chair is a part of a ship, two arms of wood and one cushion from every house.
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.3; h.put(box(0.36, 2.1 + Math.cos((i - 3) * 0.5) * 0.35, 0.14, 0.06), '#c98d57', { x: Math.sin(a) * 1.02, z: Math.cos(a) * 1.02, y: 1.1, ry: a, rx: 0.06, of: 'wood', uv: [0.5, 2] }); }
  for (const s of [-1, 1]) {
    h.put(box(0.3, 0.14, 1.45, 0.06), '#9a6238', { x: s * 0.98, y: 1.02, z: 0.02, of: 'wood' }).put(can(0.07, 0.08, 1, 8), '#9a6238', { x: s * 0.98, y: 0.52, z: 0.62, of: 'wood' });
    h.put(ball(0.34, 10), ['#ffb52e', '#e4572e'][s < 0 ? 0 : 1], { x: s * 0.62, y: 0.72, z: -0.6, s: [1, 1, 0.5], of: 'cloth', glow: 0, rough: 1 });
  }
  h.put(can(0.95, 1, 0.24, 24), '#9a6238', { y: 0.16, of: 'wood' });
  // What people have brought: tea without sugar, a bean in a pot, some stones with numbers, a small drawing.
  h.at({ x: 1.55, z: -0.95 }, () => {
    h.put(can(0.5, 0.5, 0.07, 18), '#c98d57', { y: 0.72, of: 'wood' }).put(can(0.06, 0.09, 0.7, 8), '#6b4636', { y: 0.36 });
    h.put(can(0.11, 0.08, 0.16, 12), '#fbf0e2', { x: -0.18, y: 0.84 }).put(ring(0.06, 0.018, 10), '#fbf0e2', { x: -0.3, y: 0.84 }).put(can(0.095, 0.095, 0.02, 12), '#6b3a1e', { x: -0.18, y: 0.915 });
    h.put(can(0.15, 0.11, 0.2, 10), '#b4552f', { x: 0.17, y: 0.86 }).put(pill(0.02, 0.5, 5), '#4f9a3f', { x: 0.17, y: 1.16 });
    for (let i = 0; i < 5; i++) h.put(ball(0.11, 7), i % 2 ? '#5fae4a' : '#4f9a3f', { x: 0.17 + Math.sin(i * 2.4) * 0.12, y: 1 + i * 0.1, z: Math.cos(i * 2.4) * 0.12, s: [1, 0.4, 0.8], of: 'leaf' });
  });
  for (let i = 0; i < 9; i++) { const x = -1.35 - (i % 5) * 0.27; h.put(ball(0.12 + roll() * 0.05, 7), ['#b4552f', '#c86a42', '#8e4128'][i % 3], { x, z: 0.5 + Math.floor(i / 5) * 0.3 + roll() * 0.06, y: 0.1, s: [1.15, 0.8, 1], rough: 1 }); }
  h.put(box(0.42, 0.34, 0.02, 0.005), '#fffaf0', { x: -1.02, y: 0.6, z: 0.74, rx: -0.12 }).put(ball(0.07, 7), '#7b3fc4', { x: -1.06, y: 0.62, z: 0.755, s: [1, 1.5, 0.15] }).put(box(0.12, 0.09, 0.02, 0.005), '#2a1b26', { x: -1.06, y: 0.74, z: 0.76 });
  // The socket, from which the cable comes, and a lantern over everything.
  h.at({ x: -1.75, z: -0.95 }, () => { h.put(box(0.55, 0.8, 0.4, 0.1), '#ffb52e', { y: 0.4 }).put(can(0.13, 0.13, 0.06, 12), '#3a2b38', { y: 0.5, z: 0.21, rx: Math.PI / 2 }).put(ball(0.05, 7), '#7be06a', { x: 0.16, y: 0.66, z: 0.2, of: 'steady', glow: 1 }); });
  // The blanket that the night shift knitted for him.
  h.put(pot('lap', [[0.98, 0], [0.9, 0.3], [0.66, 0.62], [0.47, 0.72]], 24), '#e9b56f', { y: 0.27, z: 0.1, of: 'cloth', glow: 0, rough: 1 });
  for (const [y, r, c] of [[0.36, 0.975, '#a3265f'], [0.52, 0.925, '#1f8a9c'], [0.7, 0.82, '#fbf0e2']] as const) h.put(ring(r, 0.035, 30), c, { y: y + 0.02, z: 0.1, rx: Math.PI / 2, rough: 1 });
  return h.mesh();
}
/** Where the cable goes, in the frame of the seat. */
export const SOCKET = { x: -1.75, y: 0.5, z: -0.72 };

/** A battery that somebody has carried about for a very long time. */
export function makeBattery(): THREE.Mesh {
  const h = new Heap();
  h.put(can(0.15, 0.15, 0.34, 16), '#7b3fc4', { rough: 0.3 }).put(can(0.158, 0.158, 0.07, 16), '#ffc54a', { y: 0.13, metal: 0.5, rough: 0.3 }).put(can(0.158, 0.158, 0.07, 16), '#ffc54a', { y: -0.13, metal: 0.5, rough: 0.3 }).put(can(0.06, 0.06, 0.07, 10), '#ffc54a', { y: 0.2, metal: 0.5 });
  h.put(box(0.11, 0.11, 0.03, 0.01), '#ffe08a', { z: 0.145, of: 'steady', glow: 1.6 });
  return h.mesh();
}
/** The brown one. */
export function makeBowl(): THREE.Mesh {
  const h = new Heap();
  h.put(pot('bowl', [[0.12, 0], [0.24, 0.07], [0.31, 0.19], [0.28, 0.19], [0.2, 0.09], [0, 0.08]], 20), '#e4572e', { rough: 0.35 }).put(can(0.275, 0.25, 0.03, 20), '#7a431f', { y: 0.16, rough: 0.2 });
  for (const [x, z] of [[0.08, 0.05], [-0.1, 0.02], [0.02, -0.11]]) h.put(ball(0.04, 6), '#ffb52e', { x, z, y: 0.18, s: [1, 0.5, 1] });
  return h.mesh();
}
