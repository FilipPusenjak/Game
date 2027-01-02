// The first day: land, build, sleep, drive out, and race a storm home.
import story from '../data/story.json';
import marsData from '../data/mars.json';
import type { Line, Scene } from '../flow';
import { Building } from '../modes/building';
import { canyonPilot, Driving } from '../modes/driving';
import { Landing, type Landed } from '../modes/landing';
import { Film } from '../modes/mode';
import { Orbit } from '../modes/orbit';
import { ding as sound, layers, tune } from '../music';
import type { Play } from '../play';
import { DOOR, driveStars, newRover, stonePlaces, stormAt } from '../rules/drive';
import { newFlight } from '../rules/flight';
import { END, PAD } from '../rules/land';
import { GOODS, GOOD_TOWN, opinions, PEOPLE, sums, townStars, type Good } from '../rules/town';
import { makeBeacon, makeCrystals } from '../scene/canyonEnd';
import { keepStars } from '../save';
import { CREW, NO_STORM, V } from '../world';
import { clean, placePeople, putTown } from './title';
import { Look } from '../modes/look';

const lines = (x: unknown) => x as Line[];
export type Found = 'friend' | 'battery' | 'warm';
export interface FirstDay { land: number; town: number; drive: number; stones: number; choice: Found; how: 'ahead' | 'dusty' | 'rescued' }
/** Seconds in which the rover drives off by itself, while the camera looks back at the storm. */
const RUNUP = 2.4;
const outward = Math.atan2(92 - 58, 24 - 16);

const keep = (p: Play, part: 'land' | 'town' | 'drive', n: number) => { keepStars(part, n); p.best[part] = Math.max(p.best[part] ?? 0, n); };

export function* landing(p: Play): Scene<number> {
  const w = p.world;
  let what = lines(story.intro);
  for (;;) {
    w.f = newFlight();
    w.legs = w.hatch = 0;
    w.hatchOpens = false;
    w.shipTurn = Math.atan2(-PAD.x, -PAD.z);
    w.ship.visible = true;
    w.hour(9.2);
    tune('landing');
    p.enter(new Film(p, (shot, t) => {
      const a = 0.9 + t * 0.06;
      shot.eye = V(w.f.x + Math.sin(a) * 34, w.f.y + 15, w.f.z + Math.cos(a) * 34);
      shot.aim = V(w.f.x + 6, w.f.y + 6, w.f.z - 4);
      shot.model = 0.3;
      shot.speed = 2;
    }));
    p.cutTo();
    yield* p.say(what);
    const r = yield* p.play(new Landing(p, {
      legs: ['uma', 'Legs out. They are all there. I counted twice.'],
      side: ['rosa', 'The ring is over there. Lean towards it, and burn.'],
      fuel: ['biscuit', 'The tank is nearly empty. I mention it only because it is nearly empty.'],
    }));
    if (r.how !== 'broken') {
      yield* touchdown(p, r);
      keep(p, 'land', r.stars);
      return r.stars;
    }
    const at = { ...w.f };
    p.enter(new Film(p, shot => {
      const a = w.shipTurn + 0.55;
      shot.eye = V(at.x + Math.sin(a) * 60, at.y + 26, at.z + Math.cos(a) * 60);
      shot.aim = V(at.x, at.y + 7.6, at.z);
      shot.speed = 1.9;
      shot.model = 0.7;
    }));
    yield 1.5;
    yield* p.dark();
    p.light();
    what = lines(story.dream);
  }
}

