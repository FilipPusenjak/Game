// A ship of a hundred tons that stands on soft ground and wants to fall over, and a rover that holds it with a rope.
import { clamp, noise } from '../noise';

export interface Lean {
  t: number;
  /** degrees: above zero it falls away from the rover, below zero towards it */
  tilt: number; speed: number;
  /** how hard the rover pulls, -1 lets the rope out, 1 pulls with everything */
  pull: number;
  /** how many have come out, or how far the cargo has come down, 0 to 1 */
  out: number;
  /** nobody is inside any more, and the props are being set: 0 to 1 */
  props: number;
  seed: number;
  done?: 'stands' | 'falls';
}
/** "goes" is the tilt at which people can still use the ladder, and "falls" the one from which nothing brings it back */
export const LEAN = { goes: 5.5, falls: 16, back: -14, first: 6, heavy: 9, top: 7, hands: 6, slow: 0.5, quick: 3, each: 4, cargo: 56, props: 9, wind: 1.7, sinks: 2.2 };
export const newLean = (seed: number, tilt = LEAN.first): Lean => ({ t: 0, tilt, speed: 0, pull: 0, out: 0, props: 0, seed });
/** What pushes at it from outside: the wind, and the leg that sinks deeper. */
export const shove = (l: Lean) => LEAN.sinks + noise(l.t * 0.31, l.seed * 1.7 + 0.5, 256) * LEAN.wind * 1.6;
/** "people" is how many are inside. Nobody means that there is cargo on the crane, which makes it heavy at the top. */
export function hold(l: Lean, ahead: number, people: number, dt: number): Lean {
  if (l.done) return l;
  const n: Lean = { ...l, t: l.t + dt };
  n.pull += clamp(clamp(ahead, -1, 1) - l.pull, -LEAN.quick * dt, LEAN.quick * dt);
  n.speed += ((l.tilt + shove(l)) / (people ? LEAN.heavy : LEAN.top) - n.pull * LEAN.hands - l.speed * LEAN.slow) * dt;
  n.tilt += n.speed * dt;
  if (Math.abs(n.tilt) < LEAN.goes) { if (n.out < 1) n.out = Math.min(1, l.out + dt / (people ? people * LEAN.each : LEAN.cargo)); else n.props = Math.min(1, l.props + dt / LEAN.props); }
  if (n.tilt > LEAN.falls || n.tilt < LEAN.back) n.done = 'falls'; else if (n.props >= 1) n.done = 'stands';
  return n;
}
/** So many of them are out. */
export const outside = (l: Lean, people: number) => Math.min(people, Math.floor(l.out * people + 1e-6));
/** The computer holds it: against the tilt, and against where it is going. It sees only what the player sees, not the wind. */
export const holder = (l: Lean): number => clamp(l.tilt * 0.2 + l.speed * 0.42, -1, 1);
