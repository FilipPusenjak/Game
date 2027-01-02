// The three later landings, each on its own.
import { Look } from '../modes/look';
import { Orbit } from '../modes/orbit';
import type { Play } from '../play';
import { PAD } from '../rules/land';
import { Somebody } from '../scene/people';
import type { Guest } from '../scene/ring';
import { lastLanding, shipTwo, simulator } from '../story/landings';
import { afternoon } from './first';

/** Stand-ins, until the real crowd comes: eight people with a name, and others who look like them. */
function everybody(p: Play, n: number): Guest[] {
  const w = p.world;
  const ids = ['rosa', 'uma', 'ben', 'ada', 'tom', 'noor', 'jun', 'olga'];
  const list: Guest[] = [];
  for (let i = 0; i < n; i++) {
    const id = ids[(i * 3) % 8];
    let who = w.people.get(i < 8 ? id : `${id}${i}`);
    if (!who) {
      who = new Somebody(id);
      w.people.set(`${id}${i}`, who);
      w.scene.add(who.model);
    }
    list.push({ who, big: i % 5 === 2 });
  }
  return list;
}

export const tryouts = {
  *ship2(p: Play) {
    afternoon(p, 23.2);
    yield* shipTwo(p);
    yield* p.play(new Look(p, new Orbit(2.2, 0.4, 60, { x: PAD.x, z: PAD.z }, 6), true));
  },
  *simulator(p: Play) {
    afternoon(p, 15);
    yield* simulator(p);
    yield* p.play(new Look(p, new Orbit(2.2, 0.4, 60, { x: 0, z: 0 }, 6), true));
  },
  *lastLanding(p: Play) {
    afternoon(p, 17.72);
    yield* lastLanding(p, everybody(p, 28));
    yield* p.play(new Look(p, new Orbit(1.2, 0.2, 60, { x: PAD.x, z: PAD.z }, 6), true));
  },
};
