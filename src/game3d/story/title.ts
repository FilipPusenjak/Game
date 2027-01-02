// The first page: the town in the evening light, and where one can begin.
import { setMood } from '../../ui/sound/player';
import { Film } from '../modes/mode';
import type { Play } from '../play';
import { PAD } from '../rules/land';
import { GOOD_TOWN } from '../rules/town';
import { CREW, NO_STORM, V } from '../world';

/** Nobody and nothing is here any more. */
export function clean(p: Play) {
  const w = p.world;
  w.town.clear();
  w.stands = [];
  w.front = NO_STORM;
  w.weather = 0;
  w.feels = { x: 0, z: 0 };
  for (const s of w.people.values()) s.reset();
  w.rover.visible = false;
  w.loads.clear();
  w.rope.hide();
  w.ship.visible = true;
  w.target.visible = true;
  w.passengers.percival.visible = false;
  w.passengers.biscuit.visible = true;
  w.pilot.visible = false;
  w.floor = w.openLand;
}
/** Everybody stands about in the middle of the town. */
export function placePeople(p: Play) {
  [...CREW, 'biscuit'].forEach((id, i) => {
    const a = i * 0.72;
    const s = p.world.person(id);
    s.put(8 + Math.cos(a) * 9, 10 + Math.sin(a) * 7, a);
    s.free = true;
  });
}
export function putTown(p: Play, town = GOOD_TOWN) {
  for (const s of town) {
    p.world.stands.push(s);
    p.world.town.add(s, null);
  }
}

export function openTitle(p: Play) {
  const w = p.world;
  p.title = true;
  clean(p);
  putTown(p);
  w.landShip(PAD.x, PAD.z);
  placePeople(p);
  w.hour(17.2);
  setMood('mars');
  p.light();
  p.enter(new Film(p, shot => {
    // Towards the evening sun, with the ship under it.
    const a = 2.24 + Math.sin(w.time * 0.05) * 0.2;
    shot.eye = V(Math.sin(a) * 62 - 10, 12.5, Math.cos(a) * 62);
    shot.aim = V(-14, 8, -2);
  }));
}
