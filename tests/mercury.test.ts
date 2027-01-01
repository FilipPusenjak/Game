// Mercury: a town on rails that flees from the sunrise, power that travels as light, and crews that change.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, asBuilt, asIfOn, beamPlan, bestSpot, bigGoal, canBuildOn, cashAhead, cargoOf, drawMap, gameData as data, isOpen, landRows, litTowns, moodReasons, needsYou, newGame, nextWindow, openOld,
  placeAll, planMonth, railsLast, rideOn, rulesFor, sectionCosts, swapCosts, tryTo, usualMonthlyNet, whyNot, withTowns, worldOf, type Action, type GameData, type GameState, type Machine,
} from '../src/sim';
import { change, go, town } from './helpers';

const MERCURY = 'dawnTrain';
const still: GameData = change(d => {
  d.settings.missions.officeAtStart = null;
  d.settings.breakdowns.percentEachMonth = 0;
  d.events.forEach(e => (e.percentEachGap = 0));
  d.choices.forEach(c => (c.often = 0));
  d.emergencies.forEach(e => (e.often = 0));
  d.rocketParts.forEach(p => { p.risk = 0; p.landRisk = 0; });
  d.specials.first = 1e9;
  d.rival.from = 1e9;
  d.crises.first = 1e9;
  d.investors.payout.sharePercent = 0;
  d.newcomers.first = 1e9;
  d.sales.ideas.first = 1e9;
});
const mercury = worldOf(data, MERCURY);
const rolls = mercury.rolls!;
const { wide } = mercury.map;
const WINDOW = nextWindow(mercury, 250);

const passed = (d: GameData = still, month = WINDOW, luck = 'a'): GameState => {
  const s = town(80, luck, d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 190, alive: 110, of: 112 }];
  s.reached = { mercury: 200 };
  s.month = month;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
const SMALL = { habitat: 1, railDrill: 2, iceCatcher: 1, mirrorWagon: 2, sunCannon: 1, clubHouse: 1 };
const machinesOf = (list: Record<string, number>): Machine[] => Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `here/${cargo}/${i + 1}`, cargo, arrived: 1, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null })));
/** The same company with a train on Mercury. */
const train = (list: Record<string, number> = SMALL, people = 10, d: GameData = still, luck = 'a'): GameState => {
  const s = passed(d, WINDOW + 5, luck);
  const rules = withTowns(d, s);
  const c = s.colonies[MERCURY];
  s.colonies[MERCURY] = { ...c, people, machines: machinesOf(list), flightsSent: 1, stores: { ...c.stores, air: { earth: 0, local: 300 }, food: { earth: 0, local: 200 }, parts: { earth: 0, local: 20 } } };
  placeAll(rules, worldOf(rules, MERCURY), s.colonies[MERCURY]);
  return advance(d, { ...s, month: s.month - 1 });
};
const rails = (s: GameState) => s.colonies[MERCURY].rails!;
const metal = (s: GameState) => s.colonies[MERCURY].materials[rolls.of];
const drive = (s: GameState, goal: number, foreman = true, d = still) => apply(d, s, { do: 'train', world: MERCURY, goal, auto: foreman });
const withMetal = (s: GameState, tonnes: number): GameState => ({ ...s, colonies: { ...s.colonies, [MERCURY]: { ...s.colonies[MERCURY], materials: { ...s.colonies[MERCURY].materials, [rolls.of]: tonnes } } } });

