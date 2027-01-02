// The dance at the feast. Everybody weighs a third here, and the music is a slow waltz: whoever pushes off in the moment
// in which the feet touch the ground flies higher every time, always for a whole number of bars. So one always comes down on the beat.
import { clamp, luck } from './noise';

/** A bar of three beats, in seconds. */
export const BAR = 1.68;
/** So far from the landing a press still counts as one that hit it. */
const GREAT = 0.24;
const EARLY = 0.52;
const LATE = 0.8;
/** The last leap is open from here on, if they all dance, and comes by itself here. */
export const SOON = 24;
export const LAST = 42;
/** how fast one can fly to the side */
const SIDE = 3.4;

export interface Lamp {
  /** the second in which it is let go, and where */
  from: number; x: number; z: number;
  /** how fast it rises */
  up: number;
  /** somebody flew through it, at this second */
  lit: number | null;
}
export interface Dance {
  /** seconds since the music began */
  t: number;
  x: number; z: number; vx: number; vz: number;
  /** metres above the ground */
  high: number;
  /** this leap: when it began, when it ends and how high it goes. Without one the dancer stands on the ground. */
  leap: { from: number; to: number; top: number; bars: number } | null;
  /** the beat on which the feet touched the ground last */
  down: number;
  /** when the key was pressed, if that has not been used yet */
  wants: number | null;
  /** the key was pressed here before, and quickly again: nobody hits a beat by hammering */
  pressed: number;
  hasty: boolean;
  /** 0 to 1: how much the whole square dances along */
  joy: number;
  /** how many leaps hit the beat, one after the other */
  row: number;
  hits: number;
  best: number;
  lamps: Lamp[];
  /** the great leap, with everybody: it is waited for, in the air, or over */
  last: 'no' | 'up' | 'over';
}
/** What happened in this moment. */
export interface Told {
  /** a bar begins: the how-manieth */
  bar: number | null;
  landed: boolean;
  /** a leap began, and how well it hit the beat */
  leapt: 'great' | 'good' | 'off' | 'last' | null;
  /** these lamps were touched */
  lit: number[];
}
export interface Push { ahead: number; right: number; cam: number; press: boolean }

const barOf = (t: number) => Math.floor(t / BAR + 1e-6);

/** r: how big the free round place is */
export function newDance(seed: number, r: number): Dance {
  const roll = luck(seed * 41 + 9);
  const lamps: Lamp[] = [];
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4 + roll() * 0.8;
    const d = r * (0.25 + 0.7 * roll());
    lamps.push({ from: 2 + i * 2.1 + roll(), x: Math.sin(a) * d, z: Math.cos(a) * d, up: 0.75 + roll() * 0.5, lit: null });
  }
  return { t: 0, x: 0, z: 0, vx: 0, vz: 0, high: 0, leap: null, down: 0, wants: null, pressed: -9, hasty: false, joy: 0, row: 0, hits: 0, best: 0, lamps, last: 'no' };
}
/** Where a lamp is now. They sway a little, and nobody sees one before it is let go. */
export function lampAt(l: Lamp, t: number): { x: number; y: number; z: number } | null {
  const age = (l.lit ?? t) - l.from;
  if (t < l.from) return null;
  // Whoever is lit rises quicker, to the others high up.
  const more = l.lit === null ? 0 : (t - l.lit) * 1.9;
  return { x: l.x + Math.sin(age * 0.5 + l.up * 9) * 0.5, y: 1 + Math.max(0, t - l.from) * l.up + more, z: l.z + Math.cos(age * 0.4 + l.up * 5) * 0.5 };
}

