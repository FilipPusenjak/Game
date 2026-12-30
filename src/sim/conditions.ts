// Checks the "needs" lists in the data files, and says them in plain English.
import { cargoOf, midSentence, techOf, worldOf } from './data';
import type { Condition, GameData, GameState } from './types';

function isMet(s: GameState, n: Condition): boolean {
  if ('tech' in n) return s.tech.done.includes(n.tech);
  if ('people' in n) return (s.colonies[n.on]?.people ?? 0) >= n.people;
  return Object.values(s.colonies).some(c => c.machines.some(m => m.cargo === n.running));
}

/** All of them must be true. */
export const met = (s: GameState, needs: Condition[]): boolean => needs.every(n => isMet(s, n));

/** What is still missing, such as "25 people on Mars". Null when nothing is. */
export function stillNeeds(data: GameData, s: GameState, needs: Condition[]): string | null {
  const missing = needs.filter(n => !isMet(s, n)).map(n => {
    if ('tech' in n) return `${techOf(data, n.tech).name} research`;
    if ('people' in n) return `${n.people} ${n.people === 1 ? 'person' : 'people'} on ${worldOf(data, n.on).name}`;
    return `a working ${midSentence(data, cargoOf(data, n.running).name)}`;
  });
  return missing.length ? missing.join(' and ') : null;
}
