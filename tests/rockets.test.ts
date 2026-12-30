// Rockets made of parts, loading them, and the supplies that pack themselves.
import { describe, expect, test } from 'vitest';
import { advance, apply, forecast, gameData as data, loadTonnes, newGame, nextWindow, packSupplies, placeAll, rocketStats, whyNot, worldOf, worstLoss, type GameState, type ShipPlan } from '../src/sim';
import { calm, change, colony, go } from './helpers';

const mars = worldOf(data, 'mars');
const PELICAN = data.settings.rocket.firstDesigns[1].build;
const at = (month: number, luck = 'a'): GameState => ({ ...newGame(data, luck), month, cash: 5000 });
const pads = (s: GameState, n = 4): GameState => ({ ...s, pads: Array.from({ length: n }, (_, i) => ({ id: i + 1, readyMonth: 1, job: null })) });
const FIRST: ShipPlan = { design: 1, load: { settler: 5, habitat: 1, airMaker: 1, reactor: 1, packedFood: 9, spareParts: 4 } };
const send = (s: GameState, ships: ShipPlan[], d = data) => apply(d, s, { do: 'launch', world: 'mars', ships });

describe('rockets', () => {
  test('a stronger engine lifts more, and heavy parts take room', () => {
    const s = newGame(data, 'a');
    const base = rocketStats(data, s, PELICAN);
    expect(rocketStats(data, s, { ...PELICAN, engines: 'hydrogen' }).carries).toBeGreaterThan(base.carries);
    expect(rocketStats(data, s, { ...PELICAN, engines: 'kerosene' }).carries).toBeLessThan(base.carries);
    expect(rocketStats(data, s, { ...PELICAN, legs: 'noLegs' }).can).not.toContain('legs');
  });
  test('parts that have never flown are riskier, and get safer with each flight', () => {
    const risk = (flown: number) => rocketStats(data, { ...newGame(data, 'a'), flown: Object.fromEntries(data.rocketParts.map(p => [p.id, flown])) }, PELICAN).landRisk;
    expect(risk(0)).toBeGreaterThan(risk(1));
    expect(risk(1)).toBeGreaterThan(risk(2));
    expect(risk(9)).toBeLessThanOrEqual(6);
  });
  test('a design needs a name and one part in each place, and only so many are kept', () => {
    let s = newGame(data, 'a');
    const mine = { do: 'design' as const, id: 3, name: 'Stork', paint: 2, build: PELICAN };
    expect(whyNot(data, s, { ...mine, name: '  ' })).toMatch(/name/);
    expect(whyNot(data, s, { ...mine, build: { ...PELICAN, nose: 'longTank' } })).toMatch(/not available/);
    for (let id = 3; id <= data.settings.rocket.mostDesigns; id++) s = apply(data, s, { ...mine, id });
    expect(whyNot(data, s, { ...mine, id: 99 })).toMatch(/You can keep/);
    s = apply(data, s, { ...mine, name: 'Crane' });
    expect(s.designs.find(d => d.id === 3)!.name).toBe('Crane');
  });
});

test('the rocket you drew stands on the landing site after it lands', () => {
  let s = pads(at(10));
  s = apply(calm, s, { do: 'design', id: 3, name: 'Stork', paint: 4, build: s.designs[0].build });
  expect(s.colonies.mars.parked).toBeNull();
  s = go(calm, send(s, [{ ...FIRST, design: 3 }], calm), 7);
  expect(s.colonies.mars.parked).toMatchObject({ paint: 4, build: s.designs[0].build });
});

describe('loading for Mars', () => {
  test('the ship must be able to land, and big things and people need the right nose', () => {
    let s = pads(at(10));
    s = apply(data, s, { do: 'design', id: 3, name: 'No legs', paint: 1, build: { ...PELICAN, legs: 'noLegs' } });
    expect(whyNot(data, s, { do: 'launch', world: 'mars', ships: [{ design: 3, load: { spareParts: 1 } }] })).toMatch(/legs/i);
    expect(whyNot(data, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load: { waterPlant: 1 } }] })).toMatch(/wide|big/i);
    expect(whyNot(data, s, { do: 'launch', world: 'mars', ships: [{ design: 2, load: { settler: 1 } }] })).toMatch(/seat/i);
    expect(whyNot(data, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load: { reactor: 9 } }] })).toMatch(/t/);
    expect(whyNot(data, s, { do: 'launch', world: 'mars', ships: [] })).toBeTruthy();
    expect(whyNot(data, pads(at(11)), { do: 'launch', world: 'mars', ships: [FIRST] })).toMatch(/window/i);
  });
  test('each ship uses a pad, is paid for at once, and lands seven months later as crates', () => {
    const before = pads(at(10));
    let s = send(before, [FIRST]);
    expect(s.pads.filter(p => p.job).length).toBe(1);
    expect(before.cash - s.cash).toBeGreaterThan(60);
    s = go(calm, s, 7);
    expect(s.colonies.mars.people).toBe(5);
    expect(s.colonies.mars.machines.map(m => [m.cargo, m.spot])).toEqual([['habitat', null], ['airMaker', null], ['reactor', null]]);
  });
  test('the first ship always lands, and a later one can be lost with everyone on board', () => {
    const allLost = change(d => d.rocketParts.forEach(p => (p.landRisk = 100)));
    allLost.settings.breakdowns.percentEachMonth = 0;
    let s = go(allLost, send(pads(at(10)), [FIRST], allLost), 7);
    placeAll(allLost, mars, s.colonies.mars);
    expect(s.colonies.mars.people).toBe(5);
    s = { ...pads(s), cash: 5000, month: 36 };
    s = go(allLost, send(s, [{ design: 1, load: { settler: 3, packedFood: 4 } }], allLost), 7);
    expect(s.colonies.mars.deaths).toBeGreaterThanOrEqual(3);
    expect(s.news.some(n => /3 people died/.test(n.text))).toBe(true);
  });
  test('ships are lost about as often as the launch screen says', () => {
    let lost = 0;
    let said = 0;
    for (let i = 0; i < 800; i++) {
      let s = pads(at(36, `y${i}`));
      s.colonies.mars.flightsSent = 1;
      s = send(s, [{ design: 2, load: { spareParts: 1 } }]);
      said = s.flights[0].ships[0].risk;
      s = advance(data, { ...s, month: 42 });
      if (s.news.some(n => /was lost/.test(n.title))) lost++;
    }
    expect(Math.abs((100 * lost) / 800 - said)).toBeLessThan(3);
  });
});

