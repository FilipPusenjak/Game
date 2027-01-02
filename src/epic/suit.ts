// A person in a space suit, as tall and as broad as people are. The cloth is one skin over moving bones, and everything hard is fixed to them.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, worn } from './hardware';
import { clamp, mix, noise3, smooth } from './noise';
import { ball, both, box, can, cut, join, limb, skin, type P, type Shape } from './solid';

type V = [number, number, number];
/** Where the joints are while nobody moves. Left is +x, and the face looks to +z. */
const J = {
  hips: [0, 0.99, 0] as V, spine: [0, 1.12, 0.0] as V, chest: [0, 1.3, -0.005] as V, head: [0, 1.58, 0.0] as V,
  shoulder: [0.215, 1.485, -0.005] as V, elbow: [0.352, 1.228, -0.012] as V, wrist: [0.462, 0.992, 0.02] as V, tips: [0.53, 0.83, 0.05] as V,
  thigh: [0.1, 0.955, 0] as V, knee: [0.118, 0.535, 0.012] as V, ankle: [0.128, 0.118, -0.018] as V, toes: [0.142, 0.035, 0.15] as V,
};
export const BONES = ['hips', 'spine', 'chest', 'head', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'] as const;
export type Bone = (typeof BONES)[number];
const PARENT: Record<Bone, Bone | null> = { hips: null, spine: 'hips', chest: 'spine', head: 'chest', shoulderL: 'chest', elbowL: 'shoulderL', wristL: 'elbowL', shoulderR: 'chest', elbowR: 'shoulderR', wristR: 'elbowR', thighL: 'hips', kneeL: 'thighL', ankleL: 'kneeL', thighR: 'hips', kneeR: 'thighR', ankleR: 'kneeR' };
const jointOf = (b: Bone): V => { const s = b.endsWith('R') ? -1 : 1; const p = J[b.replace(/[LR]$/, '') as keyof typeof J]; return [p[0] * s, p[1], p[2]]; };

// ------------------------------------------------------------------ the cloth
const upper = limb(J.shoulder, J.elbow, 0.083, 0.066);
const lower = limb(J.elbow, J.wrist, 0.067, 0.05);
const thigh = limb(J.thigh, J.knee, 0.118, 0.084);
const shin = limb(J.knee, J.ankle, 0.085, 0.073);
/** Creases run around a limb, close together where it bends. */
function crease(x: number, y: number, z: number, s: number, long: number, bends: [number, number][], seed: number) {
  let near = 0.28;
  for (const [at, wide] of bends) near = Math.max(near, Math.exp(-(((s * long - at) / wide) ** 2)));
  const n = noise3(x * 7 + seed, y * 7, z * 7);
  const ring = Math.abs(noise3(s * long * 17 + n * 1.4 + seed, n * 1.2, seed));
  const small = Math.abs(noise3(x * 26 + seed, y * 34, z * 26));
  return near * ((0.42 - Math.min(0.42, ring)) * -0.02 + 0.0035) + Math.min(small, 0.3) * 0.006 - 0.001 + n * 0.005;
}
const torso: Shape = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ball([0, 1.375, -0.005], [0.205, 0.19, 0.142])(x, y, z);
  d = join(d, ball([0, 1.17, 0.002], [0.176, 0.16, 0.132])(x, y, z), 0.09);
  d = join(d, ball([0, 1.0, 0], [0.188, 0.125, 0.14])(x, y, z), 0.07);
  d = join(d, ball([0.14, 1.475, -0.008], [0.1, 0.082, 0.1])(ax, y, z), 0.07);
  d = join(d, can([0, 1.56, 0], 0.118, 0.04, 0.02)(x, y, z), 0.05);
  return d;
};
const sleeves: Shape = (x, y, z) => { const a = Math.abs(x); return join(upper.far(a, y, z), lower.far(a, y, z), 0.035); };
const legs: Shape = (x, y, z) => { const a = Math.abs(x); return join(thigh.far(a, y, z), shin.far(a, y, z), 0.04); };
const plainBody: Shape = (x, y, z) => join(join(torso(x, y, z), sleeves(x, y, z), 0.05), legs(x, y, z), 0.045);
const folds = (x: number, y: number, z: number) => {
  const a = Math.abs(x);
  const side = x > 0 ? 0 : 13;
  const [dt, ds, dl] = [torso(x, y, z), sleeves(x, y, z), legs(x, y, z)];
  if (ds < dt && ds < dl) { const u = upper.far(a, y, z) < lower.far(a, y, z); return u ? crease(x, y, z, clamp(upper.along(a, y, z)), upper.long, [[upper.long, 0.07], [0.02, 0.06]], side + 1) : crease(x, y, z, 1 + clamp(lower.along(a, y, z)) * (lower.long / upper.long), upper.long, [[upper.long, 0.07], [upper.long + lower.long, 0.05]], side + 1); }
  if (dl < dt) { const u = thigh.far(a, y, z) < shin.far(a, y, z); return 1.25 * (u ? crease(x, y, z, clamp(thigh.along(a, y, z)), thigh.long, [[thigh.long, 0.1], [0.03, 0.09]], side + 5) : crease(x, y, z, 1 + clamp(shin.along(a, y, z)) * (shin.long / thigh.long), thigh.long, [[thigh.long, 0.08], [thigh.long + shin.long - 0.02, 0.1]], side + 5)); }
  return crease(x, y, z, (1.6 - y) / 0.6, 0.6, [[0.43, 0.09]], 9) * 0.9;
};
const body: Shape = (x, y, z) => { const d = plainBody(x, y, z); return d > 0.06 || d < -0.06 ? d : d + folds(x, y, z); };

