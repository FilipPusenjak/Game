// The long dark: lamps go out without anybody being lost, slow hands find Uma and the way home, and Percival gets to the window.
import { describe, expect, it } from 'vitest';
import {
  allLit, besideWay, blowAt, dusk, evening, FAR, goesTo, guestsIn, gustsOf, haul, knowsWay, leastOf, needs, netOf, OUT, olga, onWay, out, REACH, sure, strollAt, strollTo, trudge, trudger, whyLit, SLACK, type Evening, type Net, type Trudge,
} from '../src/game3d/rules/dark';
import { HOUSEHOLDS, type Game } from '../src/game3d/rules/game';
import { makeLand } from '../src/game3d/rules/land';
import { luck } from '../src/game3d/rules/noise';
import { blocks, inside } from '../src/game3d/rules/paths';
import { yards } from '../src/game3d/rules/town';
import { townOn } from '../src/game3d/tryouts/town';

const land = makeLand();
const towns: [string, Game][] = [[5, 2], [8, 2], [3, 1], [21, 0], [13, 2]].map(([seed, most]) => [`town ${seed}`, townOn(14, seed, most)]);

/** Plays until it is over. "click" says which house somebody clicks on, or null. Gives back how long it took. */
function plays(net: Net, g: Game, click: (e: Evening, t: number) => number | null): { e: Evening; t: number } {
  let e = evening(net, allLit(g, net));
  let t = 0;
  for (; t < 400 && !e.done; t += 1 / 30) {
    const n = e.fuse > 0 ? null : click(e, t);
    if (n !== null) e = { ...e, lit: out(net, e.lit, n).lit };
    e = dusk(net, e, 1 / 30).e;
  }
  return { e, t };
}
const sleeps = (net: Net, e: Evening, g: Game) => {
  for (const { id } of HOUSEHOLDS) {
    expect(e.lit.home[id], `${id} has a place`).toBeDefined();
    expect(e.lit.on, `${id} has light`).toContain(e.lit.home[id]);
  }
  expect(guestsIn(e.lit, g.homes.haddads)).toContain('haddads');
};

describe('lamps out', () => {
  it.each(towns)('%s: whatever one does, three rounds end with a few lamps and everybody beside one', (_, g) => {
    const net = netOf(g, land);
    const nothing = plays(net, g, () => null);
    expect(nothing.e.done).toBe(true);
    expect(nothing.t).toBeLessThan(150);
    expect(needs(net, nothing.e.lit)).toBeLessThanOrEqual(leastOf(net));
    sleeps(net, nothing.e, g);
    for (let k = 0; k < 6; k++) {
      // Somebody who thinks for three seconds and then clicks on any lamp at all.
      const roll = luck(k * 7 + 1);
      let next = 3;
      const slow = plays(net, g, (e, t) => {
        if (t < next || needs(net, e.lit) <= e.target) return null;
        next = t + 2 + roll() * 2;
        const lit = e.lit.on.filter(n => !whyLit(net, e.lit, n));
        return lit[Math.floor(roll() * lit.length)] ?? null;
      });
      expect(slow.e.done).toBe(true);
      sleeps(net, slow.e, g);
    }
  });
  it('Olga keeps the fuse whole, and hardly anybody has to go outside', () => {
    for (const [, g] of towns) {
      const net = netOf(g, land);
      let next = 1;
      const r = plays(net, g, (e, t) => { if (t < next || needs(net, e.lit) <= e.target) return null; next = t + 1; return olga(net, e.lit); });
      expect(r.e.fuses).toBe(0);
      expect(r.t).toBeLessThan(110);
      sleeps(net, r.e, g);
    }
  });
  it('people take the tunnel if there is one, and a full house takes nobody', () => {
    const g = towns[0][1];
    const net = netOf(g, land);
    let lit = allLit(g, net);
    for (;;) {
      const n = olga(net, lit);
      if (n === null || needs(net, lit) <= leastOf(net)) break;
      const to = goesTo(net, lit, n);
      const o = out(net, lit, n);
      for (const m of o.moves) { expect(o.lit.on).toContain(m.to); expect(m.to).not.toBe(n); if (m.way) expect(m.way.length).toBeGreaterThan(1); }
      if (guestsIn(lit, n).length) expect(to).not.toBeNull();
      lit = o.lit;
      for (const s of g.town.filter(t => t.id === 'home')) expect(guestsIn(lit, s.n).length).toBeLessThanOrEqual(3);
    }
  });
});

