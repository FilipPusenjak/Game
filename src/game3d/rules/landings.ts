// The three later landings: a heavy ship by night, the simulator, and the last one, where people are the ring.
// They are flown with the rules of the first, and every one of them asks for something that the others do not.
import type { Land } from './land';
import { PAD } from './land';
import { autopilot, heightOver, newFlight, type Flight, type Hands, type Pad } from './flight';
import { clamp, luck, mix, smooth } from './noise';

/** From where one comes in: how far away, from which side (0 is east, a quarter turn is south), how high and how fast. */
function comes(pad: { x: number; z: number }, far: number, turn: number, high: number, fast: number, sinks: number): Flight {
  const [x, z] = [Math.cos(turn), Math.sin(turn)];
  return { ...newFlight(), x: pad.x + x * far, z: pad.z + z * far, y: high, vx: -x * fast, vz: -z * fast, vy: -sinks };
}
/** The way from there to the ring, as a direction. */
export function heading(from: { x: number; z: number }, pad: { x: number; z: number }) {
  const [dx, dz] = [pad.x - from.x, pad.z - from.z];
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  return { x: dx / d, z: dz / d };
}

// ---------- gusts ----------

export interface Gust { /** when it begins to push */ at: number; long: number; /** towards x and z */ x: number; z: number }
/** Gusts of wind, one after the other, always the same for the same seed. One sees each of them a second before one feels it. */
export function makeGusts(seed: number, { first = 3, every = 5, hard = 2, across }: { first?: number; every?: number; hard?: number; across: { x: number; z: number } }): Gust[] {
  const roll = luck(seed);
  let at = first;
  let side = roll() < 0.5 ? 1 : -1;
  return Array.from({ length: 24 }, () => {
    const k = hard * (0.75 + roll() * 0.5);
    // Mostly from one side and then from the other, and a little from the front or from behind.
    const along = (roll() - 0.5) * 0.7;
    const g = { at, long: 1.7 + roll() * 0.8, x: (across.x * side + across.z * along) * k, z: (across.z * side - across.x * along) * k };
    at += every * (0.8 + roll() * 0.4);
    if (roll() < 0.75) side = -side;
    return g;
  });
}
/** How much of a gust there is now, 0 to 1. */
export const blows = (g: Gust, time: number) => smooth(g.at, g.at + 0.45, time) * (1 - smooth(g.at + g.long - 0.5, g.at + g.long, time));
/** A second before it pushes, sand begins to fly. */
export const WARNS = 1.1;
export const gustNow = (gusts: Gust[], time: number) => gusts.find(g => time > g.at - WARNS && time < g.at + g.long) ?? null;
const pushes = (gusts: Gust[]) => (f: Flight): [number, number] => {
  const g = gustNow(gusts, f.time);
  const k = g ? blows(g, f.time) : 0;
  return g ? [g.x * k, g.z * k] : [0, 0];
};

// ---------- ship two ----------

export const CARGO = ['piano', 'hens', 'present'] as const;
export type Cargo = (typeof CARGO)[number];
/** With everything on board the engine only just carries the ship, and not at all when it leans. */
export const TOO_HEAVY = 3.05;
/** What is left when one thing is gone, and how hard the ship springs up in that moment. */
export const WITHOUT: Record<Cargo, { heavy: number; springs: number }> = {
  piano: { heavy: 1.25, springs: 8 },
  present: { heavy: 1.35, springs: 7 },
  hens: { heavy: 1.5, springs: 4.5 },
};
/** So high above the ground it has to be thrown out. */
export const THROW_AT = 110;
/** From the south-west, over the table mountain and the rim of the crater. */
export const TWO_FROM = comes(PAD, 372, 2.27, 190, 23, 5.2);
/** The wind comes out of the canyon and lies across the way like a river. */
export const RIVER = { from: 108, to: 34, x: -0.9, z: -0.436, hard: 2.1 };
export const inRiver = (off: number) => smooth(RIVER.from, RIVER.from - 16, off) * (1 - smooth(RIVER.to + 16, RIVER.to, off));
export const padTwo = (heavy: number): Pad => ({
  ...PAD, heavy, tank: 46, wind: 0.5, glide: heavy < TOO_HEAVY ? [190, 105] : [60, 20],
  air: f => {
    const k = heavy < TOO_HEAVY ? RIVER.hard * inRiver(away(f, PAD)) * smooth(2, 14, f.y) : 0;
    return [RIVER.x * k, RIVER.z * k];
  },
});
export const away = (f: { x: number; z: number }, p: { x: number; z: number }) => Math.sqrt((f.x - p.x) * (f.x - p.x) + (f.z - p.z) * (f.z - p.z));
/** Now it has to go: low enough, or already too close to the ring. */
export function mustThrow(f: Flight, land: Land) {
  const [high, off] = [heightOver(f, land), away(f, PAD)];
  // Over the hills far out nobody has time for it, as long as there is enough air below.
  return off < 100 || (high <= THROW_AT && off < 158) || high < 70;
}
export function throwOut(f: Flight, what: Cargo): Flight {
  return { ...f, vy: f.vy + WITHOUT[what].springs };
}

