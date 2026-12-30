import { describe, expect, test } from 'vitest';
import { advance, apply, gameData as data, newGame, rehearseHold, whyNot, type GameData, type GameState, type Machine } from '../src/sim';
import { playGame, strategies } from '../src/bots/strategies';

const calm: GameData = structuredClone(data);
calm.settings.breakdowns.percentEachMonth = 0;

/** A colony at an open window that makes everything it needs. */
function ready(people = 110, luck = 'a', factories = true): GameState {
  const s: GameState = { ...newGame(data, luck), cash: 3000, month: 192, tech: { done: data.technology.map(t => t.id), current: null }, pads: [] };
  const list: Record<string, number> = factories ? { greenhouse: 9, waterPlant: 6, solarField: 9, workshop: 4 } : {};
  const machines: Machine[] = Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `mars/${cargo}/${i + 1}`, cargo, arrived: 150, repair: null })));
  const full = { food: 1200, air: 400, parts: 40, power: 0 } as Record<string, number>;
  s.colonies.mars = { ...s.colonies.mars, people, machines, flightsSent: 7, stores: Object.fromEntries(data.goods.map(g => [g.id, { earth: full[g.id], local: 0 }])) };
  return s;
}
const hold = { do: 'hold', world: 'mars' } as const;
const run = (d: GameData, s: GameState) => {
  while (s.hold && !s.outcome) s = advance(d, s);
  return s;
};

describe('holding every ship back', () => {
  test('needs 100 people and an open window', () => {
    expect(whyNot(data, ready(99), hold)).toMatch(/needs 100 people/);
    expect(whyNot(data, { ...ready(), month: 193 }, hold)).toMatch(/window is open/);
    expect(whyNot(data, ready(100), hold)).toBeNull();
  });
  test('no ship can leave during it', () => {
    const s = apply(data, ready(), hold);
    expect(whyNot(data, s, { do: 'launch', world: 'mars', load: { spareParts: 1 } })).toMatch(/holding every ship back/);
  });
  test('a colony that makes everything wins, exactly 26 months later and not before', () => {
    let s = apply(calm, ready(), hold);
    for (let i = 0; i < 25; i++) s = advance(calm, s);
    expect(s.outcome).toBeNull();
    s = advance(calm, s);
    expect(s.outcome).toMatchObject({ kind: 'won', month: 218 });
  });
  test('75 alive wins, 74 does not and the game goes on', () => {
    for (const [people, kind] of [[75, 'won'], [74, undefined]] as const) {
      const s = apply(calm, ready(), hold);
      s.colonies.mars.people = people;
      const end = run(calm, s);
      expect(end.outcome?.kind).toBe(kind);
      if (!kind) {
        expect(end.month).toBe(218);
        expect(whyNot(calm, end, { do: 'launch', world: 'mars', load: { spareParts: 1 } })).toMatch(/launch pad/);
      }
    }
  });
  test('full stores without factories are not enough', () => {
    const s = run(calm, apply(calm, ready(110, 'a', false), hold));
    expect(s.outcome?.kind).toBe('colonyDied');
  });
});

describe('the odds', () => {
  test('never touch the real game and never use its luck', () => {
    const s = ready();
    const before = JSON.stringify(s);
    const odds = rehearseHold(data, s, 'mars', 30);
    expect(JSON.stringify(s)).toBe(before);
    expect(rehearseHold(data, { ...ready(), luck: 'different' }, 'mars', 30)).toEqual(odds);
  });
  test('are honest: they match what really happens across many games', () => {
    // A weak colony, so that the odds are far from both 0 and 100.
    const weak = (luck: string) => {
      const s = ready(100, luck);
      s.colonies.mars.stores.parts.earth = 6;
      s.colonies.mars.stores.air.earth = 100;
      s.colonies.mars.machines = s.colonies.mars.machines.filter(m => !['mars/greenhouse/8', 'mars/greenhouse/9', 'mars/waterPlant/6', 'mars/workshop/3', 'mars/workshop/4', 'mars/waterPlant/5'].includes(m.id));
      s.colonies.mars.stores.food.earth = 0;
      return s;
    };
    const said = rehearseHold(data, weak('x'), 'mars', 300).won / 300;
    let won = 0;
    for (let i = 0; i < 300; i++) if (run(data, apply(data, { ...weak(`game${i}`), quiet: true }, hold)).outcome?.kind === 'won') won++;
    expect(said).toBeGreaterThan(0.05);
    expect(said).toBeLessThan(0.95);
    expect(Math.abs(said - won / 300)).toBeLessThan(0.13);
  }, 20000);
  test('count a bankrupt company as a failure', () => {
    const odds = rehearseHold(data, { ...ready(), cash: 20 }, 'mars', 20);
    expect(odds).toMatchObject({ won: 0, bankrupt: 20 });
  });
});

test('every strategy finishes a game, and replays it exactly', () => {
  for (const bot of strategies) expect(playGame(data, bot, '7', 10)).toEqual(playGame(data, bot, '7', 10));
}, 30000);
