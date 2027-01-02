// The last five minutes: somebody lands the last ship from down here, Augusta Vane comes out of it, and in the end everybody is in.
import * as THREE from 'three';
import type { Scene } from '../../flow';
import { Film, type Shot } from '../../modes/mode';
import { Press } from '../../modes/press';
import { ding as sound, tune } from '../../music';
import type { Play } from '../../play';
import { golden, keepBest } from '../../rules/game';
import { PAD } from '../../rules/land';
import { mix, smooth } from '../../rules/noise';
import { Evening, GAP } from '../../scene/evening';
import { COLOURS } from '../../scene/models';
import { Props } from '../../scene/props';
import { makeBattery, makeBowl, makeSeat, SEAT, SOCKET } from '../../scene/sunSeat';
import { solid } from '../../scene/solid';
import { V } from '../../world';
import { everybody, houseOf } from '../home';
import { lastLanding } from '../landings';
import { asks, roam } from '../roam';
import { goal, lines, scene, SPEAKERS, today, words } from '../words';
import { allIn, lastPage, walkHome } from './allIn';
import { front, sight } from './along';
import { toyShip } from './shipThree';

/** From the ship to the gap in the ring, and to the right of that way. */
const [OX, OZ] = [Math.cos(GAP), Math.sin(GAP)];
const SIDE = { x: -OZ, z: OX };

export function* ending(p: Play): Scene {
  const chair = yield* goodMorning(p);
  const here = yield* landing(p, chair);
  yield* nobodyComes(p, here);
  yield* wakes(p, here);
  yield* brownOne(p, here);
  yield* walkHome(p);
  yield* allIn(p);
  yield* lastPage(p);
}

// ---------- a day on which nobody has called ----------

/** The day goes by while one walks about. Then the radio says good morning, and it is not Jun. */
export function* goodMorning(p: Play): Scene<Props> {
  const w = p.world;
  const chair = hisChair(p);
  tune('town');
  const good = lines(p, today(p).morning)[0];
  let hour = w.stage.hour;
  const stop = w.also(dt => { hour = Math.min(17.2, hour + dt * (hour < 8.8 ? 0.07 : 0.72)); w.hour(hour); });
  p.later(1, () => { if (good) p.talk.call(good, 5.4); });
  let t = 0;
  yield* roam(p, { goal: '', more: (_, dt) => { t += dt; if (t > 9) p.nudge('left'); } });
  const mast = houseOf(p.game!, 'radioMast');
  const door = mast ? front(w.town.door(mast.n)) : { x: -70, z: 9, turn: 1.6 };
  const jun = w.person('jun');
  const at = { x: door.x + Math.sin(door.turn) * 1.2, z: door.z + Math.cos(door.turn) * 1.2 };
  jun.put(at.x, at.z, door.turn);
  jun.free = false;
  jun.do('cheer', 90);
  // What comes over the radio while one runs.
  let over = false;
  p.aside((function* (): Scene {
    for (const l of [...lines(p, today(p).go), ...scene(p, 'call')]) {
      if (over) return;
      const long = 1.9 + l[1].length * 0.038;
      p.talk.call(l, long);
      yield long + 0.25;
    }
  })());
  yield* roam(p, { goal: goal(p, 'jun'), alone: true, deeds: () => [asks(p, 'jun', function* () { jun.do(''); yield 0.05; })] });
  over = true;
  p.talk.clear();
  stop();
  jun.do('listen');
  w.pilot.visible = false;
  w.hour(17.5, 8);
  // The three who have carried this radio: they stand close together and look at it, and at nobody.
  const m = { x: at.x + Math.sin(door.turn) * 1.6, z: at.z + Math.cos(door.turn) * 1.6 };
  const { turn: side, up } = sight(p, m, door.turn + 0.35, 6.6, 2.4);
  for (const [id, a, d] of [['jun', 0, 0.1], ['rosa', 1.35, 1.25], ['uma', -1.35, 1.25]] as const) {
    const s = w.person(id);
    s.put(m.x + Math.sin(side + a) * d, m.z + Math.cos(side + a) * d, side - a * 0.45);
    s.free = false;
    s.sees = null;
  }
  for (const s of w.people.values()) if (s.free && Math.hypot(s.x - m.x, s.z - m.z) < 8) s.hide();
  p.enter(new Film(p, (shot, k) => {
    const a = side - k * 0.012;
    shot.eye = w.ground(m.x + Math.sin(a) * 6.6, m.z + Math.cos(a) * 6.6, up);
    shot.aim = V(m.x, w.land.at(m.x, m.z) + 1.2, m.z);
    shot.wide = 38;
    shot.speed = 2;
    shot.model = 0.5;
    shot.shadows = 30;
  }, () => ({ wind: 0.12 })));
  p.cutTo();
  yield* p.say([...scene(p, 'one'), ...scene(p, 'seat')]);
  // Everybody runs to the ring with a lamp.
  w.hour(17.72, 1);
  everybody(p.game!).forEach((id, i) => {
    const s = w.person(id);
    const a = GAP + 0.9 + ((i * 0.618) % 1) * 1.9;
    const d = 20 + (i % 9) * 4.6;
    s.free = false;
    s.holds = 'lamp';
    s.hurry = true;
    s.do('');
    s.put(-58 + Math.sin(i * 2.4) * 7 + d * 0.5, 15 + Math.cos(i * 1.9) * 9, -1.2);
    s.dash(PAD.x + Math.cos(a) * 25, PAD.z + Math.sin(a) * 25);
  });
  p.enter(new Film(p, (shot, k) => {
    shot.eye = w.ground(-47 - k * 0.7, 9, 7.5);
    shot.aim = V(-76, 2, 25);
    shot.wide = 52;
    shot.speed = 2;
    shot.model = 0.5;
    shot.shadows = 60;
  }, () => ({ wind: 0.3 })));
  p.cutTo();
  yield 3.6;
  return chair;
}

