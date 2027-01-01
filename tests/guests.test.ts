// Guests, settlers, and the shop for rockets and ideas.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, bigGoal, cashAhead, changeCosts, comingTo, costsEachMonth, costsOnTheWay, fitsTaste, gameData as data, groupOf, groupsAtHome, halfPay, homesFor, leavesIn, linerPrice, modelKey, modelPlan, monthWith, moodReasons, needsYou, newcomersOpen, newGame,
  openOld, planMonth, priceTag, rocketStats, rulesFor, salesEachMonth, salesOpen, showCosts, stillWaiting, tourMoney, tourPlaces, tourPlan, tourRules, toursOpen, wantsIn, whyNot, windowOpen, wondersAt, worldOf,
  type Action, type GameData, type GameState, type Group,
} from '../src/sim';
import { calm, change, go, town } from './helpers';

/** Nothing happens by chance, nobody asks for anything, and no metal is sold. */
const quiet: GameData = structuredClone(calm);
quiet.trade.wishes.first = 1e9;
quiet.market.news.first = 1e9;
quiet.newcomers.first = 1e9;
quiet.sales.ideas.first = 1e9;

/** A large town on Mars with plenty of everything, and crews on the Moon and on Ceres. */
function worlds(d: GameData = quiet, people = 110): GameState {
  const s = town(people, 'a', d, { habitat: 14, waterPlant: 8, greenhouse: 12, solarField: 10, reactor: 5, workshop: 4, clubHouse: 1 });
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  s.month = 193;
  for (const [id, n] of [['moon', 20], ['ceres', 30]] as const) {
    const c = s.colonies[id];
    s.colonies[id] = { ...c, people: n, stores: Object.fromEntries(Object.keys(c.stores).map(g => [g, { earth: 2000, local: 0 }])) };
  }
  return s;
}
const liner = (stops: string[], cabin = 'roomCabins', yard?: string): Action => ({ do: 'liner', name: 'Aunt Martha', stops, cabin, ...(yard && { yard }) });
/** The same company with a liner that flies already. */
const flying = (stops: string[], cabin = 'roomCabins', s = worlds()): GameState => ({ ...s, tours: { ...s.tours, nextId: 2, liners: [{ id: 1, name: 'Aunt Martha', ready: 190, stops, cabin }] } });
/** Plays some months and writes down what every line of the accounts moved. */
function play(d: GameData, s: GameState, months: number): { s: GameState; moved: Record<string, number> } {
  const moved: Record<string, number> = {};
  const book = (list: GameState['money'], sign: 1 | -1) => list.forEach(l => (moved[l.label] = Math.round(((moved[l.label] ?? 0) + sign * l.amount) * 100) / 100));
  for (let i = 0; i < months; i++) {
    const next = advance(d, s);
    book(s.money, -1);
    book(next.lastMoney, 1);
    book(next.money, 1);
    s = next;
  }
  return { s, moved };
}

describe('before the Mars test', () => {
  test('nobody travels, nobody moves in, and the shop is closed', () => {
    const s = town();
    expect([toursOpen(data, s), newcomersOpen(data, s), salesOpen(data, s)]).toEqual([false, false, false]);
    expect(whyNot(data, s, liner(['mars']))).toMatch(/without Earth/);
    expect(whyNot(data, s, { do: 'welcome', town: 'mars' })).toMatch(/nobody/i);
    expect(whyNot(data, s, { do: 'model', design: s.designs[0].id, price: 'fairPrice' })).toMatch(/without Earth/);
    const later = go(calm, town(110, 'a', calm), 6);
    expect(later.newcomers).toEqual(newGame(calm, 'a').newcomers);
    expect(later.sales).toEqual(newGame(calm, 'a').sales);
  });
});

