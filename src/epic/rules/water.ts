// The water, as one thing: down a wall on a rope, down a gully of loose stones, along the floor with a radar, through the ground with a drill,
// and out again before the sun brings the wall down. The player's hands and the computer's go through the same functions.
import { clamp, dice, mix } from '../noise';
import { ANCHOR, climber, falls, hang, HANG, LEDGES, newHang, noses, SHOWERS, wallAt, type Falling, type Hang, type Ropes } from './hang';
import { along, bedFor, BOULDERS, carved, EDGE, END, ICE, iceAt, lineFor } from './deep';
import { bore, driller, layers, newDrill, newPump, pump, PUMP, type Bored, type Drill, type Layer, type Pump } from './drill';
import type { Hands } from './fire';
import { newFoot, steps, walk, type Foot, type Go } from './foot';
import type { Land, Solid } from './land';
import { drive, newRover, steerTo, type Rover } from './rover';

/** Who does what. The guide rides along, and the rig stands at the winch. Somebody has to, and it depends on who is still alive. */
export interface Cast { guide?: string; rig: string; eyes: string }
export function castOf(dead: string[]): Cast {
  const first = (list: string[], not?: string) => list.find(x => !dead.includes(x) && x !== not);
  const guide = first(['bielak', 'tuilagi', 'lindqvist', 'raman', 'weir']);
  return { guide, rig: first(['tuilagi', 'weir', 'raman', 'lindqvist'], guide) ?? 'okafor', eyes: first(['raman', 'weir', 'lindqvist'], guide) ?? 'okafor' };
}
export const PARTS = ['rope', 'gully', 'floor', 'drill', 'pump', 'race', 'up', 'done'] as const;
export type Part = (typeof PARTS)[number];
export interface Rolling { x: number; z: number; vx: number; vz: number; r: number; t: number; hit: boolean; /** how far beside the rover it is going to cross the way */ off: number }
export interface Water {
  part: Part;
  t: number;
  cast: Cast;
  /** how high the sun stands, in degrees */
  high: number;
  /** seconds until the sun reaches the foot of the wall. Before the floor nobody counts them */
  left: number;
  /** how whole the rover is, 0 to 100 */
  hull: number;
  hang: Hang; stones: Falling[]; shower: number;
  mode: 'car' | 'foot';
  car: Rover; foot: Foot;
  /** the one who rides along */
  guide: Foot; with: 'rides' | 'works' | 'runs' | 'dead' | 'none';
  /** where the drill stands, and what lies under it */
  site?: { x: number; z: number; turn: number; ice: number }; under: Layer[];
  drill: Drill; pump: Pump;
  slide: { on: boolean; at: number; v: number; t: number }; rolling: Rolling[]; next: number; n: number;
  /** how firmly the bolts at the edge hold, and how long somebody has been pulling the handle that drops a tank */
  anchor: number; drop: number; bolts: number; /** how long somebody has been sitting in the rover: whoever hammers on E in a panic does not fall out again */ seat: number; /** seconds in which the new bolts take anything */ firm: number;
  /** the last place where nothing was wrong */
  safe: { x: number; z: number; turn: number; y: number };
  dead: string[];
}
export interface Moves { go: Go; drive: Hands; ropes: Ropes; /** the drill: 1 down, -1 up */ bit: number; use: boolean; press: boolean; rescue?: boolean }
export const REST: Moves = { go: { x: 0, z: 0, run: false, jump: false }, drive: { ahead: 0, side: 0, burn: false }, ropes: { down: 0, side: 0, kick: false }, bit: 0, use: false, press: false };
export type Event = Bored | 'bump' | 'stone' | 'shower' | 'ledge' | 'foot' | 'floor' | 'drills' | 'pumps' | 'froze' | 'thawed' | 'one' | 'full' | 'in' | 'out' | 'aboard' | 'hose' | 'slide' | 'left' | 'rolls' | 'rope' | 'bolt' | 'torn' | 'dropped' | 'top' | 'wreck' | 'buried' | 'rescued' | 'stops';
export interface Place { land: Land; noses: Solid[] }
export const placeOf = (land: Land): Place => ({ land: { ...land, solids: [...land.solids, ...BOULDERS] }, noses: noses(land.at) });

