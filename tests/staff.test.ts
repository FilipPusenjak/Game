// Who gets workers first, the crew of the rocket yard, and spare parts that reach whatever is broken.
import { describe, expect, test } from 'vitest';
import { advance, apply, gameData, newGame, nextWindow, packSupplies, planMonth, rulesFor, whyNot, worldOf, yardsOn, yardsThen, type GameData, type GameState } from '../src/sim';
import { calm, change, crate, FULL, go, town } from './helpers';

const mars = worldOf(calm, 'mars');
const opens = nextWindow(mars, 192);

/** A Moon crew with these buildings, a full store and enough power. */
function moonTown(people: number, list: Record<string, number>, month = opens, d: GameData = calm): GameState {
  const s = { ...town(110, 'a', d), month, cash: 5000 };
  const c = s.colonies.moon;
  c.people = people;
  c.machines = Object.entries({ habitat: 3, reactor: 3, ...list }).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ ...crate(cargo, i + 1), id: `moon/${cargo}/${i + 1}`, arrived: month - 1 })));
  c.machines.forEach((m, i) => (m.spot = i));
  c.materials = { metal: 200, fuel: 200, kits: 0 };
  for (const g of d.goods) c.stores[g.id] = { earth: g.id === 'parts' ? 5 : 100, local: 0 };
  return s;
}
const planOf = (s: GameState, id: string, d: GameData = calm) => planMonth(rulesFor(d, s, id), s.colonies[id], s.month);
const runs = (s: GameState, id: string, machine: string, d: GameData = calm) => planOf(s, id, d).running.some(m => m.id === machine);
const staff = (s: GameState, machine: string, wish: 'first' | 'rest' | null, world = 'moon') => apply(calm, s, { do: 'staff', world, machine, wish });

describe('the crew of the rocket yard', () => {
  const busy = { moonHotel: 3, moonMine: 2, fuelWorks: 2, rocketYard: 1 };
  test('comes by itself in the month a ship can leave', () => {
    const s = moonTown(10, busy);
    expect(runs(s, 'moon', 'moon/rocketYard/1')).toBe(true);
    expect(yardsOn(calm, s, 'moon')).toHaveLength(1);
  });
  test('works elsewhere in every other month, and nobody calls the yard short of people', () => {
    const s = moonTown(14, busy, opens - 3);
    const plan = planOf(s, 'moon');
    expect(plan.idle.find(i => i.machine.cargo === 'rocketYard')!.why).toBe('spare');
    expect(plan.running.filter(m => m.cargo === 'moonMine').length).toBeGreaterThan(0);
    expect(yardsThen(calm, s, 'moon', opens).working).toHaveLength(1);
  });
  test('a yard that cannot build says exactly why', () => {
    const say = (s: GameState) => whyNot(calm, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load: { settler: 1 }, from: 'moon' }] });
    expect(say(moonTown(3, busy))).toMatch(/has no crew/);
    expect(say(staff(moonTown(12, busy), 'moon/rocketYard/1', 'rest'))).toMatch(/is resting, because you asked/);
    const broken = moonTown(12, busy);
    broken.colonies.moon.machines.find(m => m.cargo === 'rocketYard')!.repair = { tonnes: 3, months: 4 };
    expect(say(broken)).toMatch(/is broken/);
  });
});

