// The new Mars chapter: the fall, the first night, the water, its words, and its saved game.
import { Pace } from '../src/epic/pace';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import crew from '../src/epic/data/crew.json';
import words from '../src/epic/data/words.json';
import { ahead, check, further } from '../src/epic/keep';
import * as D from '../src/epic/rules/dark';
import * as P from '../src/epic/rules/power';
import { above, descend, DOWN, newDescent, steerDown, type Descent } from '../src/epic/rules/descent';
import { act, helper, LATE, newErrand, over, REST, type Errand, type Event, type Moves, type Place } from '../src/epic/rules/errand';
import { burn, FIRE, newFire, steerFire, STILL, way, type Fire } from '../src/epic/rules/fire';
import { newFoot, steps, walk } from '../src/epic/rules/foot';
import { outOf, type Land } from '../src/epic/rules/land';
import { COLD, decks, GREEN, newNight, newStart, night, startUp, steady } from '../src/epic/rules/night';
import { camp, CORE, PAD, PARK, WRECKS } from '../src/epic/rules/place';
import { newRover } from '../src/epic/rules/rover';
import { haul, hookOf, newLoad, newRope, ROPE } from '../src/epic/rules/tow';
import { carved, EDGE, freeOf, ICE, iceAt } from '../src/epic/rules/deep';
import { bore, DRILL, driller, layers, newDrill, type Drill } from '../src/epic/rules/drill';
import { Around } from '../src/epic/rules/field';
import { deep, startOf, castOf, daysOf, PARTS, placeOf, type Cast, type Event as Wet, type Part, type Water } from '../src/epic/rules/water';
import * as W from '../src/epic/rules/water';

const dt = 1 / 60;
const all = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? all(`${dir}/${f.name}`) : f.name.endsWith('.ts') ? [`${dir}/${f.name}`] : []));
const hill = (x: number, z: number) => Math.sin(x / 130) * 5 + Math.cos(z / 170) * 6;
/** Soft hills without stones, with the ship and the wrecks on them. */
const place = (ship = PAD): Place => { const c = camp(ship); return { land: { at: hill, stones: () => [], solids: [...c.solids, ...WRECKS] }, camp: c }; };
/** Plays until "until" is true. */
function play(e: Errand, p: Place, hand: (e: Errand, t: number) => Moves, until: (e: Errand) => boolean, most = 900) {
  const list: [number, Event][] = [];
  let t = 0;
  while (t < most && !until(e)) { const [n, ev] = act(e, hand(e, t), p, dt); e = n; t += dt; for (const x of ev) list.push([t, x]); }
  return { e, t, list, count: (x: Event) => list.filter(l => l[1] === x).length };
}

describe('The fall', () => {
  const fly = (seed: number, hand: (f: Fire) => typeof STILL) => { let f = newFire(seed); while (f.t < FIRE.long && f.hull > 0) f = burn(f, hand(f), dt); return f; };
  it('a good pilot comes through the fire, and nobody at the stick does not', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      expect(fly(seed, f => steerFire(f)).hull).toBeGreaterThan(0.7);
      expect(fly(seed, () => STILL).hull).toBe(0);
    }
  });
  it('inside the way it never gets too hot', () => {
    let f = { ...newFire(1), pieces: [] as Fire['pieces'] };
    while (f.t < FIRE.long) { const [u, v] = way(f.t + dt); f = { ...burn({ ...f, u, v, du: 0, dv: 0 }, STILL, dt) }; expect(f.heat).toBeLessThan(0.6); }
    expect(f.hull).toBe(1);
  });
  const flat = () => 0;
  const down = (hand: (s: Descent) => typeof STILL, high = flat as (x: number, z: number) => number) => { let s = newDescent(PAD); while (!s.done && s.t < 300) s = descend(s, hand(s), high, dt); return s; };
  it('the computer lands softly in the middle, also with slower hands', () => {
    for (const slow of [0, 80, 160]) { const s = down(q => steerDown(q, PAD, flat, slow)); expect(s.done).toBe('soft'); expect(Math.hypot(s.x - PAD.x, s.z - PAD.z)).toBeLessThan(60); }
  });
  it('whoever never burns, or lands in the canyon, loses the ship', () => {
    const s = down(() => STILL);
    expect([s.done, s.why]).toEqual(['crash', 'fast']);
    expect(down(q => steerDown(q, PAD, () => -900), () => -900).why).toBe('canyon');
  });
  it('the ship stands itself up when it gets too low', () => {
    let s = newDescent(PAD);
    while (!s.flips && !s.done) s = descend(s, STILL, flat, dt);
    expect(above(s, flat)).toBeGreaterThan(DOWN.must - 10);
  });
});

