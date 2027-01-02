// The cave that breathes. On the fourth day one climbs up on its breath and finds a lake that shines. On the thirteenth it is silent,
// and one clears its throat.
import { chime } from '../../caveSound';
import type { Line, Scene } from '../../flow';
import { Caving, Down } from '../../modes/caving';
import { Film } from '../../modes/mode';
import { Thrown } from '../../modes/thrown';
import { ding, tune } from '../../music';
import type { Play } from '../../play';
import { blows, climber, COLUMNS, DEEP, draws, LAKE, lengthOf, alongLine, PASSAGE, RAMP, SEAT, TABLE, wayFrom, type P } from '../../rules/cave';
import { clamp, mix, smooth } from '../../rules/noise';
import { walkTo, type Steps, type Walker } from '../../rules/walk';
import { CRACK } from '../../scene/canyonEnd';
import { parkRover } from '../home';
import { roam } from '../roam';
import { call, goal, radio, scene, words } from '../words';
import { alone, atCrack, glides, make, Mate, wayOf } from './lungMates';

export { noBreath } from './lungQuiet';

/** One walks to the chimney and then climbs: whoever does not want to do it by hand. */
function guide(d: Down, there: () => boolean, climb: (w: Walker) => Steps): (w: Walker) => Steps {
  let walks: ((w: Walker) => Steps) | null = null;
  return me => (there() ? climb : (walks ??= wayFrom(d.cave, [0, -7])))(me);
}

// ---------- day 4 ----------

const PERCIVAL: P[] = [[-130.5, -43.4], [-121.3, -44.6], [-110.2, -44.8], [-98.4, -49.5], [-101.3, -33.4], [-80, -36.2]];
const NOOR: P[] = [[-134.5, -36.6], [-122.6, -35.6], [-111.8, -35.4], [-96, -51], [-101.3, -33.4], [-90.5, -28.6], [-80, -36.2]];
/** How far the pilot has come: the two steps, the sand of the round room, its three ledges, the passage, the balcony. */
function stage(d: Down): number {
  const { u, h } = d.me;
  if (d.b.part === 'steps') return h > 12.9 ? 2 : h > 7.6 ? 1 : 0;
  if (d.b.part === 'round') return 3 + d.b.best;
  return u > -30 ? 8 : u > -79 && d.b.part === 'passage' ? 7 : 0;
}

export function* lung(p: Play): Scene {
  const w = p.world;
  yield* p.dark(2.4);
  const d = new Down(p);
  atCrack(p);
  const at = (id: string, x: number, z: number) => { const s = w.person(id); s.put(CRACK.x + x, CRACK.z + z, 0); s.free = false; s.holds = null; s.do(''); s.face(w.me.x, w.me.z); return s; };
  at('noor', -3.4, -4.4);
  at('percival', 2.2, -3.4);
  w.hour(15.6);
  p.light();
  p.aside(make(d));
  p.later(0.8, () => p.talk.call(scene(p, 'enter')[0], 5));
  yield* roam(p, { goal: goal(p, 'in'), alone: true, deeds: () => [{ id: 'crack', x: CRACK.x, z: CRACK.z, r: 4.4, high: 3.4, says: words.labels.crack, lamp: 'orange', last: true, go: function* () { /* down */ } }] });
  yield* p.dark(2.2);
  yield () => d.ready;
  yield* climbIn(p, d);
  yield* putOut(p, d);
  yield* light(p, d);
  yield* lake(p, d);
  yield* table(p, d);
  yield* chimney(p, d);
  yield* outside(p, d);
}

