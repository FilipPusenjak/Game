// New Year on Mars. Before the feast Jun tells the pilot something that Tom does not know yet. Everybody eats and dances,
// and in the end somebody sits on the other half of a bench.
import { note, TUNE } from '../../band';
import type { Scene } from '../../flow';
import { Dancing } from '../../modes/dance';
import { Film, type Shot } from '../../modes/mode';
import { ding, tune } from '../../music';
import type { Play } from '../../play';
import { choose } from '../../rules/game';
import { PLACES } from '../../rules/land';
import { clamp, mix, smooth } from '../../rules/noise';
import { middle } from '../../rules/town';
import type { State } from '../../scene/clay';
import { FeastLights, FLOOR, POLES, rimBench } from '../../scene/feast';
import type { Somebody } from '../../scene/people';
import { seatsAt } from '../../scene/tables';
import type { Card } from '../../view';
import { V } from '../../world';
import { bed, CAMP, houseOf, parkRover, placeEverybody } from '../home';
import { asks, roam } from '../roam';
import { besides, openPlace, type Laid } from '../seating';
import { bell, gather, hear, Look, Windows } from '../supper';
import { call, goal, lines, scene, today } from '../words';

const BAND = ['ilse', 'bo', 'femi', 'kai'];
/** the bench looks over the town */
const RIM = { ...PLACES.bench, turn: Math.atan2(-PLACES.bench.x - 6, -PLACES.bench.z + 4) };
const WIDE = 47;
const does = (p: Play, key: string) => (today(p).does as Record<string, string>)[key];

/** What only the feast brings along. Whoever leaves in the middle of it finds nothing of it afterwards. */
export class Feast {
  lights: FeastLights | null = null;
  private bench: { mesh: { removeFromParent(): unknown; geometry: { dispose(): void } }; lamps: State; lamp: { x: number; y: number; z: number } } | null = null;
  private earth: { x: number; y: number; z: number } | null = null;
  private stop: (() => void)[] = [];
  constructor(private p: Play) {}
  hang() {
    const { p } = this;
    const w = p.world;
    // Between the town and the ship there is always room, and one sees both from there.
    const floor = { ...openPlace(p, { x: -61, z: 4.5 }, 6.6), r: 6.4 };
    const walls = w.walls();
    const tops = p.game!.town.filter(s => s.id !== 'solarField').map(s => {
      const m = middle(s);
      const o = walls.find(o => Math.hypot(o.x - m.x, o.z - m.z) < 0.5);
      const at = o?.bulk ?? o?.top;
      return { ...m, y: w.land.at(m.x, m.z) + clamp(at ? at(m.x, m.z) : 4, 2.5, 9) + 0.35 };
    });
    const ship = { x: CAMP.ship.x, y: w.land.at(CAMP.ship.x, CAMP.ship.z) + 13.5, z: CAMP.ship.z };
    this.lights = new FeastLights(w, floor, tops, w.ship.visible ? ship : null, Math.atan2(ship.x - floor.x, ship.z - floor.z), p.game!.seed);
    this.stop.push(w.also(dt => this.lights?.move(dt)));
    this.bench = rimBench(w, RIM);
    this.lights.far = this.bench.lamp;
  }
  /** Tonight the tables stand on the dance floor, under the lamps. */
  laid(): Laid {
    const { land } = this.p.world;
    const { floor, band } = this.lights!;
    const ground = land.at(floor.x, floor.z) + FLOOR;
    const tables = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => ({ x: floor.x + i * 2.7, z: floor.z + j * 1.75, along: true }));
    const sets = tables.map(t => seatsAt(t, () => 0).map(s => ({ ...s, floor: ground - land.at(s.x, s.z) })));
    // Whoever finds no seat stands round the floor with a bowl. That happens when one plays the feast again years later.
    const stand = Array.from({ length: 16 }, (_, i) => { const a = band + 0.7 + i * 0.34; return { x: floor.x + Math.sin(a) * (floor.r + 1), z: floor.z + Math.cos(a) * (floor.r + 1), turn: a + Math.PI, high: 0, floor: 0 }; });
    // The hall stands over them until the dance begins. Its door is on the side from which one looks.
    const hall = { x: floor.x, z: floor.z, turn: Math.cos(band) < 0 ? 0 : Math.PI, from: -4.9, to: 4.9, wide: 6.5 };
    return {
      hall, at: floor, tables, seats: [...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(k => sets.map(s => s[k])), ...stand], ground: () => ground,
      view: { a: band + Math.PI + 0.2, up: 0.2, r: 14, wide: 44, aim: { x: floor.x, y: ground + 1.5, z: floor.z } },
    };
  }
  /** Where the blue star stands tonight. */
  star(a: number, up: number) {
    const { earthDir } = this.p.world.stage;
    this.earth ??= { x: earthDir.x, y: earthDir.y, z: earthDir.z };
    earthDir.set(Math.sin(a), Math.tan(up), Math.cos(a)).normalize();
  }
  clear() {
    const w = this.p.world;
    this.stop.splice(0).forEach(f => f());
    this.lights?.remove();
    this.lights = null;
    this.bench?.mesh.removeFromParent();
    this.bench?.mesh.geometry.dispose();
    this.bench = null;
    if (this.earth) w.stage.earthDir.set(this.earth.x, this.earth.y, this.earth.z);
    this.earth = null;
    w.stage.earthUp = 1;
    w.camp.glowAt = null;
  }
}

