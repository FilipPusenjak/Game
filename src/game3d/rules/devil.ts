// A dust devil that is as curious as a dog. It follows the fresh tracks of the rover, sweeps every dusty solar field that it
// comes near, and puts on washing. Too near, and it lifts the rover. Too far, and it gets bored.
import { alongCanyon, LIMIT, PAD, type Land } from './land';
import { openLand, type Feet, type Rover } from './drive';
import { clamp, hills, luck, mix, smooth } from './noise';
import { middle, type Stands } from './town';
import { aheadOn, findWay, type Way } from './way';

/** The camera stands in this direction from the town, where the panels show their faces and the sun comes from the left. */
export const LOOKS = 0.85;

export interface Place { x: number; z: number }
export interface Field extends Place { n: number; /** Uma has put it up only for today */ spare?: boolean }
export interface Line extends Place { turn: number; /** how many pieces hang on it */ many: number }
/** Something the rover cannot drive through. */
export interface Block extends Place { r: number }
export interface Yard { fields: Field[]; lines: Line[]; blocks: Block[]; /** where it dances when nobody is there */ home: Place }

/** It sweeps a field when it comes this near, and it smells one from further away. */
export const SWEEPS = 14;
export const SMELLS = 25;
/** Washing that is nearer than this gets worn. */
export const LIKES = 14;
/** The rover is lifted when it is nearer than this. */
export const LIFTS = 9;
/** Further away than this it loses interest, and nearer than that it finds it again. */
export const FAR = 125;
export const FINDS = 48;
const FORGETS = 72;
const CRUMB = 3;
const FIELDS = 7;

export type Does = 'dances' | 'follows' | 'sweeps' | 'dresses' | 'lifts' | 'bored' | 'leaves';
export interface Devil extends Place {
  vx: number; vz: number;
  does: Does;
  /** seconds since it began that */
  t: number;
  /** the field or the line it is busy with */
  on: number;
  /** seconds for which it does not lift anybody */
  rests: number;
  /** seconds for which the rover has been too far away */
  misses: number;
}
export interface Hunt {
  devil: Devil;
  /** the tracks of the rover, the newest last */
  trail: Place[];
  /** how much of its dust every field has lost, 0 to 1 */
  clean: number[];
  /** lines without washing */
  bare: boolean[];
  /** pieces of washing that it wears, that lie in the sand, and that are back in the rover */
  worn: number; lying: Place[]; back: number;
  drops: number;
  lifts: number; yawns: number;
  /** where the rover is put down */
  to: Place & { turn: number };
  t: number;
  /** seconds since the last field was done */
  after: number;
}
export type Event = { what: 'finds' | 'bored' | 'lifts' | 'down' | 'clean' | 'dresses' | 'falls' | 'back' | 'gone'; i: number; x: number; z: number };

export const newHunt = (y: Yard): Hunt => ({
  devil: { ...y.home, vx: 0, vz: 0, does: 'dances', t: 0, on: -1, rests: 0, misses: 0 },
  trail: [], clean: y.fields.map(() => 0), bare: y.lines.map(() => false), worn: 0, lying: [], back: 0, drops: 0, lifts: 0, yawns: 0, to: { x: 0, z: 0, turn: 0 }, t: 0, after: 0,
});
const far = (a: Place, b: Place) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));
export const allClean = (h: Hunt) => h.clean.every(c => c >= 1);
export const lost = (h: Hunt) => h.worn + h.lying.length;

/** Open ground without rocks and houses, where a rover can be put down. */
export const isOpen = (land: Land, y: Yard, p: Place, room = 5) => Math.max(Math.abs(p.x), Math.abs(p.z)) < LIMIT - 30 && land.up(p.x, p.z)[1] > 0.95 && openLand(p.x, p.z) > 0.9
  && !y.blocks.some(b => far(b, p) < b.r + room) && !land.boulders.some(b => far(b, p) < b.r + room);

// ---------- what stands where ----------