describe('The first night', () => {
  it('the computer brings the reactor home from several landing places, alone or with Yuna Park', () => {
    for (const ship of [PAD, { x: 60, z: -690 }, { x: 430, z: -260 }]) for (const park of [false, true]) {
      const p = place(ship);
      const r = play(newErrand(p), p, (e, t) => helper(e, p, t, park), e => e.n.start.on);
      expect(r.e.n.start.on).toBe(true);
      expect(r.e.n.dead).toEqual([]);
      expect(r.count('slipped')).toBe(0);
      expect(r.t).toBeLessThan(COLD.warm - 60);
      expect(r.e.n.park).toBe(park ? 'aboard' : 'waits');
    }
  });
  it('whoever starts the reactor first can still fetch Yuna Park while there is air', () => {
    const p = place();
    const r = play(newErrand(p), p, (e, t) => helper(e, p, t, false), over);
    expect(r.e.n.park).toBe('aboard');
    expect(r.t).toBeLessThan(COLD.air);
  });
  it('without a reactor one after the other dies, everybody once, and then it is over', () => {
    const p = place();
    const r = play(newErrand(p), p, () => REST, e => e.n.dead.length >= 11, 1200);
    expect(r.e.n.dead).toEqual(crew.cold);
    expect(r.count('dead')).toBe(11);
    expect(r.count('lost')).toBe(1);
    expect(r.count('parkGone')).toBe(1);
    const first = r.list.find(l => l[1] === 'dead')![0];
    expect(first).toBeGreaterThan(COLD.warm);
  });
  it('a broken hull and a hard landing make the night shorter, and decks go dark from below', () => {
    expect(newNight(0.5).warm).toBeLessThan(newNight(1).warm);
    expect(newNight(1, true).warm).toBeLessThan(newNight(1).warm);
    let n = newNight();
    let was = decks(n);
    expect(was).toBe(5);
    while (n.warm > 0) { n = night(n, 0.5); expect(decks(n)).toBeLessThanOrEqual(was); was = decks(n); }
    expect(was).toBe(0);
  });
  it('nothing can be skipped: no rope without bands, and no reactor far from its ring', () => {
    const p = place();
    const e = newErrand(p);
    const beside = { ...e, foot: newFoot(CORE.x + 2.2, CORE.z, 0, p.land), carry: 'rope' as const };
    const [n] = act(beside, { ...REST, press: true }, p, dt);
    expect(n.rope.on).toBe(false);
    const [m] = act({ ...e, foot: newFoot(p.camp.plug.x, p.camp.plug.z, 0, p.land) }, { ...REST, press: true }, p, dt);
    expect(m.carry).toBeUndefined();
  });
  it('the rules never change what they were given', () => {
    const p = place();
    const freeze = <T,>(x: T): T => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of Object.values(x)) freeze(v); } return x; };
    let e = newErrand(p);
    for (let t = 0; t < 60; t += dt) { freeze(e); [e] = act(e, helper(e, p, t, true), p, dt); }
    expect(e.mode).toBe('car');
  });
  it('whoever is stuck gets back to a safe place, and it costs time', () => {
    const p = place();
    let { e } = play(newErrand(p), p, (x, t) => helper(x, p, t, true), x => Math.hypot(x.car.x - PAD.x, x.car.z - PAD.z) > 400);
    const was = e.n.t;
    let ev: Event[];
    [e, ev] = act(e, { ...REST, rescue: true }, p, dt);
    expect(ev).toContain('rescued');
    expect(e.n.t - was).toBeGreaterThan(LATE - 1);
    expect(Math.abs(e.car.speed)).toBeLessThan(0.5);
  });
  it('the needle of the reactor: a steady hand starts it, full power shuts it down', () => {
    let s = newStart();
    for (let t = 0; t < 40 && !s.on; t += dt) s = startUp(s, steady(s), dt);
    expect(s.on).toBe(true);
    expect(s.trips).toBe(0);
    s = newStart();
    for (let t = 0; t < 12 && !s.trips; t += dt) s = startUp(s, 1, dt);
    expect(s.trips).toBe(1);
    expect(s.on).toBe(false);
    expect(GREEN.trip).toBeGreaterThan(GREEN.to);
  });
  it('one finds the way round whatever stands in it, and never walks through it', () => {
    const p = place();
    const l: Land = p.land;
    for (const [from, to] of [[{ x: PAD.x - 20, z: PAD.z - 12 }, { x: PAD.x + 22, z: PAD.z + 14 }], [{ x: PARK.x + 30, z: PARK.z - 24 }, PARK]]) {
      let f = newFoot(from.x, from.z, 0, l);
      let t = 0;
      while (t < 60 && Math.hypot(f.x - to.x, f.z - to.z) > 2) { f = walk(f, steps(f, to, l), l, dt); t += dt; for (const s of l.solids) expect(outOf(s, f.x, f.z)[2]).toBeGreaterThan(-0.05); }
      expect(t).toBeLessThan(40);
    }
  });
  // The owner found the towing "weirdly hard": the reactor swung round, threw the rover about and ran into it.
  const flat: Land = { at: () => 0, stones: () => [], solids: [] };
  const tow = (keys: (t: number) => [number, number, boolean], secs: number) => {
    let s = { r: newRover(0, 0, 0, flat), c: newLoad(0, -11, 0, flat), p: { ...newRope(), on: true } };
    const all: typeof s[] = [];
    for (let t = 0; t < secs; t += dt) { const [ahead, side, burn] = keys(t); s = haul(s.r, { ahead, side, burn }, s.c, s.p, flat, dt); all.push(s); }
    return all;
  };
  const gap = (s: { r: { x: number; z: number }; c: { x: number; z: number } }) => Math.hypot(s.r.x - s.c.x, s.r.z - s.c.z);
  it('the reactor follows like a trailer: after a bend the rover goes where its wheels point', () => {
    const all = tow(t => [1, t > 12 && t < 13 ? -1 : 0, false], 20);
    const [then, end] = [all[Math.round(13 / dt)], all[all.length - 1]];
    expect(then.r.turn).toBeGreaterThan(0.5);
    expect(Math.abs(end.r.turn - then.r.turn)).toBeLessThan(0.2);
    // and the reactor is right behind it again
    const back = Math.atan2(hookOf(end.r).x - end.c.x, hookOf(end.r).z - end.c.z);
    expect(Math.abs(back - end.r.turn)).toBeLessThan(0.1);
  });
  it('the reactor does not run into a rover that brakes or lets go of the gas', () => {
    for (const burn of [true, false]) { const all = tow(t => (t < 12 ? [1, 0, false] : [0, 0, burn]), 24); expect(Math.min(...all.map(gap))).toBeGreaterThan(4.5); expect(all[all.length - 1].p.on).toBe(true); }
  });
  it('full gas and hard bends do not pull the rope off', () => {
    const all = tow(t => [1, Math.floor(t / 1.5) % 2 ? 1 : -1, t % 6 > 5.4], 40);
    expect(all.every(s => s.p.on)).toBe(true);
  });
  it('somebody with slow hands and keys that are only up or down gets the reactor home', () => {
    const p = place();
    let e = play(newErrand(p), p, (x, t) => helper(x, p, t, false), x => x.rope.on).e;
    // nose to the reactor, as one arrives there
    const turn = Math.atan2(CORE.x - p.camp.ring.x, CORE.z - p.camp.ring.z);
    e = { ...e, mode: 'car', car: newRover(CORE.x - Math.sin(turn) * 6.4, CORE.z - Math.cos(turn) * 6.4, turn, p.land) };
    const seen: [number, number][] = [];
    const r = play(e, p, x => {
      const { ring } = p.camp;
      const [dx, dz] = [ring.x - x.car.x, ring.z - x.car.z];
      const off = Math.atan2(dx, dz) - x.car.turn;
      seen.push([Math.atan2(Math.sin(off), Math.cos(off)), Math.hypot(dx, dz)]);
      const [o, d] = seen[Math.max(0, seen.length - 31)];
      if (Math.hypot(x.core.x - ring.x, x.core.z - ring.z) < 7) return { ...REST, drive: { ahead: 0, side: 0, burn: true } };
      const top = d < 32 ? 4 : d < 75 ? 10 : 99;
      return { ...REST, drive: { ahead: x.car.speed < top ? 1 : 0, side: Math.abs(o) > 0.25 ? -Math.sign(o) : 0, burn: x.car.speed > top + 4 } };
    }, x => x.there, 260);
    expect(r.e.there).toBe(true);
    expect(r.t).toBeLessThan(200);
    expect(r.count('slipped')).toBe(0);
  });
  // The owner drove into it and knocked it out of the wreck.
  it('nobody drives the reactor away: in its bands it stands like a rock, and loose it hardly moves', () => {
    const p = place();
    for (const bands of [[0, 0, 0], [1, 1, 1]]) {
      const e0 = newErrand(p);
      // from where nothing of the wreck stands in between
      const from = [0, 1, 2, 3, 4, 5, 6, 7].map(i => (i * Math.PI) / 4).find(a => { for (let q = 4; q < 32; q++) if (p.land.solids.some(s => outOf(s, CORE.x - Math.sin(a) * q, CORE.z - Math.cos(a) * q)[2] < 2.6)) return false; return true; })!;
      let e: Errand = { ...e0, mode: 'car', car: newRover(CORE.x - Math.sin(from) * 30, CORE.z - Math.cos(from) * 30, from, p.land), n: { ...e0.n, bands } };
      let close = 99;
      for (let t = 0; t < 12; t += dt) { [e] = act(e, { ...REST, drive: { ahead: 1, side: 0, burn: false } }, p, dt); close = Math.min(close, Math.hypot(e.car.x - e.core.x, e.car.z - e.core.z)); }
      expect(close).toBeLessThan(6); expect(close).toBeGreaterThan(2);
      expect(Math.hypot(e.core.x - CORE.x, e.core.z - CORE.z), `${bands}`).toBeLessThan(bands[0] ? 2.5 : 0.01);
    }
  });
  it('the rope is shorter than the way to somebody who stands too far off', () => { expect(ROPE.long).toBeLessThan(ROPE.reach); });
});

