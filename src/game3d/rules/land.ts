// The land: a flat place for a town inside an old crater, high ground, ice, a landing place, a canyon that leads far out
// to where somebody is waiting, and around it 1.2 km of open country with a few places worth the drive.
// Everything that stands, lands or drives asks here how high the ground is.
import { clamp, hills, luck, mix, noise, smooth } from './noise';

/** The land reaches this far in each direction, and is known every STEP. */
export const HALF = 600;
export const STEP = 2;
const N = (HALF * 2) / STEP;
/** Nothing drives further out than this. The mountains stop everybody long before. */
export const LIMIT = 560;
/** The land is drawn in blocks of this size. Most are measured every second STEP only, see "fine". */
export const BLOCK = 100;
export const BLOCKS = (HALF * 2) / BLOCK;

/** One square of the town. */
export const CELL = 14;
export const PAD = { x: -92, z: 34, r: 24 };
/** From one square's middle to another's: x from and to, z from and to. */
export const ICE = { x0: -49, x1: -21, z0: -35, z1: -7 };
export const HIGH = { x0: 21, x1: 49, z0: -49, z1: -21, up: 5 };
/** The way through the canyon, from the town to the end. */
export const CANYON: [number, number][] = [[58, 16], [92, 24], [128, 8], [166, 26], [206, 12], [236, -30], [214, -84], [238, -136], [290, -152], [334, -122], [372, -158]];
export const END = { x: 372, z: -158, r: 27 };

/** Everything worth a drive. Whoever is closer than r has arrived. */
export const PLACES = {
  iron: { x: -250, z: -250, r: 16 },
  ice: { x: 40, z: -424, r: 20 },
  mirror: { x: -170, z: 360, r: 65 },
  aunt: { x: 330, z: 250, r: 12 },
  bench: { x: 112, z: 120, r: 7 },
  camp: { x: END.x, z: END.z, r: 17 },
  arch: { x: 238, z: 168, r: 10 },
  tables: { x: 128, z: 338, r: 20 },
  /** a flat place between high dunes. If Vane's present is thrown out of the ship, it lands here. */
  present: { x: -420, z: 60, r: 12 },
};
export type Place = keyof typeof PLACES;
/** The Mirror: flat as a table inside, half as long and half as wide as it is. */
export const MIRROR = { x: -170, z: 360, long: 100, wide: 65, y: -2 };

type Point = [number, number];
/** Where the rim of the crater is low, 30 m wide. "turn" points outwards, 0 is towards +z. */
export const GAPS: { x: number; z: number; turn: number; to: Place }[] = ([
  [-122, -122, 'iron'], [16, -172, 'ice'], [144, 96, 'aunt'], [42, 168, 'tables'], [-73, 155, 'mirror'], [-164, -54, 'present'],
] as [number, number, Place][]).map(([x, z, to]) => ({ x, z, to, turn: Math.atan2(x, z) }));
/** From the door of the town to every place: straight from one point to the next, with room for something heavy on a rope. */
const north: Point[] = [[58, 16], [76, -14], [62, -52]];
const south: Point[] = [[58, 16], [74, 42]];
export const WAYS: Record<Place, Point[]> = {
  iron: [...north, [28, -80], [-25, -84], [-76, -80], [-122, -122], [-185, -187], [-250, -250]],
  ice: [...north, [26, -84], [16, -172], [22, -290], [40, -424]],
  mirror: [...south, [46, 78], [6, 92], [-34, 104], [-73, 155], [-112, 240], [-170, 360]],
  aunt: [...south, [88, 66], [144, 96], [238, 168], [284, 212], [330, 250]],
  bench: [...south, [54, 84], [50, 108], [68, 121], [90, 126], [112, 120]],
  camp: CANYON,
  arch: [...south, [88, 66], [144, 96], [238, 168]],
  tables: [...south, [40, 88], [36, 128], [42, 168], [72, 262], [128, 338]],
  present: [...north, [28, -80], [-25, -84], [-76, -80], [-116, -62], [-164, -54], [-240, -18], [-330, 34], [-420, 60]],
};
/** A point that lies "ahead" metres further along a way than somebody who is at x, z. Turn the list round for the way back. */
export function along(way: Point[], x: number, z: number, ahead = 14): Point {
  let best = Infinity;
  let at = 0;
  let on = 0;
  for (let i = 0; i + 1 < way.length; i++) {
    const [dx, dz] = [way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]];
    const t = clamp(((x - way[i][0]) * dx + (z - way[i][1]) * dz) / (dx * dx + dz * dz));
    const d = length(x - way[i][0] - dx * t, z - way[i][1] - dz * t);
    if (d < best) { best = d; at = i; on = t * length(dx, dz); }
  }
  for (on += ahead; at + 1 < way.length; at++) {
    const [ax, az] = way[at];
    const l = length(way[at + 1][0] - ax, way[at + 1][1] - az);
    if (on <= l) return [mix(ax, way[at + 1][0], on / l), mix(az, way[at + 1][1], on / l)];
    on -= l;
  }
  return way[way.length - 1];
}

