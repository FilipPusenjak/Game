// The evening, always the same: the bell, the table, the count, the ladder, and one window after the other.
// Then the sky turns, and months have passed. What stays the same is the ritual. What the sky does, who waves and who sits where is never the same.
import { bellNote, note, TUNE } from '../band';
import type { Line, Scene } from '../flow';
import { Film, type Shot } from '../modes/mode';
import { ding, layers, tune } from '../music';
import type { Play } from '../play';
import { endDay, enough, golden, monthOf, type Game } from '../rules/game';
import { clamp, luck, mix, smooth } from '../rules/noise';
import { middle, yards, type Stands } from '../rules/town';
import { AHEAD } from '../scene/camp';
import { NightSky, type Night } from '../scene/nights';
import type { Somebody } from '../scene/people';
import { hallDoor } from '../scene/hall';
import type { Seat } from '../scene/tables';
import { V } from '../world';
import { atTable, bed, CAMP, houseOf, keep } from './home';
import { asks, roam, type Deed } from './roam';
import { openPlace, supperPlaces, type Laid, type Supper, type View } from './seating';
import { lines, SPEAKERS, today, words } from './words';
import { auntWrites } from './wishes/aunt';

/** The orange lamp is at the bell, and whoever rings it ends the day. */
export function* bell(p: Play, goal = today(p).goals.bell, alone = false): Scene {
  yield* roam(p, { goal: goal ?? words.labels.bell, deeds: () => bellDeed(p), alone });
}
/** After the chapter its lamp is blue: one may ring it, and need not. */
export function bellDeed(p: Play, lamp: 'orange' | 'blue' = 'orange'): Deed[] {
  const tower = houseOf(p.game!, 'bellTower');
  if (tower) return [{ id: 'bell', ...p.world.town.door(tower.n), r: 4.4, high: 9, lamp, says: words.labels.bell, last: true, go: () => rung(p) }];
  return [asks(p, 'tom', function* () { /* he has the ladle in his hand already */ }, { says: words.labels.table, id: 'bell', lamp })];
}
/** Strikes the iron star. Everybody in the town looks up. */
export function* rung(p: Play): Scene {
  ding('bell');
  bellNote();
  if (houseOf(p.game!, 'bellTower')) p.world.town.ring();
  p.world.everybody('cheer', 1.2);
  yield 1.1;
}

/** Something that is new in the town, told once in the whole game, by somebody at the table. */
function news(p: Play): Line[] {
  const g = p.game!;
  const homes = g.town.filter(s => s.id === 'home').length;
  const gold = golden(g).length;
  const is: [string, boolean][] = [
    ['short', enough(g).some(e => e.good !== 'beds')],
    ['aunt', g.wishes.includes('aunt')], ['ice', g.wishes.includes('ice')], ['soup', g.wishes.includes('soup')], ['rim', g.wishes.includes('rim')],
    [`${g.choices.thrown}Home`, g.wishes.includes('thrown')], ['hensHome', g.wishes.includes('hens')],
    ['golden', gold > 0], ['red', g.town.some(s => s.red && s.id === 'home')], ['yard', yards(g.town).length > 0],
    ['goldenHalf', gold * 2 >= homes && homes > 3], ['goldenAll', gold === homes && homes > 3],
    [g.choices.thrown ?? '', g.day > 5 && g.day < 8], [g.choices.percival ?? '', g.day > 1],
  ];
  const found = is.find(([k, yes]) => yes && words.evenings[k] && !g.choices[`told ${k}`]);
  if (!found) return [];
  p.game = { ...g, choices: { ...g.choices, [`told ${found[0]}`]: 'yes' } };
  return lines(p, words.evenings[found[0]]);
}

// ---------- small helpers ----------

