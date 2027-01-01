// Trade between the player's own towns and worlds: who makes what, which way it travels, what it pays, and who is happier for it.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, bigGoal, cashAhead, gameData as data, joinedTo, moodReasons, needsYou, newGame, openOld, openRaces, planMonth, routeBetween, routeGives, routePrice, routeRuns, routesMost, rulesFor, tradeMoney, tradeOpen, tradePlaces, tradePlan, tradeReach, tradeRules, wareOf, whyNot, withTowns, worldOf, yardForRoute,
  type Action, type GameData, type GameState, type Route,
} from '../src/sim';
import { calm, change, go, town } from './helpers';

/** Nothing happens by chance, and nobody wishes for anything. */
const quiet: GameData = structuredClone(calm);
quiet.trade.wishes.first = 1e9;
quiet.market.news.first = 1e9;
const { trade } = quiet;

const BEGIN: Action = { do: 'found', world: 'mars', spot: 0, name: 'Port Ares', job: 'foodTown' };
/** Two towns on Mars, and crews on the Moon and on Ceres who need nothing for a few years. */
function worlds(d: GameData = quiet): GameState {
  const s = town(130, 'a', d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  s.colonies.mars.land = s.colonies.mars.land.map(x => ({ ...x, seen: true }));
  s.month = 193;
  for (const [id, people] of [['moon', 20], ['ceres', 30]] as const) {
    const c = s.colonies[id];
    s.colonies[id] = { ...c, people, stores: Object.fromEntries(Object.keys(c.stores).map(g => [g, { earth: 2000, local: 0 }])) };
  }
  const next = go(d, apply(d, s, BEGIN), 2);
  next.cash = 3000;
  next.trade = { routes: [], wish: null, nextWish: 1e9 };
  return next;
}
const SECOND = 'mars-2';
const joined = (s: GameState, ...list: [string, string, number?][]): GameState => ({
  ...s, trade: { ...s.trade, routes: list.map(([a, b, level = 1]): Route => ({ id: `${a}~${b}`, ends: [a, b], level, next: null })) },
});
const open = (from: string, to: string, yard?: string): Action => ({ do: 'route', from, to, ...(yard ? { yard } : {}) });
const all = (s: GameState, d: GameData = quiet) => withTowns(d, s);

describe('what everybody makes', () => {
  test('nobody trades before the Mars test', () => {
    const s = town();
    expect(tradeOpen(quiet, s)).toBe(false);
    expect(whyNot(quiet, s, open('mars', 'moon'))).toMatch(/needs/i);
    expect(go(quiet, s, 3).trade.routes).toEqual([]);
  });
  test('every world and every main job makes something of its own', () => {
    const wares = [...data.worlds.map(w => w.ware), ...data.townJobs.map(j => j.ware)];
    expect(new Set(wares).size).toBe(wares.length);
    for (const w of wares) expect(data.trade.wares.some(x => x.id === w)).toBe(true);
    const s = worlds();
    expect(s.towns.map(t => t.id)).toEqual([SECOND]);
    expect(worldOf(all(s), 'mars').ware).toBe(data.worlds[0].ware);
    expect(worldOf(all(s), SECOND).ware).toBe(data.townJobs.find(j => j.id === 'foodTown')!.ware);
    expect(tradePlaces(all(s), s).map(w => w.id).sort()).toEqual(['ceres', 'mars', SECOND, 'moon'].sort());
  });
  test('worn and unhappy towns make and buy less', () => {
    const s = joined(worlds(), ['mars', SECOND]);
    const good = tradePlan(quiet, s);
    const bad = structuredClone(s);
    bad.colonies.mars.worn = quiet.settings.wear.years * 12;
    expect(tradePlan(quiet, bad).makes.mars).toBeLessThan(good.makes.mars * 0.5);
    expect(tradePlan(quiet, bad).wants.mars).toBeLessThan(good.wants.mars * 0.5);
  });
});

describe('what travels', () => {
  test('without a route nothing does', () => {
    const plan = tradePlan(quiet, worlds());
    expect(plan.list).toEqual([]);
    expect(plan.income).toBe(0);
    expect(tradeMoney(quiet, worlds())).toBe(0);
  });
  test('goods go both ways, and never more than there is, than people want or than fits', () => {
    const s = joined(worlds(), ['mars', SECOND], ['mars', 'ceres'], ['moon', 'ceres', 2]);
    const plan = tradePlan(quiet, s);
    for (const r of s.trade.routes) {
      expect(plan.used[r.id]).toBeCloseTo(plan.list.filter(x => x.way.includes(r.id)).reduce((n, x) => n + x.tonnes, 0), 5);
      expect(plan.used[r.id]).toBeLessThanOrEqual(plan.room[r.id] + 1e-6);
    }
    for (const w of tradePlaces(all(s), s)) {
      expect(plan.list.filter(x => x.from === w.id).reduce((n, x) => n + x.tonnes, 0)).toBeLessThanOrEqual(plan.makes[w.id] + 1e-6);
      for (const [ware, t] of Object.entries(plan.gets[w.id])) {
        expect(t).toBeLessThanOrEqual(plan.wants[w.id] + 1e-6);
        expect(ware).not.toBe(w.ware);
      }
    }
    expect(plan.list.some(x => x.from === 'mars')).toBe(true);
    expect(plan.list.some(x => x.to === 'mars')).toBe(true);
  });
  test('they pass through other places, and pay more on another world', () => {
    const s = joined(worlds(), [SECOND, 'mars', 3], ['mars', 'ceres', 3]);
    const far = tradePlan(quiet, s).list.find(x => x.from === SECOND && x.to === 'ceres')!;
    expect(far.way).toEqual([`${SECOND}~mars`, 'mars~ceres']);
    const ware = wareOf(quiet, far.ware);
    expect(far.millions / far.tonnes).toBeCloseTo(ware.far * trade.payTimes, 1);
    const near = tradePlan(quiet, s).list.find(x => x.from === SECOND && x.to === 'mars')!;
    expect(near.millions / near.tonnes).toBeCloseTo(ware.near * trade.payTimes, 1);
    expect(ware.far).toBeGreaterThan(ware.near);
  });
  test('two towns that make the same have nothing to sell to each other', () => {
    const s = worlds();
    s.towns = s.towns.map(t => ({ ...t, job: null }));
    s.townJobs = {};
    expect(worldOf(all(s), SECOND).ware).toBe(worldOf(all(s), 'mars').ware);
    expect(tradePlan(quiet, joined(s, ['mars', SECOND])).list).toEqual([]);
    expect(routeGives(quiet, s, 'mars', SECOND).millions).toBeLessThan(0);
  });
  test('what the screen promises is what comes', () => {
    const s = worlds();
    const promised = routeGives(quiet, s, 'mars', 'ceres');
    const after = joined(s, ['mars', 'ceres']);
    expect(promised.millions).toBeCloseTo(tradeMoney(quiet, after), 2);
    expect(promised.wares.every(x => tradePlan(quiet, after).has[x.place].includes(x.ware))).toBe(true);
    expect(advance(quiet, after).cash - advance(quiet, s).cash).toBeCloseTo(promised.millions, 1);
  });
  test('the cash forecast and the plan of a month know about it', () => {
    const s = worlds();
    const rich = joined(s, ['mars', 'ceres'], ['mars', SECOND], ['moon', 'ceres']);
    expect(cashAhead(quiet, rich).least.cash).toBeGreaterThan(cashAhead(quiet, s).least.cash);
  });
});

describe('building', () => {
  test('it costs money, takes its time, and then works', () => {
    const s = worlds();
    const size = trade.kinds.road.sizes[0];
    const next = apply(quiet, s, open('mars', SECOND));
    expect(s.cash - next.cash).toBe(size.millions);
    expect(next.trade.routes[0]).toMatchObject({ level: 0, next: { level: 1, ready: s.month + size.months } });
    expect(tradePlan(quiet, next).list).toEqual([]);
    expect(whyNot(quiet, next, open(SECOND, 'mars'))).toMatch(/being built/);
    const done = go(quiet, next, size.months);
    expect(done.trade.routes[0]).toMatchObject({ level: 1, next: null });
    done.colonies.mars.people = 60;
    expect(go(quiet, done, 1).colonies.mars.wares).toContain(worldOf(all(s), SECOND).ware);
  });
  test('the next size needs an idea, and the old one works until it is ready', () => {
    const s = joined(worlds(), ['mars', SECOND]);
    expect(whyNot(quiet, s, open('mars', SECOND))).toMatch(/research first/);
    s.tech = { ...s.tech, done: [...s.tech.done, 'railIdea'] };
    expect(whyNot(quiet, s, open('mars', SECOND))).toBeNull();
    const next = apply(quiet, s, open('mars', SECOND));
    expect(next.trade.routes[0]).toMatchObject({ level: 1, next: { level: 2 } });
    expect(tradePlan(quiet, next).list.length).toBeGreaterThan(0);
  });
  test('every place has room for a few routes only, and the port for more', () => {
    const s = worlds();
    const most = routesMost(quiet, 'mars');
    expect(routesMost(quiet, 'ceres')).toBeGreaterThan(most);
    const full = joined(s, ['mars', SECOND], ['mars', 'moon']);
    expect(full.trade.routes).toHaveLength(most);
    expect(whyNot(quiet, full, open('mars', 'ceres'))).toMatch(/room for/);
    const less = apply(quiet, full, { do: 'closeRoute', route: 'mars~moon' });
    expect(routeBetween(less, 'moon', 'mars')).toBeUndefined();
    expect(whyNot(quiet, less, open('mars', 'ceres'))).toBeNull();
  });
  test('a yard on the Moon builds the freighter for less, out of its own metal and fuel', () => {
    const s = worlds();
    s.colonies.moon.machines = [{ id: 'moon/rocketYard/1', cargo: 'rocketYard', arrived: 100, spot: 0, perks: '', outUntil: 0, hitBy: null, repair: null }];
    s.colonies.moon.materials = { ...s.colonies.moon.materials, metal: 10, fuel: 200 };
    expect(whyNot(quiet, s, open('mars', 'ceres', 'moon'))).toMatch(/It takes/);
    s.colonies.moon.materials.metal = 200;
    const { uses } = yardForRoute(quiet, s)!;
    const next = apply(quiet, s, open('mars', 'ceres', 'moon'));
    expect(s.cash - next.cash).toBe(trade.kinds.line.sizes[0].millions - trade.yardSaves);
    expect(routePrice(quiet, s, 'mars', 'ceres', 'moon')).toBe(s.cash - next.cash);
    for (const [id, n] of Object.entries(uses)) expect(next.colonies.moon.materials[id]).toBe(s.colonies.moon.materials[id] - n);
    expect(whyNot(quiet, s, open('mars', SECOND, 'moon'))).not.toBeNull();
  });
  test('while nobody may launch from Earth, only such a yard can begin a ship line', () => {
    const closed = change(d => (d.settings.pads.open = 0));
    const s = worlds();
    expect(whyNot(closed, s, open('mars', 'ceres'))).toMatch(/yard/);
    expect(whyNot(closed, s, open('mars', SECOND))).toBeNull();
  });
  test('the port keeps ships going for less', () => {
    expect(routeRuns(quiet, ['moon', 'ceres'], 1)).toBeLessThan(routeRuns(quiet, ['moon', 'mars'], 1));
  });
});

describe('what it is good for', () => {
  test('people are happier for every ware from elsewhere', () => {
    const s = worlds();
    const reasons = (x: GameState) => {
      const rules = rulesFor(quiet, x, 'mars');
      const c = x.colonies.mars;
      return moodReasons(rules, worldOf(rules, 'mars'), c, x.month, planMonth(rules, c, x.month)).filter(r => /nice things/.test(r.words));
    };
    expect(reasons(s)).toEqual([]);
    const after = advance(quiet, joined(s, ['moon', 'ceres', 3], ['mars', 'ceres', 3]));
    expect(after.colonies.mars.wares).toHaveLength(2);
    expect(reasons(after)[0].points).toBe(2 * trade.cheers);
  });
  test('Mars can feed the Moon as soon as goods can travel there', () => {
    const s = worlds();
    const partner = (x: GameState) => worldOf(all(x), 'moon').supplyLine!.partner;
    expect(partner(s)).toBeUndefined();
    const way = joined(s, ['mars', 'ceres'], ['ceres', 'moon']);
    expect(joinedTo(way, 'moon', 'mars')).toBe(true);
    expect(partner(way)?.world).toBe('mars');
    expect(joinedTo(joined(s, ['ceres', 'moon']), 'moon', 'mars')).toBe(false);
    way.colonies.moon.stores.food = { earth: 0, local: 0 };
    way.colonies.mars.stores.food = { earth: 0, local: 4000 };
    const fed = advance(quiet, way);
    expect(fed.colonies.moon.freight?.food).toBe(1);
    expect(needsYou(all(fed), fed).some(n => n.id === 'freight/moon')).toBe(false);
  });
  test('a wish that comes true brings money and a better mood', () => {
    const wishful = change(d => { Object.assign(d, structuredClone(quiet)); d.trade.wishes.first = 1; });
    let s = worlds(wishful);
    s.trade.nextWish = 0;
    s = go(wishful, s, 2);
    expect(s.trade.wish).not.toBeNull();
    const { place, ware } = s.trade.wish!;
    expect(needsYou(withTowns(wishful, s), s).some(n => n.id === 'wish')).toBe(true);
    const maker = tradePlaces(all(s), s).find(w => w.ware === ware)!.id;
    const before = joined(s, [maker, place, 3]);
    const [with1, with2] = [go(wishful, before, 1), go(wishful, before, 2)];
    expect(with1.trade.wish ?? with2.trade.wish).toBe(with1.trade.wish);
    expect(with2.trade.wish).toBeNull();
    expect(with2.news.some(n => / at last$/.test(n.title))).toBe(true);
  });
  test('a wish is forgotten after a while', () => {
    const s = worlds();
    s.trade = { ...s.trade, wish: { place: 'mars', ware: 'oldWater', until: s.month + 2 } };
    expect(go(quiet, s, 1).trade.wish).not.toBeNull();
    expect(go(quiet, s, 3).trade.wish).toBeNull();
  });
  test('"What now?" speaks of it, and the big goal counts the wares', () => {
    const s = worlds();
    expect(needsYou(all(s), s).find(n => n.id === 'trade')).toMatchObject({ where: 'trade', urgent: false });
    for (const p of quiet.solarSystem.places) if (p.trip) s.reached[p.id] = 100;
    s.investors.bought = quiet.investors.buyOut.shares;
    s.colonies.venusSky.people = 10;
    s.holidays.rested = 100;
    s.colonies.dawnTrain.people = 10;
    // On Europa they have found out everything.
    s.colonies.europa.people = 10;
    s.colonies.europa.sea = { ...s.colonies.europa.sea!, step: 5 };
    // On Titan people live, and every town has a moulding shop with something in it.
    s.colonies.kraken.people = 10;
    for (const [id, c] of Object.entries(s.colonies)) {
      c.machines = [...c.machines, { id: `${id}/mouldShop/1`, cargo: 'mouldShop', arrived: 100, spot: 0, perks: '', outUntil: 0, hitBy: null, repair: null }];
      c.materials = { ...c.materials, plastics: 20 };
    }
    // They have lived for five years without Earth.
    s.silences = [{ started: 10, ended: 70, worlds: [], of: 200, alive: 200, lost: [], won: true, called: false, real: true }];
    // All great discoveries are made.
    s.science.found = Object.fromEntries(data.technology.filter(t => t.great).map(t => [t.id, 100]));
    // Every town that could catch light has some.
    for (const c of Object.values(s.colonies)) c.beams = 80;
    const way = joined(s, ['mars', SECOND]);
    const reach = tradeReach(all(way), way);
    expect(bigGoal(all(way), way)).toMatchObject({ now: reach.has, of: reach.all });
    expect(reach.all).toBe(8 * 7);
  });
  test('Vane wants to be first with it too', () => {
    const s = worlds(data);
    const race = data.rival.races.find(r => r.needs.some(n => 'routes' in n))!;
    s.rival = { ...newGame(data, 'a').rival, ...s.rival };
    const before = s.rival.over[race.id];
    expect(before === undefined || before.first !== 'you').toBe(true);
    expect(openRaces(data, s).every(r => s.rival.over[r.id] === undefined)).toBe(true);
    const after = advance(data, joined(s, ['mars', SECOND], ['mars', 'ceres'], ['moon', 'ceres']));
    if (!before) expect(after.rival.over[race.id]?.first).toBe('you');
  });
});

describe('what stands in its way', () => {
  test('dust storms hold up the roads, and not the ships', () => {
    const s = joined(worlds(), ['mars', SECOND], ['mars', 'ceres']);
    const storm = data.events.find(e => e.effects.some(x => x.change === 'trade.kinds.road.carriesTimes'))!;
    const during = { ...s, events: [{ id: storm.id, ends: s.month + 3 }] } as GameState;
    const [a, b] = [tradePlan(quiet, s), tradePlan(quiet, during)];
    expect(b.room[`mars~${SECOND}`]).toBeLessThan(a.room[`mars~${SECOND}`]);
    expect(b.room['mars~ceres']).toBe(a.room['mars~ceres']);
  });
  test('the big station makes every route carry more', () => {
    const s = joined(worlds(), ['mars', SECOND], ['mars', 'ceres']);
    const p = data.projects.find(x => x.effects?.some(e => e.change.startsWith('trade.')))!;
    const after = { ...s, projects: { ...s.projects, built: { [p.id]: p.months } } };
    for (const r of s.trade.routes) expect(tradePlan(quiet, after).room[r.id]).toBeGreaterThan(tradePlan(quiet, s).room[r.id]);
    expect(tradeRules(quiet, after).trade.cheers).toBeGreaterThan(trade.cheers);
  });
  test('a dead town neither makes nor wants anything, and its route can be closed', () => {
    const s = joined(worlds(), ['mars', SECOND], ['mars', 'moon']);
    s.colonies.moon.people = 0;
    const plan = tradePlan(quiet, s);
    expect(plan.used['mars~moon']).toBe(0);
    expect(plan.makes.moon).toBeUndefined();
    expect(whyNot(quiet, s, { do: 'closeRoute', route: 'mars~moon' })).toBeNull();
    expect(go(quiet, s, 2).outcome).toBeNull();
  });
});

describe('old saved games', () => {
  test('they open without routes, and can build some', () => {
    const old = worlds() as unknown as Record<string, unknown>;
    delete old.trade;
    for (const c of Object.values(old.colonies as Record<string, Record<string, unknown>>)) delete c.wares;
    const s = openOld(quiet, old as unknown as GameState);
    expect(s.trade.routes).toEqual([]);
    expect(s.colonies.mars.wares).toEqual([]);
    s.cash = 3000;
    expect(whyNot(quiet, s, open('mars', SECOND))).toBeNull();
    expect(go(quiet, apply(quiet, s, open('mars', SECOND)), 5).trade.routes[0].level).toBe(1);
  });
});
