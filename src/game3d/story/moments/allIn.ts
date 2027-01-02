// The way home through one's own town, where people talk to one another and not to the pilot. Then Uma counts for the last time.
import type { Line, Scene } from '../../flow';
import * as THREE from 'three';
import { Film, type Shot } from '../../modes/mode';
import { Press } from '../../modes/press';
import { ding as sound, layers, tune } from '../../music';
import type { Play } from '../../play';
import { golden, monthOf, peopleOf } from '../../rules/game';
import { PAD } from '../../rules/land';
import { luck, mix, smooth } from '../../rules/noise';
import { middle } from '../../rules/town';
import { heightAt, roomNear } from '../../rules/walk';
import { Props } from '../../scene/props';
import { GATE } from '../../scene/sign';
import { Threads } from '../../scene/veil';
import { speak } from '../../sound';
import { V } from '../../world';
import { bed, CAMP, done, everybody, houseOf, parkRover } from '../home';
import { roam, type Deed } from '../roam';
import { fill, lines, today, words } from '../words';
import { front, pathOf, sight } from './along';

interface Told { id: string; if?: string; says: Line[] }
/** Who stands beside the way, in this order, what they talk about, and who walks up to them: Vane with Percival, or the new pilot. */
const STOPS: { who: string[]; talks: string[]; comes?: 'vane' | 'young' }[] = [
  { who: ['pip'], talks: ['mars'], comes: 'young' },
  { who: ['olga', 'jun'], talks: ['hook', 'jun'], comes: 'vane' },
  { who: ['salma', 'biscuit', 'child'], talks: ['stones'] },
  { who: ['mo', 'clem'], talks: ['eleven', 'bees'], comes: 'young' },
  { who: ['rosa', 'ben'], talks: ['suitcase'], comes: 'vane' },
  { who: ['noor', 'sten'], talks: ['theory'] },
  { who: ['tom'], talks: ['pepper'], comes: 'vane' },
  { who: ['nadia'], talks: ['nadia'], comes: 'young' },
  { who: ['grace', 'ada'], talks: ['ada'] },
  { who: [], talks: ['street'], comes: 'vane' },
];
const GROUPS = { vane: ['vane', 'percival'], young: ['young'] };

