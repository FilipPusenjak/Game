import { describe, expect, test } from 'vitest';
import { advance, apply, atLevel, fingerprint, fromCode, gameData as data, moodReasons, needsYou, newGame, openOld, peopleOn, placeAll, planMonth, priceOfTown, rulesFor, settlers, toCode, whyNot, withTowns, worldOf, type Action, type GameData, type GameState } from '../src/sim';
import { calm, change, go, town } from './helpers';

const passed = (people = 130, d: GameData = calm, luck = 'a'): GameState => {
  const s = town(people, luck, d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  s.colonies.mars.land = s.colonies.mars.land.map(x => ({ ...x, seen: true }));
  s.month = 193;
  return s;
};
const FAR = 0; // the far corner of the land, four steps from the first town
const begin = (more: Partial<Extract<Action, { do: 'found' }>> = {}): Action => ({ do: 'found', world: 'mars', spot: FAR, name: 'Port Ares', job: null, ...more });
const withTown = (d: GameData = calm, job: string | null = null) => go(d, apply(d, passed(130, d), begin({ job })), 2);

describe('after the final test', () => {
  test('the game goes on, and investors, people and researchers enjoy it', () => {
    const before = town(110, 'a', calm);
    let s = apply(calm, before, { do: 'hold', world: 'mars' });
    for (let i = 0; i < 25; i++) s = advance(calm, s);
    const eve = s;
    s = advance(calm, s);
    expect(s.outcome).toBeNull();
    expect(s.hold).toBeNull();
    expect(s.investors.confidence).toBeGreaterThan(eve.investors.confidence);
    expect(whyNot(calm, s, { do: 'hold', world: 'mars' })).toMatch(/shown already/);
    expect(go(calm, s, 30).month).toBe(248);
  });
  test('an unused window costs nothing any more', () => {
    const s = { ...passed(), month: 218 };
    expect(advance(calm, s).investors.log.some(l => /window/.test(l.why))).toBe(false);
    expect(advance(calm, { ...s, passed: [] }).investors.log.some(l => /window/.test(l.why))).toBe(true);
  });
  test('a dead town hurts, but only the last one ends the game', () => {
    const dying = (moon: number) => {
      const s = passed();
      s.colonies.mars.machines = [];
      for (const g of ['air', 'food', 'parts']) s.colonies.mars.stores[g] = { earth: 0, local: 0 };
      s.colonies.moon.people = moon;
      return advance(calm, s);
    };
    const some = dying(10);
    expect(some.colonies.mars.people).toBe(0);
    expect(some.outcome).toBeNull();
    expect(some.investors.confidence).toBeLessThan(passed().investors.confidence);
    expect(dying(0).outcome).toMatchObject({ kind: 'colonyDied', title: 'Nobody is left away from Earth' });
  });
});

describe('a new town', () => {
  test('needs a passed test, a place that a rover has seen, some distance, people, money and a name', () => {
    const s = passed();
    expect(whyNot(calm, s, begin())).toBeNull();
    expect(whyNot(calm, { ...s, passed: [] }, begin())).toMatch(/final test/);
    const dark = passed();
    dark.colonies.mars.land[FAR] = { ...dark.colonies.mars.land[FAR], seen: false };
    expect(whyNot(calm, dark, begin())).toMatch(/rover/);
    expect(whyNot(calm, s, begin({ spot: 12 }))).toMatch(/town here/);
    expect(whyNot(calm, s, begin({ spot: 11 }))).toMatch(/too close/);
    expect(whyNot(calm, s, begin({ name: ' ' }))).toMatch(/name/);
    expect(whyNot(calm, s, begin({ name: 'mars' }))).toMatch(/taken/);
    expect(whyNot(calm, { ...s, cash: 50 }, begin())).toMatch(/costs/);
    expect(whyNot(calm, passed(40), begin())).toMatch(/must stay/);
    expect(whyNot(calm, s, begin({ job: 'nothing' }))).toMatch(/no such job/);
  });
  test('takes people from the first town, arrives by road, and lives by the same rules', () => {
    const s = apply(calm, passed(), begin());
    expect(s.cash).toBe(passed().cash - priceOfTown(calm, 'mars'));
    expect(s.colonies.mars.people).toBe(118);
    const [{ id }] = s.towns;
    expect(s.colonies[id].people).toBe(0);
    const later = go(calm, s, 2);
    expect(later.colonies[id].people).toBe(12);
    expect(later.colonies[id].machines.length).toBe(4);
    expect(later.news.some(n => n.title === 'Port Ares has its first 12 people')).toBe(true);
    expect(peopleOn(later, 'mars')).toBe(130);
    expect(settlers(withTowns(calm, later), later)).toBe(130);
  });
  test('gets a map that suits the land it stands on', () => {
    const count = (form: string, ground: string) => {
      const s = passed();
      s.colonies.mars.land[FAR] = { ...s.colonies.mars.land[FAR], form };
      const next = apply(calm, s, begin());
      return next.colonies[next.towns[0].id].map.filter(g => g === ground).length;
    };
    expect(count('craters', 'iceField')).toBeGreaterThan(count('flatLand', 'iceField'));
    expect(count('hills', 'metalGround')).toBeGreaterThan(count('craters', 'metalGround'));
    expect(count('canyons', 'warmGround')).toBeGreaterThan(0);
    for (const f of data.exploring.landforms) for (let i = 0; i < 40; i++) {
      const s = passed(130, calm, `map${i}`);
      s.colonies.mars.land[FAR] = { ...s.colonies.mars.land[FAR], form: f.id };
      const next = apply(calm, s, begin());
      const { map } = next.colonies[next.towns[0].id];
      expect(map.length).toBe(f.town!.map.wide * f.town!.map.deep);
      expect(map.filter(g => g === 'landingSite').length).toBe(1);
      expect(map.every(g => data.terrain.some(t => t.id === g))).toBe(true);
    }
  });
  test('ships, buildings and town rules work there as anywhere else', () => {
    const s = { ...withTown(), month: 218 };
    s.pads = [1, 2].map(id => ({ id, readyMonth: 1, job: null }));
    s.flown = Object.fromEntries(data.rocketParts.map(p => [p.id, 9]));
    const [{ id }] = s.towns;
    const crate = s.colonies[id].machines[0];
    const spot = s.colonies[id].map.indexOf('openGround');
    let next = apply(calm, s, { do: 'place', world: id, machine: crate.id, spot });
    expect(next.colonies[id].machines[0].spot).toBe(spot);
    next = apply(calm, next, { do: 'townRule', world: id, rule: 'meals', option: 'feasts' });
    const ship = (world: string): Action => ({ do: 'launch', world, ships: [{ design: 1, load: { spareParts: 2 } }] });
    next = apply(calm, next, ship(id));
    expect(whyNot(calm, next, ship(id))).toMatch(/already left/);
    next = apply(calm, next, ship('mars'));
    next = go(calm, next, worldOf(calm, 'mars').travelMonths);
    expect(next.news.filter(n => /landed in (Port Ares|First Landing)/.test(n.title)).length).toBe(2);
  });
  test('there is room for four, and no two may share a name', () => {
    let s = passed(200);
    for (const [spot, name] of [[0, 'One'], [4, 'Two'], [20, 'Three']] as const) s = apply(calm, s, begin({ spot, name }));
    expect(new Set(s.towns.map(t => t.id)).size).toBe(3);
    expect(whyNot(calm, s, begin({ spot: 24, name: 'Four' }))).toMatch(/room for 4 towns/);
    expect(whyNot(calm, { ...s, towns: s.towns.slice(0, 2) }, begin({ spot: 24, name: 'two' }))).toMatch(/taken/);
  });
});

describe('main jobs', () => {
  test('change only their own town', () => {
    const s = withTown(calm, 'foodTown');
    const [{ id }] = s.towns;
    const food = (world: string) => rulesFor(calm, s, world).cargo.find(c => c.id === 'greenhouse')!.makes!.food;
    expect(food(id)).toBeCloseTo(food('mars') * 1.4, 1);
  });
  test('help only after some months when they are changed, and work in the first town too', () => {
    const s = apply(calm, passed(), { do: 'townJob', world: 'mars', job: 'factoryTown' });
    const parts = (x: GameState) => rulesFor(calm, x, 'mars').cargo.find(c => c.id === 'workshop')!.makes!.parts;
    expect(parts(go(calm, s, 5))).toBeCloseTo(0.8);
    expect(parts(go(calm, s, 6))).toBeCloseTo(1.2);
    expect(whyNot(calm, s, { do: 'townJob', world: 'mars', job: 'factoryTown' })).toMatch(/already/);
    expect(whyNot(calm, { ...passed(), passed: [] }, { do: 'townJob', world: 'mars', job: 'foodTown' })).toMatch(/after the final test/);
  });
  test('people notice the dust of a mining town', () => {
    const s = withTown(calm, 'miningTown');
    const [{ id }] = s.towns;
    const rules = rulesFor(calm, s, id);
    const c = s.colonies[id];
    expect(moodReasons(rules, worldOf(rules, id), c, s.month, planMonth(rules, c, s.month)).some(r => /Dust/.test(r.words) && r.points < 0)).toBe(true);
  });
});

describe('towns help each other', () => {
  const hungry = () => {
    const s = withTown();
    const [{ id }] = s.towns;
    placeAll(calm, worldOf(withTowns(calm, s), id), s.colonies[id]);
    s.colonies[id].stores.food = { earth: 2, local: 0 };
    s.colonies.mars.stores.food = { earth: 500, local: 700 };
    return { s, id };
  };
  test('a town with full stores feeds one with empty stores, and nothing is lost on the way', () => {
    const { s, id } = hungry();
    const food = (x: GameState, t: string) => x.colonies[t].stores.food.earth + x.colonies[t].stores.food.local;
    const next = advance(calm, s);
    const { shared } = next.colonies[id];
    expect(shared.food).toBeGreaterThan(5);
    expect(next.colonies.mars.shared.food).toBeCloseTo(-shared.food, 1);
    expect(food(next, id)).toBeGreaterThan(5);
    const long = go(calm, s, 24);
    expect(long.colonies[id].people).toBe(12);
  });
  test('air is shared as well, although a big town can only store it for a few months', () => {
    const { s, id } = hungry();
    s.colonies[id].stores.air = { earth: 3, local: 0 };
    expect(advance(calm, s).colonies[id].shared.air).toBeGreaterThan(5);
  });
  test('the look ahead counts on that help, so nobody is warned for nothing', () => {
    const { s, id } = hungry();
    const next = go(calm, s, 3);
    expect(needsYou(withTowns(calm, next), next).filter(n => n.id === `short/${id}` && /Food/.test(n.text))).toEqual([]);
  });
  test('people and crates go by road, but not more than there are beds or crates', () => {
    const s = withTown();
    const [{ id }] = s.towns;
    const send = (load: Record<string, number>): Action => ({ do: 'convoy', from: 'mars', to: id, load });
    expect(whyNot(calm, s, send({ settler: 4 }))).toMatch(/beds/);
    expect(whyNot(calm, s, send({ habitat: 1 }))).toMatch(/not so many/);
    expect(whyNot(calm, s, send({ packedFood: 1 }))).toMatch(/shared/);
    expect(whyNot(calm, s, { do: 'convoy', from: 'mars', to: 'moon', load: { settler: 1 } })).toMatch(/another world/);
    const home = s.colonies.mars.machines.find(m => m.cargo === 'habitat')!;
    let next = apply(calm, s, { do: 'pack', world: 'mars', machine: home.id });
    next = apply(calm, next, send({ habitat: 1, settler: 10 }));
    expect(next.colonies.mars.people).toBe(s.colonies.mars.people - 10);
    next = advance(calm, next);
    expect(next.colonies[id].people).toBe(22);
    expect(next.colonies[id].machines.filter(m => m.cargo === 'habitat').length).toBe(2);
    expect(peopleOn(next, 'mars')).toBe(peopleOn(s, 'mars'));
  });
});

describe('storms, ideas and saved games', () => {
  test('a storm reaches every town on the world, and so does an idea about its ships', () => {
    const s = withTown();
    const [{ id }] = s.towns;
    const sun = (x: GameState, world: string) => rulesFor(calm, x, world).cargo.find(c => c.id === 'solarField')!.exposedTimes!;
    const storm = data.events.find(e => !e.hits)!;
    const now = { ...s, events: [{ id: storm.id, ends: s.month + 3 }] };
    expect(sun(now, id)).toBe(sun(now, 'mars'));
    expect(sun(now, id)).toBeLessThan(sun(s, id));
    const wise = { ...s, tech: { ...s.tech, done: [...s.tech.done, 'orbitFilling'] } };
    const carries = (x: GameState, world: string) => worldOf(rulesFor(calm, x, world), world).ship.carriesTimes;
    expect(carries(wise, id)).toBe(carries(wise, 'mars'));
    expect(carries(wise, id)).toBeGreaterThan(carries(s, id));
  });
  test('towns never leak into the data files, a new game or the version number', () => {
    const files = withTowns(data, withTown(data));
    expect(files.worlds.length).toBe(data.worlds.length + 1);
    expect(fingerprint(files)).toBe(fingerprint(data));
    expect(Object.keys(newGame(files, 'x').colonies)).toEqual(data.worlds.map(w => w.id));
    expect(atLevel(files, data.level)).toBe(data);
    expect(withTowns(files, newGame(data, 'x'))).toBe(data);
  });
  test('a won game from an older version goes on where it stopped', () => {
    const s = passed(110, data);
    const { towns: _, passed: __, townJobs: ___, ...old } = s;
    const won = { ...old, outcome: { kind: 'won', month: 193, title: 'Mars survived without Earth', why: ['108 of 111 people are alive after 26 months without a single ship.', 'Humanity now has two homes.'] } } as unknown as GameState;
    for (const c of Object.values(won.colonies)) delete (c as Partial<typeof c>).shared;
    const open = openOld(data, won);
    expect(open.outcome).toBeNull();
    expect(open.passed).toEqual([{ world: 'mars', month: 193, alive: 110, of: 111 }]);
    expect(advance(data, open).month).toBe(194);
  });
  test('a game with towns can be shared as a code', () => {
    const rich = change(d => { d.settings.start.cashMillions = 9000; d.worlds[0].independence!.peopleToHold = 0; d.worlds[0].independence!.aliveToWin = 0; });
    let s = newGame(rich, 'code');
    const moves: { month: number; action: Action }[] = [];
    const act = (action: Action) => { moves.push({ month: s.month, action }); s = apply(rich, s, action); };
    while (s.month < 10) s = advance(rich, s);
    act({ do: 'hold', world: 'mars' });
    while (!s.passed.length && s.month < 40) s = advance(rich, s);
    expect(s.passed.length).toBe(1);
    act({ do: 'townJob', world: 'mars', job: 'touristTown' });
    s = go(rich, s, 3);
    const back = fromCode(rich, toCode(rich, s, moves));
    expect('game' in back && back.game).toEqual(s);
  });
});
