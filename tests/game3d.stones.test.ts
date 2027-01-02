// The night of the stones and the morning after the long dark, without their pictures: three holes that anybody can reach
// and close, and doors that anybody can dig out.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { deepest, Drift, helps, hill, lands, ploughs, rhythmOf, shovels, SWING } from '../src/game3d/rules/digging';
import { makeLand } from '../src/game3d/rules/land';
import { airOf, canReach, easier, grip, holds, holdsOn, holes, inFountain, rampWall, ROUGH, runner, type Hold, type Kind, type Look } from '../src/game3d/rules/leaks';
import { luck } from '../src/game3d/rules/noise';
import { middle, yards, type Stands } from '../src/game3d/rules/town';
import { newWalker, noSteps, walk, type Floor, type Wall } from '../src/game3d/rules/walk';
import { makeBuilding } from '../src/game3d/scene/houses';
import { townWalls } from '../src/game3d/scene/solid';
import { driftAt } from '../src/game3d/scene/townView';
import { townOn } from '../src/game3d/tryouts/town';
import { chapter, PLAYERS } from './game3d.town.players';

const land = makeLand();

// ---------- three holes ----------

/** Walks through this town by itself, and says which holes it has reached, and after how many seconds. */
function night(town: Stands[]) {
  const walls: Wall[] = townWalls(town.filter(s => s.id !== 'solarField'), land, new THREE.Vector3(0.5, 0.6, 0.4));
  const block = (x: number, z: number, half: number, high: number) => walls.push({ x, z, r: half * 1.5, high, top: (a, b) => (Math.max(Math.abs(a - x), Math.abs(b - z)) < half ? high : -50) });
  for (const s of town) if (s.id === 'solarField') block(middle(s).x, middle(s).z, 5.5, 1.6);
  const look: Look = {
    shape: s => walls.find(w => w.x === middle(s).x && w.z === middle(s).z)!.top!, ground: land.at, yards: yards(town),
    door: n => {
      const s = town.find(q => q.n === n)!;
      const d = s.id === 'solarField' ? { x: 0, z: 6 } : (makeBuilding(s.id, 0, s.red) as unknown as { facts: { door: { x: number; z: number } } }).facts.door;
      return { x: middle(s).x + d.x, z: middle(s).z + d.z };
    },
  };
  const all = holes(town, look);
  let w = newWalker(-58, 12, 1.8, { ...land, walls });
  return all.map(l => {
    if (l.ramp) walls.push(rampWall(l.ramp, land.at));
    const floor: Floor = { ...land, walls };
    const go = runner(l, middle(town.find(s => s.n === l.n)!), floor);
    for (let t = 0; t < 70; t += 1 / 60) {
      w = walk(w, go(w), floor, 1 / 60, airOf([l], w));
      if (l.kind === 'top' ? inFountain(l, w) : canReach(l, w)) return { l, t };
    }
    return { l, t: Infinity };
  });
}
describe('the night of the stones', () => {
  const towns: [string, Stands[]][] = [5, 1, 2].map(seed => [`uma ${seed}`, townOn(6, seed).town]);
  for (const name of Object.keys(PLAYERS)) chapter(name, 12, g => { if (g.day === 6) towns.push([name, g.town]); });

  it('finds three holes in every town, in three houses, and somebody who walks alone gets to all of them', () => {
    for (const [name, town] of towns) {
      const got = night(town);
      expect(got.length, name).toBe(3);
      expect(new Set(got.map(q => q.l.n)).size, name).toBe(3);
      for (const q of got) expect(q.t, `${name}, ${q.l.kind}`).toBeLessThan(45);
    }
  }, 300000);

  const tries = (kind: Kind, hand: () => (h: Hold) => number, before = 0) => {
    let ok = 0;
    for (let seed = 1; seed <= 120; seed++) {
      let h = grip();
      const way = hand();
      while (!h.off && h.done < 1) h = holds(h, way(h), easier(ROUGH[kind], before), seed, 1 / 60);
      if (!h.off) ok++;
    }
    return ok / 120;
  };
  it('lets slow hands close every hole, and does not let a key that is only held down do it', () => {
    for (const kind of ['wall', 'roof', 'top'] as const) {
      expect(tries(kind, () => holdsOn(0.3)), kind).toBeGreaterThanOrEqual(0.95);
      expect(tries(kind, () => holdsOn(0.4), 1), `${kind}, the second time`).toBeGreaterThanOrEqual(0.95);
      expect(tries(kind, () => () => 1), kind).toBe(0);
    }
  });
});

