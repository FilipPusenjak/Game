// Venus: a town that hangs from balloons, as high as the player wants, and holidays for everybody.
import { describe, expect, test } from 'vitest';
import {
  advance, afterLanding, apply, asBuilt, asIfAt, bestSpot, bigGoal, cashAhead, drawMap, gameData as data, holidayMood, holidayPlan, isOpen, liftAt, loadWeighs, moodReasons, needsYou, newGame, nextWindow, openOld,
  perksAt, placeAll, planMonth, rulesFor, spareLift, tiredNow, tryTo, weightOf, whyNot, withTowns, worldOf, type Action, type GameData, type GameState, type Machine,
} from '../src/sim';
import { change, colony, go, town } from './helpers';

const VENUS = 'venusSky';
const calm: GameData = change(d => {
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
/** The same without any weather above Venus. */
const still: GameData = structuredClone(calm);
worldOf(still, VENUS).floats!.weather = [];
const floats = worldOf(data, VENUS).floats!;
const WINDOW = nextWindow(worldOf(data, VENUS), 250);

const passed = (d: GameData = still, month = WINDOW): GameState => {
  const s = town(80, 'a', d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 190, alive: 110, of: 112 }];
  s.reached = { venus: 200 };
  s.month = month;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
const SMALL = { habitat: 1, balloon: 3, cloudStill: 1, solarField: 2, cloudHotel: 1 };
/** The same company with a town above Venus. */
const sky = (list: Record<string, number> = SMALL, people = 12, d: GameData = still, at = 2): GameState => {
  const s = passed(d, WINDOW + 6);
  const rules = withTowns(d, s);
  const c = s.colonies[VENUS];
  const machines: Machine[] = Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `here/${cargo}/${i + 1}`, cargo, arrived: 1, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null })));
  s.colonies[VENUS] = { ...c, people, machines, flightsSent: 1, stores: { ...c.stores, air: { earth: 0, local: 300 }, food: { earth: 0, local: 200 }, parts: { earth: 0, local: 20 } }, floats: { ...c.floats!, at, goal: at, next: 1e6 } };
  placeAll(rules, worldOf(rules, VENUS), s.colonies[VENUS]);
  return advance(d, { ...s, month: s.month - 1 });
};
const at = (s: GameState) => s.colonies[VENUS].floats!.at;
const weight = (s: GameState) => weightOf(withTowns(still, s), worldOf(data, VENUS), s.colonies[VENUS]);
const height = (s: GameState, level: number, captain = true, d = still) => apply(d, s, { do: 'height', world: VENUS, level, captain });

describe('the way to Venus', () => {
  const ship: Action = { do: 'launch', world: VENUS, ships: [{ design: 1, load: { settler: 4, habitat: 1, balloon: 1 } }] };
  test('is open once Mars has passed its test and an explorer has been there', () => {
    const s = passed();
    expect(isOpen(worldOf(withTowns(still, s), VENUS))).toBe(true);
    expect(whyNot(still, s, ship)).toBeNull();
    expect(isOpen(worldOf(withTowns(still, { ...s, reached: {} }), VENUS))).toBe(false);
    expect(isOpen(worldOf(withTowns(still, { ...s, passed: [] }), VENUS))).toBe(false);
    expect(bigGoal(withTowns(still, s), s)!.title).toMatch(/Ceres|above Venus/);
  });
  test('the whole first flight lands, because a crew without its crates could not live there', () => {
    const d = structuredClone(still);
    d.rocketParts.forEach(p => { p.risk = 50; p.landRisk = 50; });
    const two: Action = { do: 'launch', world: VENUS, ships: [{ design: 1, load: { settler: 4 } }, { design: 1, load: { habitat: 1, balloon: 2, cloudStill: 1 } }] };
    for (const luck of ['a', 'b', 'c']) {
      const s = go(d, apply(d, { ...passed(d), luck, cash: 2000 }, two), worldOf(d, VENUS).travelMonths);
      expect([s.colonies[VENUS].people, s.colonies[VENUS].machines.length]).toEqual([4, 4]);
    }
  });
  test('the town is round, and there is nothing beside its edge', () => {
    const world = worldOf(data, VENUS);
    for (const luck of ['a', 'b', 'c']) {
      const map = drawMap(data, world, luck);
      expect(map.filter(k => k === 'openSky')).toHaveLength(12);
      expect(map.filter(k => k === 'mastPost')).toHaveLength(5);
      expect(map.filter(k => k === 'landingSite')).toHaveLength(1);
      const c = { ...newGame(data, luck).colonies[VENUS], map, machines: [] };
      const edge = (i: number) => perksAt(data, world, c, 'cloudHotel', i).some(r => r.beside === 'openSky');
      expect(map.filter((k, i) => k !== 'openSky' && edge(i)).length).toBeGreaterThan(14);
      expect(edge(27)).toBe(false);
      expect(edge(24)).toBe(true);
      expect(map[bestSpot(data, world, c, 'balloon')!]).toBe('mastPost');
      expect(edge(bestSpot(data, world, c, 'cloudHotel')!)).toBe(true);
    }
  });
});

