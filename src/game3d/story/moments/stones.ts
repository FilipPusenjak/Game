// The night of the stones: first one tick on a roof, then stars without number, and then three holes in the houses. Nobody gets hurt.
import * as THREE from 'three';
import type { Scene } from '../../flow';
import { crack, hisses, thud, tick, whoosh } from '../../leakSound';
import { Film, type Shot } from '../../modes/mode';
import { Patching } from '../../modes/patching';
import { Walking, type Thing } from '../../modes/walking';
import { tune } from '../../music';
import type { Play } from '../../play';
import { keepBest } from '../../rules/game';
import { airOf, canReach, holes, inFountain, runner, type Leak } from '../../rules/leaks';
import { clamp, smooth } from '../../rules/noise';
import { middle, yards } from '../../rules/town';
import type { Steps, Walker } from '../../rules/walk';
import { ball } from '../../scene/shapes';
import { paint } from '../../scene/models';
import { StonyNight } from '../../scene/stones';
import { V } from '../../world';
import { everybody, houseOf } from '../home';
import { call, goal, lines, today, words } from '../words';

const TAU = Math.PI * 2;

/** The three holes of this town. */
export function findHoles(p: Play): Leak[] {
  const w = p.world;
  const town = p.game!.town;
  const walls = w.openLand.walls;
  return holes(town, {
    shape: s => { const { x, z } = middle(s); return walls.find(q => q.x === x && q.z === z && q.top)?.top ?? (() => -50); },
    ground: w.land.at, door: n => w.town.door(n), yards: yards(town),
  });
}

