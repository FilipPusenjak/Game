// The fleet, as one thing: clear the ground, choose who comes next, bring four ships down, and hold the one that finds no good place.
// The player's hands and the computer's go through the same functions.
import { clamp } from '../noise';
import { aboard, falls, fly, KINDS, lampAt, newFlight, pilot, SHIP, TOUCH, type Flight, type Kind } from './arrive';
import type { Hands } from './fire';
import { newFoot, steps, walk, type Foot, type Go } from './foot';
import type { Land, Solid } from './land';
import { hold, holder, LEAN, newLean, outside, type Lean } from './lean';
import { BLADE, blocksAt, inWay, plough, type Block, type Spot } from './plough';
import { drive, newRover, steerTo, type Rover } from './rover';

/** Who does what. It depends on who is still alive. */
export interface Cast { /** stands at the foot of the ladder */ rig?: string; /** reads the heights aloud */ eyes?: string; /** talks to the ships */ voice?: string; doc?: string }
export function castOf(dead: string[]): Cast {
  const taken: string[] = [];
  const first = (list: string[]) => { const x = list.find(q => !dead.includes(q) && !taken.includes(q)); if (x) taken.push(x); return x; };
  const rig = first(['tuilagi', 'arrieta', 'mbeki', 'bielak', 'weir']);
  const voice = first(['okafor', 'raman', 'weir', 'haddad', 'ito']);
  const eyes = first(['strand', 'ito', 'haddad', 'bielak', 'raman']);
  const doc = first(['lindqvist', 'okafor']);
  return { rig, eyes, voice, doc };
}
export const PARTS = ['ground', 'board', 'come', 'rush', 'hold', 'after', 'done'] as const;
export type Part = (typeof PARTS)[number];

// ------------------------------------------------------------------ where everything is
export interface Spots { ship: Spot; places: Spot[]; /** ground that nobody has looked at */ raw: Spot[]; start: Spot & { turn: number } }
export function spotsOf(s: Spot): Spots {
  const at = (x: number, z: number) => ({ x: s.x + x, z: s.z + z });
  return { ship: s, places: [at(150, 300), at(-130, 360), at(20, 570)], raw: [at(340, 520), at(-330, 600), at(390, 190), at(-150, 800)], start: { ...at(24, 120), turn: 0.15 } };
}
/** Where stones would be in the way. The raw ground stays as it is. */
export const levels = (s: Spots) => s.places.map(q => ({ ...q, r: 26 }));
export function freeOf(s: Spots, before: (x: number, z: number, size: number) => boolean) {
  return (x: number, z: number, size: number) => before(x, z, size) && (size < 0.34 || [...s.places, ...s.raw].every(q => Math.hypot(x - q.x, z - q.z) > 42 + size && !(Math.abs(x - q.x) < 9 + size && z < q.z && z > q.z - 125)));
}
export interface Place { land: Land; at: Spots }

