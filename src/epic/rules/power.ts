// The switch box. The sun is gone, dust settles on the reactor, and there is never enough for everything.
import data from '../data/dark.json';
import { clamp } from '../noise';

export type Id = 'air' | 'sick' | 'water' | 'garden' | 'radio' | 'beds' | 'lamps';
export interface Switch { id: Id; kw: number; days?: number; seconds?: number }
export const SWITCHES = data.switches as Switch[];
export const DAYS = { first: data.first, sweep: data.sweep, call: data.call, lost: data.lost, night: data.night, sun: data.sun };
/** What one battery from the field holds, in kilowatts for a day. */
export const BATTERY = data.battery;
const all = <T,>(v: T) => Object.fromEntries(SWITCHES.map(s => [s.id, v])) as Record<Id, T>;
const kw = (id: Id) => SWITCHES.find(s => s.id === id)!.kw;

export interface Power {
  day: number;
  /** how clean the four fins are that cool the reactor, 0 to 1 */
  fins: number[];
  /** what the batteries hold, and what they can hold at most */
  store: number; room: number;
  /** how the switches stand */
  on: Record<Id, boolean>;
  /** how many days each of them has been without power */
  without: Record<Id, number>;
  /** what went dark today although its switch is on */
  dark: Id[];
  /** what is lost for good */
  gone: Id[];
  /** somebody lies in the sick bay */
  hurt: boolean;
  /** Earth has called, and somebody has answered */
  heard: boolean;
}
export const newPower = (batteries: number, hurt: boolean): Power => ({ day: data.first, fins: [0.95, 0.95, 0.95, 0.95], store: batteries * BATTERY, room: batteries * BATTERY, on: { ...all(true), sick: hurt }, without: all(0), dark: [], gone: [], hurt, heard: false });
/** What the reactor gives: as much as its fins can cool. */
export const gives = (p: Power) => data.reactor * (p.fins.reduce((a, b) => a + b, 0) / p.fins.length);
export const takes = (p: Power) => SWITCHES.reduce((a, s) => a + (p.on[s.id] ? s.kw : 0), 0);
/** Air cannot be switched off, and what is dead needs no power any more. */
export const fixed = (p: Power, id: Id) => id === 'air' || (id === 'garden' && p.gone.includes('garden')) || (id === 'sick' && !p.hurt);
export function flip(p: Power, id: Id): Power { return fixed(p, id) ? p : { ...p, on: { ...p.on, [id]: !p.on[id] } }; }
/** One day passes. When the batteries cannot pay for it, the fuse goes: only the air stays on, and everything else is dark for that day. */
export function oneDay(p: Power): Power {
  const n: Power = { ...p, day: p.day + 1, without: { ...p.without }, dark: [], gone: [...p.gone] };
  const have = gives(p) + p.store;
  const fuse = takes(p) > have + 0.001;
  if (fuse) n.dark = SWITCHES.filter(s => s.id !== 'air' && p.on[s.id]).map(s => s.id);
  n.store = clamp(fuse ? gives(p) - kw('air') : have - takes(p), 0, p.room);
  for (const s of SWITCHES) {
    const lit = p.on[s.id] && !fuse;
    n.without[s.id] = lit || s.id === 'air' ? 0 : p.without[s.id] + 1;
    if (s.days !== undefined && n.without[s.id] > s.days && !n.gone.includes(s.id) && (s.id !== 'sick' || p.hurt)) n.gone.push(s.id);
  }
  if (n.gone.includes('garden')) n.on = { ...n.on, garden: false };
  if (n.gone.includes('sick')) { n.hurt = false; n.on = { ...n.on, sick: false }; }
  if (p.day === data.call && p.on.radio && !fuse) n.heard = true;
  n.fins = p.fins.map(f => Math.max(0.3, f - data.dust));
  return n;
}
/** All days until somebody has to stand at the box again: on the day that was meant, or on the day after the fuse has gone. */
export function until(p: Power, day: number): Power[] { const list: Power[] = []; for (let q = p; q.day < day && !q.dark.length || !list.length;) list.push((q = oneDay(q))); return list; }
/** What the coming days will bring if nobody touches the switches: on which day the fuse goes, what will be lost, and how full the batteries are in the end. */
export function ahead(p: Power, day: number): { fuse?: number; gone: Id[]; store: number } {
  const list = until({ ...p, dark: [] }, day);
  const end = list[list.length - 1];
  return { fuse: end.dark.length ? end.day - 1 : undefined, gone: end.gone.filter(x => !p.gone.includes(x)), store: end.store };
}

