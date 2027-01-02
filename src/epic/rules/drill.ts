// Drilling for ice by hand, and pumping the water up. Whoever pushes too hard gets a hot bit, and a hot bit in ice melts itself in and freezes fast.
import { clamp, noise } from '../noise';

export type Soil = 'sand' | 'gravel' | 'rock' | 'frost' | 'gas' | 'ice';
export interface Layer { what: Soil; from: number; to: number }
/** How fast one gets through it, and how hot the bit gets on the way. */
export const SOILS: Record<Soil, { quick: number; heat: number }> = { sand: { quick: 0.5, heat: 0.04 }, gravel: { quick: 0.3, heat: 0.12 }, rock: { quick: 0.16, heat: 0.24 }, frost: { quick: 0.32, heat: 0.14 }, gas: { quick: 0.6, heat: 0 }, ice: { quick: 0.16, heat: 0.17 } };
export const DRILL = { into: 1.5, cools: 0.085, lifted: 0.2, stuck: 5, gas: 3.2, most: 12 };
export interface Drill {
  /** how deep the bit is, and how deep the hole */
  at: number; hole: number;
  /** how hard it pushes, 0 to 1, and how hot the bit is. At 1 it is stuck */
  push: number; heat: number; turns: number;
  /** seconds until it comes loose again */
  stuck: number;
  /** seconds since the bit opened the pocket of gas, or -1, and whether it has gone off */
  gas: number; blown: boolean;
  jams: number;
  done: boolean;
}
export const newDrill = (): Drill => ({ at: 0, hole: 0, push: 0, heat: 0, turns: 0, stuck: 0, gas: -1, blown: false, jams: 0, done: false });
/** What lies under a place, if the ice begins so deep. */
export function layers(ice: number, x: number, z: number): Layer[] {
  const k = (i: number) => 0.5 + 0.5 * noise(x / 40 + i * 3.7, z / 40);
  const list: [Soil, number][] = [['sand', 0.2 + 0.06 * k(1)], ['gravel', 0.19 + 0.05 * k(2)], ['rock', 0.14 + 0.05 * k(3)], ['gravel', 0.14], ['gas', 0.05], ['rock', 0.07 + 0.04 * k(4)], ['frost', 0.16]];
  const all = list.reduce((a, [, b]) => a + b, 0);
  let at = 0;
  const out = list.map(([what, part]): Layer => { const from = at; at += (part / all) * ice; return { what, from, to: at }; });
  return [...out, { what: 'ice', from: ice, to: ice + 9 }];
}
export const soilAt = (l: Layer[], deep: number) => l.find(x => deep < x.to) ?? l[l.length - 1];
export type Bored = 'jam' | 'loose' | 'gas' | 'blown' | 'vented' | 'ice' | 'deep';
/** "way" is 1 for pushing down, -1 for pulling up, and 0 for letting it turn. */
export function bore(d: Drill, way: number, l: Layer[], dt: number): [Drill, Bored[]] {
  const ev: Bored[] = [];
  const n: Drill = { ...d };
  n.push += (Math.max(0, way) - d.push) * Math.min(1, dt * 3.2);
  if (d.stuck > 0) {
    n.stuck = d.stuck - dt * (way < 0 ? 1.5 : way > 0 ? 0.4 : 1);
    n.heat = Math.max(0.35, d.heat - 0.12 * dt);
    n.push = 0;
    if (n.stuck <= 0) { n.stuck = 0; ev.push('loose'); }
    return [n, ev];
  }
  const s = soilAt(l, d.hole);
  const bottom = d.at >= d.hole - 0.02;
  if (way < 0) { n.at = Math.max(0, d.at - 0.75 * dt); n.heat -= DRILL.lifted * dt; }
  else if (!bottom) n.at = Math.min(d.hole, d.at + 1.1 * (way > 0 ? 1 : 0.4) * dt);
  else {
    const q = SOILS[s.what];
    // A hot bit is a blunt one.
    n.hole = d.hole + q.quick * (0.12 + 0.88 * n.push) * (1 - 0.55 * clamp(d.heat * 1.3 - 0.4)) * dt;
    n.at = n.hole;
    n.heat += q.heat * (0.1 + n.push * n.push) * dt;
  }
  n.heat = Math.max(0, n.heat - DRILL.cools * dt * (way < 0 ? 0 : 1));
  n.turns += (2.2 - 1.1 * n.push) * dt;
  if (n.heat >= 1) { n.stuck = DRILL.stuck; n.jams++; n.heat = 1; ev.push('jam'); }
  const at = soilAt(l, n.hole);
  if (at.what === 'gas' && s.what !== 'gas' && d.gas < 0) { n.gas = 0; ev.push('gas'); }
  if (n.gas >= 0 && !n.blown) {
    // Pulled up a little, the gas gets out beside the bit.
    if (way < 0 && n.at < n.hole - 0.35) { n.gas = -2; n.hole = Math.max(n.hole, at.what === 'gas' ? at.to : n.hole); ev.push('vented'); }
    else if (n.gas >= 0) { n.gas += dt; if (n.gas > DRILL.gas) { n.blown = true; n.gas = -2; n.stuck = 4; n.hole = Math.max(n.hole, at.what === 'gas' ? at.to : n.hole); ev.push('blown'); } }
  }
  if (at.what === 'ice' && s.what !== 'ice') ev.push('ice');
  const ice = l[l.length - 1].from;
  if (n.hole >= ice + DRILL.into && !d.done) { n.done = true; ev.push('deep'); }
  return [n, ev];
}
/** The computer drills: as hard as the bit allows. */
export function driller(d: Drill): number {
  if (d.stuck > 0) return -1;
  if (d.gas >= 0) return -1;
  return d.heat > 0.9 ? -1 : d.heat > 0.74 ? 0 : 1;
}

// ------------------------------------------------ water
/** Litres in one tank, and how many run in a second through a hose that is not frozen. */
export const PUMP = { tank: 400, runs: 5.6, warms: 2.4, freezes: [17, 52, 88, 122], drips: 0.12 };
export interface Pump { on: boolean; litres: number; t: number; /** which joint is frozen, or -1 */ ice: number; /** how far it is thawed */ thaw: number; /** how many have been frozen */ n: number }
export const newPump = (): Pump => ({ on: false, litres: 0, t: 0, ice: -1, thaw: 0, n: 0 });
export function pump(p: Pump, warm: boolean, dt: number): [Pump, ('froze' | 'thawed' | 'one' | 'full')[]] {
  if (!p.on) return [p, []];
  const n = { ...p, t: p.t + dt };
  const ev: ('froze' | 'thawed' | 'one' | 'full')[] = [];
  n.litres = Math.min(2 * PUMP.tank, p.litres + PUMP.runs * (p.ice < 0 ? 1 : PUMP.drips) * dt);
  if (p.ice < 0 && p.n < PUMP.freezes.length && p.litres / PUMP.runs > PUMP.freezes[p.n]) { n.ice = p.n % 2; n.n++; n.thaw = 0; ev.push('froze'); }
  if (p.ice >= 0) { n.thaw = Math.max(0, Math.min(1, p.thaw + (warm ? dt / PUMP.warms : -dt * 0.1))); if (n.thaw >= 1) { n.ice = -1; ev.push('thawed'); } }
  if (n.litres >= PUMP.tank && p.litres < PUMP.tank) ev.push('one');
  if (n.litres >= 2 * PUMP.tank && p.litres < 2 * PUMP.tank) ev.push('full');
  return [n, ev];
}
