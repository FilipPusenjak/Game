// The way from supper to the ship, on the one evening when one could fly home. Everybody says good night a little too
// long, and gives something along. Then eleven steps up, and below one window after the other is lit.
import type { Scene } from '../../flow';
import { Climbing } from '../../modes/climbing';
import { Walking, type Thing } from '../../modes/walking';
import { ding } from '../../music';
import type { Play } from '../../play';
import { PAD } from '../../rules/land';
import { roomNear, walkTo, type Steps, type Walker } from '../../rules/walk';
import { makeLadder, Pile } from '../../scene/gifts';
import { Props } from '../../scene/props';
import { V } from '../../world';
import { CAMP, everybody, houseOf } from '../home';
import { goal, nameOf, scene, today, words } from '../words';
import { front, pathOf, sight } from './along';

/** What each of them has in their hands, from the door of the Golden Nose to the foot of the ladder. */
const GIFTS: [string, string | null][] = [
  ['tom', 'soup'], ['ben', 'plate'], ['noor', 'paper'], ['ada', 'pills'], ['jun', 'radio'], ['olga', 'bell'], ['salma', 'cap'], ['nadia', 'blanket'], ['uma', 'screw'], ['rosa', 'beans'],
  ['percival', 'pan'], ['biscuit', 'stone'],
];
export const KINDS = GIFTS.map(([, kind]) => kind!);
const STEPS = 11;
const EACH = 1.06;
const FIRST = 0.35;

/** Where the ladder stands at the ship: beside the door, on the side from which one sees the town. */
export function ladderAt(p: Play) {
  const { f } = p.world;
  const view = Math.atan2(-22 - f.x, 2 - f.z);
  const turn = view + 1.36;
  return { turn, view, x: f.x + Math.sin(turn) * 3.38, z: f.z + Math.cos(turn) * 3.38, foot: { x: f.x + Math.sin(turn) * 3.95, z: f.z + Math.cos(turn) * 3.95 } };
}
/** The ladder is at the ship for as long as this part of the evening lasts. */
export function putLadder(p: Play, set: Props) {
  const l = ladderAt(p);
  const y = p.world.land.at(l.x, l.z);
  const mesh = set.add(makeLadder(STEPS, EACH, FIRST), l.x, y, l.z, l.turn);
  return { ...l, y, door: y + (mesh.userData.door as number), mesh };
}

