// Europa: a town dug into the ice, radiation that falls with every level, and a dark sea with something in it.
import { describe, expect, test } from 'vitest';
import {
  advance, apply, beside, bestSpot, canMelt, cargoOf, deepest, depthAt, diveMonths, diveSpots, doseNow, drillsDo, foremansIce, freeRooms, gameData as data, isOpen, isSolid, jarsFrom,
  levelFits, moodReasons, needsYou, newGame, nextWindow, openOld, placeAll, planMonth, radiationOn, refuelsFor, rulesFor, seaBeside, springsFound, springsLeft, standing, stepsDown, storyNeeds, techOf,
  tryTo, warmth, whyNot, withTowns, workAt, worldOf, type Action, type GameData, type GameState, type Machine,
} from '../src/sim';
import { change, go, town } from './helpers';

const EUROPA = 'europa';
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
const europa = worldOf(data, EUROPA);
const ice = europa.ice!;
const sea = europa.sea!;
const { wide, deep } = europa.map;
const WINDOW = nextWindow(europa, 250);

const passed = (d: GameData = still, month = WINDOW, luck = 'a'): GameState => {
  const s = town(80, luck, d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 190, alive: 110, of: 112 }];
  s.reached = { jupiterMoons: 200 };
  s.month = month;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
const FIRST = { habitat: 1, meltDrill: 2, iceMelter: 1, reactor: 1, waterWall: 1, deepLab: 1 };
const machinesOf = (list: Record<string, number>): Machine[] => Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `here/${cargo}/${i + 1}`, cargo, arrived: WINDOW, spot: null, perks: '', outUntil: 0, hitBy: null, repair: null })));
/** The same company with a town in the ice. "down" opens one shaft to that level, and a whole floor there. */
const under = (list: Record<string, number> = FIRST, people = 12, down = 0, d: GameData = still, luck = 'a'): GameState => {
  const s = passed(d, WINDOW + 10, luck);
  const rules = withTowns(d, s);
  const c = s.colonies[EUROPA];
  const map = c.map.slice();
  map.forEach((k, i) => { const level = depthAt(europa, i); if (level > 0 && level <= down && (i % wide === 4 || level === down)) map[i] = ice.kinds.find(x => x.id === k)?.becomes ?? k; });
  s.colonies[EUROPA] = { ...c, people, map, machines: machinesOf(list), flightsSent: 1, ice: { ...c.ice!, next: 1e6 }, stores: { ...c.stores, air: { earth: 0, local: 300 }, food: { earth: 0, local: 200 }, parts: { earth: 0, local: 20 } } };
  placeAll(rules, worldOf(rules, EUROPA), s.colonies[EUROPA]);
  return advance(d, { ...s, month: s.month - 1 });
};
const at = (s: GameState) => s.colonies[EUROPA];
const melt = (s: GameState, spot: number, d = still) => apply(d, s, { do: 'melt', world: EUROPA, spot });
const foreman = (s: GameState, d = still) => apply(d, s, { do: 'iceRules', world: EUROPA, auto: true, hide: true });
const stormNow = (s: GameState): GameState => ({ ...s, colonies: { ...s.colonies, [EUROPA]: { ...at(s), ice: { ...at(s).ice!, storm: null, next: s.month + 1 } } } });
const LAB = { ...FIRST, habitat: 3, iceMelter: 2, reactor: 2, subDock: 1, wetLab: 1 };
const atSea = (people = 24, luck = 'a', d: GameData = still) => under(LAB, people, deep - 1, d, luck);
const dock = (s: GameState) => standing(at(s)).find(m => cargoOf(data, m.cargo).dives)!;

describe('the way to Europa', () => {
  const ship: Action = { do: 'launch', world: EUROPA, ships: [{ design: 1, load: { settler: 4, habitat: 1 } }] };
  const fuelled = (tonnes: number): GameState => { const s = passed(); s.colonies.ceres.materials.fuel = tonnes; return s; };
  test('is open once Mars has passed its test and an explorer has been there', () => {
    const s = fuelled(100);
    expect(isOpen(worldOf(withTowns(still, s), EUROPA))).toBe(true);
    expect(isOpen(worldOf(withTowns(still, { ...s, reached: {} }), EUROPA))).toBe(false);
    expect(isOpen(worldOf(withTowns(still, { ...s, passed: [] }), EUROPA))).toBe(false);
  });
  test('goes past Ceres: without its fuel no ship can leave, and a ship that leaves uses it up', () => {
    const { tonnes } = europa.refuels!;
    expect(whyNot(still, fuelled(0), ship)).toMatch(/fuel/);
    const s = fuelled(tonnes + 5);
    expect(refuelsFor(s, europa)).toBe(1);
    const legs = s.designs.find(d => !whyNot(still, s, { ...ship, ships: [{ design: d.id, load: { settler: 4, habitat: 1 } }] } as Action));
    expect(legs).toBeDefined();
    const after = apply(still, s, { ...ship, ships: [{ design: legs!.id, load: { settler: 4, habitat: 1 } }] } as Action);
    expect(after.colonies.ceres.materials.fuel).toBe(5);
  });
});