/** From the first wheel on the floor until the sun is on the wall. */
export const CLOCK = 350;
export const HIGH = { edge: 2.2, shelf: 3.4, floor: 5, wall: 9.3, race: 10.6, up: 17, top: 22 };
/** Where the slide stops, and where the last climb begins. */
export const RUN = { stops: 2050, from: 345, off: 340, soon: 190, near: 150 };
export const ROPED = { limit: 1.62, tears: 0.021, jerk: 0.05, rests: 0.05, drop: 1.3 };
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** A place beside the rover: so far to its left, and so far in front of its middle. */
export const beside = (r: { x: number; z: number; turn: number }, left: number, ahead: number) => ({ x: r.x + Math.cos(r.turn) * left + Math.sin(r.turn) * ahead, z: r.z - Math.sin(r.turn) * left + Math.cos(r.turn) * ahead });
export const doorOf = (r: Rover) => beside(r, 2.35, 0.4);
export const otherDoor = (r: Rover) => beside(r, -2.35, 0.4);
/** The two joints of the hose, where it freezes. */
export const jointOf = (r: Rover, i: number) => beside(r, i ? -2.5 : 2.5, -2.6);

export function newWater(p: Place, cast: Cast): Water {
  const l = p.land;
  const top = newHang(l.at, EDGE.x, EDGE.z - 1.5);
  const q = along(4);
  const car = newRover(q.x, q.z, q.turn, l);
  const foot = newFoot(q.x, q.z, 0, l);
  return { part: 'rope', t: 0, cast, high: HIGH.edge, left: CLOCK, hull: 100, hang: top, stones: [], shower: 0, mode: 'car', car, foot, guide: foot, with: cast.guide ? 'rides' : 'none', under: [], drill: newDrill(), pump: newPump(), slide: { on: false, at: 0, v: 0, t: 0 }, rolling: [], next: 0, n: 0, anchor: 1, drop: 0, bolts: 0, seat: 9, firm: 0, safe: { x: q.x, z: q.z, turn: q.turn, y: car.y }, dead: [] };
}
export const deep = (w: Water) => (w.part === 'rope' || w.part === 'up' ? EDGE.h - w.hang.y : EDGE.h - (w.mode === 'foot' ? w.foot.y : w.car.y));
export const tanks = (w: Water) => w.pump.litres / PUMP.tank;
/** Is there a ledge here on which the rover can rest? */
export const ledgeAt = (d: number) => LEDGES.some(l => Math.abs(l + 5 - d) < 9);

/** For somebody on foot the rover stands in the way, too. */
function around(w: Water, l: Land): Land {
  const [s, c] = [Math.sin(w.car.turn), Math.cos(w.car.turn)];
  return { ...l, solids: [{ x: w.car.x - s * 1.7, z: w.car.z - c * 1.7, x2: w.car.x + s * 1.7, z2: w.car.z + c * 1.7, r: 1.5, name: 'car' }] };
}
export interface Offer { what: 'in' | 'out' | 'drill' | 'deeper' | 'thaw' | 'drop' }
/** What E would do here. */
export function offer(w: Water): Offer | undefined {
  if (w.part === 'floor' && w.mode === 'car' && Math.abs(w.car.speed) < 1.5) { const d = iceAt(w.car.x, w.car.z); return d < 12 ? { what: 'drill' } : d < 20 ? { what: 'deeper' } : undefined; }
  if (w.part === 'up' && w.pump.litres > PUMP.tank) return { what: 'drop' };
  if (w.mode === 'foot') {
    if (w.part === 'pump' && w.pump.ice >= 0 && far(w.foot, jointOf(w.car, w.pump.ice)) < 1.7) return { what: 'thaw' };
    if (far(w.foot, doorOf(w.car)) < 2.3 || far(w.foot, w.car) < 3.4) return { what: 'in' };
  }
  return undefined;
}
const harm = (w: Water, much: number) => { w.hull = Math.max(0, w.hull - much); };