// ------------------------------------------------------------------ what goes on
export interface Pad { state: 'rough' | 'ready' | 'full' | 'blocked'; blocks: Block[]; /** how far its beacon is set up, 0 to 1 */ beacon: number }
export interface Guest { state: 'waits' | 'comes' | 'down' | 'lost'; /** where it stands or lies */ x: number; z: number; /** it came down hard, or had to be held */ hurt: boolean }
export interface Fleet {
  part: Part; t: number; n: number; cast: Cast;
  mode: 'foot' | 'car'; foot: Foot; car: Rover; seat: number; was: boolean;
  /** seconds until the first ship can wait no longer */
  left: number; load: number;
  pads: Pad[]; ships: Record<Kind, Guest>;
  /** how often they have gone round. Every time costs fuel */
  orbit: number; pick: number;
  now?: Kind; /** which place it is called to, or -1 for raw ground */ to: number; goal: Spot;
  flight?: Flight; /** degrees */ tilt: number; lean?: Lean;
  /** ours who have died, and theirs */
  dead: string[]; lost: string[];
  reactor: boolean;
}
export interface Moves { go: Go; drive: Hands; use: boolean; press: boolean; pick: number; /** Space: burn */ push: boolean; /** Enter: the next ship may come */ pass: boolean }
export const REST: Moves = { go: { x: 0, z: 0, run: false, jump: false }, drive: { ahead: 0, side: 0, burn: false }, use: false, press: false, pick: 0, push: false, pass: false };
export type Event = 'bump' | 'shoves' | 'clear' | 'out' | 'in' | 'planted' | 'time' | 'pick' | 'called' | 'again' | 'seen' | 'dark' | 'lit' | 'dry' | 'soft' | 'hard' | 'crash' | 'blocked' | 'leans' | 'burnt' | 'tied' | 'climbs' | 'empty' | 'falls' | 'stands' | 'rigDead' | 'over';
export const TIMES = { heard: 300, late: 105, more: 130, plant: 2.4, rush: 32, after: 5 };
/** How far to the north of a place one stands while its ship comes down. */
export const WATCH = 96;
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const beside = (r: { x: number; z: number; turn: number }, left: number, front: number): Spot => ({ x: r.x + Math.cos(r.turn) * left + Math.sin(r.turn) * front, z: r.z - Math.sin(r.turn) * left + Math.cos(r.turn) * front });
export const doorOf = (r: Rover) => beside(r, 2.35, 0.4);

/** "heard" is whether anybody heard Earth on day ten of the storm. Whoever did not has a third of the time. */
export function newFleet(p: Place, cast: Cast, n: number, heard: boolean): Fleet {
  const { at, land } = p;
  const guest = (): Guest => ({ state: 'waits', x: 0, z: 0, hurt: false });
  const pads = at.places.map((q, i): Pad => (i ? { state: 'rough', blocks: blocksAt(q, n * 5 + i), beacon: 0 } : { state: 'ready', blocks: [], beacon: 1 }));
  return { part: 'ground', t: 0, n, cast, mode: 'car', foot: newFoot(at.start.x, at.start.z, 0, land), car: newRover(at.start.x, at.start.z, at.start.turn, land), seat: 9, was: false, left: heard ? TIMES.heard : TIMES.late, load: 0, pads, ships: { meridian: guest(), anselm: guest(), halcyon: guest(), tern: guest() }, orbit: 0, pick: 0, to: -1, goal: at.places[0], tilt: 0, dead: [], lost: [], reactor: false };
}
export const waiting = (e: Fleet) => KINDS.filter(k => e.ships[k].state === 'waits');
export const rough = (e: Fleet) => e.pads.findIndex(q => q.state === 'rough');
/** What one can choose at the board. */
export const choices = (e: Fleet): (Kind | 'clear')[] => [...waiting(e), ...(rough(e) >= 0 && waiting(e).length ? ['clear' as const] : [])];
/** How much fuel it has if it comes now, or after so many more rounds. */
export const fuelOf = (e: Fleet, k: Kind, more = 0) => Math.max(1, SHIP[k].fuel - SHIP[k].drain * (e.orbit + more));
/** How often it can still go round and land with something to spare. */
export const waits = (e: Fleet, k: Kind) => Math.max(0, Math.floor((fuelOf(e, k) - SHIP[k].needs) / SHIP[k].drain));
/** Where the next ship would come down: a good place, or -1. */
export const nextPad = (e: Fleet) => e.pads.findIndex(q => q.state === 'ready');
const people = (k: Kind) => aboard(k).map(q => q.id);

