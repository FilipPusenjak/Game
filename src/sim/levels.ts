// Easy, Normal and Hard. The data files are the usual game, and every other level changes a few of their numbers.
import { withEffects } from './rules';
import { withoutTowns } from './towns';
import type { GameData, Level } from './types';

const usual = new WeakMap<GameData, GameData>();
const known = new WeakMap<GameData, Map<string, GameData>>();

export const levelNamed = (data: GameData, id: string): Level | undefined => data.levels.find(l => l.id === id);

/** The data files as they are at a level. Asking twice gives the same copy, so nothing is worked out again. */
export function atLevel(given: GameData, id: string): GameData {
  const data = withoutTowns(given);
  const files = usual.get(data) ?? data;
  if (id === files.level) return files;
  let sets = known.get(files);
  if (!sets) known.set(files, (sets = new Map()));
  let made = sets.get(id);
  if (!made) {
    const level = levelNamed(files, id);
    if (!level) throw new Error(`There is no level called "${id}".`);
    made = { ...withEffects(files, level.effects), level: id };
    usual.set(made, files);
    sets.set(id, made);
  }
  return made;
}
