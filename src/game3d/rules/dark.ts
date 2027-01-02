// The long dark on paper: which lamps burn and who moves in with whom, the way out to the far panels on a rope, and the last walk of a gentleman.
import { AHEAD } from './drive';
import { HOUSEHOLDS, type Game } from './game';
import { clamp, luck, mix, smooth } from './noise';
import { CELL, type Land } from './land';
import { blocks, clear, inside, type Place } from './paths';
import { buildingOf, isBeside, middle, yards, type Spot, type Stands } from './town';

// ---------- lamps out ----------

/** Lamps that a building burns. Solar fields, power banks and the bell burn none. */
const LAMPS: Record<string, number> = { home: 2, greenhouse: 2, iceWorks: 2 };
export const lampsOf = (id: string) => LAMPS[id] ?? (id === 'shipHouse' || id === 'henHouse' ? 1 : Math.min(1, buildingOf(id).uses));
/** How many households find a place there. In the canteen there is always one more. */
const ROOM: Record<string, number> = { home: 3, school: 3, clinic: 2, bathHouse: 2, shipHouse: 1, canteen: 99 };

/** The town as somebody in a dressing gown sees it: what is joined to what by a tunnel. */
export interface Net {
  town: Stands[];
  /** houses first, in the order of the town, and then yards */
  spots: Spot[];
  next: number[][];
  /** these lamps never go out */
  always: number[];
  haddads: number | null;
}
export function netOf(g: Game, land: Pick<Land, 'at'>): Net {
  const spots: Spot[] = [...g.town, ...yards(g.town)];
  const high = spots.map(s => { const { x, z } = middle(s); return land.at(x, z); });
  const next = spots.map((a, i) => spots.flatMap((b, j) => (isBeside(a, b) && Math.abs(high[i] - high[j]) <= 1 ? [j] : [])));
  const haddads = g.town.find(s => s.n === g.homes.haddads && s.id === 'home')?.n ?? null;
  const canteen = g.town.find(s => s.id === 'canteen')?.n;
  const always = [canteen, haddads].filter((n): n is number => n !== undefined && n !== null);
  // A town whose pot and whose Haddads are both in a box keeps its first home.
  return { town: g.town, spots, next, always: always.length ? always : g.town.filter(s => s.id === 'home').slice(0, 1).map(s => s.n), haddads };
}
export interface Lit {
  on: number[];
  /** in which house each household is now */
  home: Record<string, number>;
  /** how many people had to go out into the dust */
  cold: number;
}
/** Somebody moves: through the tunnels, along these places, or else outside. */
export interface Move { who: string; from: number; to: number; way: Spot[] | null }

/** At the beginning every lamp burns, and everybody is at home. Whoever has no home sits in the canteen. */
export function allLit(g: Game, net: Net): Lit {
  const on = g.town.filter(s => lampsOf(s.id) > 0).map(s => s.n);
  const home: Record<string, number> = {};
  for (const { id } of HOUSEHOLDS) if (g.here.includes(id)) home[id] = net.town.some(s => s.n === g.homes[id]) ? g.homes[id] : net.always[0];
  return { on, home, cold: 0 };
}
export const needs = (net: Net, lit: Lit) => net.town.reduce((a, s) => a + (lit.on.includes(s.n) ? lampsOf(s.id) : 0), 0);
export const guestsIn = (lit: Lit, n: number) => Object.keys(lit.home).filter(id => lit.home[id] === n);
const roomIn = (net: Net, lit: Lit, s: Stands) => (s.n === net.always[0] ? 99 : s.n === net.haddads ? 2 : ROOM[s.id] ?? 0) - guestsIn(lit, s.n).length;

