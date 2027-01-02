// The cave that breathes: can everybody get through it, however slow their hands are, and can nobody get stuck?
import { describe, expect, it } from 'vitest';
import { luck } from '../src/game3d/rules/noise';
import { walk, newWalker, noSteps, roomNear, type Steps, type Walker } from '../src/game3d/rules/walk';
import { behind, breathe, calm, climber, COLUMNS, DEEP, makeCave, newBreath, COLD_WAY, PASSAGE, pushStone, ripe, rockStone, ROUND, sail, wayFrom, type Breath, type Cave, type Sail, carried, plumesTo } from '../src/game3d/rules/cave';

const cave = makeCave(373, -151, 10);
const later = makeCave(373, -151, 10, true);
const DT = 1 / 60;
const at = (c: Cave, u: number, v: number, turn = Math.PI / 2, h = c.top(u, v)): Walker => ({ ...newWalker(c.x + u, c.z + v, turn, { ...c, walls: [], roof: undefined }), y: c.y + h });

interface Way { me: Walker; b: Breath; t: number; worst: number }
/** Plays until the end is reached. "late" is how many seconds the hands are late, and "keys" means that they only know on and off. */
function play(from: Walker, done: (me: Walker, b: Breath) => boolean, { late = 0, keys = false, seed = 1, most = 200, sloppy = 0 } = {}): Way {
  const roll = luck(seed);
  let me = from;
  const b = newBreath(5 + roll() * 5);
  const seen: { me: Walker; b: Breath }[] = [];
  const eyes = { ...b };
  const hands = climber(cave, eyes, 1.9, late ? 1.7 : 0.55);
  let t = 0;
  let high = 0;
  let back = 0;
  let worst = 0;
  while (!done(me, b) && t < most) {
    seen.push({ me, b: { ...b } });
    const old = seen[Math.max(0, seen.length - 1 - Math.round(late / DT))];
    Object.assign(eyes, old.b);
    let s = hands(old.me);
    if (keys) {
      const on = (x: number) => (Math.abs(x) > 0.38 ? Math.sign(x) : 0);
      s = { ...s, ahead: on(s.ahead), right: on(s.right) };
      // Now and then a hand is simply wrong.
      if (sloppy && roll() < sloppy * DT) s = noSteps();
    }
    me = walk(me, s, cave, DT, breathe(b, me, cave, DT));
    calm(me, !!(s.ahead || s.right), b, DT);
    t += DT;
    // How long it takes to be as high again as before.
    const h = me.y - cave.y;
    if (h >= high - 0.6) { high = Math.max(high, me.ground ? h : high); back = 0; } else if (b.part !== 'passage' && b.part !== 'hall') worst = Math.max(worst, (back += DT));
  }
  return { me, b, t, worst };
}
const START = () => at(cave, -136, -40);
const inPassage = (me: Walker) => me.x - cave.x > PASSAGE[1][0] && me.y - cave.y > 14;
const FOOT = () => at(cave, 0, -7, 0);

describe('the way in', () => {
  it('the autopilot gets through, and not too fast to look about', () => {
    const r = play(START(), inPassage);
    expect(inPassage(r.me)).toBe(true);
    expect(r.t).toBeGreaterThan(35);
    expect(r.t).toBeLessThan(90);
  });
  it('slow hands get through too', () => {
    const all = Array.from({ length: 30 }, (_, i) => play(START(), inPassage, { late: 0.3, keys: true, seed: i + 1, sloppy: 0.5 }));
    const through = all.filter(r => inPassage(r.me));
    console.log(all.slice(0, 12).map(r => `${(r.me.x - cave.x).toFixed(1)},${(r.me.z - cave.z).toFixed(1)}:${(r.me.y - cave.y).toFixed(1)} ${r.b.falls}`).join(' | '));
    console.log('way in', through.length, 'of', all.length, 'seconds', Math.round(through.reduce((n, r) => n + r.t, 0) / through.length), 'worst', Math.max(...through.map(r => r.t)).toFixed(0), 'longest back', Math.max(...all.map(r => r.worst)).toFixed(0), 'falls', all.reduce((n, r) => n + r.b.falls, 0));
    expect(through.length).toBeGreaterThanOrEqual(27);
  });
  it('without the breath nobody gets up', () => {
    let me = START();
    const hands = climber(cave, { ...newBreath(1), t: 1 });
    for (let i = 0; i < 60 * 30; i++) me = walk(me, hands(me), cave, DT);
    expect(me.y - cave.y).toBeLessThan(8);
  });
});

