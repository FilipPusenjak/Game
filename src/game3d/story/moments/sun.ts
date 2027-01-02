// The sun is back. A door that will not open, a town under sand, five doors to dig out, and somebody behind every one of them.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { allDone, doorGives, glint, knocks, sand as sandSound, shovel as shovelSound } from '../../leakSound';
import { Film, type Shot } from '../../modes/mode';
import { Pushing } from '../../modes/pushing';
import { Walking, type Thing } from '../../modes/walking';
import { tune } from '../../music';
import type { Play } from '../../play';
import people from '../../data/people.json';
import { deepest, Drift, helps, hill, lands, ploughs, rhythmOf, shovels, SWING } from '../../rules/digging';
import { clamp, luck, mix, smooth } from '../../rules/noise';
import { middle, yards, type Stands } from '../../rules/town';
import { heightAt, walkTo, type Floor, type Steps, type Wall, type Walker } from '../../rules/walk';
import { Doorway } from '../../scene/doorway';
import { Lights } from '../../scene/lights';
import { LIT, madeInTheDark, makeShovel, SandField } from '../../scene/sandfield';
import { driftAt } from '../../scene/townView';
import { V } from '../../world';
import type { Somebody } from '../../scene/people';
import { backHome, dress, everybody, houseOf } from '../home';
import { call, goal, lines, scene, today, words } from '../words';
import { biscuitsRows } from './rows';
import { panOf } from './stones';

interface Household { id: string; members: string[]; digging?: { who: string; holds: string; says: Line[] } }
const HOUSEHOLDS = people.households as unknown as Household[];
/** Who is behind which door: first those who complain, and last those with something green. */
const BEHIND = ['haddads', 'uma', 'engineers', 'rosa'];

