// A helper that works out how high the land is, beside the game, so that the picture never has to wait for it.
import { Carved, type Carving } from './carve';
import { Relief } from './relief';

/** One layer of ground: so many points to each side, and one more all around for the slopes. */
interface Layer { h: Float32Array; x: number; z: number; cell: number }
let relief: Relief;
const layers = new Map<number, Layer>();

onmessage = (e: MessageEvent) => {
  const d = e.data as { map: Float32Array; pads: Relief['pads']; carving?: Carving };
  if (d.map) { relief = Relief.bare(d.map); return; }
  if (d.pads) { relief.pads = d.pads; relief.carved = d.carving && new Carved(d.carving); layers.clear(); return; }
  const { level, x, z, cell, n } = e.data as { level: number; x: number; z: number; cell: number; n: number };
  const M = n + 3;
  const h = new Float32Array(M * M);
  const old = layers.get(level);
  const [sx, sz] = old ? [Math.round((x - old.x) / cell), Math.round((z - old.z) / cell)] : [M, M];
  const half = n / 2 + 1;
  for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) {
    // Most of it was there a moment ago.
    const [p, q] = [a + sx, b + sz];
    h[b * M + a] = old && p >= 0 && q >= 0 && p < M && q < M ? old.h[q * M + p] : relief.height(x + (a - half) * cell, z + (b - half) * cell, cell);
  }
  layers.set(level, { h, x, z, cell });
  const W = n + 1;
  const out = new Float32Array(W * W * 4);
  let [lo, hi] = [Infinity, -Infinity];
  for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) {
    const q = (b + 1) * M + a + 1;
    const i = (b * W + a) * 4;
    const y = h[q];
    out[i] = y;
    out[i + 1] = -(h[q + 1] - h[q - 1]) / (2 * cell);
    out[i + 2] = -(h[q + M] - h[q - M]) / (2 * cell);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  postMessage({ level, x, z, out, lo, hi }, { transfer: [out.buffer] });
};