/** Augusta Vane was first everywhere, and had it written down. */
export const FLAGS: { x: number; z: number; turn: number; says: string }[] = [
  { x: -96, z: -106, turn: 0.79, says: 'First to turn left here' },
  { x: 29, z: -178, turn: 0, says: 'Ice ahead. Bring a drink.' },
  { x: -96, z: -338, turn: 1.1, says: 'First to get wet feet. In theory.' },
  { x: 127, z: 98, turn: -2.4, says: 'Best view on Mars, I am told' },
  { x: 300, z: 240, turn: -2.3, says: 'Old things ahead. I am not one of them.' },
  { x: -98, z: 274, turn: 2.7, says: 'Salt. I tasted it first.' },
  { x: 58, z: 262, turn: 3.0, says: 'Nothing here. I was first to notice.' },
  { x: -268, z: 34, turn: 1.4, says: 'Mount Augusta' },
  { x: -434, z: 74, turn: 1.9, says: 'Reserved for a statue of me' },
  // Behind the last hill, where one comes only by accident. This one she wrote herself.
  { x: 349, z: 272, turn: -2.5, says: 'First to wonder whether anybody would come' },
];

/** What is special about the ground, each from 0 to 1: white salt, dark stone from deep below, frost, fine golden sand, and the bed of the old river. */
export interface Soil { salt: number; dark: number; frost: number; dune: number; bed: number }
/** Something round that is too big to drive over. What is no ordinary rock has a kind. */
export interface Boulder { x: number; z: number; r: number; turn: number; kind?: 'salt' | 'ice' | 'iron' }
export interface Land {
  /** how high the ground is, exactly as it is drawn */
  at(x: number, z: number): number;
  /** which way is up there */
  up(x: number, z: number): [number, number, number];
  /** heights at every measured point, row by row */
  heights: Float32Array;
  across: number;
  /** which blocks are measured at every STEP, row by row */
  fine: boolean[];
  /** rocks that are too big to drive over */
  boulders: Boulder[];
  /** also beyond the edge of what was measured, for mountains far away */
  far(x: number, z: number): number;
  soil(x: number, z: number): Soil;
}

/** How far a place is from the middle of the canyon, and how much of the way lies behind it (0 to 1). */
export function alongCanyon(x: number, z: number): { off: number; way: number } {
  let off = Infinity;
  let way = 0;
  const parts = CANYON.length - 1;
  for (let i = 0; i < parts; i++) {
    const [ax, az] = CANYON[i];
    const [bx, bz] = CANYON[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const d = Math.sqrt(ex * ex + ez * ez);
    if (d < off) {
      off = d;
      way = (i + t) / parts;
    }
  }
  return { off, way };
}
/** A place in the middle of the canyon. */
export function inCanyon(way: number): [number, number] {
  const k = clamp(way) * (CANYON.length - 1);
  const i = Math.min(CANYON.length - 2, Math.floor(k));
  return [mix(CANYON[i][0], CANYON[i + 1][0], k - i), mix(CANYON[i][1], CANYON[i + 1][1], k - i)];
}

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** 1 inside the rectangle, 0 when further than "soft" outside. */
const inside = (x: number, z: number, b: { x0: number; x1: number; z0: number; z1: number }, soft: number) =>
  1 - smooth(0, soft, length(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)));
/** From 0 to 1 in so many steps, as rock does that lies in layers. */
const stairs = (t: number, n: number) => { const k = t * n; const i = Math.floor(k); return mix(t, (i + smooth(0.3, 0.8, k - i)) / n, 0.78); };

