// Where everybody sits tonight, and from where one sees it best. Supper is played like on a stage: the tables always
// stand in the same place in front of the light, and a house that would hide them is left out of the picture until they are gone.
import type { Play } from '../play';
import { mix } from '../rules/noise';
import { CELL } from '../rules/land';
import { allSpots, middle } from '../rules/town';
import { AHEAD, CAMP, ROUND } from '../scene/camp';
import type { Hall } from '../scene/hall';
import { NOSE, seatsAt, type Seat, type Table } from '../scene/tables';
import { tableAt } from './home';

interface Point { x: number; y: number; z: number }
/** The camera stands "r" away from "aim", in the direction "a" and "up" above the ground. */
export interface View { a: number; up: number; r: number; wide: number; aim: Point }
/** The tables, a seat for everybody, and from where one sees them. */
export interface Laid { at: { x: number; z: number }; tables: Table[]; seats: Seat[]; view: View; ground: (x: number, z: number) => number; /** the hall over the tables. In it, as in the Golden Nose, nobody needs a helmet */ hall: Hall | null }
/** An evening like every other. Everybody comes from the side where the camera stands. */
export interface Supper extends Laid {
  /** a place that is so far in front of the light, and so far to the right of it */
  from: (ahead: number, right: number) => { x: number; z: number };
  /** how far in front of the light a place is, and how far to the right */
  lies: (q: { x: number; z: number }) => number[];
  /** how far the tables reach */
  long: number;
  /** the pilot's own place, from the day on which there is one */
  mine: Seat;
  /** how many sit inside the Golden Nose */
  inside: number;
  /** where Uma stands when she counts, and the picture of it */
  uma: { x: number; z: number }; counts: View;
  /** squares whose houses would stand in front of the camera */
  away: string[];
}
/** Is nothing in the way here, for a table or a bench? */
function isFree(p: Play) {
  const w = p.world;
  const walls = w.walls();
  return (x: number, z: number) => {
    const ground = w.land.at(x, z) + w.town.floor(x, z);
    for (const o of walls) {
      if ((x - o.x) ** 2 + (z - o.z) ** 2 > o.r * o.r) continue;
      if (w.land.at(o.x, o.z) + (o.top ? o.top(x, z) : o.high) > ground + 0.3) return false;
    }
    const [ux, , uz] = w.land.up(x, z);
    return Math.hypot(ux, uz) < 0.2;
  };
}
/** The nearest place where a few people have room to stand in a ring. */
export function openPlace(p: Play, near: { x: number; z: number }, r = 5.5): { x: number; z: number } {
  const free = isFree(p);
  for (let far = 0; far < 40; far += 2) for (let a = 0; a < 6.28; a += far ? 2 / far : 7) {
    const [x, z] = [near.x + Math.sin(a) * far, near.z + Math.cos(a) * far];
    if (Array.from({ length: 13 }, (_, i) => (i ? free(x + Math.sin(i * 1.05) * r * (i % 2 ? 1 : 0.5), z + Math.cos(i * 1.05) * r * (i % 2 ? 1 : 0.5)) : free(x, z))).every(Boolean)) return { x, z };
  }
  return near;
}
/** Can one look from here to there? */
function isSeen(p: Play, at: Point, far: number) {
  const w = p.world;
  const walls = w.walls().filter(o => Math.hypot(o.x - at.x, o.z - at.z) < far + o.r + 4).map(o => ({ o, base: w.land.at(o.x, o.z), high: o.bulk ?? o.top ?? (() => o.high) }));
  return (q: Point, e: Point) => {
    for (let i = 1; i <= 13; i++) {
      const k = (i / 13) ** 1.4;
      const [x, y, z] = [mix(q.x, e.x, k), mix(q.y, e.y, k), mix(q.z, e.z, k)];
      if (w.land.at(x, z) > y) return false;
      // Roofs have railings, lamps and umbrellas on them.
      const more = Math.hypot(x - q.x, z - q.z) > 2.5 ? 1.3 : 0;
      for (const { o, base, high } of walls) {
        if ((x - o.x) ** 2 + (z - o.z) ** 2 > o.r * o.r) continue;
        const h = high(x, z);
        if (h > 0.5 && base + h + more > y) return false;
      }
    }
    return true;
  };
}

/** From where one sees two people who stand and talk, with nothing in between. "a" is where the camera would like to stand. */
export function besides(p: Play, at: { x: number; z: number }, a: number, r: number, up = 1.6): { x: number; y: number; z: number } {
  const w = p.world;
  const head = { x: at.x, y: w.land.at(at.x, at.z) + w.town.floor(at.x, at.z) + 1.5, z: at.z };
  const seen = isSeen(p, head, r + 4);
  for (const high of [up, up + 1.4, up + 3.5]) for (const d of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6, 3.1]) {
    const e = { x: at.x + Math.sin(a + d) * r, y: 0, z: at.z + Math.cos(a + d) * r };
    e.y = Math.max(w.land.at(e.x, e.z), w.land.at(at.x, at.z)) + high;
    if (seen(head, e)) return e;
  }
  return { x: at.x + Math.sin(a) * r, y: head.y + 6, z: at.z + Math.cos(a) * r };
}

