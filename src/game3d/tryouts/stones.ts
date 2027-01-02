// The night of the stones and the morning after the long dark, in towns of every shape: "#try=stones", "#try=sun", "#try=stonesOdd2", "#try=sunFew" and so on.
import type { Scene } from '../flow';
import type { Play } from '../play';
import { endDay, mayTake, openBench, place, take, whyNot, type Game } from '../rules/game';
import { luck } from '../rules/noise';
import { SQUARES } from '../rules/town';
import { setUp } from '../story/home';
import { nightOfStones } from '../story/moments/stones';
import { digging } from '../story/moments/sun';
import { gameOn } from './chapter';
import { morning, townOn } from './town';

/** Somebody who takes any box and puts it anywhere. */
function oddTown(day: number, seed: number): Game {
  const roll = luck(seed * 313);
  const any = <T>(l: T[]) => l[Math.floor(roll() * l.length)];
  const placed = (g: Game) => {
    for (const b of [...g.waiting]) { const free = SQUARES.filter(s => !whyNot(g, b.id, s)); if (free.length) g = place(g, b.n, any(free)); }
    return g;
  };
  let g = townOn(1, seed);
  for (;;) {
    g = placed(g);
    if (g.day >= day) return g;
    g = openBench(g);
    while (mayTake(g)) g = placed(take(g, any(g.bench!.taken.flatMap((t, k) => (t === null ? [k] : [])))));
    g = morning(endDay(g));
  }
}
const like = (day: number, g: Game): Game => ({ ...gameOn(day), town: g.town, homes: g.homes, soil: g.soil, seed: g.seed });
/** Seven houses and no canteen, as if somebody had sent the rest back. */
function few(day: number): Game {
  const g = gameOn(day);
  const homes = g.town.filter(s => s.id === 'home').slice(0, 2);
  return { ...g, town: [...homes, ...g.town.filter(s => s.id !== 'home' && s.id !== 'canteen').slice(0, 5)] };
}

const from = (game: () => Game, tell: (p: Play) => Scene) => function* (p: Play): Scene {
  for (;;) {
    p.keeps = false;
    p.game = game();
    setUp(p);
    yield* tell(p);
  }
};
const odd = (name: string, day: number, tell: (p: Play) => Scene) => Object.fromEntries([1, 2, 3, 4, 5, 6].map(k => [`${name}Odd${k}`, from(() => like(day, oddTown(day, k)), tell)]));
export const tryouts: Record<string, (p: Play) => Scene> = {
  stones: from(() => gameOn(6), nightOfStones),
  sun: from(() => gameOn(15), digging),
  ...odd('stones', 6, nightOfStones),
  ...odd('sun', 15, digging),
  stonesFew: from(() => few(6), nightOfStones),
  sunFew: from(() => few(15), digging),
  /** The same night once more, when the chapter is over. */
  stonesBig: from(() => ({ ...gameOn(16), day: 6 }), nightOfStones),
};