// ---------- the last ship ----------

/** The ship of the last evening, while it is here. The pilot's own one has been a house for years. */
export function shipFive(p: Play, set: Props) {
  const w = p.world;
  const own = w.ship;
  const seen = own.visible;
  const five = toyShip(COLOURS.cream, COLOURS.teal);
  // The warm light in the door.
  const hull = five.children[0];
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 3.14), new THREE.ShaderMaterial({
    transparent: true, uniforms: { on: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform float on; void main(){ float d = length((u - vec2(0.5, 0.42)) * vec2(1.25, 0.95)); vec3 c = mix(vec3(1.0, 0.86, 0.6), vec3(1.0, 0.5, 0.2), smoothstep(0.0, 0.75, d)); gl_FragColor = vec4(c * (1.5 - d * 0.7), on); }',
  }));
  light.position.set(0, 2.25, 2.935);
  hull.add(light);
  const glow = new THREE.PointLight('#ffb066', 0, 34, 1.3);
  glow.position.set(0, 4.2, 4.6);
  hull.add(glow);
  five.userData.shine = 1;
  w.scene.add(five);
  w.ship = five;
  five.visible = true;
  set.back(() => { five.removeFromParent(); light.geometry.dispose(); light.material.dispose(); w.ship = own; own.visible = seen; });
  set.also((_, time) => {
    const on = w.f.how === 'down' ? smooth(0.1, 0.9, w.hatch) : 0;
    light.material.uniforms.on.value = on;
    light.visible = on > 0.01;
    glow.intensity = on * (46 + Math.sin(time * 5) * 1.5) * (five.userData.shine as number);
  });
}

/** What stays from the landing until everybody has gone home. */
export interface Here { set: Props; evening: Evening | null; /** the light of one lamp that somebody holds */ lamp: THREE.PointLight }
const families = (p: Play) => {
  const gold = golden(p.game!);
  const proud = new Set<number>();
  // Pip has a place beside the gap, where the broom is.
  return everybody(p.game!).filter(id => id !== 'pip').map((id, i) => {
    const home = p.game!.homes[SPEAKERS[id]?.home ?? ''] ?? -1;
    // One big lamp for every house with golden windows.
    const big = gold.length ? gold.includes(home) && !proud.has(home) : i % 5 === 2;
    if (big) proud.add(home);
    return { who: p.world.person(id), big };
  });
};
/** Percival in the sun, where they have put him. */
function hisChair(p: Play): Props {
  const w = p.world;
  const set = new Props(w);
  const seat = set.add(makeSeat(), SEAT.x, w.land.at(SEAT.x, SEAT.z), SEAT.z, SEAT.turn);
  const wall = solid(seat, 3);
  w.solids.add(wall);
  set.back(() => { w.solids.delete(wall); });
  sleeps(p);
  return set;
}
function prepare(p: Play, chair?: Props): Omit<Here, 'evening'> {
  const w = p.world;
  tune(null);
  w.pilot.visible = false;
  w.rover.visible = false;
  for (const s of w.people.values()) { s.hide(); s.hurry = false; s.holds = null; s.sees = null; }
  const set = chair ?? hisChair(p);
  // On this evening the ring is made of people.
  w.target.visible = false;
  set.back(() => { w.target.visible = true; });
  shipFive(p, set);
  const lamp = set.add(new THREE.PointLight('#ffb76b', 0, 12, 1.6));
  return { set, lamp };
}

