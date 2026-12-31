// Big projects: paid month by month, only one at a time, and what they bring when they are finished.
import { describe, expect, test } from 'vitest';
import { advance, apply, billFor, checkData, gameData, isFinished, loadTonnes, rulesFor, shipStats, usualMonthlyNet, whyNot, whyNotShip, whyStill, worldOf, type GameState } from '../src/sim';
import { calm, change, town } from './helpers';

const data = calm;
const all = (s: GameState): GameState => ({ ...s, tech: { ...s.tech, done: data.technology.map(t => t.id) } });
const ready = (people = 80, moon = 20) => {
  const s = all(town(people));
  s.colonies.moon.people = moon;
  s.colonies.moon.materials = { metal: 200, fuel: 200, kits: 0 };
  for (const g of Object.keys(s.colonies.moon.stores)) s.colonies.moon.stores[g] = { earth: 300, local: 0 };
  s.cash = 1000;
  return s;
};
const built = (s: GameState, ...ids: string[]): GameState => ({ ...s, projects: { now: null, built: Object.fromEntries(ids.map(id => [id, data.projects.find(p => p.id === id)!.months])) } });
const begin = (project: string | null) => ({ do: 'project' as const, project });

describe('building one', () => {
  test('it needs its idea first', () => {
    const s = town(80);
    expect(whyNot(data, s, begin('greenValley'))).toMatch(/green valley.*first/);
    expect(whyNot(data, ready(), begin('greenValley'))).toBeNull();
  });
  test('a month of work costs money and moves it on', () => {
    const p = data.projects.find(x => x.id === 'greenValley')!;
    const s = ready();
    const plain = advance(data, s);
    const busy = advance(data, apply(data, s, begin('greenValley')));
    expect(busy.projects.built.greenValley).toBe(1);
    expect(plain.cash - busy.cash).toBeCloseTo(p.millionsEachMonth, 5);
    expect(usualMonthlyNet(data, s) - usualMonthlyNet(data, apply(data, s, begin('greenValley')))).toBeCloseTo(p.millionsEachMonth, 5);
  });
  test('the Moon uses up metal', () => {
    const s = apply(data, ready(), begin('moonLift'));
    const p = data.projects.find(x => x.id === 'moonLift')!;
    expect(advance(data, s).colonies.moon.materials.metal).toBeCloseTo(advance(data, ready()).colonies.moon.materials.metal - p.uses!.metal, 5);
  });
  test('another one can go first, and the work on the first is kept', () => {
    let s = advance(data, apply(data, ready(), begin('greenValley')));
    s = advance(data, apply(data, s, begin('glassCity')));
    expect(s.projects).toEqual({ now: 'glassCity', built: { greenValley: 1, glassCity: 1 } });
    expect(apply(data, s, begin(null)).projects.now).toBeNull();
  });
  test('work stands still without people, money or metal, and during the final test', () => {
    expect(whyStill(data, apply(data, ready(20), begin('glassCity')))).toMatch(/people/);
    expect(whyStill(data, { ...apply(data, ready(), begin('glassCity')), cash: 3 })).toMatch(/money/);
    const noMetal = apply(data, ready(), begin('moonLift'));
    noMetal.colonies.moon.materials.metal = 0;
    expect(whyStill(data, noMetal)).toMatch(/metal/);
    const held = { ...apply(data, ready(), begin('glassCity')), hold: { world: 'mars', started: 1, ends: 999 } } as GameState;
    expect(whyStill(data, held)).toMatch(/final test/);
  });
  test('the last month finishes it and is a great day', () => {
    let s = apply(data, ready(), begin('greenValley'));
    s = { ...s, projects: { ...s.projects, built: { greenValley: data.projects.find(p => p.id === 'greenValley')!.months - 1 } } };
    const science = advance(data, ready()).science.points;
    s = advance(data, { ...s, quiet: false });
    expect(isFinished(s, data.projects.find(p => p.id === 'greenValley')!)).toBe(true);
    expect(s.projects.now).toBeNull();
    expect(s.science.points).toBeGreaterThan(science);
    expect(s.news.some(n => n.stop && n.title === 'The green valley is finished')).toBe(true);
  });
});

