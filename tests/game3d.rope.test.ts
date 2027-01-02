// Towing heavy things behind the rover, and driving over open land.
import { describe, expect, it } from 'vitest';
import words from '../src/game3d/data/rope.json';
import { AHEAD, DOOR, drive, inStorm, newRover, openLand, steer, stormAt, type Feet, type Rover } from '../src/game3d/rules/drive';
import { END, inCanyon, LIMIT, makeLand, type Land } from '../src/game3d/rules/land';
import { luck } from '../src/game3d/rules/noise';
import { haul, hookOf, LOADS, LONG, newLoad, newRope, reach, type Load, type Rope } from '../src/game3d/rules/rope';
import { aheadOn, fetcher, findWay, towPilot, type Way } from '../src/game3d/rules/way';

const land = makeLand();
const step = 1 / 60;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Land made of a formula, so that these tests do not care where the hills of Mars are. */
function madeOf(at: (x: number, z: number) => number, boulders: Land['boulders'] = []): Land {
  const up = (x: number, z: number): [number, number, number] => {
    const dx = (at(x + 0.5, z) - at(x - 0.5, z)) / 1;
    const dz = (at(x, z + 0.5) - at(x, z - 0.5)) / 1;
    const l = Math.sqrt(dx * dx + dz * dz + 1);
    return [-dx / l, 1 / l, -dz / l];
  };
  return { ...land, at, up, boulders };
}
// Far away from the canyon, so that the rules of the open land hold.
const HERE = { x: -300, z: 300 };
const flat = madeOf(() => 0);
const hilly = madeOf((x, z) => 4 * Math.sin(x / 26) * Math.cos(z / 31) + 2 * Math.sin((x + z) / 15));

type Hands = (r: Rover, on: Load | null, rope: Rope) => Feet;
interface Trip { home: boolean; t: number; over: number; lost: number; tightest: number; longest: number }
/** Tows something along a way, and hooks it again when the hook has let go. */
function tow(on: Land, id: string, way: Way, hands: Hands, max = 260): Trip {
  const [[x, z], [nx, nz]] = way;
  const turn = Math.atan2(nx - x, nz - z);
  const end = { x: way[way.length - 1][0], z: way[way.length - 1][1] };
  let loads = [newLoad(id, x, z, on)];
  let r = newRover(x + Math.sin(turn) * 6.5, z + Math.cos(turn) * 6.5, turn, on);
  let hooked: Load | null = loads[0];
  let rope = newRope();
  const trip: Trip = { home: false, t: 0, over: 0, lost: 0, tightest: 0, longest: 0 };
  let loose = 0;
  for (; trip.t < max; trip.t += step) {
    const was = rope.ahead;
    const done = haul(r, hands(r, hooked, rope), loads, hooked, rope, on, step);
    r = { ...done.r, power: 1 };
    loads = done.loads;
    rope = done.rope;
    if (hooked && !done.on) trip.lost++;
    hooked = done.on;
    if (rope.ahead && !was) trip.over++;
    trip.tightest = Math.max(trip.tightest, rope.tight);
    const l = loads[0];
    if (hooked) trip.longest = Math.max(trip.longest, apart(hookOf(r), l));
    for (const n of [r.x, r.y, r.z, r.speed, l.x, l.y, l.z, l.vx, l.vy, l.vz]) if (!Number.isFinite(n)) throw new Error('no number any more');
    if (l.y < on.at(l.x, l.z) - 0.01 || r.y < on.at(r.x, r.z) - 0.01) throw new Error('under the ground');
    loose = hooked ? 0 : loose + step;
    if (loose > 3) { hooked = l; r = newRover(l.x + 5, l.z, Math.atan2(5, 0), on); rope = newRope(); }
    if (apart(l, end) < 12) return { ...trip, home: true };
  }
  return trip;
}
/** Sees everything a moment too late, and only knows keys that are down or up. */
function slowHands(way: Way, late = 0.3, top = 11): Hands {
  const seen: Feet[] = [];
  let gas = 0;
  let turn = 0;
  return r => {
    const a = aheadOn(way, r.x, r.z, 9 + Math.abs(r.speed) * 0.5);
    const w = Math.atan2(a.x - r.x, a.z - r.z) - r.turn;
    const off = Math.atan2(Math.sin(w), Math.cos(w));
    if (Math.abs(off) > 0.25) turn = Math.sign(off);
    else if (Math.abs(off) < 0.1 || Math.sign(off) !== turn) turn = 0;
    if (r.speed < top - 1) gas = 1;
    else if (r.speed > top + 1) gas = 0;
    seen.push({ gas, turn, brake: r.speed > top + 6 });
    return seen[seen.length - 1 - Math.round(late / step)] ?? { gas: 0, turn: 0, brake: false };
  };
}
const fullGas = (way: Way): Hands => {
  const slow = slowHands(way, 0.3, 99);
  return (r, on, rope) => ({ ...slow(r, on, rope), gas: 1, brake: false });
};
/** 300 m with a few bends. */
const route: Way = Array.from({ length: 31 }, (_, i) => [HERE.x + i * 9.6, HERE.z + Math.sin(i / 5) * 20 - i * 1.5]);