describe('the way to Mercury', () => {
  const ship: Action = { do: 'launch', world: MERCURY, ships: [{ design: 1, load: { settler: 4, habitat: 1, railDrill: 1 } }] };
  test('is open once Mars has passed its test and an explorer has been there', () => {
    const s = passed();
    expect(isOpen(worldOf(withTowns(still, s), MERCURY))).toBe(true);
    expect(whyNot(still, s, ship)).toBeNull();
    expect(isOpen(worldOf(withTowns(still, { ...s, reached: {} }), MERCURY))).toBe(false);
    expect(isOpen(worldOf(withTowns(still, { ...s, passed: [] }), MERCURY))).toBe(false);
  });
  test('the whole first flight lands, and the train has not moved while nobody was there', () => {
    const d = structuredClone(still);
    d.rocketParts.forEach(p => { p.risk = 50; p.landRisk = 50; });
    const two: Action = { do: 'launch', world: MERCURY, ships: [{ design: 1, load: { settler: 4 } }, { design: 1, load: { habitat: 1, railDrill: 1, iceCatcher: 2 } }] };
    for (const luck of ['a', 'b', 'c']) {
      const s = go(d, apply(d, { ...passed(d), luck, cash: 2000 }, two), mercury.travelMonths);
      expect([s.colonies[MERCURY].people, s.colonies[MERCURY].machines.length]).toEqual([4, 4]);
      expect(rails(s).lead).toBeGreaterThanOrEqual(rolls.start - 1);
      expect(rails(s).total).toBeLessThanOrEqual(1);
    }
  });
  test('only wagons carry buildings, and the land beside them is drawn by luck', () => {
    const maps = ['a', 'b', 'c'].map(luck => newGame(data, luck).colonies[MERCURY].map);
    expect(new Set(maps.map(m => m.join())).size).toBe(3);
    for (const map of maps) {
      expect(map.filter(k => k === 'sunWagon')).toHaveLength(6);
      expect(map.filter(k => k === 'landingSite')).toHaveLength(1);
      const c = { ...newGame(data, 'a').colonies[MERCURY], map, machines: [] };
      for (const y of landRows(mercury)) for (let x = 0; x < wide; x++) expect(canBuildOn(data, mercury, c, y * wide + x)).toBe(false);
      const row = (cargo: string) => Math.floor(bestSpot(data, mercury, c, cargo)! / wide);
      // Drills want to reach the ground beside the train, and mirrors the sun at its end.
      expect([2, 4]).toContain(row('railDrill'));
      expect(map[bestSpot(data, mercury, c, 'mirrorWagon')!]).toBe('sunWagon');
      expect(map[bestSpot(data, mercury, c, 'iceCatcher')!]).toBe('wagon');
    }
  });
});

describe('rails and the sun', () => {
  test('one section a month keeps the distance, and the land rolls by', () => {
    const s = drive(train(), rolls.start);
    const next = advance(still, s);
    expect(rails(next)).toMatchObject({ lead: rolls.start, laid: 1, total: rails(s).total + 1 });
    const [a, b] = [s.colonies[MERCURY].map, next.colonies[MERCURY].map];
    for (const y of landRows(mercury)) for (let x = 0; x < wide - 1; x++) expect(b[y * wide + x]).toBe(a[y * wide + x + 1]);
    // What comes in at the front is what was seen ahead.
    expect(landRows(mercury).map(y => b[y * wide + wide - 1])).toEqual(rails(s).coming[0]);
    expect(rails(next).coming).toHaveLength(rolls.ahead);
    // The train itself stays as it is.
    b.forEach((kind, i) => { if (!landRows(mercury).includes(Math.floor(i / wide))) expect(kind).toBe(a[i]); });
    expect(next.colonies[MERCURY].machines.map(m => m.spot)).toEqual(s.colonies[MERCURY].machines.map(m => m.spot));
  });
  test('rails take metal, and the screen says how much and for how long', () => {
    const s = drive(train({ ...SMALL, railDrill: 0 }), rolls.start);
    const price = sectionCosts(still, s, MERCURY);
    const next = advance(still, s);
    expect(metal(next)).toBeCloseTo(metal(s) - price, 5);
    expect(railsLast(still, s, MERCURY)).toBe(Math.floor(metal(s) / price));
    const line = (g: GameState) => needsYou(withTowns(still, g), g).find(n => n.id === `rails/${MERCURY}`);
    expect(line(withMetal(s, 200))).toBeUndefined();
    expect(line(withMetal(s, 2.5 * price))).toMatchObject({ urgent: true, world: MERCURY });
  });
  test('the player chooses how far in front of the sun the train drives', () => {
    let s = drive(withMetal(train(), 150), 4);
    s = advance(still, s);
    expect(rails(s)).toMatchObject({ lead: 3, laid: 2 });
    s = advance(still, s);
    expect(rails(s).lead).toBe(4);
    s = drive(s, 1);
    const before = metal(s);
    s = advance(still, s);
    expect(rails(s)).toMatchObject({ lead: 3, laid: 0, stood: null });
    expect(metal(s)).toBeGreaterThanOrEqual(before);
    s = go(still, s, 2);
    expect(rails(s).lead).toBe(1);
    expect(whyNot(still, s, { do: 'train', world: MERCURY, goal: 0, auto: true })).not.toBeNull();
    expect(whyNot(still, s, { do: 'train', world: 'mars', goal: 2, auto: true })).toMatch(/no wheels/);
  });
  test('no distance is the best for everything', () => {
    const s = train();
    const list = rolls.leads.map((l, lead) => {
      const rules = rulesFor(still, asIfOn(s, MERCURY, { lead }), MERCURY);
      const makes = (cargo: string, good: string) => asBuilt(rules, { cargo, perks: '' }).makes![good];
      return { power: makes('mirrorWagon', 'power'), air: makes('iceCatcher', 'air'), breaks: rulesFor(data, asIfOn(s, MERCURY, { lead }), MERCURY).settings.breakdowns.percentEachMonth, mood: l.mood };
    });
    // Close to the sun there is the most power, and far away the most ice.
    for (let i = 2; i < list.length; i++) {
      expect(list[i].power).toBeLessThan(list[i - 1].power);
      expect(list[i].air).toBeGreaterThan(list[i - 1].air);
    }
    const best = (of: (x: (typeof list)[number]) => number) => list.findIndex(x => of(x) === Math.max(...list.map(of)));
    expect(new Set([best(x => x.power), best(x => x.air), best(x => -x.breaks)]).size).toBe(3);
    expect(best(x => x.mood)).not.toBe(best(x => x.air));
  });
  test('whoever runs out of rails is caught, cuts a building up, and never a home', () => {
    let s = drive(withMetal(train({ ...SMALL, railDrill: 0 }), 0), rolls.start);
    const leads = [rails(s).lead];
    for (let i = 0; i < rolls.start; i++) leads.push(rails((s = advance(still, s))).lead);
    expect(leads).toEqual([2, 1, 0]);
    expect(rails(s).stood).not.toBeNull();
    expect(needsYou(withTowns(still, s), s).find(n => n.id === `rails/${MERCURY}`)).toMatchObject({ urgent: true });
    const count = (g: GameState) => g.colonies[MERCURY].machines.length;
    const before = count(s);
    s = advance(still, s);
    expect(count(s)).toBe(before - 1);
    // One building is enough to get away again.
    expect(rails(s).lead).toBe(1);
    s = go(still, s, 12);
    expect(s.colonies[MERCURY].machines.some(m => m.cargo === 'habitat')).toBe(true);
    expect(s.outcome).toBeNull();
  });
});

