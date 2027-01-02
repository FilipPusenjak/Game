// The thirteenth day: the ground does not breathe. One climbs down into the cold cave, pushes three stones out of its throat, and is blown home.
import * as THREE from 'three';
import { burst, chime, creak, flap, groan, knock } from '../../caveSound';
import type { Scene } from '../../flow';
import { Caving, Down } from '../../modes/caving';
import { Film } from '../../modes/mode';
import { Sailing } from '../../modes/sailing';
import { tune } from '../../music';
import type { Play } from '../../play';
import { behind, COLD_WAY as WAY, COLUMNS, groundAt, pushStone, ripe, rockStone, wayFrom, type Sail, type Stone } from '../../rules/cave';
import { CELL } from '../../rules/land';
import { clamp, mix, smooth } from '../../rules/noise';
import { middle, yards } from '../../rules/town';
import { around, heightAt, noSteps, roomNear, walkTo, type Steps, type Walker } from '../../rules/walk';
import { AIR } from '../../scene/air';
import { CRACK } from '../../scene/canyonEnd';
import { DustSea, opens, Umbrella } from '../../scene/dustSea';
import { V, type World } from '../../world';
import { asks, roam } from '../roam';
import { goal, lines, radio, scene, today, words } from '../words';
import { alone, glides, make } from './lungMates';

/** Where one comes down, and the middle of the hole that the dust leaves open. */
export const HOME = { x: -34, z: 14, r: 72 };
/** How high one is blown, and how long it takes. */
const [TOP, UP] = [88, 4.6];

/** Percival's umbrella hangs on the pilot's back until it is needed. */
export function carries(p: Play): Umbrella {
  const w = p.world;
  const u = new Umbrella();
  w.pilot.add(u.group);
  onBack(u);
  const gone = () => { u.remove(); w.tidy.delete(gone); w.pilot.rotation.z = 0; };
  w.tidy.add(gone);
  return u;
}
function onBack(u: Umbrella) { u.open = 0; u.show(); u.group.scale.setScalar(0.72); u.group.position.set(0.34, 0.5, -0.66); u.group.rotation.set(-0.08, 0, 0.5); }
function overHead(u: Umbrella) { u.group.scale.setScalar(1); u.group.position.set(0, 1.5, 0.34); u.group.rotation.set(0.1, 0, 0); }

export function* noBreath(p: Play): Scene {
  const w = p.world;
  w.breathes = false;
  const noor = w.person('noor');
  const ask = asks(p, 'noor', function* () { yield* p.say(lines(p, today(p).go)); });
  noor.free = false;
  yield* roam(p, { goal: goal(p, 'feel'), deeds: () => [{ ...ask, x: noor.x, z: noor.z }] });
  noor.free = true;
  w.person('percival').hide();
  const percival = w.person('percival');
  percival.put(CRACK.x - 3.6, CRACK.z + 2.4, -1.2);
  percival.free = false;
  percival.do('');
  percival.holds = 'lamp';
  const d = new Down(p, true);
  p.aside(make(d));
  let u: Umbrella | null = null;
  yield* roam(p, {
    goal: goal(p, 'go'), alone: true,
    deeds: () => [{
      id: 'crack', x: CRACK.x, z: CRACK.z, r: 4.4, high: 3.4, says: words.labels.crack, lamp: 'orange', last: true,
      go: function* () { percival.face(w.me.x, w.me.z); percival.do('give', 2.4); yield* p.say(scene(p, 'umbrella')); u ??= carries(p); yield 0.7; },
    }],
  });
  yield* p.dark(2.2);
  yield () => d.ready;
  const mine = u ?? carries(p);
  yield* coldWay(p, d);
  yield* throat(p, d);
  yield* itBreathes(p, d, mine);
  yield* sailHome(p, mine);
}