/** A part of it, from its beginning. What has happened before is in "e". */
export function startOf(p: Place, e: Fleet, part: Part): Fleet {
  const { at, land } = p;
  const q: Fleet = { ...e, part, t: 0, seat: 9, load: 0 };
  const stand = (s: Spot, turn = 0) => { q.mode = 'foot'; q.foot = newFoot(s.x, s.z, turn, land); };
  const park = (s: Spot, turn = 0) => { q.car = newRover(s.x, s.z, turn, land); };
  if (part === 'board') { q.pick = 0; q.now = undefined; q.flight = undefined; q.lean = undefined; q.tilt = 0; }
  if (part === 'ground' && e.orbit > 0) { const s = at.places[Math.max(1, rough(e))]; q.left = TIMES.more; q.mode = 'car'; park({ x: s.x, z: s.z - 60 }); }
  if (part === 'come' && q.now) {
    const k = q.now;
    q.to = nextPad(e);
    q.goal = q.to >= 0 ? at.places[q.to] : at.raw[KINDS.filter(x => e.ships[x].state !== 'waits' && x !== k).length % at.raw.length];
    q.ships = { ...e.ships, [k]: { ...e.ships[k], state: 'comes' } };
    q.flight = newFlight(k, q.goal, land.at, fuelOf(e, k), e.n * 13 + KINDS.indexOf(k), e.orbit);
    q.lean = undefined; q.tilt = 0;
    stand(k === 'halcyon' ? lampAt(q.goal) : { x: q.goal.x, z: q.goal.z - WATCH });
    park({ x: q.goal.x - 7, z: q.goal.z - WATCH - 14 });
  }
  if (part === 'rush') { q.mode = 'car'; q.tilt = LEAN.first; q.lean = undefined; park({ x: q.goal.x - 7, z: q.goal.z - WATCH - 14 }); }
  if (part === 'hold') { const s = ropeAt(q); q.mode = 'car'; if (far(q.car, s) > 7) park(s); q.lean = newLean(e.n * 7 + KINDS.indexOf(e.now!), Math.min(e.tilt, 8)); }
  return q;
}
/** Where the end of the rope lies that hangs from the nose of a ship that leans. */
export const ropeAt = (e: Fleet): Spot => { const s = e.now ? e.ships[e.now] : e.goal; return { x: s.x, z: s.z - 34 }; };
function around(e: Fleet, l: Land): Land {
  const solids: Solid[] = [...l.solids];
  for (const k of KINDS) { const s = e.ships[k]; if (s.state === 'down' || (e.now === k && (e.part === 'rush' || e.part === 'hold'))) solids.push({ x: s.x, z: s.z, r: 6, name: k }); else if (s.state === 'lost') solids.push({ x: s.x, z: s.z, r: 9, name: 'wreck' }); }
  if (e.mode === 'foot') { const [s, c] = [Math.sin(e.car.turn), Math.cos(e.car.turn)]; solids.push({ x: e.car.x - s * 1.7, z: e.car.z - c * 1.7, x2: e.car.x + s * 1.7, z2: e.car.z + c * 1.7, r: 1.5, name: 'car' }); for (const q of e.pads) for (const b of q.blocks) solids.push({ x: b.x, z: b.z, r: b.r * 0.9, name: 'block' }); }
  return { ...l, solids };
}
export interface Offer { what: 'out' | 'in' | 'plant'; i?: number }
/** What E would do here. */
export function offer(e: Fleet, p: Place): Offer | undefined {
  if (e.part !== 'ground') return;
  if (e.mode === 'car') return Math.abs(e.car.speed) < 1 && e.seat > 1.6 ? { what: 'out' } : undefined;
  const i = e.pads.findIndex((q, k) => q.state === 'rough' && !q.blocks.some(b => inWay(p.at.places[k], b)) && far(e.foot, p.at.places[k]) < 5);
  if (i >= 0) return { what: 'plant', i };
  return far(e.foot, e.car) < 4.6 ? { what: 'in' } : undefined;
}