describe('junctions', () => {
  const upTo = (s: GameState, d = still): GameState => {
    for (let i = 0; i < 20 && rails(s).next.length === 0; i++) s = advance(d, s);
    return s;
  };
  test('three different ways are seen some months ahead, and one of them is always easy', () => {
    for (const luck of ['a', 'b', 'c', 'd', 'e', 'f']) {
      let s = drive(withMetal(train(SMALL, 10, still, luck), 150), rolls.start);
      for (let k = 0; k < 3; k++) {
        s = upTo(s);
        const { next, way } = rails(s);
        expect(next).toHaveLength(3);
        expect(new Set([way.id, ...next.map(x => x.id)]).size).toBe(4);
        expect(next.some(x => rolls.ways.find(w => w.id === x.id)!.mild)).toBe(true);
        expect(way.left).toBeLessThanOrEqual(rolls.ahead);
        expect(way.left).toBeGreaterThan(0);
        s = go(still, withMetal(s, 150), rolls.ahead + 1);
        expect(next.map(x => x.name)).toContain(rails(s).way.name);
      }
    }
  });
  test('the player picks, sees the new land come, and can still change it until the train is there', () => {
    let s = upTo(drive(withMetal(train(), 150), rolls.start, false));
    expect(rails(s).pick).toBeNull();
    expect(s.news.some(n => n.stop && n.title.includes('junction'))).toBe(true);
    expect(needsYou(withTowns(still, s), s).some(n => n.id === `junction/${MERCURY}`)).toBe(true);
    const way = (pick: number) => apply(still, s, { do: 'way', world: MERCURY, pick });
    for (const pick of [0, 1, 2]) {
      const g = way(pick);
      expect(rails(g).coming).toHaveLength(rolls.ahead);
      expect(needsYou(withTowns(still, g), g).some(n => n.id === `junction/${MERCURY}`)).toBe(false);
      const there = go(still, withMetal(g, 150), rails(g).way.left);
      expect(rails(there).way).toMatchObject({ id: rails(s).next[pick].id, name: rails(s).next[pick].name });
    }
    expect(way(1)).toEqual(apply(still, way(0), { do: 'way', world: MERCURY, pick: 1 }));
    expect(whyNot(still, s, { do: 'way', world: MERCURY, pick: 3 })).toMatch(/no such way/);
    // Whoever does not choose leaves it to the foreman.
    s = go(still, withMetal(s, 150), rolls.ahead + 1);
    expect(rails(s).next).toHaveLength(0);
  });
  test('two drills dig enough on every easy way, and every way is the best for something', () => {
    const s = train();
    const rides = rolls.ways.map(w => ({ id: w.id, mild: w.mild, science: w.science ?? 0, ...rideOn(still, s, MERCURY, w.id) }));
    for (const r of rides) expect(r.digs >= r.rails, `${r.id}: ${r.digs} of ${r.rails}`).toBe(!!r.mild);
    const full = train({ ...SMALL, railDrill: 3, iceCatcher: 2, mirrorWagon: 4, silverDrill: 1 }, 20);
    const all = rolls.ways.map(w => ({ id: w.id, science: w.science ?? 0, breaks: rideOn(data, full, MERCURY, w.id).breaks, ...(({ digs, rails: r, makes, ore }) => ({ spare: digs - r, air: makes.air, power: makes.power, ore }))(rideOn(still, full, MERCURY, w.id)) }));
    const best = (of: (x: (typeof all)[number]) => number) => all.reduce((a, b) => (of(b) > of(a) ? b : a)).id;
    expect([best(x => -x.breaks), best(x => x.spare), best(x => x.air), best(x => x.power), best(x => x.ore), best(x => x.science)]).toEqual(['smoothPlain', 'ironHills', 'darkCraters', 'glassFlats', 'silverCliffs', 'blueHollows']);
  });
  test('the same decisions give the same land, whatever else happens', () => {
    const run = (cash: number) => go(still, drive({ ...train(), cash }, rolls.start), 30).colonies[MERCURY];
    const [a, b] = [run(3000), run(4000)];
    expect(a.map).toEqual(b.map);
    expect(a.rails).toEqual(b.rails);
  });
});