describe('the slice through the ice', () => {
  test('is the same for the same luck number, and another one for others', () => {
    expect(newGame(data, 'a').colonies.europa.map).toEqual(newGame(data, 'a').colonies.europa.map);
    expect(new Set('abcdefgh'.split('').map(l => newGame(data, l).colonies.europa.map.join())).size).toBe(8);
  });
  test('has room for the first ship, and every level can be reached', () => {
    for (const l of 'abcdefghij'.split('')) {
      const s = under(FIRST, 12, 0, still, l);
      expect(at(s).machines.filter(m => m.spot === null)).toEqual([]);
      expect(canMelt(europa, at(s)).length).toBeGreaterThan(3);
    }
  });
  test('only ice beside an open room can be melted, and squares can wait in a row', () => {
    const s = under();
    const [next] = canMelt(europa, at(s));
    const far = at(s).map.findIndex((_, i) => depthAt(europa, i) === deep - 1);
    expect(whyNot(still, s, { do: 'melt', world: EUROPA, spot: far })).toMatch(/too far/);
    const one = melt(s, next);
    const behind = beside(europa, next).find(i => isSolid(europa, at(s), i) && !canMelt(europa, at(s)).includes(i))!;
    expect(whyNot(still, s, { do: 'melt', world: EUROPA, spot: behind })).not.toBeNull();
    const two = melt(one, behind);
    expect(at(two).ice!.queue).toEqual([next, behind]);
    // Taking the first away takes away what could only be reached through it.
    expect(at(melt(two, next)).ice!.queue).toEqual([]);
  });
  test('takes as long as the card says, and leaves a room, water and air', () => {
    let s = under();
    const [spot] = canMelt(europa, at(s));
    s = melt(s, spot);
    const months = Math.ceil(workAt(europa, at(s), spot) / drillsDo(still, at(s)));
    const kind = ice.kinds.find(k => k.id === at(s).map[spot])!;
    s = go(still, s, months - 1);
    expect(isSolid(europa, at(s), spot)).toBe(true);
    s = go(still, s, 1);
    expect(at(s).map[spot]).toBe(kind.becomes);
    expect(freeRooms(still, europa, at(s))).toContain(spot);
  });
  test('is harder to melt further down, and a deep town needs more power', () => {
    const work = (level: number) => ice.levels[level].work;
    for (let l = 2; l < deep; l++) expect(work(l)).toBeGreaterThan(work(l - 1));
    const need = (down: number) => planMonth(rulesFor(still, under(FIRST, 12, down), EUROPA), at(under(FIRST, 12, down)), WINDOW).flows;
    expect(JSON.stringify(need(6))).not.toBe(JSON.stringify(need(2)));
  });
  test('a foreman reaches the sea alone within two years, for ten luck numbers', () => {
    for (const l of 'abcdefghij'.split('')) {
      let s = foreman(under(FIRST, 12, 0, still, l));
      for (let i = 0; i < 24 && deepest(europa, at(s)) < deep - 1; i++) s = go(still, s, 1);
      expect(deepest(europa, at(s)), l).toBe(deep - 1);
      expect(at(s).deaths, l).toBe(0);
    }
  });
  test('the foreman always picks ice that can be melted', () => {
    let s = under(FIRST, 12, 3);
    for (let i = 0; i < 12; i++) {
      const spot = foremansIce(still, europa, at(s))!;
      expect(whyNot(still, s, { do: 'melt', world: EUROPA, spot })).toBeNull();
      const map = at(s).map.slice();
      map[spot] = ice.kinds.find(k => k.id === map[spot])!.becomes;
      s = { ...s, colonies: { ...s.colonies, [EUROPA]: { ...at(s), map } } };
    }
  });
});

