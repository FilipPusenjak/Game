// From the first page to the last: which part follows which.
import type { Scene } from '../flow';
import type { Play } from '../play';
import { check, choose, keepBest, monthOf, newGame, type Game } from '../rules/game';
import { bestStars, forgetGame, keptGame } from '../save';
import { ding, tune } from '../music';
import { backHome, done, keep, setUp } from './home';
import { BIG, chapter } from './days';
import { firstDay } from './firstDay';
import { roam } from './roam';
import { lightsOn, months, supper, table } from './supper';
import { openTitle } from './title';
import { fill, words } from './words';

/** The chapter that the browser has kept, if it is a healthy one. */
export const kept = (): Game | null => check(keptGame());

/** Moments that can be played again from the first page, and since which day they are open. */
const AGAIN: { id: string; name: string; day: number; stars?: string }[] = [
  { id: 'landing', name: 'Land the ship', day: 0, stars: 'land' },
  { id: 'build', name: 'Build the town', day: 0, stars: 'town' },
  { id: 'drive', name: 'Race the storm', day: 0, stars: 'drive' },
  { id: '1', name: 'The golden nose', day: 2 },
  { id: '2', name: 'The iron star', day: 3 },
  { id: '3', name: 'The little night', day: 4, stars: 'shadow' },
  { id: '4', name: 'The Lung', day: 5 },
  { id: '5', name: 'Ship two', day: 6, stars: 'ship2' },
  { id: '6', name: 'The night of the stones', day: 7, stars: 'stones' },
  { id: '7', name: 'The devil\'s broom', day: 8, stars: 'devil' },
  { id: '8', name: 'The race', day: 9, stars: 'race' },
  { id: '13', name: 'No breath', day: 14 },
  { id: '14', name: 'The long dark', day: 15 },
  { id: '15', name: 'Sun', day: 16 },
  { id: '16', name: 'The last landing', day: 99, stars: 'last' },
];
/** How far somebody has come: the last day that was done, and 99 when everything is over. */
const reached = (g: Game | null) => (!g ? -1 : g.day === 16 && g.did ? 99 : g.day);
/** What the first page shows. */
export function frontPage(p: Play) {
  const g = p.game;
  const far = Math.max(reached(g), p.best.reached ?? -1);
  const any = ['land', 'town', 'drive'].some(k => p.best[k]);
  return {
    kept: g ? `${g.name ?? 'Your town'}, month ${monthOf(g)}. ${g.name ? 'They left the light on for you.' : 'Somebody is holding up an orange lamp.'}` : null,
    open: AGAIN.filter(a => (a.day === 0 ? any || g : a.day <= far)).map(a => ({ id: a.id, name: a.name, stars: a.stars ? p.best[a.stars] ?? 0 : null })),
  };
}

/** A new game: the first day, and then the whole chapter. */
export function* begin(p: Play, from: 'landing' | 'build' | 'drive'): Scene {
  p.keeps = true;
  p.game = null;
  const got = yield* firstDay(p, from);
  const rows = [
    ...(got.land ? [{ name: 'Landing', stars: got.land }] : []),
    ...(got.town ? [{ name: 'The town', stars: got.town }] : []),
    { name: 'The storm', note: `${got.stones} of 7 crystals`, stars: got.drive },
  ];
  yield* p.show({ title: 'The first day', rows, buttons: [{ id: 'on', label: from === 'landing' ? 'Supper' : 'Good' }] });
  if (from !== 'landing') return yield* toTitle(p);
  let g = choose(newGame(1 + Math.floor(p.world.time * 1000) % 99991, p.world.stands), 'percival', got.choice ?? 'friend');
  g = { ...g, stars: { land: got.land ?? 0, town: got.town ?? 0, drive: got.drive ?? 0 } };
  p.game = g;
  keep(p);
  yield* p.dark();
  setUp(p);
  p.world.hour(18.3);
  p.light();
  yield* supper(p);
  yield* months(p);
  yield* toTheEnd(p);
}
/** The chapter that was kept, from the morning of its day. */
export function* goOn(p: Play): Scene {
  p.keeps = true;
  const g = kept();
  if (!g) return yield* begin(p, 'landing');
  p.game = g;
  p.title = false;
  if (g.day === 0) {
    yield* p.dark();
    setUp(p);
    p.world.hour(18.3);
    p.light();
    yield* supper(p);
    yield* months(p);
  }
  if (reached(g) === 99) return yield* stay(p);
  const hello = words.welcomeBack[g.day % words.welcomeBack.length];
  p.later(2.4, () => p.talk.call([hello[0], fill(g, hello[1])]));
  yield* toTheEnd(p);
}
function* toTheEnd(p: Play): Scene {
  yield* chapter(p);
  done(p);
  yield* stay(p);
}
/** Everything is over, and one lives here. */
export function* stay(p: Play): Scene {
  yield* p.dark();
  setUp(p);
  p.light();
  yield* backHome(p, 9);
  tune('home');
  for (;;) {
    yield* roam(p, { goal: '' });
  }
}

/** One of the big moments once more, for fun. Nothing of it is written down but the stars. */
export function* again(p: Play, id: string): Scene {
  p.keeps = false;
  if (id === 'landing' || id === 'build' || id === 'drive') {
    p.game = null;
    const got = yield* firstDay(p, id, true);
    yield* p.show({ title: AGAIN.find(a => a.id === id)!.name, rows: [{ name: 'This time', stars: got.land ?? got.town ?? got.drive }], buttons: [{ id: 'on', label: 'Good' }] });
    return yield* toTitle(p);
  }
  const g = kept();
  if (!g) return yield* toTitle(p);
  p.game = { ...g, day: Number(id), did: false, bench: null, waiting: [] };
  p.title = false;
  yield* p.dark();
  setUp(p);
  p.world.hour(9);
  p.light();
  yield* BIG[Number(id)](p);
  for (const [k, n] of Object.entries(p.game.stars)) if (n > (p.best[k] ?? 0)) p.best[k] = n;
  yield* toTitle(p);
}
function* toTitle(p: Play): Scene {
  p.keeps = true;
  yield* p.cut(() => openTitle(p));
}
export { bestStars, ding, forgetGame, keepBest, lightsOn, table };
