// The long dark: lamps out house by house, a supper at which nobody counts, a walk on a rope, and a gentleman who sits down by a window.
import { Mesh, PointLight, Raycaster, type Material, type Vector3 } from 'three';
import type { Scene } from '../../flow';
import { LampsOut } from '../../modes/lampsOut';
import { Film, type Shot } from '../../modes/mode';
import { besideRope, Night, RopeWalk, ROW } from '../../modes/ropeWalk';
import { ding, layers, tune } from '../../music';
import type { Play } from '../../play';
import { FAR, onWay, strollAt, strollTo, trudger } from '../../rules/dark';
import { mix, smooth } from '../../rules/noise';
import { newWalker } from '../../rules/walk';
import { Heap } from '../../scene/clay';
import { Darkness } from '../../scene/darkness';
import { COLOURS } from '../../scene/models';
import { ball, can, cone } from '../../scene/shapes';
import type { Somebody } from '../../scene/people';
import { V } from '../../world';
import { Stately, type Greet } from '../../modes/stately';
import type { Game } from '../../rules/game';
import { blocks, clear, inside } from '../../rules/paths';
import { middle, yards, type Stands } from '../../rules/town';
import { HIGH, SoupRoom } from '../../scene/soupRoom';
import { newVoice, plugs, star } from '../../darkSound';
import { CAMP, everybody, houseOf, parkRover } from '../home';
import { roam } from '../roam';
import { call, goal, lines, scene, today, words } from '../words';

/** A part of the evening, in a darkness that somebody else has made. */
type Part = (p: Play, d: Darkness) => Scene;
/** One part on its own, for trying it out. */
const alone = (part: Part) => function* (p: Play): Scene { const d = new Darkness(p.world); yield* part(p, d); d.remove(); };

/** A picture in which one thing is to be done. Any key that means "yes" does it. */
class Ask extends Film {
  constructor(p: Play, camera: (shot: Shot, t: number, dt: number) => void, private says: string, private what: string | null, step?: (t: number, dt: number) => void) { super(p, camera, step); }
  hint() { return this.answer === null && this.t > 0.5 && !this.p.talk.busy ? this.says : null; }
  press(code: string) { if (this.hint() && ['KeyE', 'Space', 'Enter'].includes(code)) { ding('tap'); this.answer = undefined; this.done = true; } }
  done = false;
  goal() { return this.what; }
  card() { return { kind: 'dark' as const, at: 'do' as const }; }
}
function* does(a: Ask, p: Play): Scene { p.enter(a); yield () => a.done; }

const hideAll = (p: Play) => { for (const s of p.world.people.values()) s.reset(); };

// ---------- lamps out ----------

const lamps: Part = function* (p, d) {
  tune('dark');
  layers(1);
  const e = yield* p.play(new LampsOut(p, d));
  // A last look at the three windows that are left.
  yield 0.8;
  const last = [call(p, e.lit.cold > 0 ? 'coldFeet' : 'warmFeet'), call(p, 'done')].filter(l => l !== null);
  yield* p.say(last);
  yield 0.5;
};

// ---------- the rope ----------

