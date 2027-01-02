// What people bring along: a rover, a reactor, crates, masts with lamps, cables.
import * as THREE from 'three';
import { Kit, slab, worn } from './hardware';
import { dice } from './noise';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
let set: ReturnType<typeof make> | undefined;
function make() {
  return {
    paint: worn({ color: '#a8a59d', rough: 0.5, grain: 1.5, deep: 0.12, dust: 0.55, splash: 1.5, chips: 1 }),
    grey: worn({ color: '#55565a', rough: 0.55, grain: 1.2, deep: 0.15, dust: 0.5, chips: 0.8 }),
    dark: worn({ color: '#222326', rough: 0.68, grain: 1, deep: 0.2, dust: 0.5, chips: 0.3 }),
    steel: worn({ color: '#8e8c88', rough: 0.35, metal: 1, grain: 0.9, deep: 0.14, dust: 0.3 }),
    orange: worn({ color: '#a23c10', rough: 0.55, grain: 1.1, deep: 0.13, dust: 0.45, chips: 1 }),
    tyre: worn({ color: '#3a3936', rough: 0.6, metal: 0.6, grain: 0.5, deep: 0.4, dust: 0.9 }),
    glass: worn({ color: '#0b0e11', rough: 0.05, metal: 0.5, grain: 1, deep: 0.01, dust: 0.25, glow: '#ffb46a', glowing: 0.05 }),
    lamp: worn({ color: '#fff', rough: 0.3, dust: 0, glow: '#ffe9c8', glowing: 30 }),
    red: worn({ color: '#300', rough: 0.3, dust: 0, glow: '#ff3a18', glowing: 9 }),
  };
}
export const stuff = () => (set ??= make());