/** Places round the town where there is always room for a few more panels, and for Nadia's lines. */
const ROUND: [number, number][] = [[-18, -84], [20, -88], [84, -62], [92, -18], [88, 24], [66, 58], [30, 76], [-8, 82], [-44, 72], [-86, -6], [-84, -42], [-54, -74]];
/** The solar fields of this town, a few spare ones all round it, and three washing lines that stand in the way. */
export function yardOf(town: Stands[], land: Land, seed: number): Yard {
  const roll = luck(seed * 31 + 7);
  const own: Field[] = town.filter(s => s.id === 'solarField').map(s => ({ n: s.n, ...middle(s) }));
  const blocks: Block[] = [...town.map(s => ({ ...middle(s), r: 5.4 })), { x: PAD.x + 4, z: PAD.z - 3, r: 6 }, { x: -66, z: 20, r: 3.4 }, { x: -67, z: 2, r: 3.4 }];
  const y: Yard = { fields: own, lines: [], blocks, home: { x: 0, z: 0 } };
  const fits = (p: Place, room: number, apart: number) => isOpen(land, y, p, room) && !y.fields.some(f => far(f, p) < apart) && !y.lines.some(l => far(l, p) < apart);
  const free = ROUND.map(([x, z]) => ({ x: x + (roll() - 0.5) * 8, z: z + (roll() - 0.5) * 8 }));
  // Every further field stands as far away from the others as it can, so that the way leads all round the town.
  for (let k = 0; y.fields.length < FIELDS && k < 12; k++) {
    const best = free.filter(p => fits(p, 7, 34)).sort((a, b) => Math.min(...y.fields.map(f => far(f, b)), 999) - Math.min(...y.fields.map(f => far(f, a)), 999))[0];
    if (!best) break;
    y.fields = [...y.fields, { ...best, n: 900 + k, spare: true }];
  }
  y.blocks = [...blocks, ...y.fields.filter(f => f.spare).map(f => ({ x: f.x, z: f.z, r: 5.4 }))];
  // The lines hang between the fields, where one would like to drive.
  const ring = Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * 6.2832; const r = 64 + roll() * 26; return { x: Math.sin(a) * r, z: Math.cos(a) * r }; });
  for (let k = 0; k < 3; k++) {
    const good = ring.filter(p => fits(p, 7, SMELLS + 9) && !y.lines.some(l => far(l, p) < 70) && far(p, { x: -66, z: 22 }) > 34);
    const p = good[Math.floor(roll() * good.length)];
    if (p) y.lines.push({ ...p, turn: Math.atan2(p.x, p.z) + (roll() - 0.5) * 0.6, many: 5 });
  }
  y.blocks = [...y.blocks, ...y.lines.map(l => ({ x: l.x, z: l.z, r: 2.2 })), ...land.boulders.filter(b => Math.abs(b.x) < 170 && Math.abs(b.z) < 170).map(b => ({ x: b.x, z: b.z, r: b.r * 0.85 + 0.9 }))];
  // It dances on the near side of the town, so that one sees all three in the first picture: the rover, the devil, and the town behind them.
  const near = (p: Place) => p.x * Math.sin(LOOKS) + p.z * Math.cos(LOOKS);
  const first = ROUND.map(([x, z]) => ({ x: x * 1.12, z: z * 1.12 })).filter(p => alongCanyon(p.x, p.z).off > 75 && fits(p, 4, SMELLS + 4)).sort((a, b) => near(b) - near(a));
  y.home = first[Math.floor(roll() * Math.min(3, first.length))] ?? { x: 20, z: 110 };
  return y;
}