/** A camera that one may push a little to the side with the mouse. */
export class Look extends Film {
  side = 0;
  constructor(p: Play, see: (shot: Shot, t: number, side: number) => void, step?: (t: number, dt: number) => void) { super(p, (shot, t) => see(shot, t, this.side), step); }
  drag(dx: number) { this.side = clamp(this.side - dx * 0.004, -0.55, 0.55); }
}
/** People talk, and nobody has to press anything. Whoever reads faster presses, and goes on. */
export function* hear(p: Play, all: Line[]): Scene {
  if (!all.length) return;
  p.talk.say(all);
  p.look();
  while (p.talk.queue.length) {
    const now = p.talk.queue[0];
    const from = p.world.time;
    const long = 1.4 + now[1].length * 0.046;
    yield () => p.talk.queue[0] !== now || p.world.time - from > long;
    if (p.talk.queue[0] === now) { p.talk.queue.shift(); if (p.talk.queue.length) p.talk.say([...p.talk.queue]); }
  }
}
const sitDown = (s: Somebody, q: Seat) => {
  s.sit(q.x, q.z, q.turn, q.high || 0.5, q.floor);
  if (!q.high) { s.put(q.x, q.z, q.turn); s.holds = 'flask'; s.do(''); } else s.do('eat');
  s.hurry = false;
};
// ---------- supper ----------

