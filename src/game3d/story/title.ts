// The first page: the town in the evening light, and where one can begin.
import { tune } from '../music';
import { Film } from '../modes/mode';
import { daylight } from '../scene/darkness';
import type { Play } from '../play';
import { check } from '../rules/game';
import { PAD } from '../rules/land';
import { GOOD_TOWN, middle } from '../rules/town';
import { keptGame } from '../save';
import { removeProps } from '../scene/props';
import { CREW, NO_STORM, V } from '../world';
import { setUp } from './home';
import { tidyUp } from './tidy';
import { takeAway } from './wishes/left';

/** Nobody and nothing is here any more. */
export function clean(p: Play) {
  const w = p.world;
  // First every moment puts its own things away, then whatever is left over goes too.
  for (const f of [...w.tidy]) f();
  p.tidy?.();
  p.tidy = null;
  tidyUp();
  takeAway();
  daylight();
  removeProps(w);
  w.sweep();
  w.breathes = true;
  w.town.clear();
  w.stands = [];
  w.front = NO_STORM;
  w.weather = 0;
  w.feels = { x: 0, z: 0 };
  for (const s of w.people.values()) s.reset();
  w.rover.visible = false;
  w.loads.clear();
  w.rope.hide();
  w.camp.hide();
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
  p.game = check(keptGame());
  const mine = p.game !== null && p.game.town.length > 0;
  // Whoever has a town already sees it again, in the evening and with all lamps lit.
  if (mine) {
    setUp(p);
    w.weather = 0;
  } else {
    clean(p);
    // Without the two that would stand right before the camera and behind the words.
    putTown(p, GOOD_TOWN.filter(s => s.id !== 'solarField' && s.id !== 'radioMast'));
    w.landShip(PAD.x, PAD.z);
    placePeople(p);
  }
  p.title = true;
  p.talk.clear();
  w.hour(mine ? 17.95 : 17.2);
  tune('title');
  p.light();
  const places = w.stands.map(s => middle(s));
  const x = places.reduce((a, q) => a + q.x, 0) / places.length;
  const z = places.reduce((a, q) => a + q.z, 0) / places.length;
  const wide = Math.max(...places.map(q => Math.hypot(q.x - x, q.z - z)));
  p.enter(new Film(p, shot => {
    // Towards the evening sun, with the ship under it.
    const a = 2.24 + Math.sin(w.time * 0.05) * 0.2;
    if (mine) {
      // The town stands on the right, because the words stand on the left.
      const left = wide * 0.55 + 8;
      shot.eye = V(x + Math.sin(a) * (wide + 34), 14 + wide * 0.34, z + Math.cos(a) * (wide + 34));
      shot.aim = V(x - Math.cos(a) * left, 4, z + Math.sin(a) * left);
      return;
    }
    shot.eye = V(Math.sin(a) * 62 - 10, 12.5, Math.cos(a) * 62);
    shot.aim = V(-14, 8, -2);
  }));
}
