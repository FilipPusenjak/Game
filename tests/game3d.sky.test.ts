// The little night and the devil's broom, played by computer players: Noor or Uma at the wheel, and slow hands that only know on and off.
import { describe, expect, it } from 'vitest';
import * as D from '../src/game3d/rules/devil';
import { drive, newRover, type Feet } from '../src/game3d/rules/drive';
import { makeLand } from '../src/game3d/rules/land';
import * as S from '../src/game3d/rules/shadow';
import { middle, type Stands } from '../src/game3d/rules/town';
import { townOn } from '../src/game3d/tryouts/town';

const land = makeLand();
const step = 1 / 60;
const seeds = Array.from({ length: 10 }, (_, i) => i + 1);

/** Hands that come 0.3 seconds late and press a key or leave it. */
function slowly() {
  const late: Feet[] = [];
  return (f: Feet): Feet => {
    late.push(f);
    const q = late.length > 18 ? late.shift()! : late[0];
    return { gas: q.gas > 0.5 ? 1 : 0, turn: Math.abs(q.turn) > 0.4 ? Math.sign(q.turn) : 0, brake: q.brake };
  };
}

function night(seed: number, hands: (f: Feet) => Feet) {
  const c = S.curveOf(seed, land);
  const stones = S.stonesOn(land, c, seed);
  const taken = stones.map(() => false);
  let d = S.newDark();
  const a = c.at(24);
  let r = newRover(a.x, a.z, a.turn, land);
  let t = 0;
  while (d.s < c.long && t < 200) {
    t += step;
    d = S.moveDark(d, c, r, step);
    const f = S.shadowPilot(land, c, d, r, stones, i => taken[i]);
    r = { ...drive(r, hands(d.s < -20 ? { gas: 0, turn: 0, brake: true } : f), land, step, 0, t), power: 1 };
    if (S.isLost(d)) {
      const q = S.shortCut(c, d);
      r = { ...newRover(q.x, q.z, q.turn, land), speed: 12 };
      d = { ...d, out: 0, still: 0, me: d.s + 12 };
    }
    stones.forEach((q, i) => { if (!taken[i] && Math.hypot(q.x - r.x, q.z - r.z) < S.TAKES && S.shines(q, d, S.inNight(c, d, q.x, q.z)) > S.AWAKE) taken[i] = true; });
  }
  const sum = (of: S.Stone[]) => of.reduce((n, q) => n + q.worth, 0);
  return { t, over: d.s >= c.long, stars: S.shadowStars(sum(stones.filter((_, i) => taken[i])), sum(stones)) };
}

function dance(seed: number, hands: (f: Feet) => Feet, town: Stands[] = townOn(7, seed).town) {
  const yard = D.yardOf(town, land, seed);
  const pilot = D.devilPilot(yard, land);
  const at = D.startAt(yard, land);
  let h = D.newHunt(yard);
  let r = newRover(at.x, at.z, at.turn, land);
  let t = 0;
  let gone = false;
  while (!gone && t < 300) {
    t += step;
    const f = hands(pilot(r, h, step));
    if (h.devil.does !== 'lifts') r = { ...D.keepOut(drive(r, f, land, step, 0, t), yard.blocks, step), power: 1 };
    const o = D.moveDevil(h, r, yard, land, step);
    h = o.h;
    for (const e of o.events) {
      if (e.what === 'down') r = newRover(h.to.x, h.to.z, h.to.turn, land);
      if (e.what === 'gone') gone = true;
    }
  }
  return { t, over: gone && D.allClean(h), stars: D.devilStars(h) };
}

