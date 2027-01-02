// Driving the rover, and the storm that comes after it.
import type { Land } from './land';
import { CANYON, CAVE, END, LIMIT, alongCanyon, iceFoot, inCanyon } from './land';
import { clamp, hills, mix, smooth } from './noise';

export interface Rover {
  x: number; y: number; z: number;
  /** where the nose points, 0 is towards +z */
  turn: number;
  speed: number;
  /** how fast it slides sideways */
  slide: number;
  vy: number;
  /** false while it flies over a bump */
  ground: boolean;
  /** seconds in the air so far */
  air?: number;
  /** 1 is full */
  power: number;
  /** how hard it just hit something or came down, 0 if it did not */
  bump: number;
  /** how far it drove in all */
  drove: number;
}
export interface Feet { /** -1 to 1 */ gas: number; turn: number; brake: boolean }

/** Driving home, this close to the beginning of the canyon is close enough. */
export const DOOR = { x: CANYON[0][0], z: CANYON[0][1], r: 11 };

const TOP = 25;
const PULL = 13;
const FALLS = 9;
/** Over open land one flies further, because that is more fun. */
const FLOATS = 5.6;
/** Seconds of driving with a full battery. */
const LASTS = 260;
const SIZE = 2.2;

export const newRover = (x: number, z: number, turn: number, land: Land): Rover => ({ x, y: land.at(x, z), z, turn, speed: 0, slide: 0, vy: 0, ground: true, power: 1, bump: 0, drove: 0 });

/** The storm is a wall that comes from behind the end of the canyon and moves towards the town. */
export const STORM = { from: 84, speed: 11.2 };
const FAR = Math.sqrt(END.x * END.x + END.z * END.z);
export const AHEAD = { x: -END.x / FAR, z: -END.z / FAR };
/** How far the wall has come, measured from the town. Below zero it stands in the town. */
export const stormAt = (seconds: number) => FAR + STORM.from - seconds * STORM.speed;
/** How deep inside the storm a place is: 0 outside, 1 in the thick of it. */
export const inStorm = (x: number, z: number, front: number) => clamp((-(x * AHEAD.x + z * AHEAD.z) - front + 14) / 46);

/** 0 in the canyon and close to it, 1 over open land. In the canyon a storm is behind, and everything stays measured. */
export const openLand = (x: number, z: number) => smooth(26, 38, alongCanyon(x, z).off);

export interface Extra {
  /** how much of its usual speed it has */
  quick?: number;
  /** a lower gear is as strong, but not as fast */
  gear?: number;
  /** what a rope at its back does to it, in metres a second each second */
  pull?: { x: number; y: number; z: number };
}
/** From its back to its middle. */
export const BACK = 2.75;