describe('weight and height', () => {
  test('everything weighs something, and balloons carry less the higher they are', () => {
    const s = sky();
    const world = worldOf(withTowns(still, s), VENUS);
    expect(weight(s)).toBe(2 + 8 + 2 * 8 + 22 + 6);
    expect(loadWeighs(still, world, { settler: 10, cloudStill: 1, balloon: 2, packedFood: 5 })).toBe(13);
    const lifts = floats.levels.map((_, l) => liftAt(still, s, VENUS, l));
    expect([...lifts].sort((a, b) => b - a)).toEqual(lifts);
    expect(lifts[2]).toBe(20 + 3 * 38);
    // A broken balloon carries nothing.
    const broken = structuredClone(s);
    broken.colonies[VENUS].machines.find(m => m.cargo === 'balloon')!.repair = { tonnes: 1, months: 1 };
    expect(liftAt(still, broken, VENUS)).toBe(lifts[2] - 38);
  });
  test('no height is the best for everything', () => {
    const s = sky();
    const list = floats.levels.map((l, i) => {
      const rules = rulesFor(still, asIfAt(s, VENUS, i), VENUS);
      const makes = (cargo: string, good: string) => asBuilt(rules, { cargo, perks: '' }).makes![good];
      return { view: worldOf(rules, VENUS).floats!.view, sun: makes('solarField', 'power'), air: makes('cloudStill', 'air'), lift: l.lift, mood: l.mood };
    });
    for (let i = 1; i < list.length; i++) {
      expect(list[i].view).toBeGreaterThan(list[i - 1].view);
      expect(list[i].sun).toBeGreaterThan(list[i - 1].sun);
      expect(list[i].mood).toBeGreaterThan(list[i - 1].mood);
      expect(list[i].lift).toBeLessThan(list[i - 1].lift);
      expect(list[i].air).toBeLessThanOrEqual(list[i - 1].air);
    }
    // The rules really change with the height, not only when somebody asks.
    expect(worldOf(rulesFor(still, asIfAt(s, VENUS, 4), VENUS), VENUS).floats!.view).toBeCloseTo(1.7);
  });
  test('it goes up and down by one level a month, and never higher than its balloons can carry', () => {
    let s = height(sky(), 4);
    expect(at((s = advance(still, s)))).toBe(3);
    const top = liftAt(still, s, VENUS, 4);
    s = go(still, s, 3);
    expect(at(s)).toBe(weight(s) <= top ? 4 : 3);
    s = height(s, 0);
    const before = at(s);
    expect(at(advance(still, s))).toBe(before - 1);
    expect(whyNot(still, s, { do: 'height', world: VENUS, level: 9, captain: true })).toMatch(/no such height/);
    expect(whyNot(still, s, { do: 'height', world: 'mars', level: 1, captain: true })).toMatch(/does not float/);
  });
  test('the loading screen knows what the town will weigh, and nobody sinks before the crates are open', () => {
    const s = sky({ ...SMALL, balloon: 4 });
    const world = worldOf(withTowns(still, s), VENUS);
    const load = { cloudHotel: 2, balloon: 1, settler: 3 };
    const then = afterLanding(withTowns(still, s), s, world, [load])!;
    const ship = { name: 'Heron', build: s.designs[1].build, paint: 1, load };
    let now: GameState = { ...s, flights: [{ id: 99, world: VENUS, launched: s.month, lands: s.month + 1, ships: [ship] } as never] };
    expect(afterLanding(withTowns(still, s), now, world, [])).toEqual(then);
    now = advance(still, now);
    expect(now.colonies[VENUS].people).toBe(15);
    expect(weight(now)).toBe(then.weighs);
    expect(now.colonies[VENUS].floats!.sank).toBeNull();
    // With the new balloon on an ordinary square it carries what the screen said, and a mast would carry more.
    expect(then.weighs).toBeLessThanOrEqual(then.carries);
    const spot = now.colonies[VENUS].map.findIndex((_, i) => whyNot(still, now, { do: 'place', world: VENUS, machine: now.colonies[VENUS].machines.find(m => m.spot === null && m.cargo === 'balloon')!.id, spot: i }) === null && now.colonies[VENUS].map[i] !== 'mastPost');
    now = apply(still, now, { do: 'place', world: VENUS, machine: now.colonies[VENUS].machines.find(m => m.spot === null && m.cargo === 'balloon')!.id, spot });
    expect(liftAt(still, now, VENUS, 2)).toBe(then.carries);
  });
  test('whoever builds too much sinks, and at the very bottom something goes overboard, but never a home', () => {
    const s = sky({ habitat: 2, balloon: 1, cloudHotel: 4, reactor: 2, cloudStill: 1 }, 20);
    expect(weight(s)).toBeGreaterThan(liftAt(still, s, VENUS));
    expect(needsYou(withTowns(still, s), s).find(n => n.id === 'heavy')).toMatchObject({ urgent: true, world: VENUS });
    let now = s;
    const levels = [at(s)];
    for (let i = 0; i < 3; i++) levels.push(at((now = advance(still, now))));
    expect(levels.slice(-1)).toEqual([0]);
    const count = (g: GameState, cargo: string) => g.colonies[VENUS].machines.filter(m => m.cargo === cargo).length;
    now = go(still, now, 8);
    expect(count(now, 'cloudHotel')).toBeLessThan(4);
    expect([count(now, 'habitat'), count(now, 'balloon')]).toEqual([2, 1]);
    expect(weight(now)).toBeLessThanOrEqual(liftAt(still, now, VENUS, 0));
    expect(now.outcome).toBeNull();
    expect(now.colonies[VENUS].people).toBe(20);
    // The only still is kept as long as there is anything else. Without it nobody could breathe.
    expect(count(now, 'cloudStill')).toBe(1);
    const late = go(still, sky({ habitat: 1, balloon: 0, cloudStill: 1, solarField: 2, cloudHotel: 1 }, 10), 6);
    expect(['cloudHotel', 'solarField', 'cloudStill'].map(k => count(late, k))).toEqual([0, 1, 1]);
  });
});

