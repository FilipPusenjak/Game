// Parts of the cave on their own: "#try=hall" and so on.
import { Caving, Down } from '../modes/caving';
import type { Scene } from '../flow';
import type { Play } from '../play';
import { climber } from '../rules/cave';
import { chimney, climbIn, lake, light, lung, noBreath, outside, putOut, table } from '../story/moments/lung';
import { make } from '../story/moments/lungMates';
import { carries, coldWay, fromTheSky, itBreathes, sailHome, throat } from '../story/moments/lungQuiet';
import { stay } from '../story/main';
import { setUp } from '../story/home';
import { clean } from '../story/title';
import { gameOn } from './chapter';

declare global { interface Window { down?: Down } }

/** The cave as it is when one has seen its light already, and the pilot at a place on the plan. */
function* inside(p: Play, u: number, v: number, turn: number, lit: boolean): Scene {
  clean(p);
  p.title = false;
  const d = new Down(p);
  for (const _ of d.view.build()) yield 0.001;
  d.enter();
  Object.assign(d.view.now, lit ? { wave: 140, lake: 1, rain: 1, ember: 1, climbs: 44, day: 0.8 } : { day: 1, lamp: 1 });
  window.down = d;
  p.light();
  yield* p.play(new Caving(p, d, { from: { ...d.at(u, v), turn }, pilot: climber(d.cave, d.b), lamp: !lit }));
}
/** A part of the fourth day, and everything that comes after it until one is outside. */
const PARTS = [climbIn, putOut, light, lake, table, chimney, outside];
const from = (part: number) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = gameOn(4);
  yield* p.dark(4);
  setUp(p);
  p.world.hour(15.6);
  const d = (window.down = new Down(p));
  yield* make(d);
  if (part) {
    p.world.standUp(0, 0);
    d.enter();
    Object.assign(d.view.now, part < 2 ? { lamp: 1 } : { wave: 145, lake: 1, rain: 1, ember: 0.9, climbs: 14 });
    Object.assign(p.world.me, part < 4 ? d.at(-26.6, -40.6) : d.at(15, -30), { y: d.cave.y + (part < 4 ? 9 : 1), turn: 1.5 });
  }
  p.light();
  for (const f of PARTS.slice(part)) yield* f(p, d);
  yield* stay(p);
};
/** The same for the thirteenth day. */
const quiet = (part: number) => function* (p: Play): Scene {
  p.keeps = false;
  p.game = gameOn(13);
  yield* p.dark(4);
  setUp(p);
  p.world.hour(15.6);
  if (part === 4) { p.light(); yield* fromTheSky(p); return yield* stay(p); }
  const d = (window.down = new Down(p, true));
  yield* make(d);
  const u = carries(p);
  if (part === 1) yield* coldWay(p, d);
  else {
    p.world.standUp(0, 0);
    d.enter();
    Object.assign(d.view.now, { cold: 1, lamp: 1, ripple: 0, day: 0.25 });
    Object.assign(p.world.me, d.at(0, -8), { y: d.cave.y + d.cave.top(0, -8), turn: 0 });
    p.light();
  }
  if (part < 3) yield* throat(p, d); else d.cave.stones.forEach(x => { x.gone = true; });
  yield* itBreathes(p, d, u);
  yield* sailHome(p, u);
  yield* stay(p);
};
export const tryouts = {
  quiet: function* (p: Play): Scene { p.keeps = false; p.game = gameOn(13); yield* p.dark(4); setUp(p); p.light(); yield* noBreath(p); yield* stay(p); },
  quiet1: quiet(1), quiet2: quiet(2), quiet3: quiet(3), quiet4: quiet(4),
  cave: (p: Play) => inside(p, -136, -40, 1.57, false),
  hall: (p: Play) => inside(p, -25, -40, 1.57, true),
  chimney: (p: Play) => inside(p, 0, -6, 0, true),
  lung: function* (p: Play): Scene { p.keeps = false; p.game = gameOn(4); yield* p.dark(4); setUp(p); yield* lung(p); yield* stay(p); },
  lung1: from(0), lung2: from(1), lung3: from(2), lung4: from(3), lung5: from(4), lung6: from(5), lung7: from(6),
};
