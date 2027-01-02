// The day on which the window home is open, and nobody flies.
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { give } from '../../rules/game';
import { placeAll } from '../bench';
import { backHome } from '../home';
import { lightsOn, table } from '../supper';
import { goal, lines, scene, today, words } from '../words';

export function* shipThree(p: Play): Scene { yield* p.say(lines(p, today(p).go)); }
export function* windowHome(p: Play): Scene {
  yield* table(p);
  yield* p.say(scene(p, 'window'));
  yield* p.say(scene(p, 'seat'));
  yield* p.ask([{ id: 'home', title: words.labels.where, note: '' }]);
  yield* p.say(scene(p, 'there'));
  const name = yield* p.type(words.names.town, 16);
  p.game = { ...p.game!, name };
  yield* p.say(scene(p, 'named'));
}
export function* yourHouse(p: Play): Scene {
  yield* backHome(p, 8.6);
  yield* p.say(scene(p, 'house'));
  p.game = give(p.game!, 'shipHouse');
  yield* placeAll(p, goal(p, 'house'));
  p.world.ship.visible = false;
  yield* p.say(scene(p, 'chair'));
  yield* lightsOn(p);
}
