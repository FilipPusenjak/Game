// The last five minutes.
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { everybody } from '../home';
import { lastLanding } from '../landings';
import { lightsOn } from '../supper';
import { lines, scene, today } from '../words';

export function* ending(p: Play): Scene {
  const w = p.world;
  yield* p.say(lines(p, today(p).morning));
  yield* p.dark();
  w.pilot.visible = false;
  const done = yield* lastLanding(p, everybody(p.game!).map((id, i) => ({ who: w.person(id), big: i % 5 === 2 })));
  yield* p.say(scene(p, 'hatch'));
  yield* p.say(scene(p, 'broom'));
  done.evening.remove();
  yield* lightsOn(p);
}
