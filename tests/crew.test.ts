import { describe, expect, test } from 'vitest';
import { advance, apply, crewAt, gameData as data, newGame, planMonth, replay, researchMonths, rocketStats, rulesFor, usualMonthlyNet, whyNot, type GameState, type Person } from '../src/sim';
import { calm, change, colony, FULL } from './helpers';

const person = (id: number, more: Partial<Person> = {}): Person => ({ id, name: `Person ${id}`, look: 1, skills: {}, flaw: 'snores', where: null, flying: false, job: null, since: 1, joined: 1, ...more });
const withCrew = (...crew: Person[]): GameState => ({ ...newGame(data, 'a'), crew });
const heron = (s: GameState) => rocketStats(data, s, s.designs[0].build);

describe('hiring', () => {
  test('three different people come in the first month, and you can keep one', () => {
    const s = newGame(data, 'a');
    expect(s.applicants).toHaveLength(3);
    expect(new Set(s.applicants.map(p => JSON.stringify(p.skills))).size).toBe(3);
    const after = apply(data, s, { do: 'hire', person: s.applicants[1].id });
    expect(after.crew.map(p => p.name)).toEqual([s.applicants[1].name]);
    expect(after.applicants).toHaveLength(0);
    expect(whyNot(data, after, { do: 'hire', person: s.applicants[0].id })).toMatch(/has gone/);
  });
  test('the people who come never depend on what was decided before', () => {
    const [a, b] = [replay(data, 'q', [], 20), replay(data, 'q', [{ month: 1, action: { do: 'buildPad' } }], 20)];
    expect(a.applicants).toEqual(b.applicants);
  });
  test('whoever is best at a job that nobody does takes it at once', () => {
    let s = newGame(data, 'a');
    s.applicants = [person(7, { skills: { engineer: 2 } })];
    s = apply(data, s, { do: 'hire', person: 7 });
    expect(s.crew[0].job).toBe('engineer');
  });
});

describe('jobs', () => {
  test('great people bring the whole effect, fair people half, and others nothing', () => {
    const risk = [0, 1, 2].map(level => heron(withCrew(person(1, { job: 'engineer', skills: { engineer: level } }))).risk);
    expect(risk[0]).toBe(heron(newGame(data, 'a')).risk);
    expect(risk[1]).toBeLessThan(risk[0]);
    expect(risk[2]).toBeLessThan(risk[1]);
    const tech = data.technology[0];
    expect(researchMonths(data, withCrew(person(1, { job: 'scientist', skills: { scientist: 2 } })), tech)).toBeLessThan(tech.months);
  });
  test('a flaw counts only while its owner has a job', () => {
    const cost = (job: string | null) => usualMonthlyNet(data, withCrew(person(1, { flaw: 'bigSpender', job })));
    expect(cost(null) - cost('seller')).toBeCloseTo(0.5);
  });
  test('two people cannot do one job, and nobody can work on a world they are not on', () => {
    let s = withCrew(person(1, { job: 'engineer' }), person(2), person(3, { where: 'mars' }));
    s = apply(data, s, { do: 'assign', person: 2, job: 'engineer' });
    expect(s.crew.map(p => p.job)).toEqual([null, 'engineer', null]);
    expect(whyNot(data, s, { do: 'assign', person: 1, job: 'farmer' })).toMatch(/This job is on Mars/);
    expect(whyNot(data, s, { do: 'assign', person: 3, job: 'farmer' })).toBeNull();
  });
  test('a commander gets more work done, and a farmer grows more', () => {
    const s = withCrew(person(1, { where: 'mars', job: 'commander', skills: { commander: 2 } }), person(2, { where: 'mars', job: 'farmer', skills: { farmer: 2 } }));
    const c = colony(60, { habitat: 5, greenhouse: 16, reactor: 14, waterPlant: 2 }, FULL);
    const [before, after] = [data, rulesFor(data, s, 'mars')].map(d => planMonth(d, c, 1));
    expect(after.jobs).toBeGreaterThan(before.jobs);
    expect(rulesFor(data, s, 'mars').cargo.find(x => x.id === 'greenhouse')!.makes!.food).toBeCloseTo(data.cargo.find(x => x.id === 'greenhouse')!.makes!.food * 1.15);
  });
  test('people learn a job by doing it for three years', () => {
    let s: GameState = { ...withCrew(person(1, { job: 'engineer' })), cash: 1e5 };
    for (let i = 0; i < 72; i++) s = advance(calm, s);
    expect(s.crew.find(p => p.id === 1)!.skills.engineer).toBe(2);
  });
});

describe('leaving Earth', () => {
  const load = { settler: 2, habitat: 1, reactor: 1, airMaker: 1 };
  const ready = (d = data) => {
    const s: GameState = { ...newGame(d, 'a'), month: 10, cash: 2000, crew: [person(1, { job: 'engineer', skills: { engineer: 2, doctor: 1 } }), person(2, { flaw: 'homesick' })] };
    s.pads = s.pads.map(p => ({ ...p, job: null }));
    return s;
  };
  test('somebody who flies gives up their job, and finds a new one on the other side', () => {
    let s = apply(calm, ready(), { do: 'launch', world: 'mars', ships: [{ design: 1, load, crew: [1] }] });
    expect(s.crew[0]).toMatchObject({ flying: true, job: null });
    for (let i = 0; i < 7; i++) s = advance(calm, s);
    expect(crewAt(s, 'mars').map(p => p.job)).toEqual(['doctor']);
  });
  test('the homesick stay, and the crew cannot outnumber the people on board', () => {
    const s = ready();
    const go = (crew: number[], n = 2) => whyNot(data, s, { do: 'launch', world: 'mars', ships: [{ design: 1, load: { ...load, settler: n }, crew }] });
    expect(go([2])).toMatch(/will never get on a rocket/);
    expect(go([1])).toBeNull();
    expect(go([1], 0)).toMatch(/there is room for 0/);
  });
  test('a lost ship takes its crew with it, and they are remembered', () => {
    const doomed = change(d => { d.worlds[0].ship.firstShipAlwaysLands = false; d.rocketParts.forEach(p => (p.landRisk = 100)); });
    let s = apply(doomed, ready(), { do: 'launch', world: 'mars', ships: [{ design: 1, load, crew: [1] }] });
    for (let i = 0; i < 7; i++) s = advance(doomed, s);
    expect(s.crew.map(p => p.id)).toEqual([2]);
    expect(s.fallen[0].name).toBe('Person 1');
  });
  test('when everybody on Mars dies, so does everybody with a name', () => {
    let s = { ...ready(), month: 12 };
    s.crew[0] = { ...s.crew[0], where: 'mars' };
    s.colonies.mars = colony(3, { habitat: 1 }, {});
    for (let i = 0; i < 3 && !s.outcome; i++) s = advance(data, s);
    expect(s.outcome?.kind).toBe('colonyDied');
    expect(crewAt(s, 'mars')).toHaveLength(0);
  });
  test('dreamers leave after five years on Earth', () => {
    let s: GameState = { ...withCrew(person(1, { flaw: 'dreamer' })), cash: 1e5 };
    for (let i = 0; i < 61; i++) s = advance(calm, s);
    expect(s.crew.some(p => p.id === 1)).toBe(false);
  });
});
