// The places between the houses. An empty square gets a roof of glass, and under it something that somebody has always missed.
import * as THREE from 'three';
import { luck } from '../rules/noise';
import { alone, clearGlass, Heap, State, type Part } from './clay';
import { hen, line, SLAB, tree } from './houses';
import { COLOURS } from './models';
import { archPane, ball, box, can, cone, dome, pot, ring, slab } from './shapes';

const C = { ...COLOURS, wood: '#a8683c', grass: '#7fb648', grass2: '#5f9f3e', rust: '#c4622f', straw: '#e8b652', snow: '#f2fafc', sand: '#e9c07c', leaf: '#4f9a3f' };
const PI = Math.PI;
/** Half of the glass roof, how high its edge is, and how high its middle. */
const ROOF = { half: 5.45, edge: 2.5, rise: 2.7 };
const over = (u: number, v: number) => ROOF.edge + ROOF.rise * Math.sqrt(Math.max(0, (1 - u * u) * (1 - v * v)));

export interface Place { i: number; j: number; kind: string }
type Fill = (h: Heap, roll: () => number, n: number) => void;

/** Lanterns on a string from one place to another. */
function lanterns(h: Heap, from: [number, number, number], to: [number, number, number], many: number, { sag = 0.55, big = 0.2, colours = ['#ffb24e', '#ff7a3c', '#ffd98a'] } = {}) {
  const at = (t: number): [number, number, number] => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * PI) * sag, from[2] + (to[2] - from[2]) * t];
  h.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => new THREE.Vector3(...at(i / 6)))), 10, 0.02, 3), C.dark);
  for (let i = 0; i < many; i++) {
    const t = (i + 0.5) / many;
    const [x, y, z] = at(t);
    h.put(ball(big, 8), colours[i % colours.length], { x, y: y - big * 0.9, z, s: [1, 1.15, 1], of: 'bulb', n: t, glow: 2.2 });
    h.put(can(big * 0.45, big * 0.45, 0.07, 7), C.dark, { x, y: y + big * 0.2, z });
  }
}
const lawn = (h: Heap, r = 4.9) => h.put(pot(`lawn${r}`, [[0, 0.16], [r * 0.3, 0.16], [r * 0.6, 0.13], [r * 0.85, 0.09], [r, 0]].reverse() as [number, number][], 28), C.grass, { y: SLAB.high - 0.02, of: 'leaf', rough: 1 });
function bench(h: Heap, at: Part, color: string = C.wood) {
  h.at(at, () => {
    for (let i = 0; i < 3; i++) h.put(box(2, 0.08, 0.2, 0.03), color, { y: 0.56, z: -0.22 + i * 0.22, of: 'wood' });
    for (let i = 0; i < 2; i++) h.put(box(2, 0.2, 0.07, 0.03), color, { y: 0.85 + i * 0.26, z: -0.42 - i * 0.07, rx: -0.2, of: 'wood' });
    for (const s of [-1, 1]) h.put(box(0.12, 1.05, 0.6, 0.04), C.dark, { x: s * 0.8, y: 0.5, z: -0.16, rx: -0.12 });
  });
}