/** Two steps, a round room with three ledges, and a dark passage: here one learns to jump with the breath. */
export function* climbIn(p: Play, d: Down): Scene {
  const w = p.world;
  alone(p);
  w.standUp(0, 0);
  d.enter();
  Object.assign(d.view.now, { day: 1, lamp: 1 });
  // The first breath comes while one still looks round.
  d.b.t = 9.9;
  tune('cave');
  w.me = { ...w.me, ...d.at(-134, -40), y: d.cave.y + d.cave.top(-134, -40), turn: 1.57 };
  w.pilot.jumpCut();
  const percival = new Mate(d, w, 'percival', ...PERCIVAL[0], 1.2);
  const noor = new Mate(d, w, 'noor', ...NOOR[0], 1.9);
  percival.s.sees = { x: d.cave.x - 110, y: d.cave.y + 20, z: d.cave.z - 40 };
  let [n, mine, hers, breaths, falls] = [0, 0, 0, 0, 0];
  let following = false;
  const say = (key: string, seconds?: number) => radio(p, key, seconds);
  d.onBreath = () => {
    breaths++;
    d.to.lamp = 0.7;
    p.later(d.b.long, () => { d.to.lamp = 1; });
    // Percival goes first, and shows without a word how it is done.
    if (!percival.busy && mine < Math.min(n + 1, 5) && mine !== 2) percival.leap(...PERCIVAL[mine = mine === 4 && n < 4 ? 4 : mine + 1]);
    if (!noor.busy && hers < Math.min(n < 5 ? Math.min(n, 3) : n - 1, 6) && hers !== 2) noor.leap(...NOOR[++hers]);
    if (breaths === 1) p.later(0.5, () => say('breath', 6));
  };
  // From above the second step: a blade of light from outside, and three who have climbed down it.
  p.enter(new Film(p, glides(d, [[0, [-114.5, -45, 20.5], [-134, -40, 7.5], 46], [6, [-117.5, -44.2, 18], [-133.5, -40, 7], 46]])));
  p.cutTo();
  p.light();
  yield* p.may((function* () { yield 5; })());
  // Whoever has seen enough does not have to wait for the next one either.
  breaths = Math.max(breaths, 1);
  d.b.t = Math.max(d.b.t % d.b.every, 5.2);
  const walk: Caving = new Caving(p, d, {
    from: { ...d.at(-134, -40), turn: 1.57 }, goal: goal(p, 'up'), lamp: true, pilot: climber(d.cave, d.b),
    more: me => {
      const now = stage(d);
      // The sign that one has to know: it draws breath.
      if (n === 0 && draws(d.b) > 0.05) say('jump', 6);
      if (now === 1 && n === 0) p.later(1.6, () => say('high'));
      n = Math.max(n, now);
      // Down one can leap at any time.
      if (n >= 2 && mine === 2 && !percival.busy) percival.leap(...PERCIVAL[mine = 3]);
      if (n >= 3 && hers === 2 && !noor.busy) noor.leap(...NOOR[hers = 3]);
      if (d.b.falls > falls) { falls = d.b.falls; say('fall'); }
      if (me.sprang && n < 4 && n !== 2 && blows(d.b) < 0.2 && breaths > 1) say('late');
      const { u, v } = d.me;
      if (n >= 7 && !percival.busy && mine === 5) { mine = 6; percival.walk([...[8, 16, 24, 32, 40, 47].map(x => alongLine(PASSAGE, x)), [-27.3, -43]], () => percival.s.face(CRACK.x, CRACK.z - 37)); }
      // Noor is never far behind, but nobody sees how she catches up in the dark.
      if (n >= 7 && !following && !noor.busy) {
        const way = wayOf(u, v);
        if (way > 14) { following = true; noor.put(...alongLine(PASSAGE, way - 11), 1.5); }
      }
      if (following && !noor.busy && Math.hypot(noor.s.x - me.x, noor.s.z - me.z) > 5) noor.walk([alongLine(PASSAGE, wayOf(u, v) - 2.5)]);
      if (n >= 7) walk.trip.goal = goal(p, 'dark');
      if (n === 8) p.nudge('there');
    },
  });
  yield* p.play(walk);
  d.onBreath = null;
  mates = { percival, noor };
}
let mates: { percival: Mate; noor: Mate } | null = null;
/** From the balcony down along the wall, and round the lake. */
const DOWN: P[] = [[-22, -40.5], [-25.2, -43.5], ...RAMP.slice(1), [20, -46], [21, -38], [17.4, -29.6]];
function both(p: Play, d: Down) { return mates ??= { percival: new Mate(d, p.world, 'percival', -27.3, -43, 1.5), noor: new Mate(d, p.world, 'noor', -28.5, -37.6, 1.5) }; }

