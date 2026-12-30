import { describe, expect, test } from 'vitest';
import {
  advance, apply, checkData, gameData as data, newGame, packEssentials, percentFromEarth, planMonth, rulesFor, whyNot, withEffects, type Cargo, type Colony, type GameData, type GameState, type Machine,
} from '../src/sim';

const mars = data.worlds[0];
let n = 0;
const machines = (list: Record<string, number>): Machine[] =>
  Object.entries(list).flatMap(([cargo, count]) => Array.from({ length: count }, () => ({ id: `mars/${cargo}/${++n}`, cargo, arrived: 1, repair: null })));
const colony = (people: number, list: Record<string, number>, stores: Record<string, [number, number]> = {}): Colony => ({
  ...newGame(data, 'a').colonies.mars,
  people,
  machines: machines(list),
  stores: Object.fromEntries(data.goods.map(g => [g.id, { earth: stores[g.id]?.[0] ?? 0, local: stores[g.id]?.[1] ?? 0 }])),
});

describe('factories', () => {
  test('a greenhouse brings the share of food from Earth down, and spare food is stored as made on Mars', () => {
    const plan = planMonth(data, colony(20, { reactor: 3, greenhouse: 1 }, { food: [600, 0] }), 5);
    expect(plan.flows.food).toMatchObject({ need: 20, made: 10, earth: 10, missing: 0 });
    expect(percentFromEarth(plan.flows.food)).toBe(50);
    expect(planMonth(data, colony(8, { reactor: 3, greenhouse: 1 }), 5).flows.food).toMatchObject({ made: 8, spareLocal: 2 });
  });
  test('workers and power go to the most important machines first', () => {
    const noHands = planMonth(data, colony(4, { reactor: 9, greenhouse: 1, waterPlant: 1 }), 5);
    expect(noHands.running.map(m => m.cargo)).toContain('waterPlant');
    expect(noHands.idle).toMatchObject([{ machine: { cargo: 'greenhouse' }, why: 'noWorkers' }]);
    const noPower = planMonth(data, colony(40, { reactor: 1, greenhouse: 1, lifeSupportUnit: 1, workshop: 1 }), 5);
    expect(noPower.idle.map(i => i.machine.cargo)).toEqual(['workshop']);
  });
  test('workshops cover at most 60% of parts until Mars electronics, then all of it', () => {
    const c = colony(60, { solarField: 4, workshop: 2, waterPlant: 3 }, { parts: [20, 5] });
    expect(percentFromEarth(planMonth(data, c, 5).flows.parts)).toBe(40);
    const s: GameState = { ...newGame(data, 'a'), tech: { done: ['marsElectronics'], current: null } };
    expect(percentFromEarth(planMonth(rulesFor(data, s, 'mars'), c, 5).flows.parts)).toBe(0);
  });
  test('0% is only shown when nothing at all came from Earth', () => {
    expect(percentFromEarth({ need: 1000, made: 999, ownStore: 0, earth: 1, crates: 1, missing: 0, spareEarth: 0, spareLocal: 0 })).toBe(1);
  });
});

describe('research', () => {
  test('one project at a time, paid at the start, and it unlocks the cargo when done', () => {
    let s: GameState = { ...newGame(data, 'a'), cash: 5000 };
    expect(whyNot(data, s, { do: 'research', tech: 'waterFromIce' })).toBe('Needs 1 person on Mars first.');
    s = apply(data, s, { do: 'research', tech: 'betterCrops' });
    expect(s.cash).toBe(4940);
    expect(whyNot(data, s, { do: 'research', tech: 'solarFields' })).toMatch(/busy until May 2031/);
    for (let i = 0; i < 12; i++) s = advance(data, s);
    expect(s.tech.done).toEqual(['betterCrops']);
    const greenhouse = rulesFor(data, s, 'mars').cargo.find(c => c.id === 'greenhouse')!;
    expect(greenhouse.makes!.food).toBe(15);
    expect(data.cargo.find(c => c.id === 'greenhouse')!.makes!.food).toBe(10);
    // Asking twice must not apply the effect twice.
    expect(rulesFor(rulesFor(data, s, 'mars'), s, 'mars')).toBe(rulesFor(data, s, 'mars'));
  });
  test('locked cargo cannot be launched', () => {
    const s = { ...newGame(data, 'a'), cash: 5000, month: 10 };
    expect(whyNot(data, s, { do: 'launch', world: 'mars', load: { waterPlant: 1 } })).toBe('Water plants need Water from ice research first.');
  });
  test('effects apply in a fixed order, whatever order they are written in', () => {
    const effects = [{ change: 'greenhouse.makes.food', plus: 1 }, { change: 'greenhouse.makes.food', times: 2 }, { change: 'greenhouse.makes.food', to: 5 }];
    expect(withEffects(data, effects).cargo.find(c => c.id === 'greenhouse')!.makes!.food).toBe(11);
  });
});

test('Pack the essentials keeps your factories and gives them power and parts', () => {
  const s: GameState = { ...newGame(data, 'a'), cash: 5000, month: 36 };
  const load = packEssentials(data, s, mars, { settler: 20, greenhouse: 2 });
  expect(load).toMatchObject({ settler: 20, greenhouse: 2 });
  expect(load.reactor).toBeGreaterThanOrEqual(2);
  expect(load.spareParts).toBeGreaterThan(0);
});

describe('the data files', () => {
  test('have no mistakes', () => expect(checkData(data)).toEqual([]));
  test('mistakes are explained in plain English with a suggestion', () => {
    const bad: GameData = structuredClone(data);
    bad.technology[0].effects[0].change = 'greenhouse.makes.fod';
    bad.cargo[5].needs = [{ tech: 'waterFromIse' }];
    bad.goods[1].packWith = 'packedfood';
    const words = checkData(bad).join('\n');
    expect(words).toContain('Did you mean "greenhouse.makes.food"?');
    expect(words).toContain('Did you mean "waterFromIce"?');
    expect(words).toContain('Did you mean "packedFood"?');
  });
  test('a made-up world, cargo and technology run for 100 months with no new code', () => {
    const d: GameData = structuredClone(data);
    d.worlds.push({ ...structuredClone(d.worlds[0]), id: 'pluto', name: 'Pluto', travelMonths: 2, windows: { firstMonth: 3, everyMonths: 5 }, localEffects: [{ change: 'solarField.makes.power', times: 0.1 }] });
    d.cargo.find(c => c.id === 'settler')!.onlyTo.push('pluto');
    d.cargo.push({ ...(structuredClone(d.cargo.find(c => c.id === 'greenhouse')!) as Cargo), id: 'mushroomCave', name: 'Mushroom cave', plural: 'Mushroom caves', needs: [{ tech: 'fungus' }] });
    d.technology.push({ id: 'fungus', name: 'Fungus', note: 'x', priceMillions: 1, months: 1, needs: [], effects: [{ change: 'mushroomCave.makes.food', times: 3 }] });
    expect(checkData(d)).toEqual([]);
    let s: GameState = { ...newGame(d, 'a'), cash: 1e6 };
    s = apply(d, s, { do: 'research', tech: 'fungus' });
    s = advance(d, advance(d, s));
    s = apply(d, s, { do: 'launch', world: 'pluto', load: { settler: 6, mushroomCave: 1 } });
    for (let i = 0; i < 100 && !s.outcome; i++) s = advance(d, { ...s, cash: 1e6 });
    expect(s.colonies.pluto.arrivals.mushroomCave).toBe(1);
    expect(rulesFor(d, s, 'pluto').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(10);
    expect(rulesFor(d, s, 'mars').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(100);
  });
});
