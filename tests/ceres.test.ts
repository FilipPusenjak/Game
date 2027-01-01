import { describe, expect, test } from 'vitest';
import {
  advance, apply, cardOf, docksOn, explorersOn, gameData as data, isOpen, newGame, nextFar, nextWindow, openOld, outbound, peopleToSpare, placeAll, planMonth, rowsNow, rulesFor, voyagePlan, whyNot, windowOpen,
  withTowns, worldOf, type Action, type GameData, type GameState, type Machine,
} from '../src/sim';
import { calm, colony, FULL, go, town } from './helpers';

const PORT = { habitat: 2, waterPlant: 2, reactor: 4, iceWorks: 2, gravityWheel: 1, dock: 1, explorer: 1 };
/** A month in which the Ceres window is open, some time after the Mars test. */
const WINDOW = nextWindow(worldOf(data, 'ceres'), 200);

/** No explorer is lost, on top of the other calm rules. */
const still: GameData = structuredClone(calm);
still.solarSystem.places.forEach(p => p.trip && (p.trip.risk = 0));

/** A company that has passed the Mars test, with a strong town there. */
const passed = (month = WINDOW, people = 80, d: GameData = still): GameState => {
  const s = town(people, 'a', d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  s.month = month;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
/** The same company with a port on Ceres. */
const port = (people = 20, list: Record<string, number> = PORT, fuel = 300, month = WINDOW + 1, d: GameData = still): GameState => {
  const s = passed(month, 80, d);
  const rules = withTowns(d, s);
  const machines: Machine[] = Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `ceres/${cargo}/${i + 1}`, cargo, arrived: month - 3, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null })));
  const c = s.colonies.ceres;
  s.colonies.ceres = { ...c, people, machines, flightsSent: 1, stores: { ...c.stores, air: { earth: 0, local: 200 }, food: { earth: 0, local: 200 }, parts: { earth: 0, local: 5 } }, materials: { ...c.materials, fuel } };
  placeAll(rules, worldOf(rules, 'ceres'), s.colonies.ceres);
  return s;
};
const plan = (d: GameData, s: GameState) => planMonth(rulesFor(d, s, 'ceres'), s.colonies.ceres, s.month);
const voyage = (to: string, way = 'robotsOnly'): Action => ({ do: 'voyage', world: 'ceres', to, way });
const FIRST = { settler: 8, habitat: 1, reactor: 1 };

describe('the way to Ceres', () => {
  test('is closed until Mars has passed its test', () => {
    const before = town(80, 'a', still);
    expect(isOpen(worldOf(withTowns(still, before), 'ceres'))).toBe(false);
    before.month = WINDOW;
    expect(whyNot(still, before, { do: 'launch', world: 'ceres', ships: [{ design: 1, load: FIRST }] })).not.toBeNull();
    const after = passed();
    expect(isOpen(worldOf(withTowns(still, after), 'ceres'))).toBe(true);
    expect(windowOpen(worldOf(data, 'ceres'), WINDOW)).toBe(true);
    expect(whyNot(still, after, { do: 'launch', world: 'ceres', ships: [{ design: 1, load: FIRST }] })).toBeNull();
    expect(whyNot(still, { ...after, month: WINDOW + 1 }, { do: 'launch', world: 'ceres', ships: [{ design: 1, load: FIRST }] })).not.toBeNull();
  });
  test('its people leave Mars, and some always stay there', () => {
    const s = passed();
    const free = peopleToSpare(withTowns(still, s), s, 'mars');
    const after = apply(still, s, { do: 'launch', world: 'ceres', ships: [{ design: 1, load: FIRST }] });
    expect(after.colonies.mars.people).toBe(72);
    expect(after.flights.at(-1)!.world).toBe('ceres');
    expect(free).toBe(80 - still.settings.towns.stay);
    const few = passed(WINDOW, still.settings.towns.stay + 7);
    expect(whyNot(still, few, { do: 'launch', world: 'ceres', ships: [{ design: 1, load: FIRST }] })).toMatch(/7/);
  });
  test('the clock and the screen know whose window is next', () => {
    const all = withTowns(still, passed());
    for (const month of [200, 210, 220, 230]) {
      const next = nextFar(all, month);
      expect(next.month).toBe(Math.min(nextWindow(all.worlds[0], month), nextWindow(worldOf(all, 'ceres'), month)));
    }
    expect(nextFar(withTowns(still, newGame(still, 'a')), 60).world.id).toBe('mars');
  });
  test('ideas for Ceres are hidden until then', () => {
    const rows = (s: GameState) => rowsNow(withTowns(still, s), s).length;
    expect(rows(newGame(still, 'a'))).toBe(6);
    expect(rows(passed())).toBe(10); // and those for metals, trade and guests
  });
  test('a game saved before Ceres existed gets an empty Ceres', () => {
    const old = passed() as Partial<GameState> & GameState;
    const { ceres: _, ...others } = old.colonies;
    const saved = JSON.parse(JSON.stringify({ ...old, colonies: others, voyages: undefined, reached: undefined }));
    const s = openOld(still, saved);
    expect(s.colonies.ceres.people).toBe(0);
    expect([s.voyages, s.reached]).toEqual([[], {}]);
    expect(advance(still, s).month).toBe(s.month + 1);
  });
});

