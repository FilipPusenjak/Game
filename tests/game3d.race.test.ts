import { describe, expect, it } from 'vitest';
import { makeLand } from '../src/game3d/rules/land';
import { luck } from '../src/game3d/rules/noise';
import { ahead, along, fetched, HALF, laneAt, LENGTH, newAhead, newRacer, olga, race, RAMP, ROUNDS, SPARKS, touch, withRamp, type Ahead, type Hands, type Racer } from '../src/game3d/rules/race';

const land = withRamp(makeLand());
const DT = 1 / 60;
type Bot = (r: Racer) => Hands;
/** Somebody who sees everything late, aims badly, and knows only "pressed" and "not pressed". */
const late = (seconds: number, seed: number, slides: boolean): Bot => {
  const old: Hands[] = [];
  const l = luck(seed);
  let miss = 0;
  let n = 0;
  return r => {
    if (n++ % 40 === 0) miss = (l() - 0.5) * 0.3;
    const comes = old.reduce((a, h) => a + h.turn, 0) / 60;
    const h = olga({ ...r, way: r.way + miss + comes * 0.9 + (r.drift ? 0 : r.nose - r.way) * 0.6, s: r.s + r.speed * seconds * 0.5 }, slides && Math.sin(r.s * 0.01 + seed) < 0 ? 0 : 1);
    old.push({ gas: 1, turn: Math.abs(h.turn) > 0.4 ? Math.sign(h.turn) : 0, hold: h.hold });
    return old.length > seconds * 60 ? old.shift()! : { gas: 1, turn: 0, hold: false };
  };
};
/** One race, as the game plays it. Whoever is lost or stands still is put back on the lane. */
function drive(bot: Bot, most = 220) {
  let r = newRacer(-7, -2.9, land);
  let a = newAhead(-7, 2.9);
  let [t, mine, hers, still, longest] = [0, 0, 0, 0, 0];
  const gaps: number[] = [];
  let [front, passed, side, first] = [0, 0, -1, 0];
  while (t < most && !(mine && hers)) {
    const was = r;
    r = race(r, bot(r), land, DT);
    t += DT;
    a = ahead(a, r, DT, t);
    const x = touch(r, a);
    ({ r, a } = x);
    if (x.hit && !first) first = t;
    still = Math.hypot(r.x - was.x, r.z - was.z) < 0.5 * DT ? still + DT : 0;
    longest = Math.max(longest, still);
    if (r.lost > 0.6 || r.wrong > 4 || r.stuck > 2.6) r = fetched(r, land);
    if (!mine) {
      gaps.push(Math.abs(r.s - a.s));
      if (a.s - r.s > 4 && a.s - r.s < 45) front++;
      if (Math.abs(r.s - a.s) > 2.5 && Math.sign(r.s - a.s) !== side) { side = -side; passed++; }
    }
    if (!mine && r.s >= LENGTH * ROUNDS) mine = t;
    if (!hers && a.s >= LENGTH * ROUNDS) hers = t;
  }
  return { r, a, mine, hers, won: !!mine && mine < hers, longest, gap: gaps.reduce((x, y) => x + y, 0) / gaps.length, front: front / gaps.length, passed, first };
}