describe('the chimney', () => {
  it('the autopilot is thrown out', () => {
    const r = play(FOOT(), (_, b) => b.out, { most: 90 });
    console.log('chimney', r.t.toFixed(1), 'speed', r.me.vy.toFixed(1), 'off the middle', Math.hypot(r.me.x - cave.x, r.me.z - cave.z).toFixed(1));
    expect(r.b.out).toBe(true);
    expect(r.t).toBeLessThan(60);
    expect(r.me.vy).toBeGreaterThan(9);
    expect(Math.hypot(r.me.x - cave.x, r.me.z - cave.z)).toBeLessThan(4);
  });
  it('slow hands are thrown out too', () => {
    const all = Array.from({ length: 30 }, (_, i) => play(FOOT(), (_, b) => b.out, { late: 0.3, keys: true, seed: i + 50, sloppy: 0.5, most: 180 }));
    const out = all.filter(r => r.b.out);
    console.log('chimney', out.length, 'of', all.length, 'seconds', Math.round(out.reduce((n, r) => n + r.t, 0) / out.length), 'worst', Math.max(...out.map(r => r.t)).toFixed(0), 'longest back', Math.max(...all.map(r => r.worst)).toFixed(0), 'falls', all.reduce((n, r) => n + r.b.falls, 0));
    expect(out.length).toBeGreaterThanOrEqual(27);
    expect(Math.max(...all.map(r => r.worst))).toBeLessThan(20);
  });
  it('whoever jumps off the highest step is caught', () => {
    let me = at(cave, COLUMNS[4].u, COLUMNS[4].v);
    const b = newBreath(5);
    for (let i = 0; i < 30; i++) me = walk(me, noSteps(), cave, DT, breathe(b, me, cave, DT));
    expect(b.best).toBe(5);
    b.t = 1.5;
    let low = 99;
    for (let i = 0; i < 60 * 12 && !b.out; i++) {
      const to = Math.atan2(cave.x - me.x, cave.z - me.z);
      me = walk(me, { ahead: 1, right: 0, run: false, jump: i < 20, cam: to }, cave, DT, breathe(b, me, cave, DT));
      low = Math.min(low, me.y - cave.y);
    }
    expect(b.out || me.y - cave.y > 20).toBe(true);
    expect(low).toBeGreaterThan(5);
  });
});