const FILLS: Record<string, Fill> = {
  orchard(h, roll) {
    lawn(h);
    tree(h, roll, 1.04, '#e23b2a');
    h.body(0, 0, 0.8, 4);
    // A round bench, because everybody wants to sit under it.
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; h.put(box(0.95, 0.1, 0.6, 0.04), C.wood, { x: Math.sin(a) * 1.3, z: Math.cos(a) * 1.3, y: 0.86, ry: a, of: 'wood' }); if (i % 2) h.put(can(0.07, 0.09, 0.5, 6), C.dark, { x: Math.sin(a) * 1.35, z: Math.cos(a) * 1.35, y: 0.6 }); }
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * PI * 2 + roll() * 0.1;
      const r = 4.25 + roll() * 0.4;
      h.put(ball(0.26 + roll() * 0.1, 6), i % 2 ? C.leaf : C.grass2, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0.42, of: 'leaf' });
      if (i % 2) h.put(ball(0.13, 6), ['#fff6ea', C.amber, '#e86a8a', C.orange][Math.floor(roll() * 4)], { x: Math.sin(a) * (r - 0.08), z: Math.cos(a) * (r - 0.08), y: 0.68 });
    }
    h.at({ x: 2.6, z: 2.5, y: 0.35 }, () => {
      h.put(can(0.48, 0.36, 0.42, 12, true), C.straw, { y: 0.21, of: 'wood', uv: [16, 1] });
      for (let i = 0; i < 6; i++) h.put(ball(0.16, 7), '#e23b2a', { x: Math.sin(i * 1.05) * 0.24 * (i ? 1 : 0), z: Math.cos(i * 1.05) * 0.24 * (i ? 1 : 0), y: i ? 0.38 : 0.5, rough: 0.35 });
    });
    for (let i = 0; i < 5; i++) h.put(ball(0.15, 7), '#e23b2a', { x: -2 + roll() * 3.5, z: 2 + roll() * 1.6, y: 0.44, rough: 0.35 });
    h.at({ x: -1.15, z: 1.5, y: 0.35, rx: -0.3, ry: 0.5 }, () => { for (const s of [-0.25, 0.25]) h.put(can(0.04, 0.05, 3, 5), C.amber, { x: s, y: 1.5 }); for (let i = 0; i < 7; i++) h.put(can(0.03, 0.03, 0.5, 5), C.amber, { y: 0.3 + i * 0.4, rz: PI / 2 }); });
    hen(h, { x: 2.1, z: -2.6, y: 0.36, ry: 1 });
    lanterns(h, [-4.4, 4.1, 3.2], [4.4, 4.1, 3.2], 9);
    lanterns(h, [-4.4, 4.1, -3.2], [4.4, 4.1, -3.2], 9);
    h.shine('#ffb45e', 7, { y: 3.4, z: 3.4 });
    h.shine('#ffb45e', 7, { y: 3.4, z: -3.4 });
  },
  table(h, roll) {
    h.put(slab(9.6, 6.6, 0.16), '#b86a44', { y: SLAB.high, of: 'wood', uv: [1.5, 1] });
    for (let i = 0; i < 4; i++) h.put(box(0.3, 0.9, 1.1, 0.08), C.wood, { x: -3.3 + i * 2.2, y: 0.75, of: 'wood' });
    h.put(slab(8.2, 1.75, 0.16, 17), '#c98850', { y: 1.28, of: 'wood', uv: [1, 3] });
    h.put(slab(8.3, 0.72, 0.03, 15), C.cream, { y: 1.38, rough: 0.9 });
    for (const s of [-1, 1]) {
      h.put(box(8, 0.13, 0.55, 0.05), C.orange, { z: s * 1.75, y: 0.78 });
      for (let i = 0; i < 4; i++) h.put(box(0.16, 0.5, 0.42, 0.04), C.dark, { x: -3.2 + i * 2.13, z: s * 1.75, y: 0.5 });
      for (let i = 0; i < 7; i++) {
        const x = -3.45 + i * 1.15;
        h.put(can(0.27, 0.19, 0.05, 11), C.cream, { x, z: s * 0.6, y: 1.39 });
        h.put(can(0.18, 0.18, 0.05, 9), ['#ef8a3a', '#c9512f', '#8cbf4f'][Math.floor(roll() * 3)], { x, z: s * 0.6, y: 1.41 });
        h.put(can(0.08, 0.07, 0.2, 7), i % 2 ? C.teal : C.amber, { x: x + 0.38, z: s * 0.5, y: 1.46 });
      }
    }
    // Bread, a pot, flowers in a jar.
    h.put(can(0.46, 0.38, 0.5, 14), C.dark, { y: 1.64, x: 0.1 }).put(can(0.4, 0.4, 0.03, 12), '#ef8a3a', { y: 1.88, x: 0.1 });
    for (const x of [-2.2, 2.3]) { h.put(ball(0.26, 9), C.rust, { x, y: 1.5, s: [1.7, 0.75, 0.9] }); h.put(can(0.1, 0.13, 0.34, 8), C.teal, { x: x + 1, y: 1.55 }); for (let i = 0; i < 4; i++) h.put(ball(0.13, 6), ['#e86a8a', C.amber, C.orange, '#fff6ea'][i], { x: x + 1 + Math.sin(i * 1.6) * 0.14, z: Math.cos(i * 1.6) * 0.14, y: 1.86 + (i % 2) * 0.08 }); }
    h.body(0, 0, 2, 1.4); h.body(-2.8, 0, 2, 1.4); h.body(2.8, 0, 2, 1.4);
    const many = ['#ffb24e', '#ff6a3c', '#ffe0a0', '#48c9c4', '#ffc24e'];
    for (const z of [-2.1, 0, 2.1]) lanterns(h, [-4.7, 3.85 + (z ? 0 : 0.5), z], [4.7, 3.85 + (z ? 0 : 0.5), z], z ? 8 : 9, { big: 0.27, colours: many });
    for (const x of [-3, 0, 3]) for (const z of [-1.9, 1.9]) h.shine('#ffae52', 2.9, { x, y: 3.5, z });
    for (const [x, z] of [[-4.4, 3.9], [4.4, 3.9], [-4.4, -3.9], [4.4, -3.9]]) h.put(pot('tub2', [[0, 0], [0.42, 0], [0.55, 0.6], [0, 0.6]], 12), C.rust, { x, z, y: SLAB.high }).put(ball(0.62, 9), C.leaf, { x, z, y: 1.25, of: 'leaf' });
  },
  playground(h) {
    h.put(slab(9.8, 9.8, 0.14), '#d9774f', { y: SLAB.high, rough: 1, of: 'paint' });
    for (const [x, z, r, c] of [[-2.4, 2.3, 2, C.amber], [2.5, -2.3, 2.2, C.teal], [2.7, 2.6, 1.9, C.cream]] as const) h.put(can(r, r, 0.05, 26), c, { x, z, y: SLAB.high + 0.09 });
    // The rocket that every child here knows from the inside.
    h.at({ x: -2.6, z: -2.1, y: 0.3 }, () => {
      for (let i = 0; i < 3; i++) h.put(box(0.16, 1.5, 1, 0.06), C.orange, { x: Math.sin(i * 2.09 + 0.5) * 1, z: Math.cos(i * 2.09 + 0.5) * 1, y: 0.7, ry: i * 2.09 + 0.5 });
      h.put(pot('toyship', [[0.7, 0.35], [1, 0.8], [1.02, 2.3], [0.8, 3.2], [0.4, 3.9], [0, 4.15]], 20), C.cream, { rough: 0.45 });
      h.put(pot('toytip', [[0.83, 3.15], [0.42, 3.92], [0, 4.2]], 18), C.orange, {});
      h.put(ring(1.03, 0.1, 22), C.orange, { y: 1, rx: PI / 2 });
      h.put(archPane(0.8, 1.1), C.dark, { y: 0.9, z: 1.04, x: 0 });
      h.put(ring(0.36, 0.09, 16), C.teal, { y: 2.55, z: 0.93 });
      h.put(can(0.32, 0.32, 0.1, 14), '#ffc27a', { y: 2.55, z: 0.92, rx: PI / 2, of: 'lamp', glow: 1.3 });
      // A slide goes out of it.
      h.at({ x: 1.0, y: 1.35, ry: PI / 2 }, () => {
        h.put(box(0.95, 0.1, 3.3, 0.04), C.amber, { z: 1.35, y: -0.52, rx: 0.42, rough: 0.3 });
        for (const s of [-1, 1]) h.put(box(0.1, 0.34, 3.3, 0.04), C.orange, { x: s * 0.48, z: 1.35, y: -0.4, rx: 0.42 });
      });
      h.body(0, 0, 1.3, 4);
    });
    // Two swings.
    h.at({ x: 2.5, z: -2.3, y: 0.3 }, () => {
      for (const s of [-1, 1]) for (const t of [-1, 1]) h.put(can(0.08, 0.1, 3.3, 7), C.orange, { x: s * 1.75, z: t * 0.55, y: 1.55, rx: -t * 0.34 });
      h.put(can(0.09, 0.09, 3.7, 7), C.orange, { y: 3.05, rz: PI / 2 });
      for (const [x, a] of [[-0.8, 0.32], [0.8, -0.18]]) h.at({ x, y: 3.05, rx: a }, () => { for (const s of [-0.28, 0.28]) h.put(can(0.02, 0.02, 2.2, 4), C.dark, { x: s, y: -1.1 }); h.put(box(0.72, 0.09, 0.36, 0.04), C.cream, { y: -2.2 }); });
    });
    // A board to go up and down on.
    h.at({ x: -2.4, z: 2.3, y: 0.3, ry: 0.5 }, () => {
      h.put(cone(0.5, 0.75, 4), C.dark, { y: 0.35 });
      h.at({ y: 0.72, rz: 0.17 }, () => { h.put(box(3.6, 0.13, 0.5, 0.05), C.teal, {}); for (const s of [-1, 1]) { h.put(can(0.035, 0.035, 0.5, 5), C.orange, { x: s * 1.25, y: 0.26 }); h.put(can(0.04, 0.04, 0.5, 5), C.orange, { x: s * 1.25, y: 0.5, rx: PI / 2 }); h.put(box(0.4, 0.08, 0.5, 0.03), C.orange, { x: s * 1.6, y: 0.08 }); } });
    });
    // Sand. As if there were not enough of it outside.
    h.at({ x: 2.7, z: 2.6, y: 0.3 }, () => {
      h.put(ring(1.5, 0.19, 24), C.cream, { rx: PI / 2, y: 0.1 });
      h.put(pot('sandpit', [[0, 0.24], [0.6, 0.2], [1.2, 0.1], [1.5, 0.06]].reverse() as [number, number][], 20), '#f0cf92', { rough: 1 });
      h.put(can(0.3, 0.36, 0.34, 10), '#f0cf92', { x: -0.4, z: 0.2, y: 0.36, rough: 1 }).put(can(0.2, 0.26, 0.3, 10), '#f0cf92', { x: -0.4, z: 0.2, y: 0.66, rough: 1 });
      h.put(cone(0.03, 0.4, 4), C.dark, { x: -0.4, z: 0.2, y: 1 }).put(box(0.26, 0.16, 0.02, 0.005), C.orange, { x: -0.27, z: 0.2, y: 1.08 });
      h.put(can(0.2, 0.15, 0.3, 10), C.teal, { x: 0.6, z: 0.4, y: 0.3 });
    });
    lanterns(h, [-4.7, 3.9, 0.2], [4.7, 3.9, 0.2], 10, { colours: ['#ffb24e', '#48c9c4', '#ff6a3c', '#ffe0a0'] });
    for (const x of [-3.4, 0, 3.4]) for (const z of [-0.4, 1.8]) h.shine('#ffb45e', 2.6, { x, y: 3.9, z });
  },
  rink(h, roll) {
    h.put(slab(9.9, 9.9, 0.1), C.snow, { y: SLAB.high, rough: 0.9 });
    h.put(slab(8.7, 7.6, 0.12, 9), '#9fdcef', { y: SLAB.high + 0.04, of: 'ice' });
    h.put(ring(1.6, 0.03, 30), C.snow, { y: SLAB.high + 0.1, rx: PI / 2, x: 0.3, z: -0.1, s: [1, 1, 0.3] });
    h.put(ring(0.9, 0.03, 24), C.snow, { y: SLAB.high + 0.1, rx: PI / 2, x: 1.1, z: 0.6, s: [1, 1, 0.3] });
    // Snow that was swept to the side.
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const k = 1 / Math.max(Math.abs(s) / 4.75, Math.abs(c) / 4.35);
      h.put(ball(0.5 + roll() * 0.22, 7), C.snow, { x: s * Math.min(k, 5.6), z: c * Math.min(k, 5.4), y: 0.3, s: [1.2, 0.6, 1], ry: a, rough: 0.95 });
    }
    // He has been to a good school: a helmet first.
    h.at({ x: -2.9, z: -2.3, y: 0.3, ry: 0.6 }, () => {
      h.put(ball(0.78, 13), C.snow, { y: 0.6 }).put(ball(0.55, 12), C.snow, { y: 1.55 }).put(ball(0.42, 11), C.snow, { y: 2.25 });
      h.put(cone(0.08, 0.5, 7), C.orange, { y: 2.25, z: 0.6, rx: PI / 2 });
      for (const s of [-1, 1]) { h.put(ball(0.06, 5), C.dark, { x: s * 0.15, y: 2.36, z: 0.36 }); h.put(can(0.04, 0.03, 1, 5), C.wood, { x: s * 0.82, y: 1.72, rz: -s * 1.05 }); }
      h.put(ring(0.44, 0.11, 16), C.teal, { y: 1.93, rx: PI / 2 });
      h.put(dome(0.5, 14), C.orange, { y: 2.32, s: [1, 0.9, 1] });
      h.body(0, 0, 0.8, 2.6);
    });
    bench(h, { x: 2.6, z: -4.1, y: 0.2 }, C.orange);
    for (const [x, c] of [[1.7, C.teal], [2.2, C.cream], [3.3, C.amber]] as const) h.put(box(0.16, 0.34, 0.4, 0.05), c, { x, z: -3.35, y: 0.56 }).put(box(0.04, 0.12, 0.5, 0.01), C.steel, { x, z: -3.35, y: 0.34 });
    lanterns(h, [-4.6, 4.2, -4.2], [4.6, 4.2, 4.2], 10, { colours: ['#cfefff', '#ffe0a0'], sag: 0.3 });
    lanterns(h, [-4.6, 4.2, 4.2], [4.6, 4.2, -4.2], 10, { colours: ['#ffe0a0', '#cfefff'], sag: 0.3 });
    for (const [x, z] of [[-2.3, 0], [2.3, 0]]) h.shine('#bfe4ff', 6, { x, z, y: 3.5 });
    h.shine('#ffb866', 5, { y: 3.5, z: -3.4, x: 1 });
  },
  washing(h, roll) {
    lawn(h, 4.9);
    for (let i = 0; i < 4; i++) h.at({ z: -3.3 + i * 1.95, x: (i % 2 - 0.5) * 0.5, y: 0.3 }, () => line(h, 7.4, 7, roll, 2.35));
    h.at({ x: 3.8, z: 3.9, y: 0.3 }, () => { h.put(can(0.62, 0.48, 0.55, 12, true), C.straw, { y: 0.28, of: 'wood', uv: [16, 1] }); for (let i = 0; i < 4; i++) h.put(ball(0.3, 7), ['#fff6ea', C.orange, C.teal, C.amber][i], { x: Math.sin(i * 1.6) * 0.22, z: Math.cos(i * 1.6) * 0.22, y: 0.55, s: [1, 0.6, 1] }); });
    for (let i = 0; i < 9; i++) h.put(can(0.42, 0.46, 0.1, 9), C.stone, { x: -3.9 + i * 0.95, z: 4.15 + Math.sin(i * 1.3) * 0.18, y: 0.33 });
    lanterns(h, [-4.6, 4.0, 1.6], [4.6, 4.0, 1.6], 9);
    for (const x of [-2.6, 2.6]) h.shine('#ffb45e', 7.5, { x, y: 3.7, z: 1.2 });
  },
};
export const YARD_KINDS = Object.keys(FILLS);
/** What flies up when a yard is finished. */
const CHEERS: Record<string, string[]> = { orchard: ['#f7c6d4', '#8cc152'], table: ['#ffb24e', '#48c9c4', '#ff6a3c'], playground: ['#ffb24e', '#48c9c4', '#fff6ea'], rink: ['#e8f8ff', '#bfe9ff'], washing: ['#fff6ea', '#cfefff'] };