function* touchdown(p: Play, r: Landed): Scene {
  const w = p.world;
  tune('town');
  layers(0);
  p.enter(new Film(p, shot => {
    const a = w.shipTurn + 0.55;
    shot.eye = V(w.f.x + Math.sin(a) * 37, w.f.y + 8, w.f.z + Math.cos(a) * 37);
    shot.aim = V(w.f.x, w.f.y + 7.6, w.f.z);
    shot.speed = 1.9;
    shot.model = 0.7;
  }));
  if (r.how === 'far') {
    yield* p.say(lines(story.far));
    yield* p.cut(() => { w.landShip(PAD.x, PAD.z); w.hatch = 0; w.hatchOpens = false; });
  } else {
    yield 0.9;
    yield* p.say(lines(story.landed[String(r.stars) as '1' | '2' | '3']));
  }
  w.hatchOpens = true;
  sound('join');
  yield 0.9;
  for (const [i, id] of [...CREW, 'biscuit'].entries()) {
    stepOut(p, id, i);
    yield 0.62;
  }
  yield 2.1;
}
/** Comes down the ramp and finds a place to stand. */
export function stepOut(p: Play, id: string, i: number) {
  const w = p.world;
  const s = w.person(id);
  const a = w.shipTurn;
  const f = w.f;
  s.put(f.x + Math.sin(a) * 3, f.z + Math.cos(a) * 3, a);
  const side = ((i % 3) - 1) * 4.5;
  const on = 15 + Math.floor(i / 3) * 4.5;
  s.free = false;
  const foot = () => s.go(f.x + Math.sin(a) * on + Math.cos(a) * side, f.z + Math.cos(a) * on - Math.sin(a) * side, () => { s.do(i % 3 === 1 ? 'cheer' : 'look', 4); s.free = true; });
  s.go(f.x + Math.sin(a) * 10.5, f.z + Math.cos(a) * 10.5, foot);
}

export function* firstTown(p: Play): Scene<number> {
  const w = p.world;
  w.hatchOpens = true;
  w.target.visible = false;
  w.stage.hour = Math.max(w.stage.hour, 9.2);
  w.hour(10, 4);
  let judged = '';
  const mode = new Building(p, {
    boxes: [...marsData.crates], people: PEOPLE, goal: 'Build a town for eight people', done: 'This is our town', strict: true, plan: GOOD_TOWN,
    judge: (town, left) => {
      w.hour(10 + town.length * 0.75, 5);
      // Every house brings one more instrument.
      layers(town.length * 0.11);
      if (left.length) { judged = ''; return; }
      const s = sums(town);
      const missing = GOODS.find(g => s.has[g] < s.needs[g]);
      const key = missing ?? 'ready';
      if (key === judged) return;
      judged = key;
      if (missing) p.talk.call([missing === 'food' ? 'ben' : 'uma', story.short[missing as Good]], 9);
      else p.talk.call(lines(story.ready)[0], 8);
    },
  });
  p.enter(mode);
  p.talk.say(lines(story.build));
  yield () => mode.answer !== null;
  const stars = townStars(w.stands);
  keep(p, 'town', stars);
  return stars;
}

/** Everybody goes out to see the blue sun go down, and then the telephone rings. */
export function* firstEvening(p: Play): Scene {
  const w = p.world;
  const orbit = new Orbit(1.98, 0.13, 84, { x: 0, z: -4 }, 4);
  p.enter(Look.from(p, orbit));
  sound('triumph');
  tune('night');
  layers(0.3);
  w.everybody('cheer', 2);
  w.hour(17.52, 5);
  const near = [...w.people.values()].filter(s => s.model.visible && s.id !== 'percival');
  near.forEach((s, i) => {
    s.free = false;
    const k = (i % 5) * 2.5 - 5;
    const row = Math.floor(i / 5) * 2.4;
    s.go(33 + k * 0.41 + row, 3 + k * 0.91 - row * 0.4, () => { s.turn = -0.92; s.do('look'); });
  });
  yield 4.2;
  yield* p.say(lines(story.evening));
  w.hour(20.6, 6);
  const { loud, green } = opinions(w.stands);
  yield 2.6;
  yield* p.say([story.night[loud ? 'loud' : 'calm'], story.night[green ? 'green' : 'bare'], ...story.call] as Line[]);
  yield* p.dark();
}