describe('radiation', () => {
  test('falls with every level, and the bottom is safe', () => {
    for (let l = 1; l < deep; l++) expect(radiationOn(europa, l)).toBeLessThan(radiationOn(europa, l - 1));
    expect(radiationOn(europa, deep - 1)).toBe(0);
    expect(radiationOn(europa, 1)).toBeGreaterThan(ice.radiation.safe);
  });
  test('homes further down mean fewer ill people', () => {
    const near = under(FIRST, 12, 1);
    const far = under(FIRST, 12, 5);
    expect(doseNow(still, far, EUROPA).sleep).toBeLessThan(doseNow(still, near, EUROPA).sleep);
  });
  test('a wall of water beside a building keeps some of it out', () => {
    const s = under({ ...FIRST, waterWall: 0 }, 12, 1);
    const home = at(s).machines.find(m => cargoOf(data, m.cargo).beds)!;
    const room = beside(europa, home.spot!).find(i => depthAt(europa, i) > 0)!;
    const map = at(s).map.slice();
    map[room] = 'roomPlain';
    const open: GameState = { ...s, colonies: { ...s.colonies, [EUROPA]: { ...at(s), map, machines: [...at(s).machines.filter(m => m.spot !== room), ...machinesOf({ waterWall: 1 })] } } };
    const walled = apply(still, open, { do: 'place', world: EUROPA, machine: 'here/waterWall/1', spot: room });
    expect(standing(at(walled)).find(m => m.cargo === home.cargo)!.spot).toBe(home.spot);
    expect(doseNow(still, walled, EUROPA).sleep).toBeLessThan(doseNow(still, open, EUROPA).sleep);
  });
  test('people get ill from too much of it, cannot work, and are unhappy', () => {
    const s = go(still, under(FIRST, 12, 1), 6);
    expect(at(s).ice!.ill).toBeGreaterThan(0);
    const rules = rulesFor(still, s, EUROPA);
    expect(moodReasons(rules, worldOf(rules, EUROPA), at(s), s.month, planMonth(rules, at(s), s.month)).some(r => /ill from the radiation/.test(r.words))).toBe(true);
    expect(needsYou(withTowns(still, s), s).some(n => n.id === `radiation/${EUROPA}`)).toBe(true);
  });
  test('a storm is known two months ahead, and whoever hides is safe', () => {
    let s = under(FIRST, 12, 5);
    // The lab stands in the corridor near the top.
    const lab = at(s).machines.find(m => cargoOf(data, m.cargo).thinks)!;
    lab.spot = at(s).map.findIndex((_, i) => depthAt(europa, i) === 1 && !isSolid(europa, at(s), i) && !at(s).machines.some(m => m.spot === i));
    s = { ...s, colonies: { ...s.colonies, [EUROPA]: { ...at(s), ice: { ...at(s).ice!, next: s.month + 3 } } } };
    s = go(still, s, 1);
    const storm = at(s).ice!.storm!;
    expect(storm.starts - s.month).toBe(ice.storms.warnMonths);
    const hidden = go(still, s, 2);
    expect(at(hidden).ice!.above).toBeGreaterThan(0);
    const rules = rulesFor(still, hidden, EUROPA);
    expect(planMonth(rules, at(hidden), hidden.month).idle.some(x => x.why === 'hiding')).toBe(true);
    const open = go(still, apply(still, s, { do: 'iceRules', world: EUROPA, auto: false, hide: false }), 2);
    expect(doseNow(still, hidden, EUROPA).dose).toBeLessThan(doseNow(still, open, EUROPA).dose);
  });
  test('the storm shown before it comes is the one that comes', () => {
    const s = under(FIRST, 12, 4);
    const shown = doseNow(still, s, EUROPA, true);
    const then = go(still, stormNow(s), 1);
    expect(at(then).ice!.storm?.starts).toBe(then.month);
    expect(doseNow(still, then, EUROPA).dose).toBeCloseTo(shown.dose, 0);
  });
});