/** Two people stand and talk. One sees both, and a little of the night behind them. */
function two(p: Play, who: Somebody, from: number, r = 4.7): Film {
  const w = p.world;
  const at = { x: (who.x + w.me.x) / 2, z: (who.z + w.me.z) / 2 };
  const e = besides(p, at, from, r);
  const y = w.land.at(at.x, at.z) + w.town.floor(at.x, at.z);
  // The face is in the middle, and the back of the pilot at the edge.
  const aim = V(mix(at.x, who.x, 0.45), y + 1.15, mix(at.z, who.z, 0.45));
  return new Look(p, (shot, t, side) => {
    const a = Math.atan2(e.x - at.x, e.z - at.z) + side * 0.5 + 0.12 * smooth(0, 14, t);
    const far = r * (1 - 0.07 * smooth(0, 12, t));
    shot.eye = V(at.x + Math.sin(a) * far, e.y, at.z + Math.cos(a) * far);
    shot.aim = aim.clone();
    shot.wide = 40;
    shot.speed = 3;
    shot.model = 0.75;
    shot.shadows = 26;
  });
}
/** The pilot stands in front of somebody. */
function meet(p: Play, who: Somebody) {
  const w = p.world;
  const a = Math.atan2(w.me.x - who.x, w.me.z - who.z);
  const [x, z] = [who.x + Math.sin(a) * 2.1, who.z + Math.cos(a) * 2.1];
  who.face(x, z);
  who.free = false;
  who.holds = null;
  who.sees = { x, z, y: w.land.at(x, z) + 1.5 };
  w.standUp(x, z, a + Math.PI);
  w.pilot.lamp = 0;
  w.pilot.jumpCut();
  // Over the shoulder of the pilot, so that one sees the other face.
  return a + 1.02;
}
/** The players on their boards, each with what they play. */
function seatBand(p: Play, lights: FeastLights, plays: boolean) {
  const w = p.world;
  BAND.forEach((id, i) => {
    const s = w.person(id);
    const q = lights.place(i);
    s.put(q.x, q.z, q.turn);
    s.floor = { at: (x, z) => w.land.at(x, z) + q.y };
    s.free = false;
    s.holds = null;
    s.sees = null;
    s.hurry = false;
    s.helmet = true;
    s.do(plays || i === 1 ? 'play' : '');
  });
}