describe('guests', () => {
  test('every place on the way has something to see, and every wonder counts once', () => {
    const s = worlds();
    for (const w of tourPlaces(quiet, s)) expect(wondersAt(quiet, s, w.id).length, w.id).toBeGreaterThan(0);
    const plan = tourPlan(quiet, s, ['mars', 'moon', 'ceres'], 'roomCabins');
    const ids = plan.sights.map(x => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(plan.stars).toBeGreaterThan(tourPlan(quiet, s, ['moon'], 'roomCabins').stars);
    expect(plan.months).toBeGreaterThan(tourPlan(quiet, s, ['moon'], 'roomCabins').months);
  });
  test('what the screen shows is what moves, for every kind of cabin', () => {
    for (const { id } of quiet.tours.cabins) {
      const s = flying(['mars', 'moon', 'ceres'], id);
      const plan = tourPlan(quiet, s, s.tours.liners[0].stops, id);
      const { moved } = play(quiet, s, 1);
      expect(moved['Guests on your liners'] ?? 0, id).toBeCloseTo(plan.tickets + plan.hotels, 2);
      expect(moved['Running the liners'], id).toBeCloseTo(-plan.runs, 2);
      expect(tourMoney(quiet, s)).toBeCloseTo(plan.net, 2);
    }
  });
  test('no cabin is the best for every tour', () => {
    const best = (points: number) => {
      const d = change(x => { Object.assign(x, structuredClone(quiet)); x.tours.wonders = [{ id: 'one', name: 'One', note: '', points, at: 'mars' }]; });
      const s = worlds(d);
      return d.tours.cabins.map(c => ({ id: c.id, net: tourPlan(d, s, ['mars'], c.id).net })).sort((a, b) => b.net - a.net)[0].id;
    };
    expect(new Set([7, 18, 30].map(best)).size).toBe(3);
  });
  test('wonders get old while they are shown, and are new again after a rest', () => {
    const start = flying(['mars', 'moon']);
    const first = tourPlan(quiet, start, ['mars', 'moon'], 'roomCabins');
    const s = go(quiet, start, 18);
    const then = tourPlan(quiet, s, ['mars', 'moon'], 'roomCabins');
    expect(then.stars).toBeLessThan(first.stars);
    expect(then.fresh).toBeGreaterThanOrEqual(then.stars);
    const rested = go(quiet, { ...s, tours: { ...s.tours, liners: [] } }, 20);
    expect(rested.tours.old).toEqual({});
  });
  test('a liner costs what the screen says, takes its time and can be sold', () => {
    const s = { ...worlds(), cash: 2000 };
    const price = linerPrice(tourRules(quiet, s), s);
    const a = apply(quiet, s, liner(['mars', 'moon']));
    expect(s.cash - a.cash).toBe(price);
    expect(linerPrice(tourRules(quiet, a), a)).toBeGreaterThan(price);
    expect(a.tours.liners[0].ready).toBe(s.month + quiet.tours.liner.months);
    expect(play(quiet, a, 1).moved['Guests on your liners'] ?? 0).toBe(0);
    expect(whyNot(quiet, a, { do: 'sellLiner', liner: 1 })).toMatch(/being built/);
    const b = go(quiet, a, quiet.tours.liner.months);
    expect(b.news.some(n => n.title === 'Aunt Martha leaves for the first time')).toBe(true);
    const c = apply(quiet, b, { do: 'sellLiner', liner: 1 });
    expect(c.cash - b.cash).toBe(quiet.tours.liner.sellsFor);
    expect(c.tours.liners).toEqual([]);
  });
  test('only new stops cost money', () => {
    const s = flying(['mars', 'moon']);
    expect(changeCosts(quiet, s, 1, ['moon', 'mars'])).toBe(0);
    expect(changeCosts(quiet, s, 1, ['ceres'])).toBe(quiet.tours.changeMillions);
    const a = apply(quiet, s, { do: 'tour', liner: 1, stops: ['ceres'], cabin: 'suiteCabins' });
    expect(s.cash - a.cash).toBe(quiet.tours.changeMillions);
    expect(a.tours.liners[0]).toMatchObject({ stops: ['ceres'], cabin: 'suiteCabins' });
  });
  test('wrong tours are refused with a reason', () => {
    const s = worlds();
    for (const a of [liner([]), liner(['mars', 'mars']), liner(['nowhere']), liner(['mars'], 'noCabin'), { ...liner(['mars']), name: ' ' } as Action]) expect(whyNot(quiet, s, a)).toBeTruthy();
    expect(whyNot(quiet, { ...s, cash: 10 }, liner(['mars']))).toMatch(/costs/);
  });
  test('people in the towns have an opinion about the guests', () => {
    const d = structuredClone(quiet);
    d.tours.wonders = [{ id: 'one', name: 'One', note: '', points: 30, at: 'mars' }]; // even the rich come to see this
    const mood = (cabin: string) => {
      const s = advance(d, flying(['mars', 'moon', 'ceres'], cabin));
      const rules = rulesFor(d, s, 'mars');
      const c = s.colonies.mars;
      return moodReasons(rules, worldOf(rules, 'mars'), c, s.month, planMonth(rules, c, s.month)).reduce((n, r) => n + r.points, 0);
    };
    expect(mood('bunkCabins')).toBeGreaterThan(mood('roomCabins'));
    expect(mood('suiteCabins')).toBeLessThan(mood('roomCabins'));
  });
  test('while nobody may launch from Earth, no guests come', () => {
    const s = flying(['mars', 'moon']);
    s.crisis = { id: 'yearOnGround', strikes: 190, ends: 200, strong: 1, ready: 0, done: {}, leader: null, since: 0, changed: true } as unknown as GameState['crisis'];
    const plan = tourPlan(quiet, s, ['mars', 'moon'], 'roomCabins');
    expect(plan.guests).toBe(0);
    expect(plan.net).toBeLessThan(0);
  });
});

/** Somebody asks for a home now. */
const asks = (id: string, s = worlds()): GameState => ({ ...s, newcomers: { ...s.newcomers, asking: { id, until: s.month + 9 }, next: 1e9 } });
const easy: GameData = structuredClone(quiet);
easy.newcomers.groups = easy.newcomers.groups.map(g => ({ ...g, wants: [] }));

describe('settlers', () => {
  test('they pay half, come at the window in a ship of their own, and pay the rest when nothing is missing', () => {
    const s = asks('beeKeepers');
    const g = groupOf(easy, 'beeKeepers');
    const half = halfPay(easy, s, g);
    const yes = apply(easy, s, { do: 'welcome', town: 'mars' });
    let a = yes;
    expect(a.cash - s.cash).toBeCloseTo(half, 5);
    expect(comingTo(easy, a, 'mars')).toBe(g.people);
    const leaves = leavesIn(easy, a);
    expect(windowOpen(worldOf(easy, 'mars'), leaves)).toBe(true);
    const pads = a.pads.length;
    a = go(easy, a, leaves - a.month);
    expect(a.flights.filter(f => f.group === 'beeKeepers')).toHaveLength(1);
    expect(a.pads.length).toBe(pads);
    const before = a.colonies.mars.people;
    const lands = a.flights.find(f => f.group)!.lands;
    a = go(easy, a, lands - a.month);
    expect(a.colonies.mars.people).toBe(before + g.people);
    expect(groupsAtHome(a)).toBe(1);
    expect(a.newcomers.homes.beeKeepers.happy).toBe(lands);
    expect(play(easy, { ...yes, money: [] }, lands - s.month).moved.Settlers).toBeCloseTo(half, 5);
  });
  test('they cost what the screen says, every month', () => {
    const s = worlds();
    const g = groupOf(easy, 'footballClub');
    const says = costsEachMonth(easy, s, g, 'mars');
    const after: GameState = { ...s, colonies: { ...s.colonies, mars: { ...s.colonies.mars, people: s.colonies.mars.people + g.people } }, newcomers: { ...s.newcomers, homes: { footballClub: { town: 'mars', since: 190, happy: null } } } };
    const pays = (x: GameState) => Object.entries(play(easy, x, 1).moved).filter(([l]) => /Mars/.test(l)).reduce((n, [, m]) => n + m, 0);
    expect(pays(s) - pays(after)).toBeCloseTo(says, 1);
  });
  test('two groups in one small town do not both count as its first people', () => {
    const s = worlds(quiet, 40);
    const g = groupOf(quiet, 'nightNurses');
    const alone = costsEachMonth(quiet, s, g, 'mars');
    expect(costsEachMonth(quiet, s, g, 'mars', 20)).toBeGreaterThan(alone);
    const both: GameState = { ...s, newcomers: { ...s.newcomers, coming: [{ id: 'circusPeople', town: 'mars', lands: null }, { id: 'nightNurses', town: 'mars', lands: null }] } };
    expect(costsOnTheWay(quiet, both)).toBeCloseTo(costsEachMonth(quiet, s, groupOf(quiet, 'circusPeople'), 'mars') + costsEachMonth(quiet, s, g, 'mars', 20), 1);
  });
  test('without beds, air and food the list says so first', () => {
    const s = asks('wholeVillage', worlds(quiet, 190));
    const [beds, food] = wantsIn(quiet, s, groupOf(quiet, 'wholeVillage'), 'mars');
    expect(beds.ok).toBe(false);
    expect(food.ok).toBe(false);
    const small = wantsIn(quiet, worlds(quiet, 40), groupOf(quiet, 'clockMakers'), 'mars');
    expect(small.slice(0, 2).every(x => x.ok)).toBe(true);
  });
  test('as long as something is missing they have not paid everything, and their town is unhappier', () => {
    const d = structuredClone(quiet);
    d.newcomers.groups = d.newcomers.groups.map(g => ({ ...g, wants: [{ has: 'schoolHouse' }] }));
    const s: GameState = { ...worlds(d), newcomers: { ...worlds(d).newcomers, next: 1e9, homes: { nightNurses: { town: 'mars', since: 190, happy: null } } } };
    const { s: next, moved } = play(d, s, 1);
    expect(groupsAtHome(next)).toBe(0);
    expect(moved.Settlers ?? 0).toBe(0);
    expect(next.colonies.mars.talk.some(t => t.words === d.newcomers.missing.words && t.points < 0)).toBe(true);
    expect(needsYou(d, next).some(n => n.where === 'settlers')).toBe(true);
  });
  test('what every group brings can be felt in the rules', () => {
    const base = worlds();
    for (const g of data.newcomers.groups) {
      const has: GameState = { ...base, newcomers: { ...base.newcomers, homes: { [g.id]: { town: 'mars', since: 190, happy: 191 } } } };
      const waits: GameState = { ...base, newcomers: { ...base.newcomers, homes: { [g.id]: { town: 'mars', since: 190, happy: null } } } };
      expect(JSON.stringify(rulesFor(data, has, 'mars')), g.id).not.toBe(JSON.stringify(rulesFor(data, waits, 'mars')));
      if (!g.gives.everywhere) expect(JSON.stringify(rulesFor(data, has, 'moon')), g.id).toBe(JSON.stringify(rulesFor(data, base, 'moon')));
    }
  });
  test('whoever is sent away may ask again, and nobody asks twice at home', () => {
    const d = structuredClone(easy);
    d.newcomers.first = 1; d.newcomers.low = 1; d.newcomers.high = 1;
    let s = { ...worlds(d), cash: 5000 };
    const came: string[] = [];
    for (let i = 0; i < 60; i++) {
      s = advance(d, s);
      if (s.newcomers.asking) { came.push(s.newcomers.asking.id); s = apply(d, s, { do: 'welcome', town: came.length === 1 ? null : 'mars' }); }
    }
    expect(new Set(came.slice(1)).size).toBe(came.length - 1);
    expect(s.newcomers.refused[came[0]] ?? 0).toBeGreaterThan(0);
  });
  test('word gets round: nobody new asks while two groups still wait for what they were promised', () => {
    const d = structuredClone(quiet);
    Object.assign(d.newcomers, { first: 1, low: 1, high: 1 });
    d.newcomers.groups = d.newcomers.groups.map(g => ({ ...g, wants: [{ has: 'schoolHouse' }] }));
    const waiting = (...ids: string[]): GameState => { const s = worlds(d); return { ...s, newcomers: { ...s.newcomers, homes: Object.fromEntries(ids.map(id => [id, { town: 'mars', since: 190, happy: null }])) } }; };
    expect(stillWaiting(waiting('beeKeepers', 'oldChoir'))).toBe(2);
    expect(go(d, waiting('beeKeepers'), 4).newcomers.asking).not.toBeNull();
    expect(go(d, waiting('beeKeepers', 'oldChoir'), 4).newcomers.asking).toBeNull();
  });
  test('the card says what is left every month, and whether that lasts', () => {
    const s = worlds();
    const g = groupOf(quiet, 'wholeVillage');
    const one = monthWith(quiet, s, g, 'mars');
    expect(one.now - one.then).toBeCloseTo(costsEachMonth(quiet, s, g, 'mars'), 1);
    expect(one.lasts).toBe(one.then >= 10 * one.rise);
    const more: GameState = { ...s, newcomers: { ...s.newcomers, coming: [{ id: 'oldChoir', town: 'mars', lands: null }] } };
    expect(monthWith(quiet, more, g, 'mars').then).toBeCloseTo(one.then - costsEachMonth(quiet, s, groupOf(quiet, 'oldChoir'), 'mars'), 1);
  });
  test('only towns on Mars can be their home', () => {
    const s = asks('beeKeepers');
    expect(homesFor(quiet, s).map(w => w.id)).toEqual(['mars']);
    expect(whyNot(quiet, s, { do: 'welcome', town: 'moon' })).toBeTruthy();
    expect(whyNot(quiet, s, { do: 'welcome', town: null })).toBeNull();
  });
});

describe('rockets for sale', () => {
  const inWindow = (s: GameState, price = 'bargainPrice', design = s.designs[0]): GameState => apply(quiet, s, { do: 'model', design: design.id, price });
  const withTaste = (taste: string, s = worlds()): GameState => ({ ...s, sales: { ...s.sales, taste, tasteUntil: 1e9 } });
  test('every taste likes another rocket best, and none of the parts is best for all', () => {
    const { rocketParts } = data;
    const of = (slot: string) => rocketParts.filter(p => p.slot === slot).map(p => p.id);
    const builds = of('nose').flatMap(nose => of('tank').flatMap(tank => of('engines').flatMap(engines => of('shield').flatMap(shield => of('legs').map(legs => ({ nose, tank, engines, shield, legs }))))));
    const s = worlds();
    const best = data.sales.models.tastes.map(t => {
      let top = { fit: -1, key: '' };
      for (const b of builds) { const fit = fitsTaste(data, rocketStats(data, s, b), t); if (fit > top.fit) top = { fit, key: modelKey(b) }; }
      expect(top.fit, t.id).toBeGreaterThan(0.4);
      return top.key;
    });
    expect(new Set(best).size).toBeGreaterThanOrEqual(4);
  });
  test('over the years as many are sold, and for as much, as the screen says', () => {
    const d = structuredClone(quiet);
    d.sales.models.oldEachMonth = 0;
    for (const t of d.sales.models.tastes) t.looks = [{ stat: 'price', from: 1000, to: 999, weight: 1 }];
    const start = { ...withTaste('cheapTaste', worlds(d)), cash: 3000 };
    const s = apply(d, start, { do: 'model', design: start.designs[0].id, price: 'fairPrice' });
    expect(start.cash - s.cash).toBe(d.sales.models.showMillions);
    const plan = modelPlan(d, s, s.sales.model!);
    expect(plan.orders).toBeGreaterThan(0);
    const { s: end, moved } = play(d, s, 60);
    expect(Math.abs(end.sales.sold - 60 * plan.orders)).toBeLessThanOrEqual(1);
    const got = moved['Rockets you sold'];
    expect(got / Math.max(1, end.sales.sold)).toBeCloseTo(plan.profit, 0);
    expect(salesEachMonth(d, s)).toBeCloseTo(plan.orders * plan.profit, 2);
  });
  test('a rocket that everybody has seen sells less, and another price for it costs nothing', () => {
    const s = inWindow(withTaste('cheapTaste'));
    const fresh = modelPlan(quiet, s, s.sales.model!).fresh;
    const later = go(quiet, s, 24);
    expect(modelPlan(quiet, later, later.sales.model!).fresh).toBeLessThan(fresh);
    expect(showCosts(quiet, later, later.sales.model!.build)).toBe(0);
    expect(priceTag(quiet, 'proudPrice').times).toBeGreaterThan(priceTag(quiet, 'bargainPrice').times);
  });
});

describe('ideas for sale', () => {
  const asked = (s = worlds()): GameState => ({ ...s, sales: { ...s.sales, nextBuyer: 1e9, buyer: { idea: 'betterCrops', who: 0, millions: 40, until: s.month + 6 } } });
  test('selling brings money, giving brings friends, and the company keeps the idea', () => {
    const s = asked();
    const sold = apply(quiet, s, { do: 'buyer', answer: 'sell' });
    expect(sold.cash - s.cash).toBe(40);
    expect(sold.investors.confidence).toBeLessThan(s.investors.confidence);
    const given = apply(quiet, s, { do: 'buyer', answer: 'give' });
    expect(given.cash).toBe(s.cash);
    expect(given.investors.confidence).toBeGreaterThan(s.investors.confidence);
    const kept = apply(quiet, s, { do: 'buyer', answer: 'keep' });
    expect(kept.cash).toBe(s.cash);
    for (const x of [sold, given, kept]) { expect(x.tech.done).toContain('betterCrops'); expect(x.sales.buyer).toBeNull(); }
    expect([sold.sales.ideas.betterCrops, given.sales.ideas.betterCrops, kept.sales.ideas.betterCrops]).toEqual(['sold', 'given', undefined]);
  });
  test('nobody asks for an idea that was sold already', () => {
    const d = structuredClone(quiet);
    Object.assign(d.sales.ideas, { first: 1, low: 1, high: 1 });
    let s = worlds(d);
    const all = s.tech.done.length;
    let n = 0;
    for (let i = 0; i < 40; i++) { s = advance(d, s); if (s.sales.buyer) { n++; s = apply(d, s, { do: 'buyer', answer: 'sell' }); } }
    expect(n).toBe(all);
  });
});

describe('the whole company', () => {
  test('the forecast of the cash knows guests, settlers and the shop', () => {
    const s0 = asks('nightBakers', { ...flying(['mars', 'moon', 'ceres']), cash: 900 });
    s0.sales = { ...s0.sales, taste: 'cheapTaste', tasteUntil: 1e9 };
    let s = apply(easy, s0, { do: 'model', design: s0.designs[0].id, price: 'bargainPrice' });
    s = apply(easy, s, { do: 'welcome', town: 'mars' });
    // The same company without all that, so that only the difference is compared.
    const plain = { ...s, cash: 900, tours: newGame(easy, 'a').tours, sales: newGame(easy, 'a').sales, newcomers: { ...newGame(easy, 'a').newcomers, next: 1e9 } };
    const ahead = (x: GameState) => cashAhead(easy, x).least.cash;
    const really = (x: GameState) => play(easy, x, 12).s.cash;
    expect(ahead({ ...s, cash: 2000 }) - ahead({ ...plain, cash: 2000 })).toBeLessThan(0);
    expect(Math.abs(ahead({ ...s, cash: 2000 }) - ahead({ ...plain, cash: 2000 }) - (really({ ...s, cash: 2000 }) - really({ ...plain, cash: 2000 })))).toBeLessThan(25);
  });
  test('the next big goal is a home for every group', () => {
    const s = worlds();
    s.newcomers = { ...s.newcomers, homes: { beeKeepers: { town: 'mars', since: 190, happy: 191 } } };
    const goal = bigGoal(data, s)!;
    expect(goal.of).toBeGreaterThan(0);
  });
  test('an older saved game opens with empty cabins, no settlers and an empty window', () => {
    const old = structuredClone(worlds()) as unknown as Record<string, unknown>;
    for (const k of ['tours', 'newcomers', 'sales']) delete old[k];
    for (const c of Object.values(old.colonies as Record<string, Record<string, unknown>>)) delete c.talk;
    const s = openOld(quiet, old as unknown as GameState);
    expect([s.tours, s.newcomers, s.sales]).toEqual([newGame(quiet, 'a').tours, newGame(quiet, 'a').newcomers, newGame(quiet, 'a').sales]);
    expect(go(quiet, s, 3).month).toBe(196);
  });
  test('every group can get everything it wants', () => {
    const jobs = data.townJobs.map(j => j.id);
    const check = (g: Group) => g.wants.every(w => ('has' in w ? data.cargo.some(c => c.id === w.has && c.onlyTo.includes('mars')) : 'job' in w ? jobs.includes(w.job) : 'ware' in w ? data.trade.wares.some(x => x.id === w.ware) && w.ware !== data.worlds[0].ware : true));
    for (const g of data.newcomers.groups) expect(check(g), g.id).toBe(true);
  });
});
