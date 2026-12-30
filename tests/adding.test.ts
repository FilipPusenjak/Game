// The guide in README.md must keep working, so this test follows it to the letter.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { advance, apply, checkData, gameData, newGame, rulesFor, worldOf, type GameData, type GameState } from '../src/sim';

const readme = readFileSync('README.md', 'utf8');
const block = readme.match(/```json\n([\s\S]*?)```/)![1];

function followed(): GameData {
  const file = readFileSync('src/data/technology.json', 'utf8');
  return { ...structuredClone(gameData), technology: JSON.parse(file.replace('[\n', `[\n${block}`)) };
}

test('the block from the guide works when pasted where the guide says', () => {
  const data = followed();
  expect(data.technology.length).toBe(gameData.technology.length + 1);
  expect(checkData(data)).toEqual([]);
  const tech = data.technology[0];
  let s: GameState = { ...newGame(data, 'a'), cash: 500 };
  s.colonies.mars.people = 4;
  s.colonies.mars.stores.food.earth = s.colonies.mars.stores.air.earth = 400;
  const before = worldOf(rulesFor(data, s, 'mars'), 'mars').ship.lostPercent;
  s = apply(data, s, { do: 'research', tech: tech.id });
  for (let i = 0; i < tech.months; i++) s = advance(data, s);
  const after = worldOf(rulesFor(data, s, 'mars'), 'mars').ship.lostPercent;
  expect([before, after]).toEqual([4, 2]);
});

test('every number the guide says you can change is really there', () => {
  const places = [...readme.split('Some numbers you can change')[1].split('After a change')[0].matchAll(/^\| `([^`]+)`/gm)].map(m => m[1]);
  expect(places.length).toBeGreaterThan(4);
  for (const change of places) {
    const data = followed();
    data.technology[0].effects = [{ change, times: 2 }];
    expect(checkData(data)).toEqual([]);
  }
});
