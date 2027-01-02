// The evening on which the window home is open, and nobody flies. Then the place gets a name, and the ship becomes a house.
import type { Scene } from '../../flow';
import { Film, type Shot } from '../../modes/mode';
import { Press } from '../../modes/press';
import { ding, tune } from '../../music';
import type { Play } from '../../play';
import { give } from '../../rules/game';
import { mix, smooth } from '../../rules/noise';
import { Cockpit, FLOOR } from '../../scene/cockpit';
import { Props } from '../../scene/props';
import { GATE, putSign } from '../../scene/sign';
import { V } from '../../world';
import { placeAll } from '../bench';
import { backHome, CAMP, everybody } from '../home';
import { lightsOn, table } from '../supper';
import { goal, scene, words } from '../words';
import { goodNight, KINDS, putLadder } from './goodNight';
import { apart } from './apart';

export { shipThree } from './shipThree';

export function* windowHome(p: Play): Scene {
  yield* table(p);
  yield* p.say(scene(p, 'window'));
  yield* goodNight(p);
  yield* whereTo(p);
  yield* below(p);
  yield* naming(p);
}

/** One question and one button. */
export function* whereTo(p: Play): Scene {
  const w = p.world;
  yield* p.dark();
  const set = new Props(w);
  w.landShip(CAMP.ship.x, CAMP.ship.z);
  w.ship.visible = false;
  w.pilot.visible = false;
  w.rover.visible = false;
  for (const s of w.people.values()) if (s.id !== 'percival') s.hide();
  for (const s of p.game!.town) w.town.light(s.n, 1);
  w.hour(21.4);
  const view = Math.atan2(-26 - w.f.x, 0 - w.f.z);
  const room = new Cockpit(KINDS, { from: 'From Earth:', text: '1. A pilot.' });
  const y = w.land.at(w.f.x, w.f.z) + FLOOR;
  set.add(room.group, w.f.x, y, w.f.z, view);
  set.also((dt, time) => room.move(dt, time));
  const [sin, cos] = [Math.sin(view), Math.cos(view)];
  /** From the inside of the room to the world: +z is the front, where the town is. */
  const at = (x: number, h: number, z: number) => V(w.f.x + cos * x + sin * z, y + h, w.f.z - sin * x + cos * z);
  const inside = (shot: Shot, eye: [number, number, number], aim: [number, number, number], wide = 52) => {
    shot.eye = at(...eye);
    shot.aim = at(...aim);
    shot.wide = wide;
    shot.model = 0.35;
    shot.shadows = 20;
    shot.speed = 2.4;
  };
  w.stage.renderer.compile(w.scene, w.stage.camera);
  tune(null);
  p.enter(new Film(p, (shot, t) => inside(shot, [0.55 - t * 0.02, 2.35, -2.5 + Math.min(0.5, t * 0.05)], [0, 1.72, 2])));
  p.cutTo();
  p.light();
  yield 2.2;
  yield* p.say(scene(p, 'seat'));
  yield* p.play(new Press(p, {
    says: words.labels.where, goal: scene(p, 'seat').at(-1)?.[1],
    camera: (shot, t) => inside(shot, [0.22, mix(2.3, 2.12, smooth(0, 6, t)), mix(-1.95, -1.3, smooth(0, 8, t))], [0.05, 1.5, 2]),
  }));

  // ---------- lights, a hum, and then nothing starts ----------

  room.down = 1;
  ding('choose');
  const LONG = 5.2;
  const dies = () => { room.shakes = 0; room.light = 0; room.way = 0; room.awake = 0; room.here = 0; };
  let dead = false;
  p.enter(new Film(p, (shot, t) => {
    const back = smooth(0, LONG, t);
    inside(shot, [0.22 - back * 0.1, 2.12, -1.3 - back * 0.55], [0.05, 1.5, 2], 52 + back * 6);
    if (!dead) { const q = room.shakes * 0.018; shot.aim.x += Math.sin(t * 57) * q; shot.aim.y += Math.sin(t * 71) * q; }
    shot.speed = 9;
  }, t => {
    if (dead) return { wind: 0.02 };
    const k = smooth(0, LONG * 0.9, t);
    room.light = 0.72 + k * 0.45;
    room.way = smooth(0.6, LONG - 0.4, t);
    room.shakes = k * k;
    return { motor: 0.15 + k * 0.5, fire: k * k * 0.42, turns: k };
  }));
  yield LONG;
  dead = true;
  dies();
  ding('thump');
  yield 2.8;
  // The smallest lamp on the map comes on again.
  room.here = 1;
  room.awake = 0.7;
  room.light = 0.1;
  ding('lampOn');
  yield 1.1;
  yield* p.say(scene(p, 'there'));
  // It had been lying there all evening.
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 2.6, t);
    shot.eye = at(mix(0.12, room.note.eye.x, k), mix(2.12, room.note.eye.y, k), mix(-1.85, room.note.eye.z, k));
    shot.aim = at(mix(0.05, room.note.aim.x, k), mix(1.5, room.note.aim.y, k), mix(2, room.note.aim.z, k));
    shot.wide = mix(54, 40, k);
    shot.speed = 9;
    shot.model = 0.5;
    shot.shadows = 20;
  }, () => { room.light = Math.min(0.5, room.light + 0.0016); }));
  yield 5.4;
  yield* p.dark();
  set.remove();
  w.ship.visible = true;
}