describe('The water', () => {
  // A plain canyon, in which the wall, the gully and the river bed of the game are cut.
  const base = (x: number, z: number) => EDGE.h - Math.min(1, Math.max(0, (EDGE.z - z) / 2300)) * 2056 + Math.sin(x / 130) * 5;
  const at = (x: number, z: number) => carved.height(x, z, base(x, z), 0.25);
  const around = new Around((x, z) => at(x, z), freeOf);
  const p = placeOf({ at, stones: (x, z, k) => around.near(x, z, k), solids: [] });
  const cast = castOf([]);
  type Hand = (w: Water, t: number) => W.Moves;
  const goes = (w: Water, hand: Hand, until: (w: Water) => boolean, most = 900) => {
    const list: [number, Wet][] = []; let [t, part, near] = [0, w.part as Part, 999];
    while (t < most && !until(w)) {
      const [n, ev] = W.act(w, hand(w, t), p, dt); w = n; t += dt; for (const x of ev) list.push([t, x]);
      if (w.part === 'race' && w.slide.on) near = Math.min(near, w.car.x - w.slide.at);
      if (ev.includes('wreck') || ev.includes('buried')) break;
      if (w.part !== part) { part = w.part; if (part !== 'done') w = W.mark(w); }
    }
    return { w, t, near, list, count: (x: Wet) => list.filter(l => l[1] === x).length };
  };
  const good: Hand = (w, t) => W.helper(w, p, t);
  const only = (more: Partial<W.Moves>): W.Moves => ({ ...W.REST, ...more });
  /** Somebody who sees everything a good third of a second late, and has keys that are only up or down. */
  const slow = (late = 24): Hand => {
    const seen: Water[] = []; let [key, next] = [W.REST, 0];
    const k = (x: number, least = 0.33) => (Math.abs(x) > least ? Math.sign(x) : 0);
    return (w, t) => {
      seen.push(w);
      const o = seen[Math.max(0, seen.length - late)]; const m = W.helper(o.part === w.part ? o : w, p, t);
      if (t >= next) {
        next = t + 0.16;
        let side = k(m.drive.side);
        if (o.part === 'gully') { const b = seen[Math.max(0, seen.length - late - 12)]; const rate = Math.atan2(Math.sin(o.car.turn - b.car.turn), Math.cos(o.car.turn - b.car.turn)) / 0.2; const q = -m.drive.side / 2.4 - rate * 0.45; side = Math.abs(q) > 0.11 ? -Math.sign(q) : 0; }
        key = { ...m, drive: { ahead: k(m.drive.ahead), side, burn: m.drive.burn }, ropes: { down: k(m.ropes.down), side: k(m.ropes.side), kick: false } };
      }
      return { ...key, press: m.press, use: m.use, go: m.go };
    };
  };
  it('the computer comes down, finds the ice, fills both tanks, and is up again with everybody', () => {
    const g = goes(startOf(p, cast, 'rope'), good, w => w.part === 'done', 1100);
    expect(g.w.part).toBe('done');
    expect(g.w.dead).toEqual([]);
    expect(g.w.pump.litres).toBeGreaterThanOrEqual(800);
    expect(g.near).toBeGreaterThan(15);
    expect(g.t).toBeLessThan(900);
  });
  it('the computer gets out of the canyon, however the rocks fall', () => {
    for (let n = 0; n < 12; n++) { const g = goes({ ...startOf(p, cast, 'race', 800), left: 30, n: n * 37 }, good, w => w.part !== 'race', 200); expect(g.w.part, `${n}`).toBe('up'); expect(g.near).toBeGreaterThan(8); }
  });
  it('somebody with slow hands does it too', () => {
    const g = goes(startOf(p, cast, 'rope'), slow(), w => w.part === 'done', 1200);
    expect([g.w.part, g.w.dead]).toEqual(['done', []]);
    expect(g.w.pump.litres).toBeGreaterThan(400);
    // The race alone, with reactions between a quarter and half a second. Most of them get away at the first try.
    const away = [16, 20, 22, 24, 26, 28].filter(late => goes({ ...startOf(p, cast, 'race', 800), left: 30 }, slow(late), w => w.part !== 'race', 200).w.part === 'up').length;
    expect(away).toBeGreaterThanOrEqual(4);
  });
  // The owner saw the rover fly at the first ledge.
  it('on the way down the wheels stay on the rock, over every ledge, unless one kicks', () => {
    for (const hand of [good, () => only({ ropes: { down: 1, side: 0, kick: false } })] as Hand[]) {
      let [most, over] = [0, 0];
      goes(startOf(p, cast, 'rope'), (w, t) => { const h = w.hang; if (h.on) most = 0; else most += dt; over = Math.max(over, most); return { ...hand(w, t), ...(hand === good ? { ropes: { ...hand(w, t).ropes, kick: false } } : {}) }; }, w => w.part !== 'rope', 200);
      expect(over).toBeLessThan(0.9);
    }
  });
  it('every rock of the race breaks out far up on the wall, and comes down for seconds before it is here', () => {
    let w: Water = { ...startOf(p, cast, 'race', 800), left: 30 }; let [many, old] = [0, 0];
    for (let t = 0; t < 90 && w.part === 'race'; t += dt) {
      [w] = W.act(w, good(w, t), p, dt);
      for (const q of w.rolling) { if (q.t <= dt * 1.5 && w.n !== old) { many++; old = w.n; expect(q.z - w.car.z).toBeGreaterThan(100); } }
    }
    expect(many).toBeGreaterThan(4);
  });
  it('whoever lets the rope run without a brake breaks the rover', () => {
    const g = goes(startOf(p, cast, 'rope'), () => only({ ropes: { down: 1, side: 0, kick: true } }), w => w.part !== 'rope', 200);
    expect(g.w.hull < 60 || g.count('wreck') > 0).toBe(true);
  });
  const drills = (hand: (d: Drill, t: number) => number, most = 300) => { const l = layers(5.2, ICE.x, ICE.z); let d = newDrill(); let t = 0; while (!d.done && t < most) { [d] = bore(d, hand(d, t), l, dt); t += dt; } return { d, t }; };
  it('the drill: whoever only pushes gets stuck, whoever lifts it in time does not', () => {
    const [calm, wild] = [drills(driller), drills(() => 1)];
    expect(calm.d.done).toBe(true); expect(calm.d.jams).toBe(0);
    expect(wild.d.jams).toBeGreaterThan(1); expect(wild.t).toBeGreaterThan(calm.t * 1.3);
    expect(DRILL.most).toBeGreaterThan(iceAt(ICE.x, ICE.z));
  });
  it('whoever stays at the pump when the sun is on the wall is buried', () => {
    const w = { ...startOf(p, cast, 'pump'), left: 5 };
    const g = goes(w, () => W.REST, x => x.part === 'done', 90);
    expect(g.count('buried')).toBe(1);
    expect(g.t).toBeGreaterThan(20);
  });
  it('whoever drives off without the guide leaves them behind, and nobody gets them back', () => {
    const w = { ...startOf(p, cast, 'pump', 400), left: 1 }; w.guide = { ...w.guide, x: w.guide.x - 25 };
    let sat = false;
    const g = goes(w, (x, t) => { if (x.mode === 'car') { sat = true; return good({ ...x, with: 'rides' }, t); } return good({ ...x, left: 0 }, t); }, x => x.dead.length > 0, 60);
    expect(sat).toBe(true);
    expect(g.w.dead).toEqual([cast.guide]);
    expect(W.mark(g.w).dead).toEqual([cast.guide]);
  });
  it('whoever hammers on E gets in, and does not fall out again', () => {
    const w = { ...startOf(p, cast, 'pump', 400) };
    const g = goes(w, () => only({ press: true }), () => false, 1.2);
    expect(g.w.mode).toBe('car'); expect(g.count('in')).toBe(1); expect(g.count('out')).toBe(0);
  });
  it('with two full tanks the bolts at the edge do not hold for ever. With one they do, and so they do after a rest', () => {
    const up = (litres: number) => goes(startOf(p, cast, 'up', litres), () => only({ ropes: { down: -1, side: 0, kick: false } }), x => x.part === 'done' || x.dead.length > 0, 200);
    const [two, one] = [up(800), up(400)];
    expect(two.w.dead).toEqual([cast.rig]); expect(two.w.pump.litres).toBeLessThan(800);
    expect(one.w.dead).toEqual([]);
    const rests = goes(startOf(p, cast, 'up', 800), good, x => x.part === 'done', 300);
    expect([rests.w.part, rests.w.dead, rests.w.pump.litres]).toEqual(['done', [], 800]);
  });
  it('one can begin again with every part, and nobody comes back to life', () => {
    for (const part of PARTS.slice(0, -1)) {
      const w = startOf(p, cast, part, 400);
      expect(w.part).toBe(part); expect(w.hull).toBe(100);
      const g = goes(w, good, x => x.part !== part, 320);
      expect(g.w.part, part).toBe(PARTS[PARTS.indexOf(part) + 1]);
    }
  });
  it('everybody has a job, whoever is still alive', () => {
    const list = ['bielak', 'tuilagi', 'lindqvist', 'raman', 'weir'];
    for (let n = 0; n <= list.length; n++) { const dead = list.slice(0, n); const c: Cast = castOf(dead); for (const who of [c.guide, c.rig, c.eyes]) if (who) expect(dead).not.toContain(who); expect(c.rig).not.toBe(c.guide); expect(c.rig).toBeTruthy(); }
    expect(castOf(crew.resolute.map(x => x.id)).guide).toBeUndefined();
    expect(daysOf(800, 12)).toBe(83);
  });
  it('the rules of the water never change what they were given', () => {
    for (const part of PARTS.slice(0, -1)) { const w = startOf(p, cast, part, 400); const was = JSON.stringify(w); W.act(w, W.helper(w, p, 1), p, dt); expect(JSON.stringify(w), part).toBe(was); }
    expect(deep(startOf(p, cast, 'floor'))).toBeGreaterThan(1900);
  });
});