/** Where one of these households would go if this lamp went out: to the nearest neighbour with light and a place, by tunnel if there is one. */
export function goesTo(net: Net, lit: Lit, n: number): { to: number; way: Spot[] | null } | null {
  const from = net.town.findIndex(s => s.n === n);
  if (from < 0) return null;
  const open = (k: number) => { const s = net.town[k]; return !!s && s.n !== n && lit.on.includes(s.n) && roomIn(net, lit, s) > 0; };
  const back = new Map<number, number>([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    if (open(at)) {
      const way: Spot[] = [];
      for (let k = at; k >= 0; k = back.get(k)!) way.unshift(net.spots[k]);
      return { to: net.town[at].n, way };
    }
    for (const k of net.next[at]) if (!back.has(k)) { back.set(k, at); queue.push(k); }
  }
  const here = middle(net.town[from]);
  const far = (s: Stands) => { const { x, z } = middle(s); return Math.hypot(x - here.x, z - here.z); };
  const near = net.town.filter((_, k) => open(k)).sort((a, b) => far(a) - far(b))[0];
  return near ? { to: near.n, way: null } : null;
}
export type No = 'always' | 'salma' | 'dark';
export const whyLit = (net: Net, lit: Lit, n: number): No | null => (!lit.on.includes(n) ? 'dark' : n === net.haddads ? 'salma' : net.always.includes(n) ? 'always' : null);
/** A lamp goes out, and whoever is there moves on. */
export function out(net: Net, lit: Lit, n: number): { lit: Lit; moves: Move[] } {
  if (whyLit(net, lit, n)) return { lit, moves: [] };
  const moves: Move[] = [];
  let now: Lit = { ...lit, on: lit.on.filter(k => k !== n) };
  for (const who of guestsIn(lit, n)) {
    const to = goesTo(net, now, n) ?? { to: net.always[0], way: null };
    moves.push({ who, from: n, ...to });
    now = { ...now, home: { ...now.home, [who]: to.to }, cold: now.cold + (to.way ? 0 : 4) };
  }
  return { lit: now, moves };
}

export const ROUNDS = 3;
/** So long the sun takes to sink in each round, in seconds. The first time it waits until one has read what to do. */
export const SINKS = [44, 34, 30];
const WAITS = [10, 2.5, 2.5];
/** What is left at the end: the pot, Salma's window, and one more home. */
export const leastOf = (net: Net) => net.always.reduce((a, n) => a + lampsOf(net.town.find(s => s.n === n)!.id), 0) + 2;
export function targetOf(net: Net, round: number, all: number): number {
  const least = leastOf(net);
  return Math.max(least, Math.round(least + (all - least) * [0.54, 0.24, 0][Math.min(round, ROUNDS - 1)]));
}
/** The next lamp that Olga would put out: first where nobody lives, and then whoever has the shortest way through a tunnel. */
export function olga(net: Net, lit: Lit): number | null {
  const over = needs(net, lit) - leastOf(net);
  const all = net.town.filter(s => lampsOf(s.id) > 0 && !whyLit(net, lit, s.n)).map(s => {
    const who = guestsIn(lit, s.n).length;
    const to = who ? goesTo(net, { ...lit, on: lit.on.filter(n => n !== s.n) }, s.n) : null;
    // A house that takes people in goes late, and one that only a walk outside leads away from goes very late.
    return { n: s.n, cost: who * 10 + (to?.way ? to.way.length : who ? 30 : 0) + (ROOM[s.id] ? 6 : 0) - lampsOf(s.id) + (over === 1 && lampsOf(s.id) > 1 ? 50 : 0) };
  }).sort((a, b) => a.cost - b.cost || a.n - b.n);
  return all[0]?.n ?? null;
}

/** One evening with too little sun. Everything here is plain numbers, so that hands, Olga and a test play the same game. */
export interface Evening {
  lit: Lit;
  round: number;
  /** seconds in this round */
  t: number;
  /** what the fields give: at the beginning of the round, now, and at its end */
  from: number; gets: number; target: number;
  /** seconds for which the town has used too much */
  over: number;
  /** seconds without any light at all, because the fuse is gone */
  fuse: number; fuses: number;
  /** seconds of rest at the end of a round */
  rest: number;
  done: boolean;
}
/** So long the town flickers before the fuse goes. */
export const HOLDS = 4.5;
const BLACK = 1.7;
const REST = 2.6;
function round(net: Net, lit: Lit, k: number, all: number, more: Pick<Evening, 'fuses'>): Evening {
  const from = needs(net, lit) + 2;
  return { lit, round: k, t: 0, from, gets: from, target: Math.min(from, targetOf(net, k, all)), over: 0, fuse: 0, rest: 0, done: false, ...more };
}
export const allLamps = (net: Net) => net.town.reduce((a, s) => a + lampsOf(s.id), 0);
export const evening = (net: Net, lit: Lit): Evening => round(net, lit, 0, allLamps(net), { fuses: 0 });
/** Time passes. Whatever went out because the fuse went is in "moves". */
export function dusk(net: Net, e: Evening, dt: number): { e: Evening; moves: Move[] } {
  if (e.done) return { e, moves: [] };
  let n: Evening = { ...e, t: e.t + dt };
  const moves: Move[] = [];
  if (e.fuse > 0) {
    n.fuse = Math.max(0, e.fuse - dt);
    if (n.fuse > 0) return { e: n, moves };
    // Olga has put in another one, and has switched off whatever was too much for it.
    for (let i = 0; i < 99 && needs(net, n.lit) > Math.max(n.target, n.gets - 2); i++) {
      const k = olga(net, n.lit);
      if (k === null) break;
      const o = out(net, n.lit, k);
      n = { ...n, lit: o.lit, over: 0 };
      moves.push(...o.moves);
    }
    return { e: n, moves };
  }
  const uses = needs(net, e.lit);
  const enough = uses <= e.target;
  // It sinks in its own time, and quickly once the town is ready for it.
  const sinks = e.from + (e.target - e.from) * smooth(WAITS[e.round], SINKS[e.round], n.t);
  n.gets = enough ? Math.max(e.target, Math.min(e.gets, sinks) - dt * 7) : Math.min(e.gets, sinks);
  n.over = uses > n.gets + 0.01 ? e.over + dt : Math.max(0, e.over - dt * 3);
  if (n.over > HOLDS) return { e: { ...n, over: 0, fuse: BLACK, fuses: e.fuses + 1 }, moves };
  if (enough && n.gets <= e.target + 0.01) {
    n.rest = e.rest + dt;
    if (n.rest > REST) return { e: e.round + 1 >= ROUNDS ? { ...n, done: true } : round(net, n.lit, e.round + 1, allLamps(net), { fuses: n.fuses }), moves };
  }
  return { e: n, moves };
}

// ---------- out on a rope ----------

const WAY: [number, number][] = [[14, 66], [9, 84], [22, 102], [19, 122], [33, 141], [31, 160]];
/** The way out to the far panels, one point for every metre. */
export const OUT: Place[] = (() => {
  const all: Place[] = [];
  const at = (k: number) => WAY[clamp(k, 0, WAY.length - 1)];
  for (let i = 0; i + 1 < WAY.length; i++) for (let u = 0; u < 1; u += 1 / 400) {
    const c = (d: 0 | 1) => { const [p, a, b, q] = [at(i - 1)[d], at(i)[d], at(i + 1)[d], at(i + 2)[d]]; return 0.5 * (2 * a + (b - p) * u + (2 * p - 5 * a + 4 * b - q) * u * u + (3 * a - p - 3 * b + q) * u * u * u); };
    const p = { x: c(0), z: c(1) };
    const last = all[all.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) >= 1) all.push(p);
  }
  return all;
})();
/** How long the way is. */
export const FAR = OUT.length - 1;
/** Along the way: lamps that still burn, a fence to hold on to, a glove, and then nothing until somebody hums. */
export const POSTS = [0, 13, 26, 39];
export const FENCE = { from: 40, to: 67 };
export const GLOVE = 76;
/** A place on the way, and where it leads from there. */
export function onWay(s: number): Place & { turn: number } {
  const k = clamp(s, 0, FAR - 0.001);
  const i = Math.floor(k);
  const [a, b] = [OUT[i], OUT[i + 1]];
  return { x: mix(a.x, b.x, k - i), z: mix(a.z, b.z, k - i), turn: Math.atan2(b.x - a.x, b.z - a.z) };
}
/** How far along the way somebody is, near to where they were a moment ago, and how far beside it. */
export function besideWay(x: number, z: number, near: number): { s: number; off: number } {
  let best = Infinity;
  let s = near;
  for (let i = Math.max(0, Math.floor(near) - 9); i <= Math.min(FAR - 1, Math.floor(near) + 9); i++) {
    const [a, b] = [OUT[i], OUT[i + 1]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best - 1e-9) { best = d; s = i + t; }
  }
  const p = onWay(s);
  return { s, off: (x - p.x) * Math.cos(p.turn) - (z - p.z) * Math.sin(p.turn) };
}