export function* nightOfStones(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  yield* p.dark(3);
  w.hour(23.4);
  w.feels = { ...w.feels, x: 0, z: 0 };
  tune(null);
  const leaks = findHoles(p);
  // A town without houses has no holes. It cannot happen in the chapter, and nobody shall get stuck if it does.
  if (!leaks.length) { p.light(); return; }
  const night = new StonyNight(w, leaks);
  const homes = g.town.filter(s => s.id !== 'solarField');
  const dark = (n: number) => w.town.light(n, 0);
  homes.forEach(s => dark(s.n));
  w.shipLight(houseOf(g, 'shipHouse') ? null : 0);

  // ---------- who is there: everybody, in pyjamas ----------

  const all = everybody(g);
  const undress = () => { for (const id of all) w.person(id).wears(null); w.tidy.delete(undress); };
  w.tidy.add(undress);
  for (const id of all) { const s = w.person(id); s.wears({ thing: 'night' }); s.hide(); s.free = false; s.holds = null; }
  w.person('percival').hide();
  const robot = w.person('biscuit');
  robot.free = false;
  const said = new Set<string>();
  const radio = (key: string) => { const line = call(p, key); if (line && !said.has(key)) { said.add(key); p.talk.call(line); } };

  // ---------- one tick, and then more than one can count ----------

  const from = { x: -61, z: 13, turn: 1.75 };
  const [a, b] = leaks;
  const houseA = middle(homes.find(s => s.n === a.n)!);
  // The robot stands where the first small stone comes down, on the side of the house that looks to the ship.
  const way = Math.atan2(from.x - houseA.x, from.z - houseA.z);
  const edge = { x: houseA.x + Math.sin(way) * 5.3, z: houseA.z + Math.cos(way) * 5.3 };
  const spot = { x: houseA.x + Math.sin(way) * 8.2, z: houseA.z + Math.cos(way) * 8.2 };
  const pebble = new THREE.Mesh(ball(0.2, 7), paint('#ff8a3a', { rough: 0.9, glow: 1.6 }));
  pebble.castShadow = true;
  night.group.add(pebble);
  const roof = w.ground(houseA.x, houseA.z).y + 3.7;
  const falls = (t: number) => {
    // It lands on the roof, hops to the edge, and drops in front of two wheels.
    const k = clamp(t / 1.15);
    const o = w.ground(edge.x, edge.z).y + 0.15;
    pebble.visible = t > 0;
    if (t < 1.15) pebble.position.set(houseA.x + (edge.x - houseA.x) * (0.35 + 0.65 * k), roof + Math.abs(Math.sin(k * 9)) * 0.5 * (1 - k), houseA.z + (edge.z - houseA.z) * (0.35 + 0.65 * k));
    else {
      const q = clamp((t - 1.15) / 1.1);
      const y = roof - 3.7 * (t - 1.15) ** 2 * 0.9;
      pebble.position.set(edge.x + (spot.x - edge.x) * 0.62 * q, Math.max(o, y), edge.z + (spot.z - edge.z) * 0.62 * q);
    }
  };
  w.pilot.visible = false;
  robot.put(spot.x - Math.cos(way) * 1.3, spot.z + Math.sin(way) * 1.3, way + 0.7);
  const wide = (t: number, dt: number, shot: Shot) => {
    // From behind the pilot: a small person, a dark town, and all that sky.
    shot.eye = V(from.x - 9.5 + t * 0.18, w.land.at(from.x - 9.5, from.z + 4) + 1.5, from.z + 4.4);
    shot.aim = V(from.x + 14, w.land.at(from.x, from.z) + 7.2, from.z - 5.5);
    shot.wide = 58;
    shot.model = 0;
    shot.shadows = 60;
    shot.speed = 30 * dt + 2;
  };
  yield* p.may((function* () {
    let ticks = 0;
    p.enter(new Film(p, (shot, t) => {
      const c = { x: spot.x + Math.sin(way) * 5.6 + Math.cos(way) * 3, z: spot.z + Math.cos(way) * 5.6 - Math.sin(way) * 3 };
      shot.eye = V(c.x, w.land.at(c.x, c.z) + 1.25, c.z);
      shot.aim = V(houseA.x + Math.sin(way) * 5, w.land.at(spot.x, spot.z) + 2.5 + smooth(4.6, 6.6, t) * 2.2, houseA.z + Math.cos(way) * 5);
      shot.wide = 46;
      shot.model = 0.5;
      shot.shadows = 40;
    }, t => {
      falls(t - 1.7);
      if (ticks === 0 && t > 1.7) { ticks = 1; tick(-0.2, true); robot.sees = pebble.position; }
      if (ticks === 1 && t > 3.2) robot.turn += Math.atan2(Math.sin(way + 1.5 - robot.turn), Math.cos(way + 1.5 - robot.turn)) * 0.09;
      if (ticks === 1 && t > 4.2) { ticks = 2; robot.sees = { x: houseA.x, y: 30, z: houseA.z }; tick(0.3); }
      if (ticks === 2 && t > 5) { ticks = 3; night.great(0.7); whoosh(0.2); }
    }));
    p.light();
    yield 6.6;
    w.standUp(from.x, from.z, from.turn);
    w.pilot.watch = { x: 40, y: 60, z: -20 };
    p.enter(new Film(p, (shot, t, dt) => wide(t, dt, shot), t => { night.much = 3.4 * smooth(0.4, 3.6, t); night.hits = 1.8 * smooth(1, 3, t); }));
    p.cutTo();
    night.onHit = at => { const d = w.stage.camera.position.distanceTo(at); thud(clamp(1 - d / 260) * 0.8, panOf(p, at), d / 400); };
    yield 5.4;
  })());

  // ---------- three of them come through the roofs ----------

  w.standUp(from.x, from.z, from.turn);
  w.pilot.watch = null;
  night.much = 0.9;
  night.hits = 0.9;
  night.onHit = at => { const d = w.stage.camera.position.distanceTo(at); thud(clamp(1 - d / 260) * 0.7, panOf(p, at), d / 400); };
  pebble.visible = false;
  const awake = new Set<number>();
  const wakes = (n: number) => { awake.add(n); w.town.light(n, 1); };
  const open = (l: Leak, much: number) => {
    const v = night.view(l);
    v.open();
    v.to = much;
  };
  const hit = (l: Leak, i: number) => night.fall(V(l.x, l.y, l.z), () => {
    open(l, i === 2 ? 0.1 : 1);
    crack(panOf(p, V(l.x, l.y, l.z)));
    w.flashes = 0.3;
    w.shake = Math.max(w.shake, 0.55);
    night.spark(V(l.x, l.y, l.z), 9, 0.5, '#fff0d0');
    w.dust.puff({ at: V(l.x, l.y, l.z), n: 18, speed: V(l.d[0], l.d[1], l.d[2]).multiplyScalar(6), spread: 5, size: 0.5, grows: 2, life: 1.4, a: 0.5, color: '#c98a6a', falls: 2, drag: 1 });
    p.later(0.5, () => wakes(l.n));
  }, 0.6);
  const mid = middleOf(p);
  // Each of them is seen from near by: a quiet house, and then a house with a hole.
  for (const [i, l] of leaks.entries()) {
    // Over the roof one sees the town, and not the empty land.
    const out = l.kind === 'top' ? Math.atan2(l.x - mid.x, l.z - mid.z) + 0.3 : Math.atan2(l.d[0], l.d[2]) + 0.95;
    const r = l.kind === 'wall' ? 11 : 13;
    p.enter(new Film(p, (shot, t) => {
      const c = { x: l.x + Math.sin(out + t * 0.05) * r, z: l.z + Math.cos(out + t * 0.05) * r };
      shot.eye = V(c.x, Math.max(w.land.at(c.x, c.z) + 1.6, l.y + (l.kind === 'wall' ? 0.3 : 1.4)), c.z);
      shot.aim = V(l.x + l.d[0] * 2.5, l.y + (l.kind === 'wall' ? 1 : 1.9), l.z + l.d[2] * 2.5);
      shot.wide = 48;
      shot.model = 0.35;
      shot.shadows = 46;
      shot.speed = 30;
    }, () => { listen(p, night); }));
    p.cutTo();
    hit(l, i);
    yield [1.9, 1.7, 2.2][i];
  }
  // Windows, one after the other, and behind them people who look for their helmets.
  homes.filter(s => !leaks.some(l => l.n === s.n)).sort((s, q) => s.i - q.i).forEach((s, i) => p.later(0.3 + i * 0.2, () => wakes(s.n)));
  comeOut(p, all, leaks);
  p.enter(new Film(p, (shot, t) => {
    shot.eye = V(from.x - 10 + t * 0.12, w.land.at(from.x - 10, from.z + 3.4) + 4.4, from.z + 3.4);
    shot.aim = V(from.x + 14, w.land.at(from.x, from.z) + 3.4, from.z - 3);
    shot.wide = 50;
    shot.model = 0.15;
    shot.shadows = 60;
  }, () => { listen(p, night); }));
  p.cutTo();
  yield 0.8;
  yield* p.say(lines(p, today(p).morning));
  for (const s of homes) wakes(s.n);

  // ---------- by hand ----------

  const shut = new Set<Leak>();
  const falling = { tries: new Map<Leak, number>(), off: 0, auto: false, t: 0, since: 0 };
  let going: Patching | Walking | null = null;
  const cheers = (l: Leak) => {
    for (const id of all) {
      const s = w.person(id);
      if (!s.model.visible || Math.hypot(s.x - l.x, s.z - l.z) > 17) continue;
      s.face(w.me.x, w.me.z);
      s.do(s.own > 0.5 ? 'cheer' : 'clap', 2.6 + s.own);
    }
  };
  let first = true;
  let auto = false;
  while (shut.size < leaks.length) {
    const left = leaks.filter(l => !shut.has(l));
    const last = left.length === 1 && leaks.length === 3 && left[0] === leaks[2];
    const near = { t: 0, low: 0 };
    let pops = last && night.view(left[0]).to < 1 ? 0 : -1;
    const now = () => left.filter(l => night.view(l).to > 0.9);
    let run: { to: Leak; steps: (w: Walker) => Steps } | null = null;
    const walking: Walking = new Walking(p, {
      goal: goal(p, last ? 'last' : 'holes'), talk: false, noBuild: true, noRover: true, lamp: true,
      from: first ? { ...from, glide: true } : undefined,
      things: () => left.flatMap((l): Thing[] => {
        // Whoever does not find it by ear gets a lamp after a while: first at the ramp, and up there at the hole.
        const lamp = near.t > 20 || walking?.pilot ? 'orange' as const : undefined;
        const below = l.ramp && w.me.y < l.y - 2;
        const out = (m: number) => ({ x: l.ramp!.x + Math.sin(l.ramp!.a) * m, z: l.ramp!.z + Math.cos(l.ramp!.a) * m });
        const hole: Thing = l.kind === 'top'
          ? { id: 'top', x: l.x, z: l.z, y: l.y, r: 1, says: '', sign: true, lamp: below ? undefined : lamp, high: 3 }
          : { id: String(leaks.indexOf(l)), x: l.x, z: l.z, y: l.kind === 'wall' ? l.y - 1.55 : l.y, r: 2.5, says: words.labels.patch, off: !now().includes(l), lamp: below ? undefined : lamp, high: l.kind === 'wall' ? 3.4 : 2.6 };
        return below ? [hole, { id: 'ramp', ...out(l.ramp!.long * 0.8), r: 2, says: '', sign: true, lamp, high: 3.4 }] : [hole];
      }),
      air: me => {
        const air = airOf(now(), me);
        w.pilot.wind = { x: air.windX ?? 0, z: air.windZ ?? 0 };
        return air;
      },
      pilot: me => {
        const to = left.filter(l => now().includes(l) || last).sort((c, d) => Math.hypot(c.x - me.x, c.z - me.z) - Math.hypot(d.x - me.x, d.z - me.z))[0] ?? left[0];
        if (run?.to !== to) run = { to, steps: runner(to, middle(homes.find(s => s.n === to.n)!), w.openLand) };
        return run.steps(me);
      },
      more: (me, dt) => {
        falling.t += dt;
        near.t += dt;
        listen(p, night);
        auto ||= walking.pilot;
        if (pops >= 0) {
          // The third stone still sits in its own hole, and whistles. Then it does not.
          pops += dt;
          const l = left[0];
          const d = Math.hypot(me.x - l.x, me.z - l.z);
          const v = night.view(l);
          v.to = 0.1 + Math.min(0.25, pops * 0.04);
          if (pops > 2.2 && (d < 15 || pops > 9)) {
            pops = -1;
            v.to = 1;
            crack(panOf(p, v.at));
            w.shake = Math.max(w.shake, 0.6);
            night.spark(v.at, 8, 0.4, '#fff0d0');
            w.dust.puff({ at: v.at, n: 16, speed: V(0, 15, 0), spread: 3, size: 0.5, grows: 2, life: 1.6, a: 0.5, color: '#dfeaff', drag: 0.6 });
          }
        }
        for (const l of now()) {
          const d = Math.hypot(me.x - l.x, me.z - l.z);
          if (d < 9 && near.low < 5) near.t = Math.min(near.t, 12);
          if (d < 7) radio('near');
          // Under the roof, and no idea how to get up there.
          if (l.ramp && d < 15 && me.y < l.y - 2 && (near.low += dt) > 5) { near.t = Math.max(near.t, 21); radio('ramp'); }
          if (walking.pilot && l.kind !== 'top' && canReach(l, me) && me.ground) p.nudge(String(leaks.indexOf(l)));
          if (inFountain(l, me)) p.nudge('top');
        }
        const pushed = airOf(now(), me);
        if (Math.hypot(pushed.windX ?? 0, pushed.windZ ?? 0) > 9) radio('jet');
        if (falling.t > 70 && shut.size < 2) radio('slow');
      },
    });
    going = walking;
    p.enter(walking);
    walking.pilot = falling.auto;
    if (first) p.talk.call(lines(p, today(p).go)[0], 4.5);
    first = false;
    yield () => walking.answer !== null;
    const l = walking.answer === 'top' ? leaks.find(q => q.kind === 'top')! : leaks[Number(walking.answer)];
    falling.auto = walking.pilot;
    const tries = falling.tries.get(l) ?? 0;
    const holding = new Patching(p, night.view(l), {
      tries, seed: g.seed + l.n * 7 + tries * 3, helper: today(p).auto ?? 'Let Uma do it', yaw: yawOver(p, l),
      more: () => listen(p, night),
    });
    going = holding;
    p.enter(holding);
    holding.pilot = falling.auto;
    yield () => holding.answer !== null;
    falling.auto = holding.pilot;
    auto ||= holding.pilot;
    if (holding.answer === 'off') {
      falling.tries.set(l, tries + 1);
      falling.off++;
      radio('blown');
      continue;
    }
    shut.add(l);
    listen(p, night);
    cheers(l);
    if (shut.size === 1) radio('first');
    if (shut.size === 2) {
      radio('second');
      // Everybody runs to the last one, to help by looking.
      gather(p, all, leaks.find(q => !shut.has(q))!);
    }
  }
  void going;

  // ---------- it is quiet, and everybody looks up ----------

  hisses([]);
  const end = leaks.find(l => l.kind === 'top') ?? b ?? a;
  const me = { x: w.me.x, y: w.me.y, z: w.me.z };
  night.hits = 0.25;
  night.onHit = () => {};
  w.pilot.wind = { x: 0, z: 0 };
  for (const id of all) { const s = w.person(id); if (s.model.visible) { s.do('look'); s.sees = { x: s.x + 60, y: 70, z: s.z - 40 }; } }
  const q = Math.atan2(0.62, -0.5);
  yield* p.may((function* () {
    p.enter(new Film(p, (shot, t) => {
      // From low behind the people: nightcaps, a patched house, and the sky.
      const r = 20 + t * 0.25;
      const c = { x: end.x - Math.sin(q) * r + Math.cos(q) * 2, z: end.z - Math.cos(q) * r - Math.sin(q) * 2 };
      shot.eye = V(c.x, w.land.at(c.x, c.z) + 2.3, c.z);
      shot.aim = V(end.x, me.y + 1.2 + smooth(1, 7, t) * 1.2, end.z);
      shot.wide = 56;
      shot.model = 0.1;
      shot.shadows = 46;
      shot.speed = 2.4;
    }, t => {
      w.pilot.watch = { x: me.x + 60, y: 90, z: me.z - 48 };
      // Now that nobody has to be afraid of them, there are more than ever.
      night.much = 0.5 + 3.2 * smooth(0.8, 4, t) - 2.6 * smooth(6, 8.5, t);
    }));
    p.cutTo();
    yield 5.2;
    night.great(1.25);
    whoosh(-0.1);
    yield 3.4;
  })());
  p.game = keepBest(p.game!, 'stones', auto ? 1 : falling.off <= 1 ? 3 : 2);
  yield* p.dark(1.1);
  w.pilot.watch = null;
  night.remove();
  undress();
  homes.forEach(s => w.town.light(s.n, null));
  w.shipLight(null);
  for (const id of all) { const s = w.person(id); s.sees = null; s.do(''); }
  robot.sees = null;
}

