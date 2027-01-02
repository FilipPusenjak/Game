// Uma's bench, and building in a town that has grown. "#try=bench" and "#try=buildBig".
import { Building, showGame } from '../modes/building';
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import { arrive, endDay, give, LAST_DAY, mayTake, newGame, openBench, place, SHIPS, take, type Game } from '../rules/game';
import { PAD } from '../rules/land';
import { GOOD_TOWN } from '../rules/town';
import { bestBox, bestSpot, nextBox } from '../rules/uma';
import { clean, placePeople } from '../story/title';

/** What the story brings on a day, besides the two boxes. */
export function morning(g: Game): Game {
  if (g.day === 1) return give(g, 'canteen');
  if (g.day === 2) return give(g, 'bellTower', 'kiln');
  if (g.day === 3) return give(g, 'iceGround', 'iceGround');
  if (g.day === 4) return give(g, 'warmGround', 'warmGround', 'warmGround');
  if (g.day === SHIPS[1]) return arrive(g, 2);
  if (g.day === SHIPS[2]) return give(arrive(g, 3), 'shipHouse');
  return g;
}
export function placeAll(g: Game): Game {
  for (let i = 0; i < 40; i++) {
    const box = nextBox(g);
    const s = box && bestSpot(g, box);
    if (!box || !s) break;
    g = place(g, box.n, s);
  }
  return g;
}
/** A town on the morning of a day, as Uma would have built it. She takes two boxes a day, or fewer. */
export function townOn(day: number, seed = 5, most = 2): Game {
  let g = newGame(seed, GOOD_TOWN);
  while (g.day < Math.min(day, LAST_DAY)) {
    g = morning(endDay(g));
    if (g.day === day) break;
    g = openBench(placeAll(g));
    for (let k = 0; k < most && mayTake(g); k++) g = placeAll(take(g, bestBox(g) ?? 0));
  }
  return g;
}
function ready(p: Play, g: Game, hour: number) {
  p.title = false;
  clean(p);
  p.world.landShip(PAD.x + 4, PAD.z - 3);
  p.world.target.visible = false;
  showGame(p, g);
  placePeople(p);
  p.world.hour(hour);
  p.light();
}
function* build(p: Play, g: Game, bench: boolean) {
  const mode = new Building(p, { game: g, bench, goal: 'Where should it stand?', done: 'Good for today' });
  yield* p.play(mode);
  p.world.stage.hour = 16;
  yield* p.play(new Look(p, new Orbit(2.2, 0.5, 90, { x: 2, z: 0 }, 4), true));
}
export const tryouts = {
  *bench(p: Play) {
    const g = townOn(6, 5, 1);
    ready(p, g, 16.1);
    yield* build(p, g, true);
  },
  *buildBig(p: Play) {
    const g = townOn(11, 8);
    ready(p, g, 15);
    yield* build(p, g, true);
  },
  /** Ship two has landed, and three homes wait. */
  *homes(p: Play) {
    const g = townOn(5, 3);
    ready(p, g, 15.4);
    yield* build(p, g, false);
  },
};
