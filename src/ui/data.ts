// The data files at the level of the game on the screen, with the towns of that game. Every screen reads its numbers from here.
import { atLevel, gameData, withTowns, type GameData, type GameState } from '../sim';

export let data: GameData = gameData;

/** Called before a game is shown, so that prices and chances on the screens belong to its level, and its towns are known. */
export function playAt(level: string, game?: GameState): GameData {
  const files = atLevel(gameData, level);
  data = game ? withTowns(files, game) : files;
  return data;
}