/** Cold, grey and silent: small jumps from block to block. */
export function* coldWay(p: Play, d: Down): Scene {
  const w = p.world;
  alone(p);
  w.standUp(0, 0);
  d.enter();
  Object.assign(d.view.now, { day: 0.25, lamp: 1, cold: 1, ripple: 0, lake: 0, ember: 0, wave: 0, rain: 0 });
  w.breathes = false;
  tune('quiet');
  // Somebody small with a small lamp, and the dark round about.
  w.me = { ...w.me, ...d.at(-69.4, -45.4), y: d.cave.y + d.cave.top(-69.4, -45.4), turn: 1.9 };
  w.pilot.jumpCut();
  w.pilot.do('');
  p.enter(new Film(p, glides(d, [[0, [-58.6, -49.6, 18.9], [-68, -46, 22], 52], [3.4, [-60, -48.8, 19.3], [-68.4, -45.6, 22], 48]])));
  p.cutTo();
  p.light();
  yield* p.may((function* () { yield 2.9; })());
  p.cutTo();
  let i = 0;
  let go: ((me: Walker) => Steps) | null = null;
  let stuck = 0;
  // Whoever has lost the path, or does not get on, is led there from wherever they are.
  let lost: ((me: Walker) => Steps) | null = null;
  let was = { u: 0, v: 0, calls: 0 };
  const pilot = (me: Walker): Steps => {
    const { u, v, h } = d.me;
    if (++was.calls > 100) { if (Math.hypot(u - was.u, v - was.v) < 1.2) lost ??= wayFrom(d.cave, [0, -8]); was = { u, v, calls: 0 }; }
    if (WAY.every(q => Math.hypot(u - q[0], v - q[1]) > 9)) lost ??= wayFrom(d.cave, [0, -8]);
    if (lost) return lost(me);
    while (i < WAY.length - 1 && Math.hypot(u - WAY[i][0], v - WAY[i][1]) < 1.5) { i++; go = null; }
    // Whoever has gone a part of the way by hand does not turn round.
    WAY.forEach((q, n) => { if (n > i && Math.hypot(u - q[0], v - q[1]) < 3 && Math.abs(d.cave.top(...q) - h) < 2.5) { i = n; go = null; } });
    go ??= walkTo(d.at(...WAY[i]), d.cave, { close: 0.6 });
    const cam = Math.atan2(WAY[i][0] - u, WAY[i][1] - v);
    const ahead = d.cave.top(u + Math.sin(cam) * 1.3, v + Math.cos(cam) * 1.3);
    const dry = i > 7 && i < 14;
    stuck = Math.hypot(me.vx, me.vz) < 0.3 ? stuck + 1 : Math.max(0, stuck - 2);
    return { ahead: 1, right: stuck > 40 ? 0.8 : 0, run: dry, jump: !me.ground || (ahead > h + 0.4 && !me.held), cam };
  };
  p.later(1.2, () => radio(p, 'quiet', 4.5));
  yield* p.play(new Caving(p, d, {
    from: { ...d.at(-62, -48), turn: 1.9 }, goal: goal(p, 'down'), lamp: true, pilot,
    things: () => [{ id: 'hole', ...d.at(0, -4), says: '', lamp: 'orange', high: 3.4, sign: true }],
    more: me => {
      const { u, v } = d.me;
      if (me.sprang) radio(p, 'climb', 5);
      if (u > -14) radio(p, 'cold', 6);
      if (Math.hypot(u, v) < 9.6 && me.ground) p.nudge('there');
    },
  }));
}

/** A place for the camera between two columns, as much at the side of whoever stands there as it can. */
function between(mine: number): number {
  const aside = (a: number) => Math.abs(Math.abs(Math.atan2(Math.sin(a - mine), Math.cos(a - mine))) - 1.2);
  return COLUMNS.slice(1).map((c, i) => (c.a + COLUMNS[i].a) / 2).sort((x, y) => aside(x) - aside(y))[0];
}

