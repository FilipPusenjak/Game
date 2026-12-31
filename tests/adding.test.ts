// The guide in README.md must keep working, so this test follows it to the letter.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { advance, apply, checkData, gameData, newGame, rulesFor, type GameData, type GameState } from '../src/sim';
import { colony, FULL } from './helpers';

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
  let s: GameState = { ...newGame(data, 'a'), cash: 5000 };
  s.colonies.mars = colony(4, { habitat: 1 }, FULL);
  const solar = (g: GameState) => rulesFor(data, g, 'mars').cargo.find(c => c.id === 'solarField')!.makes!.power;
  const before = solar(s);
  s = apply(data, s, { do: 'research', tech: tech.id });
  while (!s.tech.done.includes(tech.id) && s.month < 30) s = advance(data, s);
  expect([before, solar(s)]).toEqual([40, 50]);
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
