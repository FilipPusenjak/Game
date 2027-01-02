// The whole first night as one thing: somebody on foot, a rover, a reactor on a rope, and a ship that gets cold.
// The player's hands and the computer's go through the same functions.
import { clamp } from '../noise';
import type { Hands } from './fire';
import { newFoot, steps, walk, type Foot, type Go } from './foot';
import type { Land, Solid } from './land';
import { COLD, decks, freed, lost, newNight, night, startUp, steady, type Night } from './night';
import { BANDS, camp, CORE, PARK } from './place';
import { drive, newRover, steerTo, type Rover } from './rover';
import { haul, hookOf, newLoad, newRope, ROPE, type Load, type Rope } from './tow';

export interface Errand {
  n: Night;
  mode: 'foot' | 'car' | 'rods';
  foot: Foot; car: Rover; core: Load; rope: Rope;
  carry?: 'rope' | 'cable';
  /** Yuna Park, when she walks */
  park: Foot;
  /** the last places where nothing was wrong */
  safe: { car: Spot; foot: Spot; core: Spot };
  /** the reactor stands beside the ship */
  there: boolean;
  /** 0 is a quiet night, 1 is a wall of dust */
  storm: number;
  /** the first pull on the rope has happened */
  pulled: boolean;
}
interface Spot { x: number; z: number; turn: number; y: number }
/** What the hands want at this moment. */
export interface Moves { go: Go; drive: Hands; /** E is held */ use: boolean; /** E was pressed just now */ press: boolean; rods: number; rescue?: boolean }
export const REST: Moves = { go: { x: 0, z: 0, run: false, jump: false }, drive: { ahead: 0, side: 0, burn: false }, use: false, press: false, rods: 0 };
export type Event = 'in' | 'out' | 'band' | 'freed' | 'took' | 'short' | 'hooked' | 'slipped' | 'helped' | 'aboard' | 'there' | 'cable' | 'plugged' | 'trip' | 'on' | 'deck' | 'dead' | 'parkGone' | 'rescued' | 'lost';
export interface Place { land: Land; camp: ReturnType<typeof camp> }
export const LATE = 20;

const spot = (o: { x: number; z: number; y: number; turn: number }): Spot => ({ x: o.x, z: o.z, y: o.y, turn: o.turn });
export const doorOf = (r: Rover) => ({ x: r.x + Math.cos(r.turn) * 2.35, z: r.z - Math.sin(r.turn) * 2.35 });
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function newErrand(p: Place, hull = 1, hard = false): Errand {
  const { start, rover } = p.camp;
  const l = p.land;
  const e = { n: newNight(hull, hard), mode: 'foot' as const, foot: newFoot(start.x, start.z, start.turn, l), car: newRover(rover.x, rover.z, rover.turn, l), core: newLoad(CORE.x, CORE.z, CORE.turn, l), rope: newRope(), park: newFoot(PARK.x, PARK.z, PARK.turn, l), there: false, storm: 0, pulled: false };
  return { ...e, safe: { car: spot(e.car), foot: spot(e.foot), core: spot(e.core) } };
}
/** For somebody on foot the rover and the reactor stand in the way, too. */
function around(e: Errand, l: Land): Land {
  const [s, c] = [Math.sin(e.car.turn), Math.cos(e.car.turn)];
  const more: Solid[] = [{ x: e.car.x - s * 1.7, z: e.car.z - c * 1.7, x2: e.car.x + s * 1.7, z2: e.car.z + c * 1.7, r: 1.5, name: 'car' }, { x: e.core.x, z: e.core.z, r: 1.0, name: 'core' }];
  return { ...l, solids: [...l.solids, ...more] };
}
/** Where one stands to start it: at its side, as seen from the ship. */
export function beside(e: Errand, p: Place) {
  const s = p.camp.solids[0];
  const d = far(s, e.core) || 1;
  const [dx, dz] = [(s.x - e.core.x) / d, (s.z - e.core.z) / d];
  return { x: e.core.x + dz * 1.5 + dx * 0.15, z: e.core.z - dx * 1.5 + dz * 0.15, turn: Math.atan2(-dz, dx), dx, dz };
}
export interface Offer { what: 'in' | 'out' | 'band' | 'rope' | 'hook' | 'park' | 'cable' | 'plug' | 'far'; band?: number }
/** What E would do here. */
export function offer(e: Errand, p: Place): Offer | undefined {
  if (e.mode === 'rods') return;
  if (e.mode === 'car') return Math.abs(e.car.speed) < 1.5 ? { what: 'out' } : undefined;
  const f = e.foot;
  if (e.n.park === 'waits' && far(f, PARK) < 2.7) return { what: 'park' };
  if (e.carry === 'rope') { if (far(f, e.core) < 3.1) return { what: far(hookOf(e.car), e.core) < ROPE.reach ? 'hook' : 'far' }; return; }
  if (e.carry === 'cable') return far(f, e.core) < 3 ? { what: 'plug' } : undefined;
  if (!freed(e.n)) { let best = -1; let d = 1.75; BANDS.forEach((b, i) => { const q = far(f, b); if (e.n.bands[i] < 1 && q < d) { d = q; best = i; } }); if (best >= 0) return { what: 'band', band: best }; }
  if (e.there && e.n.plug === 'ship' && far(f, p.camp.plug) < 2.2) return { what: 'cable' };
  if (freed(e.n) && !e.there && !e.rope.on && far(f, hookOf(e.car)) < 2.3) return { what: 'rope' };
  if (far(f, doorOf(e.car)) < 2.4 || (far(f, e.car) < 3.6)) return { what: 'in' };
  return;
}