/** The town, the landing ring and the canyon. The first day is tuned to every metre of it, so this part never changes. */
function firstDay(x: number, z: number, seed: number): number {
  const r = length(x, z);
  const { off, way } = alongCanyon(x, z);
  // Flat ground for the town and for ships.
  const flat = Math.max(1 - smooth(68, 104, r), 1 - smooth(PAD.r, PAD.r + 30, length(x - PAD.x, z - PAD.z)));
  let h = 0;
  if (flat < 1) {
    const dunes = (hills(x / 74, z / 74, seed, 4) - 0.5) * 13;
    const rim = r > 118 && r < 262 ? smooth(118, 168, r) * (1 - smooth(178, 262, r)) * (10 + 26 * hills(x / 90 + 40, z / 90, seed + 5, 2)) : 0;
    const mesa = r > 190 ? smooth(0.53, 0.6, hills(x / 120 + 9, z / 120 + 3, seed + 31, 3)) * 36 * smooth(190, 270, r) * mix(0.35, 1, smooth(30, 90, off)) : 0;
    const back = r > 330 ? smooth(330, 620, r) * (30 + 120 * Math.abs(hills(x / 210, z / 210, seed + 77, 4) - 0.5) * 2.4) : 0;
    h = mix(3 + dunes + rim + mesa + back, 0, flat);
  }
  h = mix(h, HIGH.up, inside(x, z, HIGH, 7));
  h -= inside(x, z, ICE, 6) * 0.5;
  // The canyon. Its walls climb in steps, one for every layer of rock.
  if (off > 45 && length(x - END.x, z - END.z) > END.r + 15) return h;
  const wide = 12 + 7 * noise(way * 23, 3, seed + 3);
  const floor = -17 * smooth(0.02, 0.2, way) - 4 * way + (hills(x / 21, z / 21, seed + 9, 3) - 0.5) * 4.6 * smooth(0.02, 0.1, way);
  const t = smooth(wide, wide + 13, off);
  const steps = t * 3;
  const step = Math.floor(steps);
  const wall = mix(t, (step + smooth(0.3, 0.8, steps - step)) / 3, 0.75);
  const begins = smooth(0, 0.04, way) * (way > 0 ? 1 : 0);
  const cut = mix(floor, Math.max(h, floor), wall);
  h = mix(h, off < wide + 13 ? cut : h, way > 0 ? Math.max(begins, 0) : 0);
  // A wide round place at the end.
  const e = length(x - END.x, z - END.z);
  return mix(floor - 0.5, h, smooth(END.r, END.r + 15, e));
}