export function act(e0: Fleet, m: Moves, p: Place, dt: number): [Fleet, Event[]] {
  const ev: Event[] = [];
  const e: Fleet = { ...e0, t: e0.t + dt };
  if (e.part === 'ground') onGround(e, m, p, dt, ev);
  else if (e.part === 'board') atBoard(e, m, p, ev);
  else if (e.part === 'come') comes(e, m, p, dt, ev);
  else if (e.part === 'rush') {
    e.car = drive(e.car, m.drive, around(e, p.land), dt);
    if (e.car.bump > 0.2) ev.push('bump');
    e.tilt = LEAN.first + (LEAN.falls - LEAN.first) * (e.t / TIMES.rush) ** 2;
    if (e.t >= TIMES.rush) topples(e, 0, ev);
    else if (far(e.car, ropeAt(e)) < 7 && Math.abs(e.car.speed) < 1.5) { ev.push('tied'); Object.assign(e, startOf(p, { ...e, car: { ...e.car, speed: 0, slide: 0 } }, 'hold')); }
  } else if (e.part === 'hold' && e.lean && e.now) {
    const many = people(e.now).length;
    const was = e.lean;
    e.lean = hold(was, m.drive.ahead, many, dt);
    e.tilt = e.lean.tilt;
    if (outside(e.lean, many) > outside(was, many)) ev.push('climbs');
    if (e.lean.out >= 1 && was.out < 1) ev.push('empty');
    if (e.lean.done === 'falls') topples(e, e.lean.out, ev);
    else if (e.lean.done === 'stands') { e.ships = { ...e.ships, [e.now]: { ...e.ships[e.now], state: 'down', hurt: true } }; if (e.now === 'tern') e.reactor = true; ev.push('stands'); after(e); }
  } else if (e.part === 'after' && e.t >= TIMES.after) {
    if (waiting(e).length) { e.orbit++; Object.assign(e, startOf(p, e, 'board')); } else { e.part = 'done'; ev.push('over'); }
  }
  return [e, ev];
}
function after(e: Fleet) { e.part = 'after'; e.t = 0; }
/** It falls over. Whoever is still inside dies, and so does whoever stands at the ladder. */
function topples(e: Fleet, out: number, ev: Event[]) {
  const k = e.now!;
  const list = people(k);
  // The commander goes last.
  e.lost = [...e.lost, ...list.slice(0, list.length - Math.min(list.length, Math.floor(out * list.length + 1e-6)))];
  if (k === 'tern') e.reactor = out >= 1;
  ev.push('falls');
  if (e.part === 'hold' && e.cast.rig && list.length) { e.dead = [...e.dead, e.cast.rig]; e.cast = castOf([...e.dead, ...gone(e)]); ev.push('rigDead'); }
  e.ships = { ...e.ships, [k]: { ...e.ships[k], state: 'lost' } };
  after(e);
}
/** Whoever has no job now because they were dead before. */
const gone = (e: Fleet) => { const has = new Set(Object.values(e.cast)); return ['tuilagi', 'arrieta', 'mbeki', 'bielak', 'weir', 'okafor', 'raman', 'haddad', 'ito', 'strand', 'lindqvist'].filter(x => !has.has(x) && !e.dead.includes(x)); };
function onGround(e: Fleet, m: Moves, p: Place, dt: number, ev: Event[]) {
  const l = around(e, p.land);
  const o = offer(e, p);
  e.left -= dt;
  if (e.mode === 'car') {
    e.seat += dt;
    e.car = drive(e.car, m.drive, l, dt, e.load > 0 ? { gear: BLADE.gear } : {});
    if (e.car.bump > 0.2) ev.push('bump');
    const was = e.load;
    e.load = 0;
    e.pads = e.pads.map((q, i) => {
      if (q.state !== 'rough' || !q.blocks.length || far(e.car, p.at.places[i]) > 70) return q;
      const [blocks, load] = plough(e.car, q.blocks);
      e.load += load;
      if (blocks === q.blocks) return q;
      if (q.blocks.some(b => inWay(p.at.places[i], b)) && !blocks.some(b => inWay(p.at.places[i], b))) ev.push('clear');
      return { ...q, blocks };
    });
    if (e.load > 0 && was <= 0) ev.push('shoves');
    if (m.press && o?.what === 'out') { const d = doorOf(e.car); e.mode = 'foot'; e.foot = newFoot(d.x, d.z, e.car.turn, p.land); ev.push('out'); }
  } else {
    const busy = o?.what === 'plant' && m.use;
    e.foot = walk(e.foot, busy ? REST.go : m.go, l, dt);
    if (Math.abs(e.car.speed) > 0.01) e.car = drive(e.car, { ahead: 0, side: 0, burn: true }, l, dt);
    if (busy) { const i = o!.i!; const b = Math.min(1, e.pads[i].beacon + dt / TIMES.plant); e.pads = e.pads.map((q, k) => (k === i ? { ...q, beacon: b, state: b >= 1 ? 'ready' : q.state } : q)); if (b >= 1) ev.push('planted'); }
    if (m.press && o?.what === 'in') { e.mode = 'car'; e.seat = 0; ev.push('in'); }
  }
  if (e.left <= 0 || m.pass || (rough(e) < 0 && !ev.includes('planted'))) { if (e.left <= 0) ev.push('time'); Object.assign(e, startOf(p, e, 'board')); }
}
function atBoard(e: Fleet, m: Moves, p: Place, ev: Event[]) {
  const list = choices(e);
  if (m.pick) { e.pick = (e.pick + (m.pick > 0 ? 1 : list.length - 1)) % list.length; ev.push('pick'); }
  if (!m.pass && !m.press) return;
  const x = list[e.pick];
  if (x === 'clear') { e.orbit++; ev.push('again'); Object.assign(e, startOf(p, e, 'ground')); return; }
  e.now = x;
  ev.push('called');
  Object.assign(e, startOf(p, e, 'come'));
}
function comes(e: Fleet, m: Moves, p: Place, dt: number, ev: Event[]) {
  const was = e.flight!;
  const k = was.kind;
  const f = fly(was, { ...m.drive, burn: m.push }, e.goal, p.land.at, dt);
  e.flight = f;
  // With the lamp in their hands nobody walks. After the order to burn one had better run.
  if (k === 'halcyon' && f.lit >= 0) e.foot = walk(e.foot, m.go, around(e, p.land), dt);
  if (k === 'halcyon' && f.lit < 0) { if (f.sees >= 1 && was.sees < 1) ev.push('seen'); if (f.sees <= 0 && was.sees > 0) ev.push('dark'); }
  if (f.lit >= 0 && was.lit < 0) ev.push('lit');
  if (f.fuel <= 0 && was.fuel > 0) ev.push('dry');
  if (!f.done) return;
  const off = far(f, e.goal);
  e.ships = { ...e.ships, [k]: { state: 'down', x: f.x, z: f.z, hurt: f.done === 'hard' } };
  if (far(e.foot, f) < TOUCH.fire - 12) { ev.push('burnt'); return; }
  if (f.done === 'crash') {
    e.ships[k] = { ...e.ships[k], state: 'lost' };
    e.lost = [...e.lost, ...people(k)];
    ev.push('crash');
    if (e.to >= 0 && off < 60) { e.pads = e.pads.map((q, i) => (i === e.to ? { ...q, state: 'blocked' } : q)); ev.push('blocked'); }
    after(e);
  } else if (e.to >= 0 && off < TOUCH.off) {
    e.pads = e.pads.map((q, i) => (i === e.to ? { ...q, state: 'full' } : q));
    if (k === 'tern') e.reactor = true;
    ev.push(f.done);
    after(e);
  } else { ev.push('leans'); Object.assign(e, startOf(p, e, 'rush')); }
}
/** What has come of it. */
export const sum = (e: Fleet) => { const all = KINDS.flatMap(people); return { came: all.length - e.lost.length, all: all.length, down: KINDS.filter(k => e.ships[k].state === 'down').length }; };