/** A house on six wheels for two people and their dust. It looks along +z. The wheels are things of their own: right back, right middle, right front, and the same on the left. */
export function rover(): THREE.Group & { wheels: THREE.Group[] } {
  const m = stuff();
  const k = new Kit();
  const wheels: THREE.Group[] = [];
  // The cabin: a round-edged box with a slanted nose
  const side = new THREE.Shape([[-2.9, 0.0], [-3.05, 0.5], [-3.0, 1.55], [-2.6, 1.95], [1.5, 1.95], [2.1, 1.75], [2.95, 0.72], [2.9, 0.15], [2.6, 0]].map(p => new THREE.Vector2(...(p as [number, number]))));
  const hull = new THREE.ExtrudeGeometry(side, { depth: 2.1, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.24, bevelSegments: 3 }).translate(0, 0, -1.05).rotateY(-Math.PI / 2);
  k.add(m.paint, hull, 0, 1.18, 0);
  k.add(m.dark, slab(2.0, 0.26, 5.2, 0.05), 0, 1.1, -0.1);
  // Windows: one big one in front, in three parts, and two on each side
  const lean = -0.86;
  for (const x of [-0.72, 0, 0.72]) k.add(m.dark, slab(0.7, 1.0, 0.08, 0.05), x, 2.47, 2.66, lean).add(m.glass, slab(0.6, 0.9, 0.06, 0.04), x, 2.5, 2.69, lean);
  for (const s of [-1, 1]) {
    k.add(m.dark, slab(0.06, 0.66, 0.95, 0.03), s * 1.3, 2.55, 1.2).add(m.glass, slab(0.06, 0.54, 0.82, 0.03), s * 1.32, 2.55, 1.2);
    k.add(m.dark, slab(0.05, 1.45, 0.9, 0.03), s * 1.3, 2.05, -1.55).add(m.paint, slab(0.06, 1.3, 0.76, 0.05), s * 1.33, 2.05, -1.55).add(m.orange, slab(0.08, 0.1, 0.3, 0.02), s * 1.37, 2.0, -1.3);
    k.add(m.orange, slab(0.03, 0.1, 5.3, 0.01), s * 1.3, 1.62, -0.1);
    k.rod(m.steel, V(s * 1.36, 1.3, -1.1), V(s * 1.36, 2.9, -1.1), 0.02).rod(m.steel, V(s * 1.15, 3.24, -2.5), V(s * 1.15, 3.24, 1.2), 0.03);
    for (const z of [-2.5, -1.2, 0, 1.2]) k.rod(m.steel, V(s * 1.15, 3.1, z), V(s * 1.15, 3.25, z), 0.025);
    // Suspension and wheels
    for (const z of [-2.15, 0, 2.15]) {
      const at = V(s * 1.62, 0.62, z);
      k.rod(m.grey, V(s * 0.8, 1.05, z + 0.35), at, 0.08).rod(m.grey, V(s * 0.8, 1.05, z - 0.35), at, 0.08).rod(m.steel, V(s * 0.95, 1.5, z), V(s * 1.45, 0.72, z), 0.05);
      const tyre = new THREE.LatheGeometry([[0.36, -0.24], [0.54, -0.25], [0.61, -0.16], [0.625, 0], [0.61, 0.16], [0.54, 0.25], [0.36, 0.24]].map(p => new THREE.Vector2(...(p as [number, number]))), 48).rotateZ(Math.PI / 2);
      const w = new Kit();
      w.add(m.tyre, tyre, 0, 0, 0).add(m.grey, new THREE.CylinderGeometry(0.37, 0.37, 0.3, 30).rotateZ(Math.PI / 2), 0, 0, 0).add(m.steel, new THREE.CylinderGeometry(0.13, 0.16, 0.42, 16).rotateZ(Math.PI / 2), s * 0.02, 0, 0);
      for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283; w.add(m.tyre, slab(0.44, 0.045, 0.05, 0.01), 0, Math.cos(a) * 0.625, Math.sin(a) * 0.625, a); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; w.add(m.dark, new THREE.CylinderGeometry(0.07, 0.07, 0.33, 10).rotateZ(Math.PI / 2), 0, Math.cos(a) * 0.24, Math.sin(a) * 0.24); }
      const g = w.build(); g.position.set(at.x + s * 0.12, 0.62, z); g.rotation.order = 'YXZ'; wheels.push(g);
      k.add(m.paint, slab(0.56, 0.07, 1.25, 0.03), at.x + s * 0.12, 1.42, z);
    }
    k.add(m.dark, slab(0.34, 0.22, 0.16, 0.03), s * 0.92, 1.72, 2.94).add(m.lamp, slab(0.26, 0.14, 0.04, 0.01), s * 0.92, 1.72, 3.03);
    k.add(m.red, slab(0.2, 0.08, 0.04, 0.01), s * 1.0, 1.7, -3.2);
  }
  // On the roof: boxes, a rolled mat, a dish and aerials
  k.add(m.grey, slab(1.5, 0.34, 1.1, 0.05), 0.15, 3.4, -1.8).add(m.orange, slab(0.8, 0.3, 0.6, 0.04), -0.55, 3.38, -0.6).add(m.dark, new THREE.CylinderGeometry(0.15, 0.15, 1.9, 16).rotateZ(Math.PI / 2), 0, 3.36, 0.45);
  k.add(m.dark, slab(2.1, 0.16, 0.2, 0.04), 0, 3.28, 1.5);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) k.add(m.lamp, slab(0.3, 0.1, 0.03, 0.01), x, 3.28, 1.62);
  k.add(m.paint, new THREE.SphereGeometry(0.5, 24, 8, 0, 6.283, 0, 0.8).rotateX(2.2), 0.7, 3.75, -2.5).rod(m.steel, V(0.7, 3.2, -2.5), V(0.7, 3.7, -2.5), 0.03).rod(m.steel, V(-0.9, 3.2, -2.7), V(-0.95, 5.2, -2.85), 0.012, 0.005, 6);
  k.add(m.grey, slab(1.9, 1.2, 0.4, 0.08), 0, 2.05, -3.15).add(m.dark, slab(1.1, 1.0, 0.2, 0.04), 0, 2.1, -3.38);
  const all = k.build();
  all.add(...wheels);
  return Object.assign(all, { wheels });
}