/** The lamps hang, from house to house. */
export function hang(p: Play): Feast {
  const all = new Feast(p);
  p.tidy = () => all.clear();
  all.hang();
  return all;
}
export function* feast(p: Play): Scene {
  const w = p.world;
  yield* p.dark();
  const all = hang(p);
  const lights = all.lights!;
  w.hour(17.35);
  w.hour(18.1, 90);
  parkRover(p);
  placeEverybody(p);
  seatBand(p, lights, false);
  // A few still hang up the last lamps, and the children watch the players.
  const poles: [string, string][] = [['olga', 'work'], ['sami', 'cheer'], ['ben', 'cheer']];
  poles.forEach(([id, pose], i) => {
    const s = w.person(id);
    const a = lights.band + POLES[i];
    s.put(lights.floor.x + Math.sin(a) * (lights.floor.r + 0.2), lights.floor.z + Math.cos(a) * (lights.floor.r + 0.2), a);
    s.free = false;
    s.do(pose);
  });
  const mast = houseOf(p.game!, 'radioMast');
  const jun = w.person('jun');
  const d = mast ? w.town.door(mast.n) : { x: -36, z: 24, turn: 2 };
  jun.put(d.x + Math.sin(d.turn) * 1.2, d.z + Math.cos(d.turn) * 1.2, d.turn);
  jun.free = false;
  jun.do('wave');
  w.standUp(-50, 13, 1.75);
  p.light();
  const [waves] = lines(p, today(p).go);
  if (waves) p.talk.call(waves, 6.5);

  // Jun, behind the mast.
  yield* roam(p, { goal: goal(p, 'jun'), alone: true, deeds: () => [asks(p, 'jun', function* () {
    p.enter(two(p, jun, meet(p, jun)));
    yield* p.say(scene(p, 'news'));
  })] });
  const how = yield* p.ask(today(p).choices ?? []);
  p.game = choose(p.game!, 'tom', how);

  const tom = w.person('tom');
  if (how === 'now') yield* roam(p, { goal: goal(p, 'tom'), alone: true, deeds: () => [asks(p, 'tom', function* () {
    const side = meet(p, tom);
    p.enter(two(p, tom, side, 4.1));
    w.pilot.do('sad', 2);
    yield 1.5;
    tom.sees = null;
    tom.do('sad');
    yield 1.6;
    yield* p.say(scene(p, 'now'));
    tom.do('');
  }, { says: does(p, 'tell') })] });

  yield* bell(p, goal(p, 'feast'), true);
  const here = yield* gather(p, all.laid());
  yield* dancing(p, all, here, how === 'later');

  if (how === 'later') {
    // Everybody has gone home. Tom has all the bowls to himself.
    yield* roam(p, { goal: goal(p, 'tell'), alone: true, deeds: () => [asks(p, 'tom', function* () {
      const side = meet(p, tom);
      p.enter(two(p, tom, side, 4.1));
      w.pilot.do('sad', 2);
      yield 1.4;
      tom.do('sad');
      yield 1.8;
      yield* p.say(scene(p, 'told'));
    }, { says: does(p, 'tell') })] });
  }
  yield* rim(p, all, how);
}

/** From the tables to the floor, and up. */
export function* dancing(p: Play, all: Feast, here: Somebody[], sings: boolean): Scene {
  const w = p.world;
  const lights = all.lights!;
  const { floor } = lights;
  const tom = w.person('tom');
  yield* hear(p, scene(p, sings ? 'playLater' : 'playNow'));
  yield* p.dark(2.4);
  w.hour(20.6);
  w.camp.clear();
  // Its lamps would draw a long white stripe over the sand.
  w.rover.visible = false;
  seatBand(p, lights, true);
  const on = (a: number, r: number) => ({ x: floor.x + Math.sin(lights.band + a) * r, z: floor.z + Math.cos(lights.band + a) * r });
  // Tom sings beside the players, or he stands at the edge with his ladle and listens.
  const q = on(sings ? 0.62 : 0.86, floor.r + 1.5);
  tom.put(q.x, q.z, 0);
  tom.face(floor.x, floor.z);
  tom.free = false;
  tom.sees = null;
  tom.holds = null;
  // At the tables there was air. Out here there is none, not even for the cook.
  tom.helmet = true;
  tom.do(sings ? 'tell' : '');
  const singing = sings ? w.also(() => { tom.talks = 0.3; }) : null;
  const guests = here.map(s => s.id).filter(id => id !== 'tom' && !BAND.includes(id)).slice(0, 15);
  for (const s of here) if (!guests.includes(s.id) && !BAND.includes(s.id) && s.id !== 'tom') s.hide();
  for (const id of guests) w.person(id).helmet = true;
  w.camp.glowAt = { x: floor.x, y: w.land.at(floor.x, floor.z) + 5.5, z: floor.z, power: 17 };
  tune(null);
  const mode = new Dancing(p, lights, guests, { seed: p.game!.seed, says: key => {
    const line = key === 'count' ? lines(p, today(p).count)[0] : call(p, key);
    if (line) p.talk.call(line, key === 'count' ? 4.6 : 3);
  } });
  p.light();
  yield* p.play(mode);
  singing?.();

  // Out of breath. They all stand round the pilot and laugh.
  const guest = w.person('ada');
  for (const id of guests) w.person(id).do(id === 'ada' ? '' : 'laugh');
  w.standUp(floor.x, floor.z, lights.band + Math.PI - 0.5);
  w.me.y += FLOOR;
  w.pilot.jumpCut();
  w.pilot.do('kneel', 6);
  const beside = on(0.72, 2.3);
  guest.put(beside.x, beside.z);
  p.enter(new Look(p, (shot, t, side) => {
    const e = on(Math.PI - 0.15 + side + t * 0.03, 4.4 + t * 0.12);
    shot.eye = w.ground(e.x, e.z, 1.5 + t * 0.06);
    shot.aim = w.ground(floor.x, floor.z, 1.1);
    shot.wide = 46;
    shot.speed = 2.5;
    shot.model = 0.9;
  }));
  p.cutTo();
  yield 1.2;
  guest.face(w.me.x, w.me.z);
  yield* hear(p, scene(p, 'danced'));
  yield 0.8;
  yield* p.dark();
  w.camp.glowAt = null;
  for (const s of here) { s.floor = null; s.hide(); }
  lights.bright = 0.45;
  w.hour(22.4);
  if (sings) {
    // The tables are back, with all the bowls on them, and he is at his cooker.
    const { tables, ground, hall } = all.laid();
    w.camp.tables(tables, ground, [], hall);
    const at = { x: CAMP.pot.x + 1.4, z: CAMP.pot.z - 1.5 };
    tom.put(at.x, at.z, 0.9);
    tom.holds = 'bowl';
    tom.free = false;
    tom.do('');
    w.camp.glowAt = { x: CAMP.pot.x, y: w.land.at(at.x, at.z) + 1.2, z: CAMP.pot.z, power: 3.5 };
    // Beside the hall, not before its wall, or one would look through the whole of it.
    const e = { x: at.x + 8.5, z: at.z + 1.5 };
    w.standUp(e.x, e.z, Math.atan2(at.x - e.x, at.z - e.z));
    p.light();
  }
}