describe('nobody gets stuck', () => {
  it('from every place that one can reach, one can get on', () => {
    for (const [c, leap, from, to] of [[cave, 6.4, [-136, -40], [COLUMNS[4].u, COLUMNS[4].v]], [later, 2.2, [PASSAGE[1][0], PASSAGE[1][1]], [0, -6]]] as [Cave, number, number[], number[]][]) {
      const S = 0.5;
      const R = leap > 3 ? 8 : 5;
      const [u0, v0, nu, nv] = [-148, -66, 368, 164];
      const h = Array.from({ length: nu * nv }, (_, k) => c.top(u0 + (k % nu) * S, v0 + Math.floor(k / nu) * S));
      const cell = (u: number, v: number) => Math.round((v - v0) / S) * nu + Math.round((u - u0) / S);
      const spread = (start: number, back: boolean) => {
        const seen = new Set([start]);
        const todo = [start];
        while (todo.length) {
          const k = todo.pop()!;
          const [i, j] = [k % nu, Math.floor(k / nu)];
          for (let a = -R; a <= R; a++) for (let d = -R; d <= R; d++) {
            if (a * a + d * d > R * R || i + a < 0 || j + d < 0 || i + a >= nu || j + d >= nv) continue;
            const q = (j + d) * nu + i + a;
            if (seen.has(q) || h[q] > 90) continue;
            const rise = back ? h[k] - h[q] : h[q] - h[k];
            if (rise > leap || (Math.abs(a) + Math.abs(d) > 1 && rise < 0.4 && rise > -0.4)) continue;
            // Nothing higher than a jump stands between.
            const m = (j + Math.round(d / 2)) * nu + i + Math.round(a / 2);
            if (h[m] > Math.max(h[k], h[q]) + 1.5) continue;
            seen.add(q);
            todo.push(q);
          }
        }
        return seen;
      };
      const ahead = spread(cell(from[0], from[1]), false);
      const home = spread(cell(to[0], to[1]), true);
      const roomy = (k: number) => { const [x, z] = [c.x + u0 + (k % nu) * S, c.z + v0 + Math.floor(k / nu) * S]; const p = roomNear(c, x, z); return p.x === x && p.z === z; };
      const lost = [...ahead].filter(k => !home.has(k) && (h[k] > 3 || roomy(k)));
      console.log('places', ahead.size, 'lost', lost.length, lost.slice(0, 6).map(k => `${u0 + (k % nu) * S},${v0 + Math.floor(k / nu) * S}:${h[k].toFixed(1)}`).join(' '));
      expect(ahead.has(cell(to[0], to[1]))).toBe(true);
      expect(lost.length).toBe(0);
    }
  });
  it('whoever falls down between two rocks can walk out again', () => {
    for (const c of [cave, later]) {
      const wedged: string[] = [];
      for (let u = -144; u < 30; u += 0.7) for (let v = -62; v < 14; v += 0.7) {
        if (c.top(u, v) > 25) continue;
        // One falls down here, and then tries every way: on foot, and if that does not help, with a jump on the breath.
        let me = at(c, u, v, 0, c.top(u, v) + 1.5);
        for (let i = 0; i < 90; i++) me = walk(me, noSteps(), c, DT);
        // That was inside the rock, where nobody can fall.
        if (me.y - c.y < c.top(me.x - c.x, me.z - c.z) - 1) continue;
        const from = me;
        const gets = (cam: number, jump: boolean) => {
          let m = from;
          for (let i = 0; i < (jump ? 200 : 60); i++) m = walk(m, { ahead: 1, right: 0, run: false, jump: jump && i < 30, cam }, c, DT, jump && c === cave ? { lift: 2.6 } : {});
          return Math.hypot(m.x - from.x, m.z - from.z) > 1.3;
        };
        const ways = [0, 1, 2, 3, 4, 5, 6, 7].map(i => i * 0.785);
        if (!ways.some(w => gets(w, false)) && !ways.some(w => gets(w, true))) wedged.push(`${(from.x - c.x).toFixed(1)},${(from.z - c.z).toFixed(1)}:${(from.y - c.y).toFixed(1)}`);
      }
      console.log('wedged', wedged.length, [...new Set(wedged)].slice(0, 30).join(' '));
      expect(wedged).toEqual([]);
    }
  }, 300000);
  it('the autopilot finds the throat from everywhere, also from off the path', () => {
    for (const c of [cave, later]) {
      const hands = wayFrom(c, [0, -8]);
      const lost: string[] = [];
      let n = 0;
      let worst = 0;
      for (let u = c === later ? -70 : -26; u < 27; u += 2) for (let v = -60; v < -6; v += 2) {
        const high = c.top(u, v);
        if (high > 25) continue;
        let me = walk(at(c, u, v), noSteps(), c, DT);
        if (me.y - c.y < c.top(me.x - c.x, me.z - c.z) - 1) continue;
        n++;
        let t = 0;
        for (; t < 90 && Math.hypot(me.x - c.x, me.z - c.z) > 9.5; t += 1 / 30) me = walk(me, hands(me), c, 1 / 30);
        worst = Math.max(worst, t);
        if (t >= 90) lost.push(`${u},${v}>${(me.x - c.x).toFixed(1)},${(me.z - c.z).toFixed(1)}:${(me.y - c.y).toFixed(1)}`);
      }
      console.log('from', n, 'places, worst', worst.toFixed(0), 's, lost', lost.length, lost.slice(0, 20).join('  '));
      expect(lost).toEqual([]);
    }
  }, 300000);
  it('somebody who presses anything never leaves the cave through a wall', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const roll = luck(seed);
      const c = seed % 2 ? cave : later;
      let me = c === later ? at(later, -72, -45) : [START(), at(cave, ROUND.u, ROUND.v), at(cave, 8, -50), FOOT()][(seed >> 1) % 4];
      const b = newBreath(roll() * 11);
      let s: Steps = noSteps();
      for (let i = 0; i < 60 * 60 && !b.out; i++) {
        if (i % 20 === 0) s = { ahead: Math.round(roll() * 2.4 - 1.2), right: Math.round(roll() * 2.4 - 1.2), run: roll() < 0.6, jump: roll() < 0.4, cam: roll() * 6.3 };
        me = walk(me, s, c, DT, c === cave ? breathe(b, me, c, DT) : {});
        const [u, v, h] = [me.x - c.x, me.z - c.z, me.y - c.y];
        if (!b.last) expect(c.top(u, v), `${seed} ${i} ${u.toFixed(1)} ${v.toFixed(1)} ${h.toFixed(1)}`).toBeLessThan(90);
        expect(h).toBeGreaterThan(-4);
        expect(h).toBeLessThan(DEEP + 2);
      }
    }
  });
});

