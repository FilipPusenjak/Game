// The dark, as one thing: fetch the batteries before the wall of dust comes, race it home, and then live for weeks without the sun.
// The player's hands and the computer's go through the same functions.
import { clamp, dice, smooth } from '../noise';
import type { Hands } from './fire';
import { newFoot, steps, walk, type Foot, type Go } from './foot';
import type { Land, Solid } from './land';
import { ahead, best, calm, DAYS, fixed, flip, free, newPower, newStart, next as needs, restart, SWITCHES, until, type Id, type Power, type Start } from './power';
import { drive, newRover, steerTo, type Rover } from './rover';

/** Who does what. It depends on who is still alive. */
export interface Cast { /** is in the way when a sail tears */ hurt?: string; /** helps with the boxes */ mate?: string; /** does not find the way back */ lost?: string; /** knows the reactor */ watt?: string; doc?: string }
export function castOf(dead: string[]): Cast {
  const taken: string[] = [];
  const first = (list: string[]) => { const x = list.find(q => !dead.includes(q) && !taken.includes(q)); if (x) taken.push(x); return x; };
  const watt = first(['weir', 'raman', 'okafor']);
  const doc = first(['lindqvist', 'okafor']);
  const mate = first(['tuilagi', 'raman', 'bielak', 'okafor', 'haddad', 'mbeki']);
  const lost = first(['strand', 'bielak', 'ito', 'mbeki', 'raman']);
  const hurt = first(['arrieta', 'mbeki', 'ito', 'haddad', 'bielak']);
  return { hurt, mate, lost, watt, doc };
}
export const PARTS = ['field', 'race', 'box', 'days', 'line', 'lost', 'black', 'sun', 'done'] as const;
export type Part = (typeof PARTS)[number];