/** Supper: everybody comes, somebody says something, and Uma counts. More words can be added, and other cases named. */
export function* table(p: Play, ...more: string[]): Scene {
  const laid = supperPlaces(p, atTable(p.game!).length, stays(p.game!));
  const all = yield* gather(p, laid, more);
  yield* count(p, all, laid, lines(p, today(p).count, ...more));
}
/** From the day on which the pilot has a house, there is a plate for them as well. */
const stays = (g: Game) => g.day > 10 || (g.day === 10 && g.did);
const from = ({ aim }: View, a: number, up: number, r: number) => V(aim.x + Math.sin(a) * Math.cos(up) * r, aim.y + Math.sin(up) * r, aim.z + Math.cos(a) * Math.cos(up) * r);
/** Everybody comes and sits down, and somebody says something. */
export function* gather(p: Play, laid: Laid | Supper, more: string[] = []): Scene<Somebody[]> {
  const w = p.world;
  const g = p.game!;
  p.leave = null;
  tune('night');
  layers(0.35 + Math.min(0.65, g.town.length / 36));
  const { tables, seats, view, ground, hall } = laid;
  const stage = 'from' in laid ? laid : null;
  const roll = luck(g.seed * 5 + g.day * 11);
  const all = atTable(g).map(id => w.person(id));
  w.camp.tables(tables, ground, stage?.away, hall);
  // Inside the Golden Nose the lamp hangs over the table, and lights all faces.
  if (stage?.inside && !hall) w.camp.glowAt = { ...stage.from(0.7, 0), y: ground(laid.at.x, laid.at.z) + 2.2, power: 15 };
  const air = (i: number) => !!hall || i < (stage?.inside ?? 0);
  w.rover.visible = false;
  w.pilot.visible = false;
  // The sun of Mars goes down blue, and the lamps are warm.
  w.hour(clamp(w.stage.hour, 17.75, 18.3));
  w.hour(18.75, 15);

  // First one sees them come, past the camera and towards the light, with lamps in their hands.
  const canteen = stage?.inside ? houseOf(g, 'canteen') : null;
  const open = canteen && w.town.door(canteen.n);
  all.forEach((s, i) => {
    const q = seats[i % seats.length];
    const child = !!s.look.child;
    s.free = false;
    s.sees = null;
    s.holds = s.id === 'tom' ? 'bowl' : i % 7 === 3 ? 'box' : i % 7 === 5 && !child ? 'bowl' : 'lamp';
    s.hurry = child || roll() < 0.35;
    s.helmet = true;
    if (hall) {
      // Some are always there before the others. The rest come in a long line with their lamps, and in at the door.
      if (i % 2 === 0 && q.high) { s.holds = null; s.helmet = false; sitDown(s, q); return; }
      const door = hallDoor(hall, 1.7);
      const a = door.turn + 0.85 - roll() * 0.7;
      const far = 2 + i * 0.42 + roll() * 2;
      s.put(door.x + Math.sin(a) * far, door.z + Math.cos(a) * far);
      s.face(door.x, door.z);
      s.walkBy([door], () => s.hide());
      return;
    }
    if (!stage) {
      // Nobody has to walk for longer than the picture lasts.
      const home = houseDoor(p, s.id);
      const [dx, dz] = [home.x - q.x, home.z - q.z];
      const d = Math.hypot(dx, dz) || 1;
      const far = Math.min(d, s.hurry ? 15 + roll() * 7 : 8 + roll() * 6);
      s.put(q.x + (dx / d) * far, q.z + (dz / d) * far, Math.atan2(-dx, -dz));
      s.go(q.x, q.z, () => sitDown(s, q));
      return;
    }
    // Some are always there before the others, or they would jam in front of the camera.
    if (i < 8 && i % 2 === 0) { s.holds = null; s.helmet = !air(i); sitDown(s, q); return; }
    // Whoever still has to pass the camera keeps away from it.
    const ahead = stage.long + (s.hurry ? 7 : 1) + roll() * 5 + (i % 3) * 1.5;
    const at = stage.from(ahead, (stage.lies(q)[1] < 0 ? -1 : 1) * (ahead > stage.long + 4 ? 5 + roll() * 3 : 3 + roll() * 4));
    s.put(at.x, at.z, 0);
    const to = open && i < 8 ? open : q;
    s.face(to.x, to.z);
    s.go(to.x, to.z, () => { if (to === q) sitDown(s, q); else s.hide(); }, w.seen);
  });
  const y = ground(laid.at.x, laid.at.z);
  p.enter(new Look(p, (shot, time, side) => {
    const k = smooth(0, 4.5, time);
    if (stage) {
      const e = stage.from(stage.long + 9 - k * 1.6, 0.5 + side * 9);
      shot.eye = w.ground(e.x, e.z, 1.5 + k * 0.5);
      shot.aim = V(laid.at.x, y + 2.9 - k * 0.3, laid.at.z);
      shot.wide = 44 - k * 4;
    } else {
      shot.eye = from({ ...view, aim: { ...laid.at, y } }, view.a + 0.25 - k * 0.15 + side, 0.3, 25 - k * 4);
      shot.aim = V(laid.at.x, y + 2.2, laid.at.z);
      shot.wide = 42;
    }
    shot.speed = 2.6;
    shot.model = 0.9;
    shot.shadows = 60;
  }, (_, dt) => {
    // Nobody walks into the lens, and the way to the light stays open in the middle.
    const eye = w.stage.camera.position;
    const [dx, dz] = [laid.at.x - eye.x, laid.at.z - eye.z];
    const d = Math.hypot(dx, dz) || 1;
    for (const s of all) {
      if (!s.walking || hall) continue;
      const ahead = ((s.x - eye.x) * dx + (s.z - eye.z) * dz) / d;
      const right = ((s.z - eye.z) * dx - (s.x - eye.x) * dz) / d;
      const wants = 1.7 + Math.max(0, ahead) * 0.26 - Math.abs(right);
      if (ahead < -2 || ahead > 9 || wants <= 0) continue;
      const k = (Math.min(wants, ahead < 3 ? 9 : dt * 6) / d) * (right < 0 ? -1 : 1);
      s.x -= dz * k;
      s.z += dx * k;
    }
  }));
  p.cutTo();
  yield 3.4;

  // Then they sit. One or two are always late.
  const late = new Set(all.filter((s, i) => {
    if (!s.walking || i < (stage?.inside ?? 0)) return false;
    // Through the hall they come in at the door, and only to a place that is not far from it.
    return hall && stage ? stage.long - stage.lies(seats[i % seats.length])[0] < 5.5 : s.hurry || i % 5 === 1;
  }).slice(-3));
  const come = [...late];
  all.forEach((s, i) => {
    const q = seats[i % seats.length];
    s.holds = null;
    s.helmet = !air(i);
    if (late.has(s) && hall && stage) {
      // In at the door, and round the end of the table.
      const [ahead, right] = stage.lies(q);
      const lane = Math.sign(right) * (Math.abs(right) < 3.1 ? 0.9 : hall.wide - 0.95);
      const k = come.indexOf(s);
      const from = hallDoor(hall, -0.7 - k * 1.1);
      s.put(from.x, from.z, from.turn + Math.PI);
      s.hurry = true;
      s.walkBy([stage.from(stage.long + 0.3, lane), stage.from(ahead, lane), q], () => sitDown(s, q));
    } else if (late.has(s)) {
      const d = Math.hypot(s.x - q.x, s.z - q.z) || 1;
      const far = Math.min(d, 5.5);
      s.put(q.x + ((s.x - q.x) / d) * far, q.z + ((s.z - q.z) / d) * far);
      s.holds = 'lamp';
      s.hurry = true;
      s.go(q.x, q.z, () => { s.holds = null; sitDown(s, q); }, w.seen);
    } else sitDown(s, q);
  });
  if (stage && stays(g)) {
    const q = stage.mine;
    w.standUp(q.x, q.z, q.turn);
    w.me.y += q.floor + Math.max(0, q.high - 0.45);
    w.pilot.do('sit');
  }
  p.enter(new Look(p, (shot, time, side) => {
    shot.eye = from(view, view.a + 0.1 - time * 0.012 + side, view.up, view.r * (1.05 - 0.09 * smooth(0, 14, time)));
    shot.aim = V(view.aim.x, view.aim.y, view.aim.z);
    shot.wide = view.wide;
    shot.speed = 2;
    shot.model = 0.9;
    shot.shadows = 50;
  }));
  p.cutTo();
  yield 0.7;
  yield* hear(p, [...lines(p, today(p).supper, ...more), ...(stage ? news(p) : []), ...auntWrites(p)]);
  yield 0.25;
  return all;
}