describe('The dark', () => {
  const ship = { x: PAD.x, z: PAD.z };
  const at = D.spotsOf(ship);
  const p: D.Place = { land: { at: hill, stones: () => [], solids: [...camp(ship).solids, ...D.solidsOf(at)] }, at };
  const fresh = (n = 3, dead: string[] = []) => D.newDark(p, D.castOf(dead), n, crew.cold.filter(x => !dead.includes(x)));
  type Hand = (e: D.Dark, t: number) => D.Moves;
  const goes = (e: D.Dark, hand: Hand, until: (e: D.Dark) => boolean, most = 900) => {
    const list: [number, D.Event][] = []; let t = 0;
    while (t < most && !until(e)) { const m = hand(e, t); const [n, ev] = D.act(e, m, p, dt); e = D.held(n, m); t += dt; for (const x of ev) list.push([t, x]); if (ev.some(x => x === 'stalled' || x === 'frozen' || x === 'dark')) break; }
    return { e, t, list, count: (x: D.Event) => list.filter(l => l[1] === x).length };
  };
  const good: Hand = (e, t) => D.helper(e, p, t);
  const only = (more: Partial<D.Moves>): D.Moves => ({ ...D.REST, ...more });
  /** Somebody who sees everything almost half a second late, has keys that are only up or down, and needs a moment for every switch. */
  const slow = (late = 26, stays = false): Hand => {
    const seen: D.Dark[] = []; let cool = 0;
    const s = (x: number) => (Math.abs(x) < 0.25 ? 0 : Math.sign(x));
    return (e, t) => {
      seen.push(e);
      const o = seen[Math.max(0, seen.length - late)]; const box = e.part === 'box' || e.part === 'black';
      let m = D.helper(box || o.part !== e.part ? e : { ...o, was: e.was }, p, t);
      if (m.press || m.pick) { if (t < cool) m = { ...m, press: false, pick: 0 }; else cool = t + 0.7; }
      if (stays && e.part === 'field' && e.t < 97 && m.press && D.offer(e, p)?.what === 'call') m = D.REST;
      return { ...m, drive: { ahead: s(m.drive.ahead), side: s(m.drive.side), burn: m.drive.burn } };
    };
  };
  const part = (k: D.Part, more: Partial<P.Power> = {}) => D.startOf(p, { ...fresh(), power: { ...P.newPower(8, false), ...more } }, k);
  it('the computer brings everybody through it, whoever is still alive at the beginning', () => {
    for (const [n, dead] of [[1, []], [2, []], [5, ['tuilagi', 'strand', 'arrieta', 'weir', 'lindqvist']], [6, crew.cold.slice(0, 10)], [7, crew.cold]] as [number, string[]][]) {
      const r = goes(fresh(n, dead), good, e => e.part === 'sun');
      expect(r.e.part, `${n}`).toBe('sun'); expect(r.e.dead, `${n}`).toEqual([]); expect(r.e.power.gone).toEqual([]); expect(r.e.power.heard).toBe(true);
    }
  });
  it('somebody with slow hands does it too, also with somebody hurt', () => {
    const r = goes(fresh(4), slow(), e => e.part === 'sun');
    expect(r.e.part).toBe('sun'); expect(r.e.dead).toEqual([]);
    const h = goes(fresh(6), slow(28, true), e => e.part === 'sun');
    expect(h.count('torn')).toBe(1); expect(h.count('hurtIn')).toBe(1); expect(h.e.part).toBe('sun'); expect(h.e.dead).toEqual([]); expect(h.e.power.hurt).toBe(true);
  });
  it('whoever drives off alone leaves the others behind, and they are dead', () => {
    const e = fresh(); const r = goes({ ...e, mode: 'car', seat: 9 }, () => only({ drive: { ahead: 1, side: 0, burn: false } }), x => x.part === 'race', 60);
    expect(r.count('left')).toBe(2); expect(r.e.dead.sort()).toEqual([e.cast.hurt, e.cast.mate].sort());
  });
  it('dust stops the motors of whoever does not drive on', () => {
    let e = goes(fresh(), good, x => x.part === 'race').e;
    e = goes(e, good, x => D.inside(x, x.car, at) > 0.9).e;
    expect(goes(e, () => only({ drive: { ahead: 0, side: 0, burn: true } }), () => false, 240).count('stalled')).toBe(1);
  });
  it('the switch box: what the card says about the coming days is what comes', () => {
    const r = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 60; i++) {
      let q = P.newPower(Math.floor(r(i) * 11), r(i + 500) < 0.5);
      for (const [k, id] of (['water', 'garden', 'radio', 'beds', 'lamps', 'sick'] as P.Id[]).entries()) if (r(i * 7 + k) < 0.4) q = P.flip(q, id);
      for (const day of [P.DAYS.sweep, P.DAYS.lost, P.DAYS.night]) {
        const says = P.ahead(q, day); const list = P.until(q, day); const end = list[list.length - 1];
        expect(says.store).toBe(end.store); expect(says.fuse === undefined).toBe(!end.dark.length); expect(end.gone).toEqual(expect.arrayContaining(says.gone));
        expect(says.fuse === undefined ? end.day === day : end.day === says.fuse + 1).toBe(true);
        for (const x of list) { expect(x.store).toBeGreaterThanOrEqual(0); expect(x.store).toBeLessThanOrEqual(x.room); }
        q = { ...end, dark: [] };
      }
    }
  });
  it('the switch box is a real choice: not everything can stay on, and with few batteries something is lost', () => {
    const all = P.newPower(10, true);
    expect(P.ahead(all, P.DAYS.sweep).fuse).toBeDefined();
    const ends = (n: number, hurt: boolean) => { let q = P.newPower(n, hurt); for (const day of [P.DAYS.sweep, P.DAYS.lost, P.DAYS.night]) { q = { ...q, on: P.best(q) }; expect(P.ahead(q, day).fuse, `${n} ${day}`).toBeUndefined(); q = P.until(q, day).pop()!; if (day === P.DAYS.sweep) q = { ...q, fins: [1, 1, 1, 1] }; } return q; };
    expect(ends(8, false).gone).toEqual([]); expect(ends(8, true).gone).toEqual([]);
    expect(ends(0, true).gone).toContain('garden');
    // Whoever lies in the sick bay dies without power, and air cannot be switched off.
    expect(P.until(P.flip(P.newPower(8, true), 'sick'), P.DAYS.sweep)[0].hurt).toBe(false);
    expect(P.flip(all, 'air').on.air).toBe(true);
  });
  it('on the line: a hand on the ground saves one from a flash, and running charges the suit', () => {
    const e = { ...part('line'), flash: 1.5 };
    expect(goes(e, () => only({ push: true }), () => false, 3).count('spark')).toBe(0);
    expect(goes(e, () => D.REST, () => false, 3).count('spark')).toBe(1);
    const run = goes({ ...part('line'), flash: 99 }, x => only({ go: { ...steps(x.foot, at.core, p.land, true) } }), () => false, 12).e.charge;
    const walks = goes({ ...part('line'), flash: 99 }, x => only({ go: { ...steps(x.foot, at.core, p.land, false) } }), () => false, 12).e.charge;
    expect(run).toBeGreaterThan(walks * 1.8);
    expect(goes(part('line'), () => D.REST, () => false, 300).count('frozen')).toBe(1);
  });
  it('the rope holds: nobody gets further than it is long, and whoever lies there is always within it', () => {
    const s = at.line[at.torn];
    for (let n = 0; n < 40; n++) { const q = D.whereLost(n, at); expect(Math.hypot(q.x - s.x, q.z - s.z)).toBeLessThan(D.ROPE.long - 2); }
    const r = goes(part('lost'), () => only({ go: { x: D.WIND.x, z: D.WIND.z, run: true, jump: false } }), () => false, 25);
    expect(Math.hypot(r.e.foot.x - s.x, r.e.foot.z - s.z)).toBeLessThan(D.ROPE.long + 1);
    const waits = goes(part('lost', { on: { ...P.newPower(8, false).on } }), () => D.REST, e => e.dead.length > 0, 230);
    expect(waits.e.dead).toEqual([waits.e.cast.lost]);
  });
  it('the black start: whoever pushes without a rest trips it, and whoever does nothing loses one after the other', () => {
    expect(goes(part('black'), () => only({ push: true }), () => false, 30).count('trip')).toBeGreaterThan(0);
    const r = goes(part('black'), () => D.REST, () => false, 400);
    expect(r.count('dark')).toBe(1); expect(r.e.dead).toEqual(r.e.cold); expect(new Set(r.e.dead).size).toBe(r.e.dead.length);
    const s = P.newStart(P.newPower(8, false), false);
    expect(P.restart(s, false, 'air', dt)[1].map(x => x.what)).toEqual(['refused']);
  });
  it('one can begin again with every part, and the rules never change what they were given', () => {
    for (const k of D.PARTS.slice(0, -2)) { if (k === 'days') continue; const e = part(k); const was = JSON.stringify(e); D.act(e, D.helper(e, p, 1), p, dt); expect(JSON.stringify(e), k).toBe(was); expect(e.dead, k).toEqual([]); }
  });
  it('everybody has one job at most, whoever is still alive', () => {
    for (let i = 0; i < 12; i++) { const dead = crew.cold.slice(0, i); const c = Object.values(D.castOf(dead)).filter(Boolean); expect(new Set(c).size).toBe(c.length); for (const x of c) expect(dead).not.toContain(x); }
  });
});

