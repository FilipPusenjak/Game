import { describe, expect, test } from 'vitest';
import { advance, apply, bestSpot, billFor, colonyMoney, crates, gameData as data, goalNow, goalOf, newGame, sciencePerMonth, rulesFor, settle, shipStats, whyNot, worldOf, type GameState, type Machine } from '../src/sim';
import { calm, colony, crate, FULL, go, town } from './helpers';

const moon = worldOf(data, 'moon');
const rich = (more: Partial<GameState> = {}): GameState => ({ ...newGame(calm, 'a'), cash: 5000, ...more });
const at = (s: GameState, ground: string) => s.colonies.moon.map.indexOf(ground);
/** A Moon with these people and buildings, each on its own square. */
function build(s: GameState, people: number, list: [string, number][], materials: Record<string, number> = {}): GameState {
  const machines: Machine[] = list.map(([cargo, spot], i) => ({ ...crate(cargo, i + 1), id: `moon/${cargo}/${i + 1}`, spot }));
  const c = { ...s.colonies.moon, people, machines, materials: { ...s.colonies.moon.materials, ...materials } };
  settle(data, moon, c);
  return { ...s, colonies: { ...s.colonies, moon: c } };
}
/** The first squares of open ground, for buildings that do not care. */
const open = (s: GameState) => s.colonies.moon.map.flatMap((k, i) => (k === 'openGround' ? [i] : []));
/** A base with enough beds, power and hands for everything else. */
function base(s: GameState, list: [string, number][], people = 20, materials: Record<string, number> = {}): GameState {
  const taken = new Set(list.map(x => x[1]));
  const free = open(s).filter(i => !taken.has(i));
  return build(s, people, [...list, ['habitat', free[0]], ['habitat', free[1]], ['reactor', free[2]], ['reactor', free[3]]], materials);
}