describe('the little night', () => {
  it('runs every time along another curve, long enough and not too long', () => {
    const ends = seeds.map(seed => {
      const c = S.curveOf(seed, land);
      const stones = S.stonesOn(land, c, seed);
      expect(stones.length).toBeGreaterThan(40);
      expect(c.long / S.NIGHT.speed).toBeGreaterThan(55);
      expect(c.long / S.NIGHT.speed).toBeLessThan(95);
      const e = c.at(c.long * 0.6);
      return `${Math.round(e.x / 5)},${Math.round(e.z / 5)}`;
    });
    expect(new Set(ends).size).toBeGreaterThan(5);
  });
  it('can be driven by Noor and by slow hands', () => {
    const noor = seeds.map(s => night(s, f => f));
    const slow = seeds.map(s => night(s, slowly()));
    expect([...noor, ...slow].every(x => x.over)).toBe(true);
    expect(noor.filter(x => x.stars >= 2).length).toBeGreaterThanOrEqual(9);
    expect(slow.filter(x => x.stars >= 2).length).toBeGreaterThanOrEqual(9);
  }, 30000);
  it('ends with a long chain of stones, whatever the land looks like', () => {
    for (const seed of seeds) {
      const c = S.curveOf(seed, land);
      const last = S.stonesOn(land, c, seed).filter(q => q.s > c.long - S.LAST);
      expect(last.length).toBeGreaterThanOrEqual(14);
      expect(last.some(q => q.worth > 1)).toBe(true);
    }
  });
  it('puts its lamps where nobody lives', () => {
    for (const seed of seeds.slice(0, 4)) for (const s of townOn(7, seed).town) {
      const m = middle(s);
      for (const p of S.lampPlaces(99)) expect(Math.hypot(p.x - m.x, p.z - m.z)).toBeGreaterThan(5);
    }
    expect(S.lampPlaces(0)).toHaveLength(0);
    expect(S.lampsOf(0)).toBeGreaterThan(0);
  });
});