describe('weather and the captain', () => {
  const only = (id: string): GameData => {
    const d = structuredClone(calm);
    const f = worldOf(d, VENUS).floats!;
    f.weather = f.weather.filter(w => w.id === id);
    return d;
  };
  const soon = (d: GameData, level: number, captain: boolean): GameState => {
    const s = sky({ ...SMALL, balloon: 6 }, 12, d, level);
    s.colonies[VENUS].floats = { ...s.colonies[VENUS].floats!, captain, next: s.month + 4 };
    return s;
  };
  test('it is known two months ahead, comes on that day, and goes again', () => {
    const d = only('acidFog');
    let s = soon(d, 2, false);
    const starts = s.month + 4;
    while (!s.colonies[VENUS].floats!.weather) s = advance(d, s);
    expect(starts - s.month).toBe(floats.warnMonths);
    expect(s.colonies[VENUS].floats!.weather).toMatchObject({ id: 'acidFog', starts });
    const view = (g: GameState) => worldOf(rulesFor(d, g, VENUS), VENUS).floats!.view;
    expect(view(s)).toBe(1);
    while (s.month < starts) s = advance(d, s);
    expect(view(s)).toBe(0.5);
    const { ends } = s.colonies[VENUS].floats!.weather!;
    while (s.month < ends) s = advance(d, s);
    expect(s.colonies[VENUS].floats!.weather).toBeNull();
    expect(view(s)).toBe(1);
  });
  test('the captain leaves before bad weather comes, and returns. Without the captain the town stays', () => {
    for (const [id, level] of [['acidFog', 2], ['greatWind', 3]] as const) {
      const d = only(id);
      const kind = floats.weather.find(w => w.id === id)!;
      for (const captain of [true, false]) {
        let s = soon(d, level, captain);
        const { next } = s.colonies[VENUS].floats!;
        while (s.month < next + 1) s = advance(d, s);
        const hit = at(s) >= kind.from && at(s) <= kind.to;
        expect(hit, `${id} ${captain}`).toBe(!captain);
        s = go(d, s, kind.monthsHigh + 1);
        expect(at(s)).toBe(level);
      }
    }
  });
  test('the captain goes down to fill the tanks, and up again when they are full', () => {
    let s = sky({ ...SMALL, balloon: 6 }, 12, still, 4);
    s.colonies[VENUS].stores.air = { earth: 0, local: 60 };
    const seen = new Set<number>();
    let least = Infinity;
    for (let i = 0; i < 40; i++) {
      s = advance(still, s);
      seen.add(at(s));
      least = Math.min(least, s.colonies[VENUS].stores.air.local);
    }
    expect(seen.has(4) && (seen.has(2) || seen.has(3))).toBe(true);
    expect(least).toBeGreaterThan(0);
    expect(s.colonies[VENUS].people).toBe(12);
  });
  test('"What now?" speaks of golden light, and of bad weather only if the captain may not leave', () => {
    const now = (d: GameData, level: number, captain: boolean) => {
      let s = soon(d, level, captain);
      while (!s.colonies[VENUS].floats!.weather) s = advance(d, s);
      return needsYou(withTowns(d, s), s).some(n => n.id.startsWith('weather'));
    };
    expect(now(only('goldenLight'), 2, true)).toBe(true);
    expect(now(only('goldenLight'), 3, true)).toBe(false);
    expect(now(only('acidFog'), 2, true)).toBe(false);
    expect(now(only('acidFog'), 2, false)).toBe(true);
  });
});

