// The chapter from the morning of any day: "#try=day7". The town is one that Uma would have built.
import type { Scene } from '../flow';
import type { Play } from '../play';
import { choose } from '../rules/game';
import { chapter } from '../story/days';
import { stay } from '../story/main';
import { townOn } from './town';

/** What somebody may have done on the days before. */
const PAST: [number, string, string][] = [[0, 'percival', 'friend'], [5, 'thrown', 'piano'], [7, 'devil', 'clean'], [8, 'race', 'won'], [9, 'tom', 'now']];
export function gameOn(day: number, past: Record<string, string> = {}, seed = 5) {
  let g = townOn(day, seed);
  for (const [d, what, how] of PAST) if (d < day) g = choose(g, what, past[what] ?? how);
  // The story gives its boxes itself.
  return { ...g, did: false, waiting: [], here: g.here, name: day > 10 ? 'Somewhere' : null, child: day > 14 ? 'Pepper' : null };
}
const from = (day: number) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = gameOn(day);
  yield* chapter(p);
  yield* stay(p);
};
export const tryouts = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`day${i + 1}`, from(i + 1)]));
if (typeof window !== 'undefined') (window as unknown as { chapterAt: typeof gameOn }).chapterAt = gameOn;
