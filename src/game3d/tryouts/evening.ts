// One evening, from the last light to the next season: "#try=evening7". "#try=night7" begins at the ladder. And the feast, whole or in parts.
import type { Scene } from '../flow';
import type { Play } from '../play';
import { choose, type Game } from '../rules/game';
import { same, SQUARES, type Spot } from '../rules/town';
import { atTable, backHome, setUp } from '../story/home';
import { dancing, feast, hang, rim } from '../story/moments/feast';
import { lightsOn, months, supper } from '../story/supper';
import { gameOn } from './chapter';
import { placeAll, townOn } from './town';

/** The town as it is when the sun goes down: what the day has brought stands already. */
function tonight(day: number, seed = 5) {
  const g = gameOn(day, {}, seed);
  return { ...placeAll(townOn(day, seed)), choices: g.choices, name: g.name, child: g.child, did: true };
}
const evening = (day: number, all: boolean, game = () => tonight(day)) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = game();
  p.title = false;
  setUp(p);
  yield* backHome(p, 17.8);
  yield 0.5;
  if (all) yield* supper(p);
  else yield* p.may(lightsOn(p));
  yield* months(p);
  setUp(p);
  yield* backHome(p, 9);
};
/** The feast from Jun's call on, with the answer to her question picked already or not. */
const feastOn = (game = () => tonight(9)) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = game();
  p.title = false;
  setUp(p);
  yield* feast(p);
  yield* months(p);
  setUp(p);
  yield* backHome(p, 9);
};
/** Only a part of it: the dance, or the bench on the rim. */
const part = (how: 'now' | 'later', from: 'dance' | 'rim') => function* (p: Play): Scene {
  p.keeps = false;
  p.game = tonight(9);
  p.game = choose(p.game, 'tom', how);
  p.title = false;
  setUp(p);
  const all = hang(p);
  if (from === 'dance') {
    p.light();
    yield* dancing(p, all, atTable(p.game).map(id => p.world.person(id)), how === 'later');
  }
  all.lights!.bright = 0.45;
  yield* rim(p, all, how);
  yield* months(p);
  setUp(p);
  yield* backHome(p, 9);
};
/** Towns that nobody has thought of: the canteen right at the edge, hardly any houses, no canteen at all, and every square taken. */
const odd = (day: number, change: (g: Game) => Game) => evening(day, true, () => change(tonight(day)));
const moved = (g: Game, id: string, to: Spot): Game => {
  const was = g.town.find(s => s.id === id)!;
  return { ...g, town: g.town.map(s => (s === was ? { ...s, ...to } : same(s, to) ? { ...s, i: was.i, j: was.j } : s)) };
};
const ODD = {
  eveningEdge: odd(11, g => moved(g, 'canteen', { i: 2, j: -2 })),
  eveningBare: odd(12, g => ({ ...g, town: g.town.filter((s, i) => i < 9 || s.id === 'canteen' || s.id === 'shipHouse') })),
  eveningNone: odd(7, g => ({ ...g, town: g.town.filter(s => s.id !== 'canteen' && s.id !== 'bellTower') })),
  eveningFull: odd(13, g => full(g)),
};
const few = (g: Game): Game => ({ ...g, town: g.town.filter((s, i) => s.id !== 'canteen' && s.id !== 'bellTower' && (i < 9 || s.id === 'shipHouse')) });
const full = (g: Game): Game => ({ ...g, town: [...g.town, ...SQUARES.filter(q => !g.town.some(s => same(s, q))).map((q, k) => ({ ...q, id: k % 3 ? 'solarField' : 'greenhouse', n: 900 + k }))] });
const DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16];
export const tryouts = {
  feast: feastOn(), feastFew: feastOn(() => few(tonight(9))), feastFull: feastOn(() => full(tonight(9))), dance: part('now', 'dance'), danceSings: part('later', 'dance'), rimNow: part('now', 'rim'), rimLater: part('later', 'rim'),
  ...ODD,
  ...Object.fromEntries(DAYS.flatMap(d => [[`evening${d}`, evening(d, true)], [`night${d}`, evening(d, false)]])) };