describe('what they bring', () => {
  test('the green valley: people need half as much from the farms', () => {
    const need = (s: GameState) => rulesFor(data, s, 'mars').goods.find(g => g.id === 'food')!.eachPersonNeeds;
    expect(need(built(ready(), 'greenValley'))).toBeCloseTo(need(ready()) / 2, 5);
    // but not on the Moon
    const moon = (s: GameState) => rulesFor(data, s, 'moon').goods.find(g => g.id === 'food')!.eachPersonNeeds;
    expect(moon(built(ready(), 'greenValley'))).toBe(moon(ready()));
  });
  test('the second sun: solar fields make twice as much', () => {
    const makes = (s: GameState) => rulesFor(data, s, 'mars').cargo.find(c => c.id === 'solarField')!.makes!.power;
    expect(makes(built(ready(), 'secondSun'))).toBeCloseTo(makes(ready()) * 2, 5);
  });
  test('the glass city: fewer breakdowns', () => {
    const breaks = (s: GameState) => rulesFor(gameData, s, 'mars').settings.breakdowns.percentEachMonth;
    expect(breaks(built(ready(), 'glassCity'))).toBeLessThan(breaks(ready()));
  });
  test('the giant printer: kits every month, and buildings without a steelworks', () => {
    const go = { do: 'make' as const, world: 'mars', cargo: 'habitat' };
    expect(whyNot(data, ready(), go)).toMatch(/can make buildings/);
    let s = advance(data, built(ready(), 'giantPrinter'));
    expect(s.colonies.mars.materials.kits).toBeGreaterThanOrEqual(12);
    const before = s.colonies.mars.machines.length;
    s = apply(data, s, go);
    expect(s.colonies.mars.machines.length).toBe(before + 1);
  });
  test('the Moon lift: cheaper ships from the Moon, and visitors who pay', () => {
    const fuel = (s: GameState) => rulesFor(data, s, 'moon').cargo.find(c => c.port)!.port!.uses.fuel;
    expect(fuel(built(ready(), 'moonLift'))).toBeLessThan(fuel(ready()) / 3);
    expect(advance(data, built(ready(), 'moonLift')).cash).toBeGreaterThan(advance(data, ready()).cash);
  });
});

describe('the Mars Express', () => {
  const load = { settler: 20, habitat: 2 };
  const ship = { design: 1, from: 'marsExpress', load };
  const atWindow = (s: GameState) => {
    const { firstMonth, everyMonths } = worldOf(data, 'mars').windows;
    let { month } = s;
    while ((month - firstMonth) % everyMonths) month++;
    return { ...s, month };
  };
  const fly = (ships: { design: number; from?: string; load: Record<string, number> }[]) => ({ do: 'launch' as const, world: 'mars', ships });
  test('it flies only when it is finished, once at every window, and needs no pad', () => {
    const s = atWindow(ready());
    expect(whyNot(data, s, fly([ship]))).not.toBeNull();
    const done = built(s, 'marsExpress');
    done.colonies.mars.machines.push(...[1, 2, 3, 4].map(i => ({ ...done.colonies.mars.machines.find(m => data.cargo.find(c => c.id === m.cargo)!.beds)!, id: `mars/extra/${i}`, spot: null })));
    expect(whyNot(data, done, fly([ship]))).toBeNull();
    expect(whyNot(data, done, fly([ship, ship]))).toMatch(/only one/);
    const after = apply(data, { ...done, pads: [] }, fly([ship]));
    expect(after.flights[0].ships[0].risk).toBe(0);
    expect(whyNot(data, after, fly([ship]))).not.toBeNull();
  });
  test('only the cargo is paid', () => {
    const s = built(atWindow(ready()), 'marsExpress');
    expect(billFor(data, s, [ship])).toMatchObject({ rockets: 0, freight: 0 });
    expect(shipStats(data, s, worldOf(data, 'mars'), ship)).toMatchObject({ seats: 40 });
  });
  test('it keeps its promise: every seat taken, and 30 t of cargo on top', () => {
    const s = built(atWindow(ready()), 'marsExpress');
    const mars = worldOf(data, 'mars');
    const full = { settler: 40, habitat: 3, spareParts: 6 };
    expect(loadTonnes(data, full)).toBe(70);
    expect(whyNotShip(data, s, mars, { ...ship, load: full })).toBeNull();
    expect(whyNotShip(data, s, mars, { ...ship, load: { ...full, spareParts: 7 } })).toMatch(/carries 70 t/);
    expect(whyNotShip(data, s, mars, { ...ship, load: { settler: 41 } })).toMatch(/40 seats/);
    const wrong = change(d => { d.projects.find(p => p.id === 'marsExpress')!.ship!.carries = 30; });
    expect(checkData(wrong).join()).toMatch(/never fly full/);
  });
  test('it goes only to Mars, and never during the final test', () => {
    const s = built(ready(), 'marsExpress');
    expect(whyNot(data, s, { do: 'launch', world: 'moon', ships: [{ design: 1, from: 'marsExpress', load: { settler: 2 } }] })).not.toBeNull();
    expect(whyNot(data, { ...atWindow(s), hold: { world: 'mars', started: 1, ends: 999 } } as GameState, fly([ship]))).toMatch(/holding/);
  });
});