export function* walkHome(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark();
  tune('home');
  layers(1);
  const { light } = bed(p);
  const b = front(bed(p));
  const door = { x: b.x + Math.sin(b.turn) * 0.6, z: b.z + Math.cos(b.turn) * 0.6 };
  const house = houseOf(g, 'canteen');
  const pot = house ? front(w.town.door(house.n)) : { x: -44, z: 14, turn: -1.6 };
  // In through the gate, and past the kitchen if that is not too far round.
  const from = { x: GATE.x - 9.5, z: GATE.z + 1 };
  const gate = { x: GATE.x + 1.5, z: GATE.z };
  const [round, straight] = [pathOf(p, 1.6, from, gate, { x: pot.x + Math.sin(pot.turn) * 3.4, z: pot.z + Math.cos(pot.turn) * 3.4 }, door), pathOf(p, 1.6, from, gate, door)];
  const way = round.long < Math.max(straight.long * 1.6, 130) ? round : straight;
  for (const s of g.town) w.town.light(s.n, s.id === 'home' || s.id === 'shipHouse' ? 0 : null);
  light(0);
  w.person('percival').cable = null;
  const all = [...everybody(g), 'vane', 'percival', 'young', 'biscuit', 'child'];
  for (const s of w.people.values()) { s.hide(); s.sees = null; s.holds = null; s.do(''); }
  w.person('vane').mood = 0.6;

  // ---------- who stands where ----------

  const told = new Map((words.walkHome as unknown as Told[]).map(t => [t.id, t.says.map(([who, text]): Line => [who, fill(g, text)])]));
  const first = 8;
  const gaps = Math.max(5.2, (way.long - first - 9) / (STOPS.length - 1));
  const floor = w.openLand;
  const over = (q: { x: number; z: number }) => Math.max(0, heightAt(floor, q.x, q.z) - w.land.at(q.x, q.z));
  /** How bad it would be to stand and listen here: on a tunnel, or with a wall between the camera and the street. */
  const bad = (d: number, side: number) => {
    const [q, c] = [way.on(d - 0.5), way.beside(d, side)];
    const to = way.on(d);
    let much = (over(q) + over(way.on(d + 1)) + over(way.on(d - 2))) * 1.5 + over(c) * 2 + Math.hypot(c.x - to.x - Math.cos(to.turn) * side, c.z - to.z + Math.sin(to.turn) * side);
    for (const far of [3, 5, 7.5]) much += over({ x: q.x - Math.sin(q.turn) * far, z: q.z - Math.cos(q.turn) * far }) > 1.6 ? 1 : 0;
    return much;
  };
  const stops = STOPS.map((s, i) => {
    // About as far apart as the street allows, each where there is room.
    let best = { d: 0, side: 1, costs: Infinity };
    for (let k = -5; k <= 5; k++) for (const side of i % 2 ? [3.1, -3.1] : [-3.1, 3.1]) {
      const d = Math.min(way.long - 5, first + (i + (i ? k * 0.09 : 0)) * gaps);
      const costs = bad(d, side) + Math.abs(k) * 0.1 + (side > 0 === !!(i % 2) ? 0 : 0.4);
      if (costs < best.costs) best = { d, side, costs };
    }
    const { d } = best;
    const c = way.beside(d, best.side);
    const ids = s.who.filter(id => all.includes(id));
    return { ...s, who: ids, d, c, over: false };
  });
  const around = (c: { x: number; z: number; turn: number }, k: number, n: number) => { const a = c.turn + 0.6 + (k / n) * Math.PI * 2; return { x: c.x + Math.sin(a) * 1.25, z: c.z + Math.cos(a) * 1.25, turn: a + Math.PI }; };
  const size = (s: (typeof stops)[number]) => s.who.length + (s.comes ? GROUPS[s.comes].length : 0);
  for (const s of stops) s.who.forEach((id, k) => {
    const q = around(s.c, k, Math.max(2, size(s)));
    const x = w.person(id);
    x.put(q.x, q.z, q.turn);
    x.free = false;
    x.holds = k === 0 && id !== 'biscuit' ? 'lamp' : null;
  });
  w.person('ben').sees = null;
  // All others are about as on every evening.
  const busy = new Set(stops.flatMap(s => s.who));
  const doors = g.town.filter(s => s.id === 'home').map(s => front(w.town.door(s.n)));
  everybody(g).filter(id => !busy.has(id)).forEach((id, i) => {
    const d = doors[(i * 2) % Math.max(1, doors.length)] ?? pot;
    const s = w.person(id);
    s.put(d.x + Math.sin(d.turn + (i % 3) - 1) * 3, d.z + Math.cos(d.turn + (i % 3) - 1) * 3, i);
    s.free = true;
  });
  // Lamp posts outside the town, where nothing else shines, and so far aside that the camera never looks round one.
  const steps = Array.from({ length: Math.ceil(way.long / 2) }, (_, i) => way.on(i * 2));
  const places = Array.from({ length: Math.floor(way.long / 9) }, (_, i) => way.beside(9 + i * 9, i % 2 ? -6.8 : 6.8)).filter(q => steps.every(s => Math.hypot(s.x - q.x, s.z - q.z) > 5.8) && g.town.every(s => Math.hypot(middle(s).x - q.x, middle(s).z - q.z) > 11));
  w.town.posts(places.filter((q, i) => Math.hypot(q.x - GATE.x, q.z - GATE.z) > 14 && !stops.some(s => Math.hypot(s.c.x - q.x, s.c.z - q.z) < 4.5) && !places.slice(0, i).some(o => Math.hypot(o.x - q.x, o.z - q.z) < 6)), '#ffb45e');

  // Two small groups go the same way as the pilot, from one talk to the next.
  const walkers = (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map(name => {
    const ids = GROUPS[name];
    const mine = stops.filter(s => s.comes === name);
    ids.forEach((id, k) => {
      const s = w.person(id);
      const q = way.beside(name === 'vane' ? 4 : 2, (name === 'vane' ? 1 : -1) * (0.9 + k * 1.3));
      s.put(q.x, q.z, q.turn);
      s.free = false;
      s.holds = id === 'percival' ? 'suitcase' : id === 'young' ? 'bowl' : null;
      s.speed = 3;
    });
    return { name, ids, mine, at: null as (typeof stops)[number] | null, arrived: 0 };
  });
  const walkOn = (x: (typeof walkers)[number]) => {
    const next = x.mine.find(s => !s.over);
    x.at = next ?? null;
    x.arrived = 0;
    if (!next) {
      // In the end they stand before the door and look at the street.
      x.ids.forEach(id => w.person(id).do('look', 9));
      return;
    }
    const n = size(next);
    x.ids.forEach((id, k) => { const q = around(next.c, next.who.length + k, Math.max(2, n)); w.person(id).go(q.x, q.z, () => { w.person(id).turn = q.turn; x.arrived++; }); });
  };
  walkers.forEach(walkOn);

  let speaks: (typeof stops)[number] | null = null;
  const talk = function* (s: (typeof stops)[number]): Scene {
    speaks = s;
    for (const id of s.talks) for (const l of told.get(id) ?? []) {
      const who = w.person(l[0]);
      const long = 1.5 + l[1].length * 0.042;
      p.talk.call(l, long);
      who.talks = long;
      for (const other of [...s.who, ...(s.comes ? GROUPS[s.comes] : [])]) if (other !== l[0]) { const o = w.person(other); o.eyesOn = who; o.do('listen', long + 0.4); } else who.do('');
      yield long + 0.3;
    }
    s.over = true;
    speaks = null;
    const x = walkers.find(q => q.at === s);
    if (x) walkOn(x);
  };
  let far = 0;
  // The orange lamp waits where somebody is talking, and goes on when they are done. So whoever follows it meets everybody.
  let lamp = 10;
  let waits = 0;
  let began = 0;
  const notice = (me: { x: number; z: number }, dt: number) => {
    const next = stops.find(s => !s.over);
    lamp = Math.min(way.long, Math.max(lamp, Math.min(lamp + dt * 9, far + 13, next ? next.d + 2 : way.long)));
    // How far along one is. Only forwards, and never for more than a few metres at once, for the street may come back to where it was.
    for (let d = far; d < Math.min(way.long, far + 12); d += 0.7) { const q = way.on(d); if (Math.hypot(q.x - me.x, q.z - me.z) < 5.5) far = Math.max(far, d); }
    // At first one only reads what stands over the gate.
    began += dt;
    if (speaks || began < 2.8) return;
    for (const s of stops) {
      if (s.over) continue;
      const x = walkers.find(q => q.at === s);
      const d = Math.hypot(s.c.x - me.x, s.c.z - me.z);
      // Nobody waits long for the others: they can talk while they come.
      if (d < 9 && s === next) waits += dt;
      const ready = !s.comes || (x && x.arrived >= x.ids.length) || waits > 5;
      if (ready && d < 9) { waits = 0; p.aside(talk(s)); return; }
      // Whoever runs past does not hear it. The others go on all the same.
      if (far > s.d + 13) { s.over = true; if (x) walkOn(x); }
    }
  };
  w.hour(18.2);
  w.hour(18.75, 110);
  w.standUp(from.x, from.z, way.on(1).turn);
  // Its lamps would make day out of this evening. So it looks at the ship.
  parkRover(p, CAMP.rover, Math.atan2(PAD.x - CAMP.rover.x, PAD.z - CAMP.rover.z));
  p.light();
  // The orange lamp goes ahead along the street, or one would take the short way round the town and meet nobody.
  const home: Deed = { id: 'home', x: b.x, z: b.z, r: 2.8, high: 6.5, says: words.labels.goIn, last: true, go: function* () { yield 0; } };
  yield* roam(p, {
    goal: today(p).goals.home, alone: true, slow: 0.64, lamp: false, more: notice,
    deeds: () => {
      if (lamp > way.long - 6) return [{ ...home, lamp: 'orange' }];
      const q = way.on(lamp);
      return [home, { ...home, id: 'street', x: q.x, z: q.z, high: 4.6, lamp: 'orange', sign: true }];
    },
  });

  // ---------- one's own door ----------

  p.talk.clear();
  for (const s of stops) s.over = true;
  w.standUp(b.x + Math.sin(b.turn) * 0.5, b.z + Math.cos(b.turn) * 0.5, b.turn + Math.PI);
  const ground = w.land.at(b.x, b.z);
  const { turn: a, up } = sight(p, door, b.turn + 0.5, 8.6, 2.3, 2);
  p.enter(new Film(p, (shot, t) => {
    shot.eye = w.ground(b.x + Math.sin(a) * (7.5 + t * 0.5), b.z + Math.cos(a) * (7.5 + t * 0.5), up);
    shot.aim = V(b.x - Math.sin(b.turn) * 1.5, ground + 2.3, b.z - Math.cos(b.turn) * 1.5);
    shot.wide = 46;
    shot.speed = 3;
    shot.model = 0.3;
    shot.shadows = 30;
  }, () => ({ wind: 0.05 })));
  yield 2.3;
}

// ---------- the last count ----------

export function* allIn(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark();
  p.talk.clear();
  w.town.posts([]);
  w.pilot.visible = false;
  w.rover.visible = false;
  for (const s of w.people.values()) if (s.id !== 'uma') s.hide();
  const set = new Props(w);
  const { light } = bed(p);
  const last = front(bed(p));
  const count = today(p).count as unknown as { homes: string[]; child: Line[]; vane: Line[]; young: Line[] };
  const houses = g.town.filter(s => s.id !== 'solarField' && s.id !== 'shipHouse').sort((a, b) => a.n - b.n);
  const homes = houses.filter(s => s.id === 'home');
  const others = houses.filter(s => s.id !== 'home' && s.id !== 'canteen');
  for (const s of g.town) w.town.light(s.n, 0);
  light(0);
  // It is so dark that one sees every single window that is lit.
  w.town.yardLight = 0;
  w.town.charge(0);
  set.back(() => { w.town.yardLight = null; w.town.charge(1); for (const s of g.town) w.town.light(s.n, null); light(null); p.caption = null; });
  const flare = set.add(new THREE.PointLight('#ffb45e', 0, 26, 1.1));
  set.also(dt => { flare.intensity *= Math.exp(-dt * 2.4); });
  w.hour(20.6);
  // She stands on the side of the landing ring, where one sees all of them, and holds up her lamp.
  const mid = middle(homes[0] ?? houses[0]);
  const c = homes.reduce((n, s) => { const m = middle(s); return { x: n.x + m.x / homes.length, z: n.z + m.z / homes.length }; }, homes.length ? { x: 0, z: 0 } : mid);
  const reach = Math.max(14, ...homes.map(s => { const m = middle(s); return Math.hypot(m.x - c.x, m.z - c.z); }));
  const view = Math.atan2(-58 - c.x, 18 - c.z);
  const on = { x: c.x + Math.sin(view) * (reach + 15), z: c.z + Math.cos(view) * (reach + 15) };
  const uma = w.person('uma');
  uma.put(on.x, on.z, view + Math.PI);
  uma.free = false;
  uma.holds = 'lamp';
  uma.do('');
  uma.sees = null;
  const back = (out: number, side: number, high: number) => w.ground(on.x + Math.sin(view) * out + Math.cos(view) * side, on.z + Math.cos(view) * out - Math.sin(view) * side, high);
  const LONG = 3 + homes.length * 1.15;
  const crane = (shot: Shot, t: number) => {
    const k = smooth(1.4, 7.5, t) * 0.8 + smooth(6, LONG + 4, t) * 0.2;
    shot.eye = back(mix(4.6, 15, k), mix(1.5, 4, k), mix(2.5, 26, k));
    shot.aim = V(mix(on.x, c.x, mix(0.5, 1, k)), w.land.at(c.x, c.z) + mix(2.4, 1, k), mix(on.z, c.z, mix(0.5, 1, k)));
    shot.wide = 46;
    shot.speed = 3;
    shot.model = mix(0.3, 0.75, k);
    shot.shadows = 60;
  };
  p.enter(new Film(p, crane, () => ({ wind: 0.05 })));
  p.cutTo();
  tune('night');
  layers(0.5);
  p.light();
  yield 3.6;
  const says = (text: string) => { p.caption = { big: text, small: '', low: true }; speak('uma', text); };
  /** A window is lit, and for a moment the whole street before it. */
  const lit = (s: (typeof houses)[number]) => {
    const m = middle(s);
    const c = Math.hypot(on.x - m.x, on.z - m.z) || 1;
    uma.sees = V(m.x, 2, m.z);
    w.town.light(s.n, 1);
    flare.position.set(m.x + ((on.x - m.x) / c) * 5, w.land.at(m.x, m.z) + 5, m.z + ((on.z - m.z) / c) * 5);
    flare.intensity = 90;
    sound('ding', { loud: 0.4 });
  };
  for (const [i, s] of homes.entries()) {
    lit(s);
    says(count.homes[i === homes.length - 1 ? count.homes.length - 1 : Math.min(i, count.homes.length - 2)]);
    yield i < 2 ? 1.4 : 1;
  }
  yield 0.3;
  // The small one sleeps, one has a good coat, and one still eats.
  const canteen = houseOf(g, 'canteen');
  for (const [k, l] of [count.child, count.vane, count.young].entries()) {
    const s = k === 2 ? canteen : others[k];
    if (s) lit(s);
    for (const x of lines(p, l)) says(x[1]);
    yield 2;
  }
  p.caption = null;
  for (const s of others) w.town.light(s.n, 1);
  w.town.yardLight = 0.5;
  w.town.charge(1);
  yield 1.3;

  // ---------- one window is still dark ----------

  const own = { x: last.x - Math.sin(last.turn) * 3, z: last.z - Math.cos(last.turn) * 3 };
  uma.sees = V(own.x, 4, own.z);
  const { turn: a, up } = sight(p, own, last.turn + 0.55, 24, 3.4, 7, 4.4);
  // She comes along with her lamp, and waits under it.
  const under = roomNear(w.openLand, own.x + Math.sin(a + 0.42) * 10.5, own.z + Math.cos(a + 0.42) * 10.5);
  uma.put(under.x, under.z, 0);
  uma.face(own.x, own.z);
  const near = (shot: Shot, t: number) => {
    const d = 24 - Math.min(5, t * 0.55);
    shot.eye = w.ground(own.x + Math.sin(a) * d, own.z + Math.cos(a) * d, up);
    shot.aim = V(own.x, w.land.at(own.x, own.z) + 4.4, own.z);
    shot.wide = 44;
    shot.speed = 30;
    shot.model = 0.5;
    shot.shadows = 40;
  };
  p.talk.clear();
  p.enter(new Film(p, near, () => ({ wind: 0.04 })));
  p.cutTo();
  yield 2.2;
  // Nobody else can put this one on.
  let t0 = 0;
  yield* p.play(new Press(p, { says: words.labels.window, camera: (shot, t) => { t0 = 2.2 + t; near(shot, t0); }, step: () => ({ wind: 0.04 }) }));
  light(1);
  sound('ding', { loud: 0.7 });
  flare.position.set(own.x + Math.sin(a) * 6, w.land.at(own.x, own.z) + 6, own.z + Math.cos(a) * 6);
  flare.intensity = 60;
  p.enter(new Film(p, (shot, t) => near(shot, t0 + t), () => ({ wind: 0.04 })));
  yield 1;
  uma.do('wave', 1.4);
  yield 1.9;

  // ---------- all in ----------

  layers(1);
  w.town.yardLight = null;
  uma.put(on.x, on.z, view + Math.PI);
  uma.sees = null;
  uma.do('');
  const low = (shot: Shot, t: number) => {
    const k = smooth(3.4, 14, t);
    shot.eye = back(mix(6.2, 17, k), mix(-1.9, -4, k), mix(2.2, 15, k));
    shot.aim = V(mix(on.x, c.x, 0.55), w.land.at(c.x, c.z) + 3.2, mix(on.z, c.z, 0.55));
    shot.wide = 48;
    shot.speed = t < 0.1 ? 30 : 2;
    shot.model = 0.3;
    shot.shadows = 60;
  };
  // The ground lets its breath out, slowly, between the houses.
  const roll = luck(g.seed + 5);
  let breath = -1;
  const cracks = Array.from({ length: 30 }, (_, i) => {
    // Some of them are close to where she stands.
    const here = i < 11;
    const a = here ? view + Math.PI + (roll() - 0.5) * 2.4 : roll() * 6.283;
    const r = here ? 4 + roll() * 13 : (0.25 + 0.75 * roll()) * (reach + 7);
    const m = here ? on : c;
    return { x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r, at: (1 - i / 30) * 2, much: 0 };
  });
  const sand = new Threads(w.land, c, 220, '#ffcf9a');
  w.scene.add(sand.mesh);
  set.back(() => sand.remove());
  const blows = V(Math.sin(view + 0.5) * 7, 0, Math.cos(view + 0.5) * 7);
  p.enter(new Film(p, low, (_, dt) => {
    if (breath < 0) return { wind: 0.04 };
    breath += dt;
    const all = smooth(0, 1.8, breath) * (1 - smooth(4, 7, breath));
    sand.move(dt, w.time, { at: V(c.x, 0, c.z), half: V(reach + 30, 5, reach + 30), wind: blows, much: all * 0.5 }, 0.85);
    for (const q of cracks) {
      q.much += dt * all * 7;
      if (breath < q.at || q.much < 1) continue;
      q.much -= 1;
      w.dust.puff({ at: V(q.x, w.land.at(q.x, q.z) + 0.4, q.z), speed: V((roll() - 0.5) * 0.5, 2.1 + roll(), (roll() - 0.5) * 0.5), n: 2, spread: 2.2, size: 1.9, grows: 3.6, life: 4.6, a: 0.045, lit: 0.5, color: '#ffc896', drag: 0.35 });
    }
    return { wind: 0.04 + all * 0.5 };
  }));
  p.cutTo();
  yield 1.5;
  const end = today(p).scenes.allIn[0];
  if (end) p.talk.call(end, 2.6);
  yield 2.9;
  uma.holds = null;
  sound('tap', { loud: 0.5 });
  yield 1;
  breath = 0;
  yield 6.2;
  yield* p.dark(0.6);
  // A little longer in the dark than one expects.
  yield 2.6;
  p.talk.clear();
  set.remove();
}

// ---------- what became of everybody ----------

interface Row { id: string; name: string; all: string; [when: string]: string }
/** Which face belongs to a household, or to a thing. */
const FACES: Record<string, string> = { haddads: 'nadia', quartet: 'bo', lindqvists: 'pip', football: 'mo', bees: 'clem', night: 'grace', engineers: 'walter', you: 'pilot' };
export function fates(p: Play) {
  const g = p.game!;
  const last = words.last as unknown as { title: string; text: string; buttons: { stay: string; again: string }; rows: Row[] };
  const gold = golden(g);
  const is = (r: Row): string | undefined => {
    if (gold.includes(g.homes[r.id] ?? -1) && r.golden) return r.golden;
    if (r.hens && (g.choices.thrown === 'hens' ? g.wishes.includes('hens') || g.wishes.includes('thrown') : true)) return r.hens;
    if (r.later && g.choices.tom === 'later') return r.later;
    if (r.aunt && g.wishes.includes('aunt')) return r.aunt;
    if (r.fetched && g.choices.thrown === r.id) return g.wishes.includes('thrown') ? r.fetched : r.left;
    if (r.won && g.choices.race === 'won') return r.won;
    return r.all;
  };
  const people = last.rows.map(r => ({ who: FACES[r.id] ?? r.id, name: fill(g, r.name), text: fill(g, is(r) ?? r.all) }));
  const homes = g.town.filter(s => s.id === 'home');
  const stars = Object.values(g.stars).reduce((n, x) => n + x, 0);
  const n = (x: number, one: string, many: string) => ({ n: String(x), of: x === 1 ? one : many });
  return {
    title: fill(g, last.title), text: last.text, buttons: last.buttons,
    fates: { people, numbers: [n(peopleOf(g) + 2, 'person', 'people, all in'), n(monthOf(g), 'month', 'months'), n(g.town.length, 'building', 'buildings'), n(homes.filter(s => gold.includes(s.n)).length, 'golden house', 'golden houses'), ...(stars ? [n(stars, 'star', 'stars')] : []), n(1, 'missed window', 'missed windows')] },
  };
}
/** The next morning, with the town behind it. */
export function* lastPage(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  done(p);
  const doors = g.town.filter(s => s.id !== 'solarField').map(s => front(w.town.door(s.n)));
  for (const s of w.people.values()) { s.hide(); s.sees = null; s.holds = null; s.do(''); }
  [...everybody(g), 'biscuit'].forEach((id, i) => {
    const s = w.person(id);
    const d = doors[(i * 5) % doors.length];
    s.put(d.x + Math.sin(d.turn + (i % 3) - 1) * 2.6, d.z + Math.cos(d.turn + (i % 3) - 1) * 2.6, i);
    s.free = true;
  });
  w.hour(7.4);
  w.hour(8.6, 60);
  tune('home');
  layers(1);
  p.enter(new Film(p, (shot, t) => {
    const a = -1.15 + t * 0.022;
    shot.eye = w.ground(-18 + Math.sin(a) * 74, 6 + Math.cos(a) * 74, 24);
    shot.aim = V(-18, 3, 4);
    shot.wide = 42;
    shot.speed = 2;
    shot.model = 0.9;
    shot.shadows = 70;
  }, () => ({ wind: 0.04 })));
  p.cutTo();
  p.light();
  yield 2.4;
  const f = fates(p);
  const how: string = yield* p.show({ title: f.title, text: f.text, fates: f.fates, buttons: [{ id: 'stay', label: f.buttons.stay }, { id: 'again', label: f.buttons.again, quiet: true }] });
  if (how === 'again') { p.toTitle(); yield () => false; }
}
