// The blue wishes: small things to do with one's hands. Hands that are slow must be able to do every one of them.
import { describe, expect, it } from 'vitest';
import { chaser, dodge, grasp, lift, newRunner, scares, soar, tires } from '../src/game3d/rules/chase';
import { crackle } from '../src/game3d/rules/crackle';
import { drive, newRover, type Feet, type Rover } from '../src/game3d/rules/drive';
import { BLUE } from '../src/game3d/rules/game';
import { moveHen, newHen, type Yard } from '../src/game3d/rules/hens';
import { fall, newTooth, ram, rammer } from '../src/game3d/rules/icefall';
import { CAVE, iceFoot, LIMIT, makeLand, PLACES } from '../src/game3d/rules/land';
import { luck } from '../src/game3d/rules/noise';
import { TRAIL } from '../src/game3d/rules/rim';
import { haul, newLoad, newRope, type Load } from '../src/game3d/rules/rope';
import { gently, judge, LONG, newSoup, onRoad, PLANKS, pushed, rattle, ROAD, roadAt, slosh, type Ride } from '../src/game3d/rules/soup';
import { newWalker, noSteps, walk, type Floor, type Steps } from '../src/game3d/rules/walk';
import { findWay, follow, towPilot } from '../src/game3d/rules/way';
import { cleanOf, lane, newPanel, rub } from '../src/game3d/rules/wipe';

const land = makeLand();
const step = 1 / 60;
/** Sees everything 0.3 seconds late, and every key is either down or up. */
function slowly<T>(pilot: (r: T) => Feet, late = 0.3): (r: T) => Feet {
  const seen: Feet[] = [];
  return r => {
    seen.push(pilot(r));
    const f = seen.length > late / step ? seen.shift()! : { gas: 0, turn: 0, brake: false };
    return { gas: Math.abs(f.gas) < 0.3 ? 0 : Math.sign(f.gas), turn: Math.abs(f.turn) < 0.4 ? 0 : Math.sign(f.turn), brake: f.brake };
  };
}

describe('the great-aunt', () => {
  it('a tidy hand gets the panel clean, and what is clean stays clean', () => {
    const p = newPanel(2.6, 1.7);
    expect(cleanOf(p)).toBe(0);
    let was = lane(p, 0);
    let clean = 0;
    for (let round = 0; round < 3; round++) for (let t = 0; t <= 1; t += 0.005) {
      const at = lane(p, t);
      expect(rub(p, was, at)).toBeGreaterThanOrEqual(0);
      was = at;
      expect(cleanOf(p)).toBeGreaterThanOrEqual(clean);
      clean = cleanOf(p);
    }
    expect(clean).toBeGreaterThan(0.95);
  });
  it('her voice has more holes the further away one is, and never another length', () => {
    const text = 'Is somebody there? My clock says that it is Tuesday.';
    const holes = (clear: number) => { const s = crackle(text, clear, luck(5)); expect(s.length).toBe(text.length); return [...s].filter((c, i) => c !== text[i]).length; };
    expect(holes(0)).toBeGreaterThan(holes(0.5));
    expect(holes(1)).toBe(0);
  });
});