/** No hill stands between these two places. */
const sees = (land: Land, a: Place, b: Place) => Array.from({ length: 12 }, (_, k) => k / 11).every(k => land.at(mix(a.x, b.x, k), mix(a.z, b.z, k)) < mix(land.at(a.x, a.z), land.at(b.x, b.z), k) + 2.5);
/** Where the rover waits: on the near side of the devil, as seen from the camera. So "up" leads straight to it. */
export function startAt(y: Yard, land: Land): Place & { turn: number } {
  for (const far of [64, 56, 72]) for (const k of [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.9, -0.9, 1.2, -1.2]) {
    const a = LOOKS + k;
    const p = { x: y.home.x + Math.sin(a) * far, z: y.home.z + Math.cos(a) * far };
    if (isOpen(land, y, p, 5) && alongCanyon(p.x, p.z).off > 55 && sees(land, p, y.home)) return { ...p, turn: a + Math.PI };
  }
  return { x: -60, z: 33, turn: 2.4 };
}

// ---------- every moment ----------

/** Houses and rocks are harder than a rover, but it never gets stuck at them: its nose turns away, and it slides along. */
export function keepOut(r: Rover, blocks: Block[], dt: number): Rover {
  let n = r;
  for (const b of blocks) {
    const [dx, dz] = [n.x - b.x, n.z - b.z];
    const room = b.r + 1.5;
    if (Math.abs(dx) >= room || Math.abs(dz) >= room) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d >= room || d < 0.001) continue;
    const way = n.speed < 0 ? -1 : 1;
    const [sin, cos] = [Math.sin(n.turn) * way, Math.cos(n.turn) * way];
    const into = -(dx * sin + dz * cos) / d;
    const side = (dx * cos - dz * sin) / d;
    n = { ...n, x: b.x + (dx / d) * room, z: b.z + (dz / d) * room, slide: n.slide * (1 - Math.min(1, dt * 8)) };
    if (into <= 0) continue;
    n.turn += (side < 0 ? -1 : 1) * way * into * 3.4 * dt;
    n.speed *= 1 - Math.min(1, into * into * 2.4 * dt);
    if (into > 0.6 && Math.abs(n.speed) > 7) n.bump = Math.max(n.bump, 0.25);
  }
  return n;
}

/** How far the rover is ahead on its own tracks, and which piece of them it smells now. The newest one that is near wins, so it cuts off loops. */
function smells(h: Hunt): { k: number; ahead: number } {
  let near = -1;
  let least = Infinity;
  for (let k = h.trail.length - 1; k >= 0; k--) {
    const d = far(h.trail[k], h.devil);
    if (d < 11) return { k, ahead: (h.trail.length - 1 - k) * CRUMB };
    if (d < least) { least = d; near = k; }
  }
  return { k: near - 2, ahead: near < 0 ? Infinity : least + (h.trail.length - 1 - near) * CRUMB };
}
/** Metres of track between both. */
export const aheadOf = (h: Hunt) => smells(h).ahead;

/** Who steers in the air comes down on that side, if there is room. Otherwise it stays as it is. */
export function steerDown(h: Hunt, y: Yard, land: Land, x: number, z: number): Hunt {
  const l = Math.sqrt(x * x + z * z);
  if (h.devil.does !== 'lifts' || l < 0.15) return h;
  for (const m of [38, 30, 24]) {
    const p = { x: h.devil.x + (x / l) * m, z: h.devil.z + (z / l) * m };
    if (isOpen(land, y, p, 3)) return { ...h, to: { ...p, turn: Math.atan2(x, z) } };
  }
  return h;
}
/** Where the rover comes down again: thirty metres away, in the open, and not in the washing. */
function putDown(h: Hunt, r: Rover, y: Yard, land: Land): Place & { turn: number } {
  const dusty = y.fields.filter((_, i) => h.clean[i] < 1);
  let best: Place = { x: r.x, z: r.z };
  let most = -Infinity;
  for (let k = 0; k < 32; k++) {
    const a = (k / 16) * 6.2832;
    const p = { x: h.devil.x + Math.sin(a) * (k < 16 ? 34 : 24), z: h.devil.z + Math.cos(a) * (k < 16 ? 34 : 24) };
    if (!isOpen(land, y, p, 3)) continue;
    const good = -0.2 * Math.min(...dusty.map(f => far(f, p)), 200) + Math.min(30, ...y.lines.map(l => far(l, p))) * 0.5;
    if (good > most) { most = good; best = p; }
  }
  return { ...best, turn: Math.atan2(best.x - h.devil.x, best.z - h.devil.z) };
}