describe('holidays', () => {
  const share = (s: GameState, own: number) => apply(still, s, { do: 'holidays', own });
  const line = (s: GameState, label: string) => s.lastMoney.find(l => l.label === label)?.amount ?? 0;
  test('the money shown is the money that moves', () => {
    for (const own of [0, 40, 100]) {
      const s = share(sky(), own);
      const plan = holidayPlan(still, s);
      const next = advance(still, s);
      expect(line(next, 'Holiday guests')).toBeCloseTo(plan.pays, 1);
      expect(line(next, 'Holidays for your people')).toBeCloseTo(-plan.costs, 1);
      expect(plan.own + plan.guests).toBe(plan.beds);
      // The forecast moves by just as much as the account does.
      const other = share(sky(), 20);
      expect(cashAhead(still, s).eachMonth - cashAhead(still, other).eachMonth).toBeCloseTo(next.cash - advance(still, other).cash, 1);
    }
  });
  test('beds for guests bring money, and beds for your own people make every other town happier', () => {
    const [mine, theirs] = [share(sky(), 100), share(sky(), 0)];
    expect(holidayPlan(still, theirs).net).toBeGreaterThan(holidayPlan(still, mine).net);
    const [a, b] = [go(still, mine, 20), go(still, theirs, 20)];
    expect(a.holidays.rested).toBeGreaterThan(50);
    expect(b.holidays.rested).toBe(0);
    const words = (g: GameState, world: string) => {
      const d = rulesFor(still, g, world);
      return moodReasons(d, worldOf(d, world), g.colonies[world], g.month, planMonth(d, g.colonies[world], g.month)).map(r => r.words);
    };
    expect(words(a, 'mars')).toContain(data.holidays.words.rested);
    expect(words(a, VENUS)).not.toContain(data.holidays.words.rested);
    expect(words(b, 'mars')).not.toContain(data.holidays.words.rested);
  });
  test('people far from Earth get tired of it, a little more every year, and a holiday helps', () => {
    const s = passed();
    const { afterMonths, most } = data.holidays.tired;
    const later = (months: number) => ({ ...s, month: s.passed[0].month + months });
    expect(tiredNow(still, later(afterMonths))).toBe(0);
    expect(tiredNow(still, later(afterMonths + 1))).toBe(1);
    expect(tiredNow(still, later(afterMonths + 25))).toBe(3);
    expect(tiredNow(still, later(1000))).toBe(most);
    expect(tiredNow(still, { ...later(1000), passed: [] })).toBe(0);
    // "What now?" says where to go, before and after an explorer has been there.
    const line = (g: GameState) => needsYou(withTowns(still, g), g).find(n => n.id === 'tired');
    expect(line(later(afterMonths))).toBeUndefined();
    expect(line(later(afterMonths + 25))).toMatchObject({ where: 'world', world: VENUS });
    expect(line({ ...later(afterMonths + 25), reached: {} })).toMatchObject({ where: 'sky' });
    expect(holidayMood(still, { ...later(1000), holidays: { own: 50, rested: 100 } })).toEqual([{ words: data.holidays.words.rested, points: data.holidays.cheers }]);
  });
  test('nobody comes from Earth while nobody may launch there, and nobody goes on holiday without money', () => {
    const s = share(sky(), 50);
    const grounded: GameState = { ...s, crisis: { id: 'yearOnGround', strikes: s.month, ends: s.month + 6, grounds: true } as unknown as GameState['crisis'] };
    expect(holidayPlan(still, grounded).pays).toBe(0);
    const poor = advance(still, { ...s, cash: -500 });
    expect(line(poor, 'Holidays for your people')).toBe(0);
  });
  test('a hotel has more beds at the edge, and fewer beside a balloon', () => {
    const world = worldOf(data, VENUS);
    const beds = (perk: string) => asBuilt(rulesFor(still, sky(), VENUS), { cargo: 'cloudHotel', perks: String(data.cargo.find(c => c.id === 'cloudHotel')!.spots!.findIndex(r => r.beside === perk)) }).guestBeds!;
    expect(world.map.around).toBe('openSky');
    expect(beds('openSky')).toBe(25);
    expect(beds('balloon')).toBe(14);
  });
  test('founded towns count too', () => {
    const s = sky();
    const before = holidayPlan(still, s).people;
    s.towns = [{ id: 'mars-2', of: 'mars', name: 'Second', spot: 3, form: 'flatLand', founded: 200 }] as GameState['towns'];
    s.colonies['mars-2'] = colony(30, { habitat: 3 });
    expect(holidayPlan(still, s).people).toBe(before + 30);
  });
});