/** One lands it from down here, in a ring of people with lamps. */
export function* landing(p: Play, chair?: Props): Scene<Here> {
  const w = p.world;
  yield* p.dark();
  const here = prepare(p, chair);
  const done = yield* lastLanding(p, families(p), { goal: goal(p, 'land'), during: today(p).during });
  p.game = keepBest(p.game!, 'last', done.stars);
  w.hatchOpens = false;
  w.hatch = 0;
  yield* p.say(lines(p, { all: [], ...today(p).after }, String(done.stars)).slice(0, 2));
  return { ...here, evening: done.evening };
}
/** The same, as if the ship had just landed. */
export function* landed(p: Play): Scene<Here> {
  const w = p.world;
  yield* p.dark(9);
  const here = prepare(p);
  w.landShip(PAD.x + 1.5, PAD.z - 1);
  w.shipTurn = Math.atan2(OX, OZ);
  w.hatchOpens = false;
  w.hatch = 0;
  w.hour(17.98);
  const evening = new Evening(w, families(p));
  evening.blows = false;
  evening.thick = 0;
  p.light();
  return { ...here, evening };
}

// ---------- nobody comes ----------

/** From the ship: so many metres out towards the gap, and to the side of that way. */
const fromShip = (p: Play, out: number, side = 0) => { const { f } = p.world; return { x: f.x + OX * out + SIDE.x * side, z: f.z + OZ * out + SIDE.z * side }; };
/** From the seat: so many metres in front of it, and to the side. */
const [SX, SZ] = [Math.sin(SEAT.turn), Math.cos(SEAT.turn)];
const fromSeat = (front: number, side = 0) => ({ x: SEAT.x + SX * front + SZ * side, z: SEAT.z + SZ * front - SX * side });