/** Everybody stands under the ship with a lamp, and high up there is the small one in the round door. */
export function* below(p: Play): Scene {
  const w = p.world;
  yield* p.dark();
  const set = new Props(w);
  w.landShip(CAMP.ship.x, CAMP.ship.z);
  w.ship.visible = true;
  w.hatchOpens = false;
  w.hatch = 0;
  const l = putLadder(p, set);
  w.hour(21.7);
  w.shipLight(1);
  const ids = everybody(p.game!).filter(id => id !== 'sami');
  const out = (a: number, r: number) => ({ x: l.x + Math.sin(l.turn + a) * r, z: l.z + Math.cos(l.turn + a) * r });
  ids.forEach((id, i) => {
    const row = i < 9 ? 0 : i < 20 ? 1 : 2;
    const n = [9, 11, Math.max(1, ids.length - 20)][row];
    const k = i - [0, 9, 20][row];
    const q = out(((k + 0.5) / n - 0.5) * 2.1, 6.4 + row * 1.9);
    const s = w.person(id);
    s.put(q.x, q.z, 0);
    s.face(l.x, l.z);
    s.free = false;
    s.holds = 'lamp';
    s.do('');
    s.sees = { x: l.x, y: l.door, z: l.z };
    // One lamp after the other goes up.
    p.later(1 + (k / n) * 1.5 + row * 0.35, () => s.do('lift'));
  });
  const b = w.person('biscuit');
  const bq = out(-0.5, 4.2);
  b.put(bq.x, bq.z, 0);
  b.face(l.x, l.z);
  b.free = false;
  const sami = w.person('sami');
  const far = out(0.34, 27);
  sami.put(far.x, far.z, 0);
  sami.holds = 'suitcase';
  sami.hurry = true;
  sami.free = false;
  // The pilot stands on the little board in front of the door.
  const high = { x: l.x + Math.sin(l.turn) * 0.12, z: l.z + Math.cos(l.turn) * 0.12, y: l.door - 0.9 };
  w.pilot.visible = true;
  w.pilot.lamp = 0;
  let wave = false;
  set.also(() => {
    w.me = { ...w.me, ...high, turn: l.turn, vx: 0, vy: 0, vz: 0, ground: true, hit: 0, sprang: false };
    if (wave) w.pilot.do('wave', 2.5);
    wave = false;
  });
  w.me = { ...w.me, ...high };
  w.pilot.jumpCut();
  tune('night');
  let low = 0;
  p.enter(new Film(p, (shot, t, dt) => {
    const a = l.turn + 0.42 - t * 0.006;
    const r = 26 - smooth(0, 14, t) * 3;
    low += ((p.talk.busy ? 1 : 0) - low) * Math.min(1, dt * 1.6);
    shot.eye = V(l.x + Math.sin(a) * r, l.y + 1.9 + smooth(0, 14, t) * 0.5, l.z + Math.cos(a) * r);
    shot.aim = V(l.x - Math.sin(l.turn) * 1, l.y + 7.9 - low * 2.3, l.z - Math.cos(l.turn) * 1);
    shot.wide = 44;
    shot.speed = 2;
    shot.model = 0.4;
    shot.light = V(l.x, 0, l.z);
    shot.shadows = 42;
  }));
  p.cutTo();
  p.light();
  yield 2.4;
  const front = out(0.22, 4.4);
  sami.go(front.x, front.z, () => { sami.hurry = false; sami.face(l.x, l.z); });
  yield 2.6;
  yield* p.say(scene(p, 'late'));
  wave = true;
  for (const s of w.people.values()) if (s.model.visible && s.id !== 'biscuit') s.do(s.id === 'sami' ? 'wave' : s.own > 0.7 ? 'laugh' : 'lift', 3);
  yield 1.4;
  yield* p.say(scene(p, 'list'));
  yield 0.5;
  yield* p.dark();
  set.remove();
  for (const s of w.people.values()) s.sees = null;
}

