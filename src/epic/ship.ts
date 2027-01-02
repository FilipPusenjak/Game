// The ships that settle Mars. Fifty-eight metres high, built to be used and not to be looked at.
import * as THREE from 'three';
import { U, swap, weather } from './air';
import { Kit, slab, worn } from './hardware';
import { clamp, dice, mix, smooth } from './noise';
import { metal } from './paints';

const TAU = Math.PI * 2;
/** How broad the hull is at every height, from the engines up to the nose. */
const LINE: [number, number][] = [[6.2, 5.75], [6.9, 6.05], [7.4, 6.1], [34.5, 6.1], [36, 6.06], [41, 5.72], [45.5, 5.02], [49.5, 3.98], [52.8, 2.72], [55, 1.6], [56.2, 0.85], [56.7, 0.3], [56.8, 0.001]];
export const BROAD = 6.1;
export function radius(y: number) {
  if (y <= LINE[0][0]) return LINE[0][1];
  for (let i = 1; i < LINE.length; i++) if (y <= LINE[i][0]) {
    const [p0, p1, p2, p3] = [LINE[Math.max(0, i - 2)], LINE[i - 1], LINE[i], LINE[Math.min(LINE.length - 1, i + 1)]];
    if (i < 4 || i > 10) return mix(p1[1], p2[1], (y - p1[0]) / (p2[0] - p1[0]));
    const t = (y - p1[0]) / (p2[0] - p1[0]);
    const h = p2[0] - p1[0];
    const [m1, m2] = [((p2[1] - p0[1]) / (p2[0] - p0[0])) * h, ((p3[1] - p1[1]) / (p3[0] - p1[0])) * h];
    return (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (-2 * t ** 3 + 3 * t * t) * p2[1] + (t ** 3 - t * t) * m2;
  }
  return 0;
}

/** Letters and marks, drawn flat and then laid around the hull. Red is how much paint there is, green how bright it is, blue whether it is orange. */
function marks(number: string, name: string) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 2048];
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 2048);
  g.textAlign = 'center';
  g.fillStyle = 'rgb(255,0,0)';
  g.font = '900 430px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  g.save(); g.translate(512, 470); g.scale(0.82, 1.15); g.fillText(number, 0, 0); g.restore();
  g.save(); g.translate(512, 600); g.font = '700 62px "Helvetica Neue", Arial, sans-serif'; g.letterSpacing = '22px'; g.fillText(name, 11, 0); g.restore();
  g.fillRect(232, 640, 560, 7);
  g.font = '500 25px "Helvetica Neue", Arial, sans-serif'; g.letterSpacing = '8px';
  g.fillText('MARS SETTLEMENT FLEET', 516, 688);
  // A band of warning stripes and small words of the kind that nobody ever reads.
  g.letterSpacing = '2px'; g.font = '600 20px Arial, sans-serif';
  for (const [x, y, t] of [[190, 1120, 'RESCUE'], [820, 1120, 'NO STEP'], [200, 1500, 'LOX VENT'], [800, 1480, 'KEEP CLEAR 300 M'], [512, 1800, 'HOIST POINT']] as const) { g.fillText(t, x, y); g.fillRect(x - 46, y + 10, 92, 3); }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.flipY = true;
  return t;
}