/** Plays one small step of time. */
export function dance(d: Dance, push: Push, r: number, dt: number): Told {
  const told: Told = { bar: null, landed: false, leapt: null, lit: [] };
  const before = d.t < dt / 2 ? -1 : barOf(d.t);
  d.t += dt;
  if (barOf(d.t) > before) told.bar = barOf(d.t);
  if (push.press) { d.hasty = d.t - d.pressed < 0.45; d.pressed = d.wants = d.t; }
  if (d.last === 'over') return told;

  const beat = barOf(d.t) * BAR;
  const up = (top: number, bars: number) => {
    // Whoever pushes off a little late flies a little less, and still comes down on the beat.
    const to = (d.t - beat > BAR - EARLY ? beat + BAR : beat) + bars * BAR;
    const long = to - d.t;
    d.leap = { from: d.t, to, top: top * (long / (bars * BAR)) ** 2, bars };
  };
  const spring = (off: number) => {
    const how = off <= GREAT && !d.hasty ? 'great' : 'good';
    d.joy = clamp(d.joy + (how === 'great' ? 0.105 : 0.085));
    d.row += 1;
    d.hits += 1;
    const bars = d.joy < 0.25 ? 1 : d.joy < 0.64 ? 2 : 3;
    up([0, 1.7, 5.6, 11.5][bars] * (0.86 + 0.24 * d.joy), bars);
    told.leapt = how;
    d.wants = null;
  };

  if (d.leap) {
    const u = (d.t - d.leap.from) / (d.leap.to - d.leap.from);
    if (u < 1) d.high = d.leap.top * 4 * u * (1 - u);
    else {
      d.high = 0;
      d.down = d.leap.to;
      told.landed = true;
      d.leap = null;
      if (d.last === 'up') { d.last = 'over'; d.wants = null; return told; }
      if (d.wants !== null && d.down - d.wants > EARLY) d.wants = null;
    }
    d.best = Math.max(d.best, d.high);
  }
  if (!d.leap) {
    const bars = barOf(d.t);
    if (told.bar !== null && (bars >= LAST || (bars >= SOON && d.joy > 0.97))) {
      // The last one: everybody leaps, and nobody needs to press anything.
      d.last = 'up';
      d.leap = { from: d.t, to: beat + 4 * BAR, top: 19, bars: 4 };
      told.leapt = 'last';
    } else if (d.wants !== null) {
      const since = d.t - beat;
      const off = told.landed ? d.down - d.wants : Math.min(since, BAR - since);
      if (told.landed || since < LATE || BAR - since < EARLY) spring(Math.abs(off));
      else {
        // In the middle of a bar: a small hop, down again on the next beat.
        d.joy = Math.max(0, d.joy - 0.03);
        d.row = 0;
        up(0.7, 1);
        told.leapt = 'off';
      }
      d.wants = null;
    } else if (told.bar !== null && !told.landed) { d.joy = Math.max(0, d.joy - 0.07); d.row = 0; }
  }

  // To the side one flies slowly, and above the houses a little further out than one can land.
  const [s, c] = [Math.sin(push.cam), Math.cos(push.cam)];
  const long = Math.max(1, Math.hypot(push.ahead, push.right));
  const quick = d.leap ? SIDE : 2.2;
  const [wx, wz] = [((s * push.ahead - c * push.right) / long) * quick, ((c * push.ahead + s * push.right) / long) * quick];
  const grip = Math.min(1, dt * (d.leap ? 2.6 : 9));
  d.vx += (wx - d.vx) * grip;
  d.vz += (wz - d.vz) * grip;
  d.x += d.vx * dt;
  d.z += d.vz * dt;
  const edge = r + (d.leap ? Math.min(3, d.high * 0.3) : 0);
  const out = Math.hypot(d.x, d.z);
  if (out > edge) {
    const k = mixOut(out, edge, dt) / out;
    d.x *= k;
    d.z *= k;
  }
  d.lamps.forEach((l, i) => {
    const q = l.lit === null ? lampAt(l, d.t) : null;
    if (q && Math.hypot(q.x - d.x, q.z - d.z) < 1.7 && Math.abs(q.y - d.high - 1.5) < 1.9) { l.lit = d.t; told.lit.push(i); }
  });
  return told;
}
const mixOut = (out: number, edge: number, dt: number) => out + (edge - out) * Math.min(1, dt * 9);

/** How many seconds until the feet may push off again, or 0 while they may. */
export const untilBeat = (d: Dance) => (d.leap ? d.leap.to - d.t : 0);

/** Somebody who can do it: presses on the beat and flies to the next lamp. */
export function dancer(): (d: Dance) => Push {
  let pressed = -1;
  return d => {
    const near = d.leap ? d.leap.to - d.t < 0.06 : d.t - barOf(d.t) * BAR < 0.3;
    const key = d.leap ? d.leap.to : barOf(d.t);
    const press = near && key !== pressed;
    if (press) pressed = key;
    return { ...toLamp(d), press };
  };
}
/** Which way to the nearest lamp that one may still reach. */
export function toLamp(d: Dance): { ahead: number; right: number; cam: number } {
  let best: { x: number; z: number } | null = null;
  let least = 9;
  for (const l of d.lamps) {
    const q = l.lit === null ? lampAt(l, d.t) : null;
    if (!q || q.y - 1.5 > (d.leap?.top ?? 4) + 1) continue;
    const far = Math.hypot(q.x - d.x, q.z - d.z) + Math.abs(q.y - d.high - 1.5) * 0.3;
    if (far < least) { least = far; best = q; }
  }
  if (!best || Math.hypot(best.x - d.x, best.z - d.z) < 0.4) return { ahead: 0, right: 0, cam: 0 };
  return { ahead: 1, right: 0, cam: Math.atan2(best.x - d.x, best.z - d.z) };
}