/** Who stands at the beginning of the rope. */
const HOLD = ['rosa', 'olga', 'ada', 'jun', 'noor', 'ben', 'wes', 'maja', 'clem', 'tess'];
const rope: Part = function* (p, d) {
  const w = p.world;
  yield* p.dark(3);
  tune('dark');
  layers(0.2);
  hideAll(p);
  w.rover.visible = false;
  for (const s of p.game!.town) w.town.light(s.n, s.id === 'canteen' ? 1 : 0.25);
  w.town.yardLight = 0;
  d.set(1, 0.62);
  const n = new Night(p, d);
  n.wild = 0.3;
  const row = HOLD.map(id => w.person(id));
  row.forEach((s, i) => {
    // Two rows, and the pilot walks out between them.
    const at = besideRope(2.2 + Math.floor(i / 2) * 1.7, (i % 2 ? 1 : -1) * (2.5 + 0.3 * (i % 3)));
    s.put(at.x, at.z);
    s.face(onWay(0).x, onWay(0).z);
    s.free = false;
    s.holds = i === 0 ? null : 'lamp';
    if (i === 0) s.do('hold');
  });
  const uma = w.person('uma');
  const u = n.outside.seat;
  uma.sit(u.x, u.z, u.turn, 0.22);
  uma.free = false;
  // One hears her long before one sees her lamp.
  const shown = w.also(() => { uma.holds = n.me.s > FAR - 24 ? 'lamp' : null; });
  d.own(null, shown);
  const out = new RopeWalk(p, n, false);
  p.enter(out);
  p.light();
  yield 0.8;
  yield* p.say(scene(p, 'rope'));
  n.wild = 1;
  const gone = w.also(() => { if (n.me.s > 24) { row.forEach(s => s.hide()); gone(); } });
  d.own(null, gone);
  yield () => out.answer !== null;

  // ---- one
  shown();
  uma.holds = 'lamp';
  n.wild = 0.15;
  n.bell = true;
  const e = onWay(FAR);
  const at = { x: u.x + Math.sin(u.turn) * 1.9, z: u.z + Math.cos(u.turn) * 1.9 };
  n.me = { ...trudger(FAR - 0.5), x: at.x, z: at.z, turn: u.turn + Math.PI, off: 0 };
  w.me = newWalker(at.x, at.z, u.turn + Math.PI, w.floor);
  w.me.y = w.land.at(at.x, at.z);
  w.pilot.jumpCut();
  w.pilot.watch = { x: u.x, y: w.land.at(u.x, u.z) + 1.2, z: u.z };
  uma.sees = { x: at.x, y: w.me.y + 1.7, z: at.z };
  uma.do('sit');
  const beside = (shot: Shot, t: number) => {
    const k = gently(t);
    const a = u.turn + 0.95 + k * 0.012;
    const mid = V((u.x + at.x) / 2, w.land.at(u.x, u.z) + 1, (u.z + at.z) / 2);
    shot.eye = V(mid.x + Math.sin(a) * (5.2 - k * 0.04), mid.y + 0.5, mid.z + Math.cos(a) * (5.2 - k * 0.04));
    shot.aim = mid;
    shot.wide = 40;
    shot.speed = 2.4;
    shot.model = 0.35;
    shot.shadows = 16;
    shot.light = mid;
  };
  w.pilot.lamp = 0.28;
  p.enter(new Film(p, beside));
  p.cutTo();
  layers(0);
  yield 1.6;
  yield* p.say(scene(p, 'one'));
  yield* does(new Ask(p, beside, words.labels.lamp, null), p);
  // The pilot kneels down and holds the lamp, and there are two.
  w.pilot.do('kneel', 30);
  uma.do('give', 1.6);
  ding('lampOn');
  n.outside.uma = 1.5;
  yield 1.5;
  yield* p.say(scene(p, 'two'));
  if (n.glove) yield* p.say(scene(p, 'glove'));
  yield* does(new Ask(p, beside, words.labels.tie, null), p);
  ding('rope');
  uma.do('hug', 1.4);
  yield 1.2;

  // ---- home, hand over hand
  yield* p.dark(3);
  w.pilot.do('', 0);
  w.pilot.watch = null;
  uma.sees = null;
  uma.do('');
  const from = onWay(FAR - 1);
  uma.put(e.x, e.z, from.turn + Math.PI);
  uma.holds = 'lamp';
  n.outside.uma = 0;
  n.together(uma, trudger(FAR - 2.5));
  n.wild = 1;
  // Rosa has the other end, so one comes to her last.
  const queue = [...row].reverse();
  const places = queue.map((_, i) => ROW - 2 - i * 2.4);
  const met: Somebody[] = [];
  const counts = (today(p) as unknown as { onRope: string[] }).onRope;
  const comes = w.also(() => {
    // One lamp after the other, along the whole rope. Whoever has been met turns round and goes ahead.
    queue.forEach((s, i) => {
      const k = places[i];
      if (!s.model.visible && n.me.s < k + 15) { const q = besideRope(Math.max(0, k), i % 2 ? 1.3 : -1.3); s.reset(); s.free = false; s.put(q.x, q.z, q.turn); s.face(w.me.x, w.me.z); s.holds = 'lamp'; ding('lampOn'); }
      if (!s.model.visible || met.includes(s) || n.me.s > k + 3.4) return;
      met.push(s);
      s.do(i % 2 ? 'wave' : 'nod', 1.2);
      // Uma counts them, one after the other, and with each of them comes a little music.
      layers(0.06 * met.length);
      const rosa = met.length === queue.length ? call(p, 'row') : null;
      if (rosa) p.talk.call(rosa, 5);
      else if (counts[met.length - 1]) p.talk.call(['uma', counts[met.length - 1]], 2);
    });
    met.forEach((s, i) => {
      const q = besideRope(Math.max(0, n.me.s - 3.2 - (met.length - 1 - i) * 1.3), queue.indexOf(s) % 2 ? 1.2 : -1.2);
      const far = Math.hypot(q.x - s.x, q.z - s.z);
      s.hurry = far > 2.5;
      if (far > 0.7) s.dash(q.x, q.z);
    });
  });
  d.own(null, comes);
  const back = new RopeWalk(p, n, true);
  p.enter(back);
  p.light();
  yield () => back.answer !== null;

  // ---- at the door
  n.wild = 0.2;
  comes();
  layers(0.6);
  const o = onWay(1.5);
  p.enter(new Film(p, (shot, t) => {
    const a = o.turn + 0.55 + gently(t) * 0.02;
    shot.eye = w.ground(o.x + Math.sin(a) * 8.6, o.z + Math.cos(a) * 8.6, 2.3);
    shot.aim = V(o.x, w.land.at(o.x, o.z) + 1.25, o.z);
    shot.wide = 44;
    shot.speed = 2;
    shot.model = 0.4;
    shot.shadows = 20;
  }));
  p.cutTo();
  w.pilot.lamp = 0;
  const m = onWay(1.8);
  w.me = { ...newWalker(m.x - 0.7, m.z, m.turn + 0.5, w.floor), y: w.land.at(m.x, m.z) };
  w.pilot.jumpCut();
  n.me = { ...n.me, x: w.me.x, z: w.me.z, s: 1.8, off: 0 };
  uma.put(m.x + 0.75, m.z + 0.2, m.turn - 0.25);
  queue.forEach((s, i) => {
    const a = m.turn + 0.6 + Math.PI + (i - 4.5) * 0.21;
    s.put(m.x + Math.sin(a) * (2.6 + (i % 2) * 1.1), m.z + Math.cos(a) * (2.6 + (i % 2) * 1.1));
    s.face(uma.x, uma.z);
    s.do(i % 3 ? 'look' : 'proud');
  });
  yield 0.9;
  yield* p.say(scene(p, 'door'));
  yield 0.5;
  yield* p.dark(1.6);
  hideAll(p);
  n.bell = false;
};

