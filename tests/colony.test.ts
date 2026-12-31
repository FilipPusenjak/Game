// Life on Mars: who works where, what is short, breakdowns, storms.
import { describe, expect, test } from 'vitest';
import { advance, asBuilt, calmRules, gameData as data, newGame, percentFromEarth, planMonth, rulesFor, withEffects, type GameState, type Machine } from '../src/sim';
import { calm, change, colony, FULL, go, running, town } from './helpers';

describe('sharing out workers', () => {
  test('nobody makes spare air while people go hungry', () => {
    // The fault the owner found: water plants had crews nobody needed, and the greenhouses stood empty.
    const c = colony(26, { habitat: 2, waterPlant: 5, greenhouse: 5, reactor: 4 });
    const plan = planMonth(data, c, 5);
    expect(running(plan.running, 'greenhouse')).toBeGreaterThanOrEqual(2);
    expect(plan.flows.food.missing).toBe(0);
    expect(plan.flows.air.missing).toBe(0);
    expect(plan.idle.some(i => i.why === 'spare')).toBe(true);
  });
  test('with enough people, beds and power, every machine runs', () => {
    const s = town();
    expect(planMonth(rulesFor(data, s, 'mars'), s.colonies.mars, 193).idle.filter(i => i.why !== 'spare')).toEqual([]);
  });
  test('when power runs short, homes go dark before the machine that keeps people alive', () => {
    const c = colony(60, { habitat: 5, waterPlant: 1, solarField: 1 }, { food: [600, 0], parts: [30, 0] });
    const plan = planMonth(data, c, 5);
    expect(plan.running.some(m => m.cargo === 'waterPlant')).toBe(true);
    expect(plan.flows.power.missing).toBeGreaterThan(0);
    // With enough air in the stores there is no need for that.
    const stored = colony(60, { habitat: 5, waterPlant: 1, solarField: 1 }, { ...FULL });
    expect(planMonth(data, stored, 5).running.some(m => m.cargo === 'waterPlant')).toBe(false);
  });
  test('no colony gets more hands or more power than it has, and the sums always add up', () => {
    let n = 1;
    const dice = (most: number) => (n = (n * 48271) % 2147483647) % (most + 1);
    for (let i = 0; i < 1500; i++) {
      const c = colony(1 + dice(120), { habitat: dice(9), airMaker: dice(4), reactor: dice(4), greenhouse: dice(8), waterPlant: dice(6), solarField: dice(8), workshop: dice(3) }, { air: [dice(1) * dice(200), dice(1) * dice(200)], food: [dice(1) * dice(600), dice(1) * dice(300)], parts: [dice(1) * dice(30), dice(1) * dice(30)] }, data, `${i % 9}`);
      const plan = planMonth(data, c, 5);
      const total = (what: 'workers' | 'powerKw') => plan.running.reduce((sum: number, m: Machine) => sum + (asBuilt(data, m)[what] ?? 0), 0);
      expect(plan.running.length + plan.idle.length).toBe(c.machines.length);
      expect(plan.jobs).toBe(total('workers'));
      expect(plan.jobs).toBeLessThanOrEqual(Math.min(c.people, plan.beds));
      const made = plan.running.reduce((sum, m) => sum + (asBuilt(data, m).makes?.power ?? 0), 0);
      // Homes may go dark to keep people alive, but no machine runs on power that is not there.
      expect(total('powerKw')).toBeLessThanOrEqual(made + 0.001);
      if (total('powerKw') + c.people > made + 0.001) expect(plan.running.filter(m => asBuilt(data, m).powerKw).every(m => asBuilt(data, m).makes?.air || asBuilt(data, m).makes?.food)).toBe(true);
      for (const f of Object.values(plan.flows)) expect(f.made + f.ownStore + f.earth + f.missing).toBeCloseTo(f.need, 2);
    }
  });
});