/** On the balcony it is as dark as it can be, except for one's own lamp. */
export function* putOut(p: Play, d: Down): Scene {
  both(p, d);
  waits = 0;
  const ask = call(p, 'lamp');
  if (ask) p.talk.call(ask, 12);
  const w = p.world;
  yield* p.play(new Caving(p, d, {
    lamp: true, things: () => [{ id: 'lamp', x: w.me.x, z: w.me.z, y: w.me.y, r: 20, says: words.labels.lampOut }],
    // Whoever only looks round is helped after a while. Nobody falls down in the dark.
    more: (me, dt) => { if ((waits += dt) > 16) p.nudge('lamp'); const { u } = d.me; if (u > -21.6) { me.vx = Math.min(0, me.vx); me.x = d.cave.x - 21.6; } },
  }));
  p.talk.clear();
  ding('lampOff');
  d.speed = 14;
  d.to = { lamp: 0, day: 0 };
  yield 0.12;
  yield* p.dark(6);
}
let waits = 0;

/** One second of black. Then the cave puts on its own light. */
export function* light(p: Play, d: Down): Scene {
  const w = p.world;
  const { percival, noor } = both(p, d);
  const { now } = d.view;
  d.to = {};
  d.speed = 1.2;
  Object.assign(now, { lamp: 0, day: 0, wave: 0, lake: 0, rain: 0, ember: 0, climbs: 6 });
  w.me = { ...w.me, ...d.at(-22.4, -40.1), y: d.cave.y + 9, turn: 1.45, vx: 0, vz: 0, vy: 0, ground: true };
  w.pilot.jumpCut();
  w.pilot.lamp = 0;
  percival.put(-23.9, -43.1, 1.3);
  noor.put(-23.5, -37.3, 1.7);
  d.b.t = 4.6;
  d.b.long = 4;
  let heard = 0;
  let last = 0;
  const camera = glides(d, [
    [0, [-34.8, -42.7, 11.9], [-16, -47.4, 12.4], 50],
    [3.2, [-34.4, -42.6, 12], [-16, -46.4, 12.6], 52],
    [9.8, [-31.4, -41.4, 12.6], [0, -39.4, 13.9], 64],
    [12.6, [-30.6, -41.1, 13.2], [0, -38.9, 14], 65],
    [19, [-18.5, -40.4, 16.4], [4, -37.6, 5.5], 62],
    [30, [-15.5, -40, 16.9], [5, -37.5, 4.5], 62],
  ]);
  const film = new Film(p, camera, (t, dt) => {
    // One crystal, and then all the others.
    now.wave = t < 1.3 ? 0 : t < 3.2 ? 13.5 * smooth(1.3, 2.6, t) : 13.5 + 118 * ((t - 3.2) / 6.3) ** 2.2;
    now.wave = Math.min(now.wave, 145);
    now.lake = smooth(4.6, 9, t);
    now.rain = smooth(6, 11, t);
    now.ember = 0.9 * smooth(8, 12, t);
    heard -= dt;
    if (heard <= 0 && now.wave > last + 1.5 && now.wave < 90) { chime(7.5 - now.wave * 0.07 + Math.random() * 1.5, t < 3 ? 1.3 : 0.7); heard = t < 3 ? 1.1 : 0.16; last = now.wave; }
    return { wind: 0.02 };
  });
  // First there is really nothing to see.
  p.later(1, () => p.light());
  const look = { x: d.cave.x - 2, y: d.cave.y + 12, z: d.cave.z - 40 };
  p.later(3, () => { percival.s.sees = noor.s.sees = look; noor.s.do('look'); });
  p.later(9, () => { noor.s.do('cheer', 1.6); });
  yield* p.may((function* () {
    p.enter(film);
    p.cutTo();
    yield 16.5;
  })());
  // Whoever was in a hurry sees all of it too.
  yield* p.say(scene(p, 'hall'));
  Object.assign(now, { wave: 145, lake: 1, rain: 1, ember: 0.9 });
  percival.s.sees = noor.s.sees = null;
  noor.s.do('');
}

