// A way through the town, and places beside it where somebody can stand.
import type { Play } from '../../play';
import { middle, yards } from '../../rules/town';
import { findWay, heightAt, roomNear } from '../../rules/walk';

interface At { x: number; z: number }
/** A door, and where one looks when one comes out of it. In the town it is noted how one goes in. */
export const front = (d: At & { turn: number }) => ({ x: d.x, z: d.z, turn: d.turn + Math.PI });
export interface Path {
  long: number;
  /** a point so many metres along it, and where one looks there */
  on(d: number): At & { turn: number };
  /** room to stand beside it. side: metres to the right */
  beside(d: number, side: number): At & { turn: number };
}
export function pathOf(p: Play, turn: number, ...stops: At[]): Path {
  const floor = p.world.openLand;
  const way: At[] = [stops[0]];
  for (let i = 1; i < stops.length; i++) way.push(...findWay(floor, stops[i - 1], stops[i]), stops[i]);
  const long = way.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - way[i].x, q.z - way[i].z), 0);
  const on = (d: number) => {
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 0.05) continue;
      if (d <= l || i === way.length - 1) { const k = Math.min(1, d / l); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, turn: Math.atan2(b.x - a.x, b.z - a.z) }; }
      d -= l;
    }
    return { ...stops[0], turn };
  };
  return { long, on, beside: (d, side) => { const q = on(d); return { ...roomNear(floor, q.x + Math.cos(q.turn) * side, q.z - Math.sin(q.turn) * side), turn: q.turn }; } };
}

/** From where one sees a place, with nothing in between: as close as possible to the direction and the height one would like.
 *  far: how far away the camera stands, up: how high, and near: what belongs to the place itself. */
export function sight(p: Play, at: At, turn: number, far: number, up = 2.1, near = 1.2, high = 1.5): { turn: number; up: number } {
  const f = p.world.openLand;
  const base = f.at(at.x, at.z);
  // One can walk through a yard under glass, but one does not see much through it.
  const glass = yards(p.game?.town ?? []).map(y => middle(y)).map(m => ({ ...m, high: f.at(m.x, m.z) + 6 }));
  const top = (x: number, z: number) => Math.max(heightAt(f, x, z), ...glass.map(m => (Math.abs(x - m.x) < 6.6 && Math.abs(z - m.z) < 6.6 ? m.high : -99)));
  const hidden = (a: number, up: number) => {
    let much = 0;
    for (let d = near; d < far + 0.9; d += 0.4) {
      // Three lines: whatever stands a little to the side wants to be seen too.
      for (const side of [-1, 0, 1]) {
        const off = side * (0.3 + Math.max(1.3, near * 0.65) * Math.max(0, 1 - d / far));
        const [x, z] = [at.x + Math.sin(a) * d + Math.cos(a) * off, at.z + Math.cos(a) * d - Math.sin(a) * off];
        const line = base + high + (f.at(x, z) + up - base - high) * Math.min(1, d / far);
        if (top(x, z) > line - 0.35) much += side ? 1 : 2;
      }
    }
    return much;
  };
  let best = { turn, up, costs: Infinity };
  for (let i = 0; i < 32; i++) for (let k = 0; k < 4; k++) {
    const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.2;
    const costs = Math.abs(a) * 1.2 + k * 2.5 + hidden(turn + a, up + k * far * 0.22);
    if (costs < best.costs) best = { turn: turn + a, up: up + k * far * 0.22, costs };
  }
  return best;
}
