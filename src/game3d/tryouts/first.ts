// The town on a quiet afternoon, to try something out in it.
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import { PAD } from '../rules/land';
import { clean, placePeople, putTown } from '../story/title';

/** An ordinary afternoon: a small town, people, the ship. */
export function afternoon(p: Play, hour = 15) {
  p.title = false;
  clean(p);
  putTown(p);
  p.world.landShip(PAD.x + 4, PAD.z - 3);
  p.world.target.visible = false;
  placePeople(p);
  p.world.hour(hour);
  p.light();
}
export const tryouts = {
  *town(p: Play) {
    afternoon(p);
    yield* p.play(new Look(p, new Orbit(2.2, 0.5, 80, { x: 2, z: -4 }, 4), true));
  },
};