/** Free to walk about in the hall, as long as one likes. */
export function* lake(p: Play, d: Down): Scene {
  const { percival, noor } = both(p, d);
  const down = RAMP.slice(1);
  const shore = walkTo(d.at(17.4, -29.6), d.cave);
  let bowed = false;
  let dives = false;
  // Nobody is blown out of here before one has sat down. And the next breath comes soon, for whoever takes the quick way down.
  d.b.holds = true;
  d.b.t = 6;
  p.later(0.4, () => radio(p, 'leap', 5));
  d.onSplash = () => { d.onSplash = null; p.later(1.3, () => radio(p, 'splash', 4)); };
  percival.walk([[-25.5, -45.5], ...down, [20, -47], [19.5, -38], [16.6, -35]], () => { percival.s.face(...flat(d, TABLE.u, TABLE.v)); radio(p, 'warmWater', 6); });
  // Noor goes second, or they would walk through the picture.
  let goes = false;
  d.to = { ember: 1 };
  yield* p.play(new Caving(p, d, {
    from: { ...d.at(-22.4, -40.1), turn: 1.45 }, goal: goal(p, 'lake'), lamp: false,
    things: () => [{ id: 'table', ...d.at(SEAT.u, SEAT.v), y: d.cave.y + 0.7, r: 3, high: 2.6, says: words.labels.laidTable, lamp: 'orange' }],
    pilot: me => {
      const { u, v, h } = d.me;
      if (me.ground) dives = h > 8;
      if (dives) {
        // Off the balcony with the breath, and far out.
        const off = Math.hypot(u + 21.4, v + 39.6);
        const now = me.ground && blows(d.b) > 0.3 && d.b.long - d.b.t > 2.4;
        const [a, b] = me.ground && off > 0.7 && !now ? [-21.4, -39.6] : [-9, -37];
        const l = Math.hypot(a - u, b - v) || 1;
        const pace = me.ground && off <= 0.7 && !now ? 0 : clamp(l / 1.2);
        return { ahead: ((b - v) / l) * pace, right: (-(a - u) / l) * pace, run: !me.ground || off > 4, jump: off < 3 && (now || !me.ground), cam: 0 };
      }
      const way = wayOf(u, v, DOWN);
      const far = lengthOf(DOWN) - way;
      // Whoever has jumped down already walks straight on along the shore.
      if (h < 1.6 && u < 10) return shore(me);
      const [a, b] = alongLine(DOWN, way + Math.min(2.4, far));
      const l = Math.hypot(a - u, b - v) || 1;
      const pace = clamp(far / 1.2, 0, 1);
      return { ahead: ((b - v) / l) * pace, right: (-(a - u) / l) * pace, run: far > 7, jump: false, cam: 0 };
    },
    more: me => {
      if (d.b.part === 'chimney' && d.b.best > 0) radio(p, 'notYet', 5);
      if (!goes && Math.hypot(d.me.u + 22.4, d.me.v + 40.1) > 4.5) { goes = true; noor.walk([[-25.5, -44], ...down, [21.5, -46], [21, -36], [17.6, -32]], () => noor.s.face(...flat(d, LAKE.u, LAKE.v))); }
      const near = Math.hypot(me.x - d.cave.x - TABLE.u, me.z - d.cave.z - TABLE.v);
      if (!bowed && near < 11 && !percival.busy) { bowed = true; percival.s.face(...flat(d, TABLE.u, TABLE.v)); percival.s.do('bow', 3.4); }
    },
  }));
  d.onSplash = null;
  d.b.holds = false;
}
const flat = (d: Down, u: number, v: number): [number, number] => [d.cave.x + u, d.cave.z + v];

/** At the flat stone that looks as if it had been laid. */
export function* table(p: Play, d: Down): Scene {
  const w = p.world;
  const { percival, noor } = both(p, d);
  const from = { ...w.me };
  const seat = { ...d.at(SEAT.u, SEAT.v), y: d.cave.y + d.cave.top(SEAT.u, SEAT.v) - 0.24 };
  p.enter(new Film(p, glides(d, [[0, [2.4, -37.4, 0.75], [15, -31.6, 1.5], 42], [26, [5.2, -36.4, 1.1], [15, -31.6, 1.7], 42]]), t => {
    const k = smooth(0, 0.7, t);
    w.me = { ...w.me, x: mix(from.x, seat.x, k), z: mix(from.z, seat.z, k), y: mix(from.y, seat.y, k) + 0.5 * k * (1 - k), turn: -2.2, vx: 0, vy: 0, vz: 0, ground: true };
  }));
  p.cutTo();
  w.pilot.do('sit');
  percival.put(15.9, -34.6, -1);
  noor.put(12.2, -29.4, 2.6);
  noor.s.face(...flat(d, TABLE.u, TABLE.v));
  d.b.t = 8;
  yield 1.6;
  yield* p.say(scene(p, 'table'));
  percival.s.face(...flat(d, TABLE.u, TABLE.v));
  percival.s.do('bow', 3.2);
  yield 2.6;
  yield* p.say(scene(p, 'sat'));
  // It breathes once, and nobody says anything.
  if (d.b.t > d.b.long) d.b.t = Math.max(d.b.t, d.b.every - 0.6);
  noor.s.do('look', 4);
  yield 4.2;
  w.pilot.do('wave', 0.01);
}