/** Two rows of tables lead from the light towards the camera, with a way between them. */
function rows(many: number, first: number, place: (ahead: number, right: number) => { x: number; z: number }, along: boolean): { tables: Table[]; long: number } {
  const n = Math.max(0, Math.ceil(many / 8));
  const tables = Array.from({ length: n }, (_, k) => ({ ...place(first + 2.5 + Math.floor(k / 2) * 5.9, (k % 2 ? 1 : -1) * (n === 1 ? 0 : 3.1)), along }));
  return { tables, long: first + Math.ceil(n / 2) * 5.9 };
}
/** Tonight's tables, a seat for everybody, and the best view. The first eight have the best places: round the pot, or inside the Golden Nose at its own table. */
export function supperPlaces(p: Play, guests: number, own: boolean): Supper {
  const many = guests + (own ? 1 : 0);
  const w = p.world;
  const t = tableAt(p);
  const land = (x: number, z: number) => w.land.at(x, z);
  // A canteen that stands right at the edge has no room for tables in front of it. Then everybody eats at the cooker, as on the first evening.
  const level = (d: number) => land(t.x, t.z + d) - land(t.x, t.z);
  const nose = t.inside && [8, 12, 16].every(d => (many > 8 ? Math.abs(level(d)) < 0.8 : level(d) < 0.8));
  const o = nose ? { x: t.x + NOSE.x, z: t.z } : CAMP.pot;
  const turn = nose ? 0 : Math.PI / 2;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const at = (ahead: number, right: number) => ({ x: o.x + s * ahead + c * right, z: o.z + c * ahead - s * right });
  const lies = (q: { x: number; z: number }) => [(q.x - o.x) * s + (q.z - o.z) * c, (q.x - o.x) * c - (q.z - o.z) * s];
  // Round the cooker one eats with the helmet on. As soon as there are too many for that, all of them sit in the hall.
  const best = nose ? 8 : many > 10 ? 0 : 10;
  const { tables, long } = rows(many - best, nose ? 8 : 4, at, !nose);
  const seats = Array.from({ length: best }, (_, i): Seat => {
    // The best seats are opposite the camera.
    if (nose) { const a = NOSE.turns[[3, 4, 2, 5, 1, 6, 0, 7][i]]; return { x: o.x + Math.sin(a) * NOSE.sits, z: o.z + NOSE.z + Math.cos(a) * NOSE.sits, turn: a + Math.PI, high: NOSE.high, floor: NOSE.floor }; }
    const a = ROUND.turn - ROUND.reach + (2 * ROUND.reach * ([4, 5, 3, 6, 2, 7, 1, 8, 0, 9][i] + 0.5)) / 10;
    return { x: o.x + Math.sin(a) * ROUND.r, z: o.z + Math.cos(a) * ROUND.r, turn: a + Math.PI, high: ROUND.high, floor: 0 };
  });
  const out = tables.map(q => seatsAt(q, () => 0));
  // Whoever comes first takes a place in the light.
  for (let k = 0; k < 8; k++) for (const q of out) seats.push(q[k]);
  // The pilot sits where one sees them best: at the near end on the left, with the face to the camera.
  const mine = out.length ? out[(out.length - 1) & ~1][7] : seats[best - 1];
  const y = land(o.x, o.z);
  const few = !tables.length;
  const hall: Hall | null = few ? null : { ...o, turn, from: nose ? 3.5 : 2.4, to: long + 2.6, wide: tables.length > 1 ? 5.8 : 3.7, nose };
  const view: View = hall ? { a: turn + 0.23, up: 0.12, r: long + 7, wide: 34, aim: { ...at(long * 0.36, 0), y: y + 0.6 } }
    : nose ? { a: 0.24, up: 0.06, r: 9.5, wide: 38, aim: { x: o.x, y: y + 1.9, z: o.z + 0.4 } }
    : { a: Math.atan2(-AHEAD.x, -AHEAD.z) - 0.16, up: -0.02, r: 11.8, wide: 54, aim: { x: o.x + AHEAD.x * 0.6, y: y + 2.5, z: o.z + AHEAD.z * 0.6 } };
  // Uma counts from behind, big and dark at the edge of the light, and everybody looks up at her.
  const counts: View = { a: turn - 0.16, up: 0.05, r: long + (few ? (nose ? 4.5 : 4) : 7.5), wide: 40, aim: { x: o.x, y: y + 2.3, z: o.z } };
  const eye = { x: o.x + Math.sin(counts.a) * counts.r, z: o.z + Math.cos(counts.a) * counts.r };
  const beside = counts.a + Math.PI - 0.3;
  const uma = hall ? at(long + 0.9, 1.1) : { x: eye.x + Math.sin(beside) * 4, z: eye.z + Math.cos(beside) * 4 };
  const away = allSpots.filter(q => {
    const [ahead, right] = lies(middle(q));
    // The middle is free, and where the camera stands also the squares beside it.
    return ahead > CELL / 2 && ahead < long + 22 && Math.abs(right) < (ahead > long ? 20 : 11);
  }).map(q => `${q.i},${q.j}`);
  return { at: at(nose ? 2 : 0, 0), from: at, lies, inside: nose ? 8 : 0, tables, hall, mine, seats: seats.filter(q => q !== mine || !own), view, ground: land, uma, counts, away, long };
}