describe('the player says who comes first', () => {
  const tight = { moonHotel: 4, moonMine: 1, lab: 1 };
  test('a building put first in line gets its crew before all others', () => {
    const s = moonTown(8, tight, opens - 3);
    expect(runs(s, 'moon', 'moon/moonMine/1')).toBe(false);
    const after = staff(s, 'moon/moonMine/1', 'first');
    expect(runs(after, 'moon', 'moon/moonMine/1')).toBe(true);
    expect(runs(staff(after, 'moon/moonMine/1', null), 'moon', 'moon/moonMine/1')).toBe(false);
  });
  test('a mayor digs what the next ship needs before anything else', () => {
    const minded = structuredClone(calm);
    minded.settings.work.shipsFirst = 1;
    const s = moonTown(12, { moonHotel: 6, fuelWorks: 1, rocketYard: 1 }, opens - 3);
    s.colonies.moon.materials = { ...s.colonies.moon.materials, metal: 400, fuel: 0 };
    expect(runs(s, 'moon', 'moon/fuelWorks/1')).toBe(false);
    expect(runs(s, 'moon', 'moon/fuelWorks/1', minded)).toBe(true);
    s.colonies.moon.materials.fuel = 400;
    expect(planOf(s, 'moon', minded).running.map(m => m.id)).toEqual(planOf(s, 'moon').running.map(m => m.id));
  });
  test('a building at rest leaves its crew to the others, uses nothing and never breaks', () => {
    const wild = structuredClone(calm);
    wild.settings.breakdowns.percentEachMonth = 100;
    const s = staff(moonTown(8, tight, opens - 3), 'moon/moonHotel/1', 'rest');
    expect(planOf(s, 'moon').idle.find(i => i.machine.id === 'moon/moonHotel/1')!.why).toBe('resting');
    const rested = staff(moonTown(8, tight, opens - 3), 'moon/moonMine/1', 'rest');
    const later = go(wild, rested, 3);
    expect(later.colonies.moon.machines.find(m => m.id === 'moon/moonMine/1')!.repair).toBeNull();
  });
  test('air and food for everybody still come before it', () => {
    const s = town(110, 'a', calm, { habitat: 9, waterPlant: 8, greenhouse: 6, reactor: 4, lab: 12 }, { ...FULL, air: [0, 0], food: [0, 0] });
    let after = s;
    for (const m of s.colonies.mars.machines) if (m.cargo === 'lab') after = staff(after, m.id, 'first', 'mars');
    const [before, now] = [planOf(s, 'mars'), planOf(after, 'mars')];
    for (const good of ['air', 'food']) expect(now.flows[good].missing).toBeLessThanOrEqual(before.flows[good].missing);
    expect(now.running.filter(m => m.cargo === 'lab').length).toBeGreaterThanOrEqual(before.running.filter(m => m.cargo === 'lab').length);
  });
  test('homes cannot rest, and crates have nobody to ask for', () => {
    const s = moonTown(8, { undergroundHomes: 1, moonMine: 1 });
    expect(whyNot(calm, s, { do: 'staff', world: 'moon', machine: 'moon/undergroundHomes/1', wish: 'rest' })).toMatch(/People live there/);
    expect(whyNot(calm, s, { do: 'staff', world: 'moon', machine: 'moon/habitat/1', wish: 'first' })).toMatch(/needs nobody/);
    expect(whyNot(calm, s, { do: 'staff', world: 'moon', machine: 'moon/nothing/1', wish: 'first' })).toMatch(/no such building/);
    s.colonies.moon.machines.find(m => m.cargo === 'moonMine')!.spot = null;
    expect(whyNot(calm, s, { do: 'staff', world: 'moon', machine: 'moon/moonMine/1', wish: 'first' })).toMatch(/crate/);
  });
});

describe('spare parts reach whatever is broken', () => {
  const { serious } = gameData.settings.breakdowns;
  const smash = (s: GameState, n: number) => {
    s.colonies.moon.machines.filter(m => m.cargo !== 'habitat').slice(0, n).forEach(m => (m.repair = { tonnes: serious.tonnes, months: serious.monthsOutHigh }));
    return s;
  };
  test('on the Moon every serious breakdown is mended in the end, however many there are', () => {
    // The store held 3 t, daily wear took a little, and a serious repair needs 3 t. So it never began.
    const s = smash(moonTown(12, { moonHotel: 4, moonMine: 3, fuelWorks: 2 }, opens - 10), 8);
    const later = go(calm, s, serious.monthsOutHigh + 3);
    expect(later.colonies.moon.machines.filter(m => m.repair)).toEqual([]);
  });
  test('even when the store is full of parts made there, because a quarter must come from Earth', () => {
    const s = smash(moonTown(12, { moonHotel: 4 }, opens - 10), 3);
    s.colonies.moon.stores.parts = { earth: 0, local: worldOf(calm, 'moon').stores.parts };
    const strict = { ...s, tech: { ...s.tech, done: [] } };
    expect(go(calm, strict, serious.monthsOutHigh + 3).colonies.moon.machines.filter(m => m.repair)).toEqual([]);
  });
  test('room that would fly empty is filled with more spare parts, and food is never pushed out', () => {
    const s: GameState = { ...newGame(gameData, 'a'), month: 10 };
    const tight = change(d => delete d.goods.find(g => g.id === 'parts')!.packUpTo);
    const plans = [{ design: 1, load: { settler: 3, habitat: 1, reactor: 1 } }];
    const [more, less] = [gameData, tight].map(d => packSupplies(d, s, worldOf(d, 'mars'), plans, 'afterNext'));
    expect(more.packed.spareParts).toBeGreaterThan(less.packed.spareParts);
    expect(more.packed.packedFood).toBe(less.packed.packedFood);
    expect(more.wanted).toEqual(less.wanted);
    expect(whyNot(gameData, s, { do: 'launch', world: 'mars', ships: more.ships })).toBeNull();
  });
  test('nothing comes while the company has no money', () => {
    const s = smash({ ...moonTown(12, { moonHotel: 4 }, opens - 10), cash: -5000 }, 3);
    s.colonies.moon.stores.parts = { earth: 0, local: 0 };
    expect(advance(calm, s).colonies.moon.machines.filter(m => m.repair && m.repair.tonnes > 0)).toHaveLength(3);
  });
});