// ------------------------------------------------------------------ gloves and boots
const along = (a: V, b: V, t: number, o: V = [0, 0, 0]): V => [mix(a[0], b[0], t) + o[0], mix(a[1], b[1], t) + o[1], mix(a[2], b[2], t) + o[2]];
const fingers = [-0.033, -0.011, 0.011, 0.032].map((o, i) => {
  const long = [0.92, 1.03, 1.0, 0.84][i];
  const a = along(J.wrist, J.tips, 0.52, [0.004, 0, o]);
  const b = along(J.wrist, J.tips, 0.52 + 0.26 * long, [0.004, 0, o * 1.1]);
  const c = along(J.wrist, J.tips, 0.52 + 0.45 * long, [-0.016, -0.002, o * 1.08]);
  const e = along(J.wrist, J.tips, 0.52 + 0.56 * long, [-0.038, 0.002, o]);
  return [limb(a, b, 0.0155, 0.0145), limb(b, c, 0.0145, 0.0135), limb(c, e, 0.0135, 0.0115)];
});
const thumb = [limb(along(J.wrist, J.tips, 0.2, [-0.004, 0, 0.03]), along(J.wrist, J.tips, 0.46, [-0.014, 0, 0.062]), 0.019, 0.016), limb(along(J.wrist, J.tips, 0.46, [-0.014, 0, 0.062]), along(J.wrist, J.tips, 0.68, [-0.028, 0, 0.066]), 0.016, 0.0125)];
const palm = limb(along(J.wrist, J.tips, 0.18), along(J.wrist, J.tips, 0.5), 0.032, 0.036);
const cuff = limb(along(J.elbow, J.wrist, 0.74), along(J.wrist, J.tips, 0.1), 0.062, 0.046);
const gloves: Shape = (x, y, z) => {
  const a = Math.abs(x);
  let d = join(palm.far(a, y, z), ball(along(J.wrist, J.tips, 0.36), [0.026, 0.062, 0.05])(a, y, z), 0.03);
  for (const f of fingers) { let k = 1; for (const s of f) k = join(k, s.far(a, y, z), 0.006); d = join(d, k, 0.011); }
  let t = 1; for (const s of thumb) t = join(t, s.far(a, y, z), 0.01);
  d = join(d, t, 0.018);
  const c = Math.max(cuff.far(a, y, z), cuff.along(a, y, z) - 1.0, -cuff.along(a, y, z));
  const ribs = Math.sin(cuff.along(a, y, z) * 40) * 0.0016;
  return join(d, c + ribs, 0.02) + noise3(x * 30, y * 30, z * 30) * 0.0016;
};
/** Hands for somebody who is far away. */
const mittens: Shape = (x, y, z) => { const a = Math.abs(x); return join(join(palm.far(a, y, z), ball(along(J.wrist, J.tips, 0.5), [0.03, 0.09, 0.055])(a, y, z), 0.03), Math.max(cuff.far(a, y, z), cuff.along(a, y, z) - 1.0, -cuff.along(a, y, z)), 0.02); };
const boots: Shape = (x0, y, z) => {
  const x = Math.abs(x0) - 0.13;
  // Seen from above a boot is a long drop: narrow heel, broad ball, round toe.
  const t = clamp((z + 0.105) / 0.3);
  const wide = mix(0.041, 0.055, smooth(0.15, 0.7, t));
  const outline = (w: number) => { const c = clamp(z, -0.062, 0.135); return Math.hypot(x, (z - c) * 1.05) - w * (1 - 0.1 * smooth(0.135, 0.19, z)); };
  const top = mix(0.15, 0.078, smooth(0.3, 0.78, t));
  const foot = both(outline(wide), y - top, 0.075);
  const shaft = both(Math.hypot(x, z + 0.018) - 0.079, Math.abs(y - 0.19) - 0.115, 0.012) + Math.sin(y * 120) * 0.0009;
  let d = join(foot, shaft, 0.045);
  // The sole stands out, and has grooves.
  const sole = both(outline(wide + 0.009), Math.abs(y - 0.017) - 0.017, 0.008);
  const groove = Math.abs(((z * 1 + 10) % 0.032) - 0.016) - 0.005;
  d = Math.min(d, cut(sole, Math.max(groove, y - 0.012), 0.003));
  const strap = both(join(foot, shaft, 0.045) - 0.007, Math.min(Math.abs(y - 0.245) - 0.014, Math.abs(z - 0.055 - (y - 0.09) * 0.5) - 0.013), 0.004);
  return Math.min(d, strap);
};