export function act(w0: Water, m: Moves, p: Place, dt: number): [Water, Event[]] {
  const ev: Event[] = [];
  const w: Water = { ...w0, t: w0.t + dt, safe: { ...w0.safe } };
  const l = p.land;
  const rise = (to: number, each = 0.3) => { w.high = Math.max(w.high, Math.min(to, w.high + each * dt)); };
  if (w.part === 'rope' || w.part === 'up') onRope(w, w0, m, p, dt, ev, rise);
  else if (w.part !== 'done') onWheels(w, w0, m, p, l, dt, ev, rise);
  if (w.hull <= 0 && w0.hull > 0) ev.push('wreck');
  return [w, ev];
}
function onRope(w: Water, w0: Water, m: Moves, p: Place, dt: number, ev: Event[], rise: (to: number, each?: number) => void) {
  const up = w.part === 'up';
  const h = p.land.at;
  const full = tanks(w);
  const was = EDGE.h - w0.hang.y;
  w.hang = hang(w.hang, m.ropes, h, p.noses, dt, full);
  const d = EDGE.h - w.hang.y;
  if (w.hang.hit > HANG.hurts) { harm(w, (w.hang.hit - HANG.hurts) * 4.5); ev.push('bump'); }
  if (!up) for (const q of LEDGES.slice(0, -1)) if (was < q - 42 && d >= q - 42) ev.push('ledge');
  // ------------------------------------------------ whatever comes down from above
  const way = up ? -1 : 1;
  const list = up ? UPS : SHOWERS;
  if (w.shower < list.length && (d - list[w.shower][0]) * way > 0) {
    const [, offs] = list[w.shower++];
    w.stones = [...w.stones.filter(f => !f.gone), ...offs.map((o, i) => { const e = Math.max(1, d - 78 - i * 20); const x = w.hang.x + o; return { x, y: EDGE.h - e, z: wallAt(h, x, e) - 1, v: 9, r: 1.25, spin: o, gone: false }; })];
    ev.push('shower');
  }
  w.stones = w.stones.map(f => falls(f, h, dt));
  for (const f of w.stones) {
    if (f.y < w.hang.y - 60) f.gone = true;
    if (f.gone || Math.hypot(f.x - w.hang.x, f.y - w.hang.y, f.z - w.hang.z) > f.r + HANG.wide * 0.9) continue;
    f.gone = true;
    harm(w, 15);
    w.hang = { ...w.hang, vx: w.hang.vx + (f.x > w.hang.x ? -3 : 3), hit: 7 };
    if (up) w.anchor -= 0.05;
    ev.push('stone');
  }
  if (!up) {
    rise(mix(HIGH.edge, HIGH.shelf, clamp(d / 540)));
    if (d > 540.5 && w.hang.on) { w.part = 'gully'; w.stones = []; w.car = newRover(w.hang.x, w.hang.z, Math.PI, p.land); w.car.speed = 2; w.safe = { x: w.car.x, z: w.car.z, turn: Math.PI, y: w.car.y }; ev.push('foot'); }
    return;
  }
  // ------------------------------------------------ the bolts at the edge, and too much water
  rise(mix(HIGH.up, HIGH.top, clamp(1 - d / RUN.from)), 0.2);
  const load = w.hang.load;
  const bolts = (x: number) => (x > 0.66 ? 0 : x > 0.33 ? 1 : 2);
  w.firm = Math.max(0, w.firm - dt);
  if (!w.firm) w.anchor -= (Math.max(0, Math.min(load, 2.6) - ROPED.limit) * ROPED.tears + Math.max(0, load - 2.6) * ROPED.jerk) * dt + (w.hang.hit > 3 ? (w.hang.hit - 3) * 0.016 : 0);
  const floor = [1, 0.66, 0.33][bolts(w0.anchor)];
  if (m.ropes.down === 0 && w.hang.on && ledgeAt(d) && Math.abs(w.hang.vy) < 0.7) w.anchor = Math.min(Math.max(w.anchor, floor), w.anchor + ROPED.rests * dt);
  const o = bolts(w.anchor);
  if (o > w.bolts) { w.bolts = o; ev.push('bolt'); }
  w.drop = m.use && w.pump.litres > PUMP.tank ? w.drop + dt / ROPED.drop : 0;
  if (w.drop >= 1) { w.drop = 0; w.pump = { ...w.pump, litres: w.pump.litres - PUMP.tank }; ev.push('dropped'); }
  if (w.anchor <= 0) {
    // The bolts come out. Whoever stands at the winch throws themselves into the rope until the second anchor holds it.
    w.anchor = 1; w.bolts = 0; w.firm = 4;
    const heavy = w.pump.litres > PUMP.tank;
    if (heavy) w.pump = { ...w.pump, litres: w.pump.litres - PUMP.tank };
    if (!w.dead.includes(w.cast.rig)) { w.dead = [...w.dead, w.cast.rig]; ev.push('torn'); }
    w.hang = { ...w.hang, line: w.hang.line + 7, vy: w.hang.vy - 4 };
    w.stones = [];
  }
  if (d < 7) { w.part = 'done'; ev.push('top'); }
}
/** When stones come on the way up: so deep, and how far to the side. */
const UPS: [number, number[]][] = [[300, [0]], [205, [3, -2]], [120, [0, -4]]];