/** Uma counts. Whoever is counted looks up, one after the other. In the end all of them look towards the ship. */
function* count(p: Play, all: Somebody[], { hall, uma: at, counts, ground }: Supper, told: Line[]): Scene {
  const w = p.world;
  const uma = w.person('uma');
  const pen = { x: counts.aim.x, z: counts.aim.z };
  uma.put(at.x, at.z);
  uma.face(pen.x, pen.z);
  uma.helmet = !hall;
  uma.do('');
  p.enter(new Look(p, (shot, time, side) => {
    shot.eye = from(counts, counts.a + side * 0.5, counts.up, counts.r - 0.5 * smooth(0, 5, time));
    shot.aim = V(counts.aim.x, counts.aim.y, counts.aim.z);
    shot.wide = counts.wide;
    shot.speed = 2;
    shot.model = 0.9;
    shot.shadows = 50;
  }));
  p.cutTo();
  const near = (s: Somebody) => Math.hypot(s.x - at.x, s.z - at.z);
  const order = all.filter(s => s !== uma && !s.walking).sort((a, b) => near(b) - near(a));
  for (const s of order) { s.do('sit'); s.sees = { x: s.x + Math.sin(s.turn), z: s.z + Math.cos(s.turn), y: ground(s.x, s.z) + 0.7 }; }
  const step = Math.min(0.24, 2.4 / order.length);
  let done = false;
  p.aside((function* () {
    yield 0.25;
    for (let i = 0; i < order.length; i++) {
      const s = order[i];
      uma.face(mix(pen.x, s.x, 0.6), mix(pen.z, s.z, 0.6));
      s.sees = { x: uma.x, z: uma.z, y: uma.model.position.y + 2.1 };
      s.mood = 1;
      s.talks = 0.35;
      note('pluck', 62 + [0, 2, 4, 7, 9][i % 5] + 12 * Math.floor((i * 2) / Math.max(1, order.length)), { loud: 0.035, pan: clamp((w.onScreen(s.model.position)?.x ?? 0) / window.innerWidth * 1.4 - 0.7, -1, 1) });
      yield step;
    }
    done = true;
  })());
  // When she comes to the pilot, all heads turn to the ship.
  const b = bed(p);
  let turned = false;
  const turn = () => {
    if (turned) return;
    turned = true;
    for (const s of all) s.sees = { x: b.x, z: b.z, y: w.land.at(b.x, b.z) + 11 };
    uma.face(b.x, b.z);
  };
  const said = () => { const l = p.talk.line; const k = l ? l[1].indexOf('And the pilot') : -1; return k >= 0 && p.talk.shown > k + 4; };
  p.aside((function* () { yield () => said() && done; turn(); })());
  yield* hear(p, told);
  yield () => done;
  turn();
  yield 0.9;
}
const houseDoor = (p: Play, id: string) => {
  const g = p.game!;
  const home = SPEAKERS[id]?.home ?? 'rosa';
  const n = g.homes[home] ?? g.town.find(s => s.id === 'home')?.n;
  return n === undefined ? { ...CAMP.pot, turn: 0 } : p.world.town.door(n);
};