/** Something that hangs on a parachute, from the hatch to the ground. */
export interface Parcel { what: Cargo; from: Flight; /** where it comes down */ x: number; z: number; y: number; /** seconds until then */ long: number }
/** It comes down to the left of the ring, on ground where it can stand and can be fetched. */
export function parcel(f: Flight, what: Cargo, land: Land): Parcel {
  const h = heading(f, PAD);
  let best = { x: 0, z: 0, flat: -1 };
  for (let i = 0; i < 40; i++) {
    const left = 62 + (i % 8) * 5;
    const on = 30 + Math.floor(i / 8) * 9;
    const x = PAD.x + h.z * left + h.x * on;
    const z = PAD.z - h.x * left + h.z * on;
    const free = land.boulders.every(b => (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) > (b.r + 5) * (b.r + 5));
    const flat = land.up(x, z)[1] - (free ? 0 : 0.5) - Math.abs(left - 78) * 0.0006;
    if (flat > best.flat) best = { x, z, flat };
  }
  const y = land.at(best.x, best.z);
  return { what, from: { ...f }, x: best.x, z: best.z, y, long: 2 + (f.y - y) / 9 };
}
/** Where it is, how wide the parachute is open, and how it swings. */
export function parcelAt(p: Parcel, t: number) {
  const k = clamp(t / p.long);
  const on = 1 - (1 - k) * (1 - k) * (1 - 0.35 * k);
  const open = smooth(0.9, 1.9, t);
  const steady = p.from.y - (p.from.y - p.y) * clamp((t - 0.55) / (p.long - 0.55));
  const falls = p.from.y + 2.4 * t - 1.85 * t * t;
  const sway = Math.sin(t * 1.5) * open * (1 - k);
  return { x: mix(p.from.x, p.x, on) + sway * 2.2, z: mix(p.from.z, p.z, on) + sway * 1.2, y: Math.max(p.y, mix(falls, steady, smooth(0.5, 1.9, t))), open: k >= 1 ? 0 : open, sway, down: k >= 1 };
}

/** What a good pilot would do with ship two. It glides in over the rim, and comes down where the ring is. */
export function pilotTwo(f: Flight, land: Land, pad: Pad): Hands {
  const off = away(f, pad);
  const near = autopilot(f, land, pad);
  if (off < 46) return near;
  const heavy = (pad.heavy ?? 1) >= TOO_HEAVY;
  const over = Math.max(land.at(f.x, f.z), land.at(f.x + f.vx * 1.5, f.z + f.vz * 1.5));
  // High enough for the hills, and lower the closer the ring is.
  const wish = Math.max(24 + off * 0.46, over + 26);
  const sink = clamp((wish - f.y) * 0.4, -13, 3);
  const h = heading(f, pad);
  const fast = mix(7, 17, smooth(40, 130, off));
  const side = (to: number, v: number) => clamp((to * fast - v) * 0.5, -1, 1);
  return heavy ? { engine: 1, x: 0, z: 0 } : { engine: clamp(((3.7 + (sink - f.vy) * 1.6) * (pad.heavy ?? 1)) / 10.4, 0.25), x: side(h.x, f.vx), z: side(h.z, f.vz) };
}

// ---------- the simulator ----------

