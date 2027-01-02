// The seventeen days of Mars. Each is a small script: somebody holds up the orange lamp, one big thing is done by hand,
// two boxes are chosen, and the supper bell ends the day.
import type { Scene } from '../flow';
import { layers, tune } from '../music';
import type { Play } from '../play';
import { arrive, give, monthOf } from '../rules/game';
import { PLACES } from '../rules/land';
import { boxes, build, placeAll } from './bench';
import { backHome, bed, done, setUp } from './home';
import { asks, roam } from './roam';
import { bell, months, supper } from './supper';
import { goal, lines, scene, today, words } from './words';
import { digging } from './moments/sun';
import { devil } from './moments/devil';
import { doNotCome } from './moments/doNotCome';
import { ending } from './moments/ending';
import { feast } from './moments/feast';
import { littleNight } from './moments/shadow';
import { longDark } from './moments/dark';
import { lung, noBreath } from './moments/lung';
import { nightOfStones } from './moments/stones';
import { race, toTheMirror } from './moments/race';
import { shipTwoComes } from './moments/shipTwo';
import { goldenNose, ironStar } from './moments/tow';
import { shipThree, windowHome, yourHouse } from './moments/whereTo';

/** A new day: the town in the morning light, and the pilot at the foot of their ladder. */
function* wake(p: Play, hour = 8.4): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark(4);
  setUp(p);
  w.hour(hour);
  tune('town');
  // The more houses there are, the more people play.
  layers(g.town.length / 36);
  const b = bed(p);
  w.standUp(b.x, b.z, b.turn + Math.PI);
  p.light();
  const act = words.acts.find(a => a.from === g.day);
  if (act) p.aside(p.words(act.name, `Month ${monthOf(g)}`, 3.4));
}
/** Whoever has the orange lamp today tells what it is about. */
function* task(p: Play, who: string, goalKey: string, go: () => Scene<unknown>): Scene {
  yield* roam(p, { goal: goal(p, goalKey), deeds: () => [asks(p, who, go)] });
}
const says = (p: Play, key: string) => () => p.say(scene(p, key));
const go = (p: Play) => () => p.say(lines(p, today(p).go));

/** What belongs to a day, without its evening. Every one of them may also be played again later. */
export const BIG: Record<number, (p: Play) => Scene> = {
  *1(p) {
    yield* p.say(lines(p, today(p).morning));
    // Legs: a few moments with nothing to do but to jump.
    const from = { ...p.world.me };
    let far = 0;
    yield* roam(p, { goal: goal(p, 'legs'), alone: true, more: me => { far += Math.min(0.5, Math.hypot(me.x - from.x, me.z - from.z)); from.x = me.x; from.z = me.z; if (far > 45) p.nudge('there'); } });
    yield* p.say(scene(p, 'legs'));
    yield* p.say(scene(p, 'bench'));
    yield* boxes(p);
    yield* p.say(scene(p, 'orange'));
    yield* task(p, 'tom', 'tom', says(p, 'tom'));
    yield* goldenNose(p);
    yield* p.say(scene(p, 'canteen'));
    p.game = give(p.game!, 'canteen');
    yield* placeAll(p, goal(p, 'canteen'));
  },
  *2(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'olga', 'olga', says(p, 'olga'));
    yield* ironStar(p);
    p.game = give(p.game!, 'bellTower', 'kiln');
    yield* placeAll(p, goal(p, 'place'));
  },
  *3(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'noor', 'noor', go(p));
    yield* littleNight(p);
  },
  *4(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'noor', 'go', go(p));
    yield* roam(p, { goal: goal(p, 'go'), to: { x: PLACES.camp.x, z: PLACES.camp.z, r: 17, name: 'the crack' } });
    yield* lung(p);
    yield* backHome(p, 16);
    yield* p.say(scene(p, 'warm'));
    p.game = give(p.game!, 'warmGround', 'warmGround', 'warmGround');
    yield* placeAll(p, goal(p, 'warm'));
  },
  *5(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'jun', 'jun', go(p));
    yield* shipTwoComes(p);
    p.game = arrive(p.game!, 2);
    yield* backHome(p, 8.6);
    yield* p.say(scene(p, 'homes'));
    yield* placeAll(p, goal(p, 'homes'));
  },
  *6(p) {
    yield* nightOfStones(p);
    yield* backHome(p, 8.6);
  },
  *7(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'percival', 'percival', go(p));
    yield* devil(p);
  },
  *8(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'olga', 'olga', go(p));
    yield* toTheMirror(p);
    yield* race(p);
    yield* backHome(p, 17.5);
    // Both have waited for the pilot.
    for (const [id, x, z] of [['ada', -54.7, 13.3], ['olga', -55.5, 9.5]] as const) { const s = p.world.person(id); s.put(x, z, 1.8 + Math.PI); s.free = false; }
  },
  *9(p) { yield* p.say(lines(p, today(p).morning)); },
  *10(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* shipThree(p);
    p.game = arrive(p.game!, 3);
    yield* backHome(p, 15);
    yield* p.say(scene(p, 'homes'));
    yield* placeAll(p, goal(p, 'homes'));
  },
  *11(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* task(p, 'rosa', 'rosa', go(p));
  },
  *12(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* doNotCome(p);
  },
  *13(p) {
    yield* p.say(lines(p, today(p).morning));
    yield* noBreath(p);
    yield* backHome(p, 16.6);
  },
  *14(p) { yield* longDark(p); },
  *15(p) { yield* digging(p); },
  *16(p) { yield* ending(p); },
};
/** At what hour each day begins. The night of the stones and the long dark bring their own light. */
const HOUR: Record<number, number> = { 3: 9.6, 5: 16.2, 6: 22.6, 12: 15.4, 14: 11, 15: 9 };
/** Days that end in their own way. */
const OWN_EVENING = [9, 10, 14, 16];

function* day(p: Play): Scene {
  const n = p.game!.day;
  yield* wake(p, p.game!.did ? 15 : HOUR[n]);
  if (!p.game!.did) {
    yield* BIG[n](p);
    done(p);
    yield* p.say(lines(p, today(p).after));
  }
  if (n === 16) return;
  if (n !== 1) yield* boxes(p);
  if (n === 9) return yield* feast(p);
  if (n !== 14) yield* bell(p);
  if (n === 10) {
    yield* windowHome(p);
    yield* yourHouse(p);
  } else if (!OWN_EVENING.includes(n)) yield* supper(p);
}

/** Plays on from the day on which the game stands, until the last curtain. */
export function* chapter(p: Play): Scene {
  for (;;) {
    yield* day(p);
    if (p.game!.day === 16) return;
    yield* months(p);
  }
}
export { build };