describe('the canyon with the new wheels', () => {
  it('takes exactly as long as before, and the storm is as close', () => {
    // Seconds and metres measured before open land got its own jumps and slides.
    for (const [top, seconds, gap] of [[12, 39.35, -8.3], [17, 29.18, 72.8], [22, 24.33, 90.2]]) {
      let r = newRover(END.x - 12, END.z + 5, Math.atan2(338 - END.x + 12, -124 - END.z - 5), land);
      let closest = Infinity;
      let t = 0;
      for (; t < 90 && apart(r, DOOR) > DOOR.r; t += step) {
        const front = stormAt(t);
        closest = Math.min(closest, front + r.x * AHEAD.x + r.z * AHEAD.z);
        r = drive(r, steer(r, -1, top), land, step, inStorm(r.x, r.z, front), t);
      }
      expect(Math.abs(t / seconds - 1)).toBeLessThan(0.02);
      expect(Math.abs(closest - gap)).toBeLessThan(Math.max(1.5, Math.abs(gap) * 0.02));
    }
  });
});

describe('open land', () => {
  it('lets the rover fly over a dune for a while, and come down on its wheels', () => {
    const dune = madeOf((_x, z) => 7 * Math.max(0, 1 - Math.abs(z - 300) / 22) ** 1.4);
    let r = newRover(HERE.x, 220, 0, dune);
    let longest = 0;
    for (let t = 0; t < 9; t += step) {
      r = drive(r, { gas: 1, turn: 0, brake: false }, dune, step);
      longest = Math.max(longest, r.air ?? 0);
      expect(r.y).toBeGreaterThanOrEqual(dune.at(r.x, r.z) - 0.01);
    }
    expect(longest).toBeGreaterThan(1);
    expect(longest).toBeLessThan(4);
    expect(r.ground).toBe(true);
  });
  it('lets the tail come round when one brakes and steers at once', () => {
    const go = (brake: boolean) => {
      let r = newRover(HERE.x, HERE.z, 0, flat);
      for (let t = 0; t < 4; t += step) r = drive(r, { gas: 1, turn: 0, brake: false }, flat, step);
      let most = 0;
      for (let t = 0; t < 1; t += step) {
        r = drive(r, { gas: 1, turn: 1, brake }, flat, step);
        most = Math.max(most, Math.abs(r.slide));
      }
      return { most, speed: r.speed };
    };
    expect(go(true).most).toBeGreaterThan(go(false).most * 1.25);
    expect(go(true).speed).toBeGreaterThan(8);
  });
  it('never throws anybody into the sky, and never over the edge', () => {
    const roll = luck(77);
    for (let game = 0; game < 12; game++) {
      let r = newRover((roll() - 0.5) * 700, (roll() - 0.5) * 700, roll() * 6.28, land);
      let feet: Feet = { gas: 1, turn: 0, brake: false };
      for (let i = 0; i < 2400; i++) {
        if (i % 24 === 0) feet = { gas: roll() < 0.8 ? 1 : -1, turn: Math.floor(roll() * 3) - 1, brake: roll() < 0.1 };
        r = { ...drive(r, feet, land, step), power: 1 };
        expect(r.air ?? 0).toBeLessThan(7);
        expect(Math.max(Math.abs(r.x), Math.abs(r.z))).toBeLessThanOrEqual(LIMIT);
      }
    }
  });
});

