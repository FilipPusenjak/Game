import { describe, expect, test } from 'vitest';
import { advance, apply, colonyMoney, gameData as data, newGame, offersThisMonth, rulesFor, shipsNeeded, whyNot, worldOf, type GameState, type Load } from '../src/sim';

const go = (s: GameState, n: number) => {
  for (let i = 0; i < n; i++) s = advance(data, s);
  return s;
};
const pads = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, readyMonth: 1, job: null }));
const start = (): GameState => ({ ...newGame(data, 'a'), cash: 5000, pads: pads(4) });
const send = (s: GameState, load: Load) => apply(data, s, { do: 'launch', world: 'moon', load });

describe('the Moon', () => {
  test('ships fly any month, use pads, land next month and count as an investment', () => {
    let s = send(start(), { moonBase: 1 });
    expect(5000 - s.cash).toBe(70 + 2 * 15);
    expect(s.pads.filter(p => p.job).length).toBe(2);
    s = go(s, 1);
    expect(s.colonies.moon.machines).toHaveLength(1);
    expect(s.pads.every(p => p.job === null)).toBe(true);
    expect(s.investors.profit).toBeGreaterThan(-20);
  });
  test('the base earns money, brings Moon customers, and only one can stand', () => {
    expect(offersThisMonth(data, start()).some(o => o.kind.id === 'moonDeliveries')).toBe(false);
    const s = go(send(start(), { moonBase: 1 }), 1);
    expect(offersThisMonth(data, s).some(o => o.kind.id === 'moonDeliveries')).toBe(true);
    expect(colonyMoney(data, worldOf(data, 'moon'), s.colonies.moon)).toEqual({ cost: 0, income: 2 });
    expect(whyNot(data, s, { do: 'launch', world: 'moon', load: { moonBase: 1 } })).toBe('You can only have one Moon base.');
  });
  test('Moon fuel lets Mars ships carry 70 tonnes', () => {
    let s = start();
    expect(whyNot(data, s, { do: 'launch', world: 'moon', load: { moonFuelPlant: 1 } })).toMatch(/need a working Moon base first/);
    s = go(send(go(send(s, { moonBase: 1 }), 1), { moonFuelPlant: 1 }), 1);
    const mars = worldOf(rulesFor(data, s, 'mars'), 'mars');
    expect(mars.ship.carriesTonnes).toBe(70);
    expect(shipsNeeded(data, mars, { spareParts: 70 })).toBe(1);
    expect(worldOf(rulesFor(data, start(), 'mars'), 'mars').ship.carriesTonnes).toBe(50);
  });
  test('a machine that runs there for a year proves its group, so it breaks half as often', () => {
    let s = go(send(go(send(start(), { moonBase: 1 }), 1), { greenhouse: 1 }), 12);
    expect(s.proven).toEqual([]);
    s = go(s, 1);
    expect(s.proven).toEqual(['factories']);
    const rules = rulesFor(data, s, 'mars');
    expect(rules.cargo.find(c => c.id === 'workshop')!.breaksTimes).toBe(0.5);
    expect(rules.cargo.find(c => c.id === 'reactor')!.breaksTimes).toBeUndefined();
  });
  test('people cannot be sent, and nothing there breaks', () => {
    expect(whyNot(data, start(), { do: 'launch', world: 'moon', load: { settler: 1 } })).toBe('People cannot go to the Moon.');
    const s = go(send(go(send(start(), { moonBase: 1 }), 1), { greenhouse: 1, lifeSupportUnit: 1 }), 24);
    expect(s.colonies.moon.machines.every(m => !m.repair)).toBe(true);
  });
});