export function drive(r: Rover, feet: Feet, land: Land, dt: number, storm = 0, time = 0, { quick = 1, gear = 1, pull }: Extra = {}): Rover {
  const n = { ...r, bump: 0 };
  const alive = r.power > 0;
  const gas = alive ? clamp(feet.gas, -1, 1) : 0;
  const wild = openLand(r.x, r.z);
  const sx = Math.sin(r.turn);
  const sz = Math.cos(r.turn);
  if (pull) {
    n.speed += (pull.x * sx + pull.z * sz) * dt;
    const side = -pull.x * sz + pull.z * sx;
    // Wheels that stand hold on to the ground, and give way only to a strong pull.
    const gives = Math.sign(side) * Math.max(0, Math.abs(side) - (r.ground ? 2.5 : 0));
    n.slide += gives * 0.45 * dt;
    n.turn += clamp(gives * 0.13, -1.1, 1.1) * dt;
  }
  if (r.ground) {
    const slope = (land.at(r.x + sx * 1.5, r.z + sz * 1.5) - land.at(r.x - sx * 1.5, r.z - sz * 1.5)) / 3;
    const top = (gas < 0 ? 9 : TOP * quick * gear) * (1 - 0.3 * storm);
    // Pulls strongly when slow and hardly at all near its top speed.
    // In a low gear the motor also holds back on the way down.
    const force = gas * PULL * quick * Math.max(gear < 1 ? -0.4 : 0, 1 - (r.speed * Math.sign(gas || 1)) / top);
    // Brake and steer at once, and the tail comes round.
    const thrown = feet.brake && Math.abs(feet.turn) > 0.3 && Math.abs(r.speed) > 7 ? wild : 0;
    const brakes = feet.brake || (gas !== 0 && Math.sign(gas) !== Math.sign(r.speed) && Math.abs(r.speed) > 1) ? mix(26, 9, thrown) : gas === 0 ? 3.5 : 0;
    n.speed += (force - slope * 8.5) * dt;
    n.speed -= Math.sign(n.speed) * Math.min(Math.abs(n.speed), brakes * dt);
    const grip = clamp(Math.abs(r.speed) / 5) * (feet.brake ? mix(1.3, 1.75, thrown) : 1);
    const turned = clamp(feet.turn, -1, 1) * 1.75 * grip * (r.speed < 0 ? -1 : 1) * (1 - 0.35 * clamp(Math.abs(r.speed) / TOP)) * dt;
    n.turn += turned;
    // Loose sand: in a bend the rover keeps some of its old direction.
    n.slide += turned * r.speed * mix(0.55, 0.85, thrown);
    n.slide -= n.slide * Math.min(1, dt * mix(3.6, 1.8, thrown));
  } else {
    // In the air the nose can be turned a little, and the rover flies on as it flew.
    const turned = clamp(feet.turn, -1, 1) * 0.55 * wild * dt;
    n.turn += turned;
    [n.speed, n.slide] = [n.speed - n.slide * turned, n.slide + n.speed * turned];
  }
  const dirX = Math.sin(n.turn);
  const dirZ = Math.cos(n.turn);
  const gust = storm * (hills(time * 0.9, 1.3, 11, 2) - 0.35) * 7;
  let dx = (dirX * n.speed - dirZ * n.slide + AHEAD.x * gust * 0.5 - AHEAD.z * gust) * dt;
  let dz = (dirZ * n.speed + dirX * n.slide + AHEAD.z * gust * 0.5 + AHEAD.x * gust) * dt;
  // A wall that is too steep stops it. It slides along the wall if it can.
  const steep = (ax: number, az: number) => {
    const d = Math.sqrt(ax * ax + az * az);
    return d > 1e-6 && (land.at(r.x + (ax / d) * SIZE, r.z + (az / d) * SIZE) - land.at(r.x, r.z)) / SIZE > 0.95;
  };
  if (r.ground && steep(dx, dz)) {
    n.bump = Math.abs(n.speed) / TOP;
    const [nx, , nz] = land.up(r.x + Math.sign(dx) * SIZE * 0.7, r.z + Math.sign(dz) * SIZE * 0.7);
    const l = Math.sqrt(nx * nx + nz * nz) || 1;
    const into = (dx * nx + dz * nz) / l;
    if (into < 0) {
      dx -= (into * nx) / l;
      dz -= (into * nz) / l;
    }
    if (steep(dx, dz)) dx = dz = 0;
    n.speed *= 1 - Math.min(0.9, dt * 9);
  }
  n.x = clamp(r.x + dx, -LIMIT, LIMIT);
  n.z = clamp(r.z + dz, -LIMIT, LIMIT);
  if (Math.abs(r.x + dx) > LIMIT || Math.abs(r.z + dz) > LIMIT) n.speed *= Math.max(0, 1 - dt * 5);
  for (const b of land.boulders) {
    const ex = n.x - b.x;
    const ez = n.z - b.z;
    const d2 = ex * ex + ez * ez;
    const far = b.r * 0.85 + SIZE * 0.72;
    if (d2 >= far * far) continue;
    // Whoever jumps high enough flies over it.
    if (wild > 0 && !r.ground && r.y > land.at(b.x, b.z) + b.r) continue;
    const d = Math.sqrt(d2) || 0.01;
    n.x = b.x + (ex / d) * far;
    n.z = b.z + (ez / d) * far;
    const into = -(ex * dirX + ez * dirZ) / d;
    if (into * Math.sign(n.speed) > 0.3) {
      n.bump = Math.max(n.bump, Math.abs(n.speed) / TOP);
      n.speed *= -0.25;
    }
  }
  // The ice is as thick as it looks, and only its cave lets anybody in.
  const foot = iceFoot(n.x);
  if (n.z < foot && n.z > foot - 30) {
    const door = CAVE.wide - SIZE;
    if (r.z < foot - 0.01 && Math.abs(r.x - CAVE.x) <= door + 0.01) n.x = clamp(n.x, CAVE.x - door, CAVE.x + door);
    else if (Math.abs(n.x - CAVE.x) > door && n.z > foot - 4) {
      n.z = foot;
      if (-dirZ * Math.sign(n.speed) > 0.3) { n.bump = Math.max(n.bump, Math.abs(n.speed) / TOP); n.speed *= -0.25; }
    }
  }
  const old = land.at(r.x, r.z);
  let h = land.at(n.x, n.z);
  if (!r.ground && h > r.y && h - old > 1.1 * Math.sqrt((n.x - r.x) * (n.x - r.x) + (n.z - r.z) * (n.z - r.z))) {
    // Flew against a wall.
    n.bump = clamp(Math.abs(n.speed) / TOP);
    n.speed *= -0.15;
    n.slide *= -0.15;
    n.x = r.x;
    n.z = r.z;
    h = old;
  }
  const climbs = (h - old) / dt;
  const falls = mix(FALLS, FLOATS, wild);
  if (r.ground) {
    // Over the top of a bump it keeps flying for a moment. Over open land it remembers longer how fast it was rising.
    n.vy = mix(climbs, r.vy + (climbs - r.vy) * Math.min(1, dt * 9), wild);
    n.air = 0;
    if (r.vy - climbs > mix(3.2, 2.2, wild) && Math.abs(n.speed) > 9) {
      n.ground = false;
      // Nobody flies up more steeply than they drove up.
      n.vy = Math.min(r.vy, Math.abs(n.speed) * mix(0.6, 0.42, wild), mix(99, 8.5, wild));
    }
  } else {
    n.vy = r.vy + (-falls + (pull?.y ?? 0)) * dt;
    n.air = (r.air ?? 0) + dt;
  }
  n.y = n.ground ? h : r.y + n.vy * dt;
  if (!n.ground && n.y <= h) {
    n.ground = true;
    n.bump = Math.max(n.bump, clamp((climbs - n.vy) / mix(16, 22, wild)));
    n.y = h;
    n.vy = Math.min(climbs, Math.abs(n.speed) * 0.6);
  }
  n.drove += Math.sqrt(dx * dx + dz * dz);
  n.power = Math.max(0, r.power - ((Math.abs(gas) * 0.8 + 0.2) * (1 + 2.5 * storm) * dt) / LASTS);
  return n;
}

