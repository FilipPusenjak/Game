// The ground, and what a building gains or loses from where it stands.
import { describe, expect, test } from 'vitest';
import { advance, apply, asBuilt, beside, bestSpot, drawMap, gameData as data, newGame, perksAt, planMonth, settle, spotWorth, tryTo, whyNot, whyNotPlace, worldOf } from '../src/sim';
import { calm, colony, crate, go } from './helpers';

const mars = worldOf(data, 'mars');
const count = (map: string[], kind: string) => map.filter(k => k === kind).length;

describe('the ground', () => {
  test('is the same for the same luck number and different for another', () => {
    expect(drawMap(data, mars, '7')).toEqual(drawMap(data, mars, '7'));
    expect(new Set(Array.from({ length: 30 }, (_, i) => drawMap(data, mars, `${i}`).join())).size).toBe(30);
  });
  test('always has every kind of ground, in one piece each, and plenty of open squares', () => {
    for (let luck = 0; luck < 300; luck++) {
      const map = drawMap(data, mars, `${luck}`);
      expect(map.length).toBe(63);
      for (const t of data.terrain.filter(t => t.patches)) {
        const n = count(map, t.id);
        expect(n).toBeGreaterThanOrEqual(t.patches! * t.tilesLow!);
        expect(n).toBeLessThanOrEqual(t.patches! * t.tilesHigh!);
        if (t.patches !== 1) continue;
        const reached = new Set([map.indexOf(t.id)]);
        for (const i of reached) for (const k of beside(mars, i)) if (map[k] === t.id) reached.add(k);
        expect(reached.size).toBe(n);
      }
      expect(count(map, 'openGround')).toBeGreaterThan(30);
    }
  });
  test('squares touch only across a side, and never around the edge of the map', () => {
    expect(beside(mars, 0)).toEqual([1, 9]);
    expect(beside(mars, 8).sort((a, b) => a - b)).toEqual([7, 17]);
    expect(beside(mars, 31).length).toBe(4);
  });
});

describe('placing buildings', () => {
  const at = (kind: string) => newGame(data, 'a').colonies.mars.map.indexOf(kind);
  test('a crate does nothing until it is built, and works at once after that', () => {
    let s = { ...newGame(calm, 'a'), month: 20 };
    s.colonies.mars = colony(8, { habitat: 1, reactor: 1 }, { food: [90, 0], air: [90, 0], parts: [5, 0] });
    s.colonies.mars.machines.push(crate('greenhouse', 1));
    expect(planMonth(calm, s.colonies.mars, 20).flows.food.made).toBe(0);
    s = apply(calm, s, { do: 'place', world: 'mars', machine: 'mars/greenhouse/1', spot: bestSpot(calm, mars, s.colonies.mars, 'greenhouse')! });
    expect(planMonth(calm, s.colonies.mars, 20).flows.food.made).toBe(8);
  });
  test('rocks, the landing site and used squares say why not', () => {
    const c = colony(8, { habitat: 1 });
    c.machines.push(crate('reactor', 1));
    expect(whyNotPlace(data, mars, c, 'mars/reactor/1', c.map.indexOf('boulders'))).toMatch(/Boulders/);
    expect(whyNotPlace(data, mars, c, 'mars/reactor/1', c.map.indexOf('landingSite'))).toMatch(/Landing site/);
    expect(whyNotPlace(data, mars, c, 'mars/reactor/1', c.machines[0].spot!)).toMatch(/already stands/);
    expect(whyNotPlace(data, mars, c, 'mars/reactor/1', 99)).toMatch(/off the map/);
  });
  test('moving a building takes two months, and it stands still until then', () => {
    let s = { ...newGame(calm, 'a'), month: 20 };
    s.colonies.mars = colony(8, { habitat: 1, reactor: 1, airMaker: 1 }, { food: [900, 0], air: [90, 0], parts: [5, 0] });
    const free = s.colonies.mars.map.findIndex((k, i) => k === 'openGround' && !s.colonies.mars.machines.some(m => m.spot === i));
    s = apply(calm, s, { do: 'place', world: 'mars', machine: 'mars/airMaker/1', spot: free });
    const idle = () => planMonth(calm, s.colonies.mars, s.month).idle.map(i => i.why);
    expect(idle()).toEqual(['stopped']);
    s = go(calm, s, 1);
    expect(idle()).toEqual(['stopped']);
    s = go(calm, s, 1);
    expect(idle()).toEqual([]);
  });
  test('ice, metal and high ground make the right buildings better', () => {
    const c = colony(8, {});
    const makes = (cargo: string, ground: string) => {
      const spot = at(ground);
      const kind = data.cargo.find(k => k.id === cargo)!;
      const perks = perksAt(data, mars, c, cargo, spot).map(r => kind.spots!.indexOf(r)).join();
      return Object.values(asBuilt(data, { cargo, perks }).makes!)[0];
    };
    expect([makes('waterPlant', 'openGround'), makes('waterPlant', 'iceField')]).toEqual([14, 35]);
    expect([makes('solarField', 'openGround'), makes('solarField', 'highGround')]).toEqual([40, 60]);
    expect([makes('workshop', 'openGround'), makes('workshop', 'metalGround')]).toEqual([0.8, 1.4]);
  });
  test('neighbours count both ways, and stop counting when one moves away', () => {
    const c = colony(8, {});
    const spot = c.map.findIndex((k, i) => k === 'openGround' && beside(mars, i).filter(x => c.map[x] === 'openGround').length > 1);
    const next = beside(mars, spot).find(x => c.map[x] === 'openGround')!;
    c.machines = [crate('habitat', 1, spot), crate('reactor', 1, next)];
    settle(data, mars, c);
    expect(asBuilt(data, c.machines[0]).beds).toBe(8);
    c.machines[1].spot = c.map.findIndex((k, i) => k === 'openGround' && i !== spot && !beside(mars, spot).includes(i));
    settle(data, mars, c);
    expect(asBuilt(data, c.machines[0]).beds).toBe(12);
  });
  test('"show me a good square" really is the best one', () => {
    const c = colony(30, { habitat: 2, reactor: 1, waterPlant: 1 });
    for (const cargo of ['habitat', 'greenhouse', 'solarField', 'waterPlant', 'workshop', 'reactor']) {
      const best = bestSpot(data, mars, c, cargo)!;
      const all = c.map.map((_, i) => i).filter(i => !c.machines.some(m => m.spot === i) && data.terrain.find(t => t.id === c.map[i])!.build);
      expect(spotWorth(data, mars, c, cargo, best)).toBe(Math.max(...all.map(i => spotWorth(data, mars, c, cargo, i))));
    }
  });
  test('people without a bed cannot work', () => {
    const c = colony(30, { habitat: 1, reactor: 2, greenhouse: 5 }, { food: [900, 0], air: [400, 0], parts: [20, 0] });
    const plan = planMonth(data, c, 5);
    expect(plan.beds).toBeLessThan(16);
    expect(plan.jobs).toBeLessThanOrEqual(plan.beds);
    expect(whyNot(data, { ...newGame(data, 'a') }, { do: 'place', world: 'mars', machine: 'nothing', spot: 1 })).toMatch(/not there/);
  });
});

