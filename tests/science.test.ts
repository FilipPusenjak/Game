// Science and the tech tree: where the points come from, and how the researchers find their way.
import { describe, expect, test } from 'vitest';
import { advance, apply, checkData, gameData as data, newGame, roadTo, sciencePerMonth, scienceSources, whenReady, whyNot, type GameData, type GameState } from '../src/sim';
import { calm, colony, FULL, town } from './helpers';

const fresh = (d: GameData = data): GameState => ({ ...newGame(d, 'a'), cash: 900 });
const knows = (...done: string[]): GameState => ({ ...fresh(), tech: { done, plan: [] } });

describe('where science comes from', () => {
  test('the office on Earth earns a little, and points wait until somebody uses them', () => {
    const s = advance(calm, advance(calm, fresh(calm)));
    expect(sciencePerMonth(calm, fresh(calm))).toBe(data.science.officeEachMonth);
    expect(s.science.points).toBeGreaterThanOrEqual(2 * data.science.officeEachMonth);
  });
  test('a lab earns more, needs a crew, and each further one helps less', () => {
    const labs = (n: number) => {
      const s = town(60, 'a', calm);
      s.colonies.mars = colony(60, { habitat: 6, reactor: 3, airMaker: 3, lab: n }, FULL, calm);
      return sciencePerMonth(calm, s);
    };
    const [none, one, two] = [labs(0), labs(1), labs(2)];
    expect(one).toBeGreaterThan(none + 1);
    expect(two).toBeGreaterThan(one);
    expect(two - one).toBeLessThan((one - none) * 1.5);
    const empty = fresh();
    empty.colonies.mars = colony(0, { lab: 1 }, FULL);
    expect(sciencePerMonth(data, empty)).toBe(data.science.officeEachMonth);
  });
  test('the list of sources adds up to what a month brings', () => {
    const s = town(60);
    s.satellites = [{ id: 1, build: { job: 'bigMirror', power: 'bigPanels', orbit: 'lowOrbit' }, worksFrom: 1, endsMonth: 999 }];
    expect(scienceSources(data, s).reduce((n, x) => n + x.points, 0)).toBeCloseTo(sciencePerMonth(data, s), 1);
  });
  test('a first is noticed once', () => {
    let s = fresh(calm);
    s.colonies.mars = colony(5, { habitat: 1, reactor: 1, airMaker: 1 }, FULL, calm);
    s = advance(calm, s);
    const after = s.science.firsts.length;
    expect(s.science.firsts).toContain('firstOnMars');
    s = advance(calm, s);
    expect(s.science.firsts.length).toBe(after);
  });
});

describe('the way to a goal', () => {
  test('the researchers walk through everything that comes before it', () => {
    const s = knows('boosters');
    expect(roadTo(data, s, 'atomicEngines')!.steps).toEqual(['greatCabins', 'atomicEngines']);
    expect(apply(data, s, { do: 'research', tech: 'atomicEngines' }).tech.plan).toEqual(['greatCabins', 'atomicEngines']);
  });
  test('a question on the way is asked first, and the answer is used', () => {
    const s = fresh();
    expect(whyNot(data, s, { do: 'research', tech: 'greatCabins' })).toMatch(/^First choose: .* or /);
    for (const answer of ['boosters', 'giantTanks']) expect(apply(data, s, { do: 'research', tech: 'greatCabins', through: [answer] }).tech.plan).toEqual([answer, 'greatCabins']);
  });
  test('a goal can wait behind another one', () => {
    let s = apply(data, fresh(), { do: 'research', tech: 'robots' });
    s = apply(data, s, { do: 'research', tech: 'betterCrops', then: true });
    s = apply(data, s, { do: 'research', tech: 'deepStores', then: true });
    expect(s.tech.plan).toEqual(['robots', 'betterCrops', 'deepStores']);
    expect(whyNot(data, s, { do: 'research', tech: 'toughMachines', then: true })).toMatch(/robots instead/);
    expect(whyNot(data, s, { do: 'research', tech: 'robots', then: true })).toMatch(/already/);
    const months = whenReady(data, s).map(x => x.months);
    expect(months).toEqual([...months].sort((a, b) => a - b));
  });
  test('ideas are finished in order, points carry over, and the clock stops only at the end', () => {
    let s = apply(calm, { ...fresh(calm), science: { points: 100, firsts: calm.science.firsts.map(f => f.id) } }, { do: 'research', tech: 'greatCabins', through: ['boosters'] });
    const cost = ['boosters', 'greatCabins'].reduce((n, id) => n + calm.technology.find(t => t.id === id)!.science, 0);
    s = advance(calm, s);
    expect(s.tech).toEqual({ done: ['boosters', 'greatCabins'], plan: [] });
    expect(s.science.points).toBeCloseTo(100 + data.science.officeEachMonth - cost, 5);
    expect(s.news.filter(n => /Research finished/.test(n.title)).map(n => n.stop)).toEqual([false, true]);
  });
  test('people are still needed where an idea says so', () => {
    expect(whyNot(data, knows('robots', 'deepStores'), { do: 'research', tech: 'marsElectronics' })).toMatch(/100 people/);
  });
  test('an idea that comes after itself is found by the checker', () => {
    const wrong: GameData = structuredClone(data);
    wrong.technology.find(t => t.id === 'greatCabins')!.after = ['atomicEngines'];
    expect(checkData(wrong).join('\n')).toMatch(/comes after itself/);
  });
});