describe('Words and saved games', () => {
  const code = all('src/epic').map(f => readFileSync(f, 'utf8')).join('\n');
  const { lines, text, names } = words as { lines: Record<string, { who: string; text: string }[]>; text: Record<string, string>; names: Record<string, string> };
  it('everybody who speaks has a name, and nobody speaks longer than two lines', () => {
    // In the water a line can belong to a job. Whoever is alive and does it says it.
    for (const c of [...Object.values(castOf([])), ...crew.resolute.map(p => p.id)]) expect(names[c], c).toBeTruthy();
    for (const [k, list] of Object.entries(lines)) { expect(list.length, k).toBeGreaterThan(0); for (const l of list) { expect(names[l.who] ?? ['guide', 'rig', 'eyes', 'mate', 'hurt', 'lost', 'watt', 'doc'].includes(l.who), `${k}: ${l.who}`).toBeTruthy(); expect(l.text.length, `${k}: ${l.text}`).toBeLessThan(135); } }
  });
  it('whatever the code says has words', () => {
    for (const m of code.matchAll(/radio\.say\('(\w+)'/g)) expect(lines[m[1]], m[1]).toBeTruthy();
    const wet = readFileSync('src/epic/missions/water.ts', 'utf8');
    for (const m of wet.matchAll(/(?:radio\.say|\bonce)\('(\w+)'/g)) if (!text[m[1]]) expect(lines[m[1]], m[1]).toBeTruthy();
    const dim = readFileSync('src/epic/missions/dark.ts', 'utf8');
    for (const m of dim.matchAll(/(?:\bsay|\bonce|\bput|\btext)\('(\w+)'/g)) expect(lines[m[1]] ?? text[m[1]], m[1]).toBeTruthy();
    for (const k of ['box', 'boxTwo', 'boxThree', 'light', 'lightAlone', 'count', 'countAll', 'ships', 'surprise', 'earth', 'unheard', 'tears', 'tearsAlone', 'calls', 'calledAlone', 'swallowed', 'swallowedAlone', 'sickDies', 'hurtDies', 'airOn', 'airOnFew', 'firstDies', 'moreDies', 'leaveLost', 'lostAir']) expect(lines[k], k).toBeTruthy();
    for (const k of ['Air', 'Sick', 'Water', 'Garden', 'Radio', 'Beds', 'Lamps']) { expect(text[`sw${k}`], k).toBeTruthy(); expect(text[`no${k}`], k).toBeTruthy(); if (k !== 'Air' && k !== 'Radio') expect(text[`has${k}`], k).toBeTruthy(); }
    for (const k of ['unhook', 'stow', 'cutIt', 'liftUp', 'seatIn', 'callIn', 'outAgain', 'brush', 'goIn', 'giveUp', 'darkHome', 'darkFins', 'darkLine', 'darkFollow', 'darkSearch', 'darkBox', 'darkBlack']) expect(text[k], k).toBeTruthy();
    for (const k of ['topFull', 'topHalf', 'topLittle', 'topLost', 'atRopeAlone', 'upLight', 'bolt1', 'bolt2', 'torn', 'leftBehind']) expect(lines[k], k).toBeTruthy();
    for (const k of ['bolts0', 'bolts1', 'bolts2', 'sand', 'gravel', 'rock', 'frost2', 'gas', 'ice']) expect(text[k], k).toBeTruthy();
    for (const m of code.matchAll(/\btext\('(\w+)'\)/g)) expect(text[m[1]], m[1]).toBeTruthy();
    for (let d = 0; d < 5; d++) expect(lines[`deck${d}`], `deck${d}`).toBeTruthy();
    for (const k of ['allHere', 'allHereAndPark', 'someGone', 'someGoneAndPark', 'oneLeft', 'dies', 'dies2']) expect(lines[k], k).toBeTruthy();
  });
  it('everybody on the list of the cold is on board, and nobody twice', () => {
    expect([...crew.cold].sort()).toEqual(crew.resolute.map(p => p.id).sort());
    expect(crew.resolute.length + 1).toBe(12);
    expect(crew.amity.length).toBe(12);
  });
  it('a good saved game opens, and a broken one is refused', () => {
    const good = { v: 1, sound: 0.4, fine: 1, mouse: 1, numbers: true, down: { x: 200, z: -490, hull: 0.8, hard: false, touch: 3 }, night: { dead: ['ito'], park: true, warm: 20 } };
    expect(check(JSON.parse(JSON.stringify(good)))).toEqual(good);
    const wet = { ...good, water: { litres: 800, dead: ['tuilagi'] } };
    expect(check(JSON.parse(JSON.stringify(wet)))).toEqual(wet);
    expect(check({ ...wet, water: { litres: 'much', dead: [] } }).water).toBeUndefined();
    expect(check({ ...wet, night: undefined }).water).toBeUndefined();
    const dim = { ...wet, dark: { dead: ['mbeki'], garden: false, litres: 400, heard: true } };
    expect(check(JSON.parse(JSON.stringify(dim)))).toEqual(dim);
    expect(check({ ...dim, water: undefined }).dark).toBeUndefined();
    expect(check({ ...dim, dark: { dead: [], garden: 1, litres: 2, heard: true } }).dark).toBeUndefined();
    for (const bad of [null, 7, 'x', [], { down: { x: 'far' } }, { down: { x: 1, z: 2, hull: 4, hard: false, touch: 1 } }, { night: { dead: [], park: true, warm: 3 } }]) { const k = check(bad); expect(k.down).toBeUndefined(); expect(k.night).toBeUndefined(); expect(k.v).toBe(1); }
  });
  it('whoever skips ahead to the water gets a saved game that opens, and keeps what they have played', () => {
    const none = check(null);
    const k = { ...none, ...ahead(none) };
    expect(check(JSON.parse(JSON.stringify(k)))).toEqual(k);
    expect(k.night!.dead).toEqual([]);
    const f = { ...none, ...further(none) };
    expect(check(JSON.parse(JSON.stringify(f)))).toEqual(f);
    expect(f.water!.litres).toBe(800);
    expect(further({ ...k, water: { litres: 400, dead: ['bielak'] } }).water).toEqual({ litres: 400, dead: ['bielak'] });
    const down = { x: 320, z: -410, hull: 0.6, hard: true, touch: 8 };
    expect(ahead({ ...none, down }).down).toEqual(down);
    const night = { dead: ['ito'], park: false, warm: 5 };
    expect(ahead({ ...none, down, night }).night).toEqual(night);
  });
  it('the rules know nothing of pictures, the browser, the clock or chance', () => {
    for (const f of all('src/epic/rules')) { const s = readFileSync(f, 'utf8'); expect(s, f).not.toMatch(/from 'three'|Math\.random|Date\.now|performance\.|document\.|window\.|localStorage/); }
  });
});
describe('the picture finds its own quality', () => {
  const run = (p: Pace, seconds: number, ms: (rung: number) => number) => { let t = 0; while (t < seconds * 1000) { const d = ms(p.rung); p.add(d); t += d; } };
  it('gets simpler only as far as it helps', () => {
    const p = new Pace();
    run(p, 30, r => [40, 30, 20][Math.min(2, r)]);
    expect(p.rung).toBe(2);
  });
  it('stays sharp when the browser paints 30 times a second anyway', () => {
    const p = new Pace();
    run(p, 60, () => 33.3);
    expect(p.rung).toBe(0);
  });
  it('comes back when it was slow only for a moment, and does not go up and down all the time', () => {
    const p = new Pace();
    run(p, 6, () => 40); expect(p.rung).toBeGreaterThan(0);
    run(p, 90, () => 16.6); expect(p.rung).toBe(0);
    const q = new Pace(); let changes = 0, last = 0;
    run(q, 300, r => { if (q.rung !== last) { changes++; last = q.rung; } return r ? 16.6 : 30; });
    expect(changes).toBeLessThan(12);
  });
});
