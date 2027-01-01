import { describe, expect, test } from 'vitest';
import { advance, apply, gameData as data, rehearseHold, whyNot, type GameData, type GameState } from '../src/sim';
import { playGame, strategies } from '../src/bots/strategies';
import { calm, change, FULL, TOWN, town } from './helpers';

const ready = town;
const hold = { do: 'hold', world: 'mars' } as const;
const ship = { do: 'launch', world: 'mars', ships: [{ design: 1, load: { spareParts: 1 } }] } as const;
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
    expect(whyNot(data, s, ship as never)).toMatch(/holding every ship back/);
  });
  test('a colony that makes everything wins, exactly 26 months later and not before', () => {
    let s = apply(calm, ready(), hold);
    for (let i = 0; i < 25; i++) s = advance(calm, s);
    expect(s.passed).toEqual([]);
    s = advance(calm, s);
    expect(s.passed).toMatchObject([{ world: 'mars', month: 218 }]);
    expect(s.outcome).toBeNull();
  });
  test('75 alive wins, 74 does not and the game goes on', () => {
    for (const [people, passes] of [[75, true], [74, false]] as const) {
      const s = apply(calm, ready(), hold);
      s.colonies.mars.people = people;
      const end = run(calm, s);
      expect(end.outcome).toBeNull();
      expect(end.passed.length).toBe(passes ? 1 : 0);
      if (!passes) {
        expect(end.month).toBe(218);
        expect(whyNot(calm, end, ship as never)).toMatch(/launch pad/);
      }
    }
  });
  test('full stores without factories are not enough', () => {
    const s = run(calm, apply(calm, ready(110, 'a', calm, { habitat: 9 }), hold));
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
    // A weak colony, so that the odds are far from both 0 and 100. Its company has no customers, so investors leave it its money.
    const rich = change(d => (d.investors.payout.sharePercent = 0));
    const weak = (luck: string) => town(100, luck, rich, { ...TOWN, greenhouse: 4, waterPlant: 3, workshop: 1 }, { ...FULL, food: [150, 0], parts: [5, 0], air: [100, 0] });
    const said = rehearseHold(rich, weak('x'), 'mars', 300).won / 300;
    let won = 0;
    for (let i = 0; i < 300; i++) if (run(rich, apply(rich, { ...weak(`game${i}`), quiet: true }, hold)).passed.length > 0) won++;
    expect(said).toBeGreaterThan(0.05);
    expect(said).toBeLessThan(0.95);
    expect(Math.abs(said - won / 300)).toBeLessThan(0.13);
  }, 20000);
  test('count a bankrupt company as a failure', () => {
    const odds = rehearseHold(data, { ...ready(), cash: 20 }, 'mars', 20);
    expect(odds).toMatchObject({ won: 0, bankrupt: 20 });
  });
});

// One test for each of them, so that a busy computer does not run out of time.
test.each(strategies.map(bot => [bot.id, bot] as const))('the %s player finishes a game, and replays it exactly', (_, bot) => {
  expect(playGame(data, bot, '7', 10)).toEqual(playGame(data, bot, '7', 10));
}, 30000);
