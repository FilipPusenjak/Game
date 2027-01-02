// What stands in the storm: sails that drink the sun, batteries, posts with lamps, the switch box, the reactor with its four fins, and the camp beside the ship.
import * as THREE from 'three';
import { U, swap } from './air';
import { Kit, slab, worn } from './hardware';
import { dice } from './noise';
import { WIND, type Post } from './rules/dark';
import { SWITCHES } from './rules/power';
import { reactor, stuff } from './things';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type High = (x: number, z: number) => number;
/** A thing that shines as strongly as "k" says. */
export function shiner(color: THREE.ColorRepresentation, strong: number) {
  const m = worn({ color: '#1a1512', rough: 0.4, dust: 0.25, glow: color, glowing: strong });
  return { m, set: (k: number) => { m.emissiveIntensity = strong * k; } };
}

/** Ten films between masts. The wind shakes them, and some of them tear. */
export class Sails {
  group = new THREE.Group();
  /** how hard the wind shakes them, and how far each of them has torn */
  gust = { value: 0.1 };
  torn = Array.from({ length: 10 }, () => 0);
  private u = { uGust: this.gust, uTorn: { value: new Float32Array(10) }, uBlow: { value: new THREE.Vector2(WIND.x, WIND.z) } };
  constructor(at: Post[], high: High) {
    const m = stuff();
    const k = new Kit();
    const side = V(-WIND.z, 0, WIND.x);
    const p: number[] = []; const own: number[] = []; const n: number[] = []; const index: number[] = []; const uv: number[] = [];
    const [a, b] = [22, 8];
    at.forEach((s, i) => {
      const y0 = high(s.x, s.z);
      const foot = (q: number) => { const [x, z] = [s.x + side.x * q, s.z + side.z * q]; return V(x, high(x, z), z); };
      for (const q of [-4.6, 4.6]) {
        const f = foot(q);
        const top = V(f.x, y0 + 6.1, f.z);
        k.rod(m.steel, f.clone().setY(f.y - 0.3), top, 0.06, 0.045).add(m.dark, new THREE.CylinderGeometry(0.2, 0.26, 0.14, 16), f.x, f.y + 0.05, f.z).add(m.orange, new THREE.CylinderGeometry(0.075, 0.075, 0.3, 14), f.x, f.y + 1.5, f.z);
        for (const w of [-1, 1]) { const e = V(f.x + WIND.x * w * 2.7, 0, f.z + WIND.z * w * 2.7); e.y = high(e.x, e.z); k.rod(m.steel, e, V(f.x, y0 + 5, f.z), 0.012, 0.012, 5).add(m.steel, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), e.x, e.y + 0.1, e.z); }
      }
      for (const y of [2.5, 5.9]) k.rod(m.steel, foot(-4.6).setY(y0 + y), foot(4.6).setY(y0 + y), 0.02, 0.02, 6);
      const base = p.length / 3;
      for (let r = 0; r <= b; r++) for (let c = 0; c <= a; c++) {
        const [q, h] = [(c / a) * 2 - 1, r / b];
        p.push(s.x + side.x * q * 4.5, y0 + 2.55 + h * 3.3, s.z + side.z * q * 4.5); n.push(WIND.x, 0, WIND.z); own.push(c / a, h, i); uv.push(q * 4.5, h * 3.35);
        if (r < b && c < a) { const t = base + r * (a + 1) + c; index.push(t, t + 1, t + a + 1, t + 1, t + a + 2, t + a + 1); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3)); g.setAttribute('uv2d', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    const film = worn({ color: '#10192e', rough: 0.82, grain: 2.4, deep: 0.06, dust: 0.06, side: THREE.DoubleSide });
    const old = film.onBeforeCompile;
    film.onBeforeCompile = (s, r) => {
      old.call(film, s, r);
      Object.assign(s.uniforms, this.u, { uTime: U.uTime });
      s.vertexShader = swap(s.vertexShader, 'void main() {', 'attribute vec3 own; attribute vec2 uv2d; varying vec2 vCell; uniform float uGust; uniform float uTorn[10]; uniform vec2 uBlow; uniform float uTime;\nvoid main() {\n vCell = uv2d;');
      s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
        float torn = uTorn[int(own.z + 0.5)]; float loose = 4.0 * own.x * (1.0 - own.x) * (0.4 + 2.4 * own.y * (1.0 - own.y)); vec3 to = vec3(uBlow.x, 0.0, uBlow.y); float w = uTime * (3.0 + uGust * 9.0);
        transformed += to * loose * (uGust * 0.75 + (0.05 + uGust * 0.3) * sin(own.x * 9.0 - w + own.z * 2.1) + uGust * 0.16 * sin(own.y * 11.0 + own.x * 17.0 - w * 1.7));
        // Torn, it hangs on one mast and streams out.
        float l = own.x * 9.0; vec3 mast = vec3(position.x + uBlow.y * l, position.y, position.z - uBlow.x * l);
        vec3 rag = mast + to * l * 0.82 + vec3(-uBlow.y, 0.0, uBlow.x) * sin(l * 1.3 - w * 1.4 + own.z) * (0.1 + l * 0.16) + vec3(0.0, 1.0, 0.0) * (sin(l * 1.9 - w * 1.9) * l * 0.1 - l * 0.12 + (0.5 - own.y) * l * 0.17);
        transformed = mix(transformed, rag, torn);`);
      s.fragmentShader = swap(s.fragmentShader, 'void main() {', 'varying vec2 vCell;\nvoid main() {');
      const R = 'float roughnessFactor = clamp(roughness * wornR, 0.04, 1.0);';
      s.fragmentShader = swap(s.fragmentShader, R, `vec2 cell = vec2(vCell.x / 0.56, vCell.y / 0.42); vec2 cf = min(fract(cell), 1.0 - fract(cell)); float cw = length(fwidth(vCell)) * 2.2; float line = (1.0 - smoothstep(0.02, 0.02 + cw, min(cf.x, cf.y))) * (1.0 - smoothstep(0.1, 0.5, cw)); diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + 0.4 * h21(floor(cell))), vec3(0.42, 0.3, 0.17), line * 0.8);
        ${R}`);
    };
    film.customProgramCacheKey = () => 'sail';
    const sheet = new THREE.Mesh(g, film); sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false;
    this.group.add(k.build(), sheet);
  }
  step(dt: number) { this.torn.forEach((t, i) => { this.u.uTorn.value[i] += (t - this.u.uTorn.value[i]) * Math.min(1, dt * 6); }); }
  /** At once, without the moment in which they tear. */
  settle() { this.torn.forEach((t, i) => { this.u.uTorn.value[i] = t; }); }
}
/** One of the ten batteries: what two hands can carry on Mars. */
export function battery(): THREE.Group {
  const m = stuff();
  const k = new Kit();
  k.add(m.grey, slab(0.44, 0.4, 0.34, 0.04), 0, 0.22, 0).add(m.orange, slab(0.455, 0.07, 0.355, 0.02), 0, 0.3, 0).add(m.dark, slab(0.3, 0.05, 0.24, 0.02), 0, 0.44, 0);
  for (const s of [-1, 1]) k.rod(m.steel, V(s * 0.25, 0.24, -0.1), V(s * 0.25, 0.24, 0.1), 0.014, 0.014, 6).rod(m.steel, V(s * 0.21, 0.24, 0.1), V(s * 0.25, 0.24, 0.1), 0.014, 0.014, 6).rod(m.steel, V(s * 0.21, 0.24, -0.1), V(s * 0.25, 0.24, -0.1), 0.014, 0.014, 6);
  return k.build();
}
/** The shelf at the back of the rover. */
export function shelf(): THREE.Group {
  const m = stuff();
  const k = new Kit();
  k.add(m.dark, slab(2.3, 0.08, 0.62, 0.02), 0, 0, 0);
  for (const s of [-1, 1]) k.rod(m.orange, V(s * 1.12, 0, -0.28), V(s * 1.12, 0.95, -0.28), 0.025).rod(m.orange, V(s * 1.12, 0, 0.28), V(s * 1.12, 0.95, 0.28), 0.025).rod(m.steel, V(s * 0.8, 0, 0.3), V(s * 0.8, 0.3, 0.75), 0.03);
  k.rod(m.orange, V(-1.12, 0.95, -0.28), V(1.12, 0.95, -0.28), 0.02);
  return k.build();
}
export const onShelf = (i: number) => V(((i % 5) - 2) * 0.45, 0.04 + Math.floor(i / 5) * 0.47, 0);

/** All posts of a line, and what hangs between them. */
export function posts(list: Post[], high: High, o: { rope?: boolean; skip?: number; lamp: THREE.Material }): THREE.Group {
  const m = stuff();
  const k = new Kit();
  const r = dice(list.length * 31);
  list.forEach((p, i) => {
    const y = high(p.x, p.z);
    const lean = V((r() - 0.5) * 0.12, 1.75, (r() - 0.5) * 0.12);
    const top = V(p.x, y, p.z).add(lean);
    k.rod(m.steel, V(p.x, y - 0.2, p.z), top, 0.03, 0.026, 8).add(m.orange, new THREE.CylinderGeometry(0.042, 0.042, 0.34, 10), p.x + lean.x * 0.62, y + 1.1, p.z + lean.z * 0.62).add(m.dark, new THREE.CylinderGeometry(0.16, 0.2, 0.06, 12), p.x, y + 0.03, p.z);
    k.add(m.dark, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), top.x, top.y + 0.03, top.z).add(o.lamp, new THREE.CylinderGeometry(0.055, 0.055, 0.11, 12), top.x, top.y + 0.11, top.z).add(m.dark, new THREE.CylinderGeometry(0.075, 0.075, 0.03, 12), top.x, top.y + 0.18, top.z);
    if (o.rope && i && i - 1 !== o.skip) {
      const q = list[i - 1];
      const c = Array.from({ length: 9 }, (_, j) => { const t = j / 8; const [x, z] = [q.x + (p.x - q.x) * t, q.z + (p.z - q.z) * t]; return V(x, high(q.x, q.z) * (1 - t) + y * t + 1.05 - 0.9 * t * (1 - t), z); });
      k.add(m.orange, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 14, 0.014, 5));
    }
  });
  return k.build();
}

/** The switch box. Seven levers, with a lamp over each one. */
export function box() {
  const m = stuff();
  const k = new Kit();
  k.add(m.paint, slab(1.9, 1.15, 0.36, 0.05), 0, 1.33, 0).add(m.grey, slab(1.78, 1.02, 0.04, 0.02), 0, 1.33, 0.19).add(m.dark, slab(2.1, 0.07, 0.72, 0.02), 0, 1.97, 0.1, 0.12);
  for (const s of [-1, 1]) { k.rod(m.steel, V(s * 0.78, 0, -0.05), V(s * 0.78, 1, -0.05), 0.05).add(m.dark, slab(0.4, 0.05, 0.5, 0.02), s * 0.78, 0.03, -0.05).rod(m.steel, V(s * 0.95, 1.9, -0.1), V(s * 0.95, 2.02, 0.4), 0.02); }
  for (const x of [-0.5, -0.2, 0.15, 0.45]) k.hose(m.dark, [[x, 0.85, -0.02], [x * 1.1, 0.45, -0.1], [x * 1.3, 0.12, -0.5], [x * 2, 0.05, -1.3]], 0.035);
  k.add(m.orange, slab(1.78, 0.05, 0.02, 0.005), 0, 0.98, 0.215);
  const g = k.build();
  const levers: THREE.Group[] = []; const lamps: ReturnType<typeof shiner>[] = []; const at: THREE.Vector3[] = [];
  SWITCHES.forEach((_, i) => {
    const x = (i - 3) * 0.245;
    const l = new Kit().add(m.dark, slab(0.07, 0.07, 0.06, 0.01), 0, 0, 0).rod(m.steel, V(0, 0, 0.02), V(0, 0, 0.17), 0.013).add(m.orange, new THREE.CylinderGeometry(0.026, 0.026, 0.1, 12).rotateZ(Math.PI / 2), 0, 0, 0.18).build();
    l.position.set(x, 1.28, 0.22); g.add(l); levers.push(l);
    const s = shiner('#ffb45a', 3.4); lamps.push(s);
    g.add(new Kit().add(m.dark, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16).rotateX(Math.PI / 2), x, 1.62, 0.215).add(s.m, new THREE.CylinderGeometry(0.03, 0.034, 0.035, 16).rotateX(Math.PI / 2), x, 1.62, 0.23).add(m.dark, slab(0.16, 0.05, 0.01, 0.003), x, 1.1, 0.215).build());
    at.push(V(x, 1.62, 0.25));
  });
  // The red wheel with which the reactor is pushed by hand
  const wheel = new THREE.Group();
  const w = new Kit().add(m.orange, new THREE.TorusGeometry(0.15, 0.018, 8, 30), 0, 0, 0).add(m.steel, new THREE.CylinderGeometry(0.03, 0.03, 0.1, 12).rotateX(Math.PI / 2), 0, 0, 0);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; w.rod(m.steel, V(), V(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0), 0.01); }
  wheel.add(w.build()); wheel.position.set(1.12, 1.25, 0.16); g.add(wheel);
  g.add(new Kit().add(m.grey, slab(0.34, 0.42, 0.26, 0.04), 1.12, 1.25, 0).rod(m.steel, V(1.12, 0, 0), V(1.12, 1.05, 0), 0.03).build());
  // It has a battery of its own for one small red lamp, so that one finds it when everything else is dark.
  const red = shiner('#ff2c14', 9); g.add(new Kit().add(m.dark, slab(0.2, 0.09, 0.1, 0.02), 0.62, 1.9, 0.38).add(red.m, slab(0.15, 0.03, 0.07, 0.01), 0.62, 1.85, 0.38).build());
  return { group: g, levers, lamps, at, wheel, red };
}

/** The reactor where it stands now, with four fins that cool it. "dust" says how much lies on each of them. */
export function cooled(p: Post, fins: Post[], high: High) {
  const m = stuff();
  const group = new THREE.Group();
  const y = high(p.x, p.z);
  const core = reactor(); core.position.set(p.x, y, p.z); core.scale.setScalar(1.15); group.add(core);
  const dirt = worn({ color: '#7d4426', rough: 1, grain: 0.5, deep: 0.5, dust: 0.6 });
  const coats: THREE.Mesh[] = []; const k = new Kit();
  const turns = fins.map(f => Math.atan2(f.x - p.x, f.z - p.z));
  const g = new THREE.Group();
  fins.forEach((f, i) => {
    const a = turns[i];
    const s = new Kit();
    s.add(m.dark, slab(1.66, 1.72, 0.07, 0.02), 0, 1.15, 0);
    for (let j = 0; j < 15; j++) s.add(m.steel, slab(0.05, 1.6, 0.12, 0.01), (j - 7) * 0.108, 1.15, 0.03);
    for (const t of [0.32, 1.98]) s.add(m.orange, slab(1.72, 0.07, 0.14, 0.02), 0, t, 0.02);
    for (const q of [-0.7, 0.7]) s.rod(m.steel, V(q, 0, 0), V(q, 0.4, 0), 0.035).add(m.dark, slab(0.26, 0.05, 0.4, 0.02), q, 0.03, 0);
    s.hose(m.steel, [[0.4, 0.5, -0.05], [0.4, 0.5, -0.5], [0.2, 0.6, -0.95]], 0.04).hose(m.steel, [[-0.4, 1.8, -0.05], [-0.4, 1.8, -0.5], [-0.2, 1.7, -0.95]], 0.04);
    const fin = s.build();
    const at = V(p.x + Math.sin(a) * 1.62, 0, p.z + Math.cos(a) * 1.62);
    fin.position.set(at.x, high(at.x, at.z), at.z); fin.rotation.y = a;
    // What has settled on it: sand between the ribs. It goes from above.
    const c = new THREE.Mesh(slab(1.62, 1.58, 0.1, 0.03).translate(0, 0.79, 0), dirt); c.position.set(0, 0.36, 0.055); c.castShadow = c.receiveShadow = true;
    const e = c.geometry.getAttribute('position') as THREE.BufferAttribute; const r = dice(i * 7 + 2); for (let j = 0; j < e.count; j++) if (e.getZ(j) > 0) e.setZ(j, e.getZ(j) + (r() - 0.5) * 0.02);
    fin.add(c); coats.push(c);
    g.add(fin);
  });
  // A mast with a lamp, so that one finds it
  k.rod(m.steel, V(p.x + 2.6, high(p.x + 2.6, p.z) - 0.1, p.z + 0.4), V(p.x + 2.6, y + 3.6, p.z + 0.4), 0.05, 0.035).add(m.orange, new THREE.CylinderGeometry(0.06, 0.06, 0.4, 12), p.x + 2.6, y + 1.4, p.z + 0.4);
  group.add(g, k.build());
  return { group, coats, lamp: V(p.x + 2.6, y + 3.7, p.z + 0.4), top: V(p.x, y + 2.9, p.z) };
}

/** The garden: a long tent full of warm light. */
export function garden() {
  const m = stuff();
  const light = { value: 1 };
  const skin = worn({ color: '#b9a898', rough: 0.5, grain: 1.6, deep: 0.2, dust: 0.5, splash: 1, glow: '#ffb38a', glowing: 1 });
  const old = skin.onBeforeCompile;
  skin.onBeforeCompile = (s, r) => {
    old.call(skin, s, r);
    s.uniforms.uLight = light;
    s.fragmentShader = swap(s.fragmentShader, 'void main() {', 'uniform float uLight;\nvoid main() {');
    // Inside there are lamps on top and leaves below, and one sees both as shadows.
    s.fragmentShader = swap(s.fragmentShader, '#include <emissivemap_fragment>', `
      float leaf = 0.0; for (int i = 0; i < 3; i++) { float q = float(i); vec2 c = vec2(vOwn.z * (2.6 + q) + q * 3.7, vOwn.y * (2.2 + q * 0.7)); vec2 f = fract(c) - 0.5; float h = h21(floor(c) + q * 17.0); leaf = max(leaf, smoothstep(0.52, 0.2, length(f + (vec2(h, fract(h * 7.3)) - 0.5) * 0.5)) * step(0.25, h)); }
      float low = smoothstep(1.75, 0.5, vOwn.y); float hoop = smoothstep(0.05, 0.02, abs(fract(vOwn.z / 1.5 + 0.5) - 0.5) * 1.5); vec3 warm = mix(vec3(1.0, 0.62, 0.5), vec3(1.0, 0.8, 0.62), smoothstep(0.8, 1.9, vOwn.y));
      totalEmissiveRadiance = warm * uLight * (0.55 + 1.5 * smoothstep(1.2, 2.05, vOwn.y)) * (1.0 - 0.72 * leaf * low) * (1.0 - 0.75 * hoop) * mix(vec3(1.0), vec3(0.75, 1.0, 0.6), leaf * low * 0.6);`);
  };
  skin.customProgramCacheKey = () => 'tent';
  const g = new THREE.Group();
  const [r, l] = [2.05, 9];
  const arch = new THREE.CylinderGeometry(r, r, l, 40, 12, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
  const ends = [-1, 1].map(s => new THREE.SphereGeometry(r, 30, 12, 0, Math.PI, 0, Math.PI / 2).scale(1, 1, 0.45).rotateY(s > 0 ? 0 : Math.PI).translate(0, 0, (s * l) / 2));
  // The arch stands on the ground with its back up.
  for (const q of [arch, ...ends]) { const x = new THREE.Mesh(q, skin); x.castShadow = x.receiveShadow = true; g.add(x); }
  const k = new Kit();
  for (let i = 0; i <= 6; i++) k.add(m.steel, new THREE.TorusGeometry(r + 0.03, 0.035, 8, 40, Math.PI), 0, 0, (i - 3) * 1.5);
  for (const s of [-1, 1]) k.add(m.dark, slab(0.34, 0.24, l + 0.6, 0.06), s * r, 0.08, 0).add(m.grey, slab(0.5, 0.5, 0.5, 0.05), s * 2.3, 0.25, -3);
  k.add(m.paint, slab(1.3, 1.9, 1.5, 0.1), 0, 0.95, l / 2 + 1.05).add(m.dark, slab(0.86, 1.5, 0.06, 0.03), 0, 0.85, l / 2 + 1.82).add(m.orange, slab(0.9, 0.07, 0.07, 0.01), 0, 1.66, l / 2 + 1.82);
  g.add(k.build());
  return { group: g, light };
}
/** The tank with the water. A ring around it keeps it warm. */
export function tower() {
  const m = stuff();
  const ring = shiner('#ff7a2a', 5);
  const k = new Kit();
  k.add(m.paint, new THREE.CylinderGeometry(0.95, 0.95, 2.1, 44), 0, 1.75, 0).add(m.paint, new THREE.SphereGeometry(0.95, 40, 12, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.4, 1), 0, 2.8, 0).add(m.grey, new THREE.CylinderGeometry(0.97, 0.9, 0.2, 44), 0, 0.66, 0).add(ring.m, new THREE.CylinderGeometry(0.965, 0.965, 0.09, 44), 0, 1.05, 0);
  for (const y of [0.97, 1.13, 2.4]) k.add(m.dark, new THREE.TorusGeometry(0.965, 0.02, 8, 50).rotateX(Math.PI / 2), 0, y, 0);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; k.rod(m.steel, V(Math.sin(a) * 0.8, 0.75, Math.cos(a) * 0.8), V(Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05), 0.05).add(m.dark, slab(0.3, 0.05, 0.3, 0.02), Math.sin(a) * 1.05, 0.03, Math.cos(a) * 1.05); }
  k.hose(m.dark, [[0.5, 0.7, 0.3], [0.7, 0.3, 0.9], [1.6, 0.06, 1.3], [2.6, 0.04, 0.6]], 0.045).add(m.orange, slab(0.5, 0.34, 0.03, 0.01), 0, 2.1, 0.95);
  return { group: k.build(), ring };
}
/** The mast that talks to Earth. */
export function dish() {
  const m = stuff();
  const lamp = shiner('#ff3a18', 14);
  const k = new Kit();
  k.rod(m.steel, V(0, 0, 0), V(0, 5.2, 0), 0.06, 0.04).add(m.dark, new THREE.CylinderGeometry(0.3, 0.36, 0.12, 20), 0, 0.05, 0);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.rod(m.steel, V(0, 3.4, 0), V(Math.sin(a) * 1.8, 0, Math.cos(a) * 1.8), 0.012, 0.012, 5); }
  k.add(m.paint, new THREE.SphereGeometry(0.9, 34, 10, 0, 6.2832, 0, 0.86).rotateX(Math.PI).translate(0, 0.9, 0), 0.1, 4.5, 0, 0.7, 0.9).rod(m.steel, V(0, 4.5, 0), V(0.5, 5.1, 0.4), 0.02).add(lamp.m, new THREE.SphereGeometry(0.06, 14, 10), 0, 5.3, 0);
  return { group: k.build(), lamp };
}