// ------------------------------------------------------------------ the computer plays
const ORDER: Kind[] = ['meridian', 'anselm', 'halcyon', 'tern'];
/** "slow" is how many seconds the hands are late, for whoever wants to try that. */
export function helper(e: Fleet, p: Place, t: number, slow = 0): Moves {
  const { at, land } = p;
  const l = around(e, land);
  const o = offer(e, p);
  const press = !e.was;
  if (e.part === 'ground') {
    const i = rough(e);
    if (i < 0) return REST;
    const s = at.places[i];
    const todo = e.pads[i].blocks.filter(b => inWay(s, b));
    if (e.mode === 'foot') {
      if (!todo.length) return o?.what === 'plant' ? { ...REST, use: true } : { ...REST, go: steps(e.foot, s, l, true) };
      return o?.what === 'in' ? { ...REST, press } : { ...REST, go: steps(e.foot, doorOf(e.car), l, true) };
    }
    if (!todo.length) { if (far(e.car, s) < 9) return o?.what === 'out' ? { ...REST, press } : { ...REST, drive: { ahead: 0, side: 0, burn: true } }; return { ...REST, drive: steerTo(e.car, s, l, 15, 6) }; }
    return { ...REST, drive: shove(e.car, s, todo, l) };
  }
  if (e.part === 'board') {
    const list = choices(e);
    const want: Kind | 'clear' = nextPad(e) < 0 && rough(e) >= 0 ? 'clear' : ORDER.find(k => list.includes(k))!;
    const beat = Math.floor(t * 2.5) !== Math.floor((t - 1 / 60) * 2.5);
    if (!beat || e.t < 1.5) return REST;
    return list[e.pick] === want ? { ...REST, pass: true } : { ...REST, pick: 1 };
  }
  if (e.part === 'come' && e.flight) {
    const h = pilot(e.flight, e.goal, land.at, slow);
    const go = e.flight.kind === 'halcyon' && e.flight.lit >= 0 ? steps(e.foot, { x: e.goal.x, z: e.goal.z - WATCH }, l, true) : REST.go;
    return { ...REST, go, drive: { ...h, burn: false }, push: h.burn };
  }
  if (e.part === 'rush') return { ...REST, drive: steerTo(e.car, ropeAt(e), l, 20, 3) };
  if (e.part === 'hold' && e.lean) return { ...REST, drive: { ahead: holder(e.lean), side: 0, burn: false } };
  return REST;
}
/** Straight through a stone, and on until it is out. Whoever stands too near to turn goes back first. */
function shove(r: Rover, s: Spot, todo: Block[], l: Land): Hands {
  const [sn, cs] = [Math.sin(r.turn), Math.cos(r.turn)];
  const seen = todo.map(b => { const [dx, dz] = [b.x - r.x, b.z - r.z]; const a = dx * sn + dz * cs, q = dx * cs - dz * sn; return { b, a, q, d: Math.hypot(a, q), off: Math.atan2(q, a) }; });
  const on = seen.find(x => x.a > 0 && x.a < BLADE.ahead + x.b.r + 0.5 && Math.abs(x.q) < BLADE.wide + 0.2);
  if (on) return { ahead: 1, side: clamp(-on.q * 0.35, -1, 1), burn: false };
  const best = seen.sort((x, y) => x.d + Math.abs(x.off) * 9 - y.d - Math.abs(y.off) * 9)[0];
  const off = Math.abs(best.off);
  // Going back goes on until the stone lies right in front, or there is room enough. Otherwise one drives round it for ever.
  const back = r.speed < -0.5;
  if (best.d < (back ? 21 : 15) && off > (back ? 0.12 : 0.35 + best.d * 0.025)) {
    if (off < 1.75) return { ahead: -1, side: clamp(best.off * 1.2, -1, 1), burn: false };
    return steerTo(r, { x: r.x + sn * 20, z: r.z + cs * 20 }, l, 9);
  }
  return steerTo(r, best.b, l, far(r, s) > 45 ? 22 : 11);
}
/** What the player's hands did a moment ago: a key that is held down is pressed only once. */
export const held = (e: Fleet, m: Moves): Fleet => ({ ...e, was: m.press });
export { falls };