/** Forty kilowatts in a barrel: what stands between people and the cold. */
export function reactor(): THREE.Group {
  const m = stuff();
  const k = new Kit();
  k.add(m.paint, new THREE.CylinderGeometry(0.62, 0.62, 1.5, 40), 0, 1.15, 0).add(m.grey, new THREE.CylinderGeometry(0.7, 0.7, 0.12, 40), 0, 0.42, 0).add(m.grey, new THREE.CylinderGeometry(0.68, 0.68, 0.1, 40), 0, 1.92, 0).add(m.dark, new THREE.CylinderGeometry(0.3, 0.55, 0.42, 40), 0, 2.17, 0).add(m.orange, new THREE.CylinderGeometry(0.635, 0.635, 0.16, 40), 0, 1.58, 0);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; k.add(m.steel, slab(0.022, 1.0, 0.2, 0.006), Math.sin(a) * 0.72, 0.98, Math.cos(a) * 0.72, 0, a); }
  for (const y of [0.62, 1.3]) k.add(m.steel, new THREE.TorusGeometry(0.83, 0.022, 8, 60), 0, y, 0, Math.PI / 2);
  for (const s of [-1, 1]) { k.add(m.grey, slab(0.18, 0.2, 2.7, 0.07), s * 0.62, 0.12, 0.1).rod(m.steel, V(s * 0.62, 0.15, 1.4), V(s * 0.5, 0.55, 1.75), 0.05); for (const z of [-0.8, 0.8]) k.rod(m.steel, V(s * 0.62, 0.15, z), V(s * 0.5, 0.45, z * 0.6), 0.05); }
  k.rod(m.steel, V(-0.5, 0.55, 1.75), V(0.5, 0.55, 1.75), 0.05).add(m.dark, slab(0.5, 0.6, 0.3, 0.04), 0, 0.75, -0.85).add(m.red, slab(0.07, 0.07, 0.03, 0.01), 0.12, 0.95, -1.01);
  for (const s of [-1, 1]) k.hose(m.dark, [[s * 0.15, 0.9, -1], [s * 0.3, 1.5, -0.95], [s * 0.32, 2.0, -0.5], [s * 0.2, 2.25, -0.2]], 0.045);
  return k.build();
}

export function crate(seed: number, big = 1): THREE.Group {
  const m = stuff();
  const r = dice(seed * 13);
  const k = new Kit();
  const [w, h, d] = [1.5 * big, 1.3 * big, (1.8 + r() * 1.2) * big];
  const c = [m.paint, m.grey, m.orange, m.paint][Math.floor(r() * 4)];
  k.add(c, slab(w, h, d, 0.05), 0, h / 2 + 0.12, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(m.dark, slab(0.13, h + 0.1, 0.13, 0.02), x * (w / 2), h / 2 + 0.12, z * (d / 2));
  for (const x of [-1, 1]) for (const y of [0.1, h + 0.14]) k.add(m.dark, slab(0.12, 0.12, d + 0.1, 0.02), x * (w / 2), y, 0);
  for (const z of [-1, 1]) for (const y of [0.1, h + 0.14]) k.add(m.dark, slab(w + 0.1, 0.12, 0.12, 0.02), 0, y, z * (d / 2));
  for (const s of [-1, 1]) { k.add(m.steel, slab(0.05, 0.12, 0.3, 0.01), s * (w / 2 + 0.05), h * 0.6, 0); for (let i = 0; i < 3; i++) k.add(c, slab(0.05, h * 0.8, 0.07, 0.01), s * (w / 2 + 0.01), h / 2 + 0.12, (i - 1) * d * 0.25); }
  return k.build();
}

/** A mast on three legs with two lamps. Returns where the lamps are, too. */
export function mast(high = 5): { group: THREE.Group; lamp: THREE.Vector3 } {
  const m = stuff();
  const k = new Kit();
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.rod(m.steel, V(0, 1.3, 0), V(Math.sin(a) * 1.05, 0.03, Math.cos(a) * 1.05), 0.03).add(m.dark, new THREE.CylinderGeometry(0.09, 0.11, 0.04, 14), Math.sin(a) * 1.05, 0.02, Math.cos(a) * 1.05); }
  k.rod(m.steel, V(0, 0.4, 0), V(0, high, 0), 0.045, 0.03).add(m.orange, new THREE.CylinderGeometry(0.06, 0.06, 0.3, 14), 0, 1.35, 0).rod(m.dark, V(-0.55, high, 0), V(0.55, high, 0), 0.035);
  for (const x of [-0.38, 0.38]) k.add(m.dark, slab(0.56, 0.36, 0.16, 0.03), x, high + 0.05, 0.08, 0.25).add(m.lamp, slab(0.48, 0.28, 0.03, 0.01), x, high + 0.03, 0.17, 0.25);
  return { group: k.build(), lamp: V(0, high, 0.3) };
}
/** A cable that lies on the ground. */
export function cable(points: [number, number][], y: (x: number, z: number) => number, r = 0.035): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)));
  const list = c.getPoints(points.length * 14).map(p => V(p.x, y(p.x, p.z) + r * 0.7, p.z));
  const x = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list), list.length * 2, r, 7), stuff().dark);
  x.castShadow = x.receiveShadow = true;
  return x;
}
export function rope(a: THREE.Vector3, b: THREE.Vector3, sag = 0.05, r = 0.014): THREE.Mesh {
  const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= sag;
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 20, r, 6), stuff().orange);
}