function onWheels(w: Water, w0: Water, m: Moves, p: Place, l: Land, dt: number, ev: Event[], rise: (to: number, each?: number) => void) {
  const inCar = w.mode === 'car' && w.part !== 'drill';
  const q0 = w.part === 'gully' ? carved.near(w.car.x, w.car.z) : undefined;
  const n = q0?.way === 0 ? q0 : undefined;
  const loose = n ? clamp((carved.long[0] - n.s) / 60) : 0;
  const heavy = 1 - 0.07 * tanks(w);
  // ------------------------------------------------ driving
  if (inCar || Math.abs(w.car.speed) > 0.01) {
    w.car = drive(w.car, inCar ? m.drive : { ahead: 0, side: 0, burn: true }, l, dt, { loose, gear: w.part === 'gully' ? 1 : 0.9 * heavy });
    if (w.car.bump > 0.15) { harm(w, (w.car.bump - 0.12) * (w.part === 'race' ? 15 : 21)); ev.push('bump'); }
  }
  if (q0?.way === 1) { w.part = 'floor'; w.left = CLOCK; ev.push('floor'); } else if (n) {
    rise(mix(HIGH.shelf, HIGH.floor, clamp(n.s / carved.long[0])));
    if (n.s > carved.long[0] - 22) { w.part = 'floor'; w.left = CLOCK; ev.push('floor'); }
  }
  if (w.part === 'floor' || w.part === 'drill' || w.part === 'pump' || w.part === 'race') {
    w.left = Math.max(0, w.left - dt);
    rise(w.slide.on ? HIGH.race : mix(HIGH.wall, HIGH.floor, clamp(w.left / CLOCK)), w.slide.on ? 0.5 : 0.3);
  }
  const o = offer(w);
  if (w.part === 'floor' && m.press && o?.what === 'drill') {
    const ice = iceAt(w.car.x, w.car.z);
    w.part = 'drill'; w.site = { x: w.car.x, z: w.car.z, turn: w.car.turn, ice }; w.under = layers(ice, w.car.x, w.car.z); w.drill = newDrill(); w.car = { ...w.car, speed: 0, slide: 0 };
    ev.push('drills');
    return;
  }
  if (w.part === 'drill') {
    const [d, list] = bore(w.drill, m.bit, w.under, dt);
    w.drill = d;
    ev.push(...list);
    if (list.includes('blown')) harm(w, 12);
    if (d.done) {
      const q = doorOf(w.car);
      w.part = 'pump'; w.mode = 'foot'; w.pump = { ...newPump(), on: true };
      w.foot = newFoot(q.x, q.z, w.car.turn + Math.PI / 2, l);
      if (w.with === 'rides') { const g = beside(w.car, -4.4, -3.6); w.guide = newFoot(g.x, g.z, w.car.turn + 0.5, l); w.with = 'works'; }
      ev.push('pumps');
    }
    return;
  }
  // ------------------------------------------------ on foot
  const on = around(w, l);
  if (w.mode === 'foot') {
    const busy = o?.what === 'thaw' && m.use;
    w.foot = walk(w.foot, busy ? { ...m.go, x: 0, z: 0, jump: false } : m.go, on, dt);
    if (m.press && o?.what === 'in') { w.mode = 'car'; w.seat = 0; ev.push('in'); if (w.with === 'works') w.with = 'runs'; }
  } else if ((w.seat += dt) > 1.6 && m.press && w.part === 'pump' && Math.abs(w.car.speed) < 1 && w.pump.on) {
    const d = doorOf(w.car); w.mode = 'foot'; w.foot = newFoot(d.x, d.z, w.car.turn, l); ev.push('out');
  }
  if (w.part === 'pump') {
    const [q, list] = pump(w.pump, w.mode === 'foot' && o?.what === 'thaw' && m.use, dt);
    w.pump = q;
    ev.push(...list);
    if (w.mode === 'car' && w.site && far(w.car, w.site) > 2.5) { w.pump = { ...w.pump, on: false }; w.part = 'race'; ev.push('hose'); }
  }
  // ------------------------------------------------ whoever rides along has to run
  if (w.with === 'runs') {
    const d = otherDoor(w.car);
    if (far(w.guide, d) < 1.9 && Math.abs(w.car.speed) < 2.5) { w.with = 'rides'; ev.push('aboard'); }
    else w.guide = walk(w.guide, far(w.guide, d) < 200 ? steps(w.guide, d, on, true) : { x: 0, z: 0, run: false, jump: false }, on, dt);
  } else if (w.with === 'works') w.guide = walk(w.guide, { x: 0, z: 0, run: false, jump: false }, on, dt);
  // ------------------------------------------------ the wall comes down
  const me = w.mode === 'car' ? w.car : w.foot;
  if (!w.slide.on && w.site && (w.left <= 0 || (w.part === 'race' && far(w.car, w.site) > RUN.near))) { w.slide = { on: true, at: w.part === 'race' ? me.x - RUN.soon : Math.min(w.site.x, me.x) - RUN.off, v: 0, t: 0 }; w.next = 2.5; ev.push('slide'); }
  if (w.slide.on) {
    const s = (w.slide = { ...w.slide, t: w.slide.t + dt });
    const gap = me.x - s.at;
    const want = s.t < 1.5 ? 0 : w.part === 'race' ? clamp(15.5 + (gap - 62) * 0.2, 4, 34) : 17;
    s.v += (want - s.v) * Math.min(1, dt * 1.5);
    const old = s.at;
    s.at = Math.min(RUN.stops, s.at + s.v * dt);
    if (s.at >= RUN.stops && old < RUN.stops) ev.push('stops');
    if (w.with === 'runs' && s.at > w.guide.x - 4) { w.with = 'dead'; w.dead = [...w.dead, w.cast.guide!]; ev.push('left'); }
    if (gap < 5 && s.at < RUN.stops) ev.push('buried');
    rolls(w, w0, dt, ev, s.at < RUN.stops - 120);
  }
  if (w.part === 'race' && far(w.car, END) < 15 && w.with !== 'runs') { w.part = 'up'; readyUp(w, p); ev.push('rope'); }
  // ------------------------------------------------ nobody stays at the bottom of a hole
  const c = w.car;
  if (c.ground && Math.abs(c.pitch) < 0.4 && Math.abs(c.roll) < 0.3 && far(w.safe, c) > 5) w.safe = { x: c.x, z: c.z, turn: c.turn, y: c.y };
  if (w.mode === 'car' && m.rescue && w.part !== 'race') {
    if (n) { const q = along(Math.max(4, n.s - 12)); w.car = newRover(q.x, q.z, q.turn, l); } else w.car = newRover(w.safe.x, w.safe.z, w.safe.turn, l);
    w.left = Math.max(1, w.left - 15);
    ev.push('rescued');
  }
}
/** Rocks that jump down from the wall, and cross the way in front of whoever drives there. */
function rolls(w: Water, w0: Water, dt: number, ev: Event[], more: boolean) {
  w.next = w0.next - dt;
  const c = w.car;
  if (w.next <= 0 && more && w.part === 'race' && c.speed > 5) {
    const r = dice(w.n * 7919 + 17); r();
    // It breaks out high up on the wall, where one can see it, and needs seven or eight seconds to come down.
    const [v, size, from, off] = [19 + r() * 5, 1.1 + r() * 1.1, 150 + r() * 45, (r() - 0.5) * 42];
    const t = from / v;
    w.rolling = [...w.rolling.filter(q => q.t < 13), { x: c.x + Math.sin(c.turn) * c.speed * t + off, z: c.z + Math.max(130, Math.cos(c.turn) * c.speed * t + from), vx: 0, vz: -v, r: size, t: 0, hit: false, off }];
    w.next = 2.9 + r() * 2.1; w.n++;
    ev.push('rolls');
  }
  w.rolling = w.rolling.map(q => {
    // While it is still far up, it drifts to where the rover is going to be. From then on it goes straight, and one can steer round it.
    const left = (q.z - c.z - Math.cos(c.turn) * c.speed * 3) / -q.vz;
    const to = c.x + Math.sin(c.turn) * c.speed * Math.max(0, left + 3) + q.off;
    const vx = left > 0.6 ? q.vx + (Math.max(-9, Math.min(9, (to - q.x) / (left + 3))) - q.vx) * Math.min(1, dt * 1.5) : q.vx;
    return { ...q, vx, x: q.x + vx * dt, z: q.z + q.vz * dt, t: q.t + dt };
  });
  for (const q of w.rolling) {
    if (q.hit || far(q, c) > q.r + 2) continue;
    q.hit = true;
    harm(w, 9);
    w.car = { ...c, speed: c.speed * 0.72, slide: c.slide + (Math.cos(c.turn) * q.vx - Math.sin(c.turn) * q.vz) * 0.16, bump: 0.8 };
    ev.push('stone');
  }
}
/** Two hours later the winch has pulled the rover up the gully, and it hangs on the wall again. */
function readyUp(w: Water, p: Place) {
  const x = EDGE.x - 3;
  w.hang = newHang(p.land.at, x, wallAt(p.land.at, x, RUN.from));
  w.stones = []; w.shower = 0; w.mode = 'car'; w.high = HIGH.up; w.rolling = [];
  w.anchor = 1; w.bolts = 0;
}
/** The last moment at which one can begin again. Only what the player did since then is forgotten, and nobody comes back to life who died before. */
export const mark = (w: Water): Water => ({ ...w, hull: Math.max(60, w.hull) });

