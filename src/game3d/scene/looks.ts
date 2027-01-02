// How somebody looks, for the figure and for the little portrait.
import looks from '../data/looks.json';

/** One entry of data/looks.json. The number is the same as for the little portraits, and decides skin, hair and glasses. */
export interface Look {
  look: number; suit: string; trim?: string; thing?: string; plays?: string;
  /** the building where they are mostly found */
  works?: string;
  tall?: number; wide?: number; age?: number; child?: number; mood?: number; beard?: boolean; glasses?: boolean; lips?: boolean;
  skin?: string; hair?: string; style?: string;
}
const SKIN = ['#f6d3b3', '#e9b88c', '#c98d5f', '#9a6240', '#6e4530'];
const HAIR = ['#3a2230', '#6b3e26', '#a4582b', '#d9a441', '#c9c3bd', '#1f2733', '#b3402a'];
const STYLES = ['short', 'long', 'cloud', 'bun', 'bald', 'puffs', 'spiky'];
export const lookOf = (id: string): Look => (looks as Record<string, Look>)[id] ?? { look: [...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 3) % 1470, suit: '#1f8a9c' };
/** What the number means, unless the line says something else. */
export function read(l: Look) {
  const of = (list: string[], step: number) => list[Math.floor(l.look / step) % list.length];
  const extra = Math.floor(l.look / 1470) % 5;
  return {
    skin: l.skin ?? of(SKIN, 1), hair: l.hair ?? of(HAIR, 5), style: l.style ?? of(STYLES, 35),
    glasses: l.glasses ?? extra === 1, beard: l.beard ?? extra === 2, trim: l.trim ?? '#fffaf4', wide: l.wide ?? 1, age: l.age ?? 35,
  };
}