/** The gusts as they blow in the game: half as many on the way home. */
const windOf = (seed: number, back: boolean) => (back ? gustsOf(seed + 1, 9, 9) : gustsOf(seed));
/** Walks the whole way out, or back. "late": they see everything so many seconds late, and have only keys that are down or up. */
function walks(seed: number, late: number, back = false, wits = 1): { s: number; t: number; falls: number; far: number } {
  const all = windOf(seed, back);
  const roll = luck(seed + 99);
  let w = trudger(back ? FAR - 2 : 1);
  const seen: { yaw: number; firm: boolean }[] = [];
  let keys: Trudge = { ahead: 0, right: 0, cam: 0, firm: false };
  let cam = onWay(w.s).turn + (back ? Math.PI : 0);
  let t = 0;
  let far = 0;
  const dt = 1 / 30;
  for (; t < 400; t += dt) {
    const b = blowAt(all, t);
    // The camera turns along the way as far as one can see or hear it, as in the game.
    const p = onWay(w.s + (back ? -5 : 5));
    const to = Math.atan2(p.x - w.x, p.z - w.z);
    const d = Math.atan2(Math.sin(to - cam), Math.cos(to - cam));
    cam += d * (1 - Math.exp(-dt * 1.6 * (back ? 1 : sure(w.s))));
    seen.push({ yaw: d, firm: (b.soon > 0 && b.soon < 1) || b.now > 0.1 });
    const s = seen[Math.max(0, seen.length - 1 - Math.round(late / dt))];
    if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) keys = { ahead: 1, right: s.yaw < -0.35 ? 1 : s.yaw > 0.35 ? -1 : 0, cam, firm: s.firm && roll() < wits };
    w = trudge(w, { ...keys, cam }, b, dt, back);
    far = Math.max(far, Math.abs(w.off));
    if (back ? w.s < 2 : w.s > FAR - 3) break;
  }
  return { s: w.s, t, falls: w.falls, far };
}