/** The frame of the roof. Every rib follows the glass. */
function frame(h: Heap) {
  const { half, edge } = ROOF;
  for (const s of [-1, 1]) {
    // A low wall with a gap in the middle of each side, where a tunnel can come in.
    for (const t of [-1, 1]) {
      h.put(box(half * 0.72, 0.5, 0.34, 0.1), C.cream, { x: t * half * 0.64, z: s * half, y: 0.42 });
      h.put(box(0.34, 0.5, half * 0.72, 0.1), C.cream, { z: t * half * 0.64, x: s * half, y: 0.42 });
      h.put(box(0.3, edge, 0.3, 0.08), C.cream, { x: s * half, z: t * half, y: edge / 2 + 0.1 });
      h.put(box(0.13, edge, 0.13, 0.03), C.cream, { x: t * half * 0.3, z: s * half, y: edge / 2 + 0.1 });
      h.put(box(0.13, edge, 0.13, 0.03), C.cream, { z: t * half * 0.3, x: s * half, y: edge / 2 + 0.1 });
    }
    h.put(box(half * 2, 0.2, 0.2, 0.05), C.teal, { z: s * half, y: edge + 0.06 });
    h.put(box(0.2, 0.2, half * 2, 0.05), C.teal, { x: s * half, y: edge + 0.06 });
  }
  for (const k of [-0.5, 0, 0.5]) for (const turn of [0, PI / 2]) {
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => { const u = Math.sin(((i / 10) - 0.5) * PI); return new THREE.Vector3(u * half, over(u, k) + 0.03, k * half); }));
    h.put(new THREE.TubeGeometry(path, 16, 0.05, 4), C.cream, { ry: turn });
  }
}
function roof(h: Heap) {
  const { half, edge } = ROOF;
  const many = 14;
  const g = new THREE.PlaneGeometry(2, 2, many, many).rotateX(-PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [Math.sin((p.getX(i) * PI) / 2), Math.sin((p.getZ(i) * PI) / 2)];
    p.setXYZ(i, u * half, over(u, v), v * half);
  }
  g.computeVertexNormals();
  h.put(g, C.glass);
  for (let i = 0; i < 4; i++) h.put(new THREE.PlaneGeometry(half * 2, edge - 0.6), C.glass, { x: Math.sin((i * PI) / 2) * half, z: Math.cos((i * PI) / 2) * half, y: edge / 2 + 0.35, ry: (i * PI) / 2 });
}
const ghostly = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vP = position; vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float time;
    void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4); float band = smoothstep(0.75, 1.0, sin(vP.y * 1.6 + (vP.x + vP.z) * 0.35 - time * 2.6));
      gl_FragColor = vec4(mix(vec3(0.45, 0.85, 0.8), vec3(1.0, 0.85, 0.5), band) * (0.14 + 0.4 * rim + 0.3 * band) * (0.85 + 0.15 * sin(time * 3.1)), 1.0); }`,
});
const ghosts = new Map<string, THREE.BufferGeometry>();

export class YardView {
  group = new THREE.Group();
  state = new State();
  /** seconds since it began to unfold */
  t = 0;
  gone = false;
  private frame: THREE.Mesh;
  private glass: THREE.Mesh;
  private inside: THREE.Mesh;
  bodies: Heap['bodies'];
  constructor(public place: Place, at: THREE.Vector3) {
    const n = place.i * 9 + place.j + 50;
    const f = new Heap();
    f.put(slab(SLAB.half * 2, SLAB.half * 2, 0.6), C.stone, { y: SLAB.high - 0.32, of: 'paving', glow: 0, rough: 0.9, uv: [1 / 1.9, 1 / 1.9] });
    frame(f);
    const g = new Heap();
    roof(g);
    const h = new Heap();
    (FILLS[place.kind] ?? FILLS.washing)(h, luck(n * 31 + 7), n);
    this.bodies = h.bodies;
    this.frame = f.mesh();
    this.inside = h.mesh();
    this.glass = alone(g.done(), clearGlass);
    this.glass.renderOrder = 4;
    this.state.listen(this.frame.geometry);
    this.state.listen(this.inside.geometry);
    this.group.add(this.frame, this.inside, this.glass);
    this.group.position.copy(at);
    this.pose();
  }
  /** Something flies up once, when everything stands. */
  cheer: string[] | null = null;
  get up() { return Math.min(1, this.t / 2.2); }
  move(dt: number) {
    const before = this.t;
    this.t = this.gone ? Math.min(2.2, this.t) - dt * 3.5 : this.t + dt;
    if (before < 1.25 && this.t >= 1.25) this.cheer = CHEERS[this.place.kind] ?? CHEERS.washing;
    if (before < 2.6 || this.gone) this.pose();
  }
  done() { this.t = 9; this.pose(); return this; }
  private pose() {
    const spring = (t: number) => (t <= 0 ? 0.001 : t >= 1 ? 1 : Math.max(0.001, 1 - Math.cos(t * 8.2) * Math.exp(-t * 4.8)));
    const t = Math.max(0, this.t);
    // First the floor spreads, then the ribs rise, and at last something grows out of the middle.
    const flat = Math.min(1, t / 0.45);
    const wide = flat * (2 - flat);
    const high = spring((t - 0.3) / 1.0);
    this.frame.scale.set(Math.max(0.001, wide), Math.max(0.03, high), Math.max(0.001, wide));
    this.glass.visible = t > 0.35;
    this.glass.scale.set(wide, high, wide);
    const k = spring((t - 0.95) / 1.15);
    this.inside.visible = t > 0.95;
    this.inside.scale.set(0.3 + 0.7 * Math.min(1, k), k, 0.3 + 0.7 * Math.min(1, k));
    this.inside.rotation.y = t >= 2.1 ? 0 : -1.3 * (1 - Math.min(1, Math.max(0, (t - 0.95) / 0.9))) ** 2;
  }
  away() { for (const m of [this.frame, this.inside, this.glass]) m.geometry.dispose(); }
}
/** The yard that would come here, as a shimmer. */
export function ghostYard(kind: string): THREE.Mesh {
  let g = ghosts.get(kind);
  if (!g) {
    const h = new Heap();
    (FILLS[kind] ?? FILLS.washing)(h, luck(5), 1);
    frame(h);
    g = h.done();
    ghosts.set(kind, g);
  }
  const m = new THREE.Mesh(g, ghostly);
  m.renderOrder = 5;
  return m;
}
export const ghostsAt = (time: number) => { ghostly.uniforms.time.value = time; };