// ------------------------------------------------ for the water
/** The drill on the back of the rover. It lies on the roof while one drives. "mast" turns round its foot, "slide" runs along it, "head" is the motor, and "pipe" turns. */
export function drillRig() {
  const m = stuff();
  const foot = new Kit();
  for (const s of [-1, 1]) foot.rod(m.grey, V(s * 0.34, -1.9, 0.5), V(s * 0.3, 0, 0), 0.06).rod(m.grey, V(s * 0.34, -2.6, 0.5), V(s * 0.3, -0.1, 0), 0.05).add(m.dark, new THREE.CylinderGeometry(0.13, 0.13, 0.12, 20).rotateZ(Math.PI / 2), s * 0.32, 0, 0);
  const group = foot.build();
  const mast = new THREE.Group();
  const slide = new THREE.Group();
  const k = new Kit();
  const long = 6.3;
  for (const s of [-1, 1]) for (const d of [-0.11, 0.11]) k.rod(m.orange, V(s * 0.17, 0, d), V(s * 0.17, long, d), 0.026);
  for (let i = 0; i < 15; i++) { const y = (i / 14) * long; const z = i % 2 ? 0.11 : -0.11; for (const s of [-1, 1]) k.rod(m.orange, V(s * 0.17, y, z), V(s * 0.17, Math.min(long, y + long / 14), -z), 0.014, 0.014, 6); k.rod(m.orange, V(-0.17, y, 0.11), V(0.17, y, 0.11), 0.014, 0.014, 6); }
  k.add(m.dark, slab(0.52, 0.2, 0.4, 0.04), 0, long, 0).add(m.dark, slab(0.56, 0.12, 0.44, 0.03), 0, 0.02, 0).add(m.red, slab(0.1, 0.06, 0.06, 0.01), 0, long + 0.13, 0);
  slide.add(k.build());
  const h = new Kit();
  h.add(m.grey, slab(0.3, 0.55, 0.32, 0.05), 0, 0.2, -0.3).add(m.dark, new THREE.CylinderGeometry(0.1, 0.13, 0.3, 20), 0, -0.2, -0.3).add(m.steel, slab(0.36, 0.14, 0.2, 0.02), 0, 0.2, -0.12).hose(m.dark, [[0.1, 0.45, -0.3], [0.45, 0.9, -0.2], [0.5, 0.2, 0.1], [0.34, -0.6, 0.3]], 0.03);
  const head = h.build();
  const q = new Kit();
  // The pipe: one sees that it turns, because of its screw.
  q.add(m.steel, new THREE.CylinderGeometry(0.05, 0.05, 5.6, 16), 0, -2.8, 0);
  for (let i = 0; i < 46; i++) q.add(m.steel, slab(0.2, 0.02, 0.07, 0.008), Math.cos(i * 0.7) * 0.06, -0.5 - i * 0.11, Math.sin(i * 0.7) * 0.06, 0, -i * 0.7, 0.25);
  const pipe = q.build();
  pipe.position.set(0, -0.3, -0.3);
  head.add(pipe); slide.add(head); mast.add(slide); group.add(mast);
  return { group, mast, slide, head, pipe, long };
}
/** One of the two tanks, each for four hundred litres. */
export function tank(): THREE.Group {
  const m = stuff();
  const k = new Kit();
  k.add(m.paint, new THREE.CylinderGeometry(0.36, 0.36, 1.7, 36).rotateX(Math.PI / 2), 0, 0, 0);
  for (const s of [-1, 1]) k.add(m.paint, new THREE.SphereGeometry(0.36, 30, 10, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.5, 1).rotateX(s * Math.PI / 2), 0, 0, s * 0.85).add(m.orange, new THREE.CylinderGeometry(0.372, 0.372, 0.09, 36).rotateX(Math.PI / 2), 0, 0, s * 0.5).add(m.dark, slab(0.5, 0.2, 0.1, 0.03), 0, -0.34, s * 0.5);
  k.add(m.steel, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 16), 0, 0.4, -0.3).add(m.dark, slab(0.1, 0.1, 0.5, 0.02), 0.2, 0.3, 0.1);
  return k.build();
}
/** What stands at the edge. The frame holds a wheel, and the rope runs over it at (0, 2.4, 0), with the canyon towards -z. The winch stands behind it, and three bolts hold the winch. */
export function winch() {
  const m = stuff();
  const k = new Kit();
  for (const s of [-1, 1]) k.rod(m.orange, V(s * 1.5, 0, -0.2), V(s * 0.16, 2.5, 0), 0.07).rod(m.orange, V(s * 1.5, 0.4, 2.8), V(s * 0.16, 2.5, 0), 0.06).add(m.dark, slab(0.6, 0.07, 0.6, 0.02), s * 1.5, 0.03, -0.2).add(m.dark, slab(0.6, 0.07, 0.6, 0.02), s * 1.5, 0.43, 2.8).rod(m.steel, V(s * 1.42, 0.15, -0.2), V(s * 1.42, 0.55, 2.8), 0.035);
  k.rod(m.steel, V(-1, 1, -0.1), V(1, 1, -0.1), 0.03).add(m.dark, slab(0.5, 0.2, 0.3, 0.04), 0, 2.55, 0);
  const frame = k.build();
  const w = new Kit();
  for (const s of [-1, 1]) w.add(m.orange, new THREE.CylinderGeometry(0.85, 0.85, 0.08, 40).rotateZ(Math.PI / 2), s * 0.8, 0.95, 0).add(m.grey, slab(0.14, 1.0, 1.5, 0.04), s * 0.95, 0.5, 0);
  w.add(m.grey, slab(2.6, 0.16, 2.4, 0.05), 0, 0.1, 0).add(m.paint, slab(0.7, 0.9, 1.2, 0.07), 1.5, 0.62, 0).add(m.dark, slab(0.5, 0.06, 0.4, 0.02), 1.5, 1.1, -0.2, 0.3).add(m.red, slab(0.07, 0.05, 0.05, 0.01), 1.4, 1.14, -0.34);
  const engine = w.build();
  const wheel = new Kit();
  wheel.add(m.steel, new THREE.TorusGeometry(0.3, 0.06, 10, 40).rotateY(Math.PI / 2), 0, 0, 0).add(m.grey, new THREE.CylinderGeometry(0.28, 0.28, 0.05, 30).rotateZ(Math.PI / 2), 0, 0, 0);
  for (let i = 0; i < 5; i++) wheel.add(m.dark, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10).rotateZ(Math.PI / 2), 0, Math.cos(i * 1.257) * 0.17, Math.sin(i * 1.257) * 0.17);
  const drum = new Kit();
  drum.add(m.orange, new THREE.CylinderGeometry(0.62, 0.62, 1.5, 40).rotateZ(Math.PI / 2), 0, 0, 0);
  for (let i = 0; i < 20; i++) drum.add(m.dark, new THREE.TorusGeometry(0.625, 0.018, 6, 40).rotateY(Math.PI / 2), -0.72 + i * 0.076, 0, 0);
  const [a, b] = [wheel.build(), drum.build()];
  a.position.set(0, 2.1, 0); b.position.set(0, 0.95, 0);
  frame.add(a); engine.add(b);
  const bolts = [0, 1, 2].map(() => new Kit().add(m.steel, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 14), 0, 0.2, 0).add(m.steel, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 6), 0, 0.42, 0).add(m.dark, slab(0.42, 0.06, 0.42, 0.02), 0, 0.08, 0).build());
  return { frame, engine, wheel: a, drum: b, bolts };
}
/** A joint of the hose with its heater. */
export function joint(): THREE.Group {
  const m = stuff();
  const k = new Kit();
  k.add(m.grey, slab(0.44, 0.3, 0.34, 0.05), 0, 0.2, 0).add(m.orange, slab(0.46, 0.06, 0.1, 0.01), 0, 0.3, 0).add(m.steel, new THREE.CylinderGeometry(0.08, 0.08, 0.66, 16).rotateZ(Math.PI / 2), 0, 0.2, 0);
  return k.build();
}