export function* digging(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  const { town, land } = w;
  yield* p.dark(3);
  tune(null);
  w.hour(7.1);
  for (const s of w.people.values()) s.hide();
  const all = everybody(g);
  for (const id of all) w.person(id).free = false;

  // ---------- the door ----------

  const room = new Doorway(w);
  const pushing = new Pushing(p, room, goal(p, 'out'));
  p.enter(pushing);
  p.light();
  yield 2.4;
  yield* p.say(lines(p, today(p).morning));
  yield () => pushing.answer !== null;
  room.remove();

  // ---------- a town under sand ----------

  const mine = houseOf(g, 'shipHouse') ?? g.town.find(s => s.id === 'home') ?? g.town[0];
  const five = pickDoors(g.town, mine);
  const dug = [mine, ...five];
  for (const s of g.town) { town.sand(s.n, dug.includes(s) ? 0 : 1, true); town.light(s.n, 0); }
  // The three lamps over the doors are dark as well: there has been no power for months.
  for (const s of g.town) town.wishes(s.n, null);
  // The glass roofs were taken in before the storm. They open again when everybody is out.
  const roofs = yards(g.town);
  town.yards([], [], true);
  const field = new SandField(w);
  const drifts = dug.map(s => {
    const m = middle(s);
    const y = land.at(m.x, m.z);
    const o = town.door(s.n);
    const heap = (x: number, z: number) => (s === mine ? 0 : hill(x - m.x, z - m.z, { x: o.x - m.x, z: o.z - m.z }));
    const d = new Drift(s.n, m, o, (x, z) => driftAt(x - m.x, z - m.z, s) + heap(x, z) + land.at(x, z), (x, z) => Math.max(land.at(x, z), Math.max(Math.abs(x - m.x), Math.abs(z - m.z)) < 5.7 ? y + 0.24 : -99));
    field.add(d);
    return d;
  });
  const floor = sandyFloor(p, field);
  for (const id of all) w.person(id).floor = floor;
  const flares = new Flares(p);
  const gifts: THREE.Group[] = [];
  const undo = () => { town.yards(roofs, [], true); gifts.forEach(q => q.removeFromParent()); for (const s of w.people.values()) s.floor = null; w.pilot.takes(null); w.pilot.stroke = null; w.tidy.delete(undo); };
  w.tidy.add(undo);

  // The way out of one's own house is free already.
  const own = drifts[0];
  const out = Math.atan2(own.door.x - own.mid.x, own.door.z - own.mid.z);
  for (let r = 4; r < 8.4; r += 0.6) own.dig(own.mid.x + Math.sin(out) * r, own.mid.z + Math.cos(out) * r, 1.7, 0.9);
  for (let i = 0; i < 30; i++) own.settle(1 / 30);
  w.floor = floor;
  const sun = { x: 0.86, z: 0.5 };
  const first = sunPlace(floor, own, out, sun, g.town, drifts[1]?.door ?? own.door, roofs);
  w.standUp(first.x, first.z, Math.atan2(sun.x, sun.z));
  w.floor = floor;
  w.me.y = floor.at(w.me.x, w.me.z);
  // It stays early for a long time: low light, long shadows.
  w.hour(7.1);
  w.hour(7.45, 120);
  const toSun = (shot: Shot, back: number, up: number, beside = first.round * 0.45) => {
    const q = Math.atan2(sun.x, sun.z) + first.round;
    const aim = Math.atan2(sun.x, sun.z) + beside;
    const c = { x: first.x - Math.sin(q) * back, z: first.z - Math.cos(q) * back };
    shot.eye = V(c.x, Math.max(floor.at(c.x, c.z), floor.at(first.x, first.z) - 0.6) + up, c.z);
    shot.aim = V(c.x + Math.sin(aim) * 20, shot.eye.y + 3.1, c.z + Math.cos(aim) * 20);
    shot.wide = 44;
    shot.model = 0.1;
    shot.shadows = 60;
  };
  // Somebody small, and the sun for the first time in seven months.
  p.enter(new Film(p, (shot, t) => toSun(shot, 6.6 + t * 0.14, 1 + t * 0.08)));
  p.cutTo();
  w.flashes = 2;
  yield 2.8;
  yield* p.say(lines(p, today(p).go));

  // ---------- five doors ----------

  const shovel = makeShovel();
  w.pilot.takes(shovel);
  const roll = luck(g.seed + 15);
  const helpers: { id: string; next: number }[] = [];
  const names = [...BEHIND];
  for (const extra of ['lindqvists', 'football', 'night', 'bees']) if (names.length < five.length) names.splice(names.length - 1, 0, extra);
  const inside = names.slice(names.length - five.length);
  const isHome = (s: Stands) => s.id === 'home';
  const rest = g.town.filter(s => !dug.includes(s)).sort((a, b) => Number(isHome(b)) - Number(isHome(a)));
  const others = HOUSEHOLDS.filter(h => !inside.includes(h.id) && g.here.includes(h.id)).map(h => h.id);
  const hand = { rhythm: 0, since: 9, stroke: -1, told: new Set<string>(), auto: false, knock: 1 };
  const radio = (key: string) => { const line = call(p, key); if (line && !hand.told.has(key)) { hand.told.add(key); p.talk.call(line); } };
  const burst = (at: THREE.Vector3, way: THREE.Vector3, much: number, spread?: number) => field.throws(at, way, much, spread);

  /** How much sand lies over the other houses. Whoever digs there helps, too. */
  const over = new Map(rest.map(s => [s.n, 1]));
  const deep = (x: number, z: number) => { const ds = field.under(x, z); return ds.length ? Math.max(...ds.map(d => d.deep(x, z))) : Math.max(0, town.floor(x, z) - 0.3); };
  const each = (x: number, z: number, dig: (d: Drift) => number) => Math.max(0, ...field.under(x, z).filter(d => !d.open).map(dig));
  const digElsewhere = (x: number, z: number): number => {
    const q = [...over.keys()].find(n => { const m = middle(g.town.find(s => s.n === n)!); return Math.abs(x - m.x) < 9.5 && Math.abs(z - m.z) < 9.5; });
    if (q === undefined || deep(x, z) < 0.05) return 0;
    const left = Math.max(0, over.get(q)! - 0.07);
    over.set(q, left);
    town.sand(q, left);
    return 0.8;
  };
  /** The nearest sand in front of the boots that is worth a stroke. far is 0 if there is none. */
  const reach = (me: Walker) => {
    for (const far of [1.35, 1.8, 2.3, 2.8, 3.3]) {
      const [x, z] = [me.x + Math.sin(me.turn) * far, me.z + Math.cos(me.turn) * far];
      if (deep(x, z) > 0.16) return { x, z, far };
    }
    return { x: me.x, z: me.z, far: 0 };
  };
  /** Near a door every stroke goes where the sand is deepest, so that nobody digs in the wrong place. */
  const aim = (me: Walker, d: Drift) => {
    const to = deepest(d);
    const far = Math.hypot(to.x - me.x, to.z - me.z);
    return far < 4.4 && ((!p.hands.ahead && !p.hands.right) || Math.hypot(me.vx, me.vz) < 1) ? { ...to, far, turn: far > 0.5 ? Math.atan2(to.x - me.x, to.z - me.z) : Math.atan2(d.mid.x - me.x, d.mid.z - me.z) } : null;
  };
  let opened = 0;
  let glide = false;
  while (opened < five.length) {
    const left = drifts.slice(1).filter(d => !d.open);
    const nearest = () => left.reduce((a, b) => (Math.hypot(a.door.x - w.me.x, a.door.z - w.me.z) <= Math.hypot(b.door.x - w.me.x, b.door.z - w.me.z) ? a : b));
    let goes: { d: Drift; steps: (w: Walker) => Steps } | null = null;
    const swing = () => {
      if (hand.since < SWING * 0.9) return;
      hand.rhythm = rhythmOf(hand.rhythm, hand.since);
      hand.since = 0;
      hand.stroke = 0;
    };
    const walking: Walking = new Walking(p, {
      floor, talk: false, noBuild: true, noRover: true, goal: goal(p, left.length === 1 ? 'last' : 'dig'),
      from: glide ? { x: w.me.x, z: w.me.z, turn: w.me.turn } : undefined,
      things: () => {
        const me = w.me;
        const next = nearest();
        const at = aim(me, next) ?? reach(me);
        const all: Thing[] = [{ id: 'door', x: next.door.x, z: next.door.z, says: '', lamp: 'orange', high: 4.6, sign: true, r: 6 }];
        if (at.far) all.push({ id: 'dig', x: me.x + Math.sin(me.turn) * 1.3, z: me.z + Math.cos(me.turn) * 1.3, y: me.y, r: 4, says: words.labels.dig });
        return all;
      },
      use: id => { if (id === 'dig') swing(); return true; },
      pilot: me => {
        const d = goes && !goes.d.open ? goes.d : nearest();
        const to = deepest(d);
        const far = Math.hypot(to.x - me.x, to.z - me.z);
        if (far > 3.4) {
          if (goes?.d !== d) goes = { d, steps: walkTo({ x: d.door.x, z: d.door.z }, floor, { close: 1.6 }) };
          return goes.steps(me);
        }
        goes = null;
        if (far > 1.9) return { ahead: ((to.z - me.z) / far) * 0.6, right: (-(to.x - me.x) / far) * 0.6, run: false, jump: false, cam: 0 };
        // The camera looks at the door, too, and not out of a roof.
        const eye = w.stage.camera.position;
        const off = Math.atan2(d.mid.x - d.door.x, d.mid.z - d.door.z) + 0.3 - Math.atan2(me.x - eye.x, me.z - eye.z);
        walking.drag(-Math.atan2(Math.sin(off), Math.cos(off)) * 5, 0);
        w.me.turn = far > 0.4 ? Math.atan2(to.x - me.x, to.z - me.z) : Math.atan2(d.mid.x - me.x, d.mid.z - me.z);
        swing();
        return { ahead: 0, right: 0, run: false, jump: false, cam: 0 };
      },
      more: (me, dt) => {
        hand.since += dt;
        hand.auto ||= walking.pilot;
        if (p.hands.is('KeyE') && hand.since > SWING + 0.1) swing();
        // The shovel
        if (hand.stroke >= 0) {
          const before = hand.stroke;
          hand.stroke += dt / SWING;
          w.pilot.stroke = Math.min(1, hand.stroke);
          // Whoever has dug away everything in front of them goes on a step by themselves.
          const to = aim(me, nearest());
          if (to) me.turn += clamp(Math.atan2(Math.sin(to.turn - me.turn), Math.cos(to.turn - me.turn)), -dt * 9, dt * 9);
          const gap = (to ?? reach(me)).far - (to ? 1.9 : 1.35);
          if (gap > 0.1 && me.ground && !p.hands.ahead && !p.hands.right) { me.vx = Math.sin(me.turn) * Math.min(2.2, gap * 3); me.vz = Math.cos(me.turn) * Math.min(2.2, gap * 3); }
          if (before < 0.4 && hand.stroke >= 0.4) {
            const q = to && (to.far < 2.6 || Math.hypot(me.vx, me.vz) < 0.5) ? to : reach(me);
            const way = { ...me, turn: Math.atan2(q.x - me.x, q.z - me.z) };
            const took = field.under(q.x, q.z).length ? each(q.x, q.z, d => shovels(d, way, hand.rhythm, q === to ? q.far : Math.max(1.35, q.far))) : digElsewhere(q.x, q.z);
            if (took > 0.05) {
              const [s, c] = [Math.sin(me.turn), Math.cos(me.turn)];
              // Over the left shoulder, and in a good rhythm higher every time.
              burst(V(me.x + s * 1.2, me.y + 1, me.z + c * 1.2), V(c * 2.6 - s * 1.6, 4 + hand.rhythm * 0.5, -s * 2.6 - c * 1.6), took * 2, 1);
              shovelSound(hand.rhythm);
              w.shake = Math.max(w.shake, 0.05);
            }
          }
          if (hand.stroke >= 1) { hand.stroke = -1; w.pilot.stroke = null; }
        }
        // Boots
        const v = Math.hypot(me.vx, me.vz);
        if (me.ground && v > 2) {
          const took = each(me.x, me.z, d => (d.deep(me.x, me.z) > 0.1 ? ploughs(d, me, v, dt) : 0));
          if (took > 0.01) {
            const side = Math.random() < 0.5 ? 1 : -1;
            const [x, z] = [me.vx / v, me.vz / v];
            burst(V(me.x + z * side * 0.7, me.y + 0.3, me.z - x * side * 0.7), V(z * side * 3 + me.vx * 0.5, 2.4, -x * side * 3 + me.vz * 0.5), Math.min(0.28, took * 2.4), 0.8);
            if (Math.random() < dt * 7) sandSound(0.15);
          }
        }
        if (me.hit > 2.2) {
          const took = each(me.x, me.z, d => lands(d, me, me.hit));
          if (took > 0.2) {
            hand.told.add('jump');
            for (let i = 0; i < 9; i++) burst(V(me.x + Math.sin(i * 0.7) * 0.9, me.y + 0.3, me.z + Math.cos(i * 0.7) * 0.9), V(Math.sin(i * 0.7) * (2 + me.hit * 0.45), 2.2 + me.hit * 0.45, Math.cos(i * 0.7) * (2 + me.hit * 0.45)), took * 0.3, 0.9);
            w.dust.puff({ at: V(me.x, me.y + 0.3, me.z), n: 26, speed: V(0, 1.2, 0), spread: 3 + me.hit * 0.5, size: 0.8, grows: 2.6, life: 1.5, a: 0.5, color: LIT, drag: 1.6 });
            sandSound(Math.min(1, 0.45 + me.hit * 0.07));
            w.shake = Math.max(w.shake, me.hit * 0.045);
          }
        }
        // Everybody who is out helps at the next door.
        if (walking.t > 5 && opened < 2 && !walking.pilot && hand.rhythm > 2) radio('jump');
        const next = nearest();
        const near = Math.hypot(me.x - next.door.x, me.z - next.door.z);
        if (near < 14) next.waits(dt);
        // They have heard the shovel and knock back, first a little, and the closer one gets the more.
        if (near < 9 && next.done < 0.97 && (hand.knock -= dt) < 0) {
          hand.knock = 3.4 - next.done * 2.2;
          knocks(next.done, panOf(p, V(next.door.x, me.y, next.door.z)));
          const y = floor.at(next.door.x, next.door.z);
          if (next.done > 0.3) for (let i = 0; i < 3; i++) p.later(i * 0.14, () => burst(V(next.door.x + (next.mid.x - next.door.x) * 0.2, y + 0.2, next.door.z + (next.mid.z - next.door.z) * 0.2), V((next.door.x - next.mid.x) * 0.2, 1.8, (next.door.z - next.mid.z) * 0.2), 0.1, 0.8));
        }
        for (const h of helpers) {
          const s = w.person(h.id);
          if (s.walking || (h.next -= dt) > 0) continue;
          h.next = 1 + roll() * 0.7;
          const far = Math.hypot(s.x - next.door.x, s.z - next.door.z);
          if (far > 7) {
            const a = Math.atan2(next.door.x - next.mid.x, next.door.z - next.mid.z) + (helpers.indexOf(h) % 2 ? 1 : -1) * (0.42 + 0.1 * helpers.indexOf(h));
            s.do('');
            s.hurry = true;
            s.go(next.mid.x + Math.sin(a) * 8.6, next.mid.z + Math.cos(a) * 8.6);
            continue;
          }
          s.face(next.door.x, next.door.z);
          s.holds = 'broom';
          s.do('sweep');
          const took = helps(next, roll());
          burst(V(s.x + Math.sin(s.turn), s.model.position.y + 0.5, s.z + Math.cos(s.turn)), V(Math.sin(s.turn + 1.8) * 2.4, 2.8, Math.cos(s.turn + 1.8) * 2.4), took * 1.2, 0.7);
        }
        const free = left.findIndex(q => q.done >= 1);
        if (free >= 0) p.nudge(String(drifts.indexOf(left[free])));
      },
    });
    p.enter(walking);
    walking.pilot = hand.auto;
    hand.auto = false;
    yield () => walking.answer !== null;
    hand.auto = walking.pilot;
    hand.stroke = -1;
    w.pilot.stroke = null;
    const d = drifts[Number(walking.answer)];
    d.open = true;
    opened++;
    p.talk.clear();

    // ---------- somebody comes out ----------

    const house = inside[opened - 1];
    const a = Math.atan2(d.door.x - d.mid.x, d.door.z - d.mid.z);
    const from = (r: number, side: number) => ({ x: d.mid.x + Math.sin(a) * r + Math.cos(a) * side, z: d.mid.z + Math.cos(a) * r - Math.sin(a) * side });
    doorGives();
    sandSound(1);
    w.shake = 0.35;
    for (let r = 4.6; r < 7.5; r += 0.7) burst(V(from(r, 0).x, floor.at(from(r, 0).x, from(r, 0).z) + 0.5, from(r, 0).z), V(Math.sin(a) * 3.4, 3.4, Math.cos(a) * 3.4), 1.4, 2.2);
    w.dust.puff({ at: V(from(5.2, 0).x, land.at(d.mid.x, d.mid.z) + 1, from(5.2, 0).z), n: 22, speed: V(Math.sin(a) * 5, 1, Math.cos(a) * 5), spread: 3, size: 1, grows: 2.4, life: 1.6, a: 0.5, color: LIT, drag: 1.4 });
    const told = HOUSEHOLDS.find(h => h.id === house)?.digging;
    const family = membersOf(house).filter(id => all.includes(id));
    const who = told?.who && family.includes(told.who) ? told.who : family[0];
    const made = madeInTheDark(house);
    const star = w.person(who);
    const inDoor = from(4.9, 0);
    star.put(inDoor.x, inDoor.z, a);
    star.holds = made ? 'own' : null;
    if (made) { gifts.push(made); made.position.set(0, 0.98, 0.56); star.model.add(made); }
    const stand = from(7.6, 0);
    star.dash(stand.x, stand.z);
    // Whoever stands between the camera and the door makes room.
    for (const q of w.people.values()) {
      if (!q.model.visible || family.includes(q.id)) continue;
      const [dx, dz] = [q.x - d.mid.x, q.z - d.mid.z];
      const [out, side] = [dx * Math.sin(a) + dz * Math.cos(a), dx * Math.cos(a) - dz * Math.sin(a)];
      if (out > 3 && out < 17 && Math.abs(side) < 5) { const to = from(Math.min(out, 7.5), (Math.sign(side) || 1) * 5.6); q.put(to.x, to.z); q.do(''); q.face(d.door.x, d.door.z); }
    }
    const [back, side] = clearView(floor, from, stand, [[14, 2.4], [14, -2.4], [11.5, 1.6], [11.5, -1.6], [14, 5.5], [14, -5.5], [10.5, 3.6], [10.5, -3.6], [10.5, 0]]);
    const away = side > 0 ? -1 : 1;
    // The pilot steps aside.
    const beside = from(8.7, away * 3.9);
    w.me = { ...w.me, ...beside, y: floor.at(beside.x, beside.z), vx: 0, vy: 0, vz: 0, ground: true, hit: 0, turn: a + Math.PI + away * 0.9 };
    w.pilot.jumpCut();
    w.pilot.watch = { ...stand, y: w.me.y + 1.5 };
    // The others push out behind, blink, and look at the sun.
    const more = family.filter(id => id !== who);
    more.forEach((id, i) => p.later(1.5 + i * 0.5, () => {
      const s = w.person(id);
      s.put(inDoor.x, inDoor.z, a);
      s.holds = null;
      // Beside and behind, on the other side than the camera, so that one sees what is carried out.
      const to = from(6.3 - i * 0.3, away * (i < 2 ? 1.9 + i * 1.3 : -3.3));
      s.dash(to.x, to.z);
      p.later(1.6, () => { s.turn = Math.atan2(sun.x, sun.z); s.do('look', 4); });
    }));
    p.enter(new Film(p, (shot, t) => {
      const e = from(back - smooth(0, 5, t) * 0.9, side);
      shot.eye = V(e.x, Math.max(floor.at(e.x, e.z), star.model.position.y) + 1.9, e.z);
      shot.aim = V(stand.x, star.model.position.y + 0.75, stand.z);
      shot.wide = 42;
      shot.model = 0.5;
      shot.shadows = 30;
      shot.speed = 3;
    }, () => { if (!star.walking) star.face(w.stage.camera.position.x, w.stage.camera.position.z); }));
    p.cutTo();
    flares.house(d, opened);
    town.light(d.n, null);
    yield 2.3;
    const greets = opened === 1 && all.includes('nadia') ? call(p, 'first') : null;
    yield* p.say([...(greets ? [greets] : []), ...(told?.says ?? []).filter(([id]) => all.includes(id))]);
    w.pilot.watch = null;
    if (house !== 'rosa') {
      helpers.push(...[who, ...more].slice(0, 2).map(id => ({ id, next: 1 + roll() * 2 })));
      made?.removeFromParent();
      star.holds = null;
    }
    // At the same time the drones dig out the other houses, and somebody comes out of those, too.
    for (let k = Math.ceil(rest.length / (five.length - opened + 1)); k > 0; k--) {
      const q = rest.shift()!;
      const out = isHome(q) ? others.shift() : undefined;
      p.later(0.5 + k * 1.1, () => {
        over.delete(q.n);
        town.sand(q.n, 0);
        town.light(q.n, null);
        const t = town.door(q.n);
        w.dust.puff({ at: V(t.x, land.at(t.x, t.z) + 1, t.z), n: 10, spread: 3, size: 1, grows: 2, life: 2, a: 0.4, color: LIT, drag: 1 });
        if (out) membersOf(out).forEach((id, i) => {
          const s = w.person(id);
          s.put(t.x, t.z, t.turn);
          s.go(t.x + Math.sin(t.turn + i - 1.4) * (2.6 + i * 0.4), t.z + Math.cos(t.turn + i - 1.4) * (2.6 + i * 0.4), () => { s.turn = Math.atan2(sun.x, sun.z); s.do('look', 5); });
        });
      });
    }
    if (opened === Math.ceil(five.length / 2)) radio('half');
    glide = true;
  }
  w.pilot.takes(null);
  allDone();
  for (const s of rest) town.sand(s.n, 0);

  // ---------- something green ----------

  const ben = w.person('ben');
  const rosa = w.person('rosa');
  if (ben.model.visible) {
    p.enter(new Film(p, (shot, t) => {
      // The light comes from behind the two leaves.
      const q = Math.atan2(sun.x, sun.z);
      const at = V(ben.x + Math.sin(ben.turn) * 0.6, ben.model.position.y + 1.45, ben.z + Math.cos(ben.turn) * 0.6);
      shot.eye = V(at.x - Math.sin(q + 0.35) * (3.4 - t * 0.08), at.y + 0.15, at.z - Math.cos(q + 0.35) * (3.4 - t * 0.08));
      shot.aim = at;
      shot.wide = 34;
      shot.model = 0.9;
      shot.shadows = 14;
    }, () => { ben.turn = Math.atan2(sun.x, sun.z) + Math.PI + 0.55; }));
    p.cutTo();
    yield 1.6;
    yield* p.say(scene(p, 'green'));
    yield* p.say(scene(p, 'suitcase'));
    if (rosa.model.visible) yield* suitcase(p, rosa, ben, drifts[drifts.length - 1], floor);
  }

  // ---------- one of the stones ----------

  // The same place as in the morning, and the same sun. Now everybody stands there and does nothing.
  const q = Math.atan2(sun.x, sun.z);
  const spots: { x: number; z: number; far: number }[] = [];
  for (const [k, ahead] of [0.4, 2.1, 3.9, 5.8, 7.9, 10.2].entries()) for (let side = -7.5; side <= 7.5; side += 1.5) {
    const [u, v] = [ahead + roll() * 0.8, side + (k % 2) * 0.75 + roll() * 0.6];
    const [x, z] = [first.x + Math.sin(q) * u + Math.cos(q) * v, first.z + Math.cos(q) * u - Math.sin(q) * v];
    if (Math.abs(v) + Math.abs(u) > 1.5 && heightAt(floor, x, z) < floor.at(x, z) + 0.2) spots.push({ x, z, far: Math.abs(v) + ahead * 0.9 });
  }
  spots.sort((a, b) => a.far - b.far);
  const outside = all.map(id => w.person(id)).filter(s => s.model.visible);
  outside.sort((a, b) => Number(b === ben || b === rosa) - Number(a === ben || a === rosa));
  outside.forEach((s, i) => {
    const at = spots[i];
    if (!at) return;
    s.put(at.x, at.z, q + (roll() - 0.5) * 0.3);
    s.hurry = false;
    if (s !== ben && s !== rosa) s.holds = null;
    s.do(i % 5 === 3 ? 'look' : '', 9);
  });
  w.standUp(first.x, first.z, q);
  w.floor = floor;
  w.me.y = floor.at(w.me.x, w.me.z);
  w.hour(7.15);
  const space = [10.5, 9.5, 8.5].find(r => {
    const [x, z] = [first.x - Math.sin(q + first.round) * r, first.z - Math.cos(q + first.round) * r];
    const free = (a: number, d: number) => heightAt(floor, x + Math.sin(q + a) * d, z + Math.cos(q + a) * d) < floor.at(first.x, first.z) + 0.8;
    return [0, 2, 4, 6, 8].every(d => [-0.7, -0.35, 0, 0.25, 0.45].every(a => free(a, d)));
  }) ?? 7;
  // The sun stands on the left, because Uma's words come up on the right.
  p.enter(new Film(p, (shot, t) => toSun(shot, space - 1.2 + smooth(0, 7, t) * 1.2, 1.7 + smooth(0, 7, t) * 0.7, -0.22)));
  p.cutTo();
  // The glass roofs open behind them, one after the other, and every one catches the sun.
  // Where the people stand they stay shut until later.
  const behind = roofs.filter(y => Math.hypot(middle(y).x - first.x - sun.x * 4, middle(y).z - first.z - sun.z * 4) > 19);
  behind.forEach((_, i) => p.later(0.8 + i * 0.45, () => { if (w.tidy.has(undo)) town.yards(behind.slice(0, i + 1)); }));
  behind.forEach((y, i) => flares.roof(middle(y), 1.6 + i * 0.45, i));
  yield 1.6;
  radio('allOut');
  yield 5.6;
  w.hour(8.3);
  yield* biscuitsRows(p, floor, (x, z) => field.at(x, z) > -900 || town.floor(x, z) > 0.3, sun);

  // ---------- an ordinary morning ----------

  yield* p.dark(1.4);
  flares.remove();
  undo();
  field.remove();
  [...w.tidy].forEach(f => f());
  for (const s of g.town) { town.sand(s.n, 0, true); town.light(s.n, null); }
  dress(p);
  w.floor = w.openLand;
  for (const id of all) w.person(id).reset();
  yield* backHome(p, 9.6);
}