/** Plates on the sunny side, black tiles on the side that meets the fire. */
const HULL = /* glsl */`
  varying vec3 vOwn; uniform sampler2D uPat; uniform sampler2D uMarks; uniform vec4 uState; uniform vec2 uTorn; vec3 hN; float hRough; float hMetal; float hGlow;
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n21(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float wet(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += n21(p) * a; p = p * 2.03 + 5.1; a *= 0.5; } return s; }
  float lineAt(float d, float wide, float px) { return (1.0 - smoothstep(wide, wide + px, d)) * min(1.0, wide * 2.5 / max(px, 0.0001)); }
  vec3 heatOf(float h) { return vec3(1.0, 0.24, 0.045) * smoothstep(0.02, 0.45, h) * 2.2 + vec3(1.0, 0.62, 0.22) * smoothstep(0.35, 0.8, h) * 9.0 + vec3(1.0, 0.9, 0.7) * smoothstep(0.75, 1.1, h) * 22.0; }
  vec3 hull(vec3 n) {
    if (vOwn.z > 0.0 && abs(vOwn.x) < 2.2 && abs(vOwn.y - 12.4) < 2.5) discard;
    float tear = (n21(vec2(atan(vOwn.x, vOwn.z) * 5.0, vOwn.y * 0.35)) - 0.5) * 5.0 + (n21(vec2(atan(vOwn.x, vOwn.z) * 23.0, vOwn.y)) - 0.5) * 1.3; if (vOwn.y < uTorn.x + tear || vOwn.y > uTorn.y + tear) discard;
    float a = atan(vOwn.x, vOwn.z); float s = a * ${BROAD.toFixed(2)}; float y = vOwn.y; vec2 p = vec2(s, y); float px = max(length(fwidth(vOwn)) * 0.8, 0.0006);
    vec4 t = texture2D(uPat, p / 3.7); vec4 b = texture2D(uPat, p / vec2(13.0, 21.0) + 0.3);
    vec3 side = normalize(vec3(cos(a), 0.0, -sin(a))); vec3 bend = vec3(0.0);
    // Where the tiles begin. The edge climbs in steps, as tiles do.
    vec2 ti = vec2(0.46, 0.4); float row = floor(y / ti.y); float edge = ${(BROAD * 1.5).toFixed(2)} + smoothstep(36.0, 52.0, y) * 2.6;
    float col = floor(s / ti.x + 0.5 * mod(row, 2.0)); float mid = (col + 0.5 - 0.5 * mod(row, 2.0)) * ti.x;
    float dark = step(edge, abs(mid));
    vec3 c; float streak = wet(vec2(s * 2.3, y * 0.05)) ;
    if (dark > 0.5) {
      vec2 f = vec2(fract(s / ti.x + 0.5 * mod(row, 2.0)), fract(y / ti.y)) * ti; float d = min(min(f.x, ti.x - f.x), min(f.y, ti.y - f.y)); float id = h21(vec2(col, row));
      c = mix(vec3(0.018, 0.018, 0.02), vec3(0.05, 0.048, 0.046), id * id) ; c = mix(c, vec3(0.13, 0.12, 0.11), step(0.985, h21(vec2(row, col + 9.0))));
      // The fire has burnt the lower tiles grey and white.
      c = mix(c, vec3(0.17, 0.155, 0.145), smoothstep(0.35, 0.95, streak * 0.9 + b.a * 0.4) * 0.5);
      float gap = lineAt(d, 0.006, px); c *= 1.0 - 0.8 * gap; hRough = 0.62 + id * 0.25; hMetal = 0.0; bend += side * (id - 0.5) * 0.035 + vec3(0.0, (h21(vec2(col + 3.0, row)) - 0.5) * 0.035, 0.0);
    } else {
      float band = floor(y / 2.75); vec2 size = vec2(h21(vec2(band, 3.0)) > 0.45 ? 3.194 : 2.13, 2.75); float shift = h21(vec2(band, 1.0)) * size.x;
      vec2 k = vec2(floor((s + shift) / size.x), band); vec2 f = vec2(fract((s + shift) / size.x), fract(y / 2.75)) * size; float d = min(min(f.x, size.x - f.x), min(f.y, size.y - f.y)); float id = h21(k);
      c = mix(vec3(0.5, 0.495, 0.48), vec3(0.6, 0.595, 0.575), id); hRough = 0.46 + 0.16 * id; hMetal = 0.0;
      // Some plates have never been painted.
      float raw = step(0.93, h21(k + 11.0)); c = mix(c, vec3(0.46, 0.45, 0.435), raw); hMetal = raw * 0.9; hRough = mix(hRough, 0.36, raw);
      float seam = lineAt(d, 0.011, px); float rivet = lineAt(length(vec2(fract(f.x / 0.165) - 0.5, (min(f.y, size.y - f.y) - 0.075) / 0.165)) * 0.165, 0.011, px) + lineAt(length(vec2(fract(f.y / 0.165) - 0.5, (min(f.x, size.x - f.x) - 0.075) / 0.165)) * 0.165, 0.011, px);
      // Ribs press through from inside, a little.
      bend += side * (sin(s * 11.8) * 0.018 + (b.r - 0.5) * 0.1) + vec3(0.0, (b.g - 0.5) * 0.1, 0.0);
      vec2 m = vec2(s / 8.4 + 0.5, (y - 17.2) / 16.8); vec3 mk = m.x > 0.0 && m.x < 1.0 && m.y > 0.0 && m.y < 1.0 ? texture2D(uMarks, m).rgb : vec3(0.0);
      c = mix(c, vec3(0.035, 0.036, 0.04), mk.r * 0.93 * smoothstep(0.86, 0.7, t.a * 0.5 + b.a * 0.5)); hMetal *= 1.0 - mk.r;
      // One orange band: whoever is lost in a storm looks for that.
      float ob = step(abs(y - 36.3), 0.34) + step(abs(y - 35.55), 0.1); c = mix(c, vec3(0.48, 0.13, 0.03), ob * 0.94);
      vec4 t2 = texture2D(uPat, p / 1.37 + 0.6); float chip = smoothstep(0.74, 0.8, t2.a * 0.5 + b.a * 0.34 + t.a * 0.16 + (t2.b - 0.5) * 0.35 + seam * 0.12) * (1.0 - raw); c = mix(c, vec3(0.2, 0.19, 0.18), chip * 0.75); hMetal = mix(hMetal, 0.7, chip * 0.6);
      c *= (1.0 - 0.7 * seam) * (1.0 - 0.35 * clamp(rivet, 0.0, 1.0));
      // Dirt runs down from the joints.
      float run = smoothstep(0.52, 0.85, wet(vec2(s * 5.0, y * 0.12 + band))) * smoothstep(size.y, 0.0, size.y - f.y); c *= 1.0 - 0.42 * run;
      c = mix(c, vec3(0.1, 0.088, 0.08), smoothstep(0.5, 0.82, streak) * 0.4);
    }
    bend += side * (t.r - 0.5) * 0.14 + vec3(0.0, (t.g - 0.5) * 0.14, 0.0);
    // Soot from its own engines, and dust from the landing.
    float soot = smoothstep(15.0, 6.0, y + (streak - 0.5) * 9.0); c = mix(c, vec3(0.03, 0.026, 0.024), soot * 0.72);
    float dust = smoothstep(24.0, 4.0, y + (b.a - 0.5) * 20.0) * (0.3 + 0.6 * t.b) * uState.x + 0.1 * b.a * uState.x; c = mix(c, vec3(0.33, 0.18, 0.1), clamp(dust, 0.0, 0.8) * 0.62);
    hRough = mix(hRough, 0.95, clamp(dust + soot * 0.6, 0.0, 1.0)); hMetal *= 1.0 - clamp(dust + soot, 0.0, 1.0);
    hN = bend * exp(-length(vAt - cameraPosition) / 260.0) ; hGlow = dark * smoothstep(1.2, 3.1, abs(a)) * (0.72 + 0.42 * h21(vec2(col, row)) * step(0.5, dark)) ;
    return c;
  }`;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const round = (a: number, r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r);