describe('the soup', () => {
  /** How much of it is left on the hill, with a start that looks a little to the wrong side. */
  function ride(hands: (r: Rover) => Feet, turn: number) {
    const start = roadAt(1);
    let r = newRover(start.x, start.z, start.turn + turn, land);
    let s = newSoup();
    let feet: Feet = { gas: 0, turn: 0, brake: false };
    let moved: Ride = { x: 0, y: 0, z: 0 };
    let at = 0;
    for (let t = 0; t < 200; t += step) {
      const was = r;
      feet = gently(feet, hands(r), step);
      r = drive(r, feet, land, step);
      const p = pushed(moved, was, r, step);
      moved = p.ride;
      const now = onRoad(r.x, r.z).at;
      s = slosh(rattle(s, at, now, r.speed), p.push, step);
      at = now;
      if (Math.hypot(r.x - PLACES.aunt.x + 6, r.z - PLACES.aunt.z - 3) < 13) return { full: s.full, t };
    }
    return { full: -1, t: 200 };
  }
  const turns = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 0.15];
  const average = (l: { full: number }[]) => l.reduce((a, b) => a + b.full, 0) / l.length;
  const smooth = turns.map(t => ride(r => follow(r, ROAD, 10.5), t));
  const slow = turns.map(t => ride(slowly(r => follow(r, ROAD, 12)), t));
  const wild = turns.filter(t => Math.abs(t) < 0.5).map(t => ride(slowly(r => ({ ...follow(r, ROAD, 40), gas: 1, brake: false })), t));
  it('the road is smooth, and nothing stands on it', () => {
    for (let m = 0; m < LONG; m += 2) {
      const q = roadAt(m);
      expect(land.up(q.x, q.z)[1]).toBeGreaterThan(0.9);
      for (const b of land.boulders) expect(Math.hypot(b.x - q.x, b.z - q.z)).toBeGreaterThan(b.r + 2.5);
    }
  });
  it('everybody arrives, and nobody is out for longer than two minutes', () => {
    for (const r of [...smooth, ...slow, ...wild]) { expect(r.full).toBeGreaterThan(0.01); expect(r.t).toBeLessThan(120); }
  });
  it('soft hands bring nearly all of it, slow hands at least half, wild hands a clean pot', () => {
    for (const r of smooth) expect(judge(r.full)).toBe('full');
    for (const r of slow) expect(r.full).toBeGreaterThan(0.45);
    expect(average(slow)).toBeGreaterThan(0.55);
    for (const r of wild) expect(judge(r.full)).toBe('empty');
  });
  it('planks are for whoever goes slowly', () => {
    const over = (v: number) => { let s = newSoup(); for (let m = PLANKS.from; m < PLANKS.to + 5; m += v * step) s = slosh(rattle(s, m, m + v * step, v), { side: 0, ahead: 0, up: 0 }, step); return s.full; };
    expect(over(6)).toBeGreaterThan(0.97);
    expect(over(18)).toBeLessThan(over(6));
  });
});

describe('the ice', () => {
  it('slow hands knock the crown off the tooth, and nobody ends up under it for long', () => {
    for (let k = 0; k < 10; k++) {
      const here = makeLand();
      let t = newTooth(30, -434);
      here.boulders.push({ x: t.x, z: t.z, r: 3.4, turn: 0, kind: 'ice' });
      let r = newRover(30 + (k - 5) * 5, -390 + (k % 3) * 8, Math.PI + (k - 5) * 0.25, here);
      const hands = slowly(rammer(() => t));
      let s = 0;
      let calm = 0;
      for (; s < 90 && !t.pieces.find(q => q.crown)?.rests; s += step) {
        r = drive(r, hands(r), here, step);
        calm -= step;
        if (r.bump > 0.08 && calm < 0 && Math.hypot(r.x - t.x, r.z - t.z) < 8.5 && !t.down) { calm = 0.7; t = ram(t, Math.max(0.1, r.bump), r); }
        t = fall(t, step, here.at, r).tooth;
      }
      expect(s).toBeLessThan(60);
    }
  });
});

describe('the hens', () => {
  it('slow hands catch all five of them, although hens can fly here', () => {
    const dt = 1 / 30;
    for (let k = 0; k < 10; k++) {
      const roll = luck(100 + k);
      const yard: Yard = { x: -42, z: 14, r: 27, at: land.at };
      const floor: Floor = { at: land.at, up: land.up, walls: [] };
      const hens = [0, 1, 2, 3, 4].map(i => { const a = 2.03 + (i - 2) * 0.34; const far = 8.5 + ((i * 2) % 5) * 2.4 + roll() * 2; return newHen(-62 + Math.sin(a) * far, 24 + Math.cos(a) * far, yard, roll); });
      let runs = hens.map((_, i) => newRunner(i));
      let me = newWalker(-62, 24, 2, floor);
      const pilot = chaser(() => hens, land.at, () => floor);
      const seen: Steps[] = [];
      let t = 0;
      let flights = 0;
      for (; t < 150 && hens.some(h => h.what !== 'held'); t += dt) {
        seen.push(pilot(me));
        const g = seen.length > 9 ? seen.shift()! : noSteps();
        const key = (x: number) => (Math.abs(x) < 0.35 ? 0 : Math.sign(x));
        me = walk(me, { ...g, ahead: key(g.ahead), right: key(g.right) }, floor, dt, { lift: lift(hens.filter(h => h.what === 'held').length) });
        const speed = Math.hypot(me.vx, me.vz);
        const was = hens.map(h => h.what);
        hens.forEach((h, i) => {
          runs[i] = dodge(h, runs[i], me, roll);
          moveHen(h, dt, yard, scares(h, runs[i], { x: me.x, z: me.z, speed }), roll);
          if (h.what === 'flies' && was[i] !== 'flies') { flights++; soar(h, runs[i]); }
        });
        runs = runs.map((r, i) => tires(r, was[i], hens[i].what, dt));
        for (const h of hens) if (grasp(h, me) === 'sure') h.what = 'held';
      }
      expect(t).toBeLessThan(110);
      expect(flights).toBeGreaterThan(3);
    }
  });
});

