// Workers and power go where they are needed, not to one kind of machine after another.
import { describe, expect, test } from 'vitest';
import { advance, calmRules, forecast, gameData as data, newGame, packEssentials, planMonth, rulesFor, type Colony, type GameData, type GameState, type Machine } from '../src/sim';

const machines = (list: Record<string, number>): Machine[] =>
  Object.entries(list).flatMap(([cargo, count]) => Array.from({ length: count }, (_, i) => ({ id: `mars/${cargo}/${i + 1}`, cargo, arrived: 1, repair: null })));
const colony = (people: number, list: Record<string, number>, stores: Record<string, [number, number]> = {}): Colony => ({
  ...newGame(data, 'a').colonies.mars,
  people,
  machines: machines(list),
  stores: Object.fromEntries(data.goods.map(g => [g.id, { earth: stores[g.id]?.[0] ?? 0, local: stores[g.id]?.[1] ?? 0 }])),
});
const running = (c: Colony, d: GameData = data) => {
  const plan = planMonth(d, c, 5);
  const count = (list: Machine[]) => Object.fromEntries([...new Set(c.machines.map(m => m.cargo))].map(id => [id, list.filter(m => m.cargo === id).length]));
  const why = (reason: string) => count(plan.idle.filter(i => i.why === reason).map(i => i.machine));
  return { plan, on: count(plan.running), why };
};
/** The colony the owner reported: 5 greenhouses, but only 1 of them had a crew. */
const REPORTED = { lifeSupportUnit: 2, reactor: 4, greenhouse: 5, waterPlant: 5, solarField: 8 };

describe('sharing out workers', () => {
  test('the reported colony feeds itself, because spare water plants and solar fields give up their crews', () => {
    for (const people of [36, 37, 38, 39, 40]) {
      const { plan, on } = running(colony(people, REPORTED));
      expect(on.greenhouse).toBeGreaterThanOrEqual(4);
      expect(plan.flows.food).toMatchObject({ made: people, missing: 0 });
      expect(plan.flows.air).toMatchObject({ made: people, missing: 0 });
      expect(plan.flows.power.missing).toBe(0);
    }
  });
  test('machines without a crew are "spare" when enough is made, and "waiting for workers" when it is not', () => {
    const fine = running(colony(40, REPORTED));
    expect(fine.why('spare')).toMatchObject({ waterPlant: 3, solarField: 4 });
    expect(fine.why('noWorkers')).toMatchObject({ waterPlant: 0, solarField: 0, greenhouse: 0 });
    const short = running(colony(12, { reactor: 4, greenhouse: 3, waterPlant: 1 }));
    expect(short.on).toMatchObject({ waterPlant: 1, greenhouse: 1 });
    expect(short.why('noWorkers').greenhouse).toBe(2);
    expect(short.plan.flows.food.missing).toBe(2);
  });
  test('with too few hands for both, a full store of one good lets them work on the other', () => {
    const list = { reactor: 4, greenhouse: 1, waterPlant: 1 };
    expect(running(colony(6, list, { food: [100, 0] })).on).toMatchObject({ waterPlant: 1, greenhouse: 0 });
    expect(running(colony(6, list, { air: [100, 0] })).on).toMatchObject({ waterPlant: 0, greenhouse: 1 });
  });
  test('power is shared the same way: spare water plants do not leave the greenhouses dark', () => {
    // 200 kW: homes take 30, so not everything can run.
    const { plan, on } = running(colony(30, { reactor: 2, waterPlant: 4, greenhouse: 3 }));
    expect(on).toMatchObject({ waterPlant: 2, greenhouse: 3 });
    expect(plan.flows.food.missing).toBe(0);
    expect(plan.idle.every(i => i.why === 'noPower' || i.why === 'spare')).toBe(true);
  });
  test('solar fields get a crew when the machines people depend on need their power', () => {
    const { plan, on } = running(colony(20, { solarField: 6, waterPlant: 1, greenhouse: 2 }));
    expect(on).toMatchObject({ waterPlant: 1, greenhouse: 2 });
    expect(plan.flows.power.missing).toBe(0);
    expect(plan.flows.food.missing).toBe(0);
  });
  test('people replace food from the stores before they make more air than anyone breathes', () => {
    const { plan, on } = running(colony(24, { lifeSupportUnit: 2, reactor: 4, greenhouse: 5, waterPlant: 6, workshop: 1 }, { food: [100, 0], air: [60, 0], parts: [20, 0] }));
    expect(on.greenhouse).toBe(3);
    expect(plan.flows.food.earth).toBe(0);
  });
  test('nothing stands dark while people and solar fields sit idle', () => {
    const { plan, on } = running(colony(12, { lifeSupportUnit: 5, greenhouse: 5, waterPlant: 1, solarField: 5 }, { food: [100, 0], air: [100, 0], parts: [20, 0] }));
    expect(on.lifeSupportUnit).toBe(5);
    expect(plan.flows.power.missing).toBe(0);
  });
  test('with enough people and power, every machine runs', () => {
    const { plan } = running(colony(100, { ...REPORTED, workshop: 2 }));
    expect(plan.idle).toEqual([]);
  });
  test('no colony gets more hands or more power than it has, and the sums always add up', () => {
    let n = 1;
    const dice = (most: number) => (n = (n * 48271) % 2147483647) % (most + 1);
    for (let i = 0; i < 3000; i++) {
      const c = colony(1 + dice(130), { lifeSupportUnit: dice(5), reactor: dice(4), greenhouse: dice(12), waterPlant: dice(7), solarField: dice(10), workshop: dice(3) }, { air: [dice(1) * dice(200), dice(1) * dice(200)], food: [dice(1) * dice(600), dice(1) * dice(300)], parts: [dice(1) * dice(30), dice(1) * dice(30)] });
      const plan = planMonth(data, c, 5);
      const kind = (m: Machine) => data.cargo.find(k => k.id === m.cargo)!;
      const total = (what: (m: Machine) => number) => plan.running.reduce((sum, m) => sum + what(m), 0);
      expect(plan.running.length + plan.idle.length).toBe(c.machines.length);
      expect(plan.jobs).toBe(total(m => kind(m).workers ?? 0));
      expect(plan.jobs).toBeLessThanOrEqual(c.people);
      const used = total(m => kind(m).powerKw ?? 0);
      if (used > 0) expect(used + c.people).toBeLessThanOrEqual(total(m => kind(m).makes!.power ?? 0) + 0.001);
      for (const f of Object.values(plan.flows)) expect(f.made + f.ownStore + f.earth + f.missing).toBeCloseTo(f.need, 2);
      // The reported bug, in general: nobody goes hungry while people work on more air than anyone breathes.
      const lazy = plan.running.filter(m => m.cargo === 'waterPlant').length;
      const air = plan.flows.air;
      const hungry = plan.idle.some(x => x.machine.cargo === 'greenhouse' && x.why === 'noWorkers') && plan.flows.food.missing > 0;
      if (hungry) expect(lazy * 25 - air.need).toBeLessThan(25);
    }
  });
  test('the look ahead uses the same rule, so it no longer warns of hunger that will not come', () => {
    const s: GameState = { ...newGame(data, 'a'), month: 5 };
    s.colonies.mars = colony(40, { ...REPORTED, workshop: 0 }, { parts: [60, 0] });
    expect(forecast(data, s, data.worlds[0], { months: 24 }).runsOut.food).toBeNull();
  });
});