const membersOf = (house: string) => HOUSEHOLDS.find(h => h.id === house)?.members ?? [];

/** Rosa goes in, and comes back with the suitcase that has stood packed since the first day. Nobody says a word. */
function* suitcase(p: Play, rosa: Somebody, ben: Somebody, d: Drift, floor: Floor): Scene {
  const w = p.world;
  const a = Math.atan2(d.door.x - d.mid.x, d.door.z - d.mid.z);
  const from = (r: number, side: number) => ({ x: d.mid.x + Math.sin(a) * r + Math.cos(a) * side, z: d.mid.z + Math.cos(a) * r - Math.sin(a) * side });
  const inside = from(4.4, 0);
  const meet = from(7.4, 0.9);
  const wait = from(7.9, -0.9);
  ben.put(wait.x, wait.z, a + Math.PI * 0.7);
  const out = from(6.1, 0.3);
  rosa.put(out.x, out.z, a + Math.PI);
  rosa.hurry = true;
  rosa.dash(inside.x, inside.z);
  const [back, side] = clearView(floor, from, { x: (meet.x + wait.x) / 2, z: (meet.z + wait.z) / 2 }, [[13.4, 3], [13.4, -3], [11, 2], [11, -2], [13.4, 0]]);
  p.enter(new Film(p, (shot, t) => {
    const e = from(back - t * 0.12, side);
    const c = from(7.2, 0);
    shot.eye = V(e.x, Math.max(floor.at(e.x, e.z), w.land.at(c.x, c.z)) + 1.8, e.z);
    shot.aim = V(c.x, w.land.at(c.x, c.z) + 1.3, c.z);
    shot.wide = 34;
    shot.model = 0.6;
    shot.shadows = 18;
  }));
  p.cutTo();
  yield 0.9;
  rosa.hide();
  yield 1.5;
  rosa.put(inside.x, inside.z, a);
  rosa.hurry = false;
  rosa.holds = 'suitcase';
  rosa.dash(meet.x, meet.z);
  yield 1.9;
  rosa.face(ben.x, ben.z);
  ben.face(rosa.x, rosa.z);
  rosa.do('give', 2.6);
  yield 1.2;
  ben.mood = 1;
  ben.do('bow', 1);
  yield 1.5;
}