export function* canyon(p: Play): Scene<Pick<FirstDay, 'drive' | 'stones' | 'choice' | 'how'>> {
  const w = p.world;
  const percival = w.person('percival');
  percival.put(END.x + 3.5, END.z - 3.5, -2.2);
  percival.free = false;
  w.target.visible = false;
  w.hour(8.1);
  tune('drive');
  w.hatch = 1;
  placePeople(p);
  for (const id of ['rosa', 'biscuit']) w.person(id).hide();
  const wave = CREW.filter(id => id !== 'rosa');
  wave.forEach((id, i) => {
    const s = w.person(id);
    s.free = false;
    s.put(50 + (i % 4) * 2.1, 24 + Math.floor(i / 4) * 2.3 + (i % 2), 2.6);
    s.do('wave', 14);
  });
  p.later(15, () => wave.forEach(id => { w.person(id).free = true; }));
  w.r = newRover(DOOR.x + 3, DOOR.z, outward, w.land);
  w.rover.visible = true;
  w.tracks.lift();
  p.light();
  p.enter(new Film(p, shot => {
    shot.eye = w.ground(w.r.x + 3, w.r.z + 11, 4);
    shot.aim = V(w.r.x - 1, w.r.y + 1.6, w.r.z);
    shot.speed = 2.5;
    shot.model = 0.8;
  }));
  yield* p.say(lines(story.drive));

  // Out
  const stones = { here: 0, all: stonePlaces().length };
  const crystals = makeCrystals(w, stonePlaces(), n => {
    stones.here = n;
    sound('idea');
    if (n === 3) p.talk.once('three', ['noor', 'Three already! They hum when you hold them. I am writing that down.']);
    if (n === stones.all) p.talk.once('all', ['noor', 'That is all of them! I may have to sit down.']);
  });
  const light = makeBeacon(w, END.x - 2, END.z - 2, '#a45cff');
  const out = new Driving(p, {
    goal: 'Follow the violet light to the end of the canyon', to: { x: END.x, z: END.z, r: 17, name: 'the light' }, pilot: canyonPilot(1), stones,
    more: r => {
      crystals.near(r.x, r.z);
      if (r.power < 0.3) p.talk.once('power', ['biscuit', 'The battery is getting low. Do you drive at home like this, too?']);
      if (r.power <= 0) { w.r.power = 0.35; p.talk.call(['biscuit', 'Empty. I have lent you some of mine. I can feel my toes going.'], 4.5); }
    },
  });
  yield* p.play(out);
  light();

  // Somebody is there
  tune('quiet');
  sound('bigArrival', { loud: 0.5 });
  percival.do('wave', 4);
  const at = w.ground(END.x + 3.5, END.z - 3.5, 1.6);
  p.enter(new Film(p, (shot, t) => {
    const a = -2.3 + t * 0.025;
    shot.eye = w.ground(at.x + Math.sin(a) * 14, at.z + Math.cos(a) * 14, 3.6);
    shot.aim = at;
    shot.speed = 1.8;
    shot.model = 0.5;
  }, (_, dt) => rolls(p, dt)));
  yield 1.8;
  yield* p.say(lines(story.found));

  // The storm. Looks back over everybody's heads, to what is coming.
  w.front = stormAt(-5);
  w.feels = w.r;
  tune('danger');
  sound('warning');
  let asked = false;
  p.enter(new Film(p, shot => {
    const r = w.r;
    const l = Math.hypot(END.x + 6 - r.x, END.z - r.z) || 1;
    const [fx, fz] = [(END.x + 6 - r.x) / l, (END.z - r.z) / l];
    shot.eye = w.ground(r.x - fx * 15 - fz * 6, r.z - fz * 15 + fx * 6, 5.2);
    // First up to the storm, and then down again to those who have to decide.
    shot.aim = V(r.x + fx * 40, r.y + (asked ? 1 : 19), r.z + fz * 40);
    shot.wide = 64;
    shot.speed = 1.6;
    shot.model = 0.5;
  }, (_, dt) => {
    w.front = Math.max(stormAt(0), w.front - dt * 5);
    return rolls(p, dt);
  }));
  yield* p.say(lines(story.storm));
  asked = true;
  const choice = (yield* p.ask(story.choices.map(({ id, title, note }) => ({ id, title, note })))) as Found;
  yield* p.say([story.choices.find(c => c.id === choice)!.says as Line]);
  if (choice === 'friend') { percival.hide(); w.passengers.percival.visible = true; }

  // Home
  w.r = { ...w.r, power: choice === 'battery' ? 1 : w.r.power, turn: Math.atan2(338 - w.r.x, -124 - w.r.z), speed: 0, slide: 0 };
  const door = makeBeacon(w, DOOR.x, DOOR.z, '#ffb14a', 3.2, 90);
  const home: Driving = new Driving(p, {
    goal: 'Home, before the storm gets you', to: { ...DOOR, name: 'the town' }, pilot: canyonPilot(-1), stones, runUp: RUNUP,
    storm: { late: choice === 'warm' ? 3 : 0 }, quick: choice === 'friend' ? 0.9 : choice === 'battery' ? 1.1 : 1,
    more: (r, _, depth) => {
      crystals.near(r.x, r.z);
      if (w.storm.lightning) { w.flashes = Math.max(w.flashes, 0.1); sound('bigCrisis', { loud: 0.28 }); }
      if (r.x < DOOR.x && !home.answer) home.answer = 'there';
      if (depth > 0.3) p.talk.once('inside', ['rosa', 'It has got us! Keep to the middle and don\'t stop!']);
      else if (w.gap(r.x, r.z) < 60 && home.clock > 9) p.talk.once('close', ['biscuit', 'It is close. I can read it its rights from here.']);
    },
  });
  tune('storm');
  p.later(0.1, () => p.talk.call(['biscuit', story.go], 4));
  const came = yield* p.play(home);
  door();
  crystals.remove();
  tune('quiet');
  const how = came === 'rescued' ? 'rescued' : home.dusty < 1 ? 'ahead' : 'dusty';
  const stars = driveStars(stones.here, home.dusty, came === 'rescued');
  keep(p, 'drive', stars);
  yield* behindTheDoor(p, how, choice);
  return { drive: stars, stones: stones.here, choice, how };
}
/** The rover stands still while people talk. */
function rolls(p: Play, dt: number) {
  const w = p.world;
  w.r = { ...w.r, speed: w.r.speed * Math.max(0, 1 - dt * 4), slide: 0 };
  return { motor: 0.3, wind: 0.06 };
}