// ---------- supper ----------

/** Through the black town to the bell, with one's own lamp and nobody else about. */
const bell: Part = function* (p, d) {
  const w = p.world;
  const g = p.game!;
  const tower = houseOf(g, 'bellTower');
  if (!tower) return;
  yield* p.dark(2.4);
  p.talk.clear();
  hideAll(p);
  // The rover has no light tonight, and nobody should sit in it in the dark.
  w.rover.visible = false;
  // One begins at the door that has a short walk in front of it.
  const to = w.town.door(tower.n);
  const door = g.town.filter(s => s.n !== tower.n && s.id !== 'solarField').map(s => w.town.door(s.n)).sort((a, b) => Math.abs(Math.hypot(a.x - to.x, a.z - to.z) - 23) - Math.abs(Math.hypot(b.x - to.x, b.z - to.z) - 23))[0] ?? to;
  const from = { x: door.x - Math.sin(door.turn) * 1.5, z: door.z - Math.cos(door.turn) * 1.5 };
  w.standUp(from.x, from.z, Math.atan2(to.x - from.x, to.z - from.z));
  d.set(1, 0.22);
  w.town.charge(0.08);
  layers(0.3);
  p.light();
  yield* roam(p, {
    goal: goal(p, 'bell'), alone: true,
    deeds: () => [{ id: 'bell', ...w.town.door(tower.n), r: 4.8, high: 9, lamp: 'orange', says: words.labels.bell, last: true, go: function* () { star(1); ding('bell'); w.town.ring(); d.from.set(to.x, 0, to.z); d.wave = 1; yield 1.5; } }],
  });
};

