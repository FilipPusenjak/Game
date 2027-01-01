// The great discoveries: big ideas at the end of the old rows that need answers from the sea under the ice.
// Each one changes a rule of the game, and for each of them a test checks that exactly this happens.
import { describe, expect, test } from 'vitest';
import {
  advance, answersFor, answersForAll, apply, asBuilt, bedsIn, cargoOf, discoveries, foundNow, gameData as data, isEmpty, needsYou, newGame, nextWindow, openIdeas, openOld, placeAll, planMonth, refuelsFor, refuelWords,
  rulesFor, sectionCosts, standing, techOf, tradePlan, veinAt, whyNoChildren, whyNot, windowOpen, withTowns, worldOf, wornNow, yardsOn, type GameData, type GameState, type Machine,
} from '../src/sim';
import { change, go, town } from './helpers';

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
const great = data.technology.filter(t => t.great);
const passed = (d: GameData = still, people = 80): GameState => {
  const s = town(people, 'a', d, { habitat: 13, waterPlant: 6, greenhouse: 9, solarField: 9, reactor: 5, workshop: 4 });
  s.passed = [{ world: 'mars', month: 190, alive: 110, of: 112 }];
  s.reached = { jupiterMoons: 200 };
  s.month = 250;
  s.pads = [1, 2, 3, 4].map(id => ({ id, readyMonth: 0, job: null }));
  return s;
};
/** The same company, and it knows this already. */
const know = (s: GameState, ...ids: string[]): GameState => ({ ...s, tech: { done: [...s.tech.done, ...ids], plan: [] } });
const worldNow = (s: GameState, id: string, d = still) => worldOf(rulesFor(d, s, id), id);
const machines = (world: string, list: Record<string, number>): Machine[] => Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `${world}/${cargo}/${i + 1}`, cargo, arrived: 240, spot: null, perks: '', repair: null, hitBy: null, outUntil: 0 })));
/** People and buildings on another world, with full stores. */
const settleOn = (s: GameState, world: string, people: number, list: Record<string, number>, d = still): GameState => {
  const c = s.colonies[world];
  const full = Object.fromEntries(Object.entries(worldOf(d, world).stores).map(([id, most]) => [id, { earth: 0, local: most }]));
  const next = { ...s, colonies: { ...s.colonies, [world]: { ...c, people, machines: machines(world, list), stores: { ...c.stores, ...full }, materials: { ...c.materials, metal: 300, fuel: 300, kits: 100 } } } };
  placeAll(withTowns(d, next), worldNow(next, world, d), next.colonies[world]);
  return next;
};

describe('how they are found', () => {
  test('there are fifteen, in every row but the one of the laboratory itself', () => {
    expect(great).toHaveLength(15);
    const rows = data.science.rows.map(r => r.id).filter(id => !great.some(t => t.row === id));
    expect(rows).toEqual(['iceIdeas']);
    for (const t of great) {
      expect(t.answers, t.id).toBeGreaterThan(0);
      expect(t.great!.before.length * t.great!.now.length, t.id).toBeGreaterThan(0);
      // It stands behind the last ordinary idea of its row, and changes something or makes a building possible.
      expect(t.after.every(a => techOf(data, a).row === t.row && !techOf(data, a).great), t.id).toBe(true);
      expect(!!t.everywhere || data.cargo.some(c => c.needs.some(n => 'tech' in n && n.tech === t.id)), t.id).toBe(true);
    }
  });
  test('nobody sees them before somebody has been at Jupiter', () => {
    expect(discoveries(still, { ...passed(), reached: {} })).toHaveLength(0);
    expect(discoveries(still, passed())).toHaveLength(15);
    expect(openIdeas(still, { ...passed(), reached: {}, science: { ...passed().science, answers: 99 } }).some(t => t.great)).toBe(false);
  });
  test('each one makes the next one dearer, and the plan counts that', () => {
    const s = know(passed(), 'plasmaIdea');
    const [door, torch] = ['backDoor', 'torchShips'].map(id => techOf(data, id));
    expect(answersForAll(still, s, [door.id, torch.id])).toBe(door.answers! + torch.answers! + data.science.great.more);
    const later = { ...s, science: { ...s.science, found: { backDoor: 240 } } };
    expect(answersFor(still, later, torch)).toBe(torch.answers! + data.science.great.more);
    const just = { ...s, science: { ...s.science, answers: door.answers! + torch.answers! } };
    const planned = apply(still, just, { do: 'research', tech: 'backDoor' });
    expect(whyNot(still, planned, { do: 'research', tech: 'torchShips', then: true })).toMatch(/1 more would do/);
  });
  test('the day is a great day: the clock stops, and everybody hears of it', () => {
    let s = know(passed(), 'plasmaIdea');
    s = { ...s, science: { ...s.science, points: 500, answers: 8 } };
    expect(needsYou(still, s).some(n => n.id === 'find')).toBe(true);
    s = apply(still, s, { do: 'research', tech: 'backDoor' });
    const before = s;
    s = advance(still, s);
    expect(s.tech.done).toContain('backDoor');
    expect(s.science.found).toEqual({ backDoor: s.month });
    expect(s.science.answers).toBe(0);
    expect(foundNow(withTowns(still, s), s)?.id).toBe('backDoor');
    expect(s.news.some(n => n.stop && /great discovery/.test(n.title))).toBe(true);
    expect(s.investors.confidence).toBeGreaterThan(before.investors.confidence);
    expect(foundNow(withTowns(still, s), advance(still, s))).toBeUndefined();
  });
  test('old saved games open, and have found none yet', () => {
    const s = newGame(data, 'a');
    const { found: _, ...science } = s.science;
    expect(openOld(data, { ...s, science: science as GameState['science'] }).science.found).toEqual({});
  });
  test('nobody can buy one', () => {
    const s = { ...know(passed(), ...great.map(t => t.id)), tech: { done: great.map(t => t.id), plan: [] } };
    const d = change(x => { Object.assign(x, JSON.parse(JSON.stringify(still))); x.sales.ideas.first = 1; });
    expect(go(d, s, 24).sales.buyer).toBeNull();
  });
});