/** Up through the chimney, from step to step, faster and faster, and out. */
export function* chimney(p: Play, d: Down): Scene {
  const w = p.world;
  const { percival, noor } = both(p, d);
  percival.walk([[13, -25], [4, -19], [-2.6, -8.4]], () => percival.s.face(...flat(d, 0, 0)));
  noor.walk([[12, -24], [3, -18], [2.8, -8.2]], () => noor.s.face(...flat(d, 0, 0)));
  let gone = 0;
  let said = false;
  d.onBreath = () => {
    const near = Math.hypot(d.me.u, d.me.v) < 17;
    if (!near || percival.busy || noor.busy) return;
    if (gone === 0) { gone = 1; percival.rise(); radio(p, 'chimney'); } else if (gone === 1) { gone = 2; noor.rise(); }
  };
  const climb = climber(d.cave, d.b);
  const climbs: Caving = new Caving(p, d, {
    from: { ...d.at(SEAT.u + 1.5, SEAT.v + 1), turn: -2.4 }, goal: goal(p, 'out'), lamp: false,
    things: () => (d.b.part === 'chimney' ? [] : [{ id: 'out', ...d.at(0, -4), says: '', lamp: 'orange' as const, high: 5, sign: true }]),
    pilot: guide(d, () => d.b.part === 'chimney', climb),
    more: me => {
      const { h } = d.me;
      climbs.trip.goal = d.b.last ? undefined : goal(p, d.b.part !== 'chimney' ? 'out' : d.b.best === COLUMNS.length ? 'last' : 'up');
      d.to = { ember: 1, climbs: Math.max(14, h + 13), day: 0.9 };
      d.speed = 1.2;
      // On the last step it holds its breath: the light sinks back into the deep.
      if (d.b.best === COLUMNS.length && !d.b.last && me.ground) { d.to = { ember: 0.5, climbs: 9, day: 0.9 }; d.speed = 2.6; }
      if (!said && Math.hypot(d.me.u, d.me.v) < 30 && d.me.v > -30) { said = true; p.talk.call(scene(p, 'jar')[0], 7); }
      if (d.b.last) { w.shake = Math.max(w.shake, 0.16); d.to.ember = 2.2; d.to.climbs = 60; d.speed = 5; }
      if (h > DEEP - 3) w.flashes = Math.max(w.flashes, smooth(DEEP - 3, DEEP + 0.5, h) * 0.9);
      if (d.b.out) p.nudge('out');
    },
  });
  yield* p.play(climbs);
  d.onBreath = null;
}

/** Out of the ground, into the evening sun. */
export function* outside(p: Play, d: Down | null): Scene {
  const w = p.world;
  const v = { x: w.me.vx, z: w.me.vz };
  d?.remove();
  mates?.percival.remove();
  mates?.noor.remove();
  mates = null;
  w.hour(16.5);
  parkRover(p, { x: CRACK.x - 19, z: CRACK.z + 6 }, 1.9);
  for (const [id, x, z] of [['percival', -6.5, 5.5], ['noor', -9.5, 2.5]] as const) { const s = w.person(id); s.put(CRACK.x + x, CRACK.z + z, 0); s.face(CRACK.x, CRACK.z); s.free = false; s.sees = null; s.do('cheer', 9); }
  w.standUp(CRACK.x, CRACK.z, 1.2);
  w.me = { ...w.me, x: CRACK.x, z: CRACK.z, y: w.land.at(CRACK.x, CRACK.z) + 1.2, vx: v.x * 0.3, vz: v.z * 0.3, vy: 13.4, ground: false };
  tune('town');
  w.flashes = 0.9;
  yield* p.play(new Thrown(p, {}));
  const say: Line[] = scene(p, 'out');
  yield 0.9;
  w.person('percival').face(w.me.x, w.me.z);
  yield* p.say(say);
  yield 0.5;
}