/** What a calm driver would do. It follows the middle of the canyon, out (1) or home (-1). */
export function steer(r: Rover, way: 1 | -1, calm = 19): Feet {
  const here = alongCanyon(r.x, r.z).way;
  const [ax, az] = way > 0 && here > 0.97 ? [END.x, END.z] : way < 0 && here < 0.03 ? [DOOR.x - 6, DOOR.z] : inCanyon(here + way * 0.03);
  const want = Math.atan2(ax - r.x, az - r.z) - r.turn;
  const off = Math.atan2(Math.sin(want), Math.cos(want));
  const top = calm * (1 - Math.min(0.65, Math.abs(off)));
  return { gas: r.speed < top ? 1 : 0, turn: clamp(off * 2.6, -1, 1), brake: r.speed > top + 5 };
}
/** Blue stones beside the way: how far along, and how far from the middle. */
export const STONES: [number, number][] = [[0.13, 5], [0.24, -6], [0.36, 5.5], [0.48, -5], [0.6, 6.5], [0.73, -6], [0.86, 4]];
export function stonePlaces(): { x: number; z: number }[] {
  return STONES.map(([way, side]) => {
    const [x, z] = inCanyon(way);
    const [bx, bz] = inCanyon(way + 0.01);
    const d = Math.sqrt((bx - x) * (bx - x) + (bz - z) * (bz - z));
    return { x: x + (-(bz - z) / d) * side, z: z + ((bx - x) / d) * side };
  });
}
/** Three stars for whoever was never touched by the storm and looked for stones. */
export const driveStars = (stones: number, dusty: number, rescued: boolean) => (rescued ? 1 : dusty < 1 && stones >= 5 ? 3 : 2);