/** The storm goes over the town, and everybody sits inside. */
function* behindTheDoor(p: Play, how: FirstDay['how'], choice: Found): Scene {
  const w = p.world;
  const begin = () => {
    sound('relief');
    p.enter(Look.from(p, new Orbit(2.2, 0.27, 78, { x: 2, z: -4 }, 4), dt => { w.front -= dt * (w.front > 60 ? 42 : 34); }));
    w.r = { ...newRover(30, 12, -1.9, w.land), power: w.r.power };
    w.tracks.lift();
    // Nobody stands outside in a storm.
    for (const s of w.people.values()) if (s.id !== 'percival' || choice === 'friend') s.hide();
    w.front = Math.min(w.front, 260);
    w.feels = { x: 0, z: 0 };
    w.hour(13.4, 12);
  };
  if (how === 'rescued') yield* p.cut(begin);
  else begin();
  const began = w.time;
  yield* p.say(lines(story.home[how]));
  yield () => w.front < -330 && w.time - began > 7 && w.weather < 0.06;
  w.front = NO_STORM;
  // For a while the air is pale and blue and quiet. Then it slowly becomes evening.
  w.hour(13.4);
  p.later(11, () => w.hour(17.3, 18));
  tune('town');
  layers(0.5);
  placePeople(p);
  w.person('rosa').put(33, 16, -1);
  if (choice !== 'battery') {
    const s = w.person('percival');
    s.put(27, 17, -2);
    s.free = true;
    w.passengers.percival.visible = false;
  }
  w.everybody('cheer', 3);
  yield* p.say(lines(story.after[choice]));
}
/** The whole first day, or one part of it from the first page. */
/** "only": this one part and nothing after it, for whoever wants to play it again. */
export function* firstDay(p: Play, from: 'landing' | 'build' | 'drive', only = false): Scene<Partial<FirstDay>> {
  const w = p.world;
  yield* p.dark();
  p.title = false;
  clean(p);
  const got: Partial<FirstDay> = {};
  if (from === 'landing') {
    p.light();
    got.land = yield* landing(p);
    if (only) return got;
  } else {
    w.landShip(PAD.x + 4, PAD.z - 3);
    placePeople(p);
    if (from === 'drive') putTown(p);
    p.light();
  }
  if (from !== 'drive') {
    got.town = yield* firstTown(p);
    if (only) return got;
    yield* firstEvening(p);
  }
  Object.assign(got, yield* canyon(p));
  sound('triumph');
  return got;
}