/** How bad it is to go without something: to lose it for good, and only to miss it for a while. */
const WORTH: Record<Id, [number, number]> = { air: [0, 0], sick: [200, 0], water: [25, 0], garden: [30, 0], radio: [0, 0], beds: [0, 6], lamps: [0, 5] };
/** The best that anybody could do with the switches until the night when everything goes out. "days" are the days on which somebody can change them. The computer plays like this. */
export function best(p: Power, days: number[] = [data.sweep, data.lost, data.night]): Record<Id, boolean> {
  const ids = SWITCHES.map(s => s.id).filter(id => id !== 'air');
  let set: { p: Power; cost: number; first?: Record<Id, boolean> }[] = [{ p, cost: 0 }];
  const sum = (x: (typeof set)[number]) => x.cost + x.p.gone.reduce((a, id) => a + WORTH[id][0], 0) + (x.p.day > data.call && !x.p.heard ? 20 : 0) - x.p.store * 0.01;
  for (const to of days) {
    if (to <= p.day) continue;
    const next: typeof set = [];
    for (const s of set) for (let k = 0; k < 1 << ids.length; k++) {
      const on = { ...s.p.on };
      let same = false;
      ids.forEach((id, i) => { const lit = !((k >> i) & 1); if (fixed(s.p, id)) { on[id] = false; same ||= !lit; } else on[id] = lit; });
      if (same) continue;
      const q = { ...s.p, on };
      if (ahead(q, to).fuse) continue;
      next.push({ p: until(q, to).pop()!, cost: s.cost + (to < data.night ? ids.reduce((a, id) => a + (on[id] ? 0 : WORTH[id][1]), 0) : 0), first: s.first ?? on });
    }
    // Somebody sweeps the fins on that day.
    set = next.map(x => (to === data.sweep ? { ...x, p: { ...x.p, fins: x.p.fins.map(f => Math.max(f, 0.9)) } } : x)).sort((a, b) => sum(a) - sum(b)).slice(0, 50);
  }
  return set[0]?.first ?? { ...p.on, beds: false, lamps: false, garden: false };
}

// ------------------------------------------------------------------ the night when everything goes out
/** The reactor is brought back by hand. Whoever pushes it gets power sooner, and heat as well. */
export interface Start {
  t: number; power: number; heat: number; rest: number; trips: number;
  on: Record<Id, boolean>;
  /** seconds that each thing still lasts without power */
  left: Record<Id, number>;
  gone: Id[];
  /** who has died because there was no air, one after the other */
  dead: number;
}
export const PUSH = { slow: 0.14, quick: 0.46, hot: 0.088, cool: 0.06, rest: 5, each: 14, most: 31 };
export function newStart(p: Power, urgent: boolean): Start {
  const left = all(Infinity);
  for (const s of SWITCHES) if (s.seconds !== undefined) left[s.id] = s.seconds;
  if (!urgent) left.sick = Infinity;
  if (p.gone.includes('garden')) left.garden = Infinity;
  if (p.gone.includes('water')) left.water = Infinity;
  return { t: 0, power: 3 + Math.min(6, p.store / 4), heat: 0, rest: 0, trips: 0, on: all(false), left, gone: [], dead: 0 };
}
export const used = (s: Start) => SWITCHES.reduce((a, x) => a + (s.on[x.id] ? x.kw : 0), 0);
export const free = (s: Start) => s.power - used(s);
export type Jolt = 'on' | 'refused' | 'trip' | 'dies' | 'lost' | 'back' | 'done';
/** "flips" is the switch that somebody has just thrown. */
export function restart(s0: Start, push: boolean, flips: Id | undefined, dt: number): [Start, { what: Jolt; id?: Id }[]] {
  const ev: { what: Jolt; id?: Id }[] = [];
  const s: Start = { ...s0, t: s0.t + dt, on: { ...s0.on }, left: { ...s0.left }, gone: [...s0.gone] };
  if (s.rest > 0) { s.rest = Math.max(0, s.rest - dt); s.heat = Math.max(0, s.heat - 2 * PUSH.cool * dt); if (!s.rest) ev.push({ what: 'back' }); }
  else {
    s.power = Math.min(PUSH.most, s.power + (push ? PUSH.quick : PUSH.slow) * dt);
    s.heat = clamp(s.heat + (push ? PUSH.hot : -PUSH.cool) * dt);
    if (s.heat >= 1) { s.on = all(false); s.power *= 0.6; s.rest = PUSH.rest; s.trips++; ev.push({ what: 'trip' }); }
    else if (flips) {
      if (s.on[flips]) { s.on[flips] = false; ev.push({ what: 'on', id: flips }); }
      else if (kw(flips) <= free(s)) { s.on[flips] = true; ev.push({ what: 'on', id: flips }); }
      else ev.push({ what: 'refused', id: flips });
    }
  }
  for (const x of SWITCHES) {
    if (s.on[x.id] || s.left[x.id] === Infinity || s.gone.includes(x.id)) continue;
    s.left[x.id] = Math.max(0, s.left[x.id] - dt);
    if (s.left[x.id] > 0) continue;
    if (x.id === 'air') { s.dead++; s.left.air = PUSH.each; ev.push({ what: 'dies' }); } else { s.gone.push(x.id); ev.push({ what: 'lost', id: x.id }); }
  }
  if (calm(s) && !calm(s0)) ev.push({ what: 'done' });
  return [s, ev];
}
/** Everything that can still be saved has its power. */
export const calm = (s: Start) => SWITCHES.every(x => s.on[x.id] || s.left[x.id] === Infinity || s.gone.includes(x.id));
/** What needs its power first, of everything that is still dark. */
export const next = (s: Start): Id | undefined => SWITCHES.filter(x => !s.on[x.id] && s.left[x.id] < Infinity && !s.gone.includes(x.id)).sort((a, b) => s.left[a.id] - s.left[b.id])[0]?.id;