/** A place near one's own door, and not far from the next one, from which one sees the sun over the town, and nothing large stands in between. "round" is how far beside one's back the camera stands. */
function sunPlace(floor: Floor, own: Drift, out: number, sun: { x: number; z: number }, town: Stands[], next: { x: number; z: number }, roofs: { i: number; j: number }[]): { x: number; z: number; round: number } {
  const to = Math.atan2(sun.x, sun.z);
  let best = { x: own.mid.x + Math.sin(out) * 8.8, z: own.mid.z + Math.cos(out) * 8.8, round: 0.3 };
  let most = -99;
  for (let r = 8.6; r < 31; r += 2.2) for (let k = 0; k < 20; k++) for (const round of [0.3, -0.3]) {
    const a = out + (k / 20) * Math.PI * 2;
    const [x, z] = [own.mid.x + Math.sin(a) * r, own.mid.z + Math.cos(a) * r];
    const y = floor.at(x, z);
    if (heightAt(floor, x, z) > y + 0.2 || floor.up(x, z)[1] < 0.86) continue;
    const [ex, ez] = [x - Math.sin(to + round) * 7, z - Math.cos(to + round) * 7];
    const ey = Math.max(floor.at(ex, ez), y - 0.6) + 1;
    if (heightAt(floor, ex, ez) > ey - 0.5 || floor.at(ex, ez) > y + 0.3) continue;
    // Over the whole way to the sun, and a little to both sides, the land stays below the eyes.
    let free = true;
    for (let d = 1; d < 70 && free; d += d < 12 ? 0.6 : 2) for (const q of [-0.07, 0, 0.07]) if (heightAt(floor, ex + Math.sin(to + q) * d, ez + Math.cos(to + q) * d) > ey + d * 0.2) free = false;
    for (let d = 1; d < 11 && free; d += 0.7) for (const q of [-0.62, -0.4, 0.4, 0.62]) if (heightAt(floor, ex + Math.sin(to + q) * d, ez + Math.cos(to + q) * d) > ey - 0.3) free = false;
    for (let d = 1; d < 6.4 && free; d += 0.6) if (heightAt(floor, ex + Math.sin(to + round) * d, ez + Math.cos(to + round) * d) > ey - 0.2) free = false;
    if (!free) continue;
    // Houses on both sides of it make the picture.
    const seen = town.filter(s => { const m = middle(s); const d = Math.hypot(m.x - ex, m.z - ez); const q = Math.atan2(m.x - ex, m.z - ez) - to; return d > 15 && d < 70 && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) < 0.5; }).length;
    const worth = Math.min(6, seen) * 0.7 - Math.hypot(x - next.x, z - next.z) * 0.1 - roofs.filter(s => Math.hypot(middle(s).x - x - sun.x * 4, middle(s).z - z - sun.z * 4) < 12).length * 2;
    if (worth > most) { most = worth; best = { x, z, round }; }
  }
  return best;
}

