// After the last evening. Nothing is asked of anybody any more: a day goes by, the bell rings if one rings it,
// three newcomers sit at the table too, and in the morning it is another day.
import type { Scene } from '../../flow';
import { tune } from '../../music';
import type { Play } from '../../play';
import { PAD } from '../../rules/land';
import { Props } from '../../scene/props';
import { GATE } from '../../scene/sign';
import { makeSeat, SEAT } from '../../scene/sunSeat';
import { bed, houseOf, setUp } from '../home';
import { roam } from '../roam';
import { bellDeed, lightsOn, table } from '../supper';
import { lines, words } from '../words';
import { front, sight } from './along';
import { shipFive } from './ending';

/** Ship five, his chair, and everybody who has come with the last ship or was born here. */
function neighbours(p: Play) {
  const w = p.world;
  const set = new Props(w);
  shipFive(p, set);
  w.landShip(PAD.x + 1.5, PAD.z - 1);
  w.hatchOpens = true;
  w.hatch = 1;
  set.add(makeSeat(), SEAT.x, w.land.at(SEAT.x, SEAT.z), SEAT.z, SEAT.turn);
  const at = (id: string, x: number, z: number, turn: number, free = false) => { const s = w.person(id); s.hide(); s.put(x, z, turn); s.free = free; s.holds = null; s.sees = null; s.mood = 0.8; s.do(''); return s; };
  // He sweeps the ring, and she helps.
  const s = w.person('percival');
  at('vane', s.x + 2.1, s.z + 0.9, -2);
  // Somebody is missing a screw.
  const foot = { x: PAD.x + 14, z: PAD.z - 9 };
  at('young', foot.x, foot.z, 0).do('look');
  w.person('young').face(PAD.x, PAD.z);
  const house = houseOf(p.game!, 'canteen');
  const door = house ? front(w.town.door(house.n)) : { x: -46, z: 14, turn: -1.5 };
  const c = { x: door.x + Math.sin(door.turn) * 4, z: door.z + Math.cos(door.turn) * 4 };
  at('child', c.x, c.z, door.turn, true);
  if (w.person('salma').model.visible) at('salma', c.x + 1.6, c.z + 0.8, door.turn, true);
  w.person('biscuit').put(c.x - 2, c.z + 1.4, door.turn);
}
function* evening(p: Play, n: number): Scene {
  const said = words.afterwards as unknown as Record<'supper' | 'count', [string, string][][]>;
  yield* table(p);
  yield* p.say(lines(p, { all: said.supper[n % said.supper.length] }));
  yield 0.4;
  yield* p.say(lines(p, { all: said.count[n % said.count.length] }));
  yield 0.5;
  yield* lightsOn(p);
}

export function* livesHere(p: Play): Scene {
  const w = p.world;
  for (let n = 0; ; n++) {
    yield* p.dark();
    setUp(p);
    neighbours(p);
    // Outside the gate at first, because from there one sees all of it. Later one wakes up at home.
    const b = n ? bed(p) : { x: GATE.x - 7, z: GATE.z - 5, turn: -1.85 };
    // With one's back to the house the camera would hang over the roof. So one comes out and looks along the street.
    const out = { x: b.x + Math.sin(b.turn) * 2.6, z: b.z + Math.cos(b.turn) * 2.6 };
    if (n) w.standUp(out.x, out.z, sight(p, out, b.turn + 1.2, 8.6, 3.2).turn + Math.PI);
    else w.standUp(b.x, b.z, b.turn + Math.PI);
    w.hour(8.6);
    // The day goes by on its own, and waits in the evening.
    w.hour(17.6, 540);
    tune('home');
    p.light();
    yield* roam(p, { goal: '', deeds: () => bellDeed(p, 'blue') });
    yield* p.may(evening(p, n));
  }
}