export function* nobodyComes(p: Play, { evening, lamp }: Here): Scene {
  const w = p.world;
  const ring = evening!.ring;
  const gap = { x: ring.middle.x + OX * ring.r, z: ring.middle.z + OZ * ring.r };
  const near = (out: number, side: number) => ({ x: gap.x + OX * out + SIDE.x * side, z: gap.z + OZ * out + SIDE.z * side });
  const pip = w.person('pip');
  const pipAt = near(0.2, 1.7);
  pip.put(pipAt.x, pipAt.z, Math.atan2(-OX, -OZ));
  pip.free = false;
  pip.holds = 'lamp';
  const vane = w.person('vane');
  vane.hide();
  sleeps(p);
  const stand = near(13, 2);
  w.standUp(stand.x, stand.z, Math.atan2(-OX, -OZ));
  p.light();
  const to = near(3, -0.8);
  yield* roam(p, { goal: goal(p, 'ring'), alone: true, to: { ...to, r: 3.2, name: 'the ring' } });

  // ---------- the hatch opens ----------

  const y = w.f.y;
  const eye = near(15, 3.1);
  const wide = (k: number) => (shot: Shot, t: number) => {
    shot.eye = w.ground(eye.x, eye.z, 3.1);
    shot.aim = V(w.f.x, y + mix(6.4, 5, smooth(0, 9, t)), w.f.z);
    shot.wide = mix(40, 27, smooth(0, 11, t + k));
    shot.speed = 1.6;
    shot.model = 0;
    shot.shadows = 60;
  };
  p.enter(new Film(p, wide(0), () => ({ wind: 0.1 })));
  yield 1.5;
  w.hatchOpens = true;
  sound('hold', { loud: 0.35 });
  yield 1.3;
  sound('crate', { loud: 0.8 });
  // Light, and nobody.
  yield 3.9;
  const door = fromShip(p, 3.25);
  vane.put(door.x, door.z, Math.atan2(OX, OZ));
  vane.free = false;
  vane.helmet = true;
  vane.holds = 'suitcase';
  vane.mood = 0;
  vane.do('');
  yield 2.9;

  // ---------- she looks at them ----------

  // So near, the light of the door would burn her face white.
  w.ship.userData.shine = 0.34;
  const close = fromShip(p, 11, 1.7);
  p.enter(new Film(p, (shot, t) => {
    shot.eye = w.ground(close.x, close.z, 2.5);
    shot.aim = V(door.x, y + 4.85 - t * 0.03, door.z);
    shot.wide = 25;
    shot.speed = 30;
    shot.model = 0.1;
    shot.shadows = 24;
  }, () => ({ wind: 0.08 })));
  p.cutTo();
  const stays = near(5.2, 3.4);
  w.standUp(stays.x, stays.z, Math.atan2(-OX, -OZ) + 0.15);
  yield 0.9;
  const left = near(-2, -19);
  const right = near(-2, 19);
  vane.sees = { ...left, y: y + 2 };
  yield 1.5;
  vane.sees = { ...right, y: y + 2 };
  yield 1.6;
  vane.talks = 0.5;
  yield 1.1;

  const step = fromShip(p, 6.4);
  vane.sees = null;
  vane.speed = 1.9;
  vane.dash(step.x, step.z);
  yield 0.55;
  p.enter(new Film(p, (shot, t) => {
    // From high up at the ship: one small figure, and round her everybody who lives here.
    const k = smooth(0, 5, t);
    const a = fromShip(p, mix(1.6, 0.4, k), mix(6.4, 7.2, k));
    const b = fromShip(p, 11.5, mix(-1.4, -0.4, k));
    shot.eye = V(a.x, y + mix(9, 11, k), a.z);
    shot.aim = V(b.x, y + 1.6, b.z);
    shot.wide = 56;
    shot.speed = 30;
    shot.model = 0;
    shot.shadows = 60;
  }, () => ({ wind: 0.1 })));
  p.cutTo();
  yield 3.1;
  yield* p.say(scene(p, 'hatch'));
  yield 0.9;

  // ---------- the broom ----------

  const comes = near(-2.3, 0.35);
  vane.speed = 3;
  vane.dash(comes.x, comes.z);
  let arrived = false;
  lamp.position.set(pipAt.x - OX * 0.9 - SIDE.x * 0.5, w.land.at(gap.x, gap.z) + 2.3, pipAt.z - OZ * 0.9 - SIDE.z * 0.5);
  lamp.intensity = 12;
  const broom = V(gap.x, w.land.at(gap.x, gap.z) + 1.5, gap.z);
  yield 1.4;
  w.ship.userData.shine = 1;
  p.enter(new Film(p, (shot, t) => {
    const e = near(4.6, -2.3);
    const d = Math.hypot(vane.x - gap.x, vane.z - gap.z);
    shot.eye = w.ground(e.x, e.z, 1.75);
    shot.aim = V(mix(gap.x, vane.x, 0.55), w.land.at(vane.x, vane.z) + 1.6, mix(gap.z, vane.z, 0.55));
    shot.wide = mix(44, 40, smooth(20, 3, d));
    shot.speed = t < 0.1 ? 30 : 2;
    shot.model = 0;
    shot.shadows = 34;
    if (d < 2.9) arrived = true;
  }, () => ({ wind: 0.1 })));
  p.cutTo();
  yield () => arrived;
  vane.sees = broom;
  yield 1.9;
  const broomLines = scene(p, 'broom');
  yield* p.say(broomLines.slice(0, 1));
  pip.face(vane.x, vane.z);
  yield 0.7;
  yield* p.say(broomLines.slice(1));
  yield 1.8;
  // She sees where he sits.
  vane.sees = { x: SEAT.x, z: SEAT.z, y: w.land.at(SEAT.x, SEAT.z) + 1.5 };
  yield 2.2;
}

// ---------- he wakes up ----------

