// Easy, Normal and Hard: the same game with a few other numbers.
import { describe, expect, test } from 'vitest';
import { advance, apply, atLevel, checkData, fingerprint, fromCode, gameData as data, newGame, replay, rulesFor, toCode } from '../src/sim';

describe('levels', () => {
  test('the usual game is the data files themselves', () => {
    expect(atLevel(data, data.level)).toBe(data);
    expect(newGame(data, 'a').level).toBe(data.level);
  });

  test('every other level changes the numbers it names, and nothing in the files', () => {
    const before = JSON.stringify(data);
    for (const l of data.levels) {
      const other = atLevel(data, l.id);
      expect(checkData(other)).toEqual([]);
      if (l.effects.length > 0) expect(JSON.stringify(other)).not.toBe(before);
      expect(newGame(other, 'a').level).toBe(l.id);
    }
    expect(JSON.stringify(data)).toBe(before);
  });

  test('a level is worked out from the files, also when asked from another level', () => {
    const [easy, , hard] = data.levels.map(l => l.id);
    expect(atLevel(atLevel(data, easy), hard)).toBe(atLevel(data, hard));
    expect(atLevel(atLevel(data, easy), data.level)).toBe(data);
    expect(() => atLevel(data, 'silly')).toThrow('no level');
  });

  test('easy starts with more money than hard, and Mars is further away on hard', () => {
    const [easy, , hard] = data.levels.map(l => atLevel(data, l.id));
    expect(newGame(easy, 'a').cash).toBeGreaterThanOrEqual(newGame(hard, 'a').cash);
    expect(easy.worlds[0].ship.carriesTimes).toBeGreaterThan(hard.worlds[0].ship.carriesTimes);
  });

  test('rules that change during a game are built on the level', () => {
    const easy = atLevel(data, data.levels[0].id);
    const s = { ...newGame(easy, 'a'), tech: { done: [data.technology[0].id], current: null } };
    expect(rulesFor(easy, s).worlds[0].ship.carriesTimes).toBe(easy.worlds[0].ship.carriesTimes);
  });

  test('a code remembers its level', () => {
    for (const l of data.levels) {
      const files = atLevel(data, l.id);
      let s = apply(files, newGame(files, 'code'), { do: 'buildPad' });
      const moves = [{ month: 1, action: { do: 'buildPad' as const } }];
      for (let i = 0; i < 5; i++) s = advance(files, s);
      const read = fromCode(data, toCode(files, s, moves));
      expect('game' in read && read.game).toEqual(s);
      expect(replay(files, 'code', moves, 6)).toEqual(s);
    }
    expect(new Set(data.levels.map(l => fingerprint(atLevel(data, l.id)))).size).toBe(data.levels.length);
  });
});
