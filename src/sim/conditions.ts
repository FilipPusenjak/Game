import type { Condition, GameData, GameState } from './types';

/** Checks the "needs" lists in the data files. All of them must be true. */
export function met(_data: GameData, s: GameState, needs: Condition[]): boolean {
  return needs.every(n => {
    if ('people' in n) return (s.colonies[n.on]?.people ?? 0) >= n.people;
    if ('running' in n) return Object.values(s.colonies).some(c => c.machines.some(m => m.cargo === n.running));
    return false;
  });
}
