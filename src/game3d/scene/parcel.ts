// What can be thrown out of a ship, the parachute it hangs on, and the light that a ship carries below it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cargo } from '../rules/landings';
import { luck } from '../rules/noise';
import { COLOURS, glue, paint, put } from './models';

const box = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

function piano(g: THREE.Group) {
  const black = paint('#33202c', { rough: 0.25 });
  put(g, box(3, 2.3, 0.9, 0.12), black, { y: 1.5, z: -0.35 });
  put(g, box(3.1, 0.16, 1.2, 0.05), black, { y: 2.7, z: -0.3 });
  put(g, box(2.9, 0.22, 1, 0.06), black, { y: 1.35, z: 0.35 });
  put(g, box(2.6, 0.1, 0.62, 0.03), paint('#fffaf0', { rough: 0.4 }), { y: 1.5, z: 0.5 });
  for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) put(g, box(0.1, 0.09, 0.36, 0.02), black, { x: -1.2 + i * 0.2, y: 1.58, z: 0.38 });
  put(g, box(1.5, 0.75, 0.08, 0.03), paint(COLOURS.cream), { y: 2.15, z: 0.16, rx: -0.2 });
  for (const x of [-1.35, 1.35]) put(g, new THREE.CylinderGeometry(0.1, 0.07, 1.2, 10), black, { x, y: 0.7, z: 0.72 });
  for (const x of [-1.2, 1.2]) put(g, new THREE.SphereGeometry(0.15, 12, 8), paint(COLOURS.gold, { metal: 0.5 }), { x, y: 0.14, z: 0.7 });
  // Orange straps, as on everything that came by ship.
  for (const x of [-0.95, 0.95]) put(g, box(0.24, 2.6, 1.06, 0.04), paint(COLOURS.orange), { x, y: 1.55, z: -0.36 });
}

function hen(into: THREE.Object3D, x: number, y: number, z: number, turn: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  const white = paint('#fffaf4', { rough: 0.9 });
  put(g, new THREE.SphereGeometry(0.34, 16, 12), white, { s: [0.85, 0.85, 1.1] });
  put(g, new THREE.ConeGeometry(0.2, 0.5, 10), white, { z: -0.36, y: 0.16, rx: -0.9 });
  put(g, new THREE.SphereGeometry(0.19, 14, 10), white, { y: 0.4, z: 0.22 });
  put(g, new THREE.ConeGeometry(0.06, 0.16, 8), paint(COLOURS.amber), { y: 0.38, z: 0.44, rx: Math.PI / 2 });
  for (let i = 0; i < 3; i++) put(g, new THREE.SphereGeometry(0.06, 8, 6), paint(COLOURS.orange), { y: 0.58 - i * 0.01, z: 0.28 - i * 0.09 });
  for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.03, 6, 6), paint(COLOURS.dark), { x: s * 0.14, y: 0.44, z: 0.34 });
  into.add(g);
}

function hens(g: THREE.Group, empty: boolean) {
  const wood = paint('#c98d55', { rough: 0.85 });
  put(g, box(2.6, 0.24, 2), wood, { y: 0.2 });
  put(g, box(2.6, 0.2, 2), wood, { y: 1.9 });
  for (const [x, z] of [[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]]) put(g, box(0.2, 1.8, 0.2), wood, { x, y: 1.05, z });
  for (const z of [-0.92, 0.92]) for (let i = 1; i < 6; i++) put(g, new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), paint(COLOURS.steel, { metal: 0.5 }), { x: -1.2 + i * 0.4, y: 1.05, z });
  for (const x of [-1.22, 1.22]) for (let i = 1; i < 5; i++) put(g, new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), paint(COLOURS.steel, { metal: 0.5 }), { x, y: 1.05, z: -0.9 + i * 0.36 });
  put(g, box(2.3, 0.2, 1.7), paint('#e0b25e', { rough: 1 }), { y: 0.38 });
  if (empty) return;
  hen(g, -0.6, 0.78, 0.3, 0.3);
  hen(g, 0.35, 0.78, 0.35, -0.5);
  hen(g, 0.75, 0.78, -0.35, 1.2);
  hen(g, -0.3, 0.78, -0.4, 2.4);
  // The fifth has found out that one can sit outside.
  hen(g, 0.55, 2.3, 0.1, 0.6);
}

function present(g: THREE.Group) {
  const violet = paint(COLOURS.violet, { rough: 0.45 });
  const gold = paint(COLOURS.gold, { rough: 0.3, metal: 0.4 });
  put(g, box(2.1, 2.9, 2.1, 0.14), violet, { y: 1.5 });
  put(g, box(2.3, 0.5, 2.3, 0.1), violet, { y: 2.85 });
  put(g, box(0.42, 3.14, 2.34, 0.05), gold, { y: 1.57 });
  put(g, box(2.34, 3.14, 0.42, 0.05), gold, { y: 1.57 });
  for (const s of [-1, 1]) {
    put(g, new THREE.TorusGeometry(0.45, 0.14, 10, 22), gold, { x: s * 0.46, y: 3.5, rz: s * 0.5, s: [1.15, 0.75, 1] });
    put(g, box(0.28, 0.9, 0.1, 0.04), gold, { x: s * 0.34, y: 3.05, z: 1.18, rz: s * 0.35 });
  }
  put(g, new THREE.SphereGeometry(0.22, 14, 10), gold, { y: 3.4 });
  put(g, box(0.9, 0.55, 0.05, 0.03), paint(COLOURS.cream), { x: 0.5, y: 2, z: 1.2, rz: -0.12 });
}

/** One of the three things, with its feet at 0. */
/** "empty": they have got out. */
export function makeCargo(what: Cargo, empty = false): THREE.Group {
  const g = new THREE.Group();
  ({ piano, hens, present })[what](g, empty);
  glue(g);
  return g;
}