/** Three stones, and each has its own rhythm. */
export function* throat(p: Play, d: Down): Scene {
  const w = p.world;
  const { stones } = d.cave;
  const { now } = d.view;
  const left = () => stones.filter(s => !s.falls && !s.gone);
  const at = (s: Stone) => behind(s, d.cave);
  const nearest = (me: Walker) => left().sort((a, b) => Math.hypot(at(a).x - me.x, at(a).z - me.z) - Math.hypot(at(b).x - me.x, at(b).z - me.z))[0] ?? null;
  let quiet = 0;
  let last: Stone = stones[0];
  let lurch = 0;
  const push = (s: Stone) => {
    if (s.rest > 0 || s.falls) return;
    const good = pushStone(s);
    w.pilot.do('push', 0.42);
    last = s;
    if (good) { lurch = 1; creak(0.5 + 0.5 * clamp(s.good / s.takes)); w.shake = Math.max(w.shake, 0.12); dust(s, 5); } else { knock(0.25); lurch = -0.5; }
  };
  const dust = (s: Stone, n: number) => w.dust.puff({ at: V(s.x, d.cave.at(s.x, s.z) + 0.4, s.z), speed: V(0, 1.2, 0), n, spread: 2.4, size: 0.4, grows: 1, life: 1.4, a: 0.22, color: '#7f8791', falls: 1.5, drag: 1 });
  let go: { s: Stone; walk: (me: Walker) => Steps } | null = null;
  const rocks: Caving = new Caving(p, d, {
    goal: goal(p, 'stones'), lamp: true,
    things: () => left().map((s, i) => ({ id: `stone${i}`, ...at(s), y: d.cave.at(at(s).x, at(s).z), r: 2.1, high: 3.6, says: words.labels[ripe(s) ? 'pushNow' : 'pushWait'], lamp: 'orange' as const })),
    use: id => { const s = left()[Number(id.slice(5))]; if (s) push(s); return true; },
    pilot: me => {
      const s = nearest(me);
      if (!s) return noSteps();
      if (go?.s !== s) go = { s, walk: walkTo(at(s), d.cave, { close: 0.35 }) };
      if (Math.hypot(at(s).x - me.x, at(s).z - me.z) > 0.55) return go.walk(me);
      if (ripe(s)) push(s);
      return noSteps();
    },
    more: (me, dt) => {
      const n = left().length;
      rocks.trip.goal = goal(p, ['up', 'one', 'two', 'stones'][n]);
      // Whoever stands at a stone leans against it.
      const s = nearest(me);
      if (s && Math.hypot(at(s).x - me.x, at(s).z - me.z) < 1.3 && Math.hypot(me.vx, me.vz) < 1.6) {
        const to = Math.atan2(s.x - me.x, s.z - me.z);
        me.turn += Math.atan2(Math.sin(to - me.turn), Math.cos(to - me.turn)) * Math.min(1, dt * 9);
        last = s;
      }
      const mine = s && Math.hypot(at(s).x - me.x, at(s).z - me.z) < 2.1 ? s : null;
      lurch *= Math.exp(-5 * dt);
      stones.forEach(x => {
        const what = rockStone(x, dt, x === mine);
        if (what === 'falls') {
          const k = 3 - left().length;
          knock(1);
          dust(x, 16);
          w.shake = Math.max(w.shake, 0.3);
          p.later(0.9, () => { groan(k); w.shake = Math.max(w.shake, 0.28 + k * 0.1); });
          p.later(1.1, () => { now.ember = 0.5 + 0.3 * k; });
          p.later(1.9, () => radio(p, ['first', 'second', 'third'][k - 1], k === 3 ? 4.5 : 4));
        }
      });
      // After every stone it glows a little more, and goes out again slowly.
      now.ember += ((3 - n) * 0.16 - now.ember) * (1 - Math.exp(-0.7 * dt));
      now.climbs = 7 + now.ember * 8;
      if (n === 0 && stones.every(x => x.gone) && (quiet += dt) > 2.6) p.nudge('free');
    },
  });
  // From the side, low: the stone, whoever pushes it, and the glow between them.
  rocks.watches = () => {
    const s = last.gone || last.falls > 0.9 ? nearest(w.me) ?? last : last;
    last = s;
    const [su, sv] = [s.x - d.cave.x, s.z - d.cave.z];
    const a = Math.atan2(su, sv);
    const side = between(a);
    const y = d.cave.at(s.x, s.z);
    return {
      eye: V(d.cave.x + Math.sin(side) * 7.6, y + 3.9, d.cave.z + Math.cos(side) * 7.6),
      aim: V(d.cave.x + Math.sin(a) * 2.9 + lurch * -Math.sin(a) * 0.25, y + 1.6, d.cave.z + Math.cos(a) * 2.9 - lurch * Math.cos(a) * 0.25), wide: 50,
    };
  };
  yield* p.play(rocks);
}