describe('power that travels as light', () => {
  const dish = (s: GameState, world: string, n: number): GameState => {
    const g = structuredClone(s);
    const rules = withTowns(still, g);
    g.colonies[world].machines.push(...machinesOf({ sunDish: n }).map(m => ({ ...m, id: `${world}${m.id}` })));
    placeAll(rules, worldOf(rules, world), g.colonies[world]);
    return g;
  };
  const power = (s: GameState, world: string) => planMonth(rulesFor(still, s, world), s.colonies[world], s.month).flows.power;
  test('a cannon without any dish sells its light to Earth, and the money shown is the money that moves', () => {
    const s = drive(train(), rolls.start);
    const plan = beamPlan(still, s);
    expect(plan).toMatchObject({ sent: cargoOf(data, 'sunCannon').beams, sold: cargoOf(data, 'sunCannon').beams, towns: [] });
    const next = advance(still, s);
    expect(next.lastMoney.find(l => l.label === 'Light sold to Earth')!.amount).toBeCloseTo(plan.pays, 2);
    expect(litTowns(withTowns(still, s), s)).toEqual({ lit: 0, all: 1 });
  });
  test('a dish makes as much power as the light that reaches it, and none without', () => {
    const s = dish(drive(train(), rolls.start), 'mars', 2);
    const before = advance(still, drive(train(), rolls.start));
    const lit = advance(still, s);
    expect(beamPlan(still, lit)).toMatchObject({ sold: 0, towns: [{ id: 'mars', could: 160, gets: 80 }] });
    expect(lit.colonies.mars.beams).toBe(80);
    const most = (g: GameState) => power(g, 'mars').made;
    const none = advance(still, { ...s, colonies: { ...s.colonies, [MERCURY]: { ...s.colonies[MERCURY], machines: s.colonies[MERCURY].machines.filter(m => m.cargo !== 'sunCannon') } } });
    expect(none.colonies.mars.beams).toBe(0);
    expect(most(lit)).toBeGreaterThanOrEqual(most(before));
    const makes = (g: GameState) => asBuilt(rulesFor(still, g, 'mars'), { cargo: 'sunDish', perks: '' }).makes!.power;
    expect([makes(lit), makes(none)]).toEqual([40, 0]);
    expect(needsYou(withTowns(still, lit), lit).some(n => n.id === 'dark')).toBe(true);
    expect(litTowns(withTowns(still, lit), lit).lit).toBe(1);
  });
  test('every town gets one before any town gets two', () => {
    const s = dish(dish(drive(train({ ...SMALL, mirrorWagon: 4, sunCannon: 2 }, 16), rolls.start), 'mars', 3), 'ceres', 1);
    s.colonies.ceres = { ...s.colonies.ceres, people: 10 };
    const plan = beamPlan(still, s);
    expect(plan.towns.map(t => [t.id, t.could])).toEqual([['mars', 240], ['ceres', 80]]);
    // Ceres has its one dish full before Mars gets a second one.
    expect(plan.towns[1].gets).toBe(80);
    expect(plan.towns[0].gets).toBe(plan.sent - 80);
    expect(plan.pays).toBe(0);
  });
  test('the first streets pay the most, and Earth only wants so much', () => {
    const pays = (n: number) => beamPlan(still, train({ ...SMALL, mirrorWagon: 2 * n, sunCannon: n }, 30)).pays;
    const [one, two] = [pays(1), pays(2)];
    expect(two).toBeGreaterThan(one);
    expect(two).toBeLessThan(2 * one);
  });
  test('light with a dish beats light that is sold: a dish saves more than Earth pays', () => {
    const reactor = cargoOf(data, 'reactor');
    const cost = cargoOf(data, 'sunDish').priceMillions / reactor.wearsOutAfterMonths!;
    expect(cost).toBeLessThan(reactor.priceMillions / reactor.wearsOutAfterMonths!);
  });
  test('the big goal for Mercury is light for every town', () => {
    const s = train();
    for (const p of data.solarSystem.places.filter(p => p.trip)) s.reached[p.id] = 200;
    s.colonies.ceres = { ...s.colonies.ceres, people: 10 };
    s.reached.venus = 200;
    s.colonies.venusSky = { ...s.colonies.venusSky, people: 10 };
    s.holidays = { ...s.holidays, rested: 100 };
    s.colonies.europa = { ...s.colonies.europa, people: 10 };
    s.colonies.kraken = { ...s.colonies.kraken, people: 10 };
    expect(bigGoal(withTowns(still, s), s)!.title).toMatch(/Light for every town/);
  });
});

