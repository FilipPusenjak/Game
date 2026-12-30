import { describe, expect, test } from 'vitest';
import { advance, apply, calmRules, gameData as data, moodReasons, moodTarget, planMonth, rulesFor, settle, whyNot, worldOf, type GameState } from '../src/sim';
import { calm, change, go, town } from './helpers';

const mars = worldOf(data, 'mars');
/** Where the mood of this town is going, and why. */
const look = (s: GameState, d = calm) => {
  const rules = calmRules(d, s, 'mars');
  const c = s.colonies.mars;
  const reasons = moodReasons(rules, worldOf(rules, 'mars'), c, s.month, planMonth(rules, c, s.month));
  return { reasons, target: moodTarget(reasons), points: (words: string) => reasons.find(r => r.words.startsWith(words))?.points ?? 0 };
};
const rule = (s: GameState, name: string, option: string) => apply(calm, s, { do: 'townRule', world: 'mars', rule: name, option });
const hands = (s: GameState) => rulesFor(calm, s, 'mars').settings.work.handsTimes;
const feeling = (s: GameState, level: string, mood: number): GameState => ({ ...s, colonies: { ...s.colonies, mars: { ...s.colonies.mars, level, mood } } });

describe('how people feel', () => {
  test('the mood moves towards the sum of its reasons, a little every month', () => {
    const s = town();
    const { target } = look(s);
    const step = data.settings.mood.moveEachMonth;
    const next = advance(calm, s).colonies.mars.mood;
    expect(Math.abs(next - s.colonies.mars.mood)).toBeLessThanOrEqual(step);
    expect(go(calm, s, 24).colonies.mars.mood).toBeCloseTo(look(go(calm, s, 23)).target, 0);
    expect(target).toBeGreaterThan(20);
    expect(target).toBeLessThan(data.settings.mood.levels[3].from);
  });
  test('things to enjoy lift the mood, less so when many people share them', () => {
    const plain = town(60);
    const fun = town(60, 'a', calm, { habitat: 9, waterPlant: 5, greenhouse: 5, solarField: 6, reactor: 3, workshop: 3, gardenDome: 1, clubHouse: 2 });
    expect(look(fun).target).toBeGreaterThan(look(plain).target + 12);
    const crowded = { ...fun, colonies: { ...fun.colonies, mars: { ...fun.colonies.mars, people: 110 } } };
    expect(look(crowded).points('Garden domes')).toBeLessThan(look(fun).points('Garden domes'));
  });
  test('people notice what stands beside their homes', () => {
    const s = town(10, 'a', calm, { habitat: 1 });
    const c = s.colonies.mars;
    const home = c.map.findIndex((k, i) => k === 'openGround' && c.map[i + 1] === 'openGround' && i % 9 < 8);
    const beside = (cargo: string) => {
      const with2 = { ...c, machines: [{ ...c.machines[0], spot: home }, { ...c.machines[0], id: `mars/${cargo}/1`, cargo, spot: home + 1 }] };
      settle(calm, mars, with2);
      return look({ ...s, colonies: { ...s.colonies, mars: with2 } }).reasons.filter(r => /homes$/.test(r.words)).reduce((n, r) => n + r.points, 0);
    };
    expect(beside('gardenDome')).toBeGreaterThan(5);
    expect(beside('reactor')).toBeLessThan(-5);
  });
  test('deaths make a town sad, and the sadness fades', () => {
    const s = town();
    const lost = { ...s, colonies: { ...s.colonies, mars: { ...s.colonies.mars, people: 100, deaths: 10 } } };
    const after = advance(calm, lost).colonies.mars;
    expect(after.grief).toBeGreaterThan(10);
    expect(look({ ...lost, colonies: { ...lost.colonies, mars: after } }).points('People they miss')).toBeLessThan(-10);
    expect(go(calm, lost, 40).colonies.mars.grief).toBeLessThan(2);
  });
  test('happy people do more, miserable people do less and break more', () => {
    const work = (level: string) => hands(feeling(town(), level, 50));
    const breaks = (level: string) => rulesFor(data, feeling(town(), level, 50), 'mars').settings.breakdowns.percentEachMonth;
    expect(work('happy')).toBeGreaterThan(work('content'));
    expect(work('content')).toBeGreaterThan(work('grumpy'));
    expect(work('grumpy')).toBeGreaterThan(work('miserable'));
    expect(breaks('miserable')).toBeGreaterThan(breaks('happy') * 2);
    // The mood of one town changes nothing in another.
    expect(rulesFor(data, feeling(town(), 'miserable', 5), 'moon').settings.work.handsTimes).toBe(rulesFor(data, town(), 'moon').settings.work.handsTimes);
  });
  test('a miserable town stops working one day, but never during the final test', () => {
    let s = rule(rule(rule(town(), 'hours', 'long'), 'meals', 'small'), 'daysOff', 'none');
    s = { ...feeling(s, 'miserable', 5), nextCard: 9999 };
    const sad = change(d => { Object.assign(d, structuredClone(calm)); d.settings.mood.base = 5; });
    const cards = (x: GameState, n: number) => {
      const seen: string[] = [];
      for (let i = 0; i < n; i++) {
        x = advance(sad, x);
        if (x.card) seen.push(x.card.id);
      }
      return seen;
    };
    expect(cards(s, 6)).toEqual(['strike']);
    expect(cards(apply(sad, s, { do: 'hold', world: 'mars' }), 6)).toEqual([]);
  });
});

describe('town rules', () => {
  test('every rule trades work, food or care against the mood', () => {
    const s = town();
    const at = (name: string, option: string) => look(rule(s, name, option)).target - look(s).target;
    expect(at('hours', 'long')).toBeLessThan(0);
    expect(at('daysOff', 'two')).toBeGreaterThan(0);
    expect(hands(rule(s, 'hours', 'long'))).toBeCloseTo(hands(s) * 1.2);
    expect(hands(rule(s, 'daysOff', 'two'))).toBeCloseTo(hands(s) * 0.9);
    const eats = (x: GameState) => planMonth(rulesFor(calm, x, 'mars'), x.colonies.mars, x.month).flows.food.need;
    expect(eats(rule(s, 'meals', 'feasts'))).toBeCloseTo(eats(s) * 1.25);
    expect(eats(rule(s, 'meals', 'small'))).toBeCloseTo(eats(s) * 0.8);
  });
  test('they can be changed during the final test, and only where people live', () => {
    const held = apply(data, town(), { do: 'hold', world: 'mars' });
    expect(whyNot(data, held, { do: 'townRule', world: 'mars', rule: 'meals', option: 'small' })).toBeNull();
    expect(whyNot(data, held, { do: 'townRule', world: 'mars', rule: 'meals', option: 'normal' })).toMatch(/already/);
    expect(whyNot(data, held, { do: 'townRule', world: 'moon', rule: 'meals', option: 'small' })).toMatch(/Nobody lives/);
    expect(whyNot(data, held, { do: 'townRule', world: 'mars', rule: 'meals', option: 'cake' })).toMatch(/no such rule/);
  });
});