// ------------------------------------------------------------------ everything that lies tightly on the cloth
const on = (thick: number, where: Shape): Shape => (x, y, z) => { const d = plainBody(x, y, z); return d > 0.07 ? d : both(d - thick, where(x, y, z), 0.006); };
const knees = on(0.02, (x, y, z) => { const a = Math.abs(x); const d = box([0.119, 0.53, 0.09], [0.056, 0.082, 0.07], 0.04)(a, y, z); return cut(d, Math.abs(Math.abs(y - 0.53) - 0.028) - 0.0035, 0.004); });
const elbows = on(0.016, (x, y, z) => box([0.358, 1.232, -0.08], [0.036, 0.055, 0.05], 0.028)(Math.abs(x), y, z));
const straps = on(0.013, (x, y, z) => {
  const a = Math.abs(x);
  let d = Math.max(Math.abs(a - 0.118 - (1.4 - y) * 0.06) - 0.023, 1.17 - y);
  d = Math.min(d, Math.max(Math.abs(y - 1.075) - 0.024, a - 0.21));
  d = Math.min(d, Math.max(Math.abs(y - 0.8 + (a - 0.1) * 0.18) - 0.017, a - 0.26, 0.02 - a));
  d = Math.min(d, Math.max(Math.abs(y - 1.27) - 0.014, a - 0.2));
  return d;
});
const pouches: Shape = (x, y, z) => Math.min(box([0.222, 0.79, 0.0], [0.026, 0.075, 0.058], 0.014)(Math.abs(x), y, z), box([0.222, 0.835, 0.0], [0.03, 0.026, 0.062], 0.01)(Math.abs(x), y, z), box([-0.1, 1.045, 0.142], [0.045, 0.045, 0.024], 0.012)(x, y, z), box([0.09, 1.045, 0.143], [0.03, 0.04, 0.02], 0.01)(x, y, z));