/** Somebody has to sit down here, and then there is nothing to do but to look. */
class Bench extends Look {
  pointed = false;
  private since = 0;
  constructor(p: Play, see: (shot: Shot, t: number, side: number) => void, private says: string) {
    super(p, see, (_, dt) => { this.since += dt; });
  }
  get open() { return !this.pointed && this.since > 2.4; }
  card(): Card { return { kind: 'walk', rover: false, pilot: null, keys: null }; }
  hint() { return this.open ? this.says : null; }
  press(code: string) { if (this.open && (code === 'KeyE' || code === 'Space' || code === 'Enter')) this.pointed = true; }
  click() { this.press('KeyE'); }
}

/** Up to the rim, by night. The town lies below, and the blue star hangs over it. */
export function* rim(p: Play, all: Feast, how: string): Scene {
  const w = p.world;
  const g = p.game!;
  const tom = w.person('tom');
  yield* p.dark();
  for (const s of w.people.values()) if (s.id !== 'percival') s.hide();
  w.camp.glowAt = null;
  w.camp.clear();
  w.hour(23.1);
  for (const s of g.town) w.town.light(s.n, s.id === 'home' ? 0 : null);
  bed(p).light(0);
  const [sin, cos] = [Math.sin(RIM.turn), Math.cos(RIM.turn)];
  /** a place beside the bench: so far in front of it, and so far to its right */
  const at = (ahead: number, right: number) => ({ x: RIM.x + sin * ahead - cos * right, z: RIM.z + cos * ahead + sin * right });
  const ground = w.land.at(RIM.x, RIM.z);
  const his = at(0.05, 0.62);
  tom.sit(his.x, his.z, RIM.turn, 0.66, ground - w.land.at(his.x, his.z));
  tom.free = false;
  tom.holds = null;
  tom.helmet = true;
  tom.sees = { ...at(40, 0), y: ground - 6 };
  all.star(RIM.turn + 0.03, 0.265);
  w.stage.earthUp = 2.4;
  parkRover(p, { x: 60, z: 20 }, 0.6);
  p.light();
  const [gone] = scene(p, 'gone');
  if (gone) p.talk.call(gone, 7.5);
  yield* roam(p, { goal: goal(p, 'rim'), drive: true, alone: true, to: { x: RIM.x, z: RIM.z, r: 15, name: 'the bench' } });
  if (!w.pilot.visible) { const f = at(-8, -1.5); w.standUp(f.x, f.z, RIM.turn); }
  yield* roam(p, { goal: goal(p, 'sit'), alone: true, deeds: () => [{ id: 'sit', ...at(0.4, -0.7), r: 3.4, high: 3.4, lamp: 'orange', says: 'Sit down', last: true, go: function* () { /* the bench is the scene */ } }] });

  // Two small figures on a bench.
  yield* p.dark(2.2);
  const mine = at(0.05, -0.68);
  w.standUp(mine.x, mine.z, RIM.turn);
  w.me.y = ground + 0.32;
  w.pilot.lamp = 0;
  w.pilot.do('sit');
  w.pilot.jumpCut();
  w.rover.visible = false;
  w.camp.glowAt = { ...at(0.9, -2.2), y: ground + 0.2, power: 4 };
  tune(null);
  const see = (shot: Shot, t: number, side: number) => {
    const a = RIM.turn + Math.PI + 0.1 + side * 0.5 - t * 0.0035;
    const r = 8.9 + t * 0.02;
    shot.eye = V(RIM.x + Math.sin(a) * r, ground + 3.9, RIM.z + Math.cos(a) * r);
    // The star above, the two in the middle, and room for words below.
    shot.aim = V(RIM.x + sin * 30, ground + 0.3, RIM.z + cos * 30);
    shot.wide = WIDE;
    shot.speed = 2;
    shot.model = 0.35;
    shot.light = V(RIM.x, ground, RIM.z);
    shot.shadows = 22;
  };
  const view = new Bench(p, see, does(p, 'point'));
  // Down there somebody still plays, slowly.
  let beat = 0;
  for (const [n, long] of TUNE.slice(0, 14)) { p.later(1.5 + beat * 0.78, () => note('bow', n - 12, { loud: 0.022, long: long * 0.78, pan: -0.15 })); beat += long; }
  const sitting = w.also(() => { if (w.pilot.visible && !view.pointed) w.pilot.do('sit', 0.5); });
  p.enter(view);
  p.cutTo();
  p.light();
  yield () => view.pointed || view.t > 9;
  view.pointed = true;
  w.pilot.do('show', 3.4);
  note('box', 79, { loud: 0.05, long: 3 });
  yield 1.5;
  const star = V(0, 0, 0).copy(w.stage.earthDir).multiplyScalar(300);
  tom.sees = { x: RIM.x + star.x, y: ground + star.y, z: RIM.z + star.z };
  yield 1.2;
  const [first, last] = scene(p, 'bench');
  yield* p.say([first]);
  w.pilot.do('sit');
  yield 1.7;
  yield* p.say(scene(p, how === 'now' ? 'benchNow' : 'benchLater'));
  yield 1.9;
  yield* p.say([last]);
  sitting();

  // He does not get up, and neither does the pilot. Down there one window after the other lights up.
  yield* p.may(windows(p, see));
  // The bench is empty, and its lamp burns on. From here one sees the year go by.
  yield* p.dark(1.2);
  tom.hide();
  w.pilot.visible = false;
  w.camp.glowAt = null;
  p.enter(new Look(p, (shot, t, side) => { see(shot, t + 40, side); shot.eye.y += 0.5; }));
  p.cutTo();
  p.light();
  yield* p.may((function* () {
    yield 0.7;
    bed(p).light(1);
    for (const [n, loud] of [[55, 0.09], [67, 0.09], [79, 0.05]]) note('box', n, { loud, long: 2.6 });
    ding('lampOn');
    yield 1.4;
    yield* hear(p, lines(p, today(p).night));
    yield 0.4;
  })());
}
function* windows(p: Play, see: (shot: Shot, t: number, side: number) => void): Scene {
  const homes = p.game!.town.filter(s => s.id === 'home');
  yield 0.9;
  const from = p.mode.t;
  const lights = p.enter(new Windows(p, homes, 0.34, (shot, t, side) => {
    see(shot, from + t, side);
    const k = smooth(0, 7, t);
    shot.eye.x -= Math.sin(RIM.turn) * k * 3.2;
    shot.eye.z -= Math.cos(RIM.turn) * k * 3.2;
    shot.eye.y += k * 0.5;
    shot.wide = mix(WIDE, 38, k);
  }, -12));
  yield () => lights.all;
  yield 1.2;
}
