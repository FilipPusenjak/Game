// The long dark in pieces: "#try=lamps", "#try=rope", "#try=percival". With a number behind it, in another town.
import type { Scene } from '../flow';
import type { Play } from '../play';
import type { Game } from '../rules/game';
import { lampsOut, longDark, ropeOut, soup, theWalk } from '../story/moments/dark';
import { setUp } from '../story/home';
import { gameOn } from './chapter';
import { luck } from '../rules/noise';
import { buildingOf, SQUARES } from '../rules/town';

const on = (part: (p: Play) => Scene, past: Record<string, string> = {}, seed = 5, change: (g: Game) => Game = g => g) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = change(gameOn(14, past, seed));
  yield* p.dark(4);
  setUp(p);
  p.light();
  yield* part(p);
  yield* p.words('The end', 'of this piece', 4);
};
/** The same houses in other places: only as many as there have to be, or as far from each other as they can be, all in one corner, or hardly any at all. */
export const other = (how: 'few' | 'apart' | 'corner' | 'bare', seed = 1) => (g: Game): Game => {
  const roll = luck(seed * 97 + 3);
  const many: Record<string, number> = { home: 9, greenhouse: 3, iceWorks: 3, solarField: 3 };
  const left = { ...many };
  // Nobody can get here without a canteen or a bell. If somebody does all the same, the evening still has to go on.
  if (how === 'bare') Object.assign(left, { home: 3, greenhouse: 1, iceWorks: 1, solarField: 0 });
  const town = how === 'bare' ? g.town.filter(s => left[s.id] !== undefined && left[s.id]-- > 0) : how === 'few' ? g.town.filter(s => (many[s.id] === undefined ? !buildingOf(s.id).uses || ['canteen', 'kiln', 'radioMast', 'shipHouse'].includes(s.id) : left[s.id]-- > 0)) : g.town;
  const places = SQUARES.map(s => ({ s, k: how === 'corner' ? s.i * 3 + s.j + roll() : how === 'apart' ? ((s.i + s.j) & 1) * 10 + roll() : roll() })).sort((a, b) => a.k - b.k).map(q => q.s);
  const homes = Object.fromEntries(Object.entries(g.homes).filter(([, n]) => town.some(s => s.n === n)));
  return { ...g, homes, town: town.map((s, k) => ({ ...s, i: places[k].i, j: places[k].j })) };
};
export const tryouts = {
  lamps: on(lampsOut), lamps8: on(lampsOut, {}, 8), lamps21: on(lampsOut, {}, 21), lamps3: on(lampsOut, {}, 3),
  soup: on(soup), rope: on(ropeOut), rope8: on(ropeOut, {}, 8),
  percival: on(theWalk), percival8: on(theWalk, { percival: 'battery' }, 8), percival21: on(theWalk, { percival: 'warm' }, 21), percival3: on(theWalk, {}, 3),
  longdark: on(longDark), darkFew: on(longDark, {}, 5, other('few', 1)), darkApart: on(longDark, { percival: 'warm' }, 8, other('apart', 2)), darkCorner: on(longDark, { percival: 'battery' }, 3, other('corner', 3)), darkBare: on(longDark, {}, 4, other('bare', 4)),
};
