// The rope and the rover, to try them out: "rope" (the iron in the open land), "ropeCanyon" (the golden nose),
// "ropeAll" (one of everything, side by side) and "dunes" (driving for its own sake).
import { Driving } from '../modes/driving';
import { newRover } from '../rules/drive';
import { END } from '../rules/land';
import { LOADS, newLoad } from '../rules/rope';
import type { Play } from '../play';
import { makeBeacon } from '../scene/canyonEnd';
import { afternoon } from './first';

/** Puts the rover somewhere, with its nose towards a place. */
function start(p: Play, x: number, z: number, to: { x: number; z: number }) {
  const w = p.world;
  w.person('rosa').hide();
  w.r = newRover(x, z, Math.atan2(to.x - x, to.z - z), w.land);
  w.tracks.lift();
  p.cutTo();
}
export const tryouts = {
  *rope(p: Play) {
    afternoon(p);
    const w = p.world;
    const iron = newLoad('iron', -238, -212, w.land, 0.6);
    start(p, -228, -196, iron);
    const stop = makeBeacon(w, -40, -46, '#ffb14a', 3.2, 90);
    yield* p.play(new Driving(p, { goal: 'Tow the iron star home', free: true, loads: [iron], home: { x: 0, z: 0, r: 62, name: 'the town' } }));
    stop();
    yield* p.play(new Driving(p, { free: true, loads: [iron] }));
  },
  *ropeCanyon(p: Play) {
    afternoon(p);
    const w = p.world;
    w.wreck.visible = false;
    const nose = newLoad('nose', END.x + 2, END.z - 6, w.land, -1);
    start(p, END.x - 14, END.z + 2, nose);
    const stop = makeBeacon(w, 50, 15, '#ffb14a', 3.2, 90);
    yield* p.play(new Driving(p, { goal: 'Tow the golden nose home', free: true, loads: [nose], home: { x: 50, z: 15, r: 13, name: 'the town' } }));
    stop();
    yield* p.play(new Driving(p, { free: true, loads: [nose] }));
  },
  *ropeAll(p: Play) {
    afternoon(p);
    const w = p.world;
    const all = Object.keys(LOADS).map((id, i) => newLoad(id, -60 + i * 7, 62 - Math.abs(i - 2.5) * 1.2, w.land, 0.15));
    start(p, -44, 78, { x: -43, z: 90 });
    yield* p.play(new Driving(p, { free: true, loads: all }));
  },
  *dunes(p: Play) {
    afternoon(p);
    start(p, -60, 305, { x: -60, z: 0 });
    yield* p.play(new Driving(p, { free: true }));
  },
};