/** The first of these places, as steps out of the door and to the side, from which nothing stands in the way. */
function clearView(floor: Floor, from: (r: number, side: number) => { x: number; z: number }, to: { x: number; z: number }, places: [number, number][]): [number, number] {
  const y = floor.at(to.x, to.z) + 1.2;
  return places.find(([r, side]) => {
    const e = from(r, side);
    const up = Math.max(floor.at(e.x, e.z), y - 1.2) + 1.9;
    for (let k = 0; k < 0.9; k += 0.04) if (heightAt(floor, mix(e.x, to.x, k), mix(e.z, to.z, k)) > mix(up, y, k) - 0.3) return false;
    return true;
  }) ?? places[0];
}

/** Five houses to dig out: one leads to the next, and the first is near one's own. */
function pickDoors(town: Stands[], mine: Stands): Stands[] {
  const homes = town.filter(s => s !== mine && (s.id === 'home' || s.id === 'shipHouse'));
  for (const s of town) if (homes.length < 5 && s !== mine && !homes.includes(s) && ['school', 'clinic', 'bath', 'canteen', 'greenhouse'].includes(s.id)) homes.push(s);
  const way: Stands[] = [];
  let at = mine;
  while (way.length < 5 && homes.length) {
    const far = (s: Stands) => Math.hypot(s.i - at.i, s.j - at.j);
    const next = homes.reduce((a, b) => (far(b) < far(a) ? b : a));
    homes.splice(homes.indexOf(next), 1);
    way.push(next);
    at = next;
  }
  return way;
}