/** A silence. Then all of it at once. */
export function* itBreathes(p: Play, d: Down, u: Umbrella): Scene {
  const w = p.world;
  const light = d.view.now;
  const y0 = groundAt(0, 0);
  const above = new Above(w);
  const start = { u: d.me.u, v: d.me.v };
  const l = Math.hypot(start.u, start.v) || 1;
  const edge = { u: (start.u / l) * 3.6, v: (start.v / l) * 3.6 };
  const stand = (x: number, z: number, y: number, turn: number, more: Partial<Walker> = {}) => { w.me = { ...w.me, ...d.at(x, z), y: d.cave.y + y, turn, vx: 0, vz: 0, vy: 0, ground: true, hit: 0, ...more }; };
  stand(edge.u, edge.v, d.cave.top(edge.u, edge.v), Math.atan2(-edge.u, -edge.v));
  w.pilot.jumpCut();
  w.pilot.do('kneel');
  p.talk.clear();
  const side = between(Math.atan2(edge.u, edge.v));
  const [su, sv] = [Math.sin(side), Math.cos(side)];

  // One looks down into the hole, and nothing happens.
  p.enter(new Film(p, glides(d, [[0, [su * 7.4, sv * 7.4, y0 + 2.5], [edge.u * 0.45, edge.v * 0.45, y0 + 1.1], 46], [3.4, [su * 6.6, sv * 6.6, y0 + 2.2], [edge.u * 0.5, edge.v * 0.5, y0 + 1.15], 44]]), (_, dt) => { light.ember *= Math.exp(-1.6 * dt); light.lamp = 1; }));
  p.cutTo();
  yield 2.9;

  // From below, through the whole hall
  tune(null);
  burst();
  d.view.lightFrom(0, 0, y0);
  d.to = {};
  d.breathes = true;
  Object.assign(d.b, { part: 'chimney', last: true, best: 5, t: 0 });
  const hall = glides(d, [[0, [-14, -47, 3.4], [-1, -20, 6.5], 60], [2.2, [-15.5, -48.5, 3], [-1, -20, 9], 64]]);
  p.enter(new Film(p, hall, t => {
    light.wave = 9 + 130 * smooth(0, 1.9, t) ** 1.25;
    light.lake = smooth(0.35, 1.4, t) * 1.2;
    light.rain = smooth(0.3, 1.2, t);
    light.ripple = 1;
    light.cold = 1 - smooth(0, 0.3, t);
    light.ember = 2.4 * smooth(0, 0.25, t);
    light.climbs = 6 + 50 * smooth(0.1, 1.1, t);
    w.shake = Math.max(w.shake, 0.35);
    return { wind: 0.5, fire: 0.25 };
  }));
  p.cutTo();
  w.flashes = Math.max(w.flashes, 0.35);
  for (let i = 0; i < 7; i++) chime(2 + i * 0.8, 0.7, 0.2 + i * 0.09);
  stand(0, 0, y0 + 1, 2, { ground: false });
  w.pilot.do('');
  yield 2.3;

  // Up the chimney, past the eye
  p.enter(new Film(p, (shot, t) => {
    const y = y0 + 3 + 9 * t + 11 * t * t;
    shot.eye = d.spot(2.6, -1.4, 36);
    shot.aim = d.spot(0.2, 0.1, Math.min(y, 34));
    shot.wide = mix(62, 74, t / 1.6);
    shot.speed = 40;
    shot.model = 0.1;
    shot.shadows = 58;
  }, t => {
    const y = y0 + 3 + 9 * t + 11 * t * t;
    stand(Math.sin(t * 4) * 1.1, Math.cos(t * 4) * 1.1, y, 2 + t * 3.4, { ground: false, vy: 9 + 22 * t, air: 1 + t });
    Object.assign(light, { ember: 2.6, climbs: 60, day: 1 });
    w.shake = Math.max(w.shake, 0.3);
    w.flashes = Math.max(w.flashes, smooth(1.05, 1.5, t) * 0.95);
    return { wind: 0.9, fire: 0.3 };
  }));
  p.cutTo();
  w.pilot.jumpCut();
  yield 1.5;
  d.remove();
  yield* outOfTheGround(p, u, above);
}