// ---------- a door under the sand ----------

type Way = 'digs' | 'digs slowly' | 'runs' | 'jumps' | 'waits';
/** Somebody digs out one door in their own way. Says how many seconds it took. */
function digOut(k: number, way: Way, help = 0): number {
  const s: Stands = { n: 1, id: 'home', i: k % 5, j: (k * 3) % 7 };
  const a = ((k % 4) * Math.PI) / 2;
  const door = { x: Math.sin(a) * 6.6, z: Math.cos(a) * 6.6 };
  const d = new Drift(1, { x: 0, z: 0 }, door, (x, z) => driftAt(x, z, s) + hill(x, z, door), (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 5.7 ? 0.24 : 0));
  const at = (x: number, z: number) => Math.max(0, d.at(x, z));
  const floor: Floor = { at, up: () => [0, 1, 0], walls: [{ x: 0, z: 0, r: 4.7, get high() { return 5 - at(0, 0); } }] };
  const roll = luck(k + 3);
  let me = newWalker(door.x * 1.7, door.z * 1.7, 0, floor);
  let [since, rhythm, next, leg, rest] = [9, 0, 0, 0, 1];
  const to = (p: { x: number; z: number }, run: boolean, jump = false) => {
    const q = Math.hypot(p.x - me.x, p.z - me.z) || 1;
    return { ahead: (p.z - me.z) / q, right: -(p.x - me.x) / q, run, jump, cam: 0 };
  };
  const dt = 1 / 30;
  for (let t = 0; t < 150; t += dt) {
    if (d.done >= 1) return t;
    since += dt;
    const spot = deepest(d);
    if (way === 'runs' || way === 'jumps') {
      const goal = leg % 2 ? { x: door.x * 1.7, z: door.z * 1.7 } : { x: door.x * 0.85, z: door.z * 0.85 };
      if (Math.hypot(goal.x - me.x, goal.z - me.z) < 1.4) leg++;
      me = walk(me, to(goal, true, way === 'jumps' && t % 1 < 0.5), floor, dt);
    } else if (way === 'waits' || Math.hypot(spot.x - me.x, spot.z - me.z) < 1.9) {
      me = walk(me, noSteps(0), floor, dt);
      if (way !== 'waits' && (next -= dt) < 0 && since > SWING) {
        me.turn = Math.atan2(spot.x - me.x, spot.z - me.z);
        rhythm = rhythmOf(rhythm, since);
        since = 0;
        next = way === 'digs' ? 0.5 : 0.7 + roll() * 0.9;
        shovels(d, me, rhythm);
      }
    } else me = walk(me, to(spot, false), floor, dt);
    if (me.ground) ploughs(d, me, Math.hypot(me.vx, me.vz), dt);
    if (me.hit > 2.2) lands(d, me, me.hit);
    if (help && (rest -= dt * help) < 0) { rest = 1.35; helps(d, roll()); }
    d.waits(dt);
    d.settle(dt);
  }
  return Infinity;
}
describe('digging out the doors', () => {
  const times = (way: Way, help = 0) => Array.from({ length: 12 }, (_, k) => digOut(k, way, help)).sort((x, y) => x - y);
  it('opens every door, whichever way one digs, and even if one only stands there', () => {
    for (const way of ['digs', 'digs slowly', 'runs', 'jumps', 'waits'] as const) expect(times(way)[11], way).toBeLessThan(way === 'waits' ? 75 : 70);
  });
  it('is real work, and goes quicker when others help', () => {
    expect(times('digs')[0]).toBeGreaterThan(5);
    expect(times('digs')[6]).toBeLessThan(16);
    expect(times('digs slowly')[6]).toBeLessThan(32);
    expect(times('digs slowly', 6)[6]).toBeLessThan(times('digs slowly')[6] * 0.8);
  });
  it('never digs holes into the ground', () => {
    const d = new Drift(1, { x: 0, z: 0 }, { x: 0, z: 6.6 }, () => 1, () => 0);
    for (let i = 0; i < 60; i++) { d.dig(0, 6, 2, 1); d.settle(1 / 30); }
    expect(d.at(0, 6)).toBeGreaterThan(-0.2);
    expect(d.done).toBe(1);
  });
});