/** Everything as it is when a part begins. */
export function startOf(p: Place, cast: Cast, part: Part, litres = 0): Water {
  const w = newWater(p, cast);
  w.pump = { ...w.pump, litres };
  if (part === 'rope') return w;
  const sit = (x: number, z: number, turn: number) => { w.car = newRover(x, z, turn, p.land); w.safe = { x, z, turn, y: w.car.y }; };
  const g = along(6);
  sit(g.x, g.z, g.turn);
  w.part = part; w.high = HIGH.shelf;
  if (part === 'gully') return w;
  w.high = HIGH.floor;
  sit(END.x - 14, END.z - 3, -Math.PI / 2);
  if (part === 'floor') return w;
  const b = bedFor(ICE.x + 60, ICE.z, 0, false);
  sit(ICE.x, ICE.z, Math.atan2(ICE.x - b.x, ICE.z - b.z));
  w.left = CLOCK - 95;
  w.site = { x: ICE.x, z: ICE.z, turn: w.car.turn, ice: iceAt(ICE.x, ICE.z) }; w.under = layers(w.site.ice, ICE.x, ICE.z);
  if (part === 'drill') return w;
  w.left -= 65; w.drill = { ...w.drill, hole: w.site.ice + 1.5, at: w.site.ice + 1.5, done: true };
  if (part === 'pump') { const q = doorOf(w.car); w.mode = 'foot'; w.pump.on = true; w.foot = newFoot(q.x, q.z, w.car.turn, p.land); const h = beside(w.car, -4.4, -3.6); w.guide = newFoot(h.x, h.z, w.car.turn + 0.5, p.land); if (cast.guide) w.with = 'works'; return w; }
  w.left = 40; w.high = HIGH.wall; w.car.turn += Math.PI;
  if (part === 'race') return w;
  w.high = HIGH.up; readyUp(w, p); w.part = part;
  return w;
}
/** So many days of water for so many people. Most of it comes back, and a little is lost every day. */
export const daysOf = (litres: number, people: number) => Math.floor(litres / (0.8 * Math.max(1, people)));