/** The land with all its sand on it. Houses stand where they stood, however high the sand lies. */
function sandyFloor(p: Play, field: SandField): Floor {
  const w = p.world;
  const { land, town } = w;
  const at = (x: number, z: number) => {
    const ground = land.at(x, z);
    const mine = field.at(x, z);
    if (mine > -900) return Math.max(ground, mine);
    const more = town.floor(x, z);
    return more > 0.3 ? ground + more : ground;
  };
  let known: { from: Wall[]; walls: Wall[] } | null = null;
  return {
    at,
    up(x, z) {
      const e = 0.35;
      const dx = at(x - e, z) - at(x + e, z);
      const dz = at(x, z - e) - at(x, z + e);
      const l = Math.sqrt(dx * dx + dz * dz + 4 * e * e);
      return [dx / l, (2 * e) / l, dz / l];
    },
    get walls() {
      const from = w.openLand.walls;
      if (known?.from === from) return known.walls;
      const walls = from.map((q): Wall => {
        const higher = () => at(q.x, q.z) - land.at(q.x, q.z);
        return { x: q.x, z: q.z, r: q.r, get high() { return q.high - higher(); }, top: q.top && ((x, z) => q.top!(x, z) - higher()), bulk: q.bulk && ((x, z) => q.bulk!(x, z) - higher()) };
      });
      known = { from, walls };
      return walls;
    },
  };
}

