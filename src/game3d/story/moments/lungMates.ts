// What both visits to the cave need: a camera that glides, the way in, and Noor and Percival, who fly from step to step when it breathes out.
import type { Scene } from '../../flow';
import type { Down } from '../../modes/caving';
import type { Shot } from '../../modes/mode';
import type { Play } from '../../play';
import { alongLine, DEEP, lengthOf, PASSAGE, type P } from '../../rules/cave';
import { clamp, mix, smooth } from '../../rules/noise';
import { CRACK } from '../../scene/canyonEnd';
import type { Somebody } from '../../scene/people';
import { V } from '../../world';
import { parkRover } from '../home';

type Key = [t: number, eye: [number, number, number], aim: [number, number, number], wide: number];
/** A camera that glides along a few places, counted from the crack. */
export function glides(d: Down, keys: Key[]) {
  return (shot: Shot, t: number) => {
    const i = clamp(keys.findIndex(k => k[0] > t) < 0 ? keys.length - 1 : keys.findIndex(k => k[0] > t), 1, keys.length - 1);
    const [a, b] = [keys[i - 1], keys[i]];
    const k = smooth(0, 1, (t - a[0]) / (b[0] - a[0]));
    const at = (n: 1 | 2) => d.spot(mix(a[n][0], b[n][0], k), mix(a[n][1], b[n][1], k), mix(a[n][2], b[n][2], k));
    shot.eye = at(1);
    shot.aim = at(2);
    shot.wide = mix(a[3], b[3], k);
    shot.speed = 30;
    shot.model = 0.22;
    shot.shadows = 58;
  };
}

/** Makes the cave while something else goes on, a little in every moment. */
export function* make(d: Down): Scene { for (const _ of d.view.build()) yield 0.001; d.ready = true; }

/** The pilot stands at the crack, the rover waits behind them. */
export function atCrack(p: Play) {
  const w = p.world;
  parkRover(p, { x: CRACK.x - 19, z: CRACK.z + 6 }, 1.9);
  w.standUp(CRACK.x - 11, CRACK.z + 3.5, 1.9);
}
/** Everybody else is far away, and nobody would see them through the rock. */
export function alone(p: Play) { for (const s of p.world.people.values()) s.hide(); }

/** How far along a line somebody has come. */
export function wayOf(u: number, v: number, line = PASSAGE) {
  let best = 0;
  let least = Infinity;
  for (let s = 0; s <= lengthOf(line); s += 0.5) { const [a, b] = alongLine(line, s); const e = Math.hypot(a - u, b - v); if (e < least) { least = e; best = s; } }
  return best;
}

interface Flight { from: [number, number, number]; to: [number, number, number]; t: number; long: number; high: number; then?: () => void }

export class Mate {
  s: Somebody;
  private flies: Flight | null = null;
  private last = 0;
  private way: P[] = [];
  private then: (() => void) | null = null;
  private stop: () => void;

  constructor(private d: Down, w: Down['world'], id: string, u: number, v: number, turn: number) {
    this.s = w.person(id);
    this.s.free = false;
    this.s.floor = { at: (x, z) => this.height(x, z) };
    this.put(u, v, turn);
    this.stop = w.also(dt => this.move(dt));
    w.tidy.add(this.remove);
  }
  private height(x: number, z: number) {
    if (this.flies) return this.last;
    const { cave } = this.d;
    const h = cave.top(x - cave.x, z - cave.z);
    // Nobody stands inside a wall.
    return (this.last = h > 50 ? this.last : cave.y + h);
  }
  private get at(): [number, number, number] { const { cave } = this.d; return [this.s.x - cave.x, this.s.z - cave.z, this.last - cave.y]; }

  put(u: number, v: number, turn: number) {
    const p = this.d.at(u, v);
    this.flies = null;
    this.way = [];
    this.last = this.d.cave.y + this.d.cave.top(u, v);
    this.s.put(p.x, p.z, turn);
    this.s.do('');
  }
  /** Flies in a bow to another place. Gives back how long that takes. */
  leap(u: number, v: number, then?: () => void): number {
    const from = this.at;
    const h = this.d.cave.top(u, v);
    const far = Math.hypot(u - from[0], v - from[1]);
    const high = Math.max(1.6, (h - from[2]) * 0.55 + 1.6);
    const long = 1.5 + far * 0.055 + Math.max(0, h - from[2]) * 0.06;
    this.way = [];
    const p = this.d.at(u, v);
    this.s.put(this.s.x, this.s.z, Math.atan2(p.x - this.s.x, p.z - this.s.z));
    this.s.do(this.s.id === 'percival' ? 'hat' : 'cheer');
    this.flies = { from, to: [u, v, h], t: 0, long, high, then };
    this.puff();
    return long;
  }
  /** Up through the chimney and out. */
  rise() {
    const from = this.at;
    this.s.do(this.s.id === 'percival' ? 'hat' : 'cheer');
    this.flies = { from, to: [0, 0, DEEP + 6], t: 0, long: 4.6, high: 0, then: () => this.s.hide() };
    this.puff();
  }
  /** Walks along these corners. */
  walk(way: P[], then?: () => void, hurry = true) {
    this.way = [...way];
    this.then = then ?? null;
    this.s.hurry = hurry;
    if (this.s.pose) this.s.do('');
    this.next();
  }
  private next() {
    const p = this.way.shift();
    if (!p) { const t = this.then; this.then = null; t?.(); return; }
    const q = this.d.at(...p);
    this.s.dash(q.x, q.z);
  }
  get busy() { return this.flies !== null || this.s.walking; }

  private puff() {
    this.s.model.updateMatrixWorld();
    this.d.world.dust.puff({ at: V(this.s.x, this.last + 0.2, this.s.z), n: 12, spread: 3, size: 0.5, grows: 1.2, life: 1, a: 0.25, color: '#b9805c', drag: 2 });
  }
  private move(dt: number) {
    const f = this.flies;
    if (!f) { if (!this.s.walking && this.way.length) this.next(); else if (!this.s.walking && this.then) this.next(); return; }
    f.t = Math.min(1, f.t + dt / f.long);
    const t = f.t;
    const p = this.d.at(mix(f.from[0], f.to[0], t), mix(f.from[1], f.to[1], t));
    this.s.x = p.x;
    this.s.z = p.z;
    this.last = this.d.cave.y + mix(f.from[2], f.to[2], f.high ? t : t * t) + 4 * f.high * t * (1 - t);
    if (!f.high) this.s.turn += dt * 2.2;
    if (t < 1) return;
    this.flies = null;
    this.s.do('');
    this.puff();
    f.then?.();
  }
  remove = () => {
    this.stop();
    this.d.world.tidy.delete(this.remove);
    this.s.floor = null;
    this.s.hurry = false;
    this.s.sees = null;
    this.s.do('');
  };
}
