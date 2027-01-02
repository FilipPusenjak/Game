// From the first page to the last: which part follows which.
import type { Scene } from '../flow';
import { Driving } from '../modes/driving';
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import { firstDay, type Found } from './firstDay';
import { openTitle } from './title';

const ENDINGS: Record<Found, string> = {
  friend: 'Percival lives with you now. He has asked where the brooms are kept.',
  battery: 'Percival is still out there, in the dark. Somebody will have to go back.',
  warm: 'There is warm water under the canyon, and every eleven minutes it breathes.',
};

export function* begin(p: Play, from: 'landing' | 'build' | 'drive'): Scene {
  const got = yield* firstDay(p, from);
  const rows = [
    ...(got.land ? [{ name: 'Landing', stars: got.land }] : []),
    ...(got.town ? [{ name: 'The town', stars: got.town }] : []),
    { name: 'The storm', note: `${got.stones} of 7 crystals`, stars: got.drive },
  ];
  const next = yield* p.show({ title: 'The first day is over', rows, text: ENDINGS[got.choice ?? 'friend'], buttons: [{ id: 'look', label: 'Look around the town' }, { id: 'again', label: 'Play again', quiet: true }] });
  if (next === 'look') yield* wander(p);
  yield* p.cut(() => openTitle(p));
}

/** Walk the camera round, talk to everybody, drive about. */
export function* wander(p: Play): Scene {
  const w = p.world;
  w.hour(17.3);
  const orbit = new Orbit(2.2, 0.5, 80, { x: 2, z: -4 }, 4);
  for (;;) {
    yield* p.play(new Look(p, orbit, true));
    const rosa = w.person('rosa');
    rosa.hide();
    yield* p.play(new Driving(p, { free: true }));
    rosa.put(w.r.x + 3, w.r.z + 2);
    rosa.free = true;
    orbit.mid = { x: w.r.x, z: w.r.z };
  }
}