describe('the share that comes from Earth', () => {
  test('is everything in a new camp, and falls when Mars makes its own', () => {
    const share = (c: ReturnType<typeof colony>) => Object.fromEntries(Object.entries(planMonth(data, c, 5).flows).map(([g, f]) => [g, percentFromEarth(f)]));
    expect(share(colony(10, { habitat: 1, airMaker: 1, reactor: 1 }, FULL))).toEqual({ air: 100, food: 100, power: 100, parts: 100 });
    const later = share(colony(40, { habitat: 4, waterPlant: 2, greenhouse: 2, solarField: 5, workshop: 1 }, { parts: [20, 20] }));
    expect(later).toMatchObject({ air: 0, food: 0, power: 0 });
    // Workshops cover three quarters. The rest is a very small number, so rounding up may add one.
    expect([25, 26]).toContain(later.parts);
  });
  test('is rounded up, so 0% always means none at all', () => {
    expect(percentFromEarth({ need: 1000, earth: 1 } as never)).toBe(1);
    expect(percentFromEarth({ need: 1000, earth: 0 } as never)).toBe(0);
  });
});

describe('breakdowns', () => {
  const always = change(d => (d.settings.breakdowns.percentEachMonth = 100));
  test('a broken building makes nothing, uses parts, and comes back', () => {
    const s: GameState = { ...newGame(always, 'a'), month: 20, cash: 1e5 };
    s.colonies.mars = colony(8, { habitat: 1, airMaker: 1, reactor: 1 }, FULL, always);
    const after = go(always, s, 1);
    const machines = after.colonies.mars.machines.filter(m => m.cargo !== 'habitat');
    expect(machines.every(m => m.repair)).toBe(true);
    expect(after.colonies.mars.stores.parts.earth).toBeLessThan(59.5);
    expect(go(calm, after, 8).colonies.mars.machines.every(m => !m.repair)).toBe(true);
  });
  test('with no parts, nothing gets mended', () => {
    const s: GameState = { ...newGame(always, 'a'), month: 20, cash: 1e5 };
    s.colonies.mars = colony(8, { habitat: 1, airMaker: 1, reactor: 1 }, { ...FULL, parts: [0, 0] }, always);
    const later = go(always, s, 6).colonies.mars.machines.filter(m => m.cargo !== 'habitat');
    expect(later.every(m => m.repair && m.repair.tonnes > 0)).toBe(true);
  });
});

test('a dust storm cuts solar power to a fifth in the open, and leaves sheltered fields alone', () => {
  const s: GameState = { ...newGame(data, 'a'), month: 40, events: [{ id: 'dustStorm', ends: 45 }] };
  const stormy = rulesFor(data, s, 'mars');
  const kind = data.cargo.find(c => c.id === 'solarField')!;
  const sheltered = String(kind.spots!.findIndex(r => r.sheltered));
  expect(asBuilt(stormy, { cargo: 'solarField', perks: '' }).makes!.power).toBe(8);
  expect(asBuilt(stormy, { cargo: 'solarField', perks: sheltered }).makes!.power).toBe(40);
  expect(asBuilt(calmRules(data, s, 'mars'), { cargo: 'solarField', perks: '' }).makes!.power).toBe(40);
});

test('storms and disease strike at most once between two windows, and about as often as the data says', () => {
  const d = change(x => (x.settings.breakdowns.percentEachMonth = 0));
  let storms = 0;
  for (let i = 0; i < 150; i++) {
    let s: GameState = { ...town(110, `g${i}`, d), month: 193, cash: 1e6 };
    const seen: string[] = [];
    while (s.month < 217 && !s.outcome) {
      const before = s.events.map(e => e.id);
      s = advance(d, s);
      for (const e of s.events) if (!before.includes(e.id)) seen.push(e.id);
    }
    expect(new Set(seen).size).toBe(seen.length);
    if (seen.includes('dustStorm')) storms++;
  }
  const said = d.events.find(e => e.id === 'dustStorm')!.percentEachGap;
  expect(Math.abs((100 * storms) / 150 - said)).toBeLessThan(15);
});

test('effects apply in a fixed order, whatever order they are written in', () => {
  const effects = [{ change: 'greenhouse.makes.food', plus: 1 }, { change: 'greenhouse.makes.food', times: 2 }, { change: 'greenhouse.makes.food', to: 5 }];
  expect(withEffects(data, effects).cargo.find(c => c.id === 'greenhouse')!.makes!.food).toBe(11);
});