describe('the Moon', () => {
  test('every map has high ground, ice, metal, a landing site and room to build', () => {
    for (let i = 0; i < 40; i++) {
      const { map } = newGame(data, String(i)).colonies.moon;
      expect(map).toHaveLength(30);
      for (const kind of ['highGround', 'iceField', 'metalGround', 'landingSite']) expect(map.filter(k => k === kind).length, kind).toBeGreaterThan(0);
      expect(map.filter(k => k === 'openGround').length).toBeGreaterThan(9);
    }
  });
  test('the suggested first ship fits, lands after a month, and the crew lives there', () => {
    let s = apply(calm, rich(), { do: 'launch', world: 'moon', ships: [{ design: 1, load: { ...moon.firstShip! } }] });
    s = advance(calm, s);
    expect(s.colonies.moon.people).toBe(7);
    for (const m of crates(s.colonies.moon)) s = apply(calm, s, { do: 'place', world: 'moon', machine: m.id, spot: bestSpot(calm, moon, s.colonies.moon, m.cargo)! });
    s = go(calm, s, 12);
    expect(s.colonies.moon.people).toBe(7);
    expect(s.colonies.moon.materials.fuel).toBeGreaterThan(80);
  });
  test('Mars buildings that make no sense there cannot go, and a second telescope is one too many', () => {
    const s = build(rich(), 0, [['moonTelescope', at(rich(), 'openGround')]]);
    const why = (load: Record<string, number>) => whyNot(calm, s, { do: 'launch', world: 'moon', ships: [{ design: 1, load }] });
    expect(why({ airMaker: 1 })).toMatch(/cannot go/);
    expect(why({ moonTelescope: 1 })).toMatch(/one is enough/);
  });
  test('mines and fuel works do more on the right ground, and need a crew', () => {
    const s = rich();
    const after = (g: GameState) => advance(calm, g).colonies.moon.materials;
    const good = after(base(s, [['moonMine', at(s, 'metalGround')], ['fuelWorks', at(s, 'iceField')]]));
    const poor = after(base(s, [['moonMine', open(s).at(-1)!], ['fuelWorks', open(s).at(-2)!]]));
    expect(good.metal).toBeCloseTo(poor.metal * 2.5, 1);
    expect(good.fuel).toBeCloseTo(poor.fuel * 2.5, 1);
    expect(after(build(s, 0, [['moonMine', at(s, 'metalGround')]])).metal).toBe(0);
  });
  test('a factory turns metal into kits, but leaves what the next ship needs', () => {
    const s = rich();
    const list: [string, number][] = [['moonFactory', open(s).at(-1)!], ['rocketYard', open(s).at(-2)!]];
    const { metal } = data.cargo.find(c => c.id === 'rocketYard')!.port!.uses;
    const rest = advance(calm, base(s, list, 20, { metal: metal + 3 })).colonies.moon.materials;
    expect(rest).toMatchObject({ metal, kits: 3 });
    expect(advance(calm, base(s, list, 20, { metal })).colonies.moon.materials).toMatchObject({ metal, kits: 0 });
  });
  test('the supply line brings what the Moon does not make, and costs less when it makes more', () => {
    const s = rich();
    const cost = (g: GameState) => -(go(calm, g, 4).lastMoney.find(l => l.label === 'Supplies for the Moon')?.amount ?? 0);
    const without = cost(base(s, []));
    const water = cost(base(s, [['waterPlant', at(s, 'iceField')]]));
    expect(without).toBeGreaterThan(1.5);
    expect(water).toBeLessThan(without - 0.8);
    expect(go(calm, base(s, []), 12).colonies.moon.deaths).toBe(0);
  });
  test('without money nothing comes, everyone there dies, and the game goes on', () => {
    let s: GameState = { ...base(rich(), []), cash: -5000 };
    const generous = structuredClone(calm);
    generous.settings.company.bankruptAfterMonthsBelowZero = 99;
    s = go(generous, s, 14);
    expect(s.colonies.moon.people).toBe(0);
    expect(s.colonies.moon.deaths).toBe(20);
    expect(s.outcome).toBeNull();
    expect(s.news.some(n => /Nobody is left on the Moon/.test(n.title))).toBe(true);
  });
  test('hotels earn more with a view, less beside a fuel works, and each one less than the last', () => {
    const s = rich();
    const one = data.cargo.find(c => c.id === 'moonHotel')!.earnsMillions!;
    const earns = (list: [string, number][]) => colonyMoney(data, moon, base(s, list).colonies.moon, 5).income;
    const pair = open(s).flatMap(i => (open(s).includes(i + 1) && i % 6 < 5 ? [[i, i + 1]] : [])).at(-1)!;
    expect(earns([['moonHotel', open(s).at(-1)!]])).toBe(one);
    expect(earns([['moonHotel', at(s, 'highGround')]])).toBeCloseTo(one * 1.75, 1);
    expect(earns([['moonHotel', pair[0]], ['fuelWorks', pair[1]]])).toBeCloseTo(one * 0.6, 1);
    expect(earns([['moonHotel', at(s, 'highGround')], ['moonHotel', open(s).at(-1)!]])).toBeCloseTo(one * 2.5, 1);
  });
  test('the telescope brings science, the test yard helps Mars after a year, and neither works without a crew', () => {
    const s = rich();
    const { thinks } = data.cargo.find(c => c.id === 'moonTelescope')!;
    const more = (g: GameState) => sciencePerMonth(data, g) - sciencePerMonth(data, s);
    expect(more(base(s, [['moonTelescope', at(s, 'highGround')]]))).toBeCloseTo(thinks! * 2, 1);
    expect(more(build(s, 0, [['moonTelescope', at(s, 'highGround')]]))).toBe(0);
    const yard = base(s, [['testYard', open(s).at(-1)!]]);
    const breaks = (g: GameState) => rulesFor(data, g, 'mars').settings.breakdowns.percentEachMonth / data.settings.breakdowns.percentEachMonth;
    expect(breaks({ ...yard, month: 12 })).toBe(1);
    expect(breaks({ ...yard, month: 13 })).toBeLessThan(0.7);
  });
});