// ------------------------------------------------------------------ helmet, pack and chest
const HEAD: P = [0, 1.765, 0.012];
const shell: Shape = (x, y, z) => {
  let d = ball(HEAD, [0.163, 0.172, 0.18])(x, y, z);
  d = join(d, can([0, 1.625, 0.0], 0.137, 0.03, 0.012)(x, y, z), 0.03);
  d = join(d, ball([0, 1.74, -0.1], [0.135, 0.125, 0.1])(x, y, z), 0.05);
  // The opening for the visor, with a thick rim.
  const open = ball([0, 1.757, 0.15], [0.137, 0.108, 0.15])(x, y, z);
  const rim = Math.max(ball([0, 1.757, 0.15], [0.15, 0.121, 0.163])(x, y, z), d - 0.007);
  d = join(d, rim, 0.008);
  d = cut(d, open, 0.012);
  d = cut(d, ball(HEAD, [0.15, 0.158, 0.166])(x, y, z), 0.004);
  // Housings for two lamps, and a crest with a camera.
  d = join(d, box([0.158, 1.845, 0.06], [0.021, 0.022, 0.05], 0.01, 0.1)(Math.abs(x), y, z), 0.012);
  d = join(d, box([0, 1.935, -0.01], [0.026, 0.014, 0.085], 0.01)(x, y, z), 0.014);
  return d;
};
const pack: Shape = (x, y, z) => {
  const a = Math.abs(x);
  let d = box([0, 1.33, -0.235], [0.2, 0.3, 0.085], 0.04)(x, y, z);
  d = join(d, box([0, 1.6, -0.21], [0.155, 0.055, 0.075], 0.03)(x, y, z), 0.03);
  d = Math.min(d, box([0.1, 1.28, -0.325], [0.072, 0.17, 0.022], 0.016)(a, y, z));
  d = Math.min(d, box([0, 1.52, -0.325], [0.15, 0.045, 0.016], 0.012)(x, y, z));
  d = cut(d, box([0, 1.33, -0.235], [0.3, 0.0035, 0.3], 0.001)(x, y - 0.09, z), 0.004);
  d = cut(d, Math.max(Math.abs(((y * 1 + 5) % 0.022) - 0.011) - 0.004, box([0.1, 1.28, -0.35], [0.052, 0.12, 0.02], 0.004)(a, y, z)), 0.003);
  return join(d, box([0.13, 1.5, -0.13], [0.03, 0.05, 0.07], 0.02)(a, y, z), 0.03);
};
const tanks: Shape = (x, y, z) => Math.min(can([0, 1.05, -0.245], 0.058, 0.17, 0.045, 0)(x, y, z), Math.max(can([0, 1.05, -0.245], 0.064, 0.015, 0.006, 0)(Math.abs(x) - 0.09, y, z)));
const control: Shape = (x, y, z) => {
  let d = box([0, 1.37, 0.17], [0.098, 0.07, 0.036], 0.014, -0.16)(x, y, z);
  d = cut(d, box([0.022, 1.392, 0.208], [0.055, 0.032, 0.012], 0.006, -0.16)(x, y, z), 0.003);
  d = Math.min(d, can([-0.068, 1.395, 0.205], 0.017, 0.014, 0.004, 2)(x, y, z), can([-0.068, 1.348, 0.205], 0.013, 0.016, 0.004, 2)(x, y, z), box([0.02, 1.335, 0.207], [0.05, 0.009, 0.008], 0.003)(x, y, z));
  return d;
};

