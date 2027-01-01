// Science and the tech tree: where the points come from, and how the researchers find their way.
import { describe, expect, test } from 'vitest';
import { advance, apply, checkData, gameData as data, newGame, roadTo, sciencePerMonth, scienceSources, whenReady, whyNot, type GameData, type GameState, type Tech } from '../src/sim';
import { calm, colony, FULL, town } from './helpers';

const fresh = (d: GameData = data): GameState => ({ ...newGame(d, 'a'), cash: 900 });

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

// A small tree of its own, so that these checks stay true when the real one grows:
//   start -> red or blue -> middle -> far, and other, which also needs "blue"
const node = (id: string, after: string[], more: Partial<Tech> = {}): Tech => ({ id, row: 'foodIdeas', after, name: id[0].toUpperCase() + id.slice(1), note: 'x', science: 10, needs: [], effects: [], ...more });
const tree: GameData = { ...calm, technology: [node('start', []), node('red', ['start'], { fork: 'colour' }), node('blue', ['start'], { fork: 'colour', science: 12 }), node('middle', ['red', 'blue']), node('far', ['middle']), node('other', [], { needs: [{ tech: 'blue' }] }), node('crowd', [], { needs: [{ people: 100, on: 'mars' }] })] };
const start = (...done: string[]): GameState => ({ ...newGame(tree, 'a'), cash: 900, tech: { done, plan: [] } });

describe('the way to a goal', () => {
  test('the researchers walk through everything that comes before it', () => {
    expect(roadTo(tree, start('start', 'red'), 'far')!.steps).toEqual(['middle', 'far']);
    expect(apply(tree, start('start', 'red'), { do: 'research', tech: 'far' }).tech.plan).toEqual(['middle', 'far']);
  });
  test('a question on the way is asked first, and the answer is used', () => {
    expect(whyNot(tree, start(), { do: 'research', tech: 'far' })).toBe('First choose: Red or blue.');
    for (const answer of ['red', 'blue']) expect(apply(tree, start(), { do: 'research', tech: 'far', through: [answer] }).tech.plan).toEqual(['start', answer, 'middle', 'far']);
  });
  test('an idea from another row is fetched too, and is out of reach once its question is closed', () => {
    expect(roadTo(tree, start(), 'other', ['blue'])!.steps).toEqual(['start', 'blue', 'other']);
    expect(roadTo(tree, start('start', 'red'), 'other')).toBeNull();
    expect(whyNot(tree, start('start', 'red'), { do: 'research', tech: 'other' })).toMatch(/no longer/);
  });
  test('a goal can wait behind another one', () => {
    let s = apply(tree, start('start'), { do: 'research', tech: 'red' });
    s = apply(tree, s, { do: 'research', tech: 'middle', then: true });
    expect(s.tech.plan).toEqual(['red', 'middle']);
    expect(whyNot(tree, s, { do: 'research', tech: 'blue', then: true })).toMatch(/red instead/);
    expect(whyNot(tree, s, { do: 'research', tech: 'red', then: true })).toMatch(/already/);
    expect(whyNot(tree, s, { do: 'research', tech: 'blue' })).toBeNull();
    const months = whenReady(tree, s).map(x => x.months);
    expect(months).toEqual([...months].sort((a, b) => a - b));
  });
  test('ideas are finished in order, points carry over, and the clock stops only at the end', () => {
    let s = apply(tree, { ...start(), science: { points: 100, firsts: tree.science.firsts.map(f => f.id), answers: 0, found: {} } }, { do: 'research', tech: 'middle', through: ['red'] });
    s = advance(tree, s);
    expect(s.tech).toEqual({ done: ['start', 'red', 'middle'], plan: [] });
    expect(s.science.points).toBeCloseTo(100 + data.science.officeEachMonth - 30, 5);
    expect(s.news.filter(n => /Research finished/.test(n.title)).map(n => n.stop)).toEqual([false, false, true]);
  });
  test('people are still needed where an idea says so', () => {
    expect(whyNot(tree, start(), { do: 'research', tech: 'crowd' })).toMatch(/100 people/);
  });
  test('an idea that comes after itself is found by the checker', () => {
    const wrong: GameData = structuredClone(data);
    wrong.technology.find(t => t.id === 'greatCabins')!.after = ['atomicEngines'];
    wrong.technology.find(t => t.id === 'atomicEngines')!.after = ['greatCabins'];
    expect(checkData(wrong).join('\n')).toMatch(/comes after itself/);
  });
  test('every idea of the real tree can be reached, whatever was chosen before', () => {
    const forks = [...new Set(data.technology.flatMap(t => t.fork ?? []))];
    for (const pick of [0, 1]) {
      const answers = forks.map(f => data.technology.filter(t => t.fork === f)[pick].id);
      for (const t of data.technology) if (!t.fork || answers.includes(t.id)) expect(roadTo(data, fresh(), t.id, answers)?.forks, t.id).toEqual([]);
    }
  });
});