export function act(e0: Errand, m: Moves, p: Place, dt: number): [Errand, Event[]] {
  const ev: Event[] = [];
  const e: Errand = { ...e0, safe: { ...e0.safe } };
  const was = e0.n;
  e.n = night(was, dt);
  if (!was.start.on) {
    if (decks(e.n) < decks(was)) ev.push('deck');
    if (e.n.dead.length > was.dead.length) ev.push('dead');
    if (lost(e.n) && !lost(was)) ev.push('lost');
  }
  if (e.n.park === 'dead' && was.park !== 'dead') ev.push('parkGone');
  const o = offer(e, p);
  const l = around(e, p.land);
  let hands: Hands = { ahead: 0, side: 0, burn: true };
  // ------------------------------------------------ on foot
  if (e.mode === 'foot') {
    const busy = o?.what === 'band' && m.use;
    e.foot = walk(e.foot, busy ? { ...m.go, x: 0, z: 0, jump: false } : { ...m.go, load: !!e.carry }, l, dt);
    if (busy) { const bands = [...e.n.bands]; const i = o.band!; bands[i] = Math.min(1, bands[i] + dt / COLD.band); if (bands[i] >= 1) { ev.push('band'); if (bands.every(b => b >= 1)) ev.push('freed'); } e.n = { ...e.n, bands }; }
    if (m.press && o) {
      if (o.what === 'in') { e.mode = 'car'; ev.push('in'); }
      if (o.what === 'rope') { e.carry = 'rope'; ev.push('took'); }
      if (o.what === 'hook') { e.carry = undefined; e.rope = { ...newRope(), on: true }; ev.push('hooked'); }
      if (o.what === 'far') { e.carry = undefined; ev.push('short'); }
      if (o.what === 'cable') { e.carry = 'cable'; e.n = { ...e.n, plug: 'hand' }; ev.push('cable'); }
      if (o.what === 'plug') { e.carry = undefined; e.n = { ...e.n, plug: 'in' }; e.mode = 'rods'; e.rope = { ...e.rope, on: false }; ev.push('plugged'); const q = beside(e, p); e.foot = { ...newFoot(q.x, q.z, q.turn, p.land), steps: e.foot.steps }; }
      if (o.what === 'park') { e.n = { ...e.n, park: 'walks' }; ev.push('helped'); }
    }
    if (e.carry === 'rope' && far(e.foot, hookOf(e.car)) > ROPE.reach + 4) { e.carry = undefined; ev.push('short'); }
    if (e.carry === 'cable' && far(e.foot, p.camp.plug) > 32) { e.carry = undefined; e.n = { ...e.n, plug: 'ship' }; ev.push('short'); }
  } else if (e.mode === 'car') {
    hands = m.drive;
    if (m.press && o?.what === 'out') { e.mode = 'foot'; const d = doorOf(e.car); e.foot = newFoot(d.x, d.z, e.car.turn, p.land); ev.push('out'); }
  } else {
    const s = startUp(e.n.start, m.rods, dt);
    if (s.trips > e.n.start.trips) ev.push('trip');
    // The reactor runs, and there may still be time to fetch somebody.
    if (s.on && !e.n.start.on) { ev.push('on'); e.mode = 'foot'; }
    e.n = { ...e.n, start: s };
    e.foot = walk(e.foot, { x: 0, z: 0, run: false, jump: false }, l, dt);
  }
  // ------------------------------------------------ the rover and what hangs on it
  const held = e.rope.on;
  if (held || e.mode === 'car' || Math.abs(e.car.speed) > 0.01 || Math.hypot(e.core.vx, e.core.vz) > 0.02) {
    const t = haul(e.car, hands, e.core, e.rope, p.land, dt, { storm: e.storm }, !freed(e.n));
    [e.car, e.core, e.rope] = [t.r, t.c, t.p];
  } else e.rope = { ...e.rope, off: e.rope.off + dt };
  if (held && !e.rope.on && e.mode !== 'rods') ev.push('slipped');
  if (held && e.rope.tight > 0.2) e.pulled = true;
  if (e.pulled) e.storm = Math.min(1, e.storm + dt / 75);
  const there = far(e.core, p.camp.ring) < p.camp.ring.r && Math.hypot(e.core.vx, e.core.vz) < 0.8;
  if (there && !e.there) ev.push('there');
  e.there = there || (e.there && e.n.plug !== 'ship');
  // ------------------------------------------------ Yuna Park comes along
  if (e.n.park === 'walks') {
    const d = doorOf(e.car);
    if (far(e.park, d) < 1.9 && Math.abs(e.car.speed) < 1) { e.n = { ...e.n, park: 'aboard' }; ev.push('aboard'); }
    else { const g = far(e.park, d) < 120 ? steps(e.park, d, l, true) : { x: 0, z: 0, run: false, jump: false }; e.park = walk(e.park, { ...g, load: true }, l, dt); }
  }
  // ------------------------------------------------ nobody stays at the bottom of the canyon
  const even = (s: Spot, o2: { x: number; y: number; z: number; turn: number; ground: boolean }, good: boolean) => (good && o2.ground && far(s, o2) > 4 ? spot(o2) : s);
  e.safe.car = even(e.safe.car, e.car, Math.abs(e.car.pitch) < 0.3 && Math.abs(e.car.roll) < 0.25);
  e.safe.foot = even(e.safe.foot, e.foot, e.foot.vy === 0);
  e.safe.core = even(e.safe.core, e.core, Math.abs(e.core.vy) < 1);
  const back = (s: Spot) => newRover(s.x, s.z, s.turn, p.land);
  const drop = 30;
  if (e.mode === 'car' ? m.rescue || e.car.y < e.safe.car.y - drop : e.car.y < e.safe.car.y - drop) {
    e.car = back(e.safe.car);
    if (e.rope.on) { const [s, c] = [Math.sin(e.car.turn), Math.cos(e.car.turn)]; e.core = newLoad(e.car.x - s * 12, e.car.z - c * 12, e.car.turn, p.land); }
    for (let i = 0; i < LATE; i++) e.n = night(e.n, 1);
    ev.push('rescued');
  }
  if (e.mode === 'foot' && e.foot.y < e.safe.foot.y - drop) { e.foot = newFoot(e.safe.foot.x, e.safe.foot.z, e.safe.foot.turn, p.land); ev.push('rescued'); }
  if (!e.rope.on && e.core.y < e.safe.core.y - drop) e.core = newLoad(e.safe.core.x, e.safe.core.z, e.safe.core.turn, p.land);
  return [e, ev];
}