// ---------- to bed ----------

/** Who stays at the cooker for a moment longer and lifts a hand. Another one every evening. */
const WAVES = ['tom', 'uma', 'rosa', 'noor', 'ada', 'pip', 'sami', 'olga', 'nadia', 'tom', 'uma', 'lotte', 'ben', 'jun', 'ada', 'pip', 'rosa'];

/** The pilot climbs the ladder alone, a small figure on a big dark ship. */
function* ladder(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  const { camp, pilot } = w;
  for (const s of w.people.values()) if (s.id !== 'percival' && s.id !== 'biscuit') s.hide();
  // Somebody has come along as far as the foot of the ship, with a lamp.
  const a = Math.atan2(-AHEAD.x, -AHEAD.z) - 0.5;
  const by = (turn: number, r: number) => ({ x: CAMP.ship.x + Math.sin(a + turn) * r, z: CAMP.ship.z + Math.cos(a + turn) * r });
  const friend = w.person(WAVES[g.day]);
  const here = by(0.19, 16.4);
  friend.put(here.x, here.z, a + Math.PI);
  friend.helmet = true;
  friend.holds = 'bigLamp';
  friend.do('');
  const robot = w.person('percival');
  if (robot.model.visible) { robot.put(-82.5, 44.5, -2.6); robot.do('sweep'); robot.holds = 'broom'; }
  const foot = camp.rung(0.08);
  w.standUp(foot.x, foot.z, foot.turn);
  pilot.lamp = 1;
  // The round door stands open, and its light falls down the ladder.
  camp.light(1);
  camp.glowAt = { ...camp.balcony, power: 11 };
  let up = 0.08;
  let home = false;
  p.enter(new Look(p, (shot, time, side) => {
    const k = smooth(0, 6, time);
    const e = by(side * 0.6, 23.5 - k * 1.5);
    shot.eye = w.ground(e.x, e.z, 1.5 + k * 0.3);
    shot.aim = w.ground(CAMP.ship.x, CAMP.ship.z, 7.6 + k * 1.4);
    shot.wide = 44 - k * 3;
    shot.speed = 2.4;
    shot.model = 0.6;
    shot.light = w.ground(-78, 27);
    shot.shadows = 45;
  }, (time, dt) => {
    if (home) return;
    // Hand over hand: it goes up in small pulls and not like a lift.
    if (up < 1) up = Math.min(1, up + dt * (0.3 + 0.14 * Math.sin(time * 9)));
    const q = up < 1 ? camp.rung(up) : camp.balcony;
    Object.assign(w.me, { x: q.x, y: q.y, z: q.z, turn: q.turn, vx: 0, vy: 0, vz: 0, ground: true, soft: 0, hit: 0 });
    if (up < 1) pilot.do('ladder', 0.3);
  }));
  pilot.jumpCut();
  p.cutTo();
  for (let i = 0; i < 6; i++) p.later(0.2 + i * 0.52, () => ding('step'));
  yield () => up >= 1;
  yield 0.2;
  pilot.do('wave', 1.3);
  friend.do('wave', 1.6);
  yield 1.15;
  home = true;
  pilot.visible = false;
  pilot.lamp = 0;
  camp.light(0);
  camp.glowAt = null;
  ding('hatch');
  yield 0.45;
}
/** Later the pilot has a door in the middle of the town, like everybody else. */
function* door(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  const last = bed(p);
  for (const s of w.people.values()) if (s.id !== 'percival') s.hide();
  const [s, c] = [Math.sin(last.turn), Math.cos(last.turn)];
  const at = (ahead: number, right: number) => ({ x: last.x + s * ahead - c * right, z: last.z + c * ahead + s * right });
  const from = at(-6.5, 1.6);
  w.standUp(from.x, from.z, last.turn);
  w.pilot.lamp = 1;
  const friend = w.person(WAVES[g.day]);
  const q = at(-4, -5.2);
  friend.put(q.x, q.z, last.turn + 0.9);
  friend.holds = 'lamp';
  w.camp.glowAt = { ...at(-1.6, 0), y: w.land.at(last.x, last.z) + 2.4, power: 10 };
  let walk = 0;
  p.enter(new Look(p, (shot, time, side) => {
    const a = last.turn + Math.PI - 0.34 + side * 0.6 + time * 0.02;
    const r = 13.5 - smooth(0, 5, time) * 1.5;
    shot.eye = w.ground(last.x + Math.sin(a) * r, last.z + Math.cos(a) * r, 3.1);
    shot.aim = w.ground(last.x + s * 2, last.z + c * 2, 4.6);
    shot.wide = 50;
    shot.speed = 2.4;
    shot.model = 0.9;
    shot.shadows = 45;
  }, (_, dt) => {
    walk = Math.min(1, walk + dt / 2.3);
    const k = smooth(0, 1, walk);
    const speed = walk < 1 ? 2.6 : 0;
    Object.assign(w.me, { x: mix(from.x, last.x, k), z: mix(from.z, last.z, k), vx: s * speed, vz: c * speed, turn: last.turn });
    w.me.y = w.land.at(w.me.x, w.me.z) + w.town.floor(w.me.x, w.me.z);
  }));
  p.cutTo();
  yield 1.1;
  friend.do('wave', 1.4);
  yield 1.2;
  w.camp.glowAt = null;
  w.pilot.visible = false;
  w.pilot.lamp = 0;
  ding('hatch');
  yield 0.6;
}

