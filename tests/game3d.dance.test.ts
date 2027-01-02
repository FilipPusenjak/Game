// The dance at the feast: whoever can do it flies over the roofs, slow hands do too, and nobody has to wait for ever.
import { describe, expect, it } from 'vitest';
import { BAR, dance, dancer, LAST, newDance, toLamp, type Dance, type Push, type Told } from '../src/game3d/rules/dance';
import { luck } from '../src/game3d/rules/noise';

const STEP = 1 / 60;
const R = 4;
const still = { ahead: 0, right: 0, cam: 0 };
function play(hands: (d: Dance, t: number) => Push, seed = 1, look: (d: Dance, q: Told) => void = () => {}) {
  const d = newDance(seed, R);
  let t = 0;
  let leaps = 0;
  while (d.last !== 'over' && t < 300) {
    const q = dance(d, hands(d, t), R, STEP);
    t += STEP;
    if (q.leapt) leaps++;
    look(d, q);
  }
  return { t, d, leaps, lit: d.lamps.filter(l => l.lit !== null).length };
}
/** Sees what has happened `late` seconds afterwards, and has only on and off. */
function slow(seed: number, late: number) {
  const roll = luck(seed * 7 + 3);
  let seen = -1;
  let due = Infinity;
  let turn = 0;
  let way = still;
  return (d: Dance, t: number): Push => {
    const on = d.leap ? -2 : Math.floor(d.t / BAR + 1e-6);
    if (on >= 0 && on !== seen) { seen = on; due = t + late * (0.7 + 0.6 * roll()); }
    if (t > turn) { turn = t + 0.5 + roll() * 0.4; way = toLamp(d); }
    const press = t >= due;
    if (press) due = Infinity;
    return { ...way, press };
  };
}

describe('the dance at the feast', () => {
  it('one comes down on the beat, however one pressed', () => {
    for (const hands of [dancer(), slow(3, 0.3), slow(4, 0.5)]) play(hands, 2, (d, q) => {
      if (q.landed) expect(Math.abs(d.down / BAR - Math.round(d.down / BAR))).toBeLessThan(0.001);
    });
  });

  it('the autopilot gets everybody to dance, and higher every time', () => {
    const tops: number[] = [];
    const { d, lit, t } = play(dancer(), 1, d => { if (d.leap && d.leap.top !== tops.at(-1)) tops.push(d.leap.top); });
    expect(d.joy).toBeGreaterThan(0.97);
    expect(d.best).toBeGreaterThan(18);
    expect(lit).toBeGreaterThan(7);
    expect(t).toBeLessThan(60);
    expect(tops.every((h, i) => !i || h > tops[i - 1] - 0.5)).toBe(true);
  });

  it('whoever reacts 0.3 seconds late and has only on and off dances nearly as well', () => {
    const all = Array.from({ length: 40 }, (_, i) => play(slow(i, 0.3), i + 1));
    expect(all.filter(q => q.d.joy > 0.9 && q.lit > 4).length).toBeGreaterThanOrEqual(38);
    expect(Math.max(...all.map(q => q.t))).toBeLessThan(70);
  });

  it('nobody has to do anything: it ends by itself, and the last leap comes all the same', () => {
    const { t, d } = play(() => ({ ...still, press: false }));
    expect(t).toBeLessThan((LAST + 5) * BAR);
    expect(d.best).toBeGreaterThan(18);
  });

  it('hammering on every key breaks nothing', () => {
    const roll = luck(8);
    for (let seed = 1; seed < 12; seed++) {
      const { t, d } = play(() => ({ ahead: roll() * 2 - 1, right: roll() * 2 - 1, cam: roll() * 7, press: roll() < 0.3 }), seed, d => {
        expect(Number.isFinite(d.x + d.z + d.high)).toBe(true);
        expect(d.high).toBeGreaterThanOrEqual(0);
        if (!d.leap) expect(Math.hypot(d.x, d.z)).toBeLessThan(R + 1.2);
      });
      expect(t).toBeLessThan(85);
      expect(d.last).toBe('over');
    }
  });
});
