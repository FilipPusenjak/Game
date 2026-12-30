import { describe, expect, test } from 'vitest';
import { advance, apply, atHome, canReach, cardOf, copyGame, gameData as data, landMap, newGame, planMonth, stepsTo, townSpot, tripMonths, tripRisk, whyNot, type GameData, type GameState } from '../src/sim';
import { calm, change, FULL, go, town } from './helpers';

const safe = change(d => {
  Object.assign(d, structuredClone(calm));
  d.settings.exploring.riskTimes = 0;
});
const deadly = change(d => {
  Object.assign(d, structuredClone(calm));
  d.settings.exploring.riskTimes = 100;
});
const BASE = { habitat: 9, waterPlant: 5, greenhouse: 5, solarField: 6, reactor: 3, workshop: 3 };
const start = (rovers = 1, d: GameData = safe, luck = 'a'): GameState => town(60, luck, d, { ...BASE, rover: rovers });
const mars = (s: GameState) => s.colonies.mars;
const send = (d: GameData, s: GameState, spot = canReach(d, s, 'mars')[0], n = 1) => apply(d, s, { do: 'explore', world: 'mars', machine: `mars/rover/${n}`, spot });
/** The same game with one thing hidden in the first place a team can go to. */
const hide = (s: GameState, find: string | null): GameState => {
  const g = copyGame(s);
  const [spot] = canReach(safe, g, 'mars');
  g.colonies.mars.land = g.colonies.mars.land.map((x, i) => (i === spot ? { ...x, find } : x));
  return g;
};

describe('the land around a town', () => {
  test('is the same for the same luck number, different for another, and hides everything once', () => {
    const land = (luck: string) => JSON.stringify(newGame(data, luck).colonies.mars.land);
    expect(land('a')).toBe(land('a'));
    expect(land('a')).not.toBe(land('b'));
    for (const { world } of data.exploring.lands) {
      for (let i = 0; i < 20; i++) {
        const { land } = newGame(data, `l${i}`).colonies[world];
        const map = landMap(data, world);
        expect(land.length).toBe(map.wide * map.deep);
        expect(land.filter(x => x.seen).length).toBe(1);
        expect(land[townSpot(map)]).toMatchObject({ seen: true, find: null });
        for (const f of data.exploring.finds.filter(x => x.world === world)) {
          const spots = land.map((x, k) => (x.find === f.id ? k : -1)).filter(k => k >= 0);
          expect(spots.length, f.id).toBe(f.count);
          for (const k of spots) expect(stepsTo(data, world, k)).toBeGreaterThanOrEqual(f.from);
        }
      }
    }
  });
});

describe('a trip', () => {
  test('goes only to places beside known land, and takes longer the farther it is', () => {
    const s = start();
    const near = canReach(safe, s, 'mars');
    expect(near.length).toBe(4);
    for (const i of near) expect(stepsTo(safe, 'mars', i)).toBe(1);
    expect(whyNot(safe, s, { do: 'explore', world: 'mars', machine: 'mars/rover/1', spot: 0 })).toMatch(/too far/);
    expect(tripMonths(safe, 'mars', 0)).toBe(tripMonths(safe, 'mars', near[0]) + 3);
  });
  test('takes three people away from their work, and brings them back', () => {
    const s = start();
    s.colonies.mars.people = 30; // too few for all the machines
    const jobs = (g: GameState) => planMonth(safe, mars(g), g.month).jobs;
    const out = send(safe, s);
    expect(jobs(out)).toBeLessThan(jobs(s));
    expect(mars(out).people).toBe(30);
    expect(atHome(safe, mars(out))).toEqual([]);
    expect(whyNot(safe, out, { do: 'explore', world: 'mars', machine: 'mars/rover/1', spot: canReach(safe, out, 'mars')[0] })).toMatch(/still out/);
    const back = go(safe, hide(out, null), 4);
    expect(mars(back).trips).toEqual([]);
    expect(mars(back).land.filter(x => x.seen).length).toBe(2);
  });
  test('never leaves too few people in town', () => {
    const s = start();
    s.colonies.mars.people = 7;
    expect(whyNot(safe, s, { do: 'explore', world: 'mars', machine: 'mars/rover/1', spot: canReach(safe, s, 'mars')[0] })).toMatch(/must stay/);
  });
  test('brings small finds home at once, and asks about big ones', () => {
    const s = town(60, 'a', safe, { ...BASE, rover: 1 }, { ...FULL, parts: [20, 0] });
    const [spot] = canReach(safe, s, 'mars');
    const parts = (g: GameState) => mars(g).stores.parts.local + mars(g).stores.parts.earth;
    const with4 = go(safe, send(safe, hide(s, 'usefulWreck'), spot), 3);
    const without = go(safe, send(safe, hide(s, null), spot), 3);
    expect(parts(with4) - parts(without)).toBeCloseTo(4, 1);
    const big = go(safe, send(safe, hide(s, 'underLake'), spot), 3);
    expect(big.card).toMatchObject({ id: 'findLake', world: 'mars' });
    const pipe = apply(safe, big, { do: 'choose', option: 0 });
    expect(pipe.changes.map(x => x.name)).toEqual(['The long pipe']);
  });
  test('storms make it twice as dangerous', () => {
    const s = start(1, calm);
    const [spot] = canReach(calm, s, 'mars');
    const storm = { ...s, events: [{ id: 'dustStorm', ends: s.month + 5 }] };
    expect(tripRisk(calm, storm, 'mars', spot)).toBeGreaterThan(tripRisk(calm, s, 'mars', spot) * 1.7);
  });
});

