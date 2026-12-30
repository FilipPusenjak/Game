import { describe, expect, test } from 'vitest';
import { advance, calmRules, forecast, gameData as data, newGame, planMonth, rehearseHold, rulesFor, worldOf, type GameData, type GameState, type Machine } from '../src/sim';

const always = (id: string): GameData => {
  const d: GameData = structuredClone(data);
  d.settings.breakdowns.percentEachMonth = 0;
  d.events = d.events.filter(e => e.id === id);
  d.events[0].percentEachGap = 100;
  return d;
};
function town(d: GameData, luck = 'a', list: Record<string, number> = { greenhouse: 9, waterPlant: 6, solarField: 8, workshop: 4 }): GameState {
  const s: GameState = { ...newGame(d, luck), cash: 1e5, month: 192, tech: { done: d.technology.map(t => t.id), current: null } };
  const machines: Machine[] = Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `mars/${cargo}/${i + 1}`, cargo, arrived: 190, repair: null })));
  const full = { food: 1200, air: 400, parts: 40, power: 0 } as Record<string, number>;
  s.colonies.mars = { ...s.colonies.mars, people: 110, machines, stores: Object.fromEntries(d.goods.map(g => [g.id, { earth: full[g.id], local: 0 }])) };
  return s;
}
const untilEvent = (d: GameData, s: GameState) => {
  while (s.events.length === 0) s = advance(d, s);
  return s;
};

describe('storms and disease', () => {
  test('a dust storm cuts solar power to a fifth on Mars only, and ends when it said it would', () => {
    const d = always('dustStorm');
    let s = untilEvent(d, town(d));
    const { ends } = s.events[0];
    expect(ends - s.month).toBeGreaterThanOrEqual(4);
    expect(ends - s.month).toBeLessThanOrEqual(10);
    expect(rulesFor(d, s, 'mars').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(20);
    expect(rulesFor(d, s, 'moon').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(100);
    expect(calmRules(d, s, 'mars').cargo.find(c => c.id === 'solarField')!.makes!.power).toBe(100);
    while (s.month < ends) s = advance(d, s);
    expect(s.events).toEqual([]);
    expect(s.news.some(n => n.title === 'Great dust storm over')).toBe(true);
  });
  test('each strikes at most once between two windows', () => {
    const d = always('dustStorm');
    let s = { ...town(d), quiet: false };
    for (let i = 0; i < 26 * 4; i++) s = advance(d, { ...s, colonies: { ...s.colonies, mars: { ...s.colonies.mars, people: 110 } } });
    expect(s.news.filter(n => n.title === 'Great dust storm on Mars')).toHaveLength(4);
  });
  test('about half of the gaps have a storm', () => {
    let storms = 0;
    for (let i = 0; i < 300; i++) {
      let s = town(data, `s${i}`);
      for (let m = 0; m < 26; m++) {
        s = advance(data, s);
        if (s.events.some(e => e.id === 'dustStorm')) {
          storms++;
          break;
        }
      }
    }
    expect(storms / 300).toBeGreaterThan(0.41);
    expect(storms / 300).toBeLessThan(0.59);
  }, 20000);
  test('crop disease stops greenhouses, and the outlook knows that it will pass', () => {
    const d = always('cropDisease');
    const s = untilEvent(d, town(d));
    const c = s.colonies.mars;
    expect(planMonth(rulesFor(d, s, 'mars'), c, s.month).flows.food.made).toBe(0);
    expect(forecast(d, s, worldOf(d, 'mars')).runsOut.food).toBeNull();
  });
  test('reactors carry a colony through a storm that solar fields alone cannot, and the odds say why', () => {
    const d = always('dustStorm');
    const solarOnly = rehearseHold(d, town(d), 'mars', 40);
    const withReactors = rehearseHold(d, town(d, 'a', { greenhouse: 9, waterPlant: 6, solarField: 8, workshop: 4, reactor: 3 }), 'mars', 40);
    expect(withReactors.won).toBeGreaterThan(solarOnly.won + 5);
    expect(solarOnly.weakest?.good).toBe('power');
  });
});