/** The windows light up by themselves, one note each. But whoever moves the mouse over the town, or presses, is the one who lights them. */
export class Windows extends Look {
  private left: Stands[];
  private next: Stands[] = [];
  private lit = 0;
  private since = 0;
  constructor(p: Play, homes: Stands[], private wait: number, see: (shot: Shot, t: number, side: number) => void, /** how many half tones deeper */ private deep = 0) { super(p, see); this.left = [...homes]; }
  get all() { return !this.left.length && !this.next.length; }
  private take(s: Stands | undefined) { if (s) { this.left = this.left.filter(o => o !== s); this.next.push(s); } }
  move(dt: number) {
    const { mouse } = this.hands;
    if (this.t > 0.5) {
      if (mouse.inside) for (const s of this.left) {
        const m = middle(s);
        const q = this.w.onScreen(this.w.ground(m.x, m.z, 2.5));
        if (q && Math.hypot(q.x - mouse.x, q.y - mouse.y) < window.innerHeight * 0.06) this.take(s);
      }
      this.since += dt;
      if (!this.next.length && this.since > this.wait) this.take(this.left[0]);
      // Never two notes at once.
      if (this.next.length && this.since > 0.085) this.light(this.next.shift()!);
    }
    return {};
  }
  private light(s: Stands) {
    this.since = 0;
    this.w.town.light(s.n, 1);
    const q = this.w.onScreen(this.w.ground(middle(s).x, middle(s).z, 2));
    note('box', TUNE[this.lit++ % TUNE.length][0] + this.deep, { loud: 0.07, pan: clamp(((q?.x ?? 0) / window.innerWidth) * 1.6 - 0.8, -0.8, 0.8) });
    ding('lampOn');
  }
  press() { this.take(this.left[0]); }
  click() { this.take(this.left[0]); }
}
const NIGHTS: Night[] = ['meteor', 'moon', 'fog', 'aurora', 'earth', 'still', 'meteor', 'still', 'moon', 'meteors', 'fog', 'still', 'aurora', 'earth', 'still', 'meteors', 'aurora'];
/** On these evenings the quartet still sits outside and plays. */
const MUSIC = [7, 11, 15];
/** And on these, two children are not in bed yet. */
const AWAKE = [5, 8, 12];