export class Ship {
  group = new THREE.Group();
  /** how hot the dark side is, 0 to 1 */
  heat = { value: new THREE.Vector4(1, 0, 0, 0) };
  lights: THREE.Object3D[] = [];
  /** how many decks still have light, from the top down */
  decks = { value: 5 };
  /** the hoist, and the closed door that is there without it */
  private hoist?: THREE.Object3D;
  private door?: THREE.Object3D;
  /** opens the great door and swings the hoist out */
  open(on: boolean) { if (this.hoist && this.door) { this.hoist.visible = on; this.door.visible = !on; } }
  /** legs that can fold, if somebody asked for them */
  private legs: THREE.Group[] = [];
  /** 0 is folded against the hull, 1 stands */
  stand(t: number) { for (const g of this.legs) { g.visible = t > 0.01; (g.children[0] as THREE.Group).rotation.x = -(1 - t) * 2.3; } }
  constructor(number = '01', name = 'PERSEVERE', o: { legs?: boolean | 'fold'; lamps?: boolean; dust?: number; part?: [number, number] } = {}) {
    const legs = o.legs ?? true;
    const [from, to] = o.part ?? [-99, 99];
    const torn = { value: new THREE.Vector2(from, to) };
    this.heat.value.x = o.dust ?? 1;
    const state = this.heat;
    const hullM = weather(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), s => {
      Object.assign(s.uniforms, { uPat: { value: metal() }, uMarks: { value: marks(number, name) }, uState: state, uTorn: torn }, U);
      s.vertexShader = swap(s.vertexShader, 'void main() {', 'varying vec3 vOwn;\nvoid main() {\n vOwn = position;');
      s.fragmentShader = swap(s.fragmentShader, 'void main() {', `${HULL}\nvoid main() {`);
      s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', 'diffuseColor.rgb = hull(normalize(vNormal)); if (!gl_FrontFacing) diffuseColor.rgb *= 0.25;');
      s.fragmentShader = swap(s.fragmentShader, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(hRough, 0.05, 1.0);');
      s.fragmentShader = swap(s.fragmentShader, '#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(hMetal, 0.0, 1.0);');
      s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(modelViewM) * hN);'.replace('mat3(modelViewM)', 'vM'));
      s.fragmentShader = swap(s.fragmentShader, '#include <emissivemap_fragment>', 'totalEmissiveRadiance += heatOf(uState.y * hGlow);');
      s.fragmentShader = swap(s.fragmentShader, '#include <common>', '#include <common>\nvarying mat3 vM;');
      s.vertexShader = swap(s.vertexShader, 'void main() {', 'varying mat3 vM;\nvoid main() {\n vM = mat3(modelViewMatrix);');
    }, 'hull');
    const paint = worn({ color: '#a9a69e', rough: 0.5, grain: 1.9, deep: 0.12, dust: 0.4, chips: 0.9 });
    const room = worn({ color: '#8f8a80', rough: 0.7, grain: 2, deep: 0.1, dust: 0.1, plates: [1.1, 1.25], glow: '#b98a5a', glowing: o.lamps === false ? 0.02 : 0.16 });
    const white = worn({ color: '#a9a69e', rough: 0.5, grain: 2.6, deep: 0.16, dust: 0.4, chips: 0.9, plates: [1.7, 1.2] });
    const dark = worn({ color: '#26262a', rough: 0.62, grain: 2, deep: 0.2, dust: 0.45, chips: 0.35 });
    const tile = worn({ color: '#1b1b1d', rough: 0.72, grain: 2, deep: 0.1, dust: 0.25, plates: [0.46, 0.4] });
    const steel = worn({ color: '#8d8a86', rough: 0.34, metal: 1, grain: 1.6, deep: 0.16, dust: 0.3 });
    const burnt = worn({ color: '#5d4f46', rough: 0.42, metal: 1, grain: 1.2, deep: 0.16, dust: 0.1, side: THREE.DoubleSide });
    const orange = worn({ color: '#9c3a12', rough: 0.55, grain: 1.4, deep: 0.14, dust: 0.4, chips: 0.9 });
    const window_ = worn({ color: '#0a0d10', rough: 0.06, metal: 0.4, dust: 0.1, deep: 0.01, glow: '#ffb870', glowing: o.lamps === false ? 0.03 : 0.85 });
    const lamp = worn({ color: '#fff', rough: 0.3, dust: 0, glow: '#ffe2b8', glowing: 16 });