describe('one shift, and then home', () => {
  const shift = (s: GameState, option: string) => apply(still, s, { do: 'shift', world: MERCURY, option });
  const swaps = (s: GameState, months: number) => {
    const found: number[] = [];
    for (let i = 0; i < months; i++) {
      s = advance(still, s);
      const line = s.lastMoney.find(l => l.label.startsWith('New crew'));
      if (line) found.push(line.amount);
    }
    return found;
  };
  test('others come at the end of every shift, and it costs what the screen says', () => {
    for (const o of mercury.shifts!.options) {
      const s = shift(drive({ ...train(), cash: 3000 }, rolls.start), o.id);
      const list = swaps(s, 24);
      expect(Math.abs(list.length - 24 / o.months)).toBeLessThanOrEqual(1);
      expect(list.every(x => x === -swapCosts(mercury, 10))).toBe(true);
    }
    expect(whyNot(still, train(), { do: 'shift', world: MERCURY, option: 'never' })).toMatch(/no such shift/);
    expect(whyNot(still, train(), { do: 'shift', world: 'mars', option: 'fourMonths' })).toMatch(/as long as they like/);
  });
  test('short shifts make people happier, and long ones cost less', () => {
    const results = mercury.shifts!.options.map(o => {
      let s = shift(drive({ ...train(), cash: 3000 }, rolls.start), o.id);
      let mood = 0;
      for (let i = 0; i < 24; i++) mood += (s = advance(still, s)).colonies[MERCURY].mood;
      return { mood, costs: swapCosts(mercury, 10) / o.months };
    });
    for (let i = 1; i < results.length; i++) {
      expect(results[i].mood).toBeLessThan(results[i - 1].mood);
      expect(results[i].costs).toBeLessThan(results[i - 1].costs);
    }
  });
  test('without money the crew stays, and grumbles', () => {
    let s = shift(drive(train(), rolls.start), 'fourMonths');
    const first = s.colonies[MERCURY].shift!.since;
    while (s.month < first + 3) s = { ...advance(still, s), cash: 2000 };
    s = advance(still, { ...s, cash: -400 });
    expect(s.colonies[MERCURY].shift).toMatchObject({ since: first, late: true });
  });
  test('the cash forecast knows when the next crew comes, and what the light brings', () => {
    let s = drive({ ...train(), cash: 2000 }, rolls.start);
    // The ship with the food comes once the first stores are used up.
    for (let i = 0; i < 20; i++) s = { ...advance(still, s), cash: 2000 };
    for (let i = 0; i < 9; i++) {
      const ahead = cashAhead(still, s);
      const now = s.cash;
      s = advance(still, s);
      expect(s.cash - now, `month ${i}`).toBeCloseTo(ahead.eachMonth, 0);
    }
    expect(Number.isFinite(usualMonthlyNet(withTowns(still, s), s))).toBe(true);
  });
  test('people on Mercury feel the rattling and the months away', () => {
    const s = train();
    const d = rulesFor(still, s, MERCURY);
    const words = moodReasons(d, worldOf(d, MERCURY), s.colonies[MERCURY], s.month, planMonth(d, s.colonies[MERCURY], s.month)).map(r => r.words);
    expect(words.some(w => /rattling/.test(w))).toBe(true);
    expect(words).toContain('They have just come');
  });
});

