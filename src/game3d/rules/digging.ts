// Sand that lies in front of a door, and how it is dug away: by running through it, by jumping into it, and with a shovel.
import { clamp } from './noise';

/** The sand round a house is a net of points that lie this far apart. */
export const NET = 0.42;
const HALF = 25;
export const MANY = HALF * 2 + 1;
/** Sand that is steeper than this slides down. */
const STEEP = 1.05;
/** So much of the sand in front of a door has to go before it opens. */
const ENOUGH = 0.8;
/** The storm has put a whole hill in front of every door. This is how high it is, over the sand that lies round the house. */
export const hill = (x: number, z: number, door: Place) => 1.5 * Math.exp(-((x - door.x * 0.9) * (x - door.x * 0.9) + (z - door.z * 0.9) * (z - door.z * 0.9)) / 9);

export interface Place { x: number; z: number }

export class Drift {
  /** how high the sand is at every point, and what lies below it */
  h = new Float32Array(MANY * MANY);
  low = new Float32Array(MANY * MANY);
  /** the points in front of the door */
  zone: number[] = [];
  /** it has moved: the picture has to be made again */
  moved = true;
  open = false;
  private full = 0;
  private waited = 0;
  private restless = 0;
  /** "door" is where one stands when one comes out of it. "sand" and "ground" say how high they are. */
  constructor(public n: number, public mid: Place, public door: Place, sand: (x: number, z: number) => number, ground: (x: number, z: number) => number) {
    const [dx, dz] = [door.x - mid.x, door.z - mid.z];
    const l = Math.sqrt(dx * dx + dz * dz) || 1;
    for (let j = 0; j < MANY; j++) for (let i = 0; i < MANY; i++) {
      const k = j * MANY + i;
      const [x, z] = [(i - HALF) * NET, (j - HALF) * NET];
      this.low[k] = ground(mid.x + x, mid.z + z);
      this.h[k] = Math.max(this.low[k] - 0.3, sand(mid.x + x, mid.z + z));
      const out = (x * dx + z * dz) / l;
      const side = Math.abs(x * dz - z * dx) / l;
      if (out > 4.2 && out < l + 1.6 && side < 1.25) this.zone.push(k);
    }
    this.full = this.left();
  }
  private left() { let sum = 0; for (const k of this.zone) sum += Math.max(0, this.h[k] - this.low[k] - 0.18); return sum; }
  /** 0 to 1: how free the door is */
  get done() { return this.open ? 1 : clamp((1 - this.left() / Math.max(0.01, this.full)) / ENOUGH); }
  /** How high the sand is here, or far below everything where it does not reach. */
  at(x: number, z: number): number {
    const u = (x - this.mid.x) / NET + HALF;
    const v = (z - this.mid.z) / NET + HALF;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= MANY - 1 || j >= MANY - 1) return -999;
    const { h } = this;
    const k = j * MANY + i;
    const [fx, fz] = [u - i, v - j];
    return (h[k] + (h[k + 1] - h[k]) * fx) * (1 - fz) + (h[k + MANY] + (h[k + MANY + 1] - h[k + MANY]) * fx) * fz;
  }
  /** How deep the sand is here. */
  deep(x: number, z: number): number {
    const i = Math.round((x - this.mid.x) / NET + HALF);
    const j = Math.round((z - this.mid.z) / NET + HALF);
    if (i < 0 || j < 0 || i >= MANY || j >= MANY) return 0;
    const k = j * MANY + i;
    return Math.max(0, this.h[k] - this.low[k]);
  }
  /** Takes sand away in a round hole, and says how much it was, in cubic metres. Nothing is taken out of the stones below. */
  dig(x: number, z: number, r: number, deep: number): number {
    let took = 0;
    const [u, v] = [(x - this.mid.x) / NET + HALF, (z - this.mid.z) / NET + HALF];
    const q = r / NET;
    for (let j = Math.max(0, Math.ceil(v - q)); j <= Math.min(MANY - 1, v + q); j++) for (let i = Math.max(0, Math.ceil(u - q)); i <= Math.min(MANY - 1, u + q); i++) {
      const d2 = ((i - u) * (i - u) + (j - v) * (j - v)) / (q * q);
      if (d2 >= 1) continue;
      const k = j * MANY + i;
      const was = this.h[k];
      if (was <= this.low[k]) continue;
      this.h[k] = Math.max(this.low[k] - 0.05, was - deep * (1 - d2) * (1 - d2 * 0.4));
      took += (was - this.h[k]) * NET * NET;
    }
    if (took > 0) { this.moved = true; this.restless = 0.7; }
    return took;
  }
  /** The sand in front of the door gets lower everywhere by this part: some always slides away after what was dug. */
  melt(part: number) {
    if (part <= 0) return;
    for (const k of this.zone) { const deep = this.h[k] - this.low[k]; if (deep > 0) this.h[k] -= deep * Math.min(1, part); }
    this.moved = true;
  }
  /** Somebody waits behind the door. As soon as it can move a little they push from the inside, and after a while they push whatever happens outside. */
  waits(dt: number) {
    this.waited += dt;
    this.melt(dt * (this.done > 0.86 ? 0.4 : 0.06 * clamp((this.waited - 14) / 18)));
  }
  /** Steep walls of sand slide into the hole, and when the door is open the rest blows away. */
  settle(dt: number) {
    const { h, low } = this;
    if (this.open) {
      let some = false;
      for (let k = 0; k < h.length; k++) if (h[k] > low[k] - 0.3) { h[k] -= Math.min(h[k] - low[k] + 0.3, dt * (0.25 + (h[k] - low[k]) * 1.1)); some = true; }
      if (some) this.moved = true;
      return;
    }
    if (this.restless <= 0) return;
    this.restless -= dt;
    this.moved = true;
    const rate = Math.min(0.24, dt * 5);
    const most = STEEP * NET;
    for (let j = 1; j < MANY - 1; j++) for (let i = 1; i < MANY - 1; i++) {
      const k = j * MANY + i;
      if (h[k] <= low[k]) continue;
      for (const q of [k + 1, k - 1, k + MANY, k - MANY]) {
        const over = h[k] - Math.max(h[q], low[q]) - most;
        if (over <= 0) continue;
        const goes = Math.min(over * rate, h[k] - low[k]);
        h[k] -= goes;
        h[q] = Math.max(h[q], low[q] - 0.05) + goes;
      }
    }
  }
}