// ------------------------------------------------------------------ bones and skin
const SEGMENTS: [Bone, V, V, number][] = [];
for (const s of [1, -1]) {
  const k = s > 0 ? 'L' : 'R';
  const m = (p: V): V => [p[0] * s, p[1], p[2]];
  SEGMENTS.push([`shoulder${k}` as Bone, m(J.shoulder), m(J.elbow), 0.075], [`elbow${k}` as Bone, m(J.elbow), m(J.wrist), 0.06], [`wrist${k}` as Bone, m(J.wrist), m(J.tips), 0.05], [`thigh${k}` as Bone, m(J.thigh), m(J.knee), 0.1], [`knee${k}` as Bone, m(J.knee), m(J.ankle), 0.08], [`ankle${k}` as Bone, m(J.ankle), m(J.toes), 0.06]);
}
SEGMENTS.push(['hips', [-0.06, 1.0, 0], [0.06, 1.0, 0], 0.13], ['spine', [0, 1.1, 0], [0, 1.2, 0], 0.14], ['chest', [-0.08, 1.38, 0], [0.08, 1.4, 0], 0.14]);
const SEG = SEGMENTS.map(([b, a, c, r]) => ({ i: BONES.indexOf(b), l: limb(a, c, r, r) }));
function bind(g: THREE.BufferGeometry, only?: Bone): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const si = new Uint16Array(p.count * 4);
  const sw = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    if (only) { si[i * 4] = BONES.indexOf(only); sw[i * 4] = 1; continue; }
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const list = SEG.map(s => [s.i, Math.exp(-Math.max(0, s.l.far(x, y, z) + 0.05) * 46)] as [number, number]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = list.reduce((a, b) => a + b[1], 0);
    list.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w / all; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
/** Two lines on the cloth: how far it is to the coloured stripe, and to the grey panels. */
function lines(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position');
  const out = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.abs(x);
    const arm = sleeves(x, y, z) < torso(x, y, z) - 0.01;
    const u = (upper.along(a, y, z) - 0.5) * upper.long;
    const t = (thigh.along(a, y, z) - 0.36) * thigh.long;
    out[i * 2] = arm ? Math.min(Math.abs(u) - 0.024, Math.abs(u - 0.045) - 0.006) : y < 0.9 ? Math.abs(t) - 0.016 : 0.1;
    // Grey cloth on the sides, in the armpits and behind the knees, where a suit has to give way.
    const flank = Math.max(0.137 + (y - 1.2) * 0.12 - a, Math.abs(y - 1.18) - 0.17);
    const inner = y < 0.93 ? Math.max(a - 0.075 - (0.9 - y) * 0.02, 0.35 - y) : 0.1;
    const back = Math.max(Math.hypot(a - 0.118, (y - 0.53) * 0.7) - 0.062, z + 0.03);
    out[i * 2 + 1] = arm ? Math.abs(u + 0.115) - 0.022 : Math.min(flank, inner, back);
  }
  g.setAttribute('line', new THREE.BufferAttribute(out, 2));
  return g;
}
const ring = (r: number, t: number, high: number) => new THREE.LatheGeometry([[r - t, -high], [r, -high], [r + t * 0.6, -high * 0.6], [r + t * 0.6, high * 0.6], [r, high], [r - t, high]].map(p => new THREE.Vector2(...(p as [number, number]))), 40);