/** Out of the ground and through the brown dust, into the sun above it. */
function* outOfTheGround(p: Play, u: Umbrella, above: Above): Scene {
  const w = p.world;
  const { sea } = above;
  w.standUp(CRACK.x, CRACK.z, -1.19);
  w.hour(17.1);
  w.breathes = true;
  for (const s of w.people.values()) if (s.id === 'percival') s.hide();
  w.rover.visible = true;
  const y0 = w.land.at(CRACK.x, CRACK.z) + 2;
  const high = (t: number) => y0 + (TOP - y0) * (1 - Math.max(0, 1 - t / UP) ** 2.3);
  sea.level = 24;
  sea.much = 1;
  sea.hole = { ...HOME, r: 0 };
  overHead(u);
  above.show();
  const s = w.stage.sunDir;
  const flat = Math.hypot(s.x, s.z) || 1;
  const sun = { x: s.x / flat, z: s.z / flat };
  let burstOut = false;
  let opened = -1;
  w.flashes = 0.9;
  const film: Film = new Film(p, (shot, t) => {
    const { me } = w;
    shot.model = 0.14;
    shot.shadows = 60;
    shot.light = V(me.x, me.y, me.z);
    if (t < 0.95) {
      // Still in the brown
      const eye = V(CRACK.x - sun.x * 9 + sun.z * 4, y0 + 2.5 + t * 26, CRACK.z - sun.z * 9 - sun.x * 4);
      shot.eye = eye;
      shot.aim = V(me.x, me.y + 1, me.z);
      shot.wide = 64;
      shot.speed = 50;
      return;
    }
    // First far away, to see how high it goes. Then the camera comes near, and everything is quiet.
    const near = smooth(2.6, 7.6, t);
    const back = mix(34, 13, near);
    const off = mix(8, -2, near);
    shot.eye = V(mix(CRACK.x, me.x, near) - sun.x * back + sun.z * off, Math.max(sea.level + 9, me.y - mix(13, 1.2, smooth(1.4, 4.6, t))), mix(CRACK.z, me.z, near) - sun.z * back - sun.x * off);
    const aside = mix(5, 2.4, near);
    shot.aim = V(me.x - sun.z * aside, me.y + mix(2, 1.2, near), me.z + sun.x * aside);
    shot.wide = mix(52, 56, near);
    shot.speed = t < 1.1 ? 400 : 6;
  }, (t, dt) => {
    const y = t < UP ? high(t) : TOP - 1.1 * (t - UP) ** 1.5 * (opened > 0 ? 0.55 : 1);
    const k = smooth(0.5, UP, t);
    const before = w.me.y;
    w.me = { ...w.me, x: CRACK.x - 9 * k, z: CRACK.z + 3.6 * k, y, turn: t < UP + 0.6 ? -1.19 + (1 - smooth(0, UP + 0.6, t)) * 12 : -1.19, vx: -2, vz: 0.8, vy: clamp((y - before) / Math.max(dt, 0.004), -6, 30), ground: false, air: 1 + t, hit: 0 };
    const out = y > sea.at(w.me.x, w.me.z);
    if (!out) {
      w.weather = 0.85;
      w.shake = Math.max(w.shake, 0.25);
      for (let i = 0; i < 2; i++) w.dust.puff({ at: V(w.me.x + (Math.random() - 0.5) * 10, y + 9 + Math.random() * 7, w.me.z + (Math.random() - 0.5) * 10), speed: V(0, 16, 0), n: 2, spread: 4, size: 2.6, grows: 4, life: 0.9, a: 0.4, color: '#c0764a', drag: 0.3 });
    } else if (!burstOut) {
      burstOut = true;
      w.weather = w.stage.storm = w.stage.hush = 0;
      const at = sea.at(w.me.x, w.me.z);
      for (let i = 0; i < 110; i++) {
        const a = i * 2.4;
        const r = Math.sqrt((i % 23) / 23) * 6;
        const up = 30 - r * 2.6 + (i % 5) * 2;
        w.dust.puff({ at: V(w.me.x + Math.sin(a) * r, at - 3, w.me.z + Math.cos(a) * r), speed: V(Math.sin(a) * (1 + r * 0.9), up, Math.cos(a) * (1 + r * 0.9)), n: 1, spread: 1.2, size: 3.6, grows: 5.5, life: 4.2, a: 0.42, color: ['#ffdcb8', '#ffc795', '#f0a877'][i % 3], falls: 9, drag: 0.45 });
      }
    } else w.weather = 0;
    if (out && t < 2.6 && Math.random() < dt * 60) w.dust.puff({ at: V(w.me.x + (Math.random() - 0.5) * 3, mix(sea.level, y, Math.random() * 0.8), w.me.z + (Math.random() - 0.5) * 3), speed: V(0, 9, 0), n: 1, spread: 1.4, size: 1.2, grows: 3.4, life: 2.8, a: 0.34, color: '#ffd4ac', falls: 5, drag: 0.6 });
    // At the very top, when one thinks that it is over, it opens.
    if (opened < 0 && t > UP + 0.9) { opened = 0; flap(); w.pilot.do('hang'); tune('town'); }
    if (opened >= 0) { opened += dt; u.open = opens(opened); u.show(); }
    film.pace = mix(1, 0.55, smooth(3.4, 4.4, t) * (1 - smooth(6.4, 7.2, t)));
    return { wind: out ? 0.25 * (1 - smooth(1.4, 3.6, t)) : 0.9 };
  });
  p.enter(film);
  p.cutTo();
  w.pilot.jumpCut();
  p.later(2.6, () => radio(p, 'blown', 4));
  p.later(7, () => radio(p, 'sky', 4.5));
  yield* p.may((function* () { yield 9.2; })());
  u.open = 1;
  u.show();
  w.weather = 0;
}