const WARM = new THREE.Color('#ffb060');
const CHUTE: Record<Cargo, [string, string]> = { piano: [COLOURS.orange, COLOURS.cream], hens: [COLOURS.amber, COLOURS.cream], present: [COLOURS.violet, COLOURS.gold] };
export interface Falling extends THREE.Group { userData: { set: (open: number, sway: number, time: number, down: boolean) => void; chute: THREE.Group; cargo: THREE.Group } }
/** The thing on its parachute. The cloth is lit from below by a lamp, so that by night it looks like a paper lantern. */
export function makeFalling(what: Cargo): Falling {
  const g = new THREE.Group() as Falling;
  const cargo = makeCargo(what);
  // Its own lamp shines on it.
  for (const m of cargo.children) if (m instanceof THREE.Mesh && m.material instanceof THREE.MeshStandardMaterial) {
    m.material = m.material.clone();
    m.material.emissive.copy(m.material.color).lerp(WARM, 0.25);
    m.material.emissiveIntensity = 0.42;
  }
  const chute = new THREE.Group();
  const [a, b] = CHUTE[what];
  const n = 12;
  const cloth = (from: number, color: string) => {
    const parts: number[] = [];
    const rows = 8;
    for (let i = from; i < n; i += 2) for (let j = 0; j < rows; j++) {
      const at = (u: number, v: number) => {
        const t = (v / rows) * 1.25;
        // Every stripe bulges a little.
        const r = Math.sin(t) * (1 + 0.05 * Math.sin((u - i) * Math.PI));
        const k = (u / n) * Math.PI * 2;
        return [Math.cos(k) * r * 5.4, Math.cos(t) * 4.2, Math.sin(k) * r * 5.4];
      };
      for (let s = 0; s < 3; s++) {
        const [p, q, v, w] = [at(i + s / 3, j), at(i + (s + 1) / 3, j), at(i + s / 3, j + 1), at(i + (s + 1) / 3, j + 1)];
        parts.push(...p, ...q, ...v, ...q, ...w, ...v);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(parts, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.9, side: THREE.DoubleSide }));
    chute.add(m);
  };
  cloth(0, a);
  cloth(1, b);
  const ropes: number[] = [];
  for (let i = 0; i < n; i++) {
    const k = (i / n) * Math.PI * 2;
    ropes.push(Math.cos(k) * 5.1, 1.3, Math.sin(k) * 5.1, 0, -6.2, 0);
  }
  chute.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ropes, 3)), new THREE.LineBasicMaterial({ color: '#f5dcc4', transparent: true, opacity: 0.7 })));
  chute.position.y = 9.6;
  g.add(cargo, chute);
  const roll = luck(what.length);
  const spin = [roll() * 2 - 1, roll() * 2 - 1, roll() * 2 - 1];
  let turned = 0;
  let last = 0;
  let fallen = 0;
  g.userData = {
    cargo, chute,
    set: (open, sway, time, down) => {
      const dt = Math.min(0.1, Math.max(0, time - last));
      last = time;
      // Without a parachute it tumbles, and with one it swings.
      turned += dt * (1 - open) * (down ? 0 : 3.4);
      const loose = 1 - open;
      cargo.rotation.set(down ? 0 : spin[0] * turned * loose, spin[1] * turned, down ? 0 : spin[2] * turned * loose + sway * 0.16);
      fallen = down ? Math.min(1, fallen + dt * 0.7) : 0;
      chute.visible = open > 0.02 || down;
      const w = down ? 1 : 0.16 + 0.84 * open;
      // On the ground the cloth sinks down beside it.
      chute.scale.set(w * (1 + 0.1 * fallen), down ? 1 - 0.93 * fallen : 0.5 + 0.5 * open, w * (1 + 0.1 * fallen));
      chute.position.set(fallen * 4.6, 9.6 * (1 - fallen) + fallen * 0.3, fallen * 1.5);
      chute.rotation.set(0, 0, -sway * 0.12);
      chute.children[2].visible = !down;
    },
  };
  return g;
}

/** The light below a ship: it makes a bright spot on the ground, and one sees the beam in the dusty air. */
export class Beam {
  group = new THREE.Group();
  private spot = new THREE.SpotLight('#e9f2ff', 0, 0, 0.3, 0.55, 0);
  private cone: THREE.Mesh<THREE.ConeGeometry, THREE.ShaderMaterial>;
  constructor(color = '#dbe9ff') {
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { color: { value: new THREE.Color(color) }, show: { value: 1 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vL; void main(){ vL = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; varying float vL; uniform vec3 color; uniform float show; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = e * (0.55 * pow(1.0 - vL, 2.5) + 0.07) * (1.0 - smoothstep(0.8, 1.0, vL)); gl_FragColor = vec4(color * a * show, 1.0); }',
    }));
    this.cone.renderOrder = 5;
    this.cone.frustumCulled = false;
    this.group.add(this.spot, this.spot.target, this.cone);
  }
  /** From the ship to a place on the ground. */
  set(from: THREE.Vector3, to: THREE.Vector3, power: number) {
    this.spot.position.copy(from);
    this.spot.target.position.copy(to);
    this.spot.target.updateMatrixWorld();
    this.spot.intensity = power;
    const l = from.distanceTo(to);
    this.cone.position.copy(from);
    this.cone.quaternion.setFromUnitVectors(DOWN, to.clone().sub(from).normalize());
    const r = Math.tan(this.spot.angle) * l;
    this.cone.scale.set(r, l, r);
    this.cone.material.uniforms.show.value = Math.min(1, power / 15) * 0.5;
    this.group.visible = power > 0;
  }
}
const DOWN = new THREE.Vector3(0, -1, 0);