describe('the race on the Mirror', () => {
  it('is a closed round on flat ground, and every place on it is found again', () => {
    const [p, q] = [laneAt(0), laneAt(LENGTH)];
    expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(0.5);
    for (let s = 5; s < LENGTH; s += 23) {
      const at = laneAt(s);
      const on = along(at.x, at.z, s + 4);
      expect(Math.abs(on.s - s)).toBeLessThan(0.6);
      expect(Math.abs(on.off)).toBeLessThan(0.4);
      if (s < RAMP.s - 3 || s > RAMP.s + RAMP.long + 3) expect(Math.abs(land.at(at.x, at.z) - land.at(p.x, p.z))).toBeLessThan(0.5);
    }
  });

  it('Olga wins with long slides, and never leaves the lane', () => {
    const d = drive(r => olga(r));
    expect(d.won).toBe(true);
    expect(d.mine).toBeLessThan(100);
  });

  it('slow hands always get to the end, and whoever never slides wins sometimes, and not always', () => {
    const calm = Array.from({ length: 20 }, (_, i) => drive(late(0.3, i * 31 + 2, false)));
    const brave = Array.from({ length: 20 }, (_, i) => drive(late(0.3, i * 31 + 2, true)));
    const all = [...calm, ...brave];
    expect(all.filter(d => d.mine).length).toBeGreaterThanOrEqual(36);
    const won = calm.filter(d => d.won).length;
    expect(won).toBeGreaterThanOrEqual(3);
    expect(won).toBeLessThanOrEqual(16);
    // Sliding is worth it, also with slow hands.
    expect(brave.filter(d => d.won).length).toBeGreaterThan(won);
    // She is never far away.
    expect(all.reduce((x, d) => x + d.gap, 0) / all.length).toBeLessThan(40);
  }, 300000);

  it('is a duel: one sees her in front, passes her, and is passed', () => {
    const all = [true, false].flatMap(slides => Array.from({ length: 8 }, (_, i) => drive(late(0.3, i * 17 + 3, slides))));
    const mean = (f: (d: typeof all[0]) => number) => all.reduce((x, d) => x + f(d), 0) / all.length;
    expect(mean(d => d.front)).toBeGreaterThan(0.2);
    expect(mean(d => d.passed)).toBeGreaterThan(3);
    // And nobody bumps into her before the first bend without wanting to.
    for (const d of all) if (d.first) expect(d.first).toBeGreaterThan(5);
  }, 300000);

  it('whoever only presses "forward" comes to the end, and comes second', () => {
    const d = drive(() => ({ gas: 1, turn: 0, hold: false }));
    expect(d.mine).toBeGreaterThan(0);
    expect(d.won).toBe(false);
  });

  it('whatever somebody presses, they never stand still for long while they want to drive', () => {
    for (let seed = 1; seed < 12; seed++) {
      const l = luck(seed * 7);
      let h: Hands = { gas: 1, turn: 0, hold: false };
      let n = 0;
      const d = drive(() => {
        if (n++ % 25 === 0) h = { gas: 1, turn: Math.floor(l() * 3) - 1, hold: l() < 0.4 };
        return h;
      }, 90);
      expect(Number.isFinite(d.r.x + d.r.z + d.r.y)).toBe(true);
      expect(d.longest).toBeLessThan(3);
      expect(d.r.s).toBeGreaterThan(-60);
    }
  });

  it('she comes to the end, also if nobody drives against her', () => {
    const d = drive(() => ({ gas: 0, turn: 0, hold: false }));
    expect(d.hers).toBeGreaterThan(60);
    expect(d.hers).toBeLessThan(200);
    expect(d.mine).toBe(0);
  });

  it('a long slide makes blue sparks and a push, a short one makes nothing', () => {
    // In the tightest bend to the left, as anybody would.
    let tight = 0;
    for (let s = 0; s < LENGTH; s += 2) if (laneAt(s).bend > laneAt(tight).bend) tight = s;
    const slide = (seconds: number) => {
      let r = newRacer(tight - 10, 0, land, 21);
      for (let t = 0; t < seconds; t += DT) r = race(r, { gas: 1, turn: r.off > 1 ? 0 : 1, hold: true }, land, DT);
      return race(r, { gas: 1, turn: 0, hold: false }, land, DT);
    };
    const [short, long] = [slide(0.3), slide(SPARKS[1] * 1.5)];
    expect(short.push).toBe(0);
    expect(long.push).toBeGreaterThan(1.2);
    expect(long.level).toBe(2);
  });

  it('pushed, she goes on, wobbles, is a little wrong for a while, and finds her line again', () => {
    const other: Racer = { ...newRacer(0, 0, land), s: 150 };
    const go = (a: Ahead, seconds: number, t0: number) => { let worst = 0; for (let t = 0; t < seconds; t += DT) { a = ahead(a, { ...other, s: a.s }, DT, t0 + t); worst = Math.max(worst, Math.abs(a.side)); } return { a, worst }; };
    const calm = go(newAhead(20, 0), 12, 0).a;
    expect(Math.abs(calm.side)).toBeLessThan(0.2);
    const hit = { ...calm, since: 0, hard: 1, sideV: 4 };
    const wobbles = go(hit, 3, 12);
    expect(wobbles.worst).toBeGreaterThan(0.8);
    expect(wobbles.a.s).toBeGreaterThan(hit.s + 25);
    const later = go(wobbles.a, 30, 15);
    expect(Math.abs(later.a.side)).toBeLessThan(0.4);
  });

  it('the people at the finish and the two towers are safe: nobody drives through them', () => {
    for (const nose of [-0.9, -0.5, -1.4]) {
      let r = newRacer(-20, -4, land, 20);
      r = { ...r, nose: r.nose + nose, way: r.way + nose };
      for (let t = 0; t < 4; t += DT) {
        r = race(r, { gas: 1, turn: -1, hold: false }, land, DT);
        if (Math.abs(r.s) < 30) expect(r.off).toBeGreaterThan(-(HALF + 4.6));
      }
    }
  });
});