/** From which side a sound comes, -1 left to 1 right. */
export function panOf(p: Play, at: THREE.Vector3): number {
  const c = p.world.stage.camera;
  const right = V(1, 0, 0).applyQuaternion(c.quaternion);
  const to = at.clone().sub(c.position);
  return clamp(to.dot(right) / Math.max(4, to.length()), -1, 1);
}
/** Three streams, as loud as they are near. */
function listen(p: Play, night: StonyNight) {
  const me = p.world.pilot.visible ? V(p.world.me.x, p.world.me.y + 1.5, p.world.me.z) : p.world.stage.camera.position;
  hisses(night.views.map(v => {
    const d = v.at.distanceTo(me);
    const sings = v.l.kind === 'top' ? 1 : 0;
    return { loud: (sings ? Math.max(v.now, v.now > 0.02 ? 0.35 : 0) : v.now) * clamp(1.12 / (1 + (d / 11) ** 1.7) - 0.03), side: panOf(p, v.at), sings: sings * (1.1 - v.now * 0.7) };
  }));
}
const middleOf = (p: Play) => p.game!.town.reduce((m, s) => ({ x: m.x + (s.i * 14) / p.game!.town.length, z: m.z + (s.j * 14) / p.game!.town.length }), { x: 0, z: 0 });
/** The camera looks over the roof towards the most of the town, and the falling stars behind it. */
const yawOver = (p: Play, l: Leak) => {
  const mid = middleOf(p);
  return Math.hypot(mid.x - l.x, mid.z - l.z) < 6 ? 2.2 : Math.atan2(mid.x - l.x, mid.z - l.z);
};