// ---------- three ways of digging ----------

/** Whatever is dug near the door lets a little of the rest slide after it. */
function slides(d: Drift, w: Place, took: number) {
  if (Math.abs(w.x - d.door.x) + Math.abs(w.z - d.door.z) < 5) d.melt(took * 0.022);
  return took;
}
/** Whoever runs through the sand ploughs a strip: one moment of it. */
export const ploughs = (d: Drift, w: Place, speed: number, dt: number) => (speed < 2 ? 0 : slides(d, w, d.dig(w.x, w.z, 1.15, dt * 0.34 * speed)));
/** Whoever jumps into it makes a hole, and from a roof a large one. "hit" is how fast they came down. */
export const lands = (d: Drift, w: Place, hit: number) => (hit < 2.2 ? 0 : slides(d, w, d.dig(w.x, w.z, 1.35 + hit * 0.14, hit * 0.17)));
/** One stroke of the shovel, in front of the boots. In a good rhythm every stroke is larger than the one before. */
export const SWING = 0.44;
export const shovels = (d: Drift, w: Place & { turn: number }, rhythm: number, far = 1.35) => slides(d, w, d.dig(w.x + Math.sin(w.turn) * far, w.z + Math.cos(w.turn) * far, 1.05 + rhythm * 0.04, 0.27 + rhythm * 0.035));
/** A stroke that comes neither too early nor too late keeps the rhythm, and the longer it goes, the easier it gets. */
export const rhythmOf = (before: number, since: number) => (since > SWING * 0.9 && since < 0.95 + before * 0.06 ? Math.min(5, before + 1) : 0);
/** Somebody who has come out helps: a small hole somewhere in front of the next door. */
export const helps = (d: Drift, k: number) => {
  const i = d.zone[Math.floor(clamp(k, 0, 0.999) * d.zone.length)];
  return d.dig(d.mid.x + ((i % MANY) - HALF) * NET, d.mid.z + (Math.floor(i / MANY) - HALF) * NET, 1, 0.2);
};

/** Where somebody who digs alone puts the shovel next: wherever it is deepest in front of the door. */
export function deepest(d: Drift): Place {
  let most = d.zone[0];
  for (const k of d.zone) if (d.h[k] - d.low[k] > d.h[most] - d.low[most]) most = k;
  return { x: d.mid.x + ((most % MANY) - HALF) * NET, z: d.mid.z + (Math.floor(most / MANY) - HALF) * NET };
}