describe('the job of Ceres', () => {
  test('nothing grows there: no greenhouse, no lab, no school, no solar field', () => {
    for (const id of ['greenhouse', 'solarField', 'lab', 'schoolHouse', 'rover', 'workshop', 'steelworks']) expect(data.cargo.find(c => c.id === id)!.onlyTo).not.toContain('ceres');
  });
  test('every place on the map has a job of its own, a treasure and a problem', () => {
    const { places } = data.solarSystem;
    expect(new Set(places.map(p => p.job)).size).toBe(places.length);
    for (const p of places) expect([p.job, p.note, p.treasure, p.problem].every(x => x.length > 5)).toBe(true);
  });
  test('ice becomes fuel, docks sell it, and a dock without fuel stands still', () => {
    const s = port();
    const next = advance(still, s);
    const made = plan(still, s).running.reduce((n, m) => n + (rulesFor(still, s, 'ceres').cargo.find(c => c.id === m.cargo)!.digs?.fuel ?? 0), 0);
    expect(made).toBeGreaterThan(0);
    expect(next.colonies.ceres.materials.fuel).toBeGreaterThan(0);
    const dry = port(20, { ...PORT, iceWorks: 0 }, 0);
    expect(plan(still, dry).idle.filter(i => i.why === 'empty').map(i => i.machine.cargo)).toEqual(['dock']);
    expect(docksOn(withTowns(still, dry), dry, 'ceres').all).toBe(0);
    expect(whyNot(still, dry, voyage('venus'))).toMatch(/no dock is working/);
  });
  test('food comes from Mars while Mars has some to spare, and from Earth for more money if not', () => {
    const hungry = (s: GameState): GameState => ({ ...s, colonies: { ...s.colonies, ceres: { ...s.colonies.ceres, stores: { ...s.colonies.ceres.stores, food: { earth: 0, local: 0 } } } } });
    const rich = hungry(port());
    rich.colonies.mars.stores.food = { earth: 0, local: 2000 };
    const fed = advance(still, rich);
    expect(fed.colonies.ceres.freight?.food).toBe(1);
    const poor = hungry(port());
    poor.colonies.mars = { ...poor.colonies.mars, machines: poor.colonies.mars.machines.filter(m => m.cargo !== 'greenhouse') };
    const bought = advance(still, poor);
    expect(bought.colonies.ceres.freight?.food ?? 0).toBe(0);
    expect(bought.colonies.ceres.people).toBe(20);
    expect(fed.cash).toBeGreaterThan(bought.cash);
  });
  test('a port that dies does not end the game', () => {
    const s = port(6, { habitat: 1 }, 0);
    s.cash = -50;
    s.colonies.ceres.stores = Object.fromEntries(data.goods.map(g => [g.id, { earth: 0, local: 0 }]));
    const after = go(still, { ...s, cash: -50 }, 2);
    expect(after.colonies.ceres.people).toBe(0);
    expect(after.outcome).toBeNull();
  });
});

