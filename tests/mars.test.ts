import { describe, expect, test } from 'vitest';
import {
  advance, apply, dealToShips, flightPrice, gameData as data, loadTonnes, lookAhead, newGame, packEssentials, percentFromEarth, planMonth, whyNot, type GameState, type Load,
} from '../src/sim';

const mars = data.worlds[0];
const until = (s: GameState, month: number) => {
  while (s.month < month && !s.outcome) s = advance(data, s);
  return s;
};
const rich = (luck = 'a') => ({ ...newGame(data, luck), cash: 5000 });
const atWindow = () => until(rich(), 10);
const send = (s: GameState, load: Load) => apply(data, s, { do: 'launch', world: 'mars', load });

describe('launching', () => {
  test('only works while the window is open, and only once', () => {
    expect(whyNot(data, rich(), { do: 'launch', world: 'mars', load: { settler: 1 } })).toMatch(/window is closed/);
    const s = send(atWindow(), { settler: 1 });
    expect(whyNot(data, s, { do: 'launch', world: 'mars', load: { settler: 1 } })).toMatch(/already left/);
  });
  test('the weight limit is real: 51 tonnes needs a second ship, which the first flight cannot have', () => {
    const s = atWindow();
    expect(whyNot(data, s, { do: 'launch', world: 'mars', load: { spareParts: 50 } })).toBeNull();
    expect(whyNot(data, s, { do: 'launch', world: 'mars', load: { spareParts: 51 } })).toMatch(/needs 2 ships/);
  });
  test('refuses negative, broken and empty loads', () => {
    const s = atWindow();
    for (const load of [{ settler: -1 }, { settler: 0.5 }, {}] as Load[]) expect(whyNot(data, s, { do: 'launch', world: 'mars', load })).not.toBeNull();
  });
  test('costs exactly the ships plus the cargo, and lands seven months later', () => {
    let s = atWindow();
    const load = { settler: 4, reactor: 1, lifeSupportUnit: 1, packedFood: 8 };
    const after = send(s, load);
    expect(s.cash - after.cash).toBeCloseTo(flightPrice(data, mars, load));
    s = until(after, 16);
    expect(s.colonies.mars.people).toBe(0);
    s = until(s, 17);
    expect(s.colonies.mars.people).toBe(4);
    expect(s.flights).toHaveLength(0);
  });
  test('cargo is shared out without losing or inventing anything', () => {
    const load = { settler: 9, reactor: 3, lifeSupportUnit: 2, packedFood: 31, spareParts: 12 };
    const ships = dealToShips(data, load, 3);
    for (const [id, n] of Object.entries(load)) expect(ships.reduce((t, l) => t + (l[id] ?? 0), 0)).toBe(n);
    const weights = ships.map(l => loadTonnes(data, l));
    expect(Math.max(...weights) - Math.min(...weights)).toBeLessThanOrEqual(3);
  });
});

describe('Pack the essentials', () => {
  test('fits four people and their supplies on the first ship', () => {
    const load = packEssentials(data, atWindow(), mars, { settler: 4 });
    expect(loadTonnes(data, load)).toBeLessThanOrEqual(50);
    const s = until(send(atWindow(), load), 43); // the earliest the second ship could land
    expect(s.colonies.mars.people).toBe(4);
  });
  test('never changes the people or factories you chose, and gives the same answer twice', () => {
    const s = atWindow();
    const once = packEssentials(data, s, mars, { settler: 4 });
    expect(once.settler).toBe(4);
    expect(packEssentials(data, s, mars, once)).toEqual(once);
  });
});

describe('the key screen', () => {
  const landed = until(send(atWindow(), packEssentials(data, atWindow(), mars, { settler: 4 })), 18);
  test('a new colony gets everything from Earth', () => {
    const plan = planMonth(data, landed.colonies.mars, landed.month);
    for (const g of data.goods) expect(percentFromEarth(plan.flows[g.id]), g.name).toBe(100);
  });
  test('the parts of every bar add up to the full need, every month', () => {
    let s = landed;
    for (let i = 0; i < 90 && !s.outcome; i++) {
      for (const f of Object.values(planMonth(data, s.colonies.mars, s.month).flows)) expect(f.made + f.ownStore + f.earth + f.missing).toBeCloseTo(f.need, 2);
      s = advance(data, { ...s, cash: 5000 });
    }
  });
  test('with no accidents, the date it gives for food is the month food really runs out', () => {
    const { runsOut } = lookAhead(data, mars, landed.colonies.mars, landed.month);
    let s = landed;
    while (planMonth(data, s.colonies.mars, s.month).flows.food.missing === 0) s = advance(data, { ...s, cash: 5000 });
    expect(s.month).toBe(runsOut.food);
  });
});

describe('dying', () => {
  test('nobody dies in the first two hungry months, then a quarter of the hungry die each month', () => {
    let s = until(send(atWindow(), { settler: 8, reactor: 1, lifeSupportUnit: 1 }), 17);
    s = advance(data, s);
    s = advance(data, s);
    expect(s.colonies.mars.people).toBe(8);
    s = advance(data, s);
    expect(s.colonies.mars.people).toBe(6);
  });
  test('without air people die at once, and when the last one dies the game is lost', () => {
    let s = until(send(atWindow(), { settler: 2, packedFood: 8 }), 17); // six months of air each, no life support
    s = until(s, 23);
    expect(s.colonies.mars.people).toBe(2);
    s = advance(data, s);
    expect(s.outcome?.kind).toBe('colonyDied');
  });
  test('sending no people is not losing', () => {
    const s = until(send(atWindow(), { reactor: 1 }), 30);
    expect(s.outcome).toBeNull();
  });
});
