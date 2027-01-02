// What the file with everything ready-made holds, and how it is put back to use.
import * as THREE from 'three';
import { LIGHTS, sunOf } from './air';
import { clamp } from './noise';
import { shelf, sand, rock, metal, cloth } from './paints';
import { open, type Thing } from './pack';
import { N, Relief } from './relief';
import { FINE, parts, wardrobe } from './suit';

/** The suns whose long shadows are in the file. */
export const SUNS = ['evening', 'dusk', 'night', 'dawn'] as const;
/** The finenesses of suits that the game wears. The finest one is only for portraits, and is worked out when somebody wants it. */
const WEARS = FINE.map((_, i) => i).filter(i => i > 0);

const squeeze = (f: Float32Array) => { let [lo, hi] = [Infinity, -Infinity]; for (const x of f) { lo = Math.min(lo, x); hi = Math.max(hi, x); } const d = new Uint16Array(f.length); const k = 65535 / (hi - lo || 1); for (let i = 0; i < f.length; i++) d[i] = Math.round((f[i] - lo) * k); return { d, range: new Float32Array([lo, hi]) }; };
const loosen = (d: Uint16Array, range: Float32Array) => { const f = new Float32Array(d.length); const k = (range[1] - range[0]) / 65535; for (let i = 0; i < d.length; i++) f[i] = range[0] + d[i] * k; return f; };
const bytes = (f: ArrayLike<number>, k = 255) => { const d = new Uint8Array(f.length); for (let i = 0; i < f.length; i++) d[i] = Math.round(clamp(f[i], 0, 255 / k) * k); return d; };

/** Works everything out. Takes about a minute. */
export function bake(say: (s: string) => void = () => {}): Record<string, Thing> {
  const out: Record<string, Thing> = {};
  const r = new Relief();
  const [map, silt] = r.raw();
  const m = squeeze(map);
  out.land = { data: m.d, wide: N };
  out.landRange = { data: m.range };
  out.silt = { data: bytes(silt, 10), wide: N };
  const half = new Uint8Array(N * N / 4);
  for (let j = 0; j < N / 2; j++) for (let i = 0; i < N / 2; i++) half[j * N / 2 + i] = r.skyOf(i * 2, j * 2) * 255;
  out.open = { data: half, wide: N / 2 };
  // What the game stands on is the land from the file, so the shadows must fit that one.
  for (const s of SUNS) { r.sun(sunOf(LIGHTS[s])); out[`lit_${s}`] = { data: bytes(r.litAll()), wide: N }; }
  // In the canyon the sun comes up straight, and its light creeps down the wall.
  out.rise = { data: r.rise(LIGHTS.break.turn), wide: N };
  say('the land');
  shelf.put = (name, h, last) => { const s = squeeze(h); const w = Math.sqrt(h.length); out[`p_${name}`] = { data: s.d, wide: w }; out[`p_${name}_range`] = { data: s.range }; const l = new Uint8Array(h.length); for (let i = 0; i < l.length; i++) l[i] = clamp(last(i)) * 255; if (name !== 'rock') out[`p_${name}_last`] = { data: l, wide: w }; };
  sand(); rock(); metal(); cloth();
  shelf.put = undefined;
  say('the patterns');
  wardrobe.made = (detail, n, g) => {
    const key = `s${detail}_${n}`;
    const p = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const [si, sw] = [g.getAttribute('skinIndex'), g.getAttribute('skinWeight')];
    const line = g.getAttribute('line');
    out[key] = { data: Uint16Array.from(p.array as Float32Array, x => Math.round((x + 1) * 20000)), wide: 3, each: 3 };
    out[`${key}n`] = { data: Uint8Array.from(nor.array as Float32Array, x => Math.round(x * 127 + 128)), wide: 3, each: 3 };
    // Four bones for every point, the strongest first. Most points need two.
    out[`${key}b`] = { data: Uint8Array.from(si.array as Uint16Array), wide: 4, each: 4 };
    out[`${key}w`] = { data: Uint8Array.from(sw.array as Float32Array, x => Math.round(x * 255)), wide: 4, each: 4 };
    if (line) out[`${key}l`] = { data: Uint16Array.from(line.array as Float32Array, x => Math.round((clamp(x, -0.3, 0.3) + 0.3) * 100000)), wide: 2, each: 2 };
    out[`${key}i`] = { data: Uint32Array.from(g.index!.array), wide: 3, each: 3 };
  };
  for (const d of WEARS) parts(d);
  wardrobe.made = undefined;
  say('the suits');
  return out;
}

export interface Ready { relief: Relief; lit: Record<string, Uint8Array>; rise: Uint8Array }
/** Opens the file. Patterns and suits find their things by themselves afterwards. */
export function unpack(file: ArrayBuffer): Ready {
  const o = open(file) as Record<string, never>;
  const silt = Float32Array.from(o.silt as Uint8Array, x => x / 10);
  const relief = Relief.from(loosen(o.land, o.landRange), silt, o.open);
  shelf.get = name => {
    const d = o[`p_${name}`];
    if (!d) return undefined;
    const h = loosen(d, o[`p_${name}_range`]);
    const l = o[`p_${name}_last`] as Uint8Array | undefined;
    return { h, last: l ? i => l[i] / 255 : i => h[i] * 0.5 + 0.5 };
  };
  wardrobe.geometry = (detail, n) => {
    const key = `s${detail}_${n}`;
    const p = o[key] as Uint16Array | undefined;
    if (!p) return undefined;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, x => x / 20000 - 1), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(o[`${key}n`] as Uint8Array, x => (x - 128) / 127), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(o[`${key}b`] as Uint8Array), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(o[`${key}w`] as Uint8Array, x => x / 255), 4));
    const l = o[`${key}l`] as Uint16Array | undefined;
    if (l) g.setAttribute('line', new THREE.BufferAttribute(Float32Array.from(l, x => x / 100000 - 0.3), 2));
    g.setIndex(new THREE.BufferAttribute(o[`${key}i`] as Uint32Array, 1));
    return g;
  };
  return { relief, rise: o.rise as Uint8Array, lit: Object.fromEntries(SUNS.map(s => [s, o[`lit_${s}`] as Uint8Array])) };
}