/** The sea of dust for as long as somebody is above it. The air over it is clear, and it lights everybody from below. */
class Above {
  sea: DustSea;
  private stop: () => void;
  private was: World['dims'] = null;
  private shown = false;
  private hidden = false;
  constructor(private w: World) {
    this.sea = new DustSea(w.land, { x: 170, z: -60 });
    this.sea.mesh.visible = false;
    w.scene.add(this.sea.mesh);
    this.stop = w.also(dt => {
      if (!this.shown) return;
      this.sea.move(dt, w.stage.sunDir, (w.scene.fog as THREE.FogExp2).color);
      // Nobody can see the town through the dust, so the computer need not draw it.
      this.hides(this.sea.much > 0.9 && this.sea.hole.r < 4 && w.me.y > this.sea.level + 14);
    });
    w.tidy.add(this.remove);
    now.set(w, this);
  }
  private hides(away: boolean) {
    if (away === this.hidden) return;
    this.hidden = away;
    for (const o of [this.w.town.group, this.w.places.group]) o.visible = !away;
  }
  show() {
    const { w } = this;
    this.shown = true;
    this.was = w.dims;
    w.dims = stage => {
      const k = w.weather > 0.1 ? 0 : this.sea.much;
      (w.scene.fog as THREE.FogExp2).density *= mix(1, 0.45, k);
      AIR[7] *= mix(1, 0.45, k);
      stage.fill.groundColor.lerp(GOLD, 0.5 * k);
      stage.fill.intensity *= 1 + 0.25 * k;
    };
  }
  remove = () => {
    if (this.shown) this.w.dims = this.was;
    this.hides(false);
    this.stop();
    this.sea.remove();
    this.w.tidy.delete(this.remove);
    now.delete(this.w);
  };
}
const now = new WeakMap<World, Above>();
const GOLD = new THREE.Color('#ffb070');