describe('what each of them does', () => {
  test('the back door: a Mars window every 13 months, and every old window stays', () => {
    const s = know(passed(), 'backDoor');
    const [old, now] = [worldOf(still, 'mars'), worldNow(s, 'mars')];
    expect(now.windows.everyMonths).toBe(13);
    for (let m = 1; m < 400; m++) if (windowOpen(old, m)) expect(windowOpen(now, m)).toBe(true);
    expect(nextWindow(now, 250) - nextWindow(now, 250 - 13)).toBe(13);
    // Dust storms still come as rarely as before.
    const stormy = change(d => { Object.assign(d, JSON.parse(JSON.stringify(still))); d.events.find(e => e.id === 'dustStorm')!.percentEachGap = 100; });
    const storms = (x: GameState) => { let n = 0; for (let g = x, i = 0; i < 52; i++) { const was = g.events.length; g = advance(stormy, { ...g, card: null }); if (g.events.length > was) n++; } return n; };
    expect(storms(s)).toBe(storms(passed()));
  });
  test('torch ships: every long journey takes half as long', () => {
    const [a, b] = [passed(), know(passed(), 'torchShips')];
    for (const id of ['mars', 'ceres', 'venusSky', 'dawnTrain', 'europa']) {
      const before = worldOf(still, id).travelMonths;
      expect(Math.abs(worldNow(b, id).travelMonths - before / 2), id).toBeLessThanOrEqual(0.5);
    }
    expect(worldNow(b, 'moon').travelMonths).toBe(1);
    expect(rulesFor(still, b, 'ceres').settings.voyages.monthsTimes).toBe(rulesFor(still, a, 'ceres').settings.voyages.monthsTimes / 2);
  });
  test('reactors for ever: no power comes from Earth any more', () => {
    const s = passed();
    s.colonies.mars.machines = s.colonies.mars.machines.filter(m => m.cargo !== 'solarField');
    const earth = (x: GameState) => planMonth(rulesFor(still, x, 'mars'), x.colonies.mars, x.month).flows.power.earth;
    expect(earth(s)).toBeGreaterThan(0);
    const b = know(s, 'endlessReactor', 'smallReactors');
    expect(earth(b)).toBe(0);
    const after = go(still, { ...b, month: 600 }, 2);
    expect(after.colonies.mars.machines.filter(m => m.cargo === 'reactor')).toHaveLength(5);
  });
  test('the long wire: whoever has too much power gives to whoever has too little, and nobody more than they have', () => {
    let s = passed(still, 110);
    s.colonies.mars.land = s.colonies.mars.land.map(x => ({ ...x, seen: true }));
    s = go(still, apply(still, { ...s, month: 245 }, { do: 'found', world: 'mars', spot: 0, name: 'Port Ares', job: null }), 3);
    const id = s.towns[0].id;
    s.colonies[id].machines = s.colonies[id].machines.filter(m => m.cargo !== 'reactor');
    s = { ...s, colonies: { ...s.colonies, mars: { ...s.colonies.mars, machines: [...s.colonies.mars.machines, ...machines('more', { reactor: 4 })] } } };
    placeAll(withTowns(still, s), worldNow(s, 'mars'), s.colonies.mars);
    const flow = (x: GameState, town: string) => planMonth(rulesFor(still, x, town), x.colonies[town], x.month).flows.power;
    const without = advance(still, s);
    expect(flow(without, id).missing).toBeGreaterThan(0);
    expect(without.colonies[id].wire).toBeUndefined();
    const b = advance(still, know(s, 'longWire'));
    const { wire } = b.colonies[id];
    expect(wire!.local + wire!.earth).toBeGreaterThan(0);
    expect(wire!.local + wire!.earth).toBeLessThanOrEqual(flow(b, 'mars').spareLocal + flow(b, 'mars').spareEarth + 1);
    expect(flow(b, id).missing).toBeLessThan(flow(without, id).missing);
    expect(b.colonies.mars.wire).toBeUndefined();
  });
  test('light bread: greenhouses need no power, and never fall ill', () => {
    const s = know(passed(), 'lightBread');
    expect(cargoOf(rulesFor(still, s, 'mars'), 'greenhouse').powerKw).toBe(0);
    const ill = change(d => { Object.assign(d, JSON.parse(JSON.stringify(still))); d.events.find(e => e.id === 'cropDisease')!.percentEachGap = 100; });
    const sick = (x: GameState) => { let g = x; for (let i = 0; i < 52; i++) { g = advance(ill, { ...g, card: null }); if (g.events.some(e => e.id === 'cropDisease')) return true; } return false; };
    expect(sick(passed())).toBe(true);
    expect(sick(s)).toBe(false);
  });
  test('star children: a happy town with a free bed grows by itself, and never past its beds', () => {
    const happy = (x: GameState) => { x.colonies.mars.mood = 95; return x; };
    const quiet = go(still, happy(passed()), 12);
    expect(quiet.colonies.mars.people).toBe(80);
    const s = know(happy(passed()), 'starBorn');
    expect(whyNoChildren(still, s, worldNow(s, 'mars'))).toBeNull();
    const b = go(still, s, 12);
    expect(b.colonies.mars.children!.all).toBeGreaterThan(1);
    expect(b.colonies.mars.people).toBe(80 + b.colonies.mars.children!.all);
    const sad = know(passed(), 'starBorn');
    sad.colonies.mars.mood = 30;
    expect(whyNoChildren(still, sad, worldNow(sad, 'mars'))).toMatch(/happy/);
    const beds = bedsIn(rulesFor(still, s, 'mars'), s.colonies.mars);
    const full = know(happy(passed(still, beds)), 'starBorn');
    expect(whyNoChildren(still, full, worldNow(full, 'mars'))).toMatch(/bed/);
    expect(go(still, full, 6).colonies.mars.people).toBe(beds);
    // Nowhere else: Mars is the home.
    expect(data.worlds.filter(w => w.births).map(w => w.id)).toEqual(['mars']);
  });
  test('walls that heal: old towns get young again', () => {
    const old = (x: GameState) => { x.colonies.mars.worn = 55; return x; };
    expect(go(still, old(passed()), 12).colonies.mars.worn).toBeGreaterThan(60);
    const b = go(still, know(old(passed()), 'healingWalls'), 12);
    expect(b.colonies.mars.worn).toBeLessThan(45);
    const end = go(still, b, 60);
    expect(wornNow(still, end.colonies.mars)).toBe(0);
    expect(end.colonies.mars.worn).toBeGreaterThanOrEqual(0);
  });
  test('machines that think: two people get as much done as three did', () => {
    const hands = (x: GameState) => planMonth(rulesFor(still, x, 'mars'), x.colonies.mars, x.month).hands;
    expect(Math.abs(hands(know(passed(), 'thinkingMachines')) - 1.5 * hands(passed()))).toBeLessThan(2);
  });
  test('ships that grow: a yard builds two ships for a window, out of twice the metal and fuel', () => {
    const base = settleOn({ ...passed(), month: nextWindow(worldOf(still, 'mars'), 250) }, 'moon', 20, { habitat: 3, waterPlant: 2, reactor: 2, rocketYard: 1 });
    const ship = (n: number) => ({ do: 'launch' as const, world: 'mars', ships: Array.from({ length: n }, () => ({ design: base.designs[0].id, load: { settler: 2 }, from: 'moon' })), autoPack: true });
    expect(yardsOn(still, base, 'moon')).toHaveLength(1);
    expect(whyNot(still, base, ship(2))).toMatch(/only one ship/);
    const s = know(base, 'shipSeeds');
    expect(yardsOn(still, s, 'moon')).toHaveLength(2);
    expect(whyNot(still, s, ship(3))).toMatch(/only 2 ships/);
    const gone = apply(still, s, ship(2));
    const { uses } = cargoOf(still, 'rocketYard').port!;
    for (const [id, n] of Object.entries(uses)) expect(s.colonies.moon.materials[id] - gone.colonies.moon.materials[id]).toBeGreaterThanOrEqual(2 * n);
  });
  test('the sling: nobody needs fuel at Ceres to reach Europa, and ships carry more', () => {
    const [a, b] = [passed(), know(passed(), 'starSling')];
    expect(refuelsFor(a, worldNow(a, 'europa'))).toBe(0);
    expect(refuelWords(still, a, worldNow(a, 'europa'), 1)).toMatch(/fills its tanks/);
    expect(refuelsFor(b, worldNow(b, 'europa'))).toBeGreaterThan(3);
    expect(refuelWords(still, b, worldNow(b, 'europa'), 3)).toBeNull();
    expect(worldNow(b, 'europa').ship.carriesTimes).toBeCloseTo(1.5 * worldNow(a, 'europa').ship.carriesTimes, 5);
    expect(rulesFor(still, b, 'ceres').settings.voyages.fuelTimes).toBe(0);
  });
  test('hungry dust: a vein never runs out, and an empty one is full again', () => {
    const s = passed();
    s.colonies.mars.machines = [...s.colonies.mars.machines, ...machines('mars', { rareMine: 1 })];
    placeAll(withTowns(still, s), worldNow(s, 'mars'), s.colonies.mars);
    const mine = standing(s.colonies.mars).find(m => cargoOf(still, m.cargo).digsVein)!;
    s.colonies.mars.dug = { [mine.spot!]: 500 };
    const empty = (x: GameState) => isEmpty(veinAt(rulesFor(still, x, 'mars'), x.colonies.mars, mine));
    expect(empty(s)).toBe(true);
    expect(empty(know(s, 'hungryDust'))).toBe(false);
  });
  test('recipes by radio: one crate is enough to please a town', () => {
    const s = settleOn(passed(), 'moon', 20, { habitat: 3, waterPlant: 2, reactor: 2 });
    s.trade = { ...s.trade, routes: [{ id: 'mars~moon', ends: ['mars', 'moon'], level: 1, next: null }] };
    const has = (x: GameState) => Object.values(tradePlan(still, x).has).reduce((n, list) => n + list.length, 0);
    s.colonies.moon.people = 2; // they make a tenth of what a large town would like
    const [a, b] = [has(s), has(know(s, 'radioRecipes'))];
    expect(b).toBe(2);
    expect(a).toBeLessThan(b);
    expect(rulesFor(still, know(s, 'radioRecipes'), 'mars').trade.enough).toBeLessThan(0.02);
  });
  test('glowing cabins: wonders become new again while guests look at them', () => {
    expect(rulesFor(still, passed(), 'mars').tours.old.eachMonth).toBeGreaterThan(0);
    expect(rulesFor(still, know(passed(), 'glowCabins'), 'mars').tours.old.eachMonth).toBeLessThan(0);
    expect(rulesFor(still, know(passed(), 'glowCabins', 'travelBooks'), 'mars').tours.old.eachMonth).toBeLessThan(0);
  });
  test('the air loom: a town above Venus builds out of its own air', () => {
    const s = settleOn(know({ ...passed(), reached: { jupiterMoons: 200, venus: 190 } }, 'airLoomIdea'), 'venusSky', 16, { balloon: 4, habitat: 2, cloudStill: 2, reactor: 2, airLoom: 1 });
    const make = { do: 'make' as const, world: 'venusSky', cargo: 'balloon' };
    expect(whyNot(still, s, make)).toBeNull();
    const c = apply(still, s, make).colonies.venusSky;
    expect(c.machines.filter(m => m.cargo === 'balloon')).toHaveLength(5);
    expect(s.colonies.venusSky.materials.kits - c.materials.kits).toBe(cargoOf(still, 'balloon').tonnes);
    expect(advance(still, s).colonies.venusSky.materials.kits).toBeGreaterThan(s.colonies.venusSky.materials.kits);
    const loom = s.colonies.venusSky.machines.find(m => m.cargo === 'airLoom')!;
    expect(asBuilt(rulesFor(still, s, 'venusSky'), loom).builds).toBe('kits');
  });
  test('the ring closes: a section of rails costs a tenth', () => {
    expect(sectionCosts(still, passed(), 'dawnTrain')).toBeCloseTo(10 * sectionCosts(still, know(passed(), 'closedRing'), 'dawnTrain'), 1);
  });
  test('what buildings say about themselves stays true', () => {
    const s = know(passed(), ...great.map(t => t.id));
    const notes = (x: GameState) => withTowns(still, x).cargo;
    for (const t of great) for (const [id, words] of Object.entries(t.notes ?? {})) expect([...notes(s), ...withTowns(still, s).worlds].find(c => c.id === id)!.note).toBe(words);
    expect(notes(passed()).find(c => c.id === 'reactor')!.note).toMatch(/only Earth/);
  });
});