describe('the rope', () => {
  it('can be hooked from the back and the side, but not from the front or from far away', () => {
    const l = newLoad('iron', HERE.x, HERE.z, flat);
    const from = (dx: number, dz: number, turn: number) => reach(newRover(HERE.x + dx, HERE.z + dz, turn, flat), l);
    expect(from(0, 7, 0)).toBe('yes');
    expect(from(5, 1, 0)).toBe('yes');
    expect(from(0, -7, 0)).toBe('front');
    expect(from(0, 30, 0)).toBe('no');
  });
  it('brings every load home with slow hands, with full gas and by itself', () => {
    for (const id of Object.keys(LOADS)) {
      for (const hands of [slowHands(route), slowHands(route, 0.45), fullGas(route), towPilot(route, hilly)]) {
        const trip = tow(hilly, id, route, hands);
        expect(trip.home, id).toBe(true);
        expect(trip.t, id).toBeGreaterThan(30);
        expect(trip.t, id).toBeLessThan(150);
        // The rope gives, but not like rubber.
        expect(trip.longest, id).toBeLessThan(LONG + 6);
      }
    }
  });
  it('lets a load overtake on the way down, but not on flat land', () => {
    const down = madeOf((_x, z) => Math.max(0, z - 60) * -0.24 + 200);
    const way: Way = Array.from({ length: 30 }, (_, i) => [HERE.x + Math.sin(i / 3) * 9, 40 + i * 9]);
    expect(tow(down, 'ice', way, slowHands(way, 0.3, 5)).over).toBeGreaterThan(0);
    const straight: Way = Array.from({ length: 30 }, (_, i) => [HERE.x, 40 + i * 9]);
    for (const id of Object.keys(LOADS)) expect(tow(flat, id, straight, slowHands(straight)).over, id).toBe(0);
  });
  it('gets everything out of a crater, slowly without a run-up', () => {
    const crater = madeOf((x, z) => 15 * (1 - Math.exp(-(((x - HERE.x) ** 2 + (z - HERE.z) ** 2) / 900))));
    const out: Way = Array.from({ length: 12 }, (_, i) => [HERE.x + i * 8, HERE.z]);
    for (const id of Object.keys(LOADS)) expect(tow(crater, id, out, slowHands(out), 120).home, id).toBe(true);
    // Whoever comes with a good run is through sooner than whoever begins at the bottom of the slope.
    const ramp = madeOf(x => Math.max(0, Math.min(14, (x - HERE.x - 60) * 0.42)));
    const climb = (from: number) => {
      const way: Way = Array.from({ length: 14 }, (_, i) => [HERE.x + from + i * 10, HERE.z]);
      let l = [newLoad('iron', HERE.x + from, HERE.z, ramp)];
      let r = newRover(HERE.x + from + 11, HERE.z, Math.PI / 2, ramp);
      let on: Load | null = l[0];
      let rope = newRope();
      const pilot = slowHands(way, 0);
      let began = 0;
      for (let t = 0; t < 90; t += step) {
        const done = haul(r, pilot(r, on, rope), l, on, rope, ramp, step);
        [r, l, on, rope] = [done.r, done.loads, done.on, done.rope];
        if (!began && r.x > HERE.x + 60) began = t || step;
        if (l[0].x > HERE.x + 92) return t - began;
      }
      return Infinity;
    };
    expect(climb(0)).toBeLessThan(climb(47) + 0.01);
    expect(climb(47)).toBeLessThan(60);
  });
  it('lets go when something is really stuck, and can be hooked again', () => {
    // Behind a wall of rock that no winch gets it over.
    const rocks = Array.from({ length: 9 }, (_, i) => ({ x: HERE.x - 12 + i * 3, z: HERE.z + 4, r: 3, turn: 0, flat: 1 }));
    const wall = madeOf(() => 0, rocks as Land['boulders']);
    let loads = [newLoad('iron', HERE.x, HERE.z, wall)];
    let r = newRover(HERE.x, HERE.z + 11, 0, wall);
    let on: Load | null = loads[0];
    let rope = newRope();
    let t = 0;
    for (; on && t < 30; t += step) {
      const done = haul(r, { gas: 1, turn: 0, brake: false }, loads, on, rope, wall, step);
      [r, loads, on, rope] = [done.r, done.loads, done.on, done.rope];
    }
    expect(on).toBeNull();
    expect(t).toBeLessThan(15);
    expect(reach(newRover(loads[0].x + 5, loads[0].z, Math.PI / 2, wall), loads[0])).toBe('yes');
  });
  it('survives every mixture of keys on the real land', () => {
    const roll = luck(5);
    for (const id of Object.keys(LOADS)) {
      const [x, z] = [(roll() - 0.5) * 600, (roll() - 0.5) * 600];
      let loads = [newLoad(id, x, z, land)];
      let r = newRover(x + 5, z, Math.PI / 2, land);
      let on: Load | null = loads[0];
      let rope = newRope();
      let feet: Feet = { gas: 1, turn: 0, brake: false };
      for (let i = 0; i < 3000; i++) {
        if (i % 20 === 0) feet = { gas: Math.floor(roll() * 3) - 1, turn: Math.floor(roll() * 3) - 1, brake: roll() < 0.15 };
        if (!on && reach(r, loads[0]) !== 'no') on = loads[0];
        const old = loads[0];
        const done = haul(r, feet, loads, on, rope, land, step);
        [r, loads, on, rope] = [{ ...done.r, power: 1 }, done.loads, done.on, done.rope];
        const l = loads[0];
        expect(Number.isFinite(r.x + r.y + r.z + r.speed + l.x + l.y + l.z + l.vx + l.vy + l.vz)).toBe(true);
        expect(l.y).toBeGreaterThanOrEqual(land.at(l.x, l.z) - 0.01);
        expect(apart(l, old)).toBeLessThan(1.5);
        expect(rope.tight).toBeLessThan(12);
      }
    }
  });
});