describe('explorers', () => {
  test('need a dock, a ship, fuel, money and people who can be spared', () => {
    const d = still;
    expect(whyNot(d, port(), voyage('venus'))).toBeNull();
    expect(whyNot(d, port(), voyage('mars'))).toMatch(/Nobody can fly/);
    expect(whyNot(d, port(20, { ...PORT, explorer: 0 }), voyage('venus'))).toMatch(/No explorer ship/);
    expect(whyNot(d, port(20, PORT, 10), voyage('venus'))).toMatch(/fuel/);
    expect(whyNot(d, { ...port(), cash: 1 }, voyage('venus'))).toMatch(/costs/);
    const few = port(d.solarSystem.ways.find(w => w.people > 0)!.people + d.settings.voyages.stay - 1, { habitat: 1, reactor: 3, dock: 1, explorer: 1 });
    expect(whyNot(d, few, voyage('venus', 'crewOfSix'))).toMatch(/must stay/);
  });
  test('the ship leaves the map, keeps a dock busy, and robots stay where they land', () => {
    const s = port();
    const all = withTowns(still, s);
    const p = voyagePlan(all, s, 'ceres', 'venus', 'robotsOnly')!;
    const sent = apply(still, s, voyage('venus'));
    expect(explorersOn(all, sent, 'ceres')).toHaveLength(0);
    expect(sent.colonies.ceres.materials.fuel).toBe(300 - p.uses.fuel);
    expect(docksOn(all, sent, 'ceres')).toEqual({ all: 1, free: 0 });
    expect(whyNot(still, sent, voyage('venus'))).toMatch(/on its way/);
    expect(whyNot(still, sent, voyage('mercury'))).toMatch(/another explorer/);
    const there = go(still, sent, p.months);
    expect(there.reached.venus).toBe(s.month + p.months);
    expect(there.voyages).toEqual([]);
    expect(there.colonies.ceres.people).toBe(20);
    expect(cardOf(all, there.card!.id).id).toBe(data.solarSystem.places.find(x => x.id === 'venus')!.trip!.card);
    expect(there.science.points).toBeGreaterThan(sent.science.points + p.science);
    expect(whyNot(still, there, voyage('venus'))).toMatch(/have been there/);
  });
  test('six people come home with their ship, and find twice as much', () => {
    const s = port();
    const all = withTowns(still, s);
    const crew = voyagePlan(all, s, 'ceres', 'venus', 'crewOfSix')!;
    expect(crew.science).toBeGreaterThan(voyagePlan(all, s, 'ceres', 'venus', 'robotsOnly')!.science);
    let g = apply(still, s, voyage('venus', 'crewOfSix'));
    expect(g.colonies.ceres.people).toBe(14);
    g = go(still, g, crew.months);
    expect(outbound(g)).toEqual([]);
    expect(g.voyages).toHaveLength(1);
    g = go(still, { ...g, card: null }, crew.months);
    expect(g.voyages).toEqual([]);
    expect(g.colonies.ceres.people).toBe(20);
    expect(explorersOn(all, g, 'ceres')).toHaveLength(1);
  });
  test('a lost explorer takes its people with it, and the world stays unknown', () => {
    const sure = structuredClone(still);
    sure.solarSystem.places.forEach(p => p.trip && (p.trip.risk = 1000));
    const s = port(20, PORT, 300, WINDOW + 1, sure);
    const sent = apply(sure, s, voyage('venus', 'crewOfSix'));
    const after = go(sure, sent, voyagePlan(withTowns(sure, s), s, 'ceres', 'venus', 'crewOfSix')!.months);
    expect(after.reached).toEqual({});
    expect(after.voyages).toEqual([]);
    expect(after.colonies.ceres).toMatchObject({ people: 14, deaths: 6 });
    expect(after.investors.confidence).toBeLessThan(go(sure, sent, after.month - sent.month - 1).investors.confidence);
    expect(whyNot(sure, { ...after, colonies: { ...after.colonies, ceres: port().colonies.ceres } }, voyage('venus'))).toBeNull();
  });
  test('farther worlds take longer, more fuel and more courage', () => {
    const trips = data.solarSystem.places.flatMap(p => (p.trip ? [p.trip] : [])).sort((a, b) => a.months - b.months);
    expect(trips.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < trips.length; i++) for (const key of ['risk', 'confidence'] as const) expect(trips[i][key]).toBeGreaterThanOrEqual(trips[i - 1][key]);
    expect(trips.at(-1)!.uses.fuel).toBeGreaterThan(trips[0].uses.fuel);
  });
});

test('a strong Mars gives, and keeps what it needs itself', () => {
  const s = port();
  s.colonies.mars = { ...colony(80, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 }, FULL, still), flightsSent: 7 };
  const after = go(still, s, 12);
  expect(after.colonies.mars.people).toBe(80);
  expect(after.colonies.ceres.people).toBe(20);
});
