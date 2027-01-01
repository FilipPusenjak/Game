// Towns get old after the final test, and the player renovates them.
import { describe, expect, test } from 'vitest';
import { advance, apply, atLevel, gameData as data, moodReasons, needsYou, oldTowns, openOld, planMonth, renovationPrice, rulesFor, standing, whyNot, wornHarm, wornNow, worldOf, type Action, type GameData, type GameState } from '../src/sim';
import { latePlayers, playOn } from '../src/bots/later';
import { calm, crate, go, town } from './helpers';

const { wear } = calm.settings;
const passed = (worn = 0, cash = 3000): GameState => {
  const s = town();
  s.cash = cash;
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  s.colonies.mars.worn = worn;
  return s;
};
const renovate = (world = 'mars'): Action => ({ do: 'renovate', world });

describe('towns get old', () => {
  test('only after the final test, a little every month, and never more than completely', () => {
    expect(go(calm, town(), 12).colonies.mars.worn).toBe(0);
    expect(go(calm, passed(), 12).colonies.mars.worn).toBeCloseTo(100 / wear.years, 1);
    expect(go(calm, passed(99.9), 3).colonies.mars.worn).toBe(100);
  });
  test('in a town where nobody lives nothing gets old', () => {
    expect(go(calm, passed(), 6).colonies.moon.worn).toBe(0);
  });
  test('less work gets done and more breaks, in this town only, and never for free', () => {
    const [young, old] = [passed(), passed(100)];
    const at = (s: GameState, world: string) => rulesFor(calm, s, world).settings;
    expect(at(old, 'mars').work.handsTimes).toBeCloseTo(at(young, 'mars').work.handsTimes * wear.worst.workTimes, 4);
    const risky = (s: GameState) => rulesFor(data, s, 'mars').settings.breakdowns.percentEachMonth;
    expect(risky(old)).toBeCloseTo(risky(young) * wear.worst.breaksTimes, 4);
    expect(at(old, 'moon').work.handsTimes).toBe(at(young, 'moon').work.handsTimes);
    expect(wornHarm(calm, 50).workTimes).toBeCloseTo((1 + wear.worst.workTimes) / 2, 6);
  });
  test('people see it, and the reason is on their list', () => {
    const s = passed(100);
    const c = s.colonies.mars;
    const why = moodReasons(calm, worldOf(calm, 'mars'), c, s.month, planMonth(calm, c, s.month));
    expect(why.find(r => /old and worn/.test(r.words))?.points).toBe(wear.worst.mood);
  });
  test('the numbers on the screen count in steps', () => {
    expect(wornNow(calm, { ...passed().colonies.mars, worn: wear.step * 4 - 0.1 })).toBe(wear.step * 3);
  });
});

describe('renovating', () => {
  test('makes it as good as new, cheers people up, and costs more the longer one waits', () => {
    const s = passed(60);
    const price = renovationPrice(calm, s.colonies.mars);
    expect(price).toBe(Math.round(standing(s.colonies.mars).length * wear.millionsForEachBuilding * 0.6));
    const after = apply(calm, s, renovate());
    expect(after.cash).toBe(s.cash - price);
    expect(after.colonies.mars.worn).toBe(0);
    expect(after.colonies.mars.mood).toBe(Math.min(100, s.colonies.mars.mood + wear.cheers));
    expect(renovationPrice(calm, passed(90).colonies.mars)).toBeGreaterThan(price);
  });
  test('says why it is not possible', () => {
    expect(whyNot(calm, passed(5), renovate())).toMatch(/good as new/);
    expect(whyNot(calm, passed(60, 10), renovate())).toMatch(/It costs \$\d+M, and you have \$10M/);
    expect(whyNot(calm, passed(60), renovate('moon'))).toMatch(/Nobody lives there/);
    expect(whyNot(calm, passed(60), renovate('nowhere'))).toMatch(/Nobody lives there/);
  });
  test('"What now?" speaks of it in time, and in red when it is bad', () => {
    const need = (worn: number) => needsYou(calm, passed(worn)).find(n => n.id.startsWith('old'));
    expect(need(wear.asksAt - 1)).toBeUndefined();
    expect(need(wear.asksAt)).toMatchObject({ urgent: false, where: 'towns' });
    expect(need(wear.badAt)).toMatchObject({ urgent: true });
  });
  test('the clock stops once, when things fall apart, and not before', () => {
    const news = (from: number) => {
      const before = passed(from - 0.1);
      const after = advance(calm, before);
      return after.news.filter(n => !before.news.includes(n) && /Old buildings|falling apart/.test(n.title));
    };
    expect(news(wear.asksAt)).toMatchObject([{ stop: false }]);
    expect(news(wear.badAt)).toMatchObject([{ stop: true }]);
    expect(news(wear.badAt + wear.step)).toEqual([]);
  });
  test('the oldest town comes first', () => {
    const s = passed(50);
    s.colonies.moon = { ...s.colonies.moon, people: 12, worn: 80, machines: [crate('habitat', 1, 3)] };
    expect(oldTowns(calm, s).map(w => w.id)).toEqual(['moon', 'mars']);
  });
});

test('a game saved before towns got old opens, and its towns are as good as new', () => {
  const s = passed();
  for (const c of Object.values(s.colonies)) delete (c as { worn?: number }).worn;
  expect(Object.values(openOld(calm, s).colonies).every(c => c.worn === 0)).toBe(true);
});

describe('what else changes once the test is passed', () => {
  test('on Hard, everybody away from Earth costs less from then on', () => {
    const each = (d: GameData, s: GameState, world: string) => rulesFor(d, s, world).worlds.find(w => w.id === world)!.upkeepMillions.perPerson;
    const hard = atLevel(data, 'hard');
    for (const d of [data, hard]) {
      const times = worldOf(d, 'mars').independence!.thenCostsTimes;
      for (const w of ['mars', 'moon']) expect(each(d, passed(), w)).toBeCloseTo(each(d, town(), w) * times, 6);
    }
    expect(worldOf(hard, 'mars').independence!.thenCostsTimes).toBeLessThan(worldOf(data, 'mars').independence!.thenCostsTimes);
  });
  test('passing the test brings a prize', () => {
    expect(worldOf(data, 'mars').independence!.prize.millions).toBeGreaterThan(0);
  });
  test('great crises grow faster from then on', () => {
    const force = (since: number | null) => {
      const s: GameState = { ...town(), month: 299, nextCrisis: 300, coming: [], passed: since === null ? [] : [{ world: 'mars', month: since, alive: 90, of: 100 }] };
      return advance(data, s).crisis!.force;
    };
    const { eachYearAfterTest } = data.crises.force;
    expect(force(300)).toBe(force(null));
    expect(force(300 - 60)).toBe(force(null) + 5 * eachYearAfterTest);
  });
});

test('the computer players for the long game can go on after the test', () => {
  for (const bot of latePlayers) {
    const s = passed(75);
    const r = playOn(data, structuredClone(s), bot, 'a', 1);
    expect(r.years).toBeGreaterThan(0);
    expect(r.people).toBeGreaterThan(0);
  }
});