// ------------------------------------------------ the computer plays
export function helper(w: Water, p: Place, t: number, both = true): Moves {
  const press = Math.floor(t * 2) !== Math.floor((t - 1 / 60) * 2);
  const l = p.land;
  const o = offer(w);
  if (w.part === 'rope') return { ...REST, ropes: climber(w.hang, p.noses, w.stones, false) };
  if (w.part === 'up') {
    const d = deep(w);
    const c = climber(w.hang, p.noses, w.stones, true, EDGE.x - 3);
    // It rests on every ledge until the bolts are tight again.
    const rest = ledgeAt(d) && w.hang.on && w.anchor < [0.98, 0.64, 0.31][w.bolts] && tanks(w) > 1.2;
    return { ...REST, ropes: rest ? { down: 0, side: 0, kick: false } : c };
  }
  if (w.part === 'gully') {
    const g = lineFor(w.car.x, w.car.z, w.car.speed);
    const off = turn(Math.atan2(g.x - w.car.x, g.z - w.car.z) - w.car.turn) * 1.7;
    const most = 24 - Math.min(9, Math.abs(turn(g.turn - w.car.turn)) * 9);
    return { ...REST, drive: { ahead: w.car.speed < 16 ? 1 : 0, side: clamp(-off * 2.4, -1, 1), burn: w.car.speed > most + 3 } };
  }
  if (w.part === 'floor') {
    const d = far(w.car, ICE);
    if (d < 9) return { ...REST, drive: { ahead: 0, side: 0, burn: true }, press };
    return { ...REST, drive: d < 60 ? steerTo(w.car, ICE, l, 9, 4) : steerTo(w.car, bedFor(w.car.x, w.car.z, w.car.speed, false), l, 21, 0) };
  }
  if (w.part === 'drill') return { ...REST, bit: driller(w.drill) };
  if (w.part === 'pump') {
    const go = w.pump.litres >= (both ? 2 : 1) * PUMP.tank || w.left < 6 || w.slide.on;
    if (w.mode === 'car') return { ...REST, drive: w.with === 'runs' ? { ahead: 0, side: 0, burn: true } : home(w, l) };
    if (go) return o?.what === 'in' ? { ...REST, press } : { ...REST, go: steps(w.foot, doorOf(w.car), around(w, l), true) };
    if (o?.what === 'thaw') return { ...REST, use: true };
    const to = w.pump.ice >= 0 ? jointOf(w.car, w.pump.ice) : beside(w.car, 3.4, -2);
    return far(w.foot, to) < 1 ? REST : { ...REST, go: steps(w.foot, to, around(w, l), w.pump.ice >= 0) };
  }
  return { ...REST, drive: home(w, l) };
}
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Back to the rope, along the river bed. */
function home(w: Water, l: Land): Hands {
  const to = far(w.car, END) < 60 ? END : bedFor(w.car.x, w.car.z, w.car.speed, true);
  // Nose against the wall: back off, and turn round while doing it.
  const off = turn(Math.atan2(to.x - w.car.x, to.z - w.car.z) - w.car.turn);
  if (w.car.speed < 4 && Math.abs(off) > 0.6 && w.slide.on && w.slide.t % 3 < 1.3) return { ahead: -1, side: clamp(off * 2.4, -1, 1), burn: false };
  const threats: Solid[] = w.rolling.filter(q => !q.hit).flatMap(q => { const a = far(q, w.car) / Math.max(8, w.car.speed); return a < 4 ? [{ x: q.x + q.vx * a, z: q.z + q.vz * a, r: q.r + 1 }] : []; });
  return steerTo(w.car, to, { ...l, solids: [...l.solids, ...threats] }, 26, 0);
}
export { ANCHOR, PUMP, END, ICE, EDGE, iceAt };