export const KINDS = ['calm', 'wind', 'night'] as const;
export type Kind = (typeof KINDS)[number];
export interface Practice { from: Flight; pad: Pad; gusts: Gust[]; /** three stars need a landing that is quicker than this, in seconds */ quick: number; hour: number }
const across = (from: Flight) => { const h = heading(from, PAD); return { x: -h.z, z: h.x }; };
function practice(from: Flight, hour: number, quick: number, pad: Partial<Pad>, wild: { first: number; every: number; hard: number; seed: number } | null): Practice {
  const gusts = wild ? makeGusts(wild.seed, { ...wild, across: across(from) }) : [];
  return { from, gusts, quick, hour, pad: { ...PAD, ...pad, air: gusts.length ? pushes(gusts) : undefined } };
}
export const SIMULATOR: Record<Kind, Practice> = {
  // High above the ring and already falling fast: who brakes last is down first.
  calm: practice(comes(PAD, 46, 2.5, 300, 6, 24), 10.5, 22, { wind: 0 }, null),
  // Low and close, and the wind pushes from one side and then from the other.
  wind: practice(comes(PAD, 84, 1.45, 128, 13, 7), 14.5, 20, { wind: 0.4 }, { seed: 61, first: 2.2, every: 4.1, hard: 3.1 }),
  // In the dark, with little in the tank.
  night: practice(comes(PAD, 168, 3.5, 150, 21, 7), 23.5, 26, { wind: 0.6, tank: 17, glide: [150, 80] }, null),
};
export function practiceStars(kind: Kind, hit: { speed: number; off: number }, time: number): number {
  const soft = hit.speed <= 5 && hit.off <= 14;
  return soft && time <= SIMULATOR[kind].quick ? 3 : soft ? 2 : 1;
}
/** How a flight went, ten places a second. Each is x, y, z, both leans and the engine, as whole numbers. */
export const TRACE = { step: 0.1, size: 6, fine: [10, 10, 10, 100, 100, 10] };
export const keepPlace = (trace: number[], f: Flight) => { [f.x, f.y, f.z, f.leanX, f.leanZ, f.burn].forEach((v, i) => trace.push(Math.round(v * TRACE.fine[i]))); };
/** Where a kept flight was after so many seconds. Null when it was already down. */
export function placeAt(trace: number[], time: number): { x: number; y: number; z: number; leanX: number; leanZ: number; burn: number } | null {
  const n = trace.length / TRACE.size;
  const k = time / TRACE.step;
  const i = Math.floor(k);
  if (n < 2 || i >= n - 1) return null;
  const v = (q: number) => mix(trace[i * TRACE.size + q], trace[(i + 1) * TRACE.size + q], k - i) / TRACE.fine[q];
  return { x: v(0), y: v(1), z: v(2), leanX: v(3), leanZ: v(4), burn: v(5) };
}
/** When a kept flight was this high for the last time, in seconds. With it one knows who is ahead. */
export function whenAt(trace: number[], high: number): number {
  const n = trace.length / TRACE.size;
  for (let i = n - 1; i > 0; i--) {
    const a = trace[(i - 1) * TRACE.size + 1] / TRACE.fine[1];
    const b = trace[i * TRACE.size + 1] / TRACE.fine[1];
    if (a >= high) return (i - 1 + (a > b ? clamp((a - high) / (a - b)) : 1)) * TRACE.step;
  }
  return 0;
}

// ---------- the last landing ----------

/** Over the town, towards the evening sun. The ring of people lies somewhere under the dust. */
export const LAST_FROM = comes(PAD, 172, -0.353, 236, 10, 6);
export const LAST_GUSTS = makeGusts(20, { first: 5, every: 6.2, hard: 1.7, across: across(LAST_FROM) });
const evening = pushes(LAST_GUSTS);
/** Close to the ground, between all the people, the wind is gentle. */
export const LAST_PAD: Pad = { ...PAD, wind: 0.8, air: f => { const k = smooth(6, 30, f.y); const [x, z] = evening(f); return [x * k, z * k]; } };
/** The top of the dust, above the ground at the ring. */
export const DUST_TOP = 74;
/** How much of the lights one sees from this height over the ring: a shimmer at 130 m, all of it at 30. */
export const sees = (high: number) => smooth(135, 30, high);
/** Rosa's way of landing: slowly. Nobody is in a hurry any more. */
export function pilotLast(f: Flight, land: Land): Hands {
  const h = autopilot(f, land, LAST_PAD);
  const high = heightOver(f, land);
  const off = away(f, LAST_PAD);
  const sink = off > 26 && high < 42 ? 0 : off > 9 && high < 14 ? 0 : -clamp(high * 0.17, 2, 9.5);
  return { ...h, engine: Math.max(clamp((3.7 + (sink - f.vy) * 2.2) / 11.5), off > 14 ? 0.28 : 0) };
}