/** One moment of the devil's life. Whatever happens in it comes back as a list. While it "lifts", somebody else moves the rover. */
export function moveDevil(was: Hunt, r: Rover, y: Yard, land: Land, dt: number): { h: Hunt; events: Event[] } {
  const events: Event[] = [];
  const d = { ...was.devil, t: was.devil.t + dt, rests: Math.max(0, was.devil.rests - dt) };
  const h: Hunt = { ...was, devil: d, t: was.t + dt, drops: was.drops + dt };
  const tell = (what: Event['what'], i = 0, at: Place = d) => events.push({ what, i, x: at.x, z: at.z });
  const turnTo = (does: Does, on = -1) => { d.does = does; d.on = on; d.t = 0; d.misses = 0; };

  const last = h.trail[h.trail.length - 1];
  if (d.does !== 'lifts' && r.ground && (!last || far(last, r) > CRUMB)) {
    // The smell also hangs in the air under a jump, or the devil would stand before a hole in the trail.
    const n = last ? Math.min(40, Math.max(1, Math.round(far(last, r) / CRUMB))) : 1;
    const more = Array.from({ length: n }, (_, i) => (last ? { x: mix(last.x, r.x, (i + 1) / n), z: mix(last.z, r.z, (i + 1) / n) } : { x: r.x, z: r.z }));
    h.trail = [...h.trail.slice(-110), ...more];
  }
  const gap = far(d, r);
  const { k, ahead } = smells(h);

  // What does it want, and how fast?
  let to: Place = d;
  let speed = 0;
  // It stops now and then, and thinks.
  const thinks = smooth(0.18, 0.34, hills(h.t * 0.33, 4.4, 17, 2));
  if (d.does === 'dances' || d.does === 'bored') {
    const at = d.does === 'dances' ? y.home : d;
    const a = h.t * 0.7;
    to = { x: at.x + Math.sin(a) * 9, z: at.z + Math.cos(a) * 9 };
    speed = 4;
    // Whoever does not come gets a visit after a while.
    if (d.t > 9) { to = r; speed = clamp(gap / 9, 7, 26); }
    // The old tracks are cold: it begins where the rover is now.
    if (gap < FINDS) { turnTo('follows'); tell('finds'); h.trail = [{ x: r.x, z: r.z }]; }
  } else if (d.does === 'follows') {
    // Two steps further on the trail, or to the rover itself if it waits.
    to = h.trail[Math.min(h.trail.length - 1, k + 4)] ?? r;
    // What it has smelled already is old news, so it never runs back.
    if (k > 0) h.trail = h.trail.slice(k);
    speed = mix(9, 16, smooth(16, 80, ahead)) * mix(0.45, 1, thinks) * (d.rests > 0 ? 0.35 : 1);
    // A long way round is no reason to get bored if the rover stands right there.
    if (ahead > FAR * 1.35 && gap < FINDS) h.trail = [{ x: r.x, z: r.z }];
    // When everything is clean it has had its fun, and forgets sooner.
    const lostIt = gap > (allClean(was) ? FORGETS : FAR) || (ahead > FAR * 1.35 && gap >= FINDS);
    d.misses = lostIt ? d.misses + dt : Math.max(0, d.misses - dt * 2);
    const smell = y.fields.findIndex((f, i) => h.clean[i] < 1 && far(f, d) < SMELLS);
    const wash = y.lines.findIndex((l, i) => !h.bare[i] && far(l, d) < LIKES);
    if (allClean(was)) {
      h.after = was.after + dt;
      if (d.misses > 0.4 || h.after > 16) { turnTo('leaves'); tell('gone'); }
    } else if (d.misses > 2.6) { h.yawns++; turnTo('bored'); tell('bored'); }
    if (d.does === 'follows' && wash >= 0) turnTo('dresses', wash);
    else if (d.does === 'follows' && smell >= 0) turnTo('sweeps', smell);
    if (d.does === 'follows' && h.worn > 0 && h.drops > 3.6) {
      h.drops = 0;
      h.worn--;
      const a = h.t * 5;
      const at = { x: d.x + Math.sin(a) * 9, z: d.z + Math.cos(a) * 9 };
      h.lying = [...h.lying, at];
      tell('falls', h.lying.length - 1, at);
    }
  } else if (d.does === 'sweeps' || d.does === 'dresses') {
    const at = d.does === 'sweeps' ? y.fields[d.on] : y.lines[d.on];
    const a = d.t * 3.4;
    to = { x: at.x + Math.sin(a) * 4, z: at.z + Math.cos(a) * 4 };
    speed = 16;
    if (d.does === 'sweeps') {
      if (far(at, d) < SWEEPS) {
        h.clean = h.clean.map((c, i) => (i === d.on ? Math.min(1, c + dt / 2.3) : c));
        if (h.clean[d.on] >= 1) { tell('clean', d.on, at); turnTo('follows'); d.rests = 1.6; }
      }
    } else if (far(at, d) < 7 && d.t > 0.9) {
      h.bare = h.bare.map((b, i) => b || i === d.on);
      h.worn += y.lines[d.on].many;
      h.drops = 0;
      tell('dresses', d.on, at);
      turnTo('follows');
    }
  } else if (d.does === 'lifts') {
    if (d.t > 2.9) { tell('down', 0, h.to); turnTo('follows'); d.rests = 5; h.trail = [{ x: h.to.x, z: h.to.z }]; }
  } else {
    // It goes away into the evening.
    // Out of the town, but not over whoever it has just said goodbye to.
    const out = Math.sqrt(d.x * d.x + d.z * d.z) || 1;
    let [ax, az] = [d.x / out, d.z / out];
    const [bx, bz] = [(r.x - d.x) / (gap || 1), (r.z - d.z) / (gap || 1)];
    if (ax * bx + az * bz > -0.3) {
      const side = ax * bz - az * bx >= 0 ? 1 : -1;
      [ax, az] = [bz * side, -bx * side];
    }
    to = { x: d.x + ax * 40, z: d.z + az * 40 };
    speed = d.t < 2.2 ? 0 : 17;
  }
  // While it sweeps it has no eyes for anybody.
  const catches = d.does === 'follows' || d.does === 'dances' || d.does === 'bored';
  if (catches && d.rests <= 0 && gap < LIFTS && r.ground) {
    h.to = putDown(h, r, y, land);
    h.lifts++;
    turnTo('lifts');
    tell('lifts');
  }

  const [dx, dz] = [to.x - d.x, to.z - d.z];
  const l = Math.sqrt(dx * dx + dz * dz) || 1;
  const go = speed * clamp(l / 3);
  const k2 = Math.min(1, dt * 2.6);
  d.vx += ((dx / l) * go - d.vx) * k2;
  d.vz += ((dz / l) * go - d.vz) * k2;
  d.x += d.vx * dt;
  d.z += d.vz * dt;

  // Washing that lies in the sand.
  h.lying = h.lying.filter((p, i) => {
    if (d.does === 'lifts' || far(p, r) > 4.6) return true;
    h.back++;
    tell('back', i, p);
    return false;
  });
  return { h, events };
}