test('Pack the essentials sends food when the crews for the greenhouses are needed at the solar fields', () => {
  const s: GameState = { ...newGame(data, '7'), month: 62, cash: 900 };
  s.colonies.mars = colony(7, { lifeSupportUnit: 1, reactor: 1, waterPlant: 1, solarField: 2 }, { food: [56, 0], air: [63, 0], parts: [15, 0] });
  for (const m of s.colonies.mars.machines) m.arrived = 50;
  expect(packEssentials(data, s, data.worlds[0], { settler: 3, greenhouse: 2 }).packedFood).toBeGreaterThan(3);
});

test('during crop disease, greenhouses without a crew are not said to be waiting for workers', () => {
  const s: GameState = { ...newGame(data, '7'), month: 62, events: [{ id: 'cropDisease', ends: 65 }] };
  s.colonies.mars = colony(40, REPORTED, { food: [400, 0] });
  const { plan } = running(s.colonies.mars, rulesFor(data, s, 'mars'));
  expect(plan.flows.food.made).toBe(0);
  expect(plan.idle.filter(i => i.machine.cargo === 'greenhouse').every(i => i.why === 'useless')).toBe(true);
  expect(running(s.colonies.mars, calmRules(data, s, 'mars')).on.greenhouse).toBe(5);
});

describe('mending with too few spare parts', () => {
  /** The reported colony with 2 greenhouses and 2 solar fields broken, and parts for only two or three of them. */
  const broken = (): GameState => {
    const s: GameState = { ...newGame(data, '7'), month: 60, cash: 1000 };
    s.colonies.mars = colony(38, REPORTED, { parts: [3, 0], air: [100, 0], food: [60, 0] });
    const wreck = (cargo: string) => s.colonies.mars.machines.filter(m => m.cargo === cargo).slice(0, 2).forEach(m => (m.repair = { tonnes: 1, months: 1 }));
    wreck('solarField');
    wreck('greenhouse');
    for (const m of s.colonies.mars.machines) m.arrived = 40;
    return s;
  };
  test('greenhouses that people need come before spare solar fields', () => {
    const waiting = advance(data, broken()).colonies.mars.machines.filter(m => m.repair && m.repair.tonnes > 0).map(m => m.cargo);
    // One more greenhouse feeds everyone, so the second can wait. The old order mended a solar field instead.
    expect(waiting.filter(cargo => cargo === 'greenhouse').length).toBe(1);
    expect(waiting.filter(cargo => cargo === 'solarField').length).toBe(2);
  });
  test('the look ahead mends in the same order, so it promises the same food', () => {
    const s = broken();
    expect(forecast(data, s, data.worlds[0], { months: 12 }).runsOut.food).toBeNull();
    s.colonies.mars.machines.reverse();
    expect(forecast(data, s, data.worlds[0], { months: 12 }).runsOut.food).toBeNull();
  });
});