export function* goodNight(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark();
  const set = new Props(w);
  const night = (today(p).goodnight ?? {}) as Record<string, [string, string]>;
  w.ship.visible = true;
  w.landShip(CAMP.ship.x, CAMP.ship.z);
  const ladder = putLadder(p, set);
  w.rover.visible = false;
  w.hour(20.7);
  const house = houseOf(g, 'canteen');
  const door = house ? front(w.town.door(house.n)) : { x: -44, z: 14, turn: -1.6 };
  // One comes out of the warm room, and everybody is already outside by chance.
  const from = { x: door.x + Math.sin(door.turn) * 1.5, z: door.z + Math.cos(door.turn) * 1.5 };
  for (const s of w.people.values()) s.hide();
  const way = pathOf(p, door.turn, from, { x: PAD.x + 21, z: PAD.z - 12 }, ladder.foot);
  const here = GIFTS.filter(([id]) => id === 'percival' || id === 'biscuit' || everybody(g).includes(id));
  const open = new Map<string, string | null>(here);
  here.forEach(([id], i) => {
    const q = way.on(8 + ((way.long - 15) * i) / Math.max(1, here.length - 1));
    const side = i % 2 ? 1 : -1;
    const s = w.person(id);
    const at = id === 'biscuit' ? { x: ladder.foot.x + Math.cos(ladder.turn) * 2.4, z: ladder.foot.z - Math.sin(ladder.turn) * 2.4 } : roomNear(w.openLand, q.x + Math.cos(q.turn) * side * 1.9, q.z - Math.sin(q.turn) * side * 1.9);
    s.put(at.x, at.z, q.turn + Math.PI + side * 0.5);
    s.free = false;
    s.mood = 0.2;
    s.holds = id === 'percival' || id === 'biscuit' ? null : 'lamp';
  });
  // All others stand about in twos and threes further off, and look at everything but the ship.
  everybody(g).filter(id => !open.has(id)).forEach((id, i) => {
    const q = way.on(14 + ((way.long - 34) * (i % 7)) / 6);
    const side = i % 2 ? 1 : -1;
    const at = roomNear(w.openLand, q.x + Math.cos(q.turn) * side * (6.5 + (i % 3) * 1.7), q.z - Math.sin(q.turn) * side * (6.5 + (i % 3) * 1.7));
    const s = w.person(id);
    s.put(at.x, at.z, i * 1.7);
    s.free = false;
    s.holds = i % 2 ? 'lamp' : null;
  });
  const houses = g.town.filter(s => s.id !== 'solarField').sort((a, b) => a.n - b.n);
  for (const s of houses) w.town.light(s.n, house && s.n === house.n ? 1 : 0);
  w.shipLight(0);
  const pile = new Pile(w, set);
  // One looks down the street, where the first of them stands, and not at the next wall.
  const ahead = way.on(11);
  w.standUp(from.x, from.z, sight(p, from, Math.atan2(ahead.x - from.x, ahead.z - from.z) + Math.PI, 8.6, 3.2).turn + Math.PI);
  p.light();

  // ---------- the way ----------

  let next = 0;
  const give = (id: string) => {
    const s = w.person(id);
    const kind = open.get(id);
    open.delete(id);
    if (kind) pile.take(kind, V(s.x, s.model.position.y + 1.4, s.z));
    if (night[id]) p.talk.call([night[id][0], night[id][1]], 4.6);
    ding('tap');
    next = w.time + 2.2;
    s.face(w.me.x, w.me.z);
    s.holds = id === 'percival' || id === 'biscuit' ? null : 'lamp';
    s.do(id === 'salma' ? 'wave' : 'give', 1.6);
    p.later(5, () => { if (s.model.visible) s.do(id === 'salma' || id === 'nadia' ? 'wave' : '', 4); });
  };
  const things = (): Thing[] => [
    ...[...open.keys()].map(id => { const s = w.person(id); return { id, x: s.x, z: s.z, r: 3.6, says: `Good night, ${nameOf(id)}` }; }),
    { id: 'up', ...ladder.foot, r: 2.5, high: 5, lamp: 'orange' as const, says: words.labels.up },
  ];
  const near = new Map<string, number>();
  let to: { id: string; go: (m: Walker) => Steps } | null = null;
  const walk = new Walking(p, {
    goal: goal(p, 'night'), noBuild: true, talk: false, lamp: false, things,
    use: id => { if (id === 'up') return false; give(id); return true; },
    more: me => {
      w.pilot.lamp = 0.45;
      // Whoever runs past gets it thrown after them.
      for (const id of [...open.keys()]) {
        const s = w.person(id);
        const d = Math.hypot(s.x - me.x, s.z - me.z);
        const least = Math.min(near.get(id) ?? 99, d);
        near.set(id, least);
        if (d < 9) s.turn = Math.atan2(me.x - s.x, me.z - s.z);
        if (least < 4.2 && d > least + 1.8 && w.time > next) give(id);
      }
      if (open.size < 2 || Math.hypot(me.x - ladder.x, me.z - ladder.z) < 15) walk.trip.goal = goal(p, 'ladder');
    },
    pilot: p.robot ? me => {
      const id = [...open.keys()][0] ?? 'up';
      const at = id === 'up' ? ladder.foot : w.person(id);
      if (to?.id !== id) to = { id, go: walkTo({ x: at.x, z: at.z }, w.openLand, { close: 1.8 }) };
      return to.go(me);
    } : undefined,
  });
  yield* p.play(walk);

  // ---------- the ladder ----------

  p.talk.clear();
  const kids = scene(p, 'children');
  pile.lift();
  // Everybody is suddenly on the way home, and looks back at every second step.
  const doors = houses.filter(s => s.id === 'home').map(s => w.town.door(s.n));
  [...w.people.values()].filter(s => s.model.visible && s.id !== 'biscuit' && s.id !== 'percival').forEach((s, i) => p.later(0.6 + i * 0.12, () => {
    const d = doors[i % Math.max(1, doors.length)];
    if (d) s.go(d.x + Math.sin(i) * 1.5, d.z + Math.cos(i) * 1.5, () => s.hide());
  }));
  w.hour(21.1, 6);
  yield* p.play(new Climbing(p, {
    x: ladder.foot.x, z: ladder.foot.z, turn: ladder.turn + Math.PI, steps: STEPS, each: EACH, y: ladder.y + 0.1, view: ladder.view, goal: goal(p, 'ladder'),
    step: n => {
      for (const [i, s] of houses.entries()) if (i >= ((n - 1) / STEPS) * houses.length && i < (n / STEPS) * houses.length) w.town.light(s.n, 1);
      ding('lampOn');
      const line = kids[[3, 5, 7].indexOf(n)];
      if (line) p.talk.call(line, 3.4);
    },
  }));
  yield 0.5;
  yield* p.dark();
  p.talk.clear();
  set.remove();
  w.pilot.carries = false;
}