describe('living with it', () => {
  test('a mayor keeps the train in front of the sun, buys cannons for dishes, and nobody dies', () => {
    for (const luck of ['a', 'b']) {
      let s = train({ habitat: 1, railDrill: 1, iceCatcher: 1, mirrorWagon: 1 }, 10, still, luck);
      s.cash = 3000;
      expect(tryTo(still, s, { do: 'mayor', world: MERCURY, style: 'carefulMayor', budget: 350, calls: false, rules: true })).toBe(true);
      const leads: number[] = [];
      let sent = 0;
      for (let i = 0; i < 60; i++) {
        s.cash = 3000;
        s = advance(still, s);
        if (i > 12) leads.push(rails(s).lead);
        if (i >= 48) sent += beamPlan(still, s).sent / 12;
      }
      expect(Math.min(...leads)).toBeGreaterThan(0);
      expect(s.colonies[MERCURY].deaths).toBe(0);
      // It sends light most of the time, not only now and then.
      expect(sent).toBeGreaterThan(45);
    }
  });
  test('real luck: a small train with two drills and a foreman lives for eight years', () => {
    const d = change(x => { x.specials.first = 1e9; x.rival.from = 1e9; x.crises.first = 1e9; x.choices.forEach(c => (c.often = 0)); x.emergencies.forEach(e => (e.often = 0)); x.newcomers.first = 1e9; });
    for (const luck of ['a', 'b', 'c', 'd']) {
      let s = drive(train(SMALL, 10, d, luck), rolls.start, true, d);
      for (let i = 0; i < 96 && !s.outcome; i++) s = { ...advance(d, s), cash: 2000 };
      expect([luck, s.colonies[MERCURY].people > 6, rails(s).lead > 0]).toEqual([luck, true, true]);
    }
  });
  test('whoever leaves the train empty finds it where it was built', () => {
    const s = drive(train(), rolls.start);
    const on = go(still, s, 6);
    expect(rails(on).total).toBeGreaterThan(5);
    const empty = advance(still, { ...on, colonies: { ...on.colonies, [MERCURY]: { ...on.colonies[MERCURY], people: 0 } } });
    const fresh = newGame(still, 'a').colonies[MERCURY];
    expect(rails(empty)).toEqual(fresh.rails);
    expect(empty.colonies[MERCURY].map).toEqual(fresh.map);
  });
  test('a game saved before Mercury opens, and the train can be built there later', () => {
    const s = newGame(data, 'a');
    const old = JSON.parse(JSON.stringify(s));
    delete old.colonies[MERCURY];
    for (const c of Object.values(old.colonies) as Record<string, unknown>[]) delete c.beams;
    const open = openOld(data, old);
    expect(open.colonies[MERCURY].rails).toEqual(s.colonies[MERCURY].rails);
    expect(open.colonies[MERCURY].map).toEqual(s.colonies[MERCURY].map);
    expect(open.colonies.mars.beams).toBe(0);
  });
  test('nothing about the train is drawn twice from the same luck', () => {
    expect(drawMap(data, worldOf(data, 'mars'), 'a')).toEqual(newGame(data, 'a').colonies.mars.map);
  });
});