// ------------------------------------------------------------------ where everything is
/** The wind blows to where this points. The wall comes from the other side. */
export const WIND = { x: 0.83, z: 0.558 };
const SIDE = { x: -WIND.z, z: WIND.x };
export const SAILS = Array.from({ length: 10 }, (_, i) => ({ u: i < 5 ? -17 : 17, v: ((i % 5) - 2) * 21 }));
export const FIELD = { x: -1230, z: 150 };
export interface Post { x: number; z: number }
export interface Spots {
  ship: Post; field: Post; sails: Post[];
  /** the posts with lamps: from the field to the ship, and from the ship to the reactor */
  road: Post[]; line: Post[];
  box: Post; stand: Post; core: Post; fins: Post[];
  /** where the line is torn, and where the one who is lost may lie: so far from there, and so far round from where the wind goes */
  torn: number; parks: Post & { turn: number };
}
const from = (a: Post, u: number, v: number): Post => ({ x: a.x + WIND.x * u + SIDE.x * v, z: a.z + WIND.z * u + SIDE.z * v });
const between = (a: Post, b: Post, each: number) => { const d = Math.hypot(b.x - a.x, b.z - a.z); const n = Math.max(1, Math.round(d / each)); return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })); };
export function spotsOf(s: Post): Spots {
  const field = { x: s.x + FIELD.x, z: s.z + FIELD.z };
  const box = { x: s.x - 1, z: s.z + 13.4 };
  const stand = { x: box.x, z: box.z + 1.25 };
  const core = { x: s.x - 34, z: s.z + 176 };
  const parks = { x: s.x - 17, z: s.z + 21, turn: Math.PI / 2 };
  const fins = [0, 1, 2, 3].map(i => { const a = ((i + 0.5) / 4) * Math.PI * 2; return { x: core.x + Math.sin(a) * 2.15, z: core.z + Math.cos(a) * 2.15 }; });
  return { ship: s, field, sails: SAILS.map(q => from(field, q.u, q.v)), road: between(from(field, 30, 0), { x: parks.x - 9, z: parks.z - 2 }, 27), line: between({ x: box.x - 1.5, z: box.z + 7 }, { x: core.x + 2.6, z: core.z - 6 }, 18), box, stand, core, fins, torn: 4, parks };
}
/** No rocks where people run about in the dark. */
export function freeOf(s: Spots, before: (x: number, z: number, size: number) => boolean) {
  const near = (l: Post[], x: number, z: number) => { const [a, b] = [l[0], l[l.length - 1]]; const [dx, dz] = [b.x - a.x, b.z - a.z]; const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
  return (x: number, z: number, size: number) => before(x, z, size) && (Math.hypot(x - s.field.x, z - s.field.z) > 62 || size < 0.34) && near(s.road, x, z) > (size < 0.7 ? 0 : 6 + size) && near(s.line, x, z) > (size < 0.34 ? 1 : 3.5 + size) && (Math.hypot(x - s.core.x, z - s.core.z) > 9 + size) && (Math.hypot(x - s.line[s.torn].x, z - s.line[s.torn].z) > 50 || size < 0.34);
}
export interface Place { land: Land; at: Spots }
/** What stands beside the ship, counted from its middle. */
export const CAMP = { garden: { x: -13.5, z: 9.5 }, tank: { x: -7.2, z: 14.6 }, dish: { x: -10, z: 4.5 } };
/** What nobody can walk through: the masts of the sails, the switch box, the reactor and the camp. */
export function solidsOf(s: Spots): Solid[] {
  return [...s.sails.flatMap(q => [-4.6, 4.6].map(v => ({ ...from(q, 0, v), r: 0.16, name: 'mast' }))), { x: s.box.x - 0.9, z: s.box.z, x2: s.box.x + 0.9, z2: s.box.z, r: 0.34, name: 'box' }, { x: s.core.x, z: s.core.z, r: 1.45, name: 'core' }, { x: s.ship.x + CAMP.garden.x, z: s.ship.z + CAMP.garden.z - 4, x2: s.ship.x + CAMP.garden.x, z2: s.ship.z + CAMP.garden.z + 5.4, r: 2.3, high: 2.2, name: 'garden' }, { x: s.ship.x + CAMP.tank.x, z: s.ship.z + CAMP.tank.z, r: 1.15, high: 3.2, name: 'tank' }, { x: s.ship.x + CAMP.dish.x, z: s.ship.z + CAMP.dish.z, r: 0.3, name: 'dish' }];
}

// ------------------------------------------------------------------ what goes on
export interface Helper { foot: Foot; does: 'walks' | 'pulls' | 'carries' | 'comes' | 'aboard' | 'lies' | 'held' | 'dead' | 'none'; /** which box, and how long already */ box: number; t: number }
export interface Dark {
  part: Part; t: number; n: number; cast: Cast;
  mode: 'foot' | 'car'; foot: Foot; car: Rover; seat: number; was: boolean;
  /** where the ten batteries are */
  boxes: ('sail' | 'hand' | 'car')[]; pull: number; carry?: 'box' | 'hurt' | 'lost';
  mate: Helper; hurt: Helper;
  /** how far the wall of dust has come, seen from the middle of the field, and how fast it is */
  wall: number; quick: number;
  /** a sail has torn loose, and how far somebody has been cut free */
  torn: boolean; cut: number;
  /** seconds: the air of whoever is hurt, and what the motors of the rover still take */
  leak: number; clog: number; off: number;
  power: Power; pick: number;
  /** the days that pass now */
  pass: Power[]; day: number;
  /** out on the line: how much the air has charged the suit, how warm it is, when the next flash comes, and how long one lies on the ground after one */
  charge: number; warm: number; flash: number; down: number; fins: number;
  /** the search */
  who: Post; felt: boolean; found: boolean; left: number;
  start: Start;
  dead: string[];
  /** who cannot breathe any more when the air stands still, in this order */
  cold: string[];
}
export interface Moves { go: Go; drive: Hands; use: boolean; press: boolean; /** -1 up, 1 down: the next switch */ pick: number; /** Space: one hand on the ground, or push the reactor */ push: boolean; /** the days may pass */ pass: boolean; rescue?: boolean }
export const REST: Moves = { go: { x: 0, z: 0, run: false, jump: false }, drive: { ahead: 0, side: 0, burn: false }, use: false, press: false, pick: 0, push: false, pass: false };
export type Event = 'took' | 'stowed' | 'mateStowed' | 'warned' | 'torn' | 'free' | 'hurtIn' | 'calls' | 'out' | 'aboard' | 'left' | 'drives' | 'hit' | 'stalled' | 'bump' | 'home' | 'hurtDead' | 'flip' | 'stuck' | 'passes' | 'day' | 'fuse' | 'lostIt' | 'glows' | 'bolt' | 'spark' | 'swept' | 'frozen' | 'back' | 'felt' | 'found' | 'lifted' | 'lostDead' | 'on' | 'refused' | 'trip' | 'again' | 'dies' | 'dark' | 'light' | 'rescued' | 'tooSoon';

export const FAR = 4900;
export const TIMES = { pull: 1.1, slowPull: 7, wall: 132, warn: 60, tear: 96, cut: 2.2, leak: 260, clog: 165, warm: 205, cold: 155, sweep: 5.5, left: 205, each: 1.15 };
export const SWEEP = { stand: 0.006, walk: 0.008, run: 0.034, brush: 0.1, ground: 0.42, spark: 26, warn: 2.3, lies: 1.5 };
export const ROPE = { long: 42, near: 1.25, sees: 5.5 };
/** How much one sees in the middle of it, in metres. */
export const SIGHT = { race: 15, line: 8 };
const far = (a: Post, b: Post) => Math.hypot(a.x - b.x, a.z - b.z);
const mid = (a: Post, p: Spots) => (a.x - p.field.x) * WIND.x + (a.z - p.field.z) * WIND.z;
/** 0 is clear air, 1 is the inside of the storm. */
export const inside = (e: Dark, at: Post, p: Spots) => (e.part === 'field' || e.part === 'race' ? smooth(-30, 70, e.wall - mid(at, p)) : 1);
export const beside = (r: { x: number; z: number; turn: number }, left: number, front: number): Post => ({ x: r.x + Math.cos(r.turn) * left + Math.sin(r.turn) * front, z: r.z - Math.sin(r.turn) * left + Math.cos(r.turn) * front });
export const doorOf = (r: Rover) => beside(r, 2.35, 0.4);
export const rackOf = (r: Rover) => beside(r, 0, -3.1);
export const stowed = (e: Dark) => e.boxes.filter(b => b === 'car').length;
/** How far somebody is from a line of posts, and where on it. */
export function online(l: Post[], a: Post) { let best = { d: 1e9, i: 0, side: 0 }; for (let i = 0; i < l.length - 1; i++) { const [p, q] = [l[i], l[i + 1]]; const [dx, dz] = [q.x - p.x, q.z - p.z]; const t = clamp(((a.x - p.x) * dx + (a.z - p.z) * dz) / (dx * dx + dz * dz)); const [ex, ez] = [a.x - p.x - dx * t, a.z - p.z - dz * t]; const d = Math.hypot(ex, ez); if (d < best.d) best = { d, i: i + t, side: Math.sign(dx * ez - dz * ex) }; } return best; }

const person = (q: Post, l: Land, on?: string): Helper => ({ foot: newFoot(q.x, q.z, 0, l), does: on ? 'walks' : 'none', box: -1, t: 0 });
/** One lies downwind of the place where the line is torn, to one side or the other. */
export function whereLost(n: number, p: Spots): Post { const r = dice(n * 7919 + 13); r(); const a = Math.atan2(WIND.x, WIND.z) + (r() < 0.5 ? -1 : 1) * (0.28 + r() * 0.5); const d = 25 + r() * 11; const q = p.line[p.torn]; return { x: q.x + Math.sin(a) * d, z: q.z + Math.cos(a) * d }; }
export function newDark(p: Place, cast: Cast, n: number, cold: string[]): Dark {
  const { at, land } = p;
  const car = newRover(at.field.x, at.field.z, Math.atan2(WIND.x, WIND.z), land);
  const me = from(at.field, -6, 5);
  const power = newPower(0, false);
  return { part: 'field', t: 0, n, cast, mode: 'foot', foot: newFoot(me.x, me.z, Math.atan2(-WIND.x, -WIND.z), land), car, seat: 9, was: false, boxes: at.sails.map(() => 'sail'), pull: 0, mate: person(from(at.field, -8, -9), land, cast.mate), hurt: person(from(at.field, 9, 12), land, cast.hurt), wall: -FAR, quick: FAR / TIMES.wall, torn: false, cut: 0, leak: TIMES.leak, clog: TIMES.clog, off: 0, power, pick: 1, pass: [], day: 0, charge: 0, warm: TIMES.warm, flash: 13, down: 0, fins: 0, who: whereLost(n, at), felt: false, found: false, left: TIMES.left, start: newStart(power, false), dead: [], cold };
}
/** A part of it, from its beginning. What has happened before is in "e". */
export function startOf(p: Place, e: Dark, part: Part): Dark {
  const { at, land } = p;
  const q: Dark = { ...e, part, mode: 'foot', carry: undefined, charge: 0, flash: 12, down: 0, warm: e.power.on.beds ? TIMES.warm : TIMES.cold, pull: 0, seat: 9 };
  const put = (s: Post, turn: number) => { q.foot = newFoot(s.x, s.z, turn, land); };
  if (part === 'box' || part === 'black') { put(at.stand, Math.PI); q.pick = part === 'black' ? 0 : q.power.hurt ? 1 : 2; if (part === 'black') q.start = newStart(q.power, q.power.hurt); }
  if (part === 'line') { put({ x: at.line[0].x, z: at.line[0].z - 1 }, Math.atan2(at.core.x - at.box.x, at.core.z - at.box.z)); q.fins = 0; }
  if (part === 'lost') { const s = at.line[at.torn]; put({ x: s.x + 0.8, z: s.z }, Math.atan2(WIND.x, WIND.z)); q.felt = q.found = false; q.left = TIMES.left; }
  // Whoever begins with the race sits in the rover, and the others are on board.
  if (part === 'race') { q.mode = 'car'; for (const who of ['mate', 'hurt'] as const) if (!['none', 'dead'].includes(q[who].does)) q[who] = { ...q[who], does: 'aboard' }; }
  if (part !== 'field' && part !== 'race') q.car = newRover(at.parks.x, at.parks.z, at.parks.turn, land);
  return q;
}
function around(e: Dark, l: Land): Land {
  const [s, c] = [Math.sin(e.car.turn), Math.cos(e.car.turn)];
  return { ...l, solids: [...l.solids, { x: e.car.x - s * 1.7, z: e.car.z - c * 1.7, x2: e.car.x + s * 1.7, z2: e.car.z + c * 1.7, r: 1.5, name: 'car' }] };
}
export interface Offer { what: 'pull' | 'stow' | 'cut' | 'lift' | 'seat' | 'call' | 'out' | 'sweep' | 'home' | 'pick' | 'giveUp'; i?: number }
/** What E would do here. */
export function offer(e: Dark, p: Place): Offer | undefined {
  const f = e.foot;
  const { at } = p;
  if (e.mode === 'car') return e.part === 'field' && Math.abs(e.car.speed) < 1 && e.seat > 1.6 ? { what: 'out' } : undefined;
  if (e.part === 'field') {
    const byCar = far(f, e.car) < 4.6;
    if (e.carry === 'box') return byCar ? { what: 'stow' } : undefined;
    if (e.carry === 'hurt') return byCar ? { what: 'seat' } : undefined;
    if (e.hurt.does === 'lies' && far(f, e.hurt.foot) < 2.2) return { what: e.cut < 1 ? 'cut' : 'lift' };
    let [i, d] = [-1, 1.9];
    at.sails.forEach((s, k) => { const q = far(f, s); if (e.boxes[k] === 'sail' && q < d) { d = q; i = k; } });
    if (i >= 0) return { what: 'pull', i };
    if (byCar) return { what: 'call' };
  }
  if (e.part === 'line') { const i = at.fins.findIndex(q => far(f, q) < 1.5); if (i >= 0 && e.power.fins[i] < 1) return { what: 'sweep', i }; if (e.fins > 0 && far(f, at.stand) < 3.2) return { what: 'home' }; }
  if (e.part === 'lost') { if (!e.carry && e.found && far(f, e.who) < 2.1) return { what: 'lift' }; if (far(f, at.stand) < 3.4) return { what: e.carry ? 'home' : 'giveUp' }; }
  return;
}
/** The day at which somebody stands at the box again. */
export const stop = (e: Dark) => (e.power.day < DAYS.sweep ? DAYS.sweep : e.power.day < DAYS.lost && e.cast.lost ? DAYS.lost : DAYS.night);

export function act(e0: Dark, m: Moves, p: Place, dt: number): [Dark, Event[]] {
  const ev: Event[] = [];
  const e: Dark = { ...e0, t: e0.t + dt };
  if (e.part === 'field' || e.part === 'race') outside(e, e0, m, p, dt, ev);
  else if (e.part === 'box') atBox(e, m, ev);
  else if (e.part === 'days') {
    e.day += dt / TIMES.each;
    const i = Math.min(e.pass.length, Math.floor(e.day));
    const n = Math.min(e0.pass.length, Math.floor(e0.day));
    for (let k = n; k < i; k++) {
      const q = e.pass[k];
      ev.push('day');
      if (q.gone.length > e.power.gone.length) ev.push('lostIt');
      if (e.power.hurt && !q.hurt && e.cast.hurt) { e.dead = [...e.dead, e.cast.hurt]; ev.push('hurtDead'); }
      if (q.dark.length) ev.push('fuse');
      e.power = q;
    }
    if (e.day >= e.pass.length + 0.8) { const was = e.power; const to: Part = was.dark.length ? 'box' : was.day === DAYS.sweep ? 'line' : was.day === DAYS.lost && e.cast.lost ? 'lost' : was.day >= DAYS.night ? 'black' : 'box'; Object.assign(e, startOf(p, { ...e, power: { ...was, dark: [] } }, to)); }
  } else if (e.part === 'line' || e.part === 'lost') onFoot(e, e0, m, p, dt, ev);
  else if (e.part === 'black') {
    if (m.pick) e.pick = turn(e.power, e.pick, m.pick);
    const [s, list] = restart(e.start, m.push, m.press ? SWITCHES[e.pick].id : undefined, dt);
    e.start = s;
    for (const x of list) {
      if (x.what === 'dies') { const who = nextDead(e); if (who) { e.dead = [...e.dead, who]; ev.push('dies'); } if (!nextDead(e)) ev.push('dark'); }
      else if (x.what === 'lost') { if (x.id === 'sick') { if (e.cast.hurt) e.dead = [...e.dead, e.cast.hurt]; e.power = { ...e.power, hurt: false }; ev.push('hurtDead'); } else { e.power = { ...e.power, gone: [...e.power.gone, x.id!] }; ev.push('lostIt'); } }
      else if (x.what === 'done') { ev.push('light'); e.part = 'sun'; e.t = 0; }
      else ev.push(x.what === 'back' ? 'again' : x.what === 'on' ? 'on' : x.what);
    }
  }
  return [e, ev];
}
const nextDead = (e: Dark) => e.cold.find(x => !e.dead.includes(x));
const turn = (p: Power, i: number, by: number) => { let k = i; do k = (k + (by > 0 ? 1 : SWITCHES.length - 1)) % SWITCHES.length; while (fixed(p, SWITCHES[k].id) && SWITCHES[k].id !== 'air'); return k; };
function atBox(e: Dark, m: Moves, ev: Event[]) {
  if (m.pick) e.pick = turn(e.power, e.pick, m.pick);
  const id = SWITCHES[e.pick].id;
  if (m.press) { if (fixed(e.power, id)) ev.push('stuck'); else { e.power = flip(e.power, id); ev.push('flip'); } }
  if (m.pass) { e.pass = until({ ...e.power, dark: [] }, stop(e)); e.day = 0; e.part = 'days'; ev.push('passes'); }
}
function outside(e: Dark, e0: Dark, m: Moves, p: Place, dt: number, ev: Event[]) {
  const { at, land } = p;
  const l = around(e, land);
  const me = e.mode === 'car' ? e.car : e.foot;
  // ------------------------------------------------ the wall comes
  if (e.part === 'race') {
    // It catches everybody about half way, and from then on nobody sees anything.
    const gap = mid(e.car, at) - e.wall;
    const way = far(at.field, at.ship);
    const time = clamp((way * 0.34 - mid(e.car, at)) / 15, 1.5, 60);
    const want = gap > 0 ? clamp((gap + 15 * time) / time, FAR / TIMES.wall, 95) : 34;
    e.quick += clamp(want - e.quick, -12 * dt, 12 * dt);
  }
  e.wall += e.quick * dt;
  const t = e.t;
  if (e.part === 'field' && t >= TIMES.warn && e0.t < TIMES.warn) ev.push('warned');
  if (e.part === 'field' && t >= TIMES.tear && !e.torn) { e.torn = true; ev.push('torn'); if (['walks', 'pulls', 'carries'].includes(e.hurt.does)) { if (e.hurt.does === 'carries') e.boxes = e.boxes.map((b, i) => (i === e.hurt.box ? 'sail' : b)); e.hurt = { ...e.hurt, does: 'lies', box: -1, t: 0 }; } }
  if (e.hurt.does === 'lies' || e.hurt.does === 'held' || (e.hurt.does === 'aboard' && e.power.hurt)) { e.leak -= dt; if (e.leak <= 0 && e0.leak > 0) { if (e.carry === 'hurt') e.carry = undefined; e.hurt = { ...e.hurt, does: 'dead' }; e.power = { ...e.power, hurt: false }; if (e.cast.hurt) e.dead = [...e.dead, e.cast.hurt]; ev.push('hurtDead'); } }
  if (inside(e, me, at) > 0.5 && inside(e0, me, at) <= 0.5) ev.push('hit');
  // ------------------------------------------------ the helpers
  for (const who of ['mate', 'hurt'] as const) e[who] = help(e, e[who], p, l, dt, ev);
  // ------------------------------------------------ the player
  const o = offer(e, p);
  let hands: Hands = { ahead: 0, side: 0, burn: true };
  if (e.mode === 'foot') {
    const busy = (o?.what === 'pull' || o?.what === 'cut') && m.use;
    e.foot = walk(e.foot, busy ? { ...m.go, x: 0, z: 0, jump: false } : { ...m.go, load: !!e.carry }, l, dt);
    if (o?.what === 'pull' && m.use) { e.pull += dt; if (e.pull >= TIMES.pull) { e.pull = 0; e.carry = 'box'; e.boxes = e.boxes.map((b, i) => (i === o.i ? 'hand' : b)); for (const who of ['mate', 'hurt'] as const) if (e[who].box === o.i) e[who] = { ...e[who], does: 'walks', box: -1 }; ev.push('took'); } } else e.pull = 0;
    if (o?.what === 'cut' && m.use) { e.cut = Math.min(1, e.cut + dt / TIMES.cut); if (e.cut >= 1) ev.push('free'); }
    if (e.carry === 'hurt') e.hurt = { ...e.hurt, foot: { ...e.foot } };
    if (m.press) {
      if (o?.what === 'stow') { e.carry = undefined; e.boxes = e.boxes.map(b => (b === 'hand' ? 'car' : b)); ev.push('stowed'); }
      if (o?.what === 'lift') { e.carry = 'hurt'; e.hurt = { ...e.hurt, does: 'held' }; ev.push('lifted'); }
      if (o?.what === 'seat') { e.carry = undefined; e.hurt = { ...e.hurt, does: 'aboard' }; e.power = { ...e.power, hurt: true }; ev.push('hurtIn'); }
      if (o?.what === 'call') { e.mode = 'car'; e.seat = 0; ev.push('calls'); for (const who of ['mate', 'hurt'] as const) if (['walks', 'pulls', 'carries'].includes(e[who].does)) { if (e[who].does !== 'carries') e[who] = { ...e[who], does: 'comes', box: -1 }; } }
    }
  } else {
    e.seat += dt;
    hands = m.drive;
    if (m.press && o?.what === 'out') { const d = doorOf(e.car); e.mode = 'foot'; e.foot = newFoot(d.x, d.z, e.car.turn, land); ev.push('out'); for (const who of ['mate', 'hurt'] as const) if (e[who].does === 'aboard' && !(who === 'hurt' && e.power.hurt)) { const q = beside(e.car, who === 'mate' ? -2.6 : 2.6, -0.6); e[who] = { ...e[who], does: 'comes', foot: newFoot(q.x, q.z, e.car.turn, land) }; } }
    const away = far(e.car, at.field);
    if (e.part === 'field' && away > 16) {
      e.part = 'race';
      ev.push('drives');
      for (const who of ['mate', 'hurt'] as const) if (!['aboard', 'none', 'dead'].includes(e[who].does)) { e[who] = { ...e[who], does: 'dead' }; const name = e.cast[who]; if (name) { e.dead = [...e.dead, name]; ev.push('left'); } }
    }
  }
  const storm = inside(e, e.car, at);
  if (e.mode === 'car' || Math.abs(e.car.speed) > 0.01) {
    e.car = drive(e.car, hands, land, dt, { storm });
    if (e.car.bump > 0.2) ev.push('bump');
    if (m.rescue && e.part === 'race') { const q = online(at.road, e.car); const i = Math.floor(q.i); const [a, b] = [at.road[i], at.road[Math.min(i + 1, at.road.length - 1)]]; e.car = newRover(a.x - 3, a.z + 3, Math.atan2(b.x - a.x, b.z - a.z), land); e.clog -= 6; ev.push('rescued'); }
  }
  if (e.part === 'race') {
    if (storm > 0.5) { e.clog -= dt; if (e.clog <= 0 && e0.clog > 0) ev.push('stalled'); }
    e.off = online(at.road, e.car).d;
    if (far(e.car, at.parks) < 24 && Math.abs(e.car.speed) < 30) { ev.push('home'); const hurt = e.power.hurt; Object.assign(e, startOf(p, { ...e, power: newPower(stowed(e), hurt), pick: 1 }, 'box')); }
  }
}
function help(e: Dark, h: Helper, p: Place, l: Land, dt: number, ev: Event[]): Helper {
  const { at } = p;
  const rack = rackOf(e.car);
  const go = (to: Post, run: boolean, load = false): Foot => walk(h.foot, { ...steps(h.foot, to, l, run), load }, l, dt);
  if (h.does === 'walks') {
    let box = h.box;
    if (box < 0 || e.boxes[box] !== 'sail') {
      box = -1;
      let d = 1e9;
      const other = h === e.mate ? e.hurt : e.mate;
      // They begin far from the player, and leave them the near ones.
      at.sails.forEach((s, i) => { const q = far(s, h.foot) - far(s, e.foot) * 0.3; if (e.boxes[i] === 'sail' && other.box !== i && q < d) { d = q; box = i; } });
    }
    if (box < 0 || e.t > (h === e.mate ? TIMES.tear - 26 : TIMES.wall - 34)) return { ...h, does: 'comes', box: -1 };
    if (far(h.foot, at.sails[box]) < 1.5) return { ...h, does: 'pulls', box, t: 0 };
    return { ...h, box, foot: go(at.sails[box], false) };
  }
  if (h.does === 'pulls') {
    if (e.boxes[h.box] !== 'sail') return { ...h, does: 'walks', box: -1 };
    const t = h.t + dt;
    const foot = walk(h.foot, { x: 0, z: 0, run: false, jump: false }, l, dt);
    if (t < TIMES.slowPull) return { ...h, t, foot };
    e.boxes = e.boxes.map((b, i) => (i === h.box ? 'hand' : b));
    return { ...h, does: 'carries', t: 0, foot };
  }
  if (h.does === 'carries') {
    if (far(h.foot, e.car) < 4.4) { e.boxes = e.boxes.map((b, i) => (i === h.box ? 'car' : b)); ev.push('mateStowed'); return { ...h, does: e.mode === 'car' ? 'comes' : 'walks', box: -1 }; }
    return { ...h, foot: go(rack, false, true) };
  }
  if (h.does === 'comes') {
    if (e.mode === 'car' && far(h.foot, e.car) < 4.6) { ev.push('aboard'); return { ...h, does: 'aboard' }; }
    if (e.mode === 'foot' && e.t < TIMES.tear - 26 && e.boxes.some((b, i) => b === 'sail' && e.mate.box !== i && e.hurt.box !== i)) return { ...h, does: 'walks', box: -1 };
    return { ...h, foot: far(h.foot, e.car) < 4.2 ? walk(h.foot, { x: 0, z: 0, run: false, jump: false }, l, dt) : go(h === e.mate ? beside(e.car, -3.4, 0.4) : doorOf(e.car), true) };
  }
  return h;
}
function onFoot(e: Dark, e0: Dark, m: Moves, p: Place, dt: number, ev: Event[]) {
  const { at, land } = p;
  const l = around(e, land);
  const o = offer(e, p);
  const line = e.part === 'line';
  e.down = Math.max(0, e.down - dt);
  const kneels = m.push && !e.carry && e.down <= 0;
  const busy = o?.what === 'sweep' && m.use && !kneels;
  const still = busy || kneels || e.down > 0;
  let go: Go = still ? { x: 0, z: 0, run: false, jump: false } : { ...m.go, jump: false, load: !!e.carry };
  const long = Math.hypot(go.x, go.z);
  if (!line) {
    // The rope: nobody gets further than it is long.
    const s = at.line[at.torn];
    const d = far(e.foot, s);
    const free = !e.carry && !far2home(e, at);
    if (free && d > ROPE.long && long > 0) { const [ux, uz] = [(e.foot.x - s.x) / d, (e.foot.z - s.z) / d]; const out = go.x * ux + go.z * uz; if (out > 0) go = { ...go, x: go.x - ux * (out + 0.06), z: go.z - uz * (out + 0.06) }; }
  }
  e.foot = walk(e.foot, go, l, dt);
  if (line) {
    // ------------------------------------------------ the air is full of sparks
    const was = e.flash;
    e.flash -= dt;
    if (e.flash < SWEEP.warn && was >= SWEEP.warn) ev.push('glows');
    const v = Math.hypot(e.foot.vx, e.foot.vz);
    e.charge = clamp(e.charge + (kneels ? -SWEEP.ground : SWEEP.stand + (v > 3.4 ? SWEEP.run : v > 0.5 ? SWEEP.walk : 0) + (busy ? SWEEP.brush : 0)) * dt);
    const spark = () => { e.warm -= SWEEP.spark; e.down = SWEEP.lies; e.charge = 0; ev.push('spark'); };
    if (e.charge >= 1) spark();
    if (e.flash <= 0) { const r = dice(e.n * 31 + Math.round(e.warm * 10)); r(); e.flash = 11 + r() * 9; ev.push('bolt'); if (!kneels && e.down <= 0) spark(); }
    if (busy) { const i = o!.i!; const fins = [...e.power.fins]; if (e.pull <= 0) e.fins++; e.pull = 1; const was2 = fins[i]; fins[i] = Math.min(1, fins[i] + dt / TIMES.sweep * 0.6); if (fins[i] >= 1 && was2 < 1) { ev.push('swept'); e.pull = 0; } e.power = { ...e.power, fins }; } else if (!o || o.what !== 'sweep') e.pull = 0;
  }
  e.warm -= dt;
  if (e.warm <= 0 && e0.warm > 0) ev.push('frozen');
  if (line) { if (m.press && o?.what === 'home') { ev.push('back'); Object.assign(e, startOf(p, e, 'box')); } return; }
  // ------------------------------------------------ somebody is out there
  const s = at.line[at.torn];
  const alive = !(e.cast.lost && e.dead.includes(e.cast.lost));
  if (alive) {
    e.left -= dt;
    if (e.left <= 0 && e0.left > 0) { e.carry = undefined; if (e.cast.lost) e.dead = [...e.dead, e.cast.lost]; ev.push('lostDead'); }
  }
  if (!e.carry && !e.felt) {
    const [dx, dz] = [e.foot.x - s.x, e.foot.z - s.z];
    const q = dx * dx + dz * dz;
    const t = ((e.who.x - s.x) * dx + (e.who.z - s.z) * dz) / (q || 1);
    if (t > 0 && t < 1 && Math.hypot(e.who.x - s.x - dx * t, e.who.z - s.z - dz * t) < ROPE.near) { e.felt = true; ev.push('felt'); }
  }
  if (!e.found && far(e.foot, e.who) < ROPE.sees) { e.found = e.felt = true; ev.push('found'); }
  if (m.press && o?.what === 'lift') { e.carry = 'lost'; ev.push('lifted'); }
  if (m.press && (o?.what === 'home' || o?.what === 'giveUp')) {
    if (o.what === 'giveUp' && alive) { if (e.cast.lost) e.dead = [...e.dead, e.cast.lost]; ev.push('lostDead'); }
    ev.push('back');
    Object.assign(e, startOf(p, e, 'box'));
  }
}
/** Whoever walks home along the line has taken the rope off. */
const far2home = (e: Dark, at: Spots) => online(at.line.slice(0, at.torn + 1), e.foot).d < 9 && far(e.foot, at.line[at.torn]) > 9;

// ------------------------------------------------------------------ the computer plays
export function helper(e: Dark, p: Place, t: number): Moves {
  const { at, land } = p;
  const l = around(e, land);
  const o = offer(e, p);
  const press = !e.was;
  const walkTo = (q: Post, run = true): Moves => ({ ...REST, go: steps(e.foot, q, l, run) });
  const along = (list: Post[], back: boolean, goal: Post): Moves => { const q = online(list, e.foot); const end = back ? 0 : list.length - 1; const i = clamp(back ? Math.ceil(q.i - 0.35) - 1 : Math.floor(q.i + 0.35) + 1, 0, list.length - 1); return walkTo(Math.abs(q.i - end) < 0.5 || (i === end && far(e.foot, list[end]) < 4) ? goal : list[i]); };
  if (e.part === 'field') {
    if (e.mode === 'car' && e.hurt.does === 'lies') return o ? { ...REST, press } : REST;
    if (e.mode === 'car') { const all = (['mate', 'hurt'] as const).every(w => ['aboard', 'none', 'dead'].includes(e[w].does)); return all ? { ...REST, drive: steerTo(e.car, at.road[1], land, 20) } : REST; }
    if (e.carry) return o && (o.what === 'stow' || o.what === 'seat') ? { ...REST, press } : walkTo(rackOf(e.car));
    if (e.hurt.does === 'lies') return o?.what === 'cut' ? { ...REST, use: true } : o?.what === 'lift' ? { ...REST, press } : walkTo(e.hurt.foot);
    const busy = e.boxes.some(b => b === 'hand');
    let [best, d] = [-1, 1e9];
    at.sails.forEach((s, i) => { const q = far(s, e.foot) + far(s, e.car); if (e.boxes[i] === 'sail' && e.mate.box !== i && e.hurt.box !== i && q < d) { d = q; best = i; } });
    // Away before the sails begin to tear.
    if ((best < 0 && !busy) || e.t > TIMES.tear - 30) return o?.what === 'call' ? { ...REST, press } : o?.what === 'pull' && o.i === best && e.t < TIMES.tear - 30 ? { ...REST, use: true } : walkTo(doorOf(e.car));
    if (best < 0) return o?.what === 'call' ? REST : walkTo(rackOf(e.car));
    return o?.what === 'pull' ? { ...REST, use: true } : walkTo(at.sails[best]);
  }
  if (e.part === 'race') { const q = online(at.road, e.car); const s = inside(e, e.car, at); const i = Math.min(at.road.length - 1, Math.floor(q.i) + (s > 0.3 ? 2 : 3)); return { ...REST, drive: steerTo(e.car, i >= at.road.length - 1 ? at.parks : at.road[i], land, s > 0.3 ? 11 : 24) }; }
  if (e.part === 'box') {
    const want = best(e.power, [DAYS.sweep, ...(e.cast.lost ? [DAYS.lost] : []), DAYS.night]);
    const i = SWITCHES.findIndex(s => !fixed(e.power, s.id) && e.power.on[s.id] !== want[s.id]);
    const slow = Math.floor(t * 2.5) !== Math.floor((t - 1 / 60) * 2.5);
    if (!slow) return REST;
    if (i < 0) return { ...REST, pass: true };
    return e.pick === i ? { ...REST, press: true } : { ...REST, pick: 1 };
  }
  if (e.part === 'line') {
    if (e.down > 0) return REST;
    if (e.flash < SWEEP.warn - 0.5 || e.charge > 0.82 || (e.was && e.charge > 0.12)) return { ...REST, push: true };
    const todo = at.fins.map((q, i) => ({ q, i })).filter(x => e.power.fins[x.i] < 1).sort((a, b) => far(a.q, e.foot) - far(b.q, e.foot))[0];
    if (todo && e.warm > 62) { const near = far(e.foot, at.core) < 16; if (o?.what === 'sweep' && o.i === todo.i) return { ...REST, use: true }; return near ? walkTo(todo.q) : along(at.line, false, todo.q); }
    return o?.what === 'home' ? { ...REST, press } : far(e.foot, at.stand) < 9 ? walkTo(at.stand) : along(at.line, true, at.stand);
  }
  if (e.part === 'lost') {
    const s = at.line[at.torn];
    if (e.carry || (e.cast.lost && e.dead.includes(e.cast.lost))) { if (o?.what === 'home' || o?.what === 'giveUp') return { ...REST, press }; return far(e.foot, at.stand) < 9 ? walkTo(at.stand) : far(e.foot, s) > 6 && online(at.line.slice(0, at.torn + 1), e.foot).d > 6 ? walkTo(s) : along(at.line.slice(0, at.torn + 1), true, at.stand); }
    if (e.found) return o?.what === 'lift' ? { ...REST, press } : walkTo(e.who);
    const d = far(e.foot, s);
    if (e.felt) return walkTo({ x: e.foot.x + ((s.x - e.foot.x) / d) * 4, z: e.foot.z + ((s.z - e.foot.z) / d) * 4 });
    // Out to the end of the rope on one side of the wind, and then in a circle to the other.
    const mid = Math.atan2(WIND.x, WIND.z);
    const a = Math.atan2(e.foot.x - s.x, e.foot.z - s.z);
    const off = Math.atan2(Math.sin(a - mid), Math.cos(a - mid));
    const at2 = (b: number, r = ROPE.long + 1) => ({ x: s.x + Math.sin(mid + b) * r, z: s.z + Math.cos(mid + b) * r });
    return d < ROPE.long - 4 ? walkTo(at2(d < 6 ? -0.95 : off)) : walkTo(at2(off + 0.14));
  }
  if (e.part === 'black') {
    const s = e.start;
    const id = needs(s);
    const i = SWITCHES.findIndex(x => x.id === id);
    const push = s.rest <= 0 && (s.heat < 0.5 || (e.was && s.heat < 0.88));
    const slow = Math.floor(t * 3) !== Math.floor((t - 1 / 60) * 3);
    if (!slow || i < 0) return { ...REST, push };
    return e.pick !== i ? { ...REST, push, pick: 1 } : { ...REST, push, press: free(s) >= SWITCHES[i].kw };
  }
  return REST;
}
/** What the player's hands did a moment ago: a key that is held down is pressed only once. */
export const held = (e: Dark, m: Moves): Dark => ({ ...e, was: e.part === 'line' || e.part === 'black' ? m.push : m.press });
export { ahead, calm, type Id };