describe('the dark sea', () => {
  test('docks stand on the lowest level only', () => {
    const k = cargoOf(data, 'subDock');
    at(atSea()).map.forEach((_, i) => expect(levelFits(europa, k, i)).toBe(depthAt(europa, i) === deep - 1));
    const s = under(FIRST, 12, 3);
    expect(bestSpot(withTowns(still, s), europa, at(s), 'subDock')).toBeNull();
  });
  test('has as many springs as the file says, never at the top, and each is a day or more apart', () => {
    for (const l of 'abcdefghijkl'.split('')) {
      const { spots } = newGame(data, l).colonies.europa.sea!;
      const springs = spots.map((x, i) => ({ x, i })).filter(y => y.x.far === 0);
      expect(springs.length, l).toBe(sea.springs);
      expect(new Set(springs.map(y => y.x.name)).size).toBe(sea.springs);
      for (const { i } of springs) expect(i).toBeGreaterThanOrEqual(wide);
    }
  });
  test('the water is warmer nearer to a spring', () => {
    const { spots } = newGame(data, 'a').colonies.europa.sea!;
    spots.forEach((x, i) => { if (x.far > 0 && x.far < 4) expect(Math.max(...seaBeside(europa, i).map(k => warmth(europa, spots[k])))).toBeGreaterThan(warmth(europa, x)); });
  });
  test('a submarine goes straight down first, comes back when the card says, and lights up one square', () => {
    const calmSea = change(d => { worldOf(d, EUROPA).sea!.riskTimes = 0; for (const k of ['settings', 'choices', 'events', 'emergencies', 'specials', 'rival', 'crises', 'investors', 'newcomers', 'sales', 'rocketParts'] as const) (d as unknown as Record<string, unknown>)[k] = structuredClone(still[k]); });
    let s = atSea(24, 'a', calmSea);
    const from = dock(s);
    expect(diveSpots(europa, at(s), from)).toEqual([from.spot! % wide]);
    const spot = from.spot! % wide;
    s = apply(calmSea, s, { do: 'dive', world: EUROPA, from: from.id, spot });
    expect(whyNot(calmSea, s, { do: 'dive', world: EUROPA, from: from.id, spot: spot + wide })).toMatch(/still out/);
    const away = diveMonths(europa, stepsDown(europa, from, spot));
    s = go(calmSea, s, away - 1);
    expect(at(s).sea!.spots[spot].seen).toBeNull();
    s = go(calmSea, s, 1);
    expect(at(s).sea!.spots[spot].seen).toBe(s.month);
    expect(diveSpots(europa, at(s), from).sort()).toEqual(seaBeside(europa, spot).sort());
  });
  test('captains who choose by themselves find a spring, fill jars, and the lab turns them into answers', () => {
    let found = 0;
    for (const l of ['a', 'b', 'c']) {
      let s = apply(still, atSea(24, l), { do: 'divers', world: EUROPA, on: true });
      for (let i = 0; i < 60 && !s.outcome; i++) {
        s = go(still, s, 1);
        if (s.card) s = apply(still, s, { do: 'choose', option: 0 } as Action);
        s.cash = 3000;
      }
      found += springsFound(at(s));
      expect(springsFound(at(s)), l).toBeGreaterThan(0);
      expect(s.science.answers, l).toBeCloseTo(at(s).sea!.studied * sea.answersEach, 0);
    }
    expect(found).toBeGreaterThanOrEqual(5);
  });
  test('a spring has to rest before it gives as much again', () => {
    const x = { kind: 'openWater', seen: 10, far: 0, taken: 20 };
    expect(jarsFrom(europa, x, 21)).toBe(sea.jars.tired);
    expect(jarsFrom(europa, x, 20 + sea.jars.restMonths)).toBe(sea.jars.rested);
    expect(jarsFrom(europa, { ...x, seen: null }, 21)).toBe(sea.jars.first);
  });
  test('every spring drives one turbine and no more', () => {
    const s = atSea();
    const first = at(s).sea!.spots.findIndex(x => x.far === 0);
    const known = { ...at(s), sea: { ...at(s).sea!, spots: at(s).sea!.spots.map((x, i) => (i === first ? { ...x, seen: 1 } : x)) } };
    expect(springsLeft(data, known)).toBe(1);
  });
});

describe('what lives down there', () => {
  const ready = (step: number): GameState => {
    const s = atSea();
    const need = sea.story[step];
    let n = 0;
    return { ...s, colonies: { ...s.colonies, [EUROPA]: { ...at(s), sea: { ...at(s).sea!, step, studied: need.studied, spots: at(s).sea!.spots.map(x => (x.far === 0 && n++ < need.springs ? { ...x, seen: 1, taken: 1 } : x)) } } } };
  };
  test('is told in steps that need more springs and more jars each time', () => {
    for (let i = 1; i < sea.story.length; i++) {
      expect(sea.story[i].studied).toBeGreaterThan(sea.story[i - 1].studied);
      expect(sea.story[i].springs).toBeGreaterThanOrEqual(sea.story[i - 1].springs);
    }
    expect(Math.max(...sea.story.map(x => x.springs))).toBeLessThanOrEqual(sea.springs);
  });
  test('every step brings its own card, and every answer can be given', () => {
    sea.story.forEach((x, i) => {
      const s = go(still, ready(i), 1);
      expect(s.card?.id).toBe(x.card);
      expect(at(s).sea!.step).toBe(i + 1);
      const card = data.choices.find(k => k.id === x.card)!;
      expect(whyNot(still, s, { do: 'choose', option: card.options.length - 1 } as Action)).toBeNull();
      card.options.forEach((_, n) => { const a = { do: 'choose', option: n } as Action; if (!whyNot(still, { ...s, cash: 9000 }, a)) expect(() => go(still, apply(still, { ...s, cash: 9000 }, a), 3)).not.toThrow(); });
    });
    expect(storyNeeds(europa, { ...at(ready(0)), sea: { ...at(ready(0)).sea!, step: sea.story.length } })).toBeNull();
  });
});