describe('living with it', () => {
  test('a mayor sends balloons before anything heavy, and nobody dies', () => {
    let s = sky({ habitat: 1, balloon: 1, cloudStill: 1, solarField: 2 }, 12);
    s.cash = 3000;
    expect(tryTo(still, s, { do: 'mayor', world: VENUS, style: 'carefulMayor', budget: 200, calls: false, rules: true })).toBe(true);
    for (let i = 0; i < 60; i++) {
      s.cash = 3000;
      s = advance(still, s);
      const rules = withTowns(still, s);
      const c = s.colonies[VENUS];
      if (c.machines.every(m => m.spot !== null)) expect(spareLift(rules, worldOf(rules, VENUS), c)).toBeGreaterThanOrEqual(0);
    }
    expect(s.colonies[VENUS].machines.filter(m => m.cargo === 'balloon').length).toBeGreaterThan(1);
    expect(s.colonies[VENUS].deaths).toBe(0);
  });
  test('a game saved before Venus opens, and its town can hang there later', () => {
    const s = newGame(data, 'a');
    const old = JSON.parse(JSON.stringify(s));
    delete old.holidays;
    delete old.colonies[VENUS];
    const open = openOld(data, old);
    expect(open.colonies[VENUS].floats).toEqual(s.colonies[VENUS].floats);
    expect(open.holidays).toEqual(s.holidays);
  });
});