/** One star for everybody who got it done. One for the washing, and one for whoever was neither lifted nor boring. */
export const devilStars = (h: Hunt) => 1 + (lost(h) === 0 ? 1 : 0) + (h.lifts + h.yawns <= 1 ? 1 : 0);

// ---------- driving ----------

/** The rover drives to where the keys point, as seen on the screen. */
export function toward(r: Rover, x: number, z: number, brake = false, top = 25): Feet {
  const l = Math.sqrt(x * x + z * z);
  if (l < 0.15) return { gas: 0, turn: 0, brake: brake || Math.abs(r.speed) > 14 };
  const want = Math.atan2(x, z) - r.turn;
  const off = Math.atan2(Math.sin(want), Math.cos(want));
  const round = Math.abs(off);
  // Right behind it: it goes back a little and throws its nose round.
  const most = round > 1.9 ? 8 : round > 1 ? 13 : top;
  return { gas: r.speed > most ? 0 : Math.min(1, l), turn: clamp(off * 2.4, -1, 1), brake: brake || r.speed > most + 4 };
}

/** What Uma does at the wheel. It remembers where it is going. */
export function devilPilot(y: Yard, land: Land) {
  const rough: Land = { ...land, boulders: [...land.boulders, ...y.blocks.map(b => ({ ...b, y: 0 })), ...y.lines.map(l => ({ x: l.x, y: 0, z: l.z, r: LIKES + 7 }))] as Land['boulders'] };
  let way: Way | null = null;
  let goal = -2;
  let since = 0;
  /** The best place to wait beside a field: near enough for the devil to smell it on the way there. */
  const beside = (f: Place, r: Place): Place => {
    let best: Place = f;
    let least = Infinity;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 6.2832;
      for (const m of [16, 20]) {
        const p = { x: f.x + Math.sin(a) * m, z: f.z + Math.cos(a) * m };
        if (!isOpen(land, y, p, 2.6) || y.lines.some(l => far(l, p) < LIKES + 9)) continue;
        // On the far side, so that the track leads past the field.
        const cost = -far(p, r) * 0.3 + Math.abs(m - 16);
        if (cost < least) { least = cost; best = p; }
      }
    }
    return best;
  };
  return (r: Rover, h: Hunt, dt: number): Feet => {
    since += dt;
    const d = h.devil;
    const ahead = aheadOf(h);
    const gap = far(d, r);
    if (d.does === 'lifts') { way = null; return { gas: 0, turn: 0, brake: true }; }
    let next = -1;
    if (d.does !== 'dances' && d.does !== 'bored') {
      let least = Infinity;
      y.fields.forEach((f, i) => {
        if (h.clean[i] >= 1 || (d.does === 'sweeps' && d.on === i)) return;
        const cost = far(f, r) + (i === goal ? -25 : 0);
        if (cost < least) { least = cost; next = i; }
      });
    }
    if (next !== goal || !way || since > 6) {
      goal = next;
      since = 0;
      const end = next >= 0 ? beside(y.fields[next], r) : d.does === 'dances' || d.does === 'bored' ? { x: d.x + ((r.x - d.x) / (gap || 1)) * 36, z: d.z + ((r.z - d.z) / (gap || 1)) * 36 } : { x: clamp(r.x * 2.6, -300, 300), z: clamp(r.z * 2.6, -300, 300) };
      way = findWay(rough, r, end);
    }
    const on = way && aheadOn(way, r.x, r.z, 9 + Math.abs(r.speed) * 0.45);
    // Round the devil, never towards it: the nearer it is, the wider the bow.
    const go = (x: number, z: number, top: number): Feet => {
      const at = Math.atan2(d.x - r.x, d.z - r.z);
      const want = Math.atan2(x, z);
      const off = Math.atan2(Math.sin(want - at), Math.cos(want - at));
      const least = gap > 40 || d.rests > 1.5 ? 0 : mix(2.3, 0.5, smooth(13, 40, gap));
      const turn = Math.abs(off) < least ? at + (off < 0 ? -least : least) : want;
      return toward(r, Math.sin(turn), Math.cos(turn), r.speed > top + 4, top);
    };
    const flee = () => go(r.x - d.x, r.z - d.z, 15);
    const stay: Feet = { gas: 0, turn: 0, brake: true };
    if (allClean(h)) return on && on.left > 5 ? go(on.x - r.x, on.z - r.z, 25) : flee();
    if (!on) return flee();
    // There, it waits until the devil is near.
    if (on.left < 5) return gap < 30 ? flee() : stay;
    // Slow down for it, but never let it come too near.
    return go(on.x - r.x, on.z - r.z, gap < 32 ? 22 : ahead > 75 ? 2 : ahead > 50 ? 9 : 16);
  };
}