/** Down to the town under Percival's umbrella. Percival has only his hat. */
export function* sailHome(p: Play, u: Umbrella): Scene {
  const w = p.world;
  const above = now.get(w) ?? new Above(w);
  const { sea } = above;
  const percival = w.person('percival');
  percival.free = false;
  percival.holds = null;
  const him = { x: 0, z: 0, y: -60, here: false };
  percival.floor = { at: () => him.y };
  const from: Sail = { x: w.me.x, y: w.me.y, z: w.me.z, turn: -1.19, vy: -0.6, speed: 3, bank: 0, t: 0 };
  // Those who live here come out and look up.
  let called = false;
  yield* p.play(new Sailing(p, sea, u, {
    from, home: HOME, goal: goal(p, 'sail'), room: (x, z) => placeFor(w, x, z), glass: glass(w),
    more: (s, dt) => {
      // He comes up out of the dust ahead on the left, and floats along.
      const a = s.turn + 0.5;
      const to = { x: s.x + Math.sin(a) * 13, z: s.z + Math.cos(a) * 13, y: s.y - 1.4 + Math.sin(s.t * 0.8) * 1.1 };
      if (s.t > 3.5 && !him.here) { him.here = true; him.x = to.x; him.z = to.z; him.y = sea.at(to.x, to.z) - 3; percival.put(to.x, to.z, s.turn); percival.do('hat'); }
      if (him.here) {
        const k = 1 - Math.exp(-1.5 * dt);
        him.x += (to.x - him.x) * k;
        him.z += (to.z - him.z) * k;
        him.y += (to.y - him.y) * (1 - Math.exp(-0.9 * dt));
        him.y = Math.max(him.y, w.land.at(him.x, him.z));
        percival.x = him.x;
        percival.z = him.z;
        percival.turn = s.turn + Math.sin(s.t * 0.5) * 0.8;
      }
      if (!called && sea.hole.r > 60) { called = true; w.everybody('cheer', 9); percival.do('hat'); }
      sea.much = 1 - smooth(20, 4, s.y) * 0.999;
    },
  }));
  above.remove();
  yield* landed(p, u, him);
}
/** Nothing stands here up to this height: no wall, no roof, and no yard under glass. */
const isFree = (w: World, all: { x: number; z: number }[], x: number, z: number, high: number) =>
  all.every(y => Math.abs(y.x - x) > CELL * 0.62 || Math.abs(y.z - z) > CELL * 0.62) && heightAt({ at: w.openLand.at, up: w.openLand.up, walls: around(w.openLand, x, z, 1).map(n => n.w) }, x, z, 999) < high;
