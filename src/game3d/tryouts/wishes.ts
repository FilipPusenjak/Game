// The blue wishes, one by one: "#try=aunt", "#try=ice", "#try=hensHome", "#try=hensOut", "#try=piano", "#try=statue", "#try=soup" and "#try=rim".
// "#try=wishes" is an evening in a town where all of them have been done.
import type { Scene } from '../flow';
import type { Play } from '../play';
import { PLACES } from '../rules/land';
import { setUp } from '../story/home';
import { roam } from '../story/roam';
import { WISHES } from '../story/wishes';
import { gameOn } from './chapter';

/** Only this wish is open, and the others are done or not there yet. */
function* only(p: Play, id: string, day: number, past: Record<string, string> = {}, hour = 15.5): Scene {
  const begin = function* (): Scene {
    p.keeps = false;
    p.game = gameOn(day, past);
    setUp(p);
    p.world.hour(hour);
    p.world.standUp(-58, 12, 1.8);
    p.light();
  };
  for (;;) {
    yield* begin();
    p.game = { ...p.game!, did: true, wishes: Object.keys(WISHES).filter(k => k !== id && k !== 'simulator') };
    setUp(p);
    p.world.hour(hour);
    p.world.standUp(-58, 12, 1.8);
    while (!p.game!.wishes.includes(id)) yield* roam(p, { goal: 'Somebody has a blue lamp', leave: 'Again' });
    yield* roam(p, { goal: 'Look around', leave: 'Once more' });
    yield* p.dark();
  }
}
/** Without the way there and the words before it, for whoever builds it. */
function* at(p: Play, id: string, day: number, x: number, z: number, past: Record<string, string> = {}): Scene {
  p.keeps = false;
  p.game = gameOn(day, past);
  setUp(p);
  p.world.hour(15.5);
  p.world.r = { ...p.world.r, x, z, y: p.world.land.at(x, z), turn: 0 };
  if (id === 'ice') p.world.r.turn = Math.PI;
  p.world.standUp(x + 3, z, 0);
  p.light();
  if (yield* WISHES[id].go(p)) p.game = { ...p.game!, wishes: [...p.game!.wishes, id] };
  yield* roam(p, { goal: 'Look around' });
}
export const tryouts = {
  aunt: (p: Play) => only(p, 'aunt', 4),
  auntThere: (p: Play) => at(p, 'aunt', 4, PLACES.aunt.x - 11, PLACES.aunt.z - 8),
  soupThere: (p: Play) => at(p, 'soup', 7, -60, 30),
  iceThere: (p: Play) => at(p, 'ice', 3, 36, -392),
  ice: (p: Play) => only(p, 'ice', 3),
  hensThere: (p: Play) => at(p, 'hens', 6, -60, 33),
  hensHome: (p: Play) => only(p, 'hens', 6),
  hensOut: (p: Play) => only(p, 'hens', 6, { thrown: 'hens' }),
  pianoThere: (p: Play) => at(p, 'thrown', 6, PLACES.present.x + 36, PLACES.present.z - 8),
  statueThere: (p: Play) => at(p, 'thrown', 6, PLACES.present.x + 36, PLACES.present.z - 8, { thrown: 'present' }),
  hensOutThere: (p: Play) => at(p, 'hens', 6, PLACES.present.x + 30, PLACES.present.z - 8, { thrown: 'hens' }),
  piano: (p: Play) => only(p, 'thrown', 6),
  statue: (p: Play) => only(p, 'thrown', 6, { thrown: 'present' }),
  soup: (p: Play) => only(p, 'soup', 7),
  *rimThere(p: Play): Scene {
    p.keeps = false;
    p.game = { ...gameOn(7), did: true };
    setUp(p);
    p.world.hour(16.5);
    p.world.standUp(PLACES.bench.x + 1.8, PLACES.bench.z + 1.9, -1.8);
    p.light();
    yield* roam(p, { goal: 'Look around' });
  },
  rim: (p: Play) => only(p, 'rim', 7),
  *wishes(p: Play): Scene {
    p.keeps = false;
    p.game = { ...gameOn(8), did: true, wishes: Object.keys(WISHES) };
    setUp(p);
    p.world.hour(17.8);
    p.world.standUp(-58, 12, 1.8);
    p.light();
    yield* roam(p, { goal: 'Look around' });
  },
};