/** A gust: one hears it coming, then it blows, and behind it there is a moment without any wind. */
export interface Gust { at: number; warns: number; blows: number; x: number; z: number }
export function gustsOf(seed: number, first = 5, rest = 4.2): Gust[] {
  const roll = luck(seed * 31 + 7);
  const all: Gust[] = [];
  for (let t = first, i = 0; i < 90; i++) {
    const a = Math.atan2(AHEAD.x, AHEAD.z) + (roll() - 0.5) * 0.7;
    const g = { at: t, warns: 1.7, blows: 1.9 + roll() * 0.9, x: Math.sin(a), z: Math.cos(a) };
    all.push(g);
    t += g.warns + g.blows + rest + roll() * 3.2;
  }
  return all;
}
/** now: how hard it blows, soon: how near the next gust is, lull: the quiet moment behind one. All from 0 to 1. */
export interface Blow { now: number; soon: number; lull: number; x: number; z: number; n: number }
export function blowAt(all: Gust[], t: number): Blow {
  let n = all.findIndex(g => t < g.at + g.warns + g.blows + 1.8);
  if (n < 0) n = all.length - 1;
  const g = all[n];
  const s = t - g.at;
  const from = g.warns + g.blows;
  return { now: smooth(g.warns - 0.15, g.warns + 0.25, s) * (1 - smooth(from - 0.4, from + 0.1, s)), soon: clamp(s / g.warns), lull: s > from ? 1 - smooth(1.1, 1.8, s - from) : 0, x: g.x, z: g.z, n };
}