    for (const m of [window_, lamp, room]) {
      const before = m.onBeforeCompile;
      m.onBeforeCompile = (s, r) => {
        before.call(m, s, r);
        s.uniforms.uDecks = this.decks;
        s.fragmentShader = swap(s.fragmentShader, 'void main() {', 'uniform float uDecks;\nvoid main() {');
        s.fragmentShader = swap(s.fragmentShader, '#include <emissivemap_fragment>', 'float deck = vOwn.y < 21.0 ? 0.0 : vOwn.y < 28.0 ? 1.0 : vOwn.y < 36.0 ? 2.0 : vOwn.y < 40.0 ? 3.0 : 4.0; totalEmissiveRadiance *= step(5.0 - uDecks, deck + 0.01);');
      };
      const key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => `${key} decks`;
    }
    // The hull itself
    const pts: THREE.Vector2[] = [];
    for (let y = 6.2; y < 56.8; y += y < 34 ? 0.9 : 0.28) pts.push(new THREE.Vector2(radius(y), y));
    pts.push(new THREE.Vector2(0.0001, 56.8));
    const hull = new THREE.Mesh(new THREE.LatheGeometry(pts, 192), hullM);
    hull.castShadow = hull.receiveShadow = true;
    this.group.add(hull);
    const k = new Kit();
    if (o.part) k.only = (x, y) => y > from + 2.6 && y < to - 2.6;
    const r = dice(5);
    // Skirt with ribs, the frame that carries the engines, and nine bells
    k.add(dark, new THREE.CylinderGeometry(5.6, 5.3, 1.1, 64, 1, true), 0, 5.9, 0).add(dark, new THREE.CylinderGeometry(5.75, 5.75, 0.25, 64), 0, 6.35, 0);
    for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; const p = round(a, 5.72, 6.7); k.add(steel, slab(0.16, 1.7, 0.22, 0.03), p.x, p.y, p.z, 0, a); }
    const bell = (big: number) => new THREE.LatheGeometry(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return new THREE.Vector2((0.24 + 0.86 * Math.pow(t, 0.62)) * big, -t * 2.35 * big); }), 40);
    for (let i = 0; i < 9; i++) {
      const a = i < 3 ? (i / 3) * TAU : ((i - 3) / 6) * TAU + 0.3;
      const p = round(a, i < 3 ? 1.45 : 3.95, 5.9);
      k.add(burnt, bell(1.12), p.x, p.y, p.z).add(steel, new THREE.CylinderGeometry(0.34, 0.42, 1.2, 20), p.x, p.y + 0.3, p.z);
      for (let j = 0; j < 5; j++) k.add(steel, new THREE.TorusGeometry(0.62 + j * 0.13, 0.03, 6, 36), p.x, p.y - 0.55 - j * 0.42, p.z, Math.PI / 2);
      k.rod(steel, V(p.x, 6.4, p.z), V(p.x * 0.72, 7.2, p.z * 0.72 + 0.5), 0.07);
    }
    // Six legs that fold out
    const main = k;
    for (let i = 0; i < 6 && legs; i++) {
      const fold = legs === 'fold';
      const k = fold ? new Kit() : main;
      const turn = (i / 6) * TAU + TAU / 12;
      const a = fold ? 0 : turn;
      const [side, out] = [V(Math.cos(a), 0, -Math.sin(a)), V(Math.sin(a), 0, Math.cos(a))];
      const at = (o1: number, y: number, s: number) => out.clone().multiplyScalar(o1).addScaledVector(side, s).setY(y);
      const foot = at(11.6, 0.62, 0);
      for (const s of [-1, 1]) {
        k.rod(paint, at(5.9, 7.6, s * 1.15), at(8.9, 3.75, s * 0.42), 0.3, 0.27, 20).rod(steel, at(8.6, 4.1, s * 0.46), at(11.3, 0.95, s * 0.14), 0.19, 0.17, 18);
        k.add(dark, new THREE.SphereGeometry(0.42, 18, 12), at(5.9, 7.6, s * 1.15).x, 7.6, at(5.9, 7.6, s * 1.15).z);
        k.rod(steel, at(7.6, 5.4, s * 0.75), at(7.9, 5.0, -s * 0.72), 0.06);
      }
      k.rod(paint, at(5.95, 14.6, 0), at(8.1, 8.4, 0), 0.34, 0.34, 22).rod(steel, at(8.0, 8.7, 0), at(10.9, 1.35, 0), 0.2, 0.2, 18).rod(orange, at(7.9, 9.0, 0), at(8.18, 8.2, 0), 0.4, 0.4, 22);
      const fix = (y: number, o1: number) => { const p = round(turn, o1, y); return [p.x, y, p.z, 0, turn] as const; };
      main.add(dark, slab(1.5, 1.9, 0.7, 0.12), ...fix(14.6, 6.1));
      main.add(dark, slab(3.0, 1.5, 0.7, 0.14), ...fix(7.7, 5.95));
      // The long door that covered the leg on the way
      const cover = new THREE.Matrix4().compose(round(turn, 6.28, 10.9), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), V(1, 1, 1));
      main.put(i === 3 || i === 2 ? tile : white, slab(2.0, 5.2, 0.34, 0.1), cover);
      k.rod(dark, V(foot.x, 0.95, foot.z), V(foot.x, 0.35, foot.z), 0.34, 0.55, 20).add(steel, new THREE.CylinderGeometry(1.15, 1.45, 0.3, 32), foot.x, 0.24, foot.z).add(dark, new THREE.CylinderGeometry(1.45, 1.4, 0.16, 32), foot.x, 0.05, foot.z);
      k.hose(dark, [[at(6.2, 9.4, 0.5).x, 9.4, at(6.2, 9.4, 0.5).z], [at(7.6, 7.4, 0.62).x, 7.2, at(7.6, 7.4, 0.62).z], [at(9.3, 4.6, 0.4).x, 4.5, at(9.3, 4.6, 0.4).z], [foot.x * 0.97, 1.2, foot.z * 0.97]], 0.05, 30);
      if (fold) { const g = new THREE.Group(); const hinge = new THREE.Group(); const body = k.build(); body.position.set(0, -7.6, -5.9); hinge.position.set(0, 7.6, 5.9); hinge.add(body); g.add(hinge); g.rotation.y = turn; this.legs.push(g); this.group.add(g); }
    }
    // Two fins that steer in thin air, on the edge between white and black
    for (const s of [-1, 1]) {
      const a = s * 1.5;
      const shape = new THREE.Shape([[0, 0], [2.7, 1.5], [3.0, 5.2], [1.4, 8.6], [0, 9.2]].map(p => new THREE.Vector2(...(p as [number, number]))));
      const fin = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2 });
      for (const [y, size] of [[17.5, 1.15], [39, 0.78]]) {
        const p = round(a, radius(y + 3) - 0.35, y);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a - Math.PI / 2, y > 30 ? 0.12 : 0, 'YXZ'));
        k.put(tile, fin, new THREE.Matrix4().compose(p, q, V(size, size, size)));
        k.rod(steel, round(a, radius(y) + 0.1, y - 0.4), round(a, radius(y + 9.4 * size) + 0.1, y + 9.4 * size), 0.33);
      }
    }
    // A long box for cables and pipes, and everything small that a ship needs on its skin
    for (const a of [-0.62, 1.12]) for (let y = 8.5; y < 35; y += 2.75) { const p = round(a, 6.16, y + 1.35); k.add(white, slab(0.62, 2.66, 0.42, 0.07), p.x, p.y, p.z, 0, a); }
    for (let i = 0; i < 46; i++) {
      const a = (r() * 2 - 1) * 1.35;
      const y = 8 + r() * 30;
      if (Math.abs(a) < 0.7 && y > 9) continue;
      const p = round(a, radius(y) + 0.04, y);
      const kind = r();
      if (kind < 0.55) k.add(kind < 0.3 ? white : dark, slab(0.35 + r() * 0.9, 0.3 + r() * 1.0, 0.16 + r() * 0.2, 0.04), p.x, p.y, p.z, 0, a);
      else if (kind < 0.8) { const b = a + 0.02; k.hose(steel, [[round(b, 6.16, y).x, y, round(b, 6.16, y).z], [round(b, 6.2, y + 1).x, y + 1, round(b, 6.2, y + 1).z], [round(b + 0.05, 6.18, y + 2.2).x, y + 2.2, round(b + 0.05, 6.18, y + 2.2).z]], 0.045); }
      else k.add(steel, new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18), p.x, p.y, p.z, Math.PI / 2, a);
    }
    // Small engines that turn the ship: four groups at the nose, four below
    for (const y of [44, 11.4]) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; const p = round(a, radius(y) + 0.02, y); k.add(dark, slab(1.3, 1.1, 0.4, 0.12), p.x, p.y, p.z, y > 40 ? -0.15 : 0, a); for (const [u, v] of [[-0.3, 0.2], [0.3, 0.2], [-0.3, -0.25], [0.3, -0.25]]) { const q = p.clone().addScaledVector(V(Math.cos(a), 0, -Math.sin(a)), u); k.add(steel, new THREE.CylinderGeometry(0.15, 0.08, 0.3, 14, 1, true), q.x + Math.sin(a) * 0.25, q.y + v, q.z + Math.cos(a) * 0.25, Math.PI / 2, a); } }
    // The crew's windows: a row of narrow ones, and the bridge above
    for (let i = -5; i <= 5; i++) for (const [y, w, h, every] of [[38.4, 0.52, 0.82, 0.19], [41.7, 0.52, 0.82, 0.2]] as const) { if (y > 40 && Math.abs(i) > 4) continue; const a = i * every; const p = round(a, radius(y) + 0.02, y); const lean = -Math.atan((radius(y - 0.5) - radius(y + 0.5)) / 1); k.add(dark, slab(w + 0.26, h + 0.26, 0.16, 0.05), p.x, p.y, p.z, lean, a); const q = round(a, radius(y) + 0.08, y); k.add((i * 7 + Math.round(y)) % 4 ? window_ : dark, slab(w, h, 0.08, 0.03), q.x, q.y, q.z, lean, a); }
    for (let i = -2; i <= 2; i++) { const y = 46.2; const a = i * 0.27; const p = round(a, radius(y) + 0.02, y); const lean = -Math.atan(radius(y - 0.5) - radius(y + 0.5)); k.add(dark, slab(1.34, 1.5, 0.2, 0.08), p.x, p.y, p.z, lean, a); const q = round(a, radius(y) + 0.12, y); k.add(window_, slab(1.08, 1.2, 0.08, 0.04), q.x, q.y, q.z, lean, a); }
    // More decks lower down, to both sides of the name
    for (const y of [24.5, 31.5]) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = s * (0.86 + i * 0.13); if (Math.abs(a - 1.12) < 0.06) continue; const p = round(a, radius(y) + 0.02, y); k.add(dark, slab(0.62, 0.92, 0.16, 0.05), p.x, p.y, p.z, 0, a); const q = round(a, radius(y) + 0.1, y); k.add(window_, slab(0.42, 0.72, 0.08, 0.03), q.x, q.y, q.z, 0, a); }
    // The great door, with the hoist that lets everything down
    for (const s of [-1, 1]) k.add(dark, slab(0.42, 5.9, 0.9, 0.08), s * 2.4, 12.4, 5.62).add(orange, slab(0.14, 5.4, 0.12, 0.03), s * 2.4, 12.4, 6.1);
    for (const s of [-1, 1]) k.add(dark, slab(5.2, 0.44, 1.0, 0.08), 0, 12.4 + s * 2.7, 5.62);
    k.add(room, slab(4.5, 0.1, 6, 0.02), 0, 9.95, 2.8).add(room, slab(4.5, 0.1, 6, 0.02), 0, 14.9, 2.8).add(room, slab(4.5, 5, 0.1, 0.02), 0, 12.4, -0.1);
    for (const s of [-1, 1]) { k.add(room, slab(0.1, 5, 6, 0.02), s * 2.25, 12.4, 2.8); for (let z = 0.6; z < 5.6; z += 1.2) k.add(dark, slab(0.12, 5, 0.16, 0.02), s * 2.16, 12.4, z); }
    for (const z of [1.2, 3.2]) if (o.lamps !== false) k.add(lamp, slab(2.6, 0.05, 0.1, 0.01), 0, 14.82, z);
    k.add(paint, slab(1.5, 1.5, 1.6, 0.06), -1.2, 10.75, 1.6).add(orange, slab(1.4, 1.1, 1.3, 0.06), 1.3, 10.55, 1.3).add(dark, slab(1.2, 1.2, 1.2, 0.06), 1.3, 11.72, 1.2);
    const h = legs === 'fold' ? new Kit() : k;
    const shut = legs === 'fold' ? new Kit() : k;
    if (legs !== true) { shut.add(paint, slab(4.5, 5.0, 0.24, 0.06), 0, 12.4, 5.86); for (let i = 0; i < 5; i++) shut.add(dark, slab(4.3, 0.07, 0.1, 0.02), 0, 10.6 + i * 0.9, 5.97); for (const s of [-1, 1]) shut.add(orange, slab(0.1, 4.6, 0.08, 0.02), s * 2.0, 12.4, 5.98); }
    if (legs) for (const s of [-1, 1]) { h.rod(paint, V(s * 2.5, 15.7, 5.6), V(s * 2.5, 15.7, 10.2), 0.16, 0.16).rod(paint, V(s * 2.5, 17.3, 5.8), V(s * 2.5, 15.8, 9.9), 0.08); for (const x of [-0.05, 0.05]) h.rod(steel, V(s * 2.3 + x, 15.6, 9.4), V(s * 2.3 + x, 2.35, 9.4), 0.022, 0.022, 6); }
    if (legs) h.rod(paint, V(-2.7, 15.7, 9.4), V(2.7, 15.7, 9.4), 0.14).add(orange, slab(1.1, 0.7, 0.8, 0.08), 0, 15.9, 9.4);
    if (legs) h.add(dark, slab(5.0, 0.22, 3.0, 0.05), 0, 2.2, 9.4).add(steel, slab(4.9, 0.05, 2.9, 0.02), 0, 2.34, 9.4);
    if (legs) for (const [x, z] of [[-2.45, 8], [2.45, 8], [-2.45, 10.85], [2.45, 10.85]]) h.rod(orange, V(x, 2.3, z), V(x, 3.4, z), 0.045);
    if (legs) for (const z of [8, 10.85]) h.rod(orange, V(-2.45, 3.4, z), V(2.45, 3.4, z), 0.035);
    if (legs === 'fold') { this.hoist = h.build(); this.door = shut.build(); this.group.add(this.hoist, this.door); this.open(false); }
    // Lamps
    if (o.lamps !== false) {
      for (const [x, y, z] of [[-3.1, 15.9, 6.2], [3.1, 15.9, 6.2]]) { k.add(dark, slab(0.7, 0.4, 0.5, 0.06), x, y, z, 0.5).add(lamp, slab(0.56, 0.26, 0.06, 0.02), x, y - 0.12, z + 0.24, 0.5); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const p = round(a, 5.9, 5.6); k.add(lamp, new THREE.SphereGeometry(0.1, 10, 8), p.x, p.y, p.z); }
    }
    // Aerials on the nose
    k.rod(steel, V(0.3, 56.3, 0.2), V(0.35, 59.2, 0.2), 0.05, 0.015, 8).rod(steel, V(-0.4, 56.2, 0), V(-0.45, 58, 0), 0.04, 0.015, 8);
    if (o.part) {
      // What one sees through the torn end: frames, decks, pipes and cables.
      k.only = undefined;
      for (let y = Math.max(8, from - 0.8); y < Math.min(52, to + 1); y += 1.35) k.add(steel, new THREE.TorusGeometry(radius(y) - 0.2, 0.11, 6, 72), 0, y, 0, Math.PI / 2);
      for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; const [y0, y1] = [Math.max(7, from - r() * 2.2), Math.min(50, to + r() * 2.2)]; k.rod(steel, round(a, radius(y0) - 0.14, y0), round(a, radius(y1) - 0.14, y1), 0.055, 0.055, 6); }
      for (let y = 10; y < 46; y += 3.3) if (y > from + 0.6 && y < to - 0.6) { k.add(room, new THREE.CylinderGeometry(radius(y) - 0.35, radius(y) - 0.35, 0.14, 48), 0, y, 0).add(dark, new THREE.CylinderGeometry(radius(y) - 0.35, radius(y) - 0.35, 0.3, 48), 0, y - 0.24, 0); for (let i = 0; i < 9; i++) { const a = r() * TAU; const p = round(a, 1.4 + r() * 3.2, y + 0.9); k.add(r() < 0.5 ? paint : dark, slab(0.7 + r() * 1.2, 1.4 + r() * 1.2, 0.6 + r(), 0.05), p.x, p.y, p.z, 0, a); } }
      const end = from > 0 ? from : to;
      const way = from > 0 ? -1 : 1;
      for (let i = 0; i < 46; i++) { const a = r() * TAU; const p = round(a, 1 + r() * 4.8, end - way * 1.5); k.hose(r() < 0.3 ? orange : dark, [[p.x, p.y, p.z], [p.x + r() - 0.5, p.y + way * (0.8 + r()), p.z + r() - 0.5], [p.x + (r() - 0.5) * 2, p.y + way * (1.5 + r() * 2), p.z + (r() - 0.5) * 2]], 0.02 + r() * 0.05, 12); }
      for (let i = 0; i < 26; i++) { const a = r() * TAU; const p = round(a, radius(end) + 0.1, end + way * (r() * 1.6 - 0.3)); k.add(r() < 0.6 ? paint : tile, slab(0.6 + r() * 1.5, 1 + r() * 2.2, 0.05, 0.01), p.x, p.y, p.z, way * (0.3 + r() * 0.9), a, (r() - 0.5) * 0.8); }
    }
    this.group.add(k.build());
  }
}
export { clamp, smooth };