describe('what comes home on the rope', () => {
  // The same places as in the story.
  it('nobody drives into the ice, however fast, except into its cave', () => {
    for (let x = -30; x <= 120; x += 5) for (const turn of [Math.PI, Math.PI - 0.7, Math.PI + 0.7]) {
      let r = { ...newRover(x, iceFoot(x) + 40, turn, land), speed: 24 };
      let t = 0;
      for (; t < 12; t += step) {
        r = drive(r, { gas: 1, turn: 0, brake: false }, land, step);
        if (Math.abs(r.x - CAVE.x) > CAVE.wide && Math.abs(r.x - 44) < 80) expect(r.z).toBeGreaterThan(iceFoot(r.x) - 0.2);
      }
      // And out again, backwards.
      const stood = { ...r };
      for (t = 0; t < 4; t += step) r = drive(r, { gas: -1, turn: 0, brake: false }, land, step);
      expect(Math.hypot(r.x - stood.x, r.z - stood.z)).toBeGreaterThan(3);
    }
  });
  const trips = [['piano', PLACES.present, { x: -74, z: -32 }], ['statue', PLACES.present, { x: -74, z: -32 }], ['ice', { x: 32, z: -412 }, { x: 30, z: -66 }]] as const;
  for (const [id, from, home] of trips) it(`${id}: Biscuit brings it, and slow hands too`, () => {
    for (const slow of [false, true]) {
      const way = findWay(land, from, home)!;
      expect(way).not.toBeNull();
      const a = Math.atan2(way[1][0] - way[0][0], way[1][1] - way[0][1]);
      let loads = [newLoad(id, from.x, from.z, land)];
      let r = newRover(from.x + Math.sin(a) * 6.5, from.z + Math.cos(a) * 6.5, a, land);
      let on: Load | null = loads[0];
      let rope = newRope();
      const pilot = towPilot(way, land);
      const hands = slow ? slowly<Rover>(x => pilot(x, on, rope)) : (x: Rover) => pilot(x, on, rope);
      let t = 0;
      let lost = 0;
      for (; t < 240 && Math.hypot(loads[0].x - home.x, loads[0].z - home.z) > 20; t += step) {
        const done = haul(r, hands(r), loads, on, rope, land, step);
        [r, loads, rope] = [{ ...done.r, power: 1 }, done.loads, done.rope];
        if (on && !done.on) lost++;
        on = done.on ?? loads[0];
      }
      expect(t).toBeLessThan(200);
      expect(lost).toBeLessThan(4);
    }
  });
});

describe('the places', () => {
  it('the lamps lead from the town up to the bench, and one can run up there', () => {
    const floor: Floor = { at: land.at, up: land.up, walls: land.boulders.filter(b => Math.hypot(b.x - 60, b.z - 60) < 130).map(b => ({ x: b.x, z: b.z, r: b.r, high: b.r })) };
    let me = newWalker(10, 40, 0.8, floor);
    let t = 0;
    for (const [x, z] of [...TRAIL, [PLACES.bench.x, PLACES.bench.z]]) for (; t < 60 && Math.hypot(me.x - x, me.z - z) > 3; t += 1 / 30) {
      me = walk(me, { ...noSteps(), ahead: 1, run: true, cam: Math.atan2(x - me.x, z - me.z) }, floor, 1 / 30);
    }
    expect(t).toBeLessThan(35);
  });
  it('every wish of the plan has its day', () => {
    expect(BLUE.map(b => b.id).sort()).toEqual(expect.arrayContaining(['aunt', 'hens', 'ice', 'rim', 'soup', 'thrown']));
    for (const b of BLUE) expect(b.day).toBeGreaterThan(0);
    for (const p of [PLACES.aunt, PLACES.present, PLACES.ice, PLACES.bench]) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(LIMIT);
  });
});