/** The gate is painted while the player types. */
export function* naming(p: Play): Scene {
  const w = p.world;
  yield* p.dark();
  w.ship.visible = true;
  w.pilot.visible = false;
  w.hour(21.9);
  const sign = putSign(w, '');
  const [sin, cos] = [Math.sin(GATE.turn), Math.cos(GATE.turn)];
  const at = (x: number, z: number) => ({ x: GATE.x + cos * x + sin * z, z: GATE.z - sin * x + cos * z });
  for (const s of w.people.values()) s.hide();
  const stand = (id: string, x: number, z: number, holds: 'lamp' | 'tool' | null, pose = '') => {
    const s = w.person(id);
    const q = at(x, z);
    s.put(q.x, q.z, 0);
    s.face(GATE.x, GATE.z);
    s.free = false;
    s.holds = holds;
    s.do(pose);
    s.sees = { x: GATE.x, y: 5, z: GATE.z };
  };
  stand('olga', 1.1, 1.9, 'tool');
  stand('uma', -1.2, 2.4, 'lamp');
  stand('rosa', 2.9, 2.6, 'lamp');
  stand('pip', -2.4, 2.8, null);
  stand('lotte', -3.2, 2.5, 'lamp');
  stand('tom', 4, 1.7, null);
  stand('biscuit', -4.3, 2, null);
  // The pilot is down there again, like everybody else.
  const me = at(0, 3.1);
  w.standUp(me.x, me.z, Math.atan2(GATE.x - me.x, GATE.z - me.z));
  w.pilot.lamp = 0;
  p.enter(new Film(p, (shot, t) => {
    const k = smooth(0, 9, t);
    const q = at(-1.4 + k * 0.7, 13.5 - k * 1.3);
    shot.eye = V(q.x, 2.5, q.z);
    const a = at(0, 0);
    shot.aim = V(a.x, 3.3, a.z);
    shot.wide = 46;
    shot.speed = 2;
    shot.model = 0.45;
  }));
  p.cutTo();
  p.light();
  yield 1;
  yield* p.say(scene(p, 'sign'));
  const olga = w.person('olga');
  let was = '';
  let paints = true;
  // Every letter that is typed is a stroke of the brush.
  w.stage.renderer.domElement.focus?.();
  const stop = w.also(() => {
    if (!paints) return;
    if (p.typed === was) return;
    if (p.typed.length > was.length) { olga.do('work', 0.9); ding('tap'); }
    was = p.typed;
    sign.write(was);
  });
  const name = yield* p.type({ ...words.names.town, title: words.names.town.title, low: true }, 16);
  paints = false;
  stop();
  p.game = { ...p.game!, name };
  sign.write(name);
  olga.holds = null;
  ding('open');
  const here = ['uma', 'rosa', 'pip', 'lotte', 'tom', 'olga'].map(w.person);
  here.forEach((s, i) => p.later(0.2 + i * 0.12, () => s.do(i % 2 ? 'clap' : 'cheer', 2.6)));
  w.pilot.do('cheer', 1.6);
  yield 1.6;
  yield* p.say(scene(p, 'named'));
  yield 0.6;
}

export function* yourHouse(p: Play): Scene {
  const w = p.world;
  yield* backHome(p, 8.6);
  tune('town');
  yield* p.say(scene(p, 'house'));
  yield* apart(p);
  yield* backHome(p, 9.4);
  w.ship.visible = false;
  p.game = give(p.game!, 'shipHouse');
  yield* placeAll(p, goal(p, 'house'));
  w.ship.visible = false;
  yield* p.say(scene(p, 'chair'));
  yield* lightsOn(p);
}