describe('the way home', () => {
  it('is found from the end of the canyon, and a computer brings the golden nose home', () => {
    const way = findWay(land, { x: END.x + 2, z: END.z - 6 }, { x: 50, z: 15 });
    expect(way).not.toBeNull();
    const trip = tow(land, 'nose', way!, towPilot(way!, land));
    expect(trip.home).toBe(true);
    expect(trip.t).toBeGreaterThan(70);
    expect(trip.t).toBeLessThan(130);
  });
  it('is done by somebody who drives there, hooks it and comes back', () => {
    const [x, z] = inCanyon(0.35);
    let loads = [newLoad('hens', x, z, land)];
    let r = newRover(60, 18, Math.PI / 2, land);
    let on: Load | null = null;
    let rope = newRope();
    const fetch = fetcher(land, { x: 50, z: 15 });
    let t = 0;
    for (; t < 240 && !(on && apart(loads[0], { x: 50, z: 15 }) < 13); t += step) {
      const does = fetch(r, loads, on, rope);
      if (does.hook && !on && reach(r, loads[0]) === 'yes') on = loads[0];
      const done = haul(r, does.feet, loads, on, rope, land, step);
      [r, loads, on, rope] = [{ ...done.r, power: 1 }, done.loads, done.on, done.rope];
    }
    expect(t).toBeLessThan(180);
  });
  it('has words for everything that can be towed', () => {
    for (const id of Object.keys(LOADS)) {
      expect((words.names as Record<string, string>)[id], id).toBeTruthy();
      expect((words.hooked as Record<string, string>)[id], id).toBeTruthy();
    }
    expect(openLand(HERE.x, HERE.z)).toBe(1);
  });
});
