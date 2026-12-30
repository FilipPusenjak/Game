// The data files at the level of the game on the screen. Every screen reads its numbers from here.
import { atLevel, gameData, type GameData } from '../sim';

export let data: GameData = gameData;

/** Called before a game is shown, so that prices and chances on the screens belong to its level. */
export function playAt(level: string): GameData {
  data = atLevel(gameData, level);
  return data;
}