test('crop disease starts in one greenhouse and spreads to greenhouses beside it, not to one that stands alone', () => {
  const d = structuredClone(calm);
  d.events = d.events.filter(e => e.hits);
  d.events[0].percentEachGap = 100;
  d.events[0].needs = [];
  d.events[0].hits!.spreadPercent = 100;
  const s = { ...newGame(d, 'a'), month: 20, cash: 1e6 };
  s.colonies.mars = colony(6, { habitat: 2, reactor: 2 }, { food: [900, 0], air: [400, 0], parts: [60, 0] }, d);
  const c = s.colonies.mars;
  const open = (i: number) => c.map[i] === 'openGround' && !c.machines.some(m => m.spot === i);
  const row = c.map.findIndex((_, i) => i % 9 < 7 && [i, i + 1, i + 2].every(open));
  const alone = c.map.findIndex((_, i) => open(i) && ![row, row + 1, row + 2].some(k => k === i || beside(mars, k).includes(i)));
  c.machines.push(...[row, row + 1, row + 2, alone].map((spot, i) => crate('greenhouse', i + 1, spot)));
  settle(d, mars, c);
  let g = s;
  const sick = () => g.colonies.mars.machines.filter(m => m.hitBy).map(m => m.spot!);
  while (sick().length === 0 && g.month < 80 && !g.outcome) g = advance(d, g);
  expect(sick().length).toBe(1);
  const first = sick()[0];
  g = go(d, g, 2);
  if (first === alone) expect(sick()).toEqual([alone]);
  else {
    expect(sick().length).toBeGreaterThan(1);
    expect(sick()).not.toContain(alone);
  }
  const ends = g.events[0].ends;
  g = go(d, g, ends - g.month + 1);
  expect(sick()).toEqual([]);
});

test('a machine still in its crate cannot be sent somewhere else, and nonsense is refused quietly', () => {
  const s = newGame(data, 'a');
  expect(tryTo(data, s, { do: 'place', world: 'mars', machine: 'x', spot: -1 })).toBe(false);
  expect(tryTo(data, s, { do: 'place', world: 'nowhere', machine: 'x', spot: 1 } as never)).toBe(false);
});