describe('the devil\'s broom', () => {
  it('finds enough solar fields in every town, and hangs the washing away from them', () => {
    for (const seed of seeds) {
      const y = D.yardOf(townOn(7, seed).town, land, seed);
      expect(y.fields.length).toBeGreaterThanOrEqual(5);
      expect(y.lines.length).toBeGreaterThanOrEqual(1);
      for (const l of y.lines) for (const f of y.fields) expect(Math.hypot(l.x - f.x, l.z - f.z)).toBeGreaterThan(D.SMELLS);
    }
  });
  it('can be led by Uma and by slow hands', () => {
    const uma = seeds.map(s => dance(s, f => f));
    const slow = seeds.map(s => dance(s, slowly()));
    expect(uma.filter(x => x.over).length).toBeGreaterThanOrEqual(9);
    expect(slow.filter(x => x.over).length).toBeGreaterThanOrEqual(9);
    expect(uma.filter(x => x.stars >= 2).length).toBeGreaterThanOrEqual(8);
  }, 30000);
  it('works in towns that nobody has planned', () => {
    const late = townOn(14, 3).town;
    const field = late.find(s => s.id === 'solarField')!;
    const towns = [[], late.slice(0, 1), late.filter(s => s.id !== 'solarField'), late, [-3, -1, 1, 3].map((i, n) => ({ ...field, n, i, j: 0 }))];
    for (const town of towns) {
      const o = dance(3, f => f, town);
      expect(o.over).toBe(true);
      expect(o.t).toBeLessThan(150);
    }
  }, 30000);
  it('comes to whoever drives away at the beginning', () => {
    const y = D.yardOf(townOn(7, 2).town, land, 2);
    const r = newRover(y.home.x - 300, y.home.z, 0, land);
    let h = D.newHunt(y);
    let t = 0;
    for (; t < 60 && h.devil.does === 'dances'; t += step) h = D.moveDevil(h, r, y, land, step).h;
    expect(t).toBeLessThan(35);
  });
  it('goes away without running over the rover once more', () => {
    const y = D.yardOf(townOn(7, 2).town, land, 2);
    for (const [x, z] of [[1, 0], [0, 1], [-0.7, 0.7], [0.5, -0.9]]) {
      let h = D.newHunt(y);
      h = { ...h, devil: { ...h.devil, x: x * 80, z: z * 80, does: 'leaves' } };
      const r = newRover(x * 160, z * 160, 0, land);
      let near = 999;
      for (let t = 0; t < 11; t += step) { h = D.moveDevil(h, r, y, land, step).h; near = Math.min(near, Math.hypot(h.devil.x - r.x, h.devil.z - r.z)); }
      expect(near).toBeGreaterThan(60);
      expect(Math.hypot(h.devil.x, h.devil.z)).toBeGreaterThan(75);
    }
  });
  it('puts the rover down on the side where the keys point', () => {
    const y = D.yardOf([], land, 2);
    const h = { ...D.newHunt(y), to: { x: 0, z: 0, turn: 0 } };
    const up: D.Hunt = { ...h, devil: { ...h.devil, does: 'lifts' } };
    const d = up.devil;
    expect(D.steerDown(up, y, land, 0, 0).to).toEqual(h.to);
    const to = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, z]) => { const q = D.steerDown(up, y, land, x, z).to; return q === h.to ? 1 : ((q.x - d.x) * x + (q.z - d.z) * z) / 24; });
    expect(Math.min(...to)).toBeGreaterThanOrEqual(1);
  });
  it('loses interest when nobody is near, and comes back', () => {
    const y = D.yardOf(townOn(7, 2).town, land, 2);
    let h = D.newHunt(y);
    const near = newRover(y.home.x + 20, y.home.z, 0, land);
    const away = newRover(y.home.x + 400, y.home.z, 0, land);
    const seen: string[] = [];
    const go = (r: typeof near, s: number) => { for (let t = 0; t < s; t += step) { const o = D.moveDevil(h, r, y, land, step); h = o.h; seen.push(...o.events.map(e => e.what)); } };
    go(near, 1);
    go(away, 12);
    expect(seen).toContain('finds');
    expect(h.devil.does).toBe('bored');
  });
  it('never runs back on the trail, not even before a hole in it', () => {
    // A trail from a real game: a loop, then a jump of thirty metres. The devil once ran round this loop for ever.
    const trail = [[71, 103], [71, 100], [71, 97], [69, 95], [66, 94], [63, 94], [60, 95], [57, 96], [54, 98], [52, 100], [51, 103], [52, 106], [53, 109], [56, 111], [58, 113], [62, 113], [65, 114], [68, 113], [71, 113], [74, 111],
      [101, 98], [103, 96], [103, 93], [102, 90], [100, 87], [98, 86], [95, 85], [92, 83], [89, 82], [86, 81], [83, 79], [81, 77], [79, 75], [77, 72], [76, 69], [75, 67], [74, 63], [73, 60]].map(([x, z]) => ({ x, z }));
    const y = { ...D.yardOf(townOn(7, 2).town, land, 2), fields: [{ x: 9999, z: 9999, n: 1 }], lines: [] };
    const r = newRover(73, 60, 0, land);
    let h: D.Hunt = { ...D.newHunt(y), trail };
    h = { ...h, devil: { ...h.devil, x: 71, z: 103, does: 'follows' } };
    let came = false;
    for (let t = 0; t < 25 && !came; t += step) {
      h = D.moveDevil(h, r, y, land, step).h;
      came = h.devil.does === 'lifts';
    }
    expect(came).toBe(true);
  });
  it('smells a rover that jumps through the air', () => {
    const y = D.yardOf(townOn(7, 2).town, land, 2);
    const from = newRover(y.home.x + 30, y.home.z, 0, land);
    let h = D.moveDevil(D.newHunt(y), from, y, land, step).h;
    h = D.moveDevil(h, { ...from, x: from.x + 15, ground: false }, y, land, step).h;
    h = D.moveDevil(h, { ...from, x: from.x + 30 }, y, land, step).h;
    const holes = h.trail.slice(1).map((p, i) => Math.hypot(p.x - h.trail[i].x, p.z - h.trail[i].z));
    expect(h.trail.length).toBeGreaterThan(8);
    expect(Math.max(...holes)).toBeLessThan(4);
  });
  it('lifts a rover that comes too near, and puts it down unhurt on open ground', () => {
    const y = D.yardOf(townOn(7, 3).town, land, 3);
    let h = D.newHunt(y);
    let down = false;
    for (let t = 0; t < 30 && !down; t += step) {
      const o = D.moveDevil(h, newRover(h.devil.x + 4, h.devil.z, 0, land), y, land, step);
      h = o.h;
      down = o.events.some(e => e.what === 'down');
    }
    expect(down).toBe(true);
    expect(D.isOpen(land, y, h.to, 2)).toBe(true);
  });
});
