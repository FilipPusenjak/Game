import { describe, expect, test } from 'vitest';
import { advance, apply, colonyMoney, crates, gameData as data, goalNow, goalOf, newGame, researchMonths, rocketStats, rulesFor, whyNot, worldOf, type GameState, type Machine } from '../src/sim';
import { calm, colony, crate, FULL, go, town } from './helpers';

const moon = worldOf(data, 'moon');
const rich = (more: Partial<GameState> = {}): GameState => ({ ...newGame(calm, 'a'), cash: 5000, ...more });
const at = (s: GameState, ground: string) => s.colonies.moon.map.indexOf(ground);
/** Puts buildings straight onto the Moon. */
function build(s: GameState, list: [string, number][], arrived = 1): GameState {
  const machines: Machine[] = list.map(([cargo, spot], i) => ({ ...crate(cargo, i + 1), id: `moon/${cargo}/${i + 1}`, arrived }));
  let next: GameState = { ...s, colonies: { ...s.colonies, moon: { ...s.colonies.moon, machines } } };
  list.forEach(([, spot], i) => (next = apply(calm, next, { do: 'place', world: 'moon', machine: machines[i].id, spot })));
  return next;
}
const carries = (s: GameState) => rocketStats(data, s, s.designs[0].build).carries;

describe('the Moon', () => {
  test('every map has high ground, ice, a landing site and room to build', () => {
    for (let i = 0; i < 40; i++) {
      const { map } = newGame(data, String(i)).colonies.moon;
      expect(map).toHaveLength(20);
      for (const kind of ['highGround', 'iceField', 'landingSite']) expect(map.filter(k => k === kind).length).toBeGreaterThan(0);
      expect(map).not.toContain('metalGround');
    }
  });
  test('a rocket with legs brings a building in one month, any month, as often as you like', () => {
    let s = rich();
    expect(whyNot(calm, s, { do: 'launch', world: 'moon', ships: [{ design: 3, load: { moonHotel: 1 } }] })).toMatch(/legs/);
    s = apply(calm, s, { do: 'buildPad' });
    s = advance(calm, s);
    for (let i = 0; i < 2; i++) s = apply(calm, s, { do: 'launch', world: 'moon', ships: [{ design: 1, load: { moonHotel: 1 } }] });
    s = advance(calm, s);
    expect(crates(s.colonies.moon)).toHaveLength(2);
    expect(s.outcome).toBeNull();
    expect(s.news.at(-1)!.text + s.news.at(-2)!.text).not.toMatch(/0 people/);
  });
  test('people, Mars buildings and a second telescope cannot go', () => {
    const s = build(rich(), [['moonTelescope', at(rich(), 'openGround')]]);
    const why = (load: Record<string, number>) => whyNot(calm, s, { do: 'launch', world: 'moon', ships: [{ design: 1, load }] });
    expect(why({ settler: 2 })).toMatch(/cannot go/);
    expect(why({ greenhouse: 1 })).toMatch(/cannot go/);
    expect(why({ moonTelescope: 1 })).toMatch(/one is enough/);
  });
  test('fuel works help every rocket, and most of all on ice', () => {
    const s = rich();
    const before = carries(s);
    expect(carries(build(s, [['fuelWorks', at(s, 'openGround')]]))).toBe(before + 2);
    expect(carries(build(s, [['fuelWorks', at(s, 'iceField')]]))).toBe(before + 7);
    const both = build(s, [['fuelWorks', at(s, 'iceField')], ['fuelWorks', at(s, 'openGround')]]);
    expect(carries(both)).toBe(before + 9);
  });
  test('hotels earn more with a view, less beside a fuel works, and each one less than the last', () => {
    const s = rich();
    const earns = (list: [string, number][]) => { const g = build(s, list); return colonyMoney(data, moon, g.colonies.moon, 5).income; };
    const open = s.colonies.moon.map.flatMap((k, i) => (k === 'openGround' ? [i] : []));
    const pair = open.flatMap(i => (open.includes(i + 1) && i % 5 < 4 ? [[i, i + 1]] : []))[0];
    expect(earns([['moonHotel', open[0]]])).toBe(2);
    expect(earns([['moonHotel', at(s, 'highGround')]])).toBe(3.5);
    expect(earns([['moonHotel', pair[0]], ['fuelWorks', pair[1]]])).toBe(1.2);
    expect(earns([['moonHotel', at(s, 'highGround')], ['moonHotel', open[0]]])).toBe(5);
  });
  test('the telescope speeds up research, and the test yard helps Mars after a year', () => {
    const s = rich();
    const tech = data.technology[0];
    expect(researchMonths(data, build(s, [['moonTelescope', at(s, 'highGround')]]), tech)).toBe(Math.round(tech.months * 0.7));
    const yard = build(s, [['testYard', at(s, 'openGround')]]);
    const breaks = (g: GameState) => rulesFor(data, g, 'mars').settings.breakdowns.percentEachMonth / data.settings.breakdowns.percentEachMonth;
    expect(breaks({ ...yard, month: 12 })).toBe(1);
    expect(breaks({ ...yard, month: 13 })).toBeLessThan(0.7);
  });
  test('nobody can die there, and it never loses the game', () => {
    const s = go(calm, build(rich(), [['moonHotel', at(rich(), 'openGround')]]), 30);
    expect(s.outcome).toBeNull();
    expect(s.colonies.moon.deaths).toBe(0);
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