describe('a team in trouble', () => {
  const stuck = (rovers: number) => {
    let s = send(deadly, start(rovers, deadly));
    for (let i = 0; i < 5 && !s.card; i++) s = advance(deadly, s);
    return s;
  };
  test('stops the clock and asks what to do', () => {
    const s = stuck(1);
    expect(s.card).toMatchObject({ id: 'roverStuck', world: 'mars', trip: 'mars/rover/1' });
    expect(whyNot(deadly, s, { do: 'choose', option: 0 })).toMatch(/another one/);
    expect(whyNot(deadly, stuck(2), { do: 'choose', option: 0 })).toBeNull();
  });
  test('every answer ends well or badly, and never leaves anybody out there for ever', () => {
    const { options } = cardOf(data, 'roverStuck');
    for (let i = 0; i < options.length; i++) {
      for (const percent of [0, 100]) {
        const d = change(x => {
          Object.assign(x, structuredClone(deadly));
          cardOf(x, 'roverStuck').options[i].chance!.percent = percent;
        });
        const s = stuck(2);
        const after = apply(d, s, { do: 'choose', option: i });
        const { good, bad } = options[i].chance!;
        const r = percent ? good : bad;
        expect(mars(after).people).toBe(60 - (r.dead ?? 0));
        expect(mars(after).machines.filter(m => m.cargo === 'rover').length).toBe(r.scouts === 'gone' ? 1 : 2);
        expect(mars(go(d, after, 6)).trips).toEqual([]);
      }
    }
  });
});

describe('teams that choose for themselves', () => {
  test('keep going until they are told to stop', () => {
    let s = apply(safe, start(2), { do: 'roam', world: 'mars', on: true });
    s = go(safe, s, 1);
    expect(mars(s).trips.length).toBe(2);
    s = go(safe, s, 12);
    expect(mars(s).land.filter(x => x.seen).length).toBeGreaterThan(4);
    s = go(safe, apply(safe, s, { do: 'roam', world: 'mars', on: false }), 8);
    expect(mars(s).trips).toEqual([]);
  });
  test('everybody comes home for the final test, and nobody leaves during it', () => {
    let s = town(110, 'a', safe, { ...BASE, rover: 1 });
    s = apply(safe, apply(safe, s, { do: 'roam', world: 'mars', on: true }), { do: 'explore', world: 'mars', machine: 'mars/rover/1', spot: canReach(safe, s, 'mars')[0] });
    s = apply(safe, s, { do: 'hold', world: 'mars' });
    expect(mars(s).trips).toEqual([]);
    s = go(safe, s, 5);
    expect(s.hold).not.toBeNull();
    expect(mars(s).trips).toEqual([]);
  });
});