/** The ladder, and the windows: one after the other, and the pilot's last. */
export function* lightsOn(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  const last = bed(p);
  p.leave = null;
  w.camp.clear();
  // A parked rover would have somebody at the wheel all night.
  w.rover.visible = false;
  for (const s of g.town) w.town.light(s.n, 0);
  last.light(0);
  w.camp.heat = 0.55;
  w.hour(19.35);
  w.hour(20, 8);
  layers(0.3);
  if (w.camp.hasLadder) yield* ladder(p);
  else if (houseOf(g, 'shipHouse')) yield* door(p);

  for (const s of w.people.values()) if (s.id !== 'percival') s.hide();
  w.pilot.visible = false;
  w.camp.heat = 0.2;
  w.hour(21.6);
  const homes = g.town.filter(s => s.id !== 'shipHouse' && s.id !== 'solarField').sort((a, b) => a.n - b.n);
  const far = 52 + Math.min(30, homes.length * 1.1);
  const mid = homes.reduce((s, h) => { const m = middle(h); return { x: s.x + m.x / homes.length, z: s.z + m.z / homes.length }; }, { x: 0, z: 0 });
  const eyeAt = (k: number, side: number) => {
    const a = 2.24 - k * 0.2 + side;
    return V(mid.x + Math.sin(a) * far, w.land.at(mid.x + Math.sin(a) * far, mid.z + Math.cos(a) * far) + far * 0.27 - k * 2, mid.z + Math.cos(a) * far);
  };
  // The ship, or the house that it has become, has to be in the picture.
  const own = houseOf(g, 'shipHouse') ? 0.3 : 0.1;
  const aim = V(mix(mid.x, last.x, own), 9.5, mix(mid.z, last.z, own) + 1);
  // Every window is one note. A bigger town plays more of the tune.
  const wait = clamp(4 / Math.max(1, homes.length), 0.12, 0.4);
  let mine = 0;
  const windows = p.enter(new Windows(p, homes, wait, (shot, time, side) => {
    shot.eye = eyeAt(smooth(0, 11, time), side);
    // At the end the camera goes a little closer to the one window that is apart.
    const k = mine ? smooth(0, 4, w.time - mine) : 0;
    shot.aim = aim.clone().lerp(V(last.x, aim.y, last.z), k * 0.55);
    shot.wide = 46 - k * 10;
    shot.speed = 1.6;
    shot.model = 0.9;
  }));
  p.cutTo();
  const eye = eyeAt(0, 0);
  // Whatever stands right under the camera would only be in the way.
  for (const q of g.town) { const m = middle(q); if (Math.min(...[0, 1].map(k => { const e = eyeAt(k, 0); return Math.hypot(m.x - e.x, m.z - e.z); })) < 23) w.town.unseen.add(`${q.i},${q.j}`); }
  const sky = new NightSky(w, NIGHTS[g.day] ?? 'still', { x: aim.x - eye.x, z: aim.z - eye.z }, g.seed + g.day);
  sky.onFlash = b => { w.flashes = Math.max(w.flashes, 0.16 * b); };
  if (sky.kind === 'earth') w.stage.earthUp = 2.2;
  const stop = w.also(dt => sky.move(dt, 10));
  const awake = w.dims || !g.here.includes('lindqvists') ? [] : awakeStill(p, { x: mix(mid.x, eye.x, 0.42), z: mix(mid.z, eye.z, 0.42) });
  // Somebody is still on the radio while the windows light up.
  let quiet = false;
  p.aside((function* () { yield 1; yield* hear(p, lines(p, today(p).night)); quiet = true; })());
  yield () => windows.all;
  yield 0.95;
  awake.forEach(f => f());
  // The last one is a little lower, and a little later than one expects.
  mine = w.time;
  last.light(1);
  for (const [n, loud] of [[55, 0.09], [67, 0.09], [79, 0.05]]) note('box', n, { loud, long: 2.6 });
  ding('lampOn');
  yield 1.6;
  yield () => quiet;
  yield 0.5;
  stop();
  sky.remove();
  w.stage.earthUp = 1;
}
/** Some nights somebody is still up, where one can see them. Gives back what happens when the last window lights up. */
function awakeStill(p: Play, near: { x: number; z: number }): (() => void)[] {
  const w = p.world;
  const day = p.game!.day;
  if (!AWAKE.includes(day) && !MUSIC.includes(day)) return [];
  const at = openPlace(p, near);
  if (AWAKE.includes(day)) return ['pip', 'lotte'].map((id, i) => {
    const s = w.person(id);
    let runs = true;
    const round = (k: number) => {
      if (!runs) return;
      const a = k * 1.3 + i * 2.4;
      s.go(at.x + Math.sin(a) * 4.2, at.z + Math.cos(a) * 3.4, () => round(k + 1));
    };
    s.put(at.x + i * 3, at.z, 0);
    s.holds = 'bigLamp';
    s.free = false;
    s.hurry = true;
    round(0);
    return () => { runs = false; s.hurry = false; s.hide(); s.holds = null; };
  });
  const eye = w.stage.camera.position;
  const turn = Math.atan2(eye.x - at.x, eye.z - at.z);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  ['ilse', 'femi', 'bo', 'kai'].forEach((id, i) => {
    const one = w.person(id);
    const [side, back] = [(i - 1.5) * 1.9, Math.abs(i - 1.5) * 0.7];
    one.put(at.x + c * side + s * back, at.z - s * side + c * back, turn - (i - 1.5) * 0.35);
    one.free = false;
    one.holds = null;
    one.do('play');
  });
  // Somebody has put a lamp in front of them.
  w.camp.glowAt = { x: at.x + s * 4.2, y: w.land.at(at.x, at.z) + 1, z: at.z + c * 4.2, power: 16 };
  const lamp = w.glow.add({ x: at.x + s * 1.6, z: at.z + c * 1.6, r: 7, color: '#ffb765', power: 1.3, still: true });
  // The second half of the tune, slow and far away.
  let beat = 0;
  for (const [n, long] of TUNE.slice(14, 22)) { p.later(1.2 + beat * 0.62, () => note('bow', n - 12, { loud: 0.03, long: long * 0.62, pan: -0.25 })); beat += long; }
  return [() => p.later(2, () => { w.glow.drop(lamp); w.camp.glowAt = null; })];
}
/** The whole evening. */
export function* supper(p: Play, ...more: string[]): Scene {
  yield* p.may((function* () {
    yield* table(p, ...more);
    yield* lightsOn(p);
  })());
}