describe('answers and ideas', () => {
  const costly = data.technology.find(t => t.answers && !t.needs.some(n => 'people' in n))!;
  /** Everything before this idea is known, with the first answer to every question. */
  const before = (id: string): string[] => {
    const done = new Set<string>();
    const add = (x: string) => { for (const k of techOf(data, x).after) if (!done.has(k) && !techOf(data, k).fork) { add(k); done.add(k); } for (const k of techOf(data, x).after.filter(y => techOf(data, y).fork).slice(0, 1)) { add(k); done.add(k); } };
    add(id);
    return [...done];
  };
  test('an idea that asks for answers has to wait for them, and uses them up', () => {
    const s = atSea();
    s.tech = { done: [...new Set([...s.tech.done, ...before(costly.id)])], plan: [] };
    at(s).sea = { ...at(s).sea!, step: 5 };
    s.science = { ...s.science, points: 5000, answers: costly.answers! - 1 };
    const pick: Action = { do: 'research', tech: costly.id };
    expect(whyNot(still, s, pick)).toMatch(/answers from the deep/);
    const rich = { ...s, science: { ...s.science, answers: costly.answers! + 2 } };
    expect(whyNot(still, rich, pick)).toBeNull();
    const after = go(still, apply(still, rich, pick), 1);
    expect(after.tech.done).toContain(costly.id);
    expect(after.science.answers).toBe(2);
  });
  test('nothing but the sea gives answers', () => {
    const s = go(still, town(80, 'a', still), 12);
    expect(s.science.answers).toBe(0);
  });
});

describe('looking after it', () => {
  test('a mayor keeps a small town alive for eight years, in four games', () => {
    for (const l of ['a', 'b', 'c', 'd']) {
      const d = change(x => { x.specials.first = 1e9; x.rival.from = 1e9; x.crises.first = 1e9; x.investors.payout.sharePercent = 0; x.choices.forEach(c => (c.often = 0)); x.emergencies.forEach(e => (e.often = 0)); });
      const s = under(FIRST, 12, 0, d, l);
      s.colonies[EUROPA].ice = { ...at(s).ice!, next: s.month + 12 };
      expect(whyNot(d, s, { do: 'mayor', world: EUROPA, style: 'carefulMayor', budget: 200, calls: false, rules: true })).toBeNull();
      expect(tryTo(d, s, { do: 'mayor', world: EUROPA, style: 'carefulMayor', budget: 200, calls: false, rules: true })).toBe(true);
      let x = s;
      for (let i = 0; i < 96 && !x.outcome; i++) {
        x.cash = 2000;
        x.colonies.ceres.materials.fuel = 90;
        x = go(d, x, 1);
        if (x.card) x = apply(d, x, { do: 'choose', option: data.choices.find(k => k.id === x.card!.id)!.options.length - 1 } as Action);
      }
      expect(at(x).people, l).toBeGreaterThan(8);
      expect(deepest(europa, at(x)), l).toBe(deep - 1);
    }
  });
  test('"What now?" speaks of idle drills, and is silent while the foreman decides', () => {
    const s = under(FIRST, 12, 2);
    expect(needsYou(withTowns(still, s), s).some(n => n.id === `melt/${EUROPA}`)).toBe(true);
    const led = go(still, foreman(s), 1);
    expect(needsYou(withTowns(still, led), led).some(n => n.id === `melt/${EUROPA}`)).toBe(false);
  });
  test('a game from before Europa opens, with ice and a sea that belong to its luck number', () => {
    const s = passed();
    const old = structuredClone(s) as unknown as { colonies: Record<string, Record<string, unknown>>; science: Record<string, unknown> };
    delete old.colonies.europa;
    delete old.science.answers;
    const back = openOld(data, old as unknown as GameState);
    expect(back.colonies.europa.map).toEqual(newGame(data, s.luck).colonies.europa.map);
    expect(back.colonies.europa.sea!.spots.length).toBe(wide * sea.deep);
    expect(back.science.answers).toBe(0);
  });
});