export interface Trudger {
  x: number; z: number; turn: number; vx: number; vz: number;
  /** 0 to 1: how firmly one stands */
  firm: number;
  /** seconds on one's knees, after a gust that one did not see coming */
  down: number;
  falls: number;
  /** metres along the way, and beside it */
  s: number; off: number;
  /** gusts that one stood through */
  stood: number;
  /** the gust that has already knocked one over */
  hit: number;
  /** on the way home: which hand pulled last, how long ago, and how fast that still makes one */
  hand: -1 | 0 | 1; since: number; glide: number;
}
export const trudger = (s = 1): Trudger => { const p = onWay(s); return { x: p.x, z: p.z, turn: p.turn, vx: 0, vz: 0, firm: 0, down: 0, falls: 0, s, off: 0, stood: 0, hit: -1, hand: 0, since: 9, glide: 0 }; };
export interface Trudge { ahead: number; right: number; cam: number; firm: boolean }
/** The rope lets nobody get further from the way than this. */
export const SLACK = 7;
const PACE = 2.5;
/** Home without using one's hands: slow, but nobody has to know the trick. */
const PLODS = 1.5;
/** So long one hand needs to reach past the other. Whoever is quicker only gets half a grip. */
export const REACH = 0.42;
/** Left, right, left: each hand that reaches past the other one brings both of them a step nearer. The same hand twice only slips. */
export function haul(w: Trudger, hand: -1 | 1, firm = false): Trudger {
  if (w.down > 0 || firm) return w;
  const k = clamp(w.since / REACH) * (hand === w.hand ? 0.25 : 1);
  return { ...w, hand, since: 0, glide: Math.min(4.2, w.glide + 2.7 * k) };
}
/** With somebody else on the rope one goes along it, and nowhere else. It is tight, and it holds. */
function homeward(w: Trudger, s: Trudge, b: Blow, dt: number): Trudger {
  const firm = clamp(w.firm + (s.firm && w.down <= 0 ? dt * 5 : -dt * 4));
  const still = s.firm || w.down > 0;
  const glide = still ? 0 : w.glide * Math.exp(-dt * 2);
  const pace = still ? 0 : Math.max(glide, s.ahead > 0 ? PLODS : 0) * (1 - 0.7 * b.now) - (s.ahead < 0 && glide < 0.5 ? 1 : 0);
  const at = besideWay(w.x, w.z, w.s);
  const p = onWay(at.s);
  const [sin, cos] = [Math.sin(p.turn), Math.cos(p.turn)];
  const push = b.now * (0.15 + 1.5 * (1 - firm));
  const k = 1 - Math.exp(-dt * 9);
  // A gust pushes them off the rope a little, and it brings them back.
  let vx = w.vx + (-sin * pace + b.x * push - cos * at.off * 2.4 - w.vx) * k;
  let vz = w.vz + (-cos * pace + b.z * push + sin * at.off * 2.4 - w.vz) * k;
  // Nobody is blown back further than to where the two of them began.
  const out = vx * sin + vz * cos;
  if (out > 0 && at.s > FAR - 2.5) { vx -= sin * out; vz -= cos * out; }
  const next = besideWay(w.x + vx * dt, w.z + vz * dt, at.s);
  let { hit, stood, falls } = w;
  let down = Math.max(0, w.down - dt);
  if (b.now > 0.75 && hit !== b.n && pace > 0.2 && firm < 0.5) { down = 2; falls++; hit = b.n; }
  if (b.lull > 0.9 && w.hit !== b.n && w.firm > 0.3) { hit = b.n; stood++; }
  const turn = w.turn + Math.atan2(Math.sin(p.turn + Math.PI - w.turn), Math.cos(p.turn + Math.PI - w.turn)) * (1 - Math.exp(-dt * 6));
  return { x: w.x + vx * dt, z: w.z + vz * dt, turn, vx, vz, firm, down, falls, s: next.s, off: next.off, stood, hit, hand: w.hand, since: w.since + dt, glide };
}
/** One moment out there. "two": with Uma on the rope, on the way home. */
export function trudge(w: Trudger, s: Trudge, b: Blow, dt: number, two = false): Trudger {
  if (two) return homeward(w, s, b, dt);
  const firm = clamp(w.firm + (s.firm && w.down <= 0 ? dt * 5 : -dt * 4));
  const len = Math.hypot(s.ahead, s.right);
  const go = len > 0.05 && !s.firm && w.down <= 0 ? 1 : 0;
  // Behind a gust that one stood through, one gets on well.
  const pace = PACE * (1 + 0.65 * b.lull * (w.hit === b.n ? 0 : 1)) * (1 - 0.75 * b.now) * go;
  const [sin, cos] = [Math.sin(s.cam), Math.cos(s.cam)];
  const [ax, az] = len > 0 ? [(sin * s.ahead - cos * s.right) / len, (cos * s.ahead + sin * s.right) / len] : [0, 0];
  // It pushes whoever walks, leans on whoever only stands, and hardly moves whoever stands firm.
  const loose = (1 - firm) * (1 - firm);
  const push = b.now * (w.down > 0 ? 2 : 0.12 + (go ? 3.6 : 1.9) * loose);
  const k = 1 - Math.exp(-dt * 7);
  let vx = w.vx + (ax * pace + b.x * push - w.vx) * k;
  let vz = w.vz + (az * pace + b.z * push - w.vz) * k;
  let { x, z, down, falls, hit, stood } = w;
  x += vx * dt;
  z += vz * dt;
  const at = besideWay(x, z, w.s);
  const p = onWay(at.s);
  if (Math.abs(at.off) > SLACK * 0.7) {
    // The rope is tight, and somebody at its other end pulls.
    const back = (Math.abs(at.off) - SLACK * 0.7) * Math.sign(at.off) * (1 - Math.exp(-dt * 1.6));
    x -= Math.cos(p.turn) * back;
    z += Math.sin(p.turn) * back;
  }
  down = Math.max(0, down - dt);
  if (b.now > 0.75 && hit !== b.n && go && firm < 0.5) { down = 3; falls++; hit = b.n; vx += b.x * 2; vz += b.z * 2; }
  if (b.lull > 0.9 && w.hit !== b.n && w.firm > 0.3) { hit = b.n; stood++; }
  const turn = w.turn + Math.atan2(Math.sin(Math.atan2(ax, az) - w.turn), Math.cos(Math.atan2(ax, az) - w.turn)) * (go ? 1 - Math.exp(-dt * 6) : 0);
  return { ...w, x, z, turn, vx, vz, firm, down, falls, s: at.s, off: at.off, stood, hit };
}
/** Somebody who knows the way: on between the gusts, and firm when one comes. "to" is where on the way they want to be. */
export function knowsWay(w: Trudger, b: Blow, to: number): Trudge {
  const way = Math.sign(to - w.s) || 1;
  const p = onWay(clamp(w.s + way * 5, 0, FAR));
  return { ahead: 1, right: 0, cam: Math.atan2(p.x - w.x, p.z - w.z), firm: b.now > 0.02 || b.soon > 0.75 && b.lull === 0 && b.now < 0.02 && b.soon < 1 };
}
/** Which of the signs on the way one can see or hear from here: how sure one can be of the direction, 0 to 1. */
export const sure = (s: number) => (s < FENCE.to - 2 ? 1 : s < GLOVE ? 0.75 : s < GLOVE + 9 ? 0.3 : 1);

