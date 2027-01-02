// The new Mars chapter: the fall, the first night, the water, its words, and its saved game.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import crew from '../src/epic/data/crew.json';
import words from '../src/epic/data/words.json';
import { ahead, check } from '../src/epic/keep';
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

describe('Words and saved games', () => {
  const code = all('src/epic').map(f => readFileSync(f, 'utf8')).join('\n');
  const { lines, text, names } = words as { lines: Record<string, { who: string; text: string }[]>; text: Record<string, string>; names: Record<string, string> };
  it('everybody who speaks has a name, and nobody speaks longer than two lines', () => {
    // In the water a line can belong to a job. Whoever is alive and does it says it.
    for (const c of Object.values(castOf([]))) expect(names[c], c).toBeTruthy();
    for (const [k, list] of Object.entries(lines)) { expect(list.length, k).toBeGreaterThan(0); for (const l of list) { expect(names[l.who] ?? ['guide', 'rig', 'eyes'].includes(l.who), `${k}: ${l.who}`).toBeTruthy(); expect(l.text.length, `${k}: ${l.text}`).toBeLessThan(135); } }
  });
  it('whatever the code says has words', () => {
    for (const m of code.matchAll(/radio\.say\('(\w+)'/g)) expect(lines[m[1]], m[1]).toBeTruthy();
    const wet = readFileSync('src/epic/missions/water.ts', 'utf8');
    for (const m of wet.matchAll(/(?:radio\.say|\bonce)\('(\w+)'/g)) if (!text[m[1]]) expect(lines[m[1]], m[1]).toBeTruthy();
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
    for (const bad of [null, 7, 'x', [], { down: { x: 'far' } }, { down: { x: 1, z: 2, hull: 4, hard: false, touch: 1 } }, { night: { dead: [], park: true, warm: 3 } }]) { const k = check(bad); expect(k.down).toBeUndefined(); expect(k.night).toBeUndefined(); expect(k.v).toBe(1); }
  });
  it('whoever skips ahead to the water gets a saved game that opens, and keeps what they have played', () => {
    const none = check(null);
    const k = { ...none, ...ahead(none) };
    expect(check(JSON.parse(JSON.stringify(k)))).toEqual(k);
    expect(k.night!.dead).toEqual([]);
    const down = { x: 320, z: -410, hull: 0.6, hard: true, touch: 8 };
    expect(ahead({ ...none, down }).down).toEqual(down);
    const night = { dead: ['ito'], park: false, warm: 5 };
    expect(ahead({ ...none, down, night }).night).toEqual(night);
  });
  it('the rules know nothing of pictures, the browser, the clock or chance', () => {
    for (const f of all('src/epic/rules')) { const s = readFileSync(f, 'utf8'); expect(s, f).not.toMatch(/from 'three'|Math\.random|Date\.now|performance\.|document\.|window\.|localStorage/); }
  });
});