/** Where one has to go next, and what for. */
/** Nothing is left to do: the reactor runs, and Yuna Park is either here or dead. */
export const over = (e: Errand) => e.n.start.on && e.n.park !== 'waits' && e.n.park !== 'walks';
export type Aim = 'park' | 'rover' | 'core' | 'bands' | 'rope' | 'hook' | 'home' | 'cable' | 'plug' | 'rods' | 'done';
export function aim(e: Errand, p: Place): { what: Aim; at: { x: number; z: number } } {
  if (e.n.start.on) return over(e) ? { what: 'done', at: e.core } : e.mode === 'car' || far(e.foot, PARK) < 40 ? { what: 'park', at: PARK } : { what: 'rover', at: doorOf(e.car) };
  if (e.mode === 'rods') return { what: 'rods', at: e.core };
  if (e.carry === 'rope') return { what: 'hook', at: e.core };
  if (e.carry === 'cable') return { what: 'plug', at: e.core };
  if (e.there) return { what: 'cable', at: p.camp.plug };
  if (e.rope.on) return e.mode === 'car' ? { what: 'home', at: p.camp.ring } : { what: 'rover', at: doorOf(e.car) };
  const close = far(hookOf(e.car), e.core) < ROPE.reach;
  if (e.mode === 'car') return { what: 'core', at: e.core };
  if (far(e.foot, e.core) < 60 && !freed(e.n)) return { what: 'bands', at: BANDS[Math.max(0, e.n.bands.findIndex(b => b < 1))] };
  if (close && freed(e.n)) return { what: 'rope', at: hookOf(e.car) };
  return { what: 'rover', at: doorOf(e.car) };
}
/** The computer plays. "park" says whether it fetches Yuna Park on the way home. It presses E at most once in a while: "t" is the time. */
export function helper(e: Errand, p: Place, t: number, park = true): Moves {
  const o = offer(e, p);
  const l = around(e, p.land);
  const press = Math.floor(t * 2) !== Math.floor((t - 1 / 60) * 2);
  const go = (to: { x: number; z: number }) => steps(e.foot, to, l, true);
  const a = aim(e, p);
  const fetch = e.n.park === 'waits' && e.n.air > 25 && (e.n.start.on || (park && e.rope.on));
  if (e.mode === 'rods') return { ...REST, rods: steady(e.n.start) };
  if (e.mode === 'foot') {
    if (e.n.park === 'walks') return REST;
    if (fetch && far(e.foot, PARK) < 40) return o?.what === 'park' ? { ...REST, press } : { ...REST, go: go(PARK) };
    const want: Partial<Record<Aim, Offer['what']>> = { rover: 'in', bands: 'band', rope: 'rope', hook: 'hook', cable: 'cable', plug: 'plug' };
    if (o && o.what === want[a.what] && (o.what !== 'band' || far(e.foot, BANDS[o.band!]) < 1.2)) return { ...REST, press: press && o.what !== 'band', use: o.what === 'band' };
    return { ...REST, go: go(a.at) };
  }
  const stop: Moves = { ...REST, drive: { ahead: 0, side: 0, burn: true }, press };
  if (fetch) return far(e.car, PARK) < 17 ? stop : { ...REST, drive: gently(e, steerTo(e.car, out(PARK, 9), p.land, 17, 3)) };
  if (a.what === 'home') {
    // So far past the ring that the reactor comes to lie inside it.
    const [r, d] = [p.camp.ring, far(e.core, p.camp.ring)];
    if (d < 6) return stop;
    return { ...REST, drive: gently(e, steerTo(e.car, { x: r.x + ((r.x - e.core.x) / d) * 15, z: r.z + ((r.z - e.core.z) / d) * 15 }, p.land, d < 30 ? 3.2 : d < 80 ? 7 : 19, 0)) };
  }
  if (e.there || (e.rope.on && a.what === 'cable')) return stop;
  return far(hookOf(e.car), e.core) < ROPE.reach - 0.6 && Math.abs(e.car.speed) < 3 ? stop : { ...REST, drive: steerTo(e.car, e.core, p.land, far(e.car, e.core) < 40 ? 9 : 23, 7.5) };
}
const out = (q: { x: number; z: number; turn: number }, d: number) => ({ x: q.x + Math.sin(q.turn) * d, z: q.z + Math.cos(q.turn) * d });
/** With something heavy behind it, one pulls softly, and never harder than the rope likes. */
function gently(e: Errand, h: Hands): Hands {
  if (!e.rope.on) return h;
  const v = Math.hypot(e.core.vx, e.core.vz);
  const room = clamp(1.15 - (e.rope.stretch - 0.35) * 2.2, 0.12, 1);
  const calm = e.car.speed - v > 2.2 ? 0.1 : 1;
  return { ...h, ahead: h.ahead > 0 ? h.ahead * Math.min(room, calm) : h.ahead };
}
export { drive, clamp };