// ---------- the last walk ----------

export interface Stroll {
  way: Place[];
  /** metres to each corner */
  far: number[];
  long: number;
  /** a broom that leans at a wall, and where on the way one passes it */
  broom: { x: number; z: number; turn: number; s: number; side: 1 | -1 };
  /** houses that one passes: who looks out, where on the way, and on which side */
  houses: { n: number; s: number; side: 1 | -1 }[];
  /** where he has to climb over a tunnel, because there is no way round it */
  humps: number[];
}
export function strollAt(w: Stroll, s: number): Place & { turn: number } {
  const k = clamp(s, 0, w.long);
  let i = 0;
  while (i + 2 < w.way.length && w.far[i + 1] < k) i++;
  const [a, b] = [w.way[i], w.way[i + 1]];
  const t = clamp((k - w.far[i]) / Math.max(0.01, w.far[i + 1] - w.far[i]));
  return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), turn: Math.atan2(b.x - a.x, b.z - a.z) };
}
/** Round corners instead of sharp ones, but never so round that they lead through a wall. */
function soft(way: Place[]): Place[] {
  const on = (a: Place, b: Place, d: number) => { const t = d / (Math.hypot(b.x - a.x, b.z - a.z) || 1); return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) }; };
  const long = (i: number) => Math.hypot(way[i + 1].x - way[i].x, way[i + 1].z - way[i].z);
  return way.flatMap((p, i) => {
    if (i === 0 || i === way.length - 1) return [p];
    const [a, b] = [on(p, way[i - 1], Math.min(3.4, long(i - 1) / 2)), on(p, way[i + 1], Math.min(3.4, long(i) / 2))];
    return [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => ({ x: mix(mix(a.x, p.x, t), mix(p.x, b.x, t), t), z: mix(mix(a.z, p.z, t), mix(p.z, b.z, t), t) }));
  }).filter((p, i, all) => i === 0 || Math.hypot(p.x - all[i - 1].x, p.z - all[i - 1].z) > 0.05);
}
/** The way round all houses and yards. Where a tunnel closes every gap, a gentleman of his height steps over it, but he goes a long way round first. */
function roundHouses(town: Stands[], from: Place, to: Place): { way: Place[]; cost: number } | null {
  const solid = [...town, ...yards(town)];
  const tunnels = blocks(solid);
  const walls = solid.flatMap(s => blocks([s]));
  const H = CELL / 2;
  const nodes: Place[] = [from];
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const p = { x: i * H, z: j * H }; if (!walls.some(b => inside(p, b))) nodes.push(p); }
  nodes.push(to);
  const goal = nodes.length - 1;
  const cost = nodes.map((_, i) => (i ? Infinity : 0));
  const before = nodes.map(() => -1);
  const done = nodes.map(() => false);
  for (;;) {
    let best = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (best < 0 || cost[i] < cost[best])) best = i;
    if (best < 0) return null;
    if (best === goal) break;
    done[best] = true;
    const n = nodes[best];
    for (let i = 0; i < nodes.length; i++) {
      if (done[i]) continue;
      const d = Math.hypot(nodes[i].x - n.x, nodes[i].z - n.z);
      if ((d > H * 1.5 && best !== 0) || cost[best] + d >= cost[i] || !clear(n, nodes[i], walls)) continue;
      const all = cost[best] + d + (clear(n, nodes[i], tunnels) ? 0 : 60);
      if (all < cost[i]) { cost[i] = all; before[i] = best; }
    }
  }
  const way: Place[] = [];
  for (let i = goal; i >= 0; i = before[i]) way.unshift(nodes[i]);
  const short: Place[] = [from];
  for (let i = 1; i < way.length - 1; i++) if (!clear(short[short.length - 1], way[i + 1], tunnels)) short.push(way[i]);
  return { way: [...short, to], cost: cost[goal] };
}
/** From here to one of the windows of this house: the one with the best walk, which is neither short nor over a tunnel. "side" is which one.
    "over" counts the tunnels that are in the way, and is 99 if there is no way at all. */