/** People come out of their doors, one after the other, and show where it hisses. */
function comeOut(p: Play, all: string[], leaks: Leak[]) {
  const w = p.world;
  all.forEach((id, i) => {
    const l = leaks[i % Math.min(2, leaks.length)];
    const s = w.person(id);
    const doors = p.game!.town.filter(h => h.id === 'home' || h.id === 'school' || h.id === 'canteen').map(h => w.town.door(h.n)).sort((c, d) => Math.hypot(c.x - l.x, c.z - l.z) - Math.hypot(d.x - l.x, d.z - l.z));
    const door = doors[i % Math.min(3, doors.length)];
    if (!door) return;
    p.later(0.8 + i * 0.4, () => {
      s.put(door.x, door.z, door.turn + Math.PI);
      const at = i === leaks.indexOf(l) && l.ramp ? besideRamp(l) : ringSpot(p, l, i, 9);
      s.hurry = true;
      s.go(at.x, at.z, () => { s.face(l.x, l.z); s.do('point'); });
    });
  });
}
/** Once two are shut, everybody stands round the last one. */
function gather(p: Play, all: string[], l: Leak) {
  const w = p.world;
  all.forEach((id, i) => p.later(1.5 + i * 0.16, () => {
    const s = w.person(id);
    if (!s.model.visible) return;
    const at = i === 0 && l.ramp ? besideRamp(l) : ringSpot(p, l, i, 10);
    s.do('');
    s.hurry = true;
    s.go(at.x, at.z, () => { s.face(l.x, l.z); s.do(i % 3 ? 'look' : 'point'); });
  }));
}
/** Somebody stands at the lower end of the ramp and points: this is the way up. */
function besideRamp(l: Leak) {
  const { x, z, a, long } = l.ramp!;
  return { x: x + Math.sin(a) * (long - 0.4) + Math.cos(a) * 2.4, z: z + Math.cos(a) * (long - 0.4) - Math.sin(a) * 2.4 };
}
/** A place beside a hole, never in its stream. */
function ringSpot(p: Play, l: Leak, i: number, r: number) {
  const house = middle(p.game!.town.find(s => s.n === l.n)!);
  const flat = Math.hypot(l.d[0], l.d[2]) > 0.3;
  const out = flat ? Math.atan2(l.d[0], l.d[2]) : 0;
  const k = Math.floor(i / 2);
  let a = flat ? out + (k % 2 ? 1 : -1) * (0.95 + Math.floor(k / 2) * 0.24) : (i * 0.618 * TAU) % TAU;
  // Nobody stands in front of the ramp.
  if (l.ramp && Math.cos(a - l.ramp.a) > 0.7) a += 1.1;
  const far = r + (i % 3) * 1.3;
  return { x: house.x + Math.sin(a) * far, z: house.z + Math.cos(a) * far };
}
