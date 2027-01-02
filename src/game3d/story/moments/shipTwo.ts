// Ship two comes by night, and has to be landed from a small screen. Twelve people get out.
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { choose, keepBest } from '../../rules/game';
import { PAD } from '../../rules/land';
import { shipTwo } from '../landings';
import { everybody, familyOf } from '../home';
import { lines, scene, today } from '../words';

export function* shipTwoComes(p: Play): Scene {
  const w = p.world;
  yield* p.dark();
  w.pilot.visible = false;
  for (const id of everybody(p.game!)) { const s = w.person(id); s.free = false; }
  const done = yield* shipTwo(p, { during: today(p).during as never });
  p.game = keepBest(choose(p.game!, 'thrown', done.what), 'ship2', done.stars);
  // The ramp, and who comes down it.
  w.hatchOpens = true;
  yield 1.2;
  const new12 = ['haddads', 'quartet', 'lindqvists'].flatMap(familyOf);
  const a = w.shipTurn;
  new12.forEach((id, i) => p.later(0.4 + i * 0.5, () => {
    const s = w.person(id);
    s.put(w.f.x + Math.sin(a) * 4, w.f.z + Math.cos(a) * 4, a);
    s.free = false;
    const b = a + (i - 5.5) * 0.12;
    s.go(w.f.x + Math.sin(b) * (14 + (i % 3) * 2), w.f.z + Math.cos(b) * (14 + (i % 3) * 2));
  }));
  yield 2.5;
  yield* p.say(scene(p, 'ramp'));
  yield* p.say(scene(p, 'sami'));
  yield* p.say(lines(p, today(p).scenes.keptPresent && done.what !== 'present' ? today(p).scenes.keptPresent : []));
  done.tidy();
  w.target.position.set(PAD.x, w.land.at(PAD.x, PAD.z), PAD.z);
}