export function strollTo(town: Stands[], from: Place, home: Stands, sides: number[]): Stroll & { side: number; over: number } {
  const m = middle(home);
  const all = sides.flatMap(a => {
    const out = 7 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
    const to = { x: m.x + Math.sin(a) * out, z: m.z + Math.cos(a) * out };
    const r = roundHouses(town, from, to);
    return r ? [{ ...r, a, score: Math.abs(r.cost - 85) }] : [];
  }).sort((p, q) => p.score - q.score)[0];
  const tunnels = blocks(town).slice(town.length);
  const over = all ? all.way.slice(1).filter((p, i) => !clear(all.way[i], p, tunnels)).length : 99;
  return { ...strollOn(town, all?.way ?? [from, { x: m.x, z: m.z + 8 }], home.n), side: all?.a ?? 0, over };
}
/** Nobody wants to walk for two minutes, however moving it is. */
const LONGEST = 96;
function strollOn(town: Stands[], corners: Place[], home: number): Stroll {
  let way = soft(corners);
  // Whoever lives at the far end of the town is joined on the way.
  for (let i = way.length - 1, left = LONGEST; i > 0; i--) {
    const d = Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
    if (d > left) { const t = left / d; way = [{ x: mix(way[i].x, way[i - 1].x, t), z: mix(way[i].z, way[i - 1].z, t) }, ...way.slice(i)]; break; }
    left -= d;
  }
  const far = [0];
  for (let i = 1; i < way.length; i++) far.push(far[i - 1] + Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z));
  const w: Stroll = { way, far, long: far[far.length - 1], broom: { x: 0, z: 0, turn: 0, s: 0, side: 1 }, houses: [], humps: [] };
  for (const h of town) {
    const { x, z } = middle(h);
    let best = Infinity;
    let at = 0;
    for (let s = 0; s <= w.long; s += 1) { const p = strollAt(w, s); const d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; at = s; } }
    if (best > 12 || h.n === home || h.id === 'solarField' || h.id === 'bellTower') continue;
    const p = strollAt(w, at);
    w.houses.push({ n: h.n, s: at, side: (x - p.x) * Math.cos(p.turn) - (z - p.z) * Math.sin(p.turn) > 0 ? 1 : -1 });
  }
  w.houses.sort((a, b) => a.s - b.s);
  const tunnels = blocks(town).slice(town.length);
  for (const b of tunnels) {
    const on: number[] = [];
    for (let s = 0; s <= w.long; s += 0.5) if (inside(strollAt(w, s), b)) on.push(s);
    if (on.length) w.humps.push((on[0] + on[on.length - 1]) / 2);
  }
  // The broom leans at a wall near the middle of the way, far enough from it to be looked at. Without any wall it stands stuck in the sand.
  const mid = w.long * 0.55;
  const walls = town.filter(t => t.id !== 'greenhouse' && t.id !== 'solarField' && t.id !== 'bellTower').flatMap(t => blocks([t]));
  const others = [...town.filter(t => t.id === 'greenhouse' || t.id === 'bellTower'), ...yards(town)].flatMap(t => blocks([t]));
  let best = Infinity;
  w.broom = { ...strollAt(w, mid), s: mid, side: 1 };
  for (let s = w.long * 0.3; s < w.long * 0.8; s += 1) for (const side of [1, -1] as const) {
    const p = strollAt(w, s);
    const to = (d: number) => ({ x: p.x + Math.cos(p.turn) * side * d, z: p.z - Math.sin(p.turn) * side * d });
    let d = 0;
    while (d < 9 && !walls.some(b => inside(to(d), b)) && !others.some(b => inside(to(d), b))) d += 0.2;
    const wall = d < 9 && walls.some(b => inside(to(d), b));
    // A block is a shoulder wider than the wall in it.
    const from = wall ? Math.max(1.6, d + 0.9) : 2.8;
    const bad = Math.abs(s - mid) + (w.humps.some(h => Math.abs(h - s) < 5) ? 60 : 0) + (wall ? 9 * Math.max(0, 2.3 - from) + 3 * Math.max(0, from - 3.4) : d < 5 ? 80 : 40);
    if (bad < best) { best = bad; w.broom = { ...to(from), turn: p.turn - (side * Math.PI) / 2, s, side }; }
  }
  return w;
}