/** In his chair, as he has sat there since the long dark. */
function sleeps(p: Play) {
  const w = p.world;
  const s = w.person('percival');
  s.sit(SEAT.x, SEAT.z, SEAT.turn, 0.5, SEAT.high);
  s.free = false;
  s.holds = null;
  s.do('off');
  const g = w.land.at(SEAT.x, SEAT.z);
  const c = fromSeat(SOCKET.z, SOCKET.x);
  s.cable = V(c.x, g + SOCKET.y, c.z);
  return s;
}

export function* wakes(p: Play, here: Here): Scene {
  const w = p.world;
  const { set, lamp } = here;
  yield* p.dark(3);
  here.evening?.remove();
  here.evening = null;
  tune(null);
  const g = w.land.at(SEAT.x, SEAT.z);
  const percival = sleeps(p);
  const vane = w.person('vane');
  vane.sees = null;
  vane.holds = null;
  vane.speed = 3.4;
  // Nobody dares to come near. They stand where they stood, with their lamps, and look.
  everybody(p.game!).concat('young').forEach((id, i) => {
    const s = w.person(id);
    // Room for the pilot, and for whoever looks over their shoulder.
    const b = ((i * 0.618) % 1) * 2.3 - 1.15;
    const a = b - 0.12 + Math.sign(b) * 0.34;
    const q = fromSeat(Math.cos(a) * (12 + (i % 4) * 2.1), Math.sin(a) * (12 + (i % 4) * 2.1));
    s.put(q.x, q.z, 0);
    s.face(SEAT.x, SEAT.z);
    s.free = false;
    s.helmet = true;
    s.holds = i % 3 === 1 ? null : 'lamp';
    s.do('');
    s.sees = V(SEAT.x, g + 1.5, SEAT.z);
  });
  const kneels = fromSeat(2.05, -0.05);
  const starts = fromSeat(8, 1.2);
  vane.put(starts.x, starts.z, SEAT.turn + Math.PI);
  vane.free = false;
  const me = fromSeat(7.5, -1.9);
  w.hour(18.16);
  w.standUp(me.x, me.z, SEAT.turn + Math.PI);
  // One small light, which belongs to the lamp that one holds.
  const hand = fromSeat(1.25, -0.5);
  lamp.position.set(hand.x, g + 2.75, hand.z);
  const battery = set.add(makeBattery(), 0, 0, 0);
  battery.scale.setScalar(1.35);
  battery.visible = false;
  let much = 0;
  let held = 0;
  let into = 0;
  set.also((dt, time) => {
    much += (held - much) * Math.min(1, dt * 7);
    lamp.intensity = much * (21 + Math.sin(time * 11) * 0.7);
    if (!battery.visible) return;
    const k = smooth(0.35, 1, into);
    const at = fromSeat(mix(1.34, 0.36, k), 0);
    battery.position.set(at.x, g + mix(1.3, 1.4, k) + Math.sin(k * Math.PI) * 0.1, at.z);
    battery.rotation.set(0, SEAT.turn + k * 2, mix(0.25, Math.PI / 2, k));
    if (into >= 1) battery.visible = false;
  });
  w.stage.renderer.compile(w.scene, w.stage.camera);
  p.light();
  vane.holds = 'suitcase';
  let there = false;
  vane.go(kneels.x, kneels.z, () => { there = true; vane.face(SEAT.x, SEAT.z); });
  p.later(1.1, () => { vane.sees = V(SEAT.x, g + 1.5, SEAT.z); });
  const stands = fromSeat(1.1, -2);
  yield* roam(p, {
    goal: goal(p, 'lamp'), alone: true,
    deeds: () => [{ id: 'lamp', ...stands, r: 2.6, high: 3.9, lamp: 'orange', says: words.labels.lamp, last: true, off: !there, go: function* () { yield 0; } }],
  });
  w.standUp(stands.x, stands.z, Math.atan2(SEAT.x - stands.x, SEAT.z - stands.z));
  vane.put(kneels.x, kneels.z, SEAT.turn + Math.PI);
  vane.holds = null;
  vane.do('kneel');

  const from = (front: number, side: number, high: number) => { const q = fromSeat(front, side); return V(q.x, g + high, q.z); };
  const look = (shot: Shot, eye: THREE.Vector3, aim: THREE.Vector3, wide: number) => Object.assign(shot, { eye, aim, wide, speed: 30, model: 0.3, shadows: 16 });
  /** All three from the side: she kneels, he sleeps, and behind them somebody holds the lamp. */
  const three = (shot: Shot, t: number, k = 0) => look(shot, from(mix(1, 0.95, k), mix(5.6, 4.4, k) - Math.min(0.3, t * 0.03), 1.75), from(mix(0.95, 0.85, k), 0, mix(1.55, 1.5, k)), 38);
  /** Her face, with the ship and the blue evening behind her. */
  const hers = (shot: Shot, t: number) => look(shot, from(-1.7, -2.5, 2.35), from(2.05, 0, 1.18), 40 - Math.min(5, t * 0.35));
  /** And his. */
  const his = (shot: Shot, t: number) => look(shot, from(3, 3.1, 1.95), from(0, 0, 2.05), 40 - Math.min(5, t * 0.3));
  const quiet = () => ({ wind: 0.07 });
  // In the pictures of one face there is no room for the one who holds the lamp.
  w.pilot.visible = false;
  p.enter(new Film(p, hers, quiet));
  p.cutTo();
  held = 0.16;
  yield 1.5;
  battery.visible = true;
  sound('tap', { loud: 0.5 });
  yield 0.8;
  yield* p.say(scene(p, 'kneel'));
  const hold: Press = new Press(p, {
    says: words.labels.lamp, hold: 3.4, helper: 'Hold it for me',
    camera: (shot, t, done) => three(shot, t, smooth(0, 1, done)),
    step: (_, done, on) => { held = on ? 1 : 0.16; into = done; return { wind: 0.07 }; },
  });
  w.pilot.visible = true;
  p.cutTo();
  yield* p.play(hold);
  into = 1;
  held = 0.85;
  sound('crate', { loud: 0.45 });
  sound('tap', { loud: 1.1, after: 0.05 });
  p.enter(new Film(p, (shot, t) => three(shot, t, 1), quiet));
  yield 1.9;
  // He does not move.
  w.pilot.visible = false;
  p.enter(new Film(p, his, quiet));
  p.cutTo();
  yield 1;
  yield* p.say(scene(p, 'wake'));
  yield 3;
  percival.do('wake');
  sound('choose', { loud: 0.5 });
  yield 3.2;
  const all = scene(p, 'awake');
  percival.sees = V(vane.x, g + 1.5, vane.z);
  yield* p.say(all.slice(0, 2));
  yield 0.8;
  held = 0.4;
  // She looks up at him.
  vane.sees = V(SEAT.x, g + 3.4, SEAT.z);
  p.enter(new Film(p, hers, quiet));
  p.cutTo();
  yield 0.9;
  yield* p.say(all.slice(2));
  yield 0.7;

  // ---------- and nobody says anything ----------

  tune('home');
  percival.do('');
  percival.cable = null;
  // From so far away the lamp would only burn her hair white.
  held = 0.3;
  w.pilot.visible = true;
  p.enter(new Film(p, (shot, t) => {
    const e = fromSeat(-5.6 - t * 0.3, -4.9);
    const a = fromSeat(9, 0.6);
    shot.eye = w.ground(e.x, e.z, 2.6 + t * 0.14);
    shot.aim = V(a.x, g + 3.3, a.z);
    shot.wide = 46;
    shot.speed = 30;
    shot.model = 0.2;
    shot.shadows = 46;
  }, quiet));
  p.cutTo();
  yield 1.6;
  vane.do('');
  yield 1.2;
  percival.do('bow', 2);
  yield 3;
}