const supper: Part = function* (p, d) {
  const w = p.world;
  yield* p.dark(2);
  const room = new SoupRoom(w, d);
  w.town.group.visible = false;
  w.pilot.visible = w.rover.visible = false;
  const first = ['rosa', 'pip', 'tom', 'ada', 'lotte', 'olga', 'ben', 'noor', 'jun'];
  const all = [...first, ...everybody(p.game!).filter(id => !first.includes(id))].filter(id => id !== 'uma' && everybody(p.game!).includes(id));
  hideAll(p);
  room.seat(all);
  const people = all.map(id => w.person(id));
  w.floor = { ...w.openLand, at: () => HIGH };
  d.set(1, 0.05);
  layers(0.25);
  const stop = w.also(dt => room.steam(dt));
  d.own(null, stop);
  // The camera stands behind the one chair on which nobody sits, and comes nearer and nearer.
  let near = 0;
  p.enter(new Film(p, (shot, _t, dt) => {
    near = Math.min(1, near + dt / 34);
    const k = smooth(0, 1, near);
    // It looks down so far that the chair is always seen above the words.
    shot.eye = V(mix(-2.2, -0.5, k), HIGH + mix(4.5, 4.3, k), mix(8.6, 8.5, k));
    shot.aim = V(0, HIGH + mix(0.5, -0.1, k), mix(1.2, 2.3, k));
    shot.wide = mix(54, 49, k);
    shot.speed = 6;
    shot.model = 0.5;
    shot.shadows = 14;
    shot.light = V(0, HIGH, 0);
  }, (_t, dt) => { people.forEach((s, i) => { if (!s.talks && Math.random() < dt * 0.25) s.do('eat', 2 + (i % 3)); }); }));
  p.cutTo();
  p.light();
  yield 2.2;
  yield* p.say(scene(p, 'soup'));
  // Everybody has sat down, and everybody has a bowl. This is when somebody counts.
  yield 1.2;
  const quiet = w.also(() => people.forEach(s => { if (s.pose === 'eat') s.do('sit'); }));
  d.own(null, quiet);
  layers(0);
  yield 1.1;
  people.forEach((s, i) => p.later((i % 7) * 0.22, () => { s.sees = { x: room.empty.x, y: HIGH + 1.5, z: room.empty.z }; }));
  yield 3;
  yield* p.say(scene(p, 'nobodyCounts'));
  yield 0.9;
  yield* p.say(scene(p, 'where'));
  yield 0.5;
  yield* p.dark(1.8);
  stop();
  quiet();
  room.remove();
  hideAll(p);
  w.floor = w.openLand;
  w.town.group.visible = true;
};

// ---------- the last window ----------

