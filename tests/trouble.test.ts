import { describe, expect, test } from 'vitest';
import { advance, apply, checkLosses, gameData as data, newGame, planMonth, type GameData, type GameState, type Load } from '../src/sim';

const change = (edit: (d: GameData) => void): GameData => {
  const d = structuredClone(data);
  edit(d);
  return d;
};
const start = (d: GameData, load: Load, luck = 'a'): GameState => {
  let s: GameState = { ...newGame(d, luck), cash: 1e6 };
  while (s.month < 10) s = advance(d, s);
  s = apply(d, s, { do: 'launch', world: 'mars', load });
  while (s.month < 17) s = advance(d, s);
  return s;
};
const months = (d: GameData, s: GameState, n: number) => {
  for (let i = 0; i < n; i++) s = advance(d, { ...s, cash: 1e6 });
  return s;
};
const camp = { settler: 4, reactor: 1, lifeSupportUnit: 1, packedFood: 8, spareParts: 15 };

describe('breakdowns', () => {
  const always = change(d => (d.settings.breakdowns.percentEachMonth = 100));
  test('a broken machine makes nothing, uses parts, and comes back', () => {
    const s = start(always, camp);
    const before = s.colonies.mars.stores.parts.earth;
    const after = months(always, s, 1);
    expect(after.colonies.mars.machines.every(m => m.repair)).toBe(true);
    expect(before - after.colonies.mars.stores.parts.earth).toBeGreaterThanOrEqual(2);
    expect(planMonth(always, after.colonies.mars, after.month).flows.power.missing).toBeGreaterThan(0);
    const later = months(change(d => (d.settings.breakdowns.percentEachMonth = 0)), after, 7);
    expect(later.colonies.mars.machines.every(m => !m.repair)).toBe(true);
  });
  test('with no parts, nothing gets mended', () => {
    const s = start(always, { ...camp, spareParts: 0 });
    const later = months(always, s, 10);
    expect(later.colonies.mars.machines.every(m => m.repair && m.repair.tonnes > 0)).toBe(true);
  });
  test('running short of parts makes breakdowns five times as likely', () => {
    let short = 0;
    let fine = 0;
    for (let i = 0; i < 400; i++) {
      if (months(data, start(data, { ...camp, spareParts: 0 }, `x${i}`), 1).colonies.mars.machines[0].repair) short++;
      if (months(data, start(data, camp, `x${i}`), 1).colonies.mars.machines[0].repair) fine++;
    }
    expect(fine / 400).toBeGreaterThan(0.01);
    expect(fine / 400).toBeLessThan(0.06);
    expect(short / 400).toBeGreaterThan(0.1);
    expect(short / 400).toBeLessThan(0.2);
  });
});

describe('lost ships', () => {
  const allLost = change(d => (d.worlds[0].ship.lostPercent = 100));
  test('the first Mars ship always lands, and the next one is not protected', () => {
    let s = start(allLost, camp);
    expect(s.colonies.mars.people).toBe(4);
    s = months(allLost, s, 36 - s.month);
    s = apply(allLost, { ...s, cash: 1e6 }, { do: 'launch', world: 'mars', load: { settler: 3, packedFood: 4 } });
    s = months(allLost, s, 7);
    expect(s.colonies.mars.people).toBe(4);
    expect(s.colonies.mars.deaths).toBe(3);
    expect(s.news.some(n => /3 people died/.test(n.text))).toBe(true);
  });
  test('about one ship in twenty is lost', () => {
    let lost = 0;
    for (let i = 0; i < 600; i++) {
      let s = start(data, { reactor: 1 }, `y${i}`);
      s = { ...s, month: 36 };
      s = apply(data, s, { do: 'launch', world: 'mars', load: { spareParts: 1 } });
      s = { ...s, month: 42 };
      s = advance(data, s);
      if (s.news.some(n => /lost landing/.test(n.title))) lost++;
    }
    expect(lost / 600).toBeGreaterThan(0.025);
    expect(lost / 600).toBeLessThan(0.08);
  }, 20000);
});

test('the launch check names what would run out if the worst ship were lost', () => {
  let s = start(data, { ...camp, packedFood: 4 });
  while (s.month < 36) s = advance(data, { ...s, cash: 1e6 });
  // Food is already low, so everything depends on this one ship.
  const loss = checkLosses(data, s, data.worlds[0], { packedFood: 20 }, 69);
  expect(loss.safe).toBe(false);
  expect(loss.good).toBe('food');
  // The very first ship cannot be lost, so there is nothing to warn about.
  expect(checkLosses(data, { ...newGame(data, 'a'), month: 10 }, data.worlds[0], camp, 43).safe).toBe(true);
});