describe('the second visit', () => {
  it('small jumps are enough, also over the rubble', () => {
    // Percival's way: always on to the next place, and a jump when something stands in front.
    const way = COLD_WAY;
    let me = at(later, -78, -42);
    let t = 0;
    for (const [u, v] of way) {
      let stuck = 0;
      while (Math.hypot(me.x - later.x - u, me.z - later.z - v) > 1.3 && t < 200) {
        const was = me;
        const cam = Math.atan2(later.x + u - me.x, later.z + v - me.z);
        const ahead = later.top(me.x - later.x + Math.sin(cam) * 1.3, me.z - later.z + Math.cos(cam) * 1.3);
        const jump = !me.ground || (ahead > me.y - later.y + 0.4 && !me.held);
        me = walk(me, { ahead: 1, right: stuck > 40 ? 0.8 : 0, run: false, jump, cam }, later, DT);
        stuck = Math.hypot(me.x - was.x, me.z - was.z) < 0.01 ? stuck + 1 : Math.max(0, stuck - 0.3);
        t += DT;
      }
    }
    console.log('down in', t.toFixed(0), 's', (me.x - later.x).toFixed(1), (me.z - later.z).toFixed(1), (me.y - later.y).toFixed(1));
    expect(Math.hypot(me.x - later.x, me.z - later.z + 8)).toBeLessThan(2);
    expect(t).toBeLessThan(120);
  });
  /** Seconds until all three stones are gone, or null. */
  const stones = (late: number, mashes = 0, seed = 1) => {
    const roll = luck(seed);
    const c = makeCave(0, 0, 0, true);
    let t = 0;
    for (const s of c.stones) {
      const seen: boolean[] = [];
      const begin = t;
      while (!s.gone) {
        seen.push(ripe(s));
        const old = seen.length - 1 - Math.round(late / DT);
        if (mashes ? roll() < mashes * DT : seen[old] && !seen[old - 1]) pushStone(s);
        rockStone(s, DT);
        t += DT;
        if (t - begin > 60) return null;
      }
      expect(behind(s, c)).toBeTruthy();
    }
    return t;
  };
  it('the stones can be pushed loose in their rhythm, also with slow hands, and by pressing wildly it only takes longer', () => {
    const [quick, slow, wild] = [stones(0), stones(0.3), stones(0, 5, 3)];
    console.log('stones', quick?.toFixed(0), 'slow', slow?.toFixed(0), 'wild', wild?.toFixed(0));
    expect(quick).not.toBeNull();
    expect(slow).not.toBeNull();
    expect(wild).not.toBeNull();
    expect(quick!).toBeGreaterThan(15);
    expect(slow!).toBeLessThan(45);
  });
  it('the umbrella carries one home from every side, whatever one presses', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const roll = luck(seed);
      let s: Sail = { x: 373, y: 90, z: -151, turn: -1.2, vy: 0, speed: 4, bank: 0, t: 0 };
      let keys = [0, 0];
      for (let i = 0; i < 60 * 40; i++) {
        if (i % 40 === 0) keys = [Math.round(roll() * 2 - 1), Math.round(roll() * 2 - 1)];
        s = sail(s, keys[0], keys[1], 24, DT);
        expect(s.y).toBeGreaterThan(24);
      }
    }
  });
});

describe('sailing home', () => {
  const from = { x: 373, z: -151 };
  const home = { x: -34, z: 14, r: 72 };
  const fly = (press: (t: number, s: Sail) => [number, number]) => {
    let s: Sail = { ...from, y: 86, turn: -1.19, vy: 0, speed: 3, bank: 0, t: 0 };
    const all = plumesTo(from, home);
    let low = 0;
    while (s.t < 120) {
      const inside = Math.hypot(home.x - s.x, home.z - s.z) < home.r;
      if (inside && s.y < 0.2) return { s, low };
      const [side, ahead] = press(s.t, s);
      s = carried(sail(s, side, ahead, inside ? -200 : 24, DT), home, 0, all, DT);
      if (!inside && s.y < 30) low += DT;
    }
    return null;
  };
  it('everybody comes down in the town, whatever they press', () => {
    const quiet = fly(() => [0, 0]);
    console.log('without a key', quiet?.s.t.toFixed(0), 's, low for', quiet?.low.toFixed(0));
    expect(quiet).not.toBeNull();
    const long: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const roll = luck(seed);
      let keys: [number, number] = [0, 0];
      let next = 0;
      const end = fly(t => { if (t > next) { next = t + 0.3 + roll() * 2; keys = [Math.round(roll() * 2 - 1), Math.round(roll() * 2 - 1)]; } return keys; });
      expect(end, String(seed)).not.toBeNull();
      long.push(end!.s.t);
    }
    for (const keys of [[1, 0], [-1, 0], [1, 1], [-1, -1], [0, 1], [0, -1]] as [number, number][]) { const end = fly(() => keys); expect(end, keys.join()).not.toBeNull(); long.push(end!.s.t); }
    console.log('home after', Math.min(...long).toFixed(0), 'to', Math.max(...long).toFixed(0), 's');
    expect(Math.max(...long)).toBeLessThan(110);
  });
});