describe('ships from the Moon', () => {
  const port = data.cargo.find(c => c.id === 'rocketYard')!.port!;
  const full = { metal: 300, fuel: 300, kits: 100 };
  const yard = (materials: Record<string, number> = full, people = 20, more: Partial<GameState> = {}) => {
    const s = rich({ month: 10, ...more });
    return base(s, [['rocketYard', open(s).at(-1)!]], people, materials);
  };
  const ship = (load: Record<string, number>, from = 'moon') => ({ design: 1, load, ...(from ? { from } : {}) });
  const why = (s: GameState, ...ships: ReturnType<typeof ship>[]) => whyNot(calm, s, { do: 'launch', world: 'mars', ships });

  test('they carry far more, need no launch pad, and use up metal and fuel', () => {
    const s = yard();
    const mars = worldOf(data, 'mars');
    const from = (x?: string) => shipStats(data, s, mars, { design: 1, from: x });
    expect(from('moon').carries).toBeGreaterThan(from().carries * 2.5);
    expect(from('moon').seats).toBeGreaterThan(from().seats * 2);
    const busy = { ...s, pads: [] };
    expect(why(busy, ship({ settler: 3, habitat: 1 }, ''))).toMatch(/pad/);
    const after = apply(calm, busy, { do: 'launch', world: 'mars', ships: [ship({ settler: 3, habitat: 1 })] });
    expect(after.colonies.moon.materials).toMatchObject({ metal: 300 - port.uses.metal, fuel: 300 - port.uses.fuel, kits: 92 });
    expect(after.pads.every(p => !p.job)).toBe(true);
    expect(go(calm, after, 7).colonies.mars.people).toBe(3);
  });
  test('buildings made from kits cost nothing, and the rest is bought and brought up from Earth', () => {
    const s = yard({ ...full, kits: 20 });
    const one = billFor(calm, s, [ship({ greenhouse: 1 })]);
    expect([one.rockets, one.cargo, one.freight, one.uses.moon.kits]).toEqual([0, 0, 0, 14]);
    const two = billFor(calm, s, [ship({ greenhouse: 2 })]);
    expect(two.cargo).toBe(10);
    expect(two.freight).toBeCloseTo(14 * port.freightMillions);
    expect(billFor(calm, s, [ship({ reactor: 1 })]).uses.moon.kits ?? 0).toBe(0);
  });
  test('each yard builds one ship, with enough metal and fuel, a crew and power', () => {
    expect(why(yard(), ship({ settler: 1, habitat: 1 }), ship({ greenhouse: 1 }))).toMatch(/1 working yard/);
    expect(why(yard({ metal: 5, fuel: 300, kits: 0 }), ship({ settler: 1, habitat: 1 }))).toMatch(/metal/);
    expect(why(yard(full, 0), ship({ settler: 1, habitat: 1 }))).toMatch(/no crew/);
    expect(why(rich({ month: 10 }), ship({ settler: 1, habitat: 1 }))).toMatch(/no yard/);
    expect(whyNot(calm, yard(), { do: 'launch', world: 'moon', ships: [ship({ solarField: 1 })] })).toMatch(/where they are going/);
  });
  test('they are held back too during the final test', () => {
    const s = { ...town(), colonies: { ...town().colonies, moon: yard().colonies.moon } };
    const held = apply(data, s, { do: 'hold', world: 'mars' });
    expect(whyNot(data, held, { do: 'launch', world: 'mars', ships: [ship({ greenhouse: 1 })] })).toMatch(/holding every ship back/);
  });
});

describe('goals for investors', () => {
  const asked = () => go(calm, rich(), 19);
  test('three goals come in month 20, and you can take one or none', () => {
    const s = asked();
    expect(s.month).toBe(20);
    expect(s.suggested).toHaveLength(3);
    const taken = apply(calm, s, { do: 'goal', goal: s.suggested[0].id });
    expect(taken.goal).toMatchObject({ id: s.suggested[0].id, due: 46 });
    expect(taken.suggested).toEqual([]);
    expect(whyNot(calm, taken, { do: 'goal', goal: s.suggested[1].id })).toMatch(/already/);
    const none = go(calm, s, 4);
    expect([none.suggested, none.goal]).toEqual([[], null]);
  });
  const promised = (id: string, target: number, from = 0): GameState => ({ ...asked(), suggested: [], goal: { id, target, from, since: 20, due: 46 } });
  test('reaching one brings money and trust, missing one costs trust only', () => {
    const goal = goalOf(calm, 'moreSatellites');
    const met = advance(calm, promised('moreSatellites', 0));
    const free = advance(calm, { ...asked(), suggested: [] });
    expect(met.goal).toBeNull();
    expect(met.cash - free.cash).toBe(goal.rewardMillions);
    expect(met.investors.confidence).toBe(free.investors.confidence + goal.up);
    const s = go(calm, { ...promised('moreSatellites', 99), cash: 1e5 }, 26);
    expect(s.goal).toBeNull();
    expect(s.outcome).toBeNull();
    expect(s.news.map(n => n.title).join()).toMatch(/Goal missed/);
  });
  test('"lose no rocket" is broken at once and kept only at the end', () => {
    const s = promised('safeHands', 0);
    expect(advance(calm, s).goal).not.toBeNull();
    const lost = advance(calm, { ...s, tally: { ...s.tally, rocketsLost: 1 } });
    expect(lost.goal).toBeNull();
    expect(lost.news.at(-1)!.title).toMatch(/missed/);
  });
  test('"% from Earth" goals look at the same number as the key screen', () => {
    const s = { ...rich(), month: 60 };
    s.colonies.mars = colony(20, { habitat: 2, airMaker: 1, reactor: 1 }, FULL);
    expect(goalNow(calm, s, goalOf(calm, 'homeCooking'))).toBe(100);
  });
  test('the final test ends a promise without punishment', () => {
    const s = { ...town(), goal: { id: 'biggerTown', target: 500, from: 110, since: 180, due: 200 } };
    const held = apply(data, s, { do: 'hold', world: 'mars' });
    expect(held.goal).toBeNull();
    expect(held.investors.confidence).toBe(s.investors.confidence);
  });
});