describe('the rope', () => {
  it('the way is flat, without rocks, and as long as it should be', () => {
    expect(FAR).toBeGreaterThan(95);
    expect(FAR).toBeLessThan(125);
    for (const p of OUT) {
      for (const b of land.boulders) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(b.r + 0.8);
      expect(Math.abs(land.at(p.x + 1, p.z) - land.at(p.x - 1, p.z))).toBeLessThan(1);
    }
    for (let s = 0; s < FAR; s += 3) expect(Math.abs(besideWay(onWay(s).x, onWay(s).z, s).s - s)).toBeLessThan(0.6);
  });
  it('somebody who knows the way gets there and back quickly, and never falls', () => {
    for (let seed = 0; seed < 8; seed++) for (const back of [false, true]) {
      const all = windOf(seed, back);
      let w = trudger(back ? FAR - 2 : 1);
      let t = 0;
      for (; t < 200 && (back ? w.s > 2 : w.s < FAR - 3); t += 1 / 60) {
        const b = blowAt(all, t);
        const s = knowsWay(w, b, back ? 0 : FAR);
        if (back && !s.firm && w.since > REACH) w = haul(w, w.hand === 1 ? -1 : 1);
        w = trudge(w, s, b, 1 / 60, back);
      }
      expect(w.falls).toBe(0);
      expect(t).toBeLessThan(back ? 60 : 95);
      expect(t).toBeGreaterThan(back ? 30 : 40);
    }
  });
  it('slow hands get there and back too, and so does somebody who forgets the key half of the time', () => {
    for (let seed = 0; seed < 24; seed++) for (const back of [false, true]) {
      for (const wits of [1, 0.5, 0]) {
        const r = walks(seed, 0.3, back, wits);
        expect(back ? r.s < 2 : r.s > FAR - 3, `seed ${seed} back ${back} wits ${wits} at ${r.s} after ${r.t}`).toBe(true);
        expect(r.t).toBeLessThan(150);
        expect(r.far).toBeLessThan(SLACK + 1.5);
      }
    }
  });
  it('home goes hand over hand: in time it is quickest, hammering on the keys is no better, and with W alone one gets there too', () => {
    /** "every": seconds between two pulls. "wrong": how often it is the same hand again. */
    const home = (seed: number, every: number, wrong: number, w1 = false) => {
      const all = windOf(seed, true);
      const roll = luck(seed * 5 + 3);
      let w = trudger(FAR - 2);
      let [t, next, hand] = [0, 0, 1 as 1 | -1];
      for (; t < 300 && w.s > 2.2; t += 1 / 30) {
        const b = blowAt(all, t);
        // Slow: they see a gust 0.3 seconds after it can be seen, and sometimes not at all.
        const firm = blowAt(all, t - 0.3).soon > 0.1 && blowAt(all, t - 0.3).lull === 0 && roll() < 0.9;
        if (!w1 && !firm && t > next) { next = t + every * (0.8 + roll() * 0.5); if (roll() > wrong) hand = hand === 1 ? -1 : 1; w = haul(w, hand); }
        w = trudge(w, { ahead: w1 ? 1 : 0, right: 0, cam: 0, firm }, b, 1 / 30, true);
        expect(Math.abs(w.off)).toBeLessThan(2);
      }
      return t;
    };
    for (let seed = 0; seed < 12; seed++) {
      const good = home(seed, 0.5, 0);
      expect(good).toBeLessThan(70);
      expect(home(seed, 0.12, 0)).toBeGreaterThan(good * 0.6);
      expect(home(seed, 0.9, 0.25)).toBeLessThan(150);
      expect(home(seed, 9, 0, true)).toBeLessThan(110);
    }
  });
  it('whoever presses nothing on the way home is not blown back past Uma', () => {
    for (let seed = 0; seed < 6; seed++) {
      const all = windOf(seed, true);
      let w = trudger(FAR - 2.5);
      for (let t = 0; t < 120; t += 1 / 30) { w = trudge(w, { ahead: 0, right: 0, cam: 0, firm: false }, blowAt(all, t), 1 / 30, true); expect(w.s).toBeLessThan(FAR - 2); }
    }
  });
  it('nobody gets lost, whatever they press', () => {
    for (let seed = 0; seed < 6; seed++) {
      const roll = luck(seed);
      let w = trudger(40);
      let k: Trudge = { ahead: 1, right: 0, cam: 0, firm: false };
      for (let t = 0; t < 120; t += 1 / 30) {
        if (roll() < 0.02) k = { ahead: Math.floor(roll() * 3) - 1, right: Math.floor(roll() * 3) - 1, cam: roll() * 6.3, firm: roll() < 0.2 };
        w = trudge(w, k, blowAt(gustsOf(seed), t), 1 / 30);
        expect(Math.abs(w.off)).toBeLessThan(SLACK + 2);
        expect(Number.isFinite(w.x + w.z)).toBe(true);
      }
    }
  });
});

describe('the last walk', () => {
  it.each(towns)('%s: it goes round every wall, and a broom leans somewhere beside it', (_, g) => {
    const home = g.town.find(s => s.n === g.homes.haddads)!;
    const w = strollTo(g.town, { x: -60, z: 33 }, home, [0, 1, 2, 3, 4, 5, 6, 7].map(k => (k * Math.PI) / 4));
    expect(w.over).toBeLessThan(99);
    expect(w.long).toBeGreaterThan(35);
    expect(w.long).toBeLessThan(97);
    const all = [...g.town, ...yards(g.town)].flatMap(s => blocks([s]));
    let bad = 0;
    for (let s = 0; s < w.long; s += 0.5) { const p = strollAt(w, s); if (all.some(b => inside(p, { x0: b.x0 + 1.2, x1: b.x1 - 1.2, z0: b.z0 + 1.2, z1: b.z1 - 1.2 }))) bad++; }
    expect(bad).toBe(0);
    expect(w.broom.s).toBeGreaterThan(w.long * 0.2);
    expect(w.broom.s).toBeLessThan(w.long * 0.85);
    const p = strollAt(w, w.broom.s);
    expect(Math.hypot(w.broom.x - p.x, w.broom.z - p.z)).toBeLessThan(9);
  });
});
