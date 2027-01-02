// Uma's bench with the four boxes, and building whenever one likes.
import type { Scene } from '../flow';
import { Building } from '../modes/building';
import type { Play } from '../play';
import { benchToday, enough, mayTake, openBench, OPEN_DAY, type Game } from '../rules/game';
import { CAMP, dress, keep } from './home';
import { lines, today, words } from './words';
import { roam } from './roam';

/** The building view. The pilot stands aside meanwhile, and never ends up inside a wall. */
export function* build(p: Play, bench: boolean, goal = today(p).goals.place ?? 'Where should it stand?', strict = false): Scene {
  const w = p.world;
  w.pilot.visible = false;
  yield* p.play(new Building(p, { game: p.game!, bench, goal, strict, done: 'Good', change: g => { p.game = g; } }));
  dress(p);
  for (const s of p.game!.town) w.town.light(s.n, null);
  const me = w.me;
  const inside = p.game!.town.some(s => Math.hypot(s.i * 14 - me.x, s.j * 14 - me.z) < 7.5);
  if (inside) w.standUp(-58, 12, 1.8);
  else w.pilot.visible = true;
  p.cutTo();
  keep(p);
}
/** On the day of the list nobody goes to bed before there is enough for everybody. */
const missing = (g: Game) => g.day === OPEN_DAY && enough(g).length > 0;
/** Is there still something to choose or to place today? */
export const boxesLeft = (p: Play) => {
  const g = p.game!;
  // From the day of the list on Uma fills the bench again and again. Whoever likes may take more, but nobody has to.
  const more = g.day >= OPEN_DAY && (g.bench?.round ?? 0) > 0;
  return g.waiting.length > 0 || missing(g) || (benchToday(g) && !more && (!g.bench || mayTake(g) > 0));
};
/** The orange lamp stands at Uma's bench until two boxes have found a place. */
export function* boxes(p: Play): Scene {
  let told = false;
  if (benchToday(p.game!)) p.game = openBench(p.game!);
  const wants = today(p).goals;
  while (boxesLeft(p)) {
    yield* roam(p, {
      goal: wants.bench ?? 'Take two boxes from Uma\'s bench',
      deeds: () => [{
        id: 'bench', ...CAMP.bench, r: 4.6, high: 4, lamp: 'orange', says: words.labels.bench, last: true,
        go: function* () {
          const line = words.bench[String(p.game!.day)];
          if (!told && line) yield* p.say(lines(p, [line]));
          told = true;
          yield* build(p, true, undefined, missing(p.game!));
        },
      }],
    });
  }
}
/** Something that the story brings has to find its place, at once. */
export function* placeAll(p: Play, goal: string): Scene {
  while (p.game!.waiting.length) yield* build(p, false, goal);
}