interface Parts { geometry: THREE.BufferGeometry; kind: string }
const ready: Parts[][] = [];
/** How much coarser a suit may be: for a portrait, for the player, for people near by, and for people far away. */
export const FINE = [1, 1.45, 2.5, 4.4];
/** Suits that were worked out before, when the page was built. */
export const wardrobe: { geometry?: (detail: number, n: number) => THREE.BufferGeometry | undefined; made?: (detail: number, n: number, g: THREE.BufferGeometry) => void } = {};
/** Everything that all suits share. It is worked out once. */
export function parts(detail = 0): Parts[] {
  if (ready[detail]) return ready[detail];
  const c = FINE[detail];
  const fine = 0.0085 * c;
  let count = 0;
  const made = (make: () => THREE.BufferGeometry, only?: Bone) => { const n = count++; const old = wardrobe.geometry?.(detail, n); if (old) return old; const g = bind(make(), only); wardrobe.made?.(detail, n, g); return g; };
  const keep = (kind: string, make: () => THREE.BufferGeometry, only?: Bone) => list.push({ kind, geometry: made(make, only) });
  const list: Parts[] = [];
  const put = (kind: string, geometry: THREE.BufferGeometry, only?: Bone) => list.push({ kind, geometry: bind(geometry, only) });
  keep('cloth', () => lines(skin(body, [-0.6, 0.1, -0.2], [0.6, 1.64, 0.2], fine)));
  keep('glove', () => skin(detail < 3 ? gloves : mittens, [-0.62, 0.76, -0.1], [0.62, 1.1, 0.16], 0.005 * c));
  keep('boot', () => skin(boots, [-0.24, -0.01, -0.13], [0.24, 0.32, 0.23], 0.006 * c));
  keep('pad', () => skin((x, y, z) => Math.min(knees(x, y, z), elbows(x, y, z)), [-0.46, 0.4, -0.14], [0.46, 1.34, 0.18], 0.0065 * c));
  keep('strap', () => skin(straps, [-0.3, 0.74, -0.2], [0.3, 1.62, 0.22], 0.0065 * c));
  keep('strap', () => skin(pouches, [-0.27, 0.68, -0.09], [0.27, 1.12, 0.19], 0.0065 * c));
  keep('shell', () => skin(shell, [-0.22, 1.56, -0.24], [0.22, 1.98, 0.24], [0.0034, 0.0085, 0.0125, 0.02][detail]), 'head');
  keep('shell', () => skin(pack, [-0.25, 0.98, -0.38], [0.25, 1.7, -0.04], 0.0065 * c), 'chest');
  keep('tank', () => skin(tanks, [-0.22, 0.96, -0.33], [0.22, 1.14, -0.16], 0.0065 * c), 'chest');
  keep('dark', () => skin(control, [-0.13, 1.27, 0.1], [0.13, 1.47, 0.25], 0.005 * c), 'chest');
  const visor = new THREE.SphereGeometry(1, detail ? 32 : 64, detail ? 24 : 48);
  visor.scale(0.152, 0.16, 0.168).translate(...(HEAD as V));
  put('visor', visor, 'head');
  const kit = (kind: string, only: Bone, f: (k: Kit, m: THREE.Material) => void) => { const k = new Kit(); f(k, new THREE.MeshBasicMaterial()); put(kind, k.geometries()[0][1], only); };
  const q = new THREE.Quaternion();
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R';
    const m = (p: V) => new THREE.Vector3(p[0] * s, p[1], p[2]);
    const dir = (a: V, b: V) => q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), m(b).sub(m(a)).normalize()).clone();
    const one = new THREE.Vector3(1, 1, 1);
    // Bearings that let an arm turn although the suit is full of air.
    kit('ring', `shoulder${k}` as Bone, (x, y) => x.put(y, ring(0.083, 0.008, 0.011), new THREE.Matrix4().compose(m(along(J.shoulder, J.elbow, 0.2)), dir(J.shoulder, J.elbow), one)));
    kit('ring', `elbow${k}` as Bone, (x, y) => x.put(y, ring(0.061, 0.007, 0.013), new THREE.Matrix4().compose(m(along(J.elbow, J.wrist, 0.76)), dir(J.elbow, J.wrist), one)));
    kit('hose', 'chest', (x, y) => x.hose(y, [[0.06 * s, 1.315, 0.19], [0.13 * s, 1.235, 0.185], [0.2 * s, 1.24, 0.09], [0.205 * s, 1.27, -0.06], [0.17 * s, 1.29, -0.18]], 0.0125, 30));
    kit('ring', 'chest', (x, y) => x.add(y, new THREE.CylinderGeometry(0.017, 0.017, 0.03, 12), 0.062 * s, 1.32, 0.188, 0.9));
    kit('lamp', 'head', (x, y) => x.add(y, new THREE.CylinderGeometry(0.0145, 0.0145, 0.006, 20), 0.158 * s, 1.838, 0.111, Math.PI / 2 + 0.1));
  }
  kit('ring', 'chest', (x, y) => x.add(y, ring(0.137, 0.011, 0.012), 0, 1.592, 0).add(y, ring(0.145, 0.006, 0.006), 0, 1.616, 0));
  kit('ring', 'spine', (x, y) => x.add(y, ring(0.16, 0.009, 0.013), 0, 1.115, 0, 0, 0, 0, [1.13, 1, 0.87]));
  // The small display: four lines of numbers and a curve of the heartbeat.
  kit('screen', 'chest', (x, y) => {
    const put2 = (u: number, v: number, w: number, h: number) => x.add(y, new THREE.BoxGeometry(w, h, 0.0006), 0.022 + u, 1.393 + v * Math.cos(0.16), 0.2012 - v * Math.sin(0.16), -0.16);
    [0.03, 0.022, 0.034, 0.018].forEach((w, i) => { put2(-0.042 + w / 2, 0.018 - i * 0.009, w, 0.0032); put2(0.0, 0.018 - i * 0.009, 0.008, 0.0032); });
    for (let i = 0; i < 24; i++) put2(-0.042 + i * 0.0037, -0.021 + (i % 8 === 3 ? 0.005 : i % 8 === 4 ? -0.002 : 0), 0.003, i % 8 === 3 ? 0.009 : 0.0014);
    for (let i = 0; i < 5; i++) put2(0.016 + i * 0.0062, 0.004 + [0.004, 0.007, 0.006, 0.009, 0.008][i] / 2, 0.004, [0.012, 0.018, 0.016, 0.022, 0.02][i]);
  });
  kit('hose', 'chest', (x, y) => x.rod(y, new THREE.Vector3(0.14, 1.64, -0.25), new THREE.Vector3(0.15, 1.96, -0.27), 0.004, 0.0025, 6));
  // One thing for each kind of stuff, so that a person is drawn in few strokes.
  const kinds = [...new Set(list.map(p => p.kind))];
  return (ready[detail] = kinds.map(kind => { const same = list.filter(p => p.kind === kind).map(p => p.geometry.index ? p.geometry : mergeVertices(p.geometry, 1e-5)); for (const g of same) g.deleteAttribute('uv'); return { kind, geometry: same.length > 1 ? mergeGeometries(same) : same[0] }; }));
}