/** Lines through the land, and how far a place is from the nearest of them. Each square of 50 m knows which lines come near. */
function makeLines(lines: number[][][], reach: number) {
  const cell = 50;
  const wide = 40;
  const near: number[][] = Array.from({ length: wide * wide }, () => []);
  const all: number[] = [];
  for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az, ah = 0] = line[i];
    const [bx, bz, bh = 0] = line[i + 1];
    const k = all.length;
    all.push(ax, az, bx - ax, bz - az, ah, bh - ah, 1 / ((bx - ax) ** 2 + (bz - az) ** 2), i / (line.length - 1), 1 / (line.length - 1));
    const at = (v: number, off: number) => clamp(Math.floor((v + off) / cell) + wide / 2, 0, wide - 1);
    for (let j = at(Math.min(az, bz), -reach); j <= at(Math.max(az, bz), reach); j++) for (let c = at(Math.min(ax, bx), -reach); c <= at(Math.max(ax, bx), reach); c++) near[j * wide + c].push(k);
  }
  const found = { off: Infinity, high: 0, way: 0 };
  /** The same object is used every time, because this is asked half a million times. */
  return (x: number, z: number) => {
    found.off = Infinity;
    for (const k of near[clamp(Math.floor(z / cell) + wide / 2, 0, wide - 1) * wide + clamp(Math.floor(x / cell) + wide / 2, 0, wide - 1)]) {
      const t = clamp(((x - all[k]) * all[k + 2] + (z - all[k + 1]) * all[k + 3]) * all[k + 6]);
      const ex = x - all[k] - all[k + 2] * t;
      const ez = z - all[k + 1] - all[k + 3] * t;
      const d = ex * ex + ez * ez;
      if (d >= found.off) continue;
      found.off = d;
      found.high = all[k + 4] + all[k + 5] * t;
      found.way = all[k + 7] + all[k + 8] * t;
    }
    found.off = Math.sqrt(found.off);
    return found;
  };
}
/** Goes round the corners of a line instead of through them. */
function bends(points: number[][], parts = 8): number[][] {
  const out: number[][] = [];
  for (let i = 0; i + 1 < points.length; i++) for (let k = 0; k < parts; k++) {
    const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const t = k / parts;
    out.push([0, 1].map(a => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t * t + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t * t * t)));
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Once there was a river. It came from the ice, ran round the crater and ended in the lake that is now the Mirror. */
export const RIVER: Point[] = [[-34, -414], [-82, -372], [-118, -330], [-190, -336], [-268, -332], [-330, -284], [-334, -206], [-286, -150], [-292, -84], [-336, -20], [-330, 92], [-268, 150], [-262, 214], [-298, 268], [-262, 318]];
/** The way up to the bench and down on the other side: x, z and how high. */
const BALCONY = [[50, 108, 2.5], [68, 121, 7.6], [90, 126, 13.6], [109, 121, 19], [116, 122, 19], [140, 143, 12.6], [164, 172, 4.5]];
const onWays = makeLines(Object.entries(WAYS).filter(([to]) => to !== 'camp' && to !== 'bench').map(([, way]) => way), 46);
const onRiver = makeLines([bends(RIVER)], 40);
const onBalcony = makeLines([BALCONY], 40);

/** Table mountains: where, how wide, how high, how much longer than wide, and which way the long side lies. */
interface Table { x: number; z: number; r: number; high: number; long?: number; turn?: number }
const TABLES: Table[] = [
  // The wall with the hole in it, on both sides of the way to the great-aunt.
  { x: 264, z: 143, r: 12, high: 19, long: 2, turn: -0.765 }, { x: 210, z: 195, r: 11, high: 17, long: 2.2, turn: -0.765 },
  // The field in the south.
  { x: 64, z: 340, r: 21, high: 33 }, { x: 176, z: 276, r: 17, high: 27, long: 1.3, turn: 0.5 }, { x: 192, z: 388, r: 30, high: 41, long: 1.25, turn: -0.3 },
  { x: 92, z: 424, r: 17, high: 25 }, { x: 10, z: 262, r: 10, high: 16 }, { x: 128, z: 384, r: 6, high: 19 }, { x: 282, z: 352, r: 22, high: 30 }, { x: 8, z: 430, r: 24, high: 31, long: 1.4, turn: 0.2 },
  // East and north-east, above the canyon.
  { x: 330, z: 40, r: 31, high: 38, long: 1.35, turn: 0.6 }, { x: 428, z: 96, r: 25, high: 46 }, { x: 428, z: -10, r: 16, high: 26 },
  { x: 128, z: -262, r: 21, high: 30, long: 1.2, turn: 1 }, { x: 196, z: -238, r: 11, high: 21 }, { x: 330, z: -262, r: 27, high: 36, long: 1.3, turn: -0.5 }, { x: 250, z: -446, r: 26, high: 40 },
  // Alone in the west and the north.
  { x: -404, z: -250, r: 22, high: 35 }, { x: -168, z: -430, r: 25, high: 31, long: 1.3, turn: 0.3 }, { x: -424, z: 246, r: 24, high: 34 }, { x: -330, z: 390, r: 15, high: 24 },
];
/** Seas of sand, with long waves that the wind has made. */
const SANDS = [{ x: -345, z: 20, rx: 170, rz: 190 }, { x: 232, z: -350, rx: 105, rz: 84 }, { x: 400, z: 300, rx: 95, rz: 120 }];
const sands = (x: number, z: number) => { let k = 0; for (const s of SANDS) k = Math.max(k, 1 - smooth(0.66, 1, length((x - s.x) / s.rx, (z - s.z) / s.rz))); return k && k * smooth(205, 262, length(x, z)); };
/** How far out a place is, counted with bays and capes. The mountains begin at 505. */
const outwards = (x: number, z: number, seed: number) => length(x, z) + (noise(x / 150 + 8, z / 150, seed + 71) - 0.5) * 84 + (noise(x / 47, z / 47, seed + 72) - 0.5) * 34;
/** The wall of ice: how far north it stands at every x. Its ends come forward like arms. */
export const iceWall = (x: number) => -450 + 27 * smooth(8, 96, Math.abs(x - 44)) + 3 * Math.sin(x * 0.09);
/** A cave in the wall, deep enough for a rover. */
export const CAVE = { x: 52, wide: 8.2, high: 10.5, deep: 12 };
/** So far its thick feet stand out. Whoever drives stops here, except in front of the cave. */
export const iceFoot = (x: number) => iceWall(x) + 10.5 * smooth(-54, -34, x) * (1 - smooth(122, 142, x));
const iceBehind = (x: number, z: number) => iceWall(x) - (CAVE.deep + 9) * (1 - smooth(CAVE.wide + 3, CAVE.wide + 5, Math.abs(x - CAVE.x))) - z;
/** How far outside the Mirror a place is: below 1 it is on it. */
const offMirror = (x: number, z: number) => {
  const a = ((x - MIRROR.x) / MIRROR.long) ** 2;
  const b = ((z - MIRROR.z) / MIRROR.wide) ** 2;
  const d = Math.sqrt(Math.sqrt(a * a + b * b));
  // Its shore has bays and little capes, all of them outside.
  return d <= 1 || d > 2.6 ? d : 1 + (d - 1) * mix(1.1, 0.35, noise(x / 31, z / 31, 97));
};

/** The open country. */
function wild(x: number, z: number, seed: number): number {
  const r = length(x, z);
  const way = onWays(x, z).off;
  const onWay = 1 - smooth(11, 36, way);
  const { iron, aunt, present } = PLACES;
  const toIron = length(x - iron.x, z - iron.z);
  const toAunt = length(x - aunt.x, z - aunt.z);
  const toPresent = length(x - present.x, z - present.z);
  const mirror = offMirror(x, z);
  // Long swells, the same as in the town, and on them smaller ones, except where it should be quiet.
  const river = r > 270 ? onRiver(x, z) : null;
  // No sand lies in the bed of the river.
  const sea = sands(x, z) * (river ? smooth(17, 42, river.off) : 1);
  const long = (hills(x / 74, z / 74, seed, 2) - 0.5) * 10.4;
  const calm = Math.max(onWay, 1 - smooth(60, 140, toIron), 1 - smooth(50, 110, toAunt), 1 - smooth(1.1, 1.6, mirror));
  let h = 3 + long * mix(0.85, 0.62, calm) + (sea < 1 ? (hills(x / 18 + 5, z / 18, seed + 34, 2) - 0.5) * 3.2 * (1 - calm * 0.9) * (1 - sea) : 0);

  // Dunes: the wind pushes sand up slowly on one side, and on the other it falls down steeply.
  if (sea > 0) {
    const s = (x * -0.9 + z * 0.43 + (noise(x / 66, z / 66, seed + 61) - 0.5) * 50 + (noise(x / 23, z / 23, seed + 62) - 0.5) * 7) / 46;
    const p = s - Math.floor(s);
    const wave = p < 0.66 ? (p / 0.66) ** 1.25 : 1 - smooth(0, 1, (p - 0.66) / 0.34);
    h += sea * (wave * (4 + 7 * noise(x / 88 + 3, z / 88, seed + 63)) - 1.8) * (1 - 0.62 * onWay) * smooth(14, 44, toPresent);
  }

  // The rim of the old crater, with its gaps.
  let open = 0;
  if (r < 300) for (const g of GAPS) {
    const d = (x * g.x + z * g.z) / length(g.x, g.z);
    if (d > 40) open = Math.max(open, 1 - smooth(14, 40, Math.abs(x * g.z - z * g.x) / length(g.x, g.z) - 15 * noise(x / 27, z / 27, seed + 67)));
  }
  // In the south it is low, so that one sees the Mirror from the bench.
  const low = z > 0 ? 1 - 0.7 * smooth(0.72, 0.93, z / r) : 1;
  if (r > 118 && r < 262 && open < 1) h += smooth(118, 168, r) * (1 - smooth(178, 262, r)) * (10 + 26 * hills(x / 90 + 40, z / 90, seed + 5, 2)) * low * (1 - open);
  // Round the bench it is lower still, so that nothing stands between it and the evening.
  if (x > 20 && z > 20 && r < 280) h = mix(h, Math.min(h, 9 + 0.3 * h), 1 - smooth(45, 90, length(x - PLACES.bench.x, z - PLACES.bench.z)));

  // Mountains all around. First gentle, then a wall in steps that nobody climbs: low in the west, where the sand goes on,
  // and behind the Mirror, high in the east. Far behind it stand single massifs, with sky between them.
  const room = r < 360 ? 0 : 46 * (1 - smooth(1.3, 2.1, mirror));
  const e = r < 360 ? 0 : outwards(x, z, seed) - room;
  if (e > 430) {
    const low = Math.max(smooth(0.62, 0.9, -x / r), 0.85 * smooth(0.55, 0.85, z / r));
    const high = mix(30 + 40 * noise(x / 130 + 2, z / 130, seed + 73), 22, low);
    h += 9 * smooth(430, 500, e) * (1 - calm) + (0.66 * smooth(505, 509, e) + 0.34 * stairs(smooth(512, 520 + high * 0.34, e), 2)) * high;
    // Somewhere somebody always finds a ramp. Behind it stands one more cliff, and that one goes all the way round.
    const last = 522 + (noise(x / 150 + 8, z / 150, seed + 71) - 0.5) * 26;
    h += 23 * smooth(last, last + 8, r);
    if (r > 590) h += stairs(smooth(0.5, 0.76, hills(x / 290 + 2.6, z / 290 + 0.4, seed + 77, 3)), 4) * 150 * smooth(600, 760, r) + 26 * smooth(600, 1100, r);
  }

  // Table mountains, with a slope of rubble at their feet.
  for (const t of TABLES) {
    let dx = x - t.x;
    let dz = z - t.z;
    const far = t.r * (t.long ?? 1) + 40;
    if (dx > far || dx < -far || dz > far || dz < -far) continue;
    if (t.long) {
      const [s, c] = [Math.sin(t.turn!), Math.cos(t.turn!)];
      [dx, dz] = [(dx * c - dz * s) / t.long, dx * s + dz * c];
    }
    const d = length(dx, dz) + (hills(x / 17 + t.r, z / 17, seed + 81, 2) - 0.5) * (4 + t.r * 0.42);
    if (d > t.r + 30) continue;
    const top = t.high + 3 + (noise(x / 13, z / 13, seed + 83) - 0.5) * 2.4;
    const foot = 1 - smooth(t.r + 2, t.r + 27, d);
    h = mix(h + foot * foot * t.high * 0.3 * (1 - onWay), top, stairs(1 - smooth(t.r - 4, t.r + 5, d), 3));
  }

  // Where many come along the ground is smooth and never steep.
  if (onWay > 0) h = mix(h, 3 + long * 0.62 + (h - 3 - long * 0.62) * 0.25 * sea, onWay);

  if (river && river.off < 30) {
    const wide = 8 + 5 * noise(river.way * 31, 2, seed + 91);
    const ends = smooth(0, 0.04, river.way);
    const bed = (1 - smooth(wide, wide + 15, river.off)) * ends;
    h = mix(h, Math.min(h, mix(3 + long * 0.5, MIRROR.y, smooth(0.9, 1, river.way))) - 4.6 * (1 - 0.72 * onWay) * (1 - smooth(0.94, 1, river.way)), bed);
  }

  // The hill of the great-aunt.
  if (toAunt < 92) h += 11.5 * (1 - smooth(8, 92, toAunt));
  // The crater of the iron star. On the side of the town its edge is low, because something heavy has to come out there.
  if (toIron < 75) {
    const dx = (x - iron.x) / (toIron + 0.01);
    const dz = (z - iron.z) / (toIron + 0.01);
    const home = smooth(0.45, 0.95, (dx + dz) * 0.707);
    const d = toIron + (noise(dx * 2.3 + 7, dz * 2.3, seed + 95) - 0.5) * 7 * (1 - home);
    const wide = mix(25, 38, home);
    const edge = mix(4.6, 0.9, home);
    h = mix(h, 3, 1 - smooth(50, 75, toIron));
    const deep = mix(6.4, 4.8, home);
    h += d < wide ? -deep + (deep + edge) * (Math.max(0, d - 7) / (wide - 7)) ** mix(1.9, 1.4, home) : edge * (wide / d) ** 3.4;
  }
  // The Mirror. Its shore is ragged, but inside it is flat to the millimetre.
  if (mirror < 2.1) h = mix(MIRROR.y, h, smooth(1.14, 1.64, mirror));
  // The way up to the bench, along the inside of the rim. Towards the town it falls away steeply.
  if (x > 20 && z > 60 && r < 290) {
    const b = onBalcony(x, z);
    if (b.off < 30) {
      const over = smooth(-1, 4, (PLACES.bench.x - x) * 0.737 + (PLACES.bench.z - z) * 0.676) * (1 - smooth(16, 26, length(x - PLACES.bench.x, z - PLACES.bench.z)));
      h = mix(h, b.high, 1 - smooth(mix(6.8, 9.2, over), mix(9 + b.high * 0.72, 14, over), b.off));
    }
  }
  // The wall of ice, and its mountain.
  if (z < -380 && Math.abs(x - 44) < 230) {
    const behind = iceBehind(x, z);
    const side = Math.abs(x - 44);
    const wall = 35 * (1 - smooth(74, 128, side));
    if (behind > -2) h = mix(h, Math.max(h, wall + 3), smooth(-1, 5, behind));
    h += 128 * smooth(8, 210, iceWall(x) - z) * (1 - smooth(60, 230, side)) * (0.72 + 0.56 * hills(x / 70 + 1, z / 110, seed + 99, 3));
  }
  return h;
}

/** 1 where nothing may change, 0 in the open country. */
function keeps(x: number, z: number): number {
  const r = length(x, z);
  let k = Math.max(1 - smooth(107, 126, r), 1 - smooth(PAD.r + 32, PAD.r + 52, length(x - PAD.x, z - PAD.z)));
  if (x > 20 && x < 450 && z > -250 && z < 110) k = Math.max(k, 1 - smooth(36, 52, alongCanyon(x, z).off), 1 - smooth(END.r + 20, END.r + 46, length(x - END.x, z - END.z)));
  return k;
}
function shape(x: number, z: number, seed: number): number {
  const k = keeps(x, z);
  return k >= 1 ? firstDay(x, z, seed) : k <= 0 ? wild(x, z, seed) : mix(wild(x, z, seed), firstDay(x, z, seed), k);
}

/** Dark rays round the crater of the iron star: how dark it is there. */
function rays(x: number, z: number): number {
  const dx = x - PLACES.iron.x;
  const dz = z - PLACES.iron.z;
  const d = length(dx, dz);
  if (d > 150) return 0;
  const [u, v] = [dx / (d + 0.01), dz / (d + 0.01)];
  const spoke = noise(u * 5.6 + 20, v * 5.6 + 20, 5) * 0.58 + noise(u * 13 + 50, v * 13 + 50, 6) * 0.42;
  const long = 34 + 116 * smooth(0.42, 0.78, spoke);
  return Math.max(1 - smooth(26, 42, d), smooth(0.38, 0.52, spoke) * (1 - smooth(long * 0.35, long, d)));
}
function soil(x: number, z: number, seed: number): Soil {
  const s = { salt: 0, dark: 0, frost: 0, dune: sands(x, z) * (1 - keeps(x, z)), bed: 0 };
  if (x < -40 && x > -310 && z > 260) s.salt = 1 - smooth(1.05, 1.22, offMirror(x, z));
  if (x < -90 && z < -90) s.dark = rays(x, z);
  if (z < -360 && Math.abs(x - 44) < 260) {
    const behind = iceWall(x) - z;
    const side = Math.abs(x - 44);
    s.frost = Math.max(smooth(-36, -5, behind) * (1 - smooth(80, 125, side)), smooth(20, 90, behind) * (1 - smooth(110, 250, side)));
  }
  if (x * x + z * z > 270 * 270) {
    const river = onRiver(x, z);
    s.dune *= smooth(14, 30, river.off) * (1 - smooth(470, 496, outwards(x, z, seed)));
    if (river.off < 24) s.bed = (1 - smooth(7, 17, river.off)) * smooth(0, 0.04, river.way);
  }
  return s;
}

/** Rocks in the town and in the canyon, which have to stay where they are. */
const OLD_ROCKS = [
  [-92.09, -47.02, 2.54, 1.29], [-82.16, -50.25, 1.12, 5.77], [102.76, -35.98, 1.59, 0.73], [80.98, -59.2, 1.44, 1.6], [74.94, 85.86, 1.69, 4.35], [-73.15, 97.69, 2.32, 2.3], [252.13, -79.16, 1.35, 0.35],
  [290.97, -112.41, 3.18, 1.17], [-80.46, -65.11, 1.11, 4.39], [112.54, 49.02, 3.84, 0.14], [197.28, -28.04, 1.88, 3.61], [92.85, -17.94, 1.17, 1.88], [240.64, -101.54, 2.87, 2.43], [75.16, -60.97, 1.71, 5.23],
];
function rocks(seed: number, up: Land['up']): Boulder[] {
  const all: Boulder[] = OLD_ROCKS.map(([x, z, r, turn]) => ({ x, z, r, turn }));
  const roll = luck(seed + 1);
  for (let i = 0; i < 6000 && all.length < 300; i++) {
    const far = 90 + 430 * Math.sqrt(roll());
    const a = roll() * 6.2832;
    const [x, z] = [far * Math.cos(a), far * Math.sin(a)];
    const r = 1.1 + roll() * roll() * 3.4;
    const turn = roll() * 6.28;
    const often = roll();
    // Many lie at the feet of the table mountains, and hardly any on dunes.
    const foot = Math.min(...TABLES.map(t => length(x - t.x, z - t.z) - t.r * Math.max(1, t.long ?? 1)));
    const sand = Math.min(...SANDS.map(s => length((x - s.x) / s.rx, (z - s.z) / s.rz)));
    if (often > (foot < 34 ? 1 : sand < 0.9 ? 0.06 : 0.3)) continue;
    if (keeps(x, z) > 0 || onWays(x, z).off < 13 + r || onRiver(x, z).off < 9 + r || onBalcony(x, z).off < 9 + r || offMirror(x, z) < 1.12 || length(x - PLACES.iron.x, z - PLACES.iron.z) < 48) continue;
    if (length(x - PLACES.aunt.x, z - PLACES.aunt.z) < 30 || length(x - PLACES.present.x, z - PLACES.present.z) < 30 || (z < -380 && iceWall(x) - z > -34) || up(x, z)[1] < 0.86) continue;
    all.push({ x, z, r, turn });
  }
  // Towers of salt on the shore of the Mirror, and ice that broke off the wall.
  for (const [x, z, r] of [[-58, 322, 2.6], [-52, 331, 1.7], [-63, 335, 1.3], [-60, 396, 2.2], [-66, 405, 1.4], [-196, 433, 3], [-186, 438, 1.9], [-206, 439, 1.5], [-283, 352, 2.5], [-288, 342, 1.6], [-279, 362, 1.3], [-226, 287, 1.9], [-217, 283, 1.2]]) all.push({ x, z, r, turn: x, kind: 'salt' });
  for (const [x, z, r] of [[14, -437, 2.5], [20, -432, 1.5], [71, -438, 3], [78, -432, 1.7], [64, -431, 1.2], [-14, -425, 2.1], [104, -421, 2.3], [112, -414, 1.3]]) all.push({ x, z, r, turn: x, kind: 'ice' });
  return all;
}

/** Blocks with something small or steep in them: the town, the canyon, table mountains, dunes that one drives through. */
function fineBlocks(): boolean[] {
  const round = [...TABLES.map(t => [t.x, t.z, t.r * (t.long ?? 1) + 8]), [PLACES.iron.x, PLACES.iron.z, 46], [PLACES.ice.x, PLACES.ice.z - 24, 84], [END.x, END.z, 48], [0, 0, 199], [-320, 40, 92], [-262, -40, 40], [232, -350, 62], [400, 290, 62], ...bends(RIVER, 4).map(([x, z]) => [x, z, 32]), ...CANYON.map(([x, z]) => [x, z, 50])];
  return Array.from({ length: BLOCKS * BLOCKS }, (_, k) => {
    const x = (k % BLOCKS) * BLOCK - HALF;
    const z = Math.floor(k / BLOCKS) * BLOCK - HALF;
    return round.some(([cx, cz, r]) => length(Math.max(x - cx, 0, cx - x - BLOCK), Math.max(z - cz, 0, cz - z - BLOCK)) < r);
  });
}

export function makeLand(seed = 2044): Land {
  const across = N + 1;
  const heights = new Float32Array(across * across);
  const fine = fineBlocks();
  const part = BLOCK / STEP;
  const blocks = (what: boolean, f: (i0: number, j0: number) => void) => fine.forEach((is, k) => { if (is === what) f((k % BLOCKS) * part, Math.floor(k / BLOCKS) * part); });
  const fill = (by: number) => (i0: number, j0: number) => {
    for (let j = j0; j <= j0 + part; j += by) for (let i = i0; i <= i0 + part; i += by) {
      const k = j * across + i;
      if (!heights[k]) heights[k] = shape(i * STEP - HALF, j * STEP - HALF, seed);
    }
  };
  /** Points between the measured ones lie exactly on the two triangles that are drawn there, so a rover never floats. */
  const between = (i0: number, j0: number) => {
    for (let j = j0; j <= j0 + part; j++) for (let i = i0; i <= i0 + part; i++) {
      const k = j * across + i;
      if (i % 2 && j % 2) heights[k] = (heights[k - across + 1] + heights[k + across - 1]) / 2;
      else if (i % 2) heights[k] = (heights[k - 1] + heights[k + 1]) / 2;
      else if (j % 2) heights[k] = (heights[k - across] + heights[k + across]) / 2;
    }
  };
  blocks(true, fill(1));
  blocks(false, fill(2));
  blocks(false, between);
  // Walls that are too sharp for the grid look like a comb. Two soft passes outside the town take that away.
  for (let pass = 0; pass < 2; pass++) {
    const old = heights.slice();
    blocks(true, (i0, j0) => {
      for (let j = Math.max(1, j0); j < Math.min(N, j0 + part); j++) for (let i = Math.max(1, i0); i < Math.min(N, i0 + part); i++) {
        const x = i * STEP - HALF;
        const z = j * STEP - HALF;
        if (x * x + z * z < 62 * 62) continue;
        const k = j * across + i;
        heights[k] = old[k] * 0.4 + (old[k - 1] + old[k + 1] + old[k - across] + old[k + across]) * 0.15;
      }
    });
  }
  // The coarse blocks too, in steps of two.
  for (let pass = 0; pass < 2; pass++) {
    const old = heights.slice();
    blocks(false, (i0, j0) => {
      for (let j = Math.max(2, j0); j < Math.min(N, j0 + part); j += 2) for (let i = Math.max(2, i0); i < Math.min(N, i0 + part); i += 2) {
        const k = j * across + i;
        // The last cliff has to stay steep.
        if (pass && (i * STEP - HALF) ** 2 + (j * STEP - HALF) ** 2 > 480 * 480) continue;
        heights[k] = old[k] * 0.4 + (old[k - 2] + old[k + 2] + old[k - 2 * across] + old[k + 2 * across]) * 0.15;
      }
    });
  }
  blocks(false, between);
  // At the very edge the mountains far away go on, which are measured every 20 m.
  const coarse = 20 / STEP;
  for (let i = 0; i <= N; i++) for (const k of [i, N * across + i]) { const a = i - (i % coarse); if (a !== i) heights[k] = mix(heights[k - i + a], heights[k - i + a + coarse], (i - a) / coarse); }
  for (let j = 0; j <= N; j++) for (const i of [0, N]) { const a = j - (j % coarse); if (a !== j) heights[j * across + i] = mix(heights[a * across + i], heights[(a + coarse) * across + i], (j - a) / coarse); }

  const at = (x: number, z: number): number => {
    const u = clamp((x + HALF) / STEP, 0, N - 0.001);
    const v = clamp((z + HALF) / STEP, 0, N - 0.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fz = v - j;
    const a = heights[j * across + i];
    const b = heights[j * across + i + 1];
    const c = heights[(j + 1) * across + i];
    const d = heights[(j + 1) * across + i + 1];
    // Each square is drawn as two triangles, and this is the one that the place lies in.
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };
  const up = (x: number, z: number): [number, number, number] => {
    const dx = (at(x + 1.2, z) - at(x - 1.2, z)) / 2.4;
    const dz = (at(x, z + 1.2) - at(x, z - 1.2)) / 2.4;
    const l = Math.sqrt(dx * dx + dz * dz + 1);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { at, up, heights, across, fine, boulders: rocks(seed, up), far: (x, z) => shape(x, z, seed), soil: (x, z) => soil(x, z, seed) };
}