/** From one of these places round the town he walks to the last window: from wherever the walk is the best, neither short nor long, and past as many windows as there are. */
const PLACES = [CAMP.rover, { x: -62, z: -24 }, { x: -28, z: 62 }, { x: 30, z: 62 }, { x: 62, z: 30 }, { x: 62, z: -22 }, { x: 4, z: -62 }, { x: -34, z: -60 }];
const worth = (q: ReturnType<typeof strollTo>) => Math.abs(q.long - 80) - 7 * Math.min(6, q.houses.length) + 14 * q.humps.length + (q.over > 90 ? 300 : 0);
function* farWalk(g: Game, home: Stands, windows: { turn: number; free: number }[]): Scene<ReturnType<typeof strollTo>> {
  let best = strollTo(g.town, CAMP.rover, home, [0]);
  let least = Infinity;
  // First to the window that can be seen best. Whatever walk is good enough is taken, because looking for a way takes time.
  for (const q of [...windows].sort((a, b) => b.free - a.free)) {
    for (const at of PLACES) {
      const now = strollTo(g.town, at, home, [q.turn]);
      if (worth(now) < least) { best = now; least = worth(now); }
      if (least < 0) return now;
      yield 0.01;
    }
    if (least < 120) break;
  }
  return best;
}
/** So many steps in front of a window, and to the side of it. */
const before = (q: { x: number; z: number; turn: number }, ahead: number, side: number) => ({ x: q.x + Math.sin(q.turn) * ahead + Math.cos(q.turn) * side, z: q.z + Math.cos(q.turn) * ahead - Math.sin(q.turn) * side });
/** From how far away one looks at a window best, and how free the picture is from there, 0 to 1. Nothing should stand in front of the window, or of whoever sits beside it. */
function bestView(w: Play['world'], town: Stands[], q: { x: number; z: number; turn: number }) {
  const at = (ahead: number, side: number, up: number) => { const o = before(q, ahead, side); return V(o.x, w.land.at(o.x, o.z) + up, o.z); };
  const near = at(4, 0, 0);
  const solid: Mesh[] = [];
  w.town.group.traverse(o => {
    if (!(o instanceof Mesh) || !o.visible || (o.material as Material).transparent) return;
    const m = o.getWorldPosition(V(0, 0, 0));
    if (Math.hypot(m.x - near.x, m.z - near.z) < 18) solid.push(o);
  });
  const ray = new Raycaster();
  // Tunnels and the glass roofs of yards are not among these models, but one knows where they are.
  const thin = (all: ReturnType<typeof blocks>) => all.map(b => ({ x0: b.x0 + 1, x1: b.x1 - 1, z0: b.z0 + 1, z1: b.z1 - 1 }));
  const low = blocks(town).slice(town.length);
  const roofs = thin(yards(town).flatMap(y => blocks([y])));
  const cells = thin(blocks(town).slice(0, town.length));
  const hits = (from: Vector3, to: Vector3) => { if ((from.y < w.land.at(from.x, from.z) + 2.3 && !clear(from, to, low)) || !clear(from, to, roofs)) return true; ray.far = from.distanceTo(to); ray.set(from, to.clone().sub(from).normalize()); return ray.intersectObjects(solid, false).length > 0; };
  let best = { far: 5.4, free: -1 };
  for (const far of [8.6, 7, 5.4]) {
    const e = at(far, -1.1, 1.8);
    let free = 0;
    for (const o of [at(-0.4, 0, 1.9), at(-0.2, 1.8, 2.3), at(0, 1.3, 1), at(0, -1.6, 1.3)]) if (!hits(o, e)) free += 0.125;
    // And the whole picture, as far as the place in front of the house.
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if (!hits(at(1.5, (i - 2.5) * 1.15, 0.5 + j * 1.3), e)) free += 0.5 / 18;
    free -= (8.6 - far) * 0.04 + (cells.some(b => inside(e, b)) ? 0.15 : 0);
    if (free > best.free + 0.001) best = { far, free };
  }
  return best;
}
/** A picture that comes nearer for a while, and then stands still, however long somebody waits. */
const gently = (t: number, most = 22) => most * (1 - Math.exp(-t / most));
const walk: Part = function* (p, d) {
  const w = p.world;
  const g = p.game!;
  const home = g.town.find(s => s.n === g.homes.haddads) ?? g.town.find(s => s.id === 'home') ?? g.town.find(s => s.id === 'canteen') ?? g.town[0];
  yield* p.dark(2.4);
  hideAll(p);
  tune('dark');
  layers(0.12);
  w.pilot.visible = false;
  w.town.group.visible = true;
  w.town.yardLight = 0;
  for (const s of g.town) { w.town.light(s.n, 0, true); w.town.wishes(s.n, null); }
  // Nothing may burn beside the last window: no golden lamps, and not even the red one on the mast.
  w.town.golden([]);
  d.steady = 0;
  // All the jars of the town are as good as empty.
  w.town.charge(0.03);
  d.set(1, 0.1);
  // The window flickers until somebody does something about it.
  const last = { level: 0.52, calm: 0 };
  const flickers = w.also(() => {
    const t = w.time;
    const q = Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.6 * Math.sin(t * 19);
    w.town.light(home.n, mix(last.level * (q > 0.72 ? 0.2 : 0.8 + 0.2 * Math.sin(t * 11)), 1, last.calm), true);
    w.town.guests(home.n, 0.55);
  });
  d.own(null, flickers);
  // Behind the curtain one window after the other is looked at, and the ways to the best of them are tried. A little in every picture, or the music would stumble.
  const windows: { x: number; z: number; turn: number; far: number; free: number }[] = [];
  for (const q of w.town.windows(home.n)) { windows.push({ ...q, ...bestView(w, g.town, q) }); yield 0.01; }
  const stroll = yield* farWalk(g, home, windows);
  const win = windows.sort((a, b) => Math.cos(b.turn - stroll.side) - Math.cos(a.turn - stroll.side))[0] ?? { x: middle(home).x, z: middle(home).z + 6, turn: 0, far: 8.6, free: 1 };
  const by = (ahead: number, side: number) => before(win, ahead, side);
  const near = Math.min(1, win.far / 8.6);
  const ground = (x: number, z: number, up: number) => V(x, w.land.at(x, z) + up, z);
  const view = (far: number, side: number, up: number, wide: number, aim: [number, number, number]) => (shot: Shot, t: number) => {
    const e = by(far - gently(t) * 0.05, side);
    const a = by(aim[0], aim[1]);
    shot.eye = ground(e.x, e.z, up);
    shot.aim = ground(a.x, a.z, aim[2]);
    shot.wide = wide;
    shot.speed = 1.6;
    shot.model = 0.5;
    shot.shadows = 22;
    shot.light = ground(win.x, win.z, 0);
  };
  const stand = (id: string, ahead: number, side: number, look: [number, number], holds: Somebody['holds'] = null) => {
    const s = w.person(id);
    const at = by(ahead, side);
    const to = by(...look);
    s.reset();
    s.free = false;
    s.put(at.x, at.z);
    s.face(to.x, to.z);
    s.holds = holds;
    return s;
  };
  stand('olga', 2.2, 2.1, [0.9, 0.6], 'lamp');
  stand('ada', 0.9, 0.7, [2.2, 2.2]);
  p.enter(new Film(p, view(8.4 * near, -2.6, 2.1, 42 / near, [0, 0.5, 1.5])));
  p.cutTo();
  p.light();
  yield 1.6;
  yield* p.say(scene(p, 'flicker'));
  yield 0.3;

  // ---- everybody is out of batteries
  yield* p.dark(3);
  hideAll(p);
  const r = CAMP.rover;
  parkRover(p, r, Math.atan2(-r.x, -r.z) - 0.35);
  // Seen from outside: the lantern on the ground, everybody in a half circle behind it, and behind them the dark town.
  const face = Math.atan2(r.x, r.z);
  const mid = { x: r.x - Math.cos(face) * 5.2, z: r.z + Math.sin(face) * 5.2 };
  const spotOf = (right: number, away: number) => ({ x: mid.x + Math.cos(face) * right - Math.sin(face) * away, z: mid.z - Math.sin(face) * right - Math.cos(face) * away });
  const lantern = spotOf(0.1, -0.35);
  const shine = new PointLight('#ffb25a', 0, 24, 1.3);
  d.own(shine);
  const prop = new Heap();
  prop.put(can(0.16, 0.2, 0.1, 12), COLOURS.dark, { y: 0.05 });
  prop.put(ball(0.17, 12), '#ffd9a0', { y: 0.27, of: 'lamp', glow: 2.6 });
  prop.put(cone(0.2, 0.16, 12), COLOURS.orange, { y: 0.5 });
  const lamp = prop.mesh();
  d.own(lamp);
  lamp.position.copy(ground(lantern.x, lantern.z, 0));
  shine.position.copy(ground(lantern.x, lantern.z, 0.75));
  let burns = 5;
  const shines = w.also(() => { shine.intensity = burns * (0.88 + 0.12 * Math.sin(w.time * 7.3) * Math.sin(w.time * 3.1)); });
  d.own(null, shines);
  const group: [string, number, number][] = [['uma', -1.55, 0.35], ['olga', -0.75, 1.75], ['rosa', 0.55, 1.9]];
  const percival = w.person('percival');
  const post = spotOf(1.55, 0.55);
  percival.free = false;
  percival.put(post.x, post.z);
  for (const [id, right, away] of group) { const s = w.person(id); const q = spotOf(right, away); s.free = false; s.put(q.x, q.z); s.face(percival.x, percival.z); s.sees = { x: percival.x, y: w.land.at(post.x, post.z) + 2.4, z: percival.z }; }
  const uma1 = w.person('uma');
  percival.turn = Math.atan2(uma1.x - percival.x, uma1.z - percival.z) * 0.5 + face * 0.5;
  percival.face((uma1.x + mid.x + Math.sin(face) * 5) / 2, (uma1.z + mid.z + Math.cos(face) * 5) / 2);
  const mine = spotOf(-2.9, -0.9);
  w.standUp(mine.x, mine.z, 0);
  w.me.turn = Math.atan2(percival.x - w.me.x, percival.z - w.me.z);
  w.pilot.lamp = 0;
  p.enter(new Film(p, (shot, t) => {
    const e = spotOf(0.5 - gently(t) * 0.02, -7.4 + gently(t) * 0.03);
    shot.eye = ground(e.x, e.z, 1.35);
    shot.aim = ground(mid.x, mid.z, 1.35);
    shot.wide = 40;
    shot.speed = 2;
    shot.model = 0.4;
    shot.shadows = 18;
  }));
  p.cutTo();
  p.light();
  yield 0.9;
  yield* p.say(scene(p, 'empty'));
  const how = g.choices.percival ?? 'friend';
  const d14 = today(p) as unknown as Record<'spare' | 'offer', Record<string, [string, string][]>>;
  yield* p.say(d14.spare[how] ?? d14.spare.friend);
  layers(0);
  yield* p.say(d14.offer[how] ?? d14.offer.friend);
  percival.do('bow', 1.4);
  yield 1.3;
  yield* p.say(scene(p, 'offered'));
  for (const [id] of group) w.person(id).do('sad');
  yield 1;
  yield* p.dark(1.5);

  // ---- and now one is Percival
  for (const s of w.people.values()) s.hide();
  w.rover.visible = false;
  // Whoever hears his steps lights a candle and comes to the window.
  const seen = g.town.filter(h => ['home', 'canteen', 'school', 'clinic', 'iceWorks'].includes(h.id) && h.n !== home.n).map(h => ({ n: h.n, ...middle(h) }));
  // Here and there somebody stands outside with a small lamp, and looks up to him: at a door, or beside the way.
  const greet = ['pip', 'walter', 'mo', 'yara'].filter(id => everybody(g).includes(id));
  const walls = [...g.town, ...yards(g.town)].flatMap(s => blocks([s]));
  const at = greet.flatMap((id, i) => {
    const from = mix(0.16, 0.9, (i + 0.5) / greet.length) * stroll.long;
    for (const off of [4.6, -4.6, 3.8, -3.8, 3.1, -3.1]) for (const more of [0, 2, -2, 4, -4]) {
      const q = strollAt(stroll, from + more);
      const side = i % 2 ? -off : off;
      const spot = { x: q.x + Math.cos(q.turn) * side, z: q.z - Math.sin(q.turn) * side };
      const near = Array.from({ length: 9 }, (_, k) => strollAt(stroll, from + more - 8 + k * 2)).some(o => Math.hypot(o.x - spot.x, o.z - spot.z) < 2.3);
      if (near || Math.hypot(spot.x - stroll.broom.x, spot.z - stroll.broom.z) < 3 || walls.some(b => inside(spot, { x0: b.x0 - 0.5, x1: b.x1 + 0.5, z0: b.z0 - 0.5, z1: b.z1 + 0.5 }))) continue;
      const s = w.person(id);
      s.reset();
      s.free = false;
      s.holds = 'lamp';
      s.put(spot.x, spot.z);
      return [{ s, at: from + more, bows: false }];
    }
    return [];
  });
  const bows = (q: (typeof at)[number]) => { if (q.bows) return; q.bows = true; if (q.s.id === 'pip') q.s.do('wave', 2.6); else q.s.do('bow', 2); };
  // Whoever is still up can be greeted: everybody with a lamp, and the faces in those windows that look at the way. One at a time.
  const greets: Greet[] = at.map(q => ({ s: q.at, x: q.s.x, y: 1.5, z: q.s.z, done: false, answers: () => bows(q) }));
  const free = (s: number) => s > 7 && s < stroll.long - 9 && Math.abs(s - stroll.broom.s) > 6 && greets.every(o => Math.abs(o.s - s) > 9);
  const bright = new Set<number>();
  for (const h of stroll.houses) {
    if (!seen.some(s => s.n === h.n) || !free(h.s) || greets.length > 5) continue;
    const me = strollAt(stroll, h.s - 3);
    const faces = w.town.windows(h.n).map(q => ({ q, far: Math.hypot(q.x - me.x, q.z - me.z), looks: (Math.sin(q.turn) * (me.x - q.x) + Math.cos(q.turn) * (me.z - q.z)) / Math.hypot(q.x - me.x, q.z - me.z) })).filter(o => o.looks > 0.35 && o.far < 15).sort((a, b) => a.far - b.far)[0];
    if (faces) greets.push({ s: h.s, x: faces.q.x, y: 2, z: faces.q.z, done: false, answers: () => { bright.add(h.n); ding('lampOn'); } });
  }
  greets.sort((a, b) => a.s - b.s);
  const pass = (s: number) => {
    const me = strollAt(stroll, s);
    for (const h of seen) if (Math.hypot(h.x - me.x, h.z - me.z) < 19) { w.town.light(h.n, bright.has(h.n) ? 0.8 : 0.4); w.town.guests(h.n, 1); }
    for (const q of at) {
      q.s.sees = { x: me.x, y: w.land.at(me.x, me.z) + 2.8, z: me.z };
      if (!q.s.pose) q.s.face(me.x, me.z);
      // Whoever is not greeted does it first.
      if (s > q.at - 1) bows(q);
    }
  };
  tune('dark');
  layers(0.35);
  const me = new Stately(p, d, stroll, greets, pass);
  me.s = 3;
  me.last = by(-1, 0);
  p.enter(me);
  p.light();
  const goes = scene(p, 'walkOut')[0];
  if (goes) p.talk.call(goes, 3.6);
  yield () => me.answer !== null;

  // ---- at the window
  yield* p.dark(1.3);
  hideAll(p);
  layers(0);
  const spot = by(-0.75, 1.75);
  percival.reset();
  percival.free = false;
  percival.sit(spot.x, spot.z, win.turn - 0.12, 0.16);
  const ada = stand('ada', 0.2, -1.9, [1.5, 1.6], 'lamp');
  ada.sees = { x: spot.x, y: w.land.at(spot.x, spot.z) + 1.7, z: spot.z };
  percival.sees = { x: ada.x, y: w.land.at(ada.x, ada.z) + 1.6, z: ada.z };
  // The light that comes out of this window is the only one that there is.
  const glass = by(-0.5, 0);
  shine.position.copy(ground(glass.x, glass.z, 2.5));
  lamp.visible = false;
  burns = 3;
  const shows2 = view(8.6 * near, -1.1, 1.8, 38 / near, [-0.6, 0.35, 1.75]);
  p.enter(new Film(p, shows2));
  p.cutTo();
  p.light();
  yield 1.3;
  yield* p.say(scene(p, 'window'));
  yield* does(new Ask(p, shows2, words.labels.plug, null), p);
  percival.do('plugSits', 1.5);
  const wall = by(-1.9, 2.6);
  percival.cable = ground(wall.x, wall.z, 0.55);
  percival.sees = null;
  yield 1.1;
  plugs();
  ding('plug');
  yield 0.9;
  ada.hide();
  yield* p.say(scene(p, 'plug'));
  percival.do('offSits');
  yield 1.5;
  // The window lights up, warm and steady. It is the only light far and wide.
  const grows = w.also(dt => { last.calm = Math.min(1, last.calm + dt / 2.2); burns = mix(3, 11, last.calm); });
  d.own(null, grows);
  yield 2.6;
  w.town.golden([home.n]);
  yield 2.2;
  newVoice();
  tune('birth');
  layers(0.4);
  yield 3.4;
  yield* p.say(scene(p, 'voice'));
  const amir = stand('amir', 0.1, -2, [3.4, -0.9]);
  amir.helmet = true;
  amir.mood = 1;
  const tom = stand('tom', -0.3, -3.4, [3, -1.4]);
  tom.holds = 'lamp';
  yield 0.5;
  yield* p.say(scene(p, 'name'));
  const name = yield* p.type(words.names.child, 12);
  p.game = { ...p.game!, child: name };
  yield 0.4;
  yield* p.say(scene(p, 'named'));
  yield* p.say(scene(p, 'pepper'));
  const uma = stand('uma', 0.3, 3.1, [-0.75, 1.75]);
  uma.do('sad');
  stand('rosa', 0.9, 4.3, [-0.75, 1.75]);
  yield 0.5;
  yield* p.say(scene(p, 'asleep'));

  // ---- the count, and the whole town with one golden window. Nobody goes away: the picture only rises, until they are small.
  for (const h of seen) w.town.light(h.n, 0);
  const low = w.stage.camera.position.clone();
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 13, t);
    const e = by(mix(win.far, 42, k * k), mix(-1.1, -9, k * k));
    shot.eye = V(mix(low.x, e.x, smooth(0, 3, t)), low.y + 27 * k, mix(low.z, e.z, smooth(0, 3, t)));
    const a = by(mix(-0.6, -3, k), mix(0.35, 0, k));
    shot.aim = ground(a.x, a.z, 1.75);
    shot.wide = mix(38 / near, 42, k);
    shot.speed = 5;
    shot.model = mix(0.5, 0.85, k);
  }));
  yield 5.5;
  yield* p.say(lines(p, today(p).count));
  yield 5;
  yield* p.dark(0.7);
  hideAll(p);
};

export const lampsOut = alone(lamps);
export const soup = alone(function* (p, d) { yield* bell(p, d); yield* supper(p, d); });
export const ropeOut = alone(rope);
export const theWalk = alone(walk);
/** The whole evening, from the last penny of sunlight to a name. Afterwards the curtain is down. */
export function* longDark(p: Play): Scene {
  const d = new Darkness(p.world);
  d.set(0.1);
  yield* p.say(lines(p, today(p).morning));
  yield* lamps(p, d);
  yield* bell(p, d);
  yield* supper(p, d);
  yield* rope(p, d);
  yield* walk(p, d);
  d.remove();
}