const glass = (w: World) => yards(w.stands).map(middle);
/** The nearest place with room for everybody who comes running, and for the camera. In a very full town any free place will do. */
function placeFor(w: World, x0: number, z0: number): { x: number; z: number } {
  const all = glass(w);
  for (let r = 0; r <= 45; r += 1.5) for (let i = 0; i < (r ? 24 : 1); i++) {
    const [x, z] = [x0 + Math.sin(i * 0.262) * r, z0 + Math.cos(i * 0.262) * r];
    const low = w.land.at(x, z);
    if ([0, 2, 4, 6.5].every(q => [0, 1, 2, 3, 4, 5, 6, 7].every(a => isFree(w, all, x + Math.sin(a * 0.785) * q, z + Math.cos(a * 0.785) * q, low + 0.8)))) return { x, z };
  }
  return roomNear(w.openLand, x0, z0);
}
function* landed(p: Play, u: Umbrella, him: { x: number; z: number; y: number; here: boolean }): Scene {
  const w = p.world;
  const percival = w.person('percival');
  const { me } = w;
  // Everybody needs a free place on the ground, also when one has come down on a roof.
  const free = (a: number, r: number) => roomNear(w.openLand, me.x + Math.sin(a) * r, me.z + Math.cos(a) * r);
  const spot = free(me.turn + 0.9, 3.4);
  const y = him.here ? Math.max(him.y, w.land.at(spot.x, spot.z) + 5) : w.land.at(spot.x, spot.z) + 12;
  const start = { x: him.here ? him.x : spot.x, z: him.here ? him.z : spot.z };
  w.dust.puff({ at: V(me.x, me.y + 0.1, me.z), n: 22, spread: 4, size: 0.7, grows: 1.8, life: 1.4, a: 0.35, color: '#f0b58a', drag: 2 });
  const friends = ['uma', 'ben', 'ada', 'tom', 'jun', 'olga', 'rosa'].map(w.person).filter(s => s.model.visible).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)).slice(0, 4);
  friends.forEach((s, i) => { const to = free(me.turn - 0.3 - i * 0.6, 4.6); s.go(to.x, to.z, () => { s.face(me.x, me.z); s.do('cheer', 5); }); });
  // The camera looks for a side from which no house stands in the way.
  const all = glass(w);
  const clear = (a: number) => [3, 5, 7, 9.5].every(r => [-0.16, 0, 0.16].every(q => isFree(w, all, me.x + Math.sin(a + q) * r, me.z + Math.cos(a + q) * r, me.y + 1.1 + r * 0.19)));
  const side = [2.75, -2.75, 2.3, -2.3, 3.1, 1.8, -1.8, 1.2, -1.2, 0.5, -0.5].find(a => clear(me.turn + a));
  /** One may have come down on a roof. */
  const up = clamp(me.y - w.land.at(spot.x, spot.z), 0, 6);
  const eye = { a: me.turn + (side ?? 2.75), up: side === undefined ? 8 : 2.9 };
  // The pilot turns to whoever is there already, and one sees a face.
  const looks = me.turn + 1.1;
  const film = new Film(p, (shot, t) => {
    const a = eye.a + t * 0.03;
    const r = 9.5 + up;
    shot.eye = V(w.me.x + Math.sin(a) * r, w.me.y + eye.up, w.me.z + Math.cos(a) * r);
    shot.aim = V(mix(w.me.x, spot.x, 0.3), w.me.y + 1.5 - up * 0.42, mix(w.me.z, spot.z, 0.3));
    shot.wide = 46;
    shot.speed = 2.6;
    shot.model = 0.35;
    shot.shadows = 50;
  }, (t, dt) => {
    w.me = { ...w.me, turn: w.me.turn + (looks - w.me.turn) * (1 - Math.exp(-2.5 * dt)) };
    // The umbrella folds itself up, as an umbrella from a good house does.
    u.open = 1 - smooth(0.9, 1.5, t);
    u.show();
    if (u.open <= 0) onBack(u);
    const k = smooth(0, 2.4, t);
    him.x = mix(start.x, spot.x, k);
    him.z = mix(start.z, spot.z, k);
    him.y = mix(y, w.land.at(spot.x, spot.z), smooth(0, 2.4, t));
    percival.x = him.x;
    percival.z = him.z;
    percival.turn += Math.atan2(Math.sin(Math.atan2(me.x - him.x, me.z - him.z) - percival.turn), Math.cos(Math.atan2(me.x - him.x, me.z - him.z) - percival.turn)) * Math.min(1, dt * 3);
  });
  p.enter(film);
  w.me = { ...w.me, hit: 0 };
  if (!percival.model.visible) { percival.put(start.x, start.z); percival.do('hat'); }
  yield 2.5;
  percival.floor = null;
  percival.do('bow', 1.8);
  yield 1.5;
  const line = today(p).during.landed;
  yield* p.say([line]);
  w.pilot.do('wave', 1.4);
  yield 1.6;
}
/** Only for a try: as if one had just been blown out of the ground. */
export function* fromTheSky(p: Play): Scene {
  const u = carries(p);
  yield* outOfTheGround(p, u, new Above(p.world));
  yield* sailHome(p, u);
}