describe('supplies pack themselves', () => {
  test('a first camp gets enough food to reach the next ship, and more if you ask to outlast a lost one', () => {
    const s = pads(at(10));
    const plan: ShipPlan[] = [{ design: 1, load: { settler: 6, habitat: 1, airMaker: 1, reactor: 1 } }];
    const help = nextWindow(mars, 11) + mars.travelMonths;
    const food = (cover: 'next' | 'afterNext') => packSupplies(data, s, mars, plan, cover).wanted.packedFood * 30;
    expect(food('next')).toBeGreaterThanOrEqual(6 * (help - 17));
    expect(food('next')).toBeLessThan(6 * (help - 17) + 90);
    expect(food('afterNext')).toBeGreaterThan(food('next') + 6 * 20);
  });
  test('a store full of parts made on Mars still gets the parts that only Earth makes', () => {
    const s = pads(at(114));
    s.colonies.mars = { ...colony(100, { habitat: 8, waterPlant: 4, greenhouse: 5, solarField: 4, reactor: 3, workshop: 2 }, { food: [0, 1200], air: [300, 0], parts: [1, 59] }), flightsSent: 4 };
    for (const m of s.colonies.mars.machines) m.arrived = 90;
    const { ships, packed } = packSupplies(data, s, mars, [{ design: 1, load: { settler: 5 } }]);
    expect(packed.spareParts).toBeGreaterThan(2);
    const after = go(calm, send(s, ships), 7);
    expect(after.colonies.mars.stores.parts.earth).toBeGreaterThan(2);
  });
  test('supplies never overload a ship, and are shared between ships', () => {
    const s = pads(at(36));
    s.colonies.mars = { ...colony(30, { habitat: 3, airMaker: 2, reactor: 1 }, { food: [90, 0], air: [60, 0], parts: [5, 0] }), flightsSent: 1 };
    const { ships } = packSupplies(data, s, mars, [{ design: 1, load: { settler: 10 } }, { design: 1, load: { settler: 10 } }]);
    for (const p of ships) {
      expect(loadTonnes(data, p.load)).toBeLessThanOrEqual(rocketStats(data, s, s.designs[0].build).carries);
      expect(p.load.packedFood).toBeGreaterThan(5);
    }
  });
  test('what the player asked for is kept, and old supplies in the plan are worked out again', () => {
    const { ships } = packSupplies(data, pads(at(10)), mars, [{ design: 1, load: { settler: 4, habitat: 1, packedFood: 40 } }]);
    expect(ships[0].load).toMatchObject({ settler: 4, habitat: 1 });
    expect(ships[0].load.packedFood).toBeLessThan(20);
  });
  test('the warning names what would run out if the worst ship were lost', () => {
    const s = pads(at(36));
    s.colonies.mars = { ...colony(10, { habitat: 1, airMaker: 1, reactor: 1 }, { food: [80, 0], air: [300, 0], parts: [9, 0] }), flightsSent: 1 };
    expect(worstLoss(data, s, mars, [{ design: 1, load: { packedFood: 20 } }])).toMatchObject({ ship: 0, good: 'food' });
    expect(worstLoss(data, pads(at(10)), mars, [FIRST])).toBeNull();
  });
  test('the look ahead keeps its word when nothing goes wrong', () => {
    const s = { ...at(37), pads: [] };
    s.colonies.mars = colony(10, { habitat: 1, airMaker: 1, reactor: 1 }, { food: [80, 0], air: [300, 0], parts: [9, 0] }, calm);
    const says = forecast(calm, s, mars, { flights: [] }).runsOut.food!;
    let g: GameState = s;
    while (!g.news.some(n => /no food/.test(n.title)) && g.month < 90 && !g.outcome) g = advance(calm, g);
    expect(g.news.find(n => /no food/.test(n.title))!.month).toBe(says);
  });
});
