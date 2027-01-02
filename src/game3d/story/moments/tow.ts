// Two heavy things that come home on a rope: the golden nose of Percival's ship, and a lump of iron that fell from the sky.
import type { Scene } from '../../flow';
import type { Play } from '../../play';
import { DOOR } from '../../rules/drive';
import { END, PLACES } from '../../rules/land';
import { newLoad, type Load } from '../../rules/rope';
import { ding } from '../../music';
import { backHome } from '../home';
import { asks, roam } from '../roam';
import { goal, lines, radio, scene, today } from '../words';

/** Fetches a load. People call out over the radio what happens with the rope. */
function* fetch(p: Play, load: Load, o: { home: { x: number; z: number; r: number; name: string }; close: number; to: string; hook: string; tow: string }): Scene {
  const w = p.world;
  const from = { x: load.x, z: load.z };
  const near = (at: { x: number; z: number }, d: number) => Math.hypot(at.x - load.x, at.z - load.z) < d;
  w.loads.show(load);
  // First there.
  yield* roam(p, { goal: goal(p, o.to), to: { ...from, r: o.close, name: 'it' }, loads: [load] });
  radio(p, 'see');
  // Then home with it, however often the rope comes off.
  let out = false;
  yield* roam(p, {
    goal: goal(p, o.tow), loads: [load], home: o.home, drive: w.rover.visible && !w.pilot.visible,
    more: (at, _, drives) => {
      if (!drives || !near(at, 30)) return;
      if (!out && Math.hypot(load.x - from.x, load.z - from.z) > 26) { out = true; radio(p, 'out'); }
    },
  });
  ding('thump');
  radio(p, 'home');
  yield 1.6;
  yield* p.dark();
  w.loads.take(load);
}

/** Day one. The rope is learnt here, and the canyon is driven without a storm behind one's back. */
export function* goldenNose(p: Play): Scene {
  const w = p.world;
  yield* p.say(lines(p, today(p).go));
  const nose = newLoad('nose', END.x + 4, END.z - 6, w.land, -1);
  w.wreck.visible = false;
  if (p.game!.choices.percival === 'battery') {
    // He sits where he was left, and is not surprised.
    const percival = w.person('percival');
    percival.put(END.x + 1, END.z - 9, -2.2);
    percival.free = false;
    yield* roam(p, { goal: goal(p, 'go'), to: { x: END.x, z: END.z, r: 24, name: 'the nose' } });
    yield* roam(p, { goal: goal(p, 'go'), loads: [nose], deeds: () => [asks(p, 'percival', () => p.say(scene(p, 'back')))] });
    percival.hide();
    w.passengers.percival.visible = true;
  }
  yield* fetch(p, nose, { home: { ...DOOR, r: 15, name: 'the town' }, close: 24, to: 'go', hook: 'hook', tow: 'tow' });
  w.passengers.percival.visible = false;
  yield* backHome(p, 14);
}

/** Day two. It lies in a hole, and wants a run-up. */
export function* ironStar(p: Play): Scene {
  const w = p.world;
  yield* p.say(lines(p, today(p).go));
  const iron = newLoad('iron', PLACES.iron.x, PLACES.iron.z, w.land, 0.6);
  yield* fetch(p, iron, { home: { x: -34, z: -34, r: 40, name: 'the town' }, close: 30, to: 'go', hook: 'hook', tow: 'tow' });
  yield* backHome(p, 14);
}