/** The sky turns quickly, and it is another season. The game is kept. */
export function* months(p: Play): Scene {
  const w = p.world;
  const before = new Set(p.game!.town.filter(s => s.red).map(s => s.n));
  p.game = endDay(p.game!);
  keep(p);
  const g: Game = p.game;
  p.caption = { big: today(p).later, small: `Month ${monthOf(g)}` };
  for (const s of g.town) w.town.light(s.n, null);
  w.shipLight(null);
  w.camp.light(null);
  let t = 0;
  let hour = w.stage.hour;
  let beat = 0;
  const stop = w.also(dt => {
    t += dt;
    // It starts slowly, races, and comes to rest in a morning.
    hour += dt * 21 * smooth(0, 0.7, t);
    w.hour(hour % 24);
    if (Math.floor(t * 7) > beat) { beat = Math.floor(t * 7); note('pluck', 91 + [0, 3, 5, 7][beat % 4], { loud: 0.014, long: 0.12 }); }
  });
  // Olga has baked again.
  const red = g.town.filter(s => s.red && !before.has(s.n));
  red.forEach((s, i) => p.later(1 + i * 0.5, () => { w.stands = g.town; w.town.again(s); }));
  yield 3.3;
  yield* p.dark(1.5);
  stop();
  p.caption = null;
}
export { CAMP };