export interface Pose {
  at?: V; turn?: number; bones?: Partial<Record<Bone, V>>;
  /** how far the hips come down, and how the body leans: forward, to the side */
  low?: number; lean?: [number, number];
  /** where the feet stand: to the left, forward, and how far the heel is up */
  left?: [number, number, number?]; right?: [number, number, number?];
}
const [THIGH, SHIN] = [Math.hypot(J.knee[1] - J.thigh[1], J.knee[2] - J.thigh[2], J.knee[0] - J.thigh[0]), Math.hypot(J.ankle[1] - J.knee[1], J.ankle[2] - J.knee[2], J.ankle[0] - J.knee[0])];
const Q = Array.from({ length: 4 }, () => new THREE.Quaternion());
const W = Array.from({ length: 5 }, () => new THREE.Vector3());
const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export class Person {
  group = new THREE.Group();
  bones = {} as Record<Bone, THREE.Bone>;
  visor: THREE.MeshStandardMaterial;
  constructor(stripe: THREE.ColorRepresentation = '#b5431c', dust = 0.5, lamps = 5, detail = 0, plain = false) {
    const reach = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5);
    for (const b of BONES) { const x = (this.bones[b] = new THREE.Bone()); const p = PARENT[b]; const [a, o] = [jointOf(b), p ? jointOf(p) : [0, 0, 0]]; x.position.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]); x.rotation.order = 'YXZ'; if (p) this.bones[p].add(x); }
    this.group.add(this.bones.hips);
    this.group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(BONES.map(b => this.bones[b]));
    this.visor = worn({ color: '#8f7d60', rough: 0.05, metal: 1, dust: 0.08, deep: 0.01, grain: 0.5 });
    const m: Record<string, THREE.Material> = {
      cloth: worn({ color: '#b3b0a8', rough: 0.93, cloth: true, grain: 0.34, deep: 0.85, dust, splash: 0.72, lines: [stripe, '#57565a'] }),
      glove: worn({ color: '#4b4a4d', rough: 0.85, cloth: true, grain: 0.16, deep: 0.5, dust: dust * 0.9 }),
      boot: worn({ color: '#4c4742', rough: 0.85, cloth: true, grain: 0.2, deep: 0.35, dust: dust * 1.1, splash: 0.42 }),
      pad: worn({ color: '#3d3d40', rough: 0.7, grain: 0.3, deep: 0.3, dust: dust * 0.9 }),
      strap: worn({ color: '#47443f', rough: 0.95, cloth: true, grain: 0.14, deep: 0.5, dust: dust * 0.7 }),
      shell: worn({ color: '#b9b6ae', rough: 0.42, grain: 0.42, deep: 0.1, dust: dust * 0.55, chips: 0.8 }),
      tank: worn({ color: '#8d8f92', rough: 0.38, metal: 0.9, grain: 0.4, deep: 0.12, dust: dust * 0.5 }),
      dark: worn({ color: '#2b2c2f', rough: 0.5, grain: 0.3, deep: 0.15, dust: dust * 0.5, chips: 0.5 }),
      ring: worn({ color: '#9a9ca0', rough: 0.33, metal: 1, grain: 0.3, deep: 0.1, dust: dust * 0.3 }),
      hose: worn({ color: '#27282a', rough: 0.62, grain: 0.1, deep: 0.2, dust: dust * 0.5 }),
      lamp: worn({ color: '#ffffff', rough: 0.2, dust: 0, glow: '#fff1d8', glowing: lamps }),
      screen: worn({ color: '#05080a', rough: 0.2, dust: 0, glow: '#7fd0e0', glowing: 1.1 }),
      visor: this.visor,
    };
    for (const { geometry, kind } of parts(detail)) {
      if (detail > 2 && (kind === 'screen' || kind === 'hose' || kind === 'ring')) continue;
      const x = new THREE.SkinnedMesh(geometry, m[kind]);
      x.bind(skeleton, new THREE.Matrix4());
      x.castShadow = !plain;
      x.receiveShadow = true;
      x.boundingSphere = reach;
      this.group.add(x);
    }
    // A much simpler figure throws the shadow: nobody sees the difference, and it costs a tenth.
    if (plain) for (const { geometry, kind } of parts(3)) {
      if (kind !== 'cloth' && kind !== 'shell' && kind !== 'boot' && kind !== 'glove' && kind !== 'tank') continue;
      const x = new THREE.SkinnedMesh(geometry, UNSEEN);
      x.bind(skeleton, new THREE.Matrix4());
      x.castShadow = true;
      x.boundingSphere = reach;
      this.group.add(x);
    }
  }
  pose(p: Pose) {
    for (const b of BONES) { const r = p.bones?.[b] ?? [0, 0, 0]; this.bones[b].rotation.set(r[0], r[1], r[2]); }
    if (p.at) this.group.position.set(...p.at);
    if (p.turn !== undefined) this.group.rotation.y = p.turn;
    this.bones.hips.position.set(J.hips[0], J.hips[1] - (p.low ?? 0.02), J.hips[2]);
    if (p.lean) { this.bones.hips.rotation.x = p.lean[0]; this.bones.hips.rotation.z = p.lean[1]; }
    return this;
  }
  /** Both feet find the ground, and the knees bend as far as that needs. "ground" says how high it is at a place in the world. */
  stand(p: Pose, ground?: (x: number, z: number) => number) {
    this.pose(p);
    const g = this.group;
    g.updateMatrixWorld(true);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      const f = (s > 0 ? p.left : p.right) ?? [0.13, 0];
      const [hip, knee, ankle] = [this.bones[`thigh${k}` as Bone], this.bones[`knee${k}` as Bone], this.bones[`ankle${k}` as Bone]];
      const to = W[0].set(f[0] * s, 0, f[1] - 0.018).applyMatrix4(g.matrixWorld);
      if (ground) to.y = ground(to.x, to.z);
      to.y += J.ankle[1] - 0.012 + (f[2] ?? 0);
      const parent = hip.parent!;
      const at = hip.getWorldPosition(W[1]);
      const d = to.sub(at);
      const long = Math.min(d.length(), THIGH + SHIN - 0.004);
      d.normalize();
      // The knee points forward, and a little outward.
      const front = W[2].set(0.12 * s, 0, 1).applyQuaternion(g.getWorldQuaternion(Q[0]));
      front.addScaledVector(d, -front.dot(d)).normalize();
      const a = Math.acos(clamp((THIGH * THIGH + long * long - SHIN * SHIN) / (2 * THIGH * long), -1, 1));
      const up = W[3].copy(d).multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a));
      const down = W[4].copy(d).multiplyScalar(long).addScaledVector(up, -THIGH).normalize();
      const aim = (b: THREE.Bone, rest: V, dir: THREE.Vector3, inside: THREE.Quaternion) => {
        // Turn the bone so that its rest direction looks along dir, and its front stays in front.
        const r0 = new THREE.Vector3(...rest).normalize();
        const m0 = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(r0, new THREE.Vector3(0, 0, 1)).normalize(), r0, new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(r0, new THREE.Vector3(0, 0, 1)).normalize(), r0));
        const x1 = new THREE.Vector3().crossVectors(dir, front).normalize();
        const m1 = new THREE.Matrix4().makeBasis(x1, dir.clone(), new THREE.Vector3().crossVectors(x1, dir));
        const q = new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose()));
        b.quaternion.copy(inside.clone().invert().multiply(q));
        return q;
      };
      const pq = parent.getWorldQuaternion(Q[1]);
      const q1 = aim(hip, [(J.knee[0] - J.thigh[0]) * s, J.knee[1] - J.thigh[1], J.knee[2] - J.thigh[2]], up, pq);
      const q2 = aim(knee, [(J.ankle[0] - J.knee[0]) * s, J.ankle[1] - J.knee[1], J.ankle[2] - J.knee[2]], down, q1);
      const flat = g.getWorldQuaternion(Q[2]).multiply(Q[3].setFromEuler(new THREE.Euler((f[2] ?? 0) * 4.2, 0.13 * s, 0, 'YXZ')));
      ankle.quaternion.copy(q2.invert().multiply(flat));
    }
    return this;
  }
}