/** The first sun on real windows: small stars that flare up one after the other, and then only glitter. */
class Flares {
  private lights: Lights;
  private all: { x: number; y: number; z: number; t: number; big?: number }[] = [];
  private stop: () => void;
  constructor(private p: Play) {
    const w = p.world;
    this.lights = new Lights(48, 2);
    w.scene.add(this.lights.mesh);
    this.stop = w.also(dt => {
      this.all.forEach((f, i) => {
        f.t += dt;
        const k = f.t < 0 ? 0 : 0.55 + 2.6 * Math.exp(-f.t * 1.7) * smooth(0, 0.12, f.t);
        this.lights.set(i, f.x, f.y, f.z, '#fff0c8', k * (0.9 + 0.1 * Math.sin(w.time * 9 + i)), (1 + k * 1.6) * (f.big ?? 1));
      });
      this.lights.show(w.stage);
    });
    w.tidy.add(this.remove);
  }
  /** The top of a glass roof, seen from far away. */
  roof(m: { x: number; z: number }, late: number, n: number) {
    if (this.all.length >= 48) return;
    this.all.push({ x: m.x, y: this.p.world.land.at(m.x, m.z) + 3.9, z: m.z, t: -late, big: 2.6 });
    this.p.later(late, () => glint(n));
  }
  house(d: Drift, n: number) {
    const w = this.p.world;
    // The round windows on both sides of the door, and one on the side of the sun.
    const a = Math.atan2(d.door.x - d.mid.x, d.door.z - d.mid.z);
    [-0.72, 0.72, Math.PI * 0.5].forEach((q, i) => {
      if (this.all.length >= 24) return;
      const late = 0.9 + i * 0.35;
      this.all.push({ x: d.mid.x + Math.sin(a + q) * 5, y: w.land.at(d.mid.x, d.mid.z) + 2.05, z: d.mid.z + Math.cos(a + q) * 5, t: -late });
      this.p.later(late, () => glint(n + i * 2 - 1));
    });
  }
  remove = () => { this.stop(); this.lights.remove(); this.p.world.tidy.delete(this.remove); };
}