// ---------- have you eaten? ----------

export function* brownOne(p: Play, { set, lamp }: Here): Scene {
  const w = p.world;
  yield* p.dark(3);
  const g = w.land.at(SEAT.x, SEAT.z);
  const percival = w.person('percival');
  const vane = w.person('vane');
  percival.cable = null;
  const beside = fromSeat(2.1, 1.3);
  percival.put(beside.x, beside.z, SEAT.turn - 0.5);
  percival.do('');
  percival.free = false;
  percival.mood = 1;
  const she = fromSeat(3.1, -0.3);
  vane.put(she.x, she.z, SEAT.turn + 2.4);
  vane.do('');
  vane.holds = null;
  vane.free = false;
  vane.mood = 0.3;
  const talkers = everybody(p.game!).concat('young');
  talkers.forEach((id, i) => {
    const s = w.person(id);
    // All on the side of the ship: the camera needs room on the other.
    const a = (i / talkers.length) * 2.7 - 1.35;
    const q = fromSeat(Math.cos(a) * (10 + (i % 3) * 2), Math.sin(a) * (10 + (i % 3) * 2));
    s.put(q.x, q.z, 0);
    s.face(she.x, she.z);
    s.free = false;
    s.sees = null;
    s.holds = i % 3 === 1 ? null : 'lamp';
    s.do(i % 4 === 3 ? 'talk' : '', 9 + i);
    s.mood = 0.8;
  });
  const tom = w.person('tom');
  const pan = fromSeat(5.2, -5.4);
  tom.put(pan.x, pan.z, 0);
  tom.face(she.x, she.z);
  tom.holds = 'bowl';
  tom.do('');
  const me = fromSeat(0.4, -5);
  w.standUp(me.x, me.z, Math.atan2(pan.x - me.x, pan.z - me.z));
  w.hour(18.35);
  const bowl = set.add(makeBowl());
  bowl.visible = false;
  const inArms = set.also(() => {
    const m = w.me;
    bowl.position.set(m.x + Math.sin(m.turn) * 0.7, m.y + 1.06, m.z + Math.cos(m.turn) * 0.7);
  });
  p.light();
  tune('home');
  yield* roam(p, {
    goal: goal(p, 'bowl'), alone: true,
    deeds: () => [{ id: 'tom', x: tom.x, z: tom.z, r: 3.2, high: 3.6, lamp: 'orange', says: 'Take the bowl', last: true, go: function* () { tom.do('give', 1.2); yield 0.25; } }],
  });
  tom.holds = null;
  bowl.visible = true;
  w.pilot.carries = true;
  sound('more', { loud: 0.8 });
  yield* roam(p, {
    goal: '', alone: true,
    more: me => { const d = Math.hypot(me.x - vane.x, me.z - vane.z); if (d < 9) vane.turn = Math.atan2(me.x - vane.x, me.z - vane.z); },
    deeds: () => [{ id: 'bowl', x: vane.x, z: vane.z, r: 3, high: 3.8, lamp: 'orange', says: words.labels.bowl, last: true, go: function* () { yield 0; } }],
  });
  // Face to face, and between them the ship with its open door.
  const steps = fromSeat(5.6, -1.6);
  percival.put(steps.x, steps.z, SEAT.turn + 0.6);
  const hers = fromSeat(4.4, 2.15);
  const mine = fromSeat(4.4, 4.5);
  vane.put(hers.x, hers.z, 0);
  const face = Math.atan2(mine.x - hers.x, mine.z - hers.z);
  vane.turn = face;
  w.standUp(mine.x, mine.z, face + Math.PI);
  const [fx, fz] = [Math.sin(face), Math.cos(face)];
  w.pilot.lamp = 0;
  const light = fromSeat(2.6, 3.4);
  lamp.position.set(light.x, g + 2.5, light.z);
  lamp.intensity = 6;
  const close = (shot: Shot, eye: { x: number; z: number }, aim: { x: number; z: number }, up: number, down: number, wide: number) =>
    Object.assign(shot, { eye: V(eye.x, g + up, eye.z), aim: V(aim.x, g + down, aim.z), wide, speed: 30, model: 0.3, shadows: 20 });
  p.enter(new Film(p, (shot, t) => close(shot, fromSeat(0.1 + t * 0.06, 3.3), fromSeat(6, 3.3), 1.5, 2.05, 46), () => ({ wind: 0.05 })));
  p.cutTo();
  yield 1.1;
  vane.do('give', 0.8);
  yield 0.6;
  inArms();
  bowl.visible = false;
  w.pilot.carries = false;
  vane.holds = 'bowl';
  sound('tap', { loud: 0.6 });
  vane.sees = V(vane.x + fx * 0.6, g + 1.1, vane.z + fz * 0.6);
  yield 2.1;
  // Her face, and what she thinks of it.
  p.enter(new Film(p, (shot, t) => close(shot, fromSeat(1.9, 4.1), fromSeat(4.4, 2.3), 1.75, 1.6, 36 - Math.min(4, t * 0.3)), () => ({ wind: 0.05 })));
  p.cutTo();
  yield 1;
  yield* p.say(scene(p, 'bowl'));
  vane.sees = null;
  vane.mood = 1;
  vane.do('eat');
  yield 3.4;
}
